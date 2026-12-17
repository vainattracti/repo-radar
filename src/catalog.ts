import MiniSearch from 'minisearch'

export interface Repo {
  id: number
  full_name: string
  description: string
  what: string
  why: string
  category: string
  language: string | null
  license: string | null
  stars: number
  topics: string[]
  created_at: string
  pushed_at: string | null
  avatar_url: string
  archived: boolean
  fork: boolean
  ai: boolean
  growth_7d?: number | null
  growth_30d?: number | null
}
export type Data = {as_of: string; repos: Repo[]}
export type Sort = 'discover' | 'popular' | 'new' | 'growth'
export const defaults = {
  q:'', lang:'', category:'', topic:'', min:'', max:'', created:'', updated:'',
  license:'', hide:true, sort:'discover' as Sort, saved:false, period:'7'
}
export type Filters = typeof defaults
export function readURL():Filters {
  const params = new URLSearchParams(location.search)
  const out = {...defaults}
  for(const k of ['q','lang','category','topic','license'] as const) {
    out[k] = (params.get(k) || '').slice(0,160)
  }
  for(const k of ['min','max','created','updated'] as const) {
    const v = params.get(k) || ''
    if (/^\d{1,9}$/.test(v)) out[k] = v
  }
  const sort = params.get('sort')
  if(sort === 'popular' || sort === 'new' || sort === 'growth') out.sort = sort
  out.hide = params.get('hide') !== '0'
  out.saved = params.get('saved') === '1'
  if (params.get('period') === '30') out.period='30'
  return out
}
export function makeURL(value:Filters) {
  const url = new URL(location.href)
  url.search=''
  for (const k of Object.keys(defaults) as (keyof Filters)[]) {
    const v=value[k]
    if (v !== defaults[k]) url.searchParams.set(k,typeof v==='boolean' ? String(+v) : v)
  }
  return url.href
}
export function elapsed(date:string|null, asOf:string) {
  return date ? Math.round((Date.parse(asOf)-Date.parse(date.slice(0,10)))/86400000) : Infinity
}
export function isNew(r:Repo, asOf:string) {
  return elapsed(r.created_at, asOf) < 30 && r.stars >= 20
}
export function growth(r:Repo, period:string) {
  return period==='7' ? r.growth_7d : r.growth_30d
}
export function indexCatalog(data:Repo[]) {
  const index = new MiniSearch({
    fields:['full_name','description','what','why','category','topics','language'],
    tokenize: str => str.toLocaleLowerCase('ru').replaceAll('ё','е').split(/[^\p{L}\d+#]+/u).filter(Boolean),
    searchOptions: {boost:{full_name:6,topics:3,what:2}, prefix:true, combineWith:'AND',
      fuzzy: word => word.length>5 ? 0.18 : false},
  })
  index.addAll(data.map(r=>({...r, topics:r.topics.join(' ')})))
  return index
}
// Local editorial picks. The three metric sorts are independent of this order.
const picks=['n8n-io/n8n','excalidraw/excalidraw','supabase/supabase','deepseek-ai/deepseek-harness',
  'immich-app/immich','grafana/grafana','microsoft/terminal','heygen-com/hyperframes','d3/d3']
export function filterData(data:Data, index:MiniSearch, f:Filters, saved:Set<number>) {
  const rank = f.q.trim() ? new Map(index.search(f.q.trim()).map(x=>[x.id,x.score])) : null
  const curated=(r:Repo)=>picks.indexOf(r.full_name) < 0 ? picks.length : picks.indexOf(r.full_name)
  return data.repos.filter(r=>{
    if(r.fork || (r.archived && f.hide) || (f.saved && !saved.has(r.id))) return false
    if(rank && !rank.has(r.id)) return false
    if(f.lang && (r.language||'Не указан')!==f.lang) return false
    if(f.category && f.category!==r.category) return false
    if(f.topic && !r.topics.includes(f.topic)) return false
    if(f.min && r.stars<Number(f.min) || f.max && r.stars>Number(f.max)) return false
    if(f.created && elapsed(r.created_at, data.as_of)>=Number(f.created)) return false
    if(f.updated && elapsed(r.pushed_at, data.as_of)>=Number(f.updated)) return false
    if(f.license && (r.license||'Не указана')!==f.license) return false
    if(f.sort==='new' && !isNew(r, data.as_of)) return false
    if(f.sort==='popular' && r.stars<1000) return false
    if(f.sort==='growth' && (growth(r, f.period)??0)<=0) return false
    return true
  }).sort((a,b)=>{
    const byStars = b.stars-a.stars || a.id-b.id
    if(f.sort==='popular') return byStars
    if(f.sort==='new') return b.created_at.localeCompare(a.created_at) || byStars
    if(f.sort==='growth') return (growth(b,f.period)!-growth(a,f.period)!) || byStars
    return rank ? rank.get(b.id)!-rank.get(a.id)! || byStars : curated(a)-curated(b) || byStars
  })
}
export const langColors:Record<string,string> = {
  'TypeScript':'#3178c6', 'JavaScript':'#efd047', 'Python':'#3975a6', 'Go':'#00acd4',
  'Rust':'#d18a63', 'HTML':'#e34c26', 'Java':'#b07219', 'C++':'#f34b7d',
  'Kotlin':'#a97bff', 'C#':'#178600', 'Swift':'#f25837', 'Shell':'#61ad55',
  'Svelte':'#ff3e00','Ruby':'#970e15', 'Dart':'#00b4ab', 'Vue':'#41b883',
}
export function shortDate(value:string) {
  return new Date(value).toLocaleDateString('ru-RU',{day:'numeric', month:'short',year:'numeric',timeZone:'UTC'}).replace(' г.','')
}
export function plural(n:number) {
  const last=n%10
  return Math.floor(n%100/10)===1 ? 'проектов' : last===1 ? 'проект' : last>=2&&last<=4 ? 'проекта' : 'проектов'
}
export function loadLocal<T>(key:string, fallback:T):T {
  try { return JSON.parse(localStorage.getItem('radar.'+key)??'null') ?? fallback } catch { return fallback }
}
export function storeLocal(key:string, value:unknown) {
  try { localStorage.setItem('radar.'+key,JSON.stringify(value)) } catch { /* session-only mode */ }
}
