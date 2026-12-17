import {useState, type CSSProperties} from 'react'
import {Bookmark, Clock3, Eye, EyeOff, Sparkles, Star, TrendingUp, ArrowUpRight} from 'lucide-react'
import {siN8n,siExcalidraw,siSupabase,siDeepseek,siGrafana,siImmich} from 'simple-icons'
import {elapsed, isNew, langColors, shortDate, type Repo} from './catalog'

const covers:Record<string,[typeof siN8n,string,string]> = {
  'n8n-io/n8n':[siN8n,'n8n','n8n'],
  'excalidraw/excalidraw':[siExcalidraw,'Excalidraw','excalidraw'],
  'supabase/supabase':[siSupabase,'supabase','supabase'],
  'deepseek-ai/deepseek-harness':[siDeepseek,'deepseek','deepseek'],
  'grafana/grafana':[siGrafana,'Grafana','grafana'],
  'immich-app/immich':[siImmich,'immich','immich']
}
function CoverArt({name}:{name:string}){
  const [icon,title,style]=covers[name]
  return <div className={'cover-art '+style} aria-hidden="true">
    {style==='n8n' && <svg viewBox="0 0 400 170" className="pattern" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#f55c80" strokeWidth="1.25">
      <g opacity=".42"><path d="M-20 142H44Q56 142 56 130V111Q56 99 68 99H85 M-10 124H23Q34 124 34 113V72Q34 59 47 59H90 M65 -10V15Q65 26 76 26H104Q118 26 118 40 M286 162V141Q286 130 300 130H326Q338 130 338 118V88Q338 74 351 74H422 M315 99H301 M315 99V54Q315 42 326 42H355 M315 163H365Q379 163 379 153V118Q379 107 392 107H405"/></g>
      {[ [56,126],[75,59],[90,99],[117,42],[315,99],[354,42],[338,96],[378,126],[285,155] ].map(([x,y])=><circle key={x} cx={x} cy={y} r={3.5} fill="#281927" opacity=".8"/>)}
    </svg>}
    {style==='excalidraw' && <svg viewBox="0 0 400 170" className="pattern" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#8c75e8" strokeLinecap="round" strokeWidth="2">
      <path d="M42 66Q85 17 130 40Q144 51 130 53Q115 54 127 43Q153 24 182 38 M172 26 183 38 169 44 M270 121Q322 158 365 106M356 109 366 105 367 115"/>
      <path d="M300 24 304 42M294 34 311 31 M319 46 326 36 M327 48 335 46 M97 120 90 140 70 132 76 114Z M96 120 89 139 71 131" stroke="#f8a744"/>
      <path d="M32 100Q27 122 42 126T57 112Q53 101 34 101M32 102Q24 124 45 126 M185 118Q215 113 261 117L236 120"/>
    </svg>}
    {style==='supabase' && <svg viewBox="0 0 400 170" className="pattern" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#32ce94" strokeWidth=".75">
      {Array.from({length:18},(_,i)=><path key={i} opacity={.08+i*.02} d={`M${-134+i*8} -10 L${24+i*8} 180 M${230+i*9} 180 L${383+i*9} -10`}/>)}
    </svg>}
    <div className="wordmark"><svg viewBox="0 0 24 24" fill={'#'+icon.hex} aria-hidden="true"><path d={icon.path}/></svg>{title}</div>
  </div>
}
function Preview({repo:r,discover}:{repo:Repo;discover:boolean}){
  const [failed,setFailed]=useState(false)
  const [noAvatar,setNoAvatar]=useState(false)
  const [original,setOriginal]=useState(false)
  const branded=discover && !!covers[r.full_name] && !failed
  return <div className="preview" style={{'--language':langColors[r.language||'']||'#7755ee'} as CSSProperties}>
    {!failed && <img className="opengraph" src={'https://opengraph.githubassets.com/1/'+r.full_name} alt="" loading="lazy"
      referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>}
    {failed && <div className="fallback">
      {r.avatar_url && !noAvatar ? <img loading="lazy" src={r.avatar_url} alt="" referrerPolicy="no-referrer" onError={()=>setNoAvatar(true)}/> : <span>{r.full_name.charAt(0).toUpperCase()}</span>}
      <strong>{r.full_name.split('/')[1]}</strong>
    </div>}
    {branded && !original && <CoverArt name={r.full_name}/>}
    {branded && <button className="iconbtn show-og" title={original?'Вернуть обложку':'Превью GitHub'} aria-label={original?'Вернуть обложку':'Превью GitHub'} onClick={()=>setOriginal(!original)}>{original?<EyeOff/>:<Eye/>}</button>}
  </div>
}
const number = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1})
function stars(n:number) {
  return n>=1000 ? number.format(n/1000)+'k':number.format(n)
}
function updated(value:string|null,now:string) {
  if(!value) return 'Нет даты'
  const days=elapsed(value,now)
  return days<=0 ? 'Сегодня' : days===1 ? 'Вчера' : days<7 ? days+' дн. назад' : shortDate(value)
}
type Props = {repo:Repo; asOf:string; saved:boolean; onSave:()=>void; discover:boolean; setTopic:(t:string)=>void}
export function Card({repo:r,asOf,saved,onSave,discover,setTopic}:Props) {
  const [owner,name]=r.full_name.split('/')
  const fresh=isNew(r,asOf)
  const trending=(r.growth_7d??0)>0
  const topics = [...r.topics].sort((a,b)=>Number(b===r.language?.toLowerCase() || b===name.toLowerCase())-Number(a===r.language?.toLowerCase() || a===name.toLowerCase()))
  return <article className="card">
    <Preview repo={r} discover={discover}/>
    <div className="content">
      <div className="headline">
        <h2 title={r.full_name}><a href={'https://github.com/'+r.full_name} target="_blank" rel="noopener noreferrer" aria-label={r.full_name+' на GitHub, новая вкладка'}>
          <span>{owner}/</span><strong>{name}</strong></a></h2>
        <span className="stars" title={r.stars.toLocaleString('ru-RU')+' звёзд'}><Star size={16} fill="#ffbc26" stroke="#efa719"/>{stars(r.stars)}</span>
        {r.language && <span className="language"><i style={{background:langColors[r.language]??'#828ba2'}}/>{r.language}</span>}
      </div>
      {(fresh || trending || r.growth_30d!=null) && <div className="badges flex flex-wrap gap-1.5">
        {fresh && <span className="new">Новое</span>}
        {trending && <span className="trending"><TrendingUp size={13}/> Растёт +{r.growth_7d!.toLocaleString('ru-RU')} за неделю</span>}
        {r.growth_30d!=null && <span className={r.growth_30d>0?'trending':'delta'}>{r.growth_30d>0?'+':''}{r.growth_30d.toLocaleString('ru-RU')} за 30 дней</span>}
      </div>}
      <div className="description">
        <p><b>Что это</b> {r.what}</p>
        <p><b>Зачем</b> {r.why || 'Автор не указал. Подробнее в README на GitHub.'}</p>
      </div>
      <div className="tags">{topics.slice(0,3).map(t=><button title={t} key={t} onClick={()=>setTopic(t)}>{t}</button>)}
        {topics.length>3 && <span title={topics.slice(3).join(', ')}>+{topics.length-3}</span>}
      </div>
      <div className="foot">
        <span title={r.pushed_at ? 'Последнее обновление '+shortDate(r.pushed_at) : ''}><Clock3/>{updated(r.pushed_at,asOf)}</span>
        {r.ai && <span className="ai" title="Описание сгенерировано ИИ. Сверяйте сведения с README."><Sparkles/>Описание сгенерировано ИИ</span>}
        {!r.ai && <span>Описание с GitHub <ArrowUpRight/></span>}
      </div>
    </div>
    <button className="iconbtn save" aria-label={(saved?'Убрать из закладок ':'В закладки ')+r.full_name}
      aria-pressed={saved} title={saved?'Убрать из закладок':'В закладки'} onClick={onSave}>
      <Bookmark fill={saved?'currentColor':'none'}/>
    </button>
  </article>
}
