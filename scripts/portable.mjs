// Make a standalone copy from the exact dist files. Nothing else is read.
import fs from 'node:fs'
const read = p => fs.readFileSync('dist/'+p,'utf8')
const uri = (p,mime) => 'data:'+mime+';base64,'+fs.readFileSync('dist/'+p).toString('base64')
const src=read('index.html')
const json=JSON.stringify(JSON.parse(read('repos.json'))).replaceAll('<','\\u003c')
const html=src.replace(/<link [^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/,(_,path)=>{
  const css = read(path).replace(/url\((["']?)(?:\.\/)?([^)'"]+\.woff2)\1\)/g,(_,q,file)=>'url('+uri('assets/'+file,'font/woff2')+')')
  return '<style>'+css+'</style>'
}).replace('./radar.svg',()=>uri('radar.svg','image/svg+xml'))
.replace(/<script [^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/,(_,path)=>
  '<script type="application/json" id="catalog">'+json+'</script><script type="module">'+read(path).replaceAll('</script','<\\/script')+'</script>')
if(!html.includes('id="catalog"') || !html.includes('<style>') || html.includes('href="./assets/')) throw Error('Unrecognized build output')
fs.writeFileSync('RepoRadar.html',html)
