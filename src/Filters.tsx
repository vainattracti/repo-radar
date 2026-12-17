import {useEffect,useMemo,useRef,useState} from 'react'
import {Braces, Check, ChevronDown, Layers3, SlidersHorizontal, Star, X} from 'lucide-react'
import {defaults,langColors, type Filters,type Repo} from './catalog'
type Patch=(changes:Partial<Filters>)=>void
type Props={repos:Repo[]; filters:Filters; patch:Patch}
type Menu='lang'|'category'|'stars'|'all'|''
const periods = [['','За всё время'],['1','Сегодня'],['7','За 7 дней'],['30','За 30 дней'],['90','За 90 дней'],['365','За год']]
const list=(values:string[])=>Array.from(new Set(values)).sort((a,b)=>a.localeCompare(b,'ru'))
function range(f:Filters) {
  return f.min && f.max ? f.min+'–'+f.max : f.min ? 'от '+f.min : f.max ? 'до '+f.max : ''
}
function Stars({f,set}:{f:Filters;set:Patch}){
  return <div className="range">
    <div className="grid grid-cols-2 gap-2">
      {(['min','max'] as const).map((k,i)=><input key={k} type="text" inputMode="numeric"
      value={f[k]} placeholder={i?'До':'От'} aria-label={i?'Максимум звёзд':'Минимум звёзд'}
      onChange={e=>set({[k]:e.target.value.replace(/\D/g,'').slice(0,9)})}/>)}
    </div>
    {f.max && +f.min>+f.max && <small role="alert">Минимум больше максимума</small>}
  </div>
}
function Advanced({f,patch,options,close}:{f:Filters;patch:Patch;options:Record<string,string[]>;close:()=>void}){
  const [values,set]=useState(f)
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const target=dialog.current!
    target.showModal()
    return ()=>target.close()
  },[])
  const edit:Patch=p=>set(v=>({...v,...p}))
  function select(key:'lang'|'license'|'category'|'topic'|'created'|'updated',title:string,empty:string){
    return <label className="field">{title}<select value={values[key]} onChange={e=>edit({[key]:e.target.value})}>
    {options[key] ? <><option value="">{empty}</option>{options[key].map(o=><option key={o}>{o}</option>)}</>
      : periods.map(([v,n])=><option value={v} key={v}>{n}</option>)}
    </select></label>
  }
  return <dialog ref={dialog} onCancel={close} className="advanced" aria-labelledby="filter-title" onClick={e=>{if(e.target===dialog.current)close()}}>
    <form onSubmit={e=>{e.preventDefault();patch(values);close()}}>
      <div className="flex items-center justify-between mb-5"><h2 id="filter-title">Все фильтры</h2><button type="button" className="iconbtn" aria-label="Закрыть" onClick={close}><X/></button></div>
      <div className="grid grid-cols-1 min-[490px]:grid-cols-2 gap-4">
        {select('lang','Язык','Все языки')}{select('license','Лицензия','Все лицензии')}
        {select('category','Категория','Все категории')}
        <label className="field">Топик<input list="topics" placeholder="Все топики" value={values.topic}
          onChange={e=>edit({topic:e.target.value.toLowerCase().slice(0,80)})}/><datalist id="topics">{options.topic.map(t=><option key={t} value={t}/>)}</datalist></label>
        {select('created','Создано','')}{select('updated','Обновлялось','')}
        <div className="field col-span-full">Количество звёзд<Stars f={values} set={edit}/></div>
      </div>
      <label className="switch"><input type="checkbox" checked={values.hide} onChange={e=>edit({hide:e.target.checked})}/><span/>Скрыть архивные</label>
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="muted" onClick={()=>set({...defaults,q:f.q,sort:f.sort,saved:f.saved,period:f.period})}>Сбросить</button>
        <button disabled={!!values.max && +values.min>+values.max} className="primary">Применить</button>
      </div>
    </form>
  </dialog>
}
export function FilterBar({repos,filters:f,patch}: Props) {
  const [menu,open]=useState<Menu>('')
  const root=useRef<HTMLDivElement>(null)
  const options=useMemo(()=>({
    lang:list(repos.map(r=>r.language||'Не указан')),
    category:list(repos.map(r=>r.category)),
    topic:list(repos.flatMap(r=>r.topics)),
    license:list(repos.map(r=>r.license||'Не указана'))
  }),[repos])
  useEffect(()=>{
    if(!menu) return
    const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))open('')}
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')open('')}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[menu])
  const active=[
    {label:f.topic,reset:{topic:''}},
    {label:f.license,reset:{license:''}},
    {label:f.created && 'Создано за '+f.created+' дн.',reset:{created:''}},
    {label:f.updated && 'Обновлялось за '+f.updated+' дн.',reset:{updated:''}},
    {label:!f.hide && 'С архивными',reset:{hide:true}},
  ].filter(x=>x.label)
  const quick=[['lang','Язык',Braces],['category','Категория',Layers3],['stars','Звёзды',Star]] as const
  return <div ref={root} className="filterwrap">
    <div className="filters">
      {quick.map(([k,label,Icon])=>{
        const current=k==='stars'?range(f):f[k]
        return <div key={k} className={'filter '+k}>
          <button className="quick" aria-expanded={menu===k} data-active={!!current}
            onClick={()=>open(menu===k?'':k)}><Icon/><span>{current||label}</span><ChevronDown/></button>
          {menu===k && <div className="popover">
            {k==='stars'? <>
              <Stars f={f} set={patch}/>
              {['','100','1000','10000','50000'].map(n=><button key={n} onClick={()=>{patch({min:n,max:''});open('')}}>{n?'От '+Number(n).toLocaleString('ru-RU'):'Любое количество'}</button>)}
              <button className="done" onClick={()=>open('')}>Готово</button>
            </> : ['',...options[k]].map(v=><button key={v} onClick={()=>{patch({[k]:v});open('')}}>
              {k==='lang'&&v&&<i style={{background:langColors[v]||'#98a0ac'}}/>}
              {v || (k==='lang'?'Все языки':'Все категории')}{current===v&&<Check size={16}/>}</button>)}
          </div>}
        </div>
      })}
      <button className="quick more" data-active={active.length>0} onClick={()=>open('all')}><SlidersHorizontal/>Все фильтры{active.length>0&&<em>{active.length}</em>}</button>
    </div>
    {active.length>0&&<div className="chips flex flex-wrap gap-2 mt-3">{active.map((item,i)=><button onClick={()=>patch(item.reset)} key={i}>{item.label}<X size={14}/></button>)}</div>}
    {menu==='all' && <Advanced options={options} f={f} patch={patch} close={()=>open('')}/>}
  </div>
}
