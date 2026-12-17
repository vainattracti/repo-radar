import {createRoot} from 'react-dom/client'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Bookmark, Check, Compass, Flame, LayoutGrid, Link2, List, Moon, Radar, Search, SearchX, Sparkles, Sun, TrendingUp, X} from 'lucide-react'
import {Card} from './Card'
import {FilterBar} from './Filters'
import {Orbit} from './Orbit'
import {defaults,filterData,growth,indexCatalog,loadLocal,makeURL,plural,readURL,shortDate,storeLocal,type Data,type Filters} from './catalog'
import './styles.css'

const sorts=[['discover','Интересное',Compass],['popular','Популярное',Flame],['new','Новое',Sparkles],['growth','Растёт быстрее',TrendingUp]] as const
const blank:Data={as_of:'',repos:[]}
const PAGE=18
async function getData():Promise<Data>{
  const embedded=document.querySelector('#catalog')
  const result=embedded ? JSON.parse(embedded.textContent||'') :
    await fetch(import.meta.env.BASE_URL+'repos.json').then(res=>{
      if(!res.ok) throw Error()
      return res.json()
    })
  if(!Array.isArray(result?.repos) || !result.as_of) throw Error()
  return result
}
function App(){
  const [load,reload]=useState(0)
  const [data,setData]=useState<Data>(blank)
  const [error,setError]=useState(false)
  const [f,set]=useState(readURL)
  const [dark,toggleDark]=useState(()=>loadLocal('dark',window.matchMedia('(prefers-color-scheme: dark)').matches))
  const [list,setList]=useState(()=>loadLocal('list',false))
  const [saved,bookmarks]=useState(()=>new Set(loadLocal<number[]>('saved',[])))
  const [shared,share]=useState(false)
  const [copyable,setCopyable]=useState('')
  const [count,more]=useState(PAGE)
  const input=useRef<HTMLInputElement>(null)
  const sentinel=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    let live=true
    setError(false)
    getData().then(d=>{if(live)setData(d)}).catch(()=>{if(live)setError(true)})
    return ()=>{live=false}
  },[load])
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light'
    storeLocal('dark',dark)
  },[dark])
  useEffect(()=>{storeLocal('saved',[...saved])},[saved])
  useEffect(()=>{storeLocal('list',list)},[list])
  useEffect(()=>{
    const back=()=>{set(readURL());more(PAGE)}
    function hotkey(e:KeyboardEvent){
      if(e.key==='/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) && !document.querySelector('dialog[open]')){
        e.preventDefault(); input.current?.focus()
      }
    }
    addEventListener('keydown',hotkey)
    addEventListener('popstate',back)
    return ()=>{removeEventListener('keydown',hotkey);removeEventListener('popstate',back)}
  },[])
  const index=useMemo(()=>indexCatalog(data.repos),[data])
  const matches=useMemo(()=>filterData(data,index,f,saved),[data,index,f,saved])
  const hasMore=count<matches.length
  useEffect(()=>{
    if(!sentinel.current || !hasMore || !('IntersectionObserver' in window))return
    const observer=new IntersectionObserver(entries=>{
      if(entries[0].isIntersecting)more(n=>n+PAGE)
    },{rootMargin:'500px'})
    observer.observe(sentinel.current)
    return ()=>observer.disconnect()
  },[count,hasMore,matches])
  const patch=(p:Partial<Filters>)=>{
    const next={...f,...p}
    set(next); more(PAGE);setCopyable('');share(false)
    const url=makeURL(next)
    if(url!==location.href) {
      try {
        if('q' in p || 'min' in p || 'max' in p) history.replaceState(null,'',url)
        else history.pushState(null,'',url)
      } catch { /* Some browsers limit history changes for local HTML files. */ }
    }
  }
  function save(id:number) {
    const next=new Set(saved)
    if(!next.delete(id))next.add(id)
    bookmarks(next)
  }
  async function copy(){
    const url=makeURL({...f,saved:false})
    if(location.protocol==='file:') {
      setCopyable(new URL(url).search || 'Фильтры не выбраны')
      return
    }
    try {await navigator.clipboard.writeText(url); share(true);setTimeout(()=>share(false),2200)}
    catch {setCopyable(url)}
  }
  const waiting=f.sort==='growth' && !data.repos.some(r=>growth(r,f.period)!=null)
  const loading=!data.as_of && !error
  const emptySaved=f.saved&&!data.repos.some(r=>saved.has(r.id))
  const anyFilters=!!(f.q || f.min || f.max || f.lang || f.category || f.license || f.topic || f.updated || f.created || !f.hide)
  return <>
    <header>
      <div className="shell topbar">
        <a className="brand" href="./" onClick={e=>{e.preventDefault();patch(defaults)}}><span><Radar size={25} strokeWidth={2.2}/></span>RepoRadar</a>
        <nav className="flex items-stretch">
          <button aria-pressed={!f.saved} onClick={()=>patch({...defaults})}><LayoutGrid/>Каталог</button>
          <button aria-pressed={f.saved} onClick={()=>patch({...defaults,saved:true})}><Bookmark/>Закладки{saved.size>0&&<em>{saved.size}</em>}</button>
        </nav>
        <div className="tools">
          {data.as_of&&<span className="status"><i/>Обновлено {shortDate(data.as_of)}</span>}
          <button className="iconbtn" title={dark?'Светлая тема':'Тёмная тема'} aria-label={dark?'Светлая тема':'Тёмная тема'} onClick={()=>toggleDark(!dark)}>{dark?<Sun/>:<Moon/>}</button>
        </div>
      </div>
    </header>
    <main>
      <section className="hero">
        <div className="shell relative">
          <Orbit/>
          <div className="hero-left relative">
            <h1>{f.saved?'Мои закладки':'Каталог проектов GitHub'}</h1>
            <div className="searchbox">
              <Search size={22}/>
              <input aria-label="Поиск проектов" ref={input} value={f.q} maxLength={160}
                placeholder="Поиск по названию, описанию или топикам" type="search"
                onChange={e=>patch({q:e.target.value})} onKeyDown={e=>{if(e.key==='Escape')patch({q:''})}}/>
              {f.q ? <button className="iconbtn" aria-label="Очистить поиск" onClick={()=>{patch({q:''});input.current?.focus()}}><X/></button>:<kbd>/</kbd>}
            </div>
            <FilterBar repos={data.repos} filters={f} patch={patch}/>
          </div>
        </div>
      </section>
      <div className="shell results">
        <div className="toolbar">
          <div className="sorts">{sorts.map(([id,label,Icon])=>
            <button key={id} aria-pressed={f.sort===id} onClick={()=>patch({sort:id})}><Icon/>{label}</button>)}
          </div>
          <div className="bar-right flex items-center">
            <span className="resultcount" role="status">{data.as_of&&matches.length+' '+plural(matches.length)}</span>
            <button className="iconbtn share" title="Скопировать ссылку с фильтрами" aria-label="Скопировать ссылку с фильтрами" onClick={copy}>
              {shared?<Check/>:<Link2/>}
            </button>
            <div className="layout flex items-center">
              <button className="iconbtn" aria-label="Сетка" aria-pressed={!list} onClick={()=>setList(false)}><LayoutGrid/></button>
              <button className="iconbtn" aria-label="Список" aria-pressed={list} onClick={()=>setList(true)}><List/></button>
            </div>
          </div>
        </div>
        {shared&&<div className="toast" role="status">Ссылка скопирована</div>}
        {copyable&&<div className="copyline"><span>{location.protocol==='file:'?'Параметры фильтров без пути к файлу':'Ссылка'}</span><input readOnly value={copyable} onFocus={e=>e.target.select()}/><button className="iconbtn" aria-label="Скрыть ссылку" onClick={()=>setCopyable('')}><X/></button></div>}
        {(f.sort!=='discover'||anyFilters)&&<div className="criteria">
          {f.sort==='growth'&&<div className="periods">{['7','30'].map(p=><button key={p} aria-pressed={f.period===p} onClick={()=>patch({period:p})}>За {p} дней</button>)}</div>}
          {f.sort==='new'&&<span>За последние 30 дней · от 20 звёзд</span>}
          {f.sort==='popular'&&<span>От 1 000 звёзд</span>}
          {anyFilters&&<button className="reset" onClick={()=>patch({...defaults,saved:f.saved})}>Сбросить фильтры <X size={15}/></button>}
        </div>}
        {loading?<div className="gridcards" role="status" aria-label="Загружаем проекты">{Array.from({length:6},(_,i)=><div className="skeleton" key={i}/>)}</div>
        :error?<div className="empty"><SearchX/><h2>Не удалось загрузить каталог</h2><p>Проверьте соединение и наличие файла repos.json.</p><button className="primary" onClick={()=>reload(v=>v+1)}>Повторить</button></div>
        :matches.length===0?<div className="empty">
          {emptySaved?<Bookmark/>:waiting?<TrendingUp/>:<SearchX/>}
          <h2>{emptySaved?'Закладок пока нет':waiting?'Копим историю звёзд':'Проекты не найдены'}</h2>
          <p>{emptySaved?'Нажмите на значок закладки в карточке. Выбор сохранится в этом браузере.':waiting?'Для сравнения нужны два снимка с разницей в '+f.period+' дней. Пока можно посмотреть популярные проекты.':'Попробуйте другой запрос или снимите часть фильтров.'}</p>
          <button className="primary" onClick={()=>patch({...defaults,sort:waiting?'popular':'discover'})}>{emptySaved?'Открыть каталог':waiting?'Популярное':'Сбросить фильтры'}</button>
        </div>:<>
          <div className={'gridcards'+(list?' list':'')}>
            {matches.slice(0,count).map(r=><Card key={r.id} repo={r} asOf={data.as_of} saved={saved.has(r.id)} discover={f.sort==='discover'}
              onSave={()=>save(r.id)} setTopic={t=>{patch({topic:t});window.scrollTo({top:0})}}/>)}
          </div>
          {hasMore && <button className="loadmore" ref={sentinel} onClick={()=>more(n=>n+PAGE)}>Показать ещё</button>}
        </>}
      </div>
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
