'use strict'
const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('@playwright/test')
process.chdir(__dirname+'/..')
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
const codes=JSON.parse(read('index.html').match(/const games=(\[.+?\]),connected=/)[1]).map(g=>g.code),stats=[]
const args=process.argv.slice(2),queue=args.length?[...args]:[...codes]
async function check(p,c){
 await p.goto('https://road.example/index.html?test='+c+'#'+c)
 await p.frameLocator('iframe').locator('#daily').waitFor({timeout:5000})
 const f=p.frames().find(x=>x.url().includes('/'+c+'.html'))
 const result=await f.evaluate(c=>{
  const rows=[]
  for(let i=0;i<14;i++){
   const seed=20799+31*i,game={seed,ids:scheduleDeck(seed,true),mode:'daily',fieldVersion:2}
   const scores=simulated(game,4,true).map(x=>x.p).sort((a,b)=>a-b)
   if(scores.length!==1000||game.ids.length!==5)throw Error(c)
   const raw=Array(1000).fill(0)
   for(let j=0;j<5;j++){
    const round=simulated(game,j,false),cumulative=simulated(game,j,true)
    for(let k=0;k<1000;k++){
     const a=round[k],value=decks[game.ids[j]].a[a.i]?.[1]||0
     if(a.p!==value||Math.round((raw[k]+=value)*.8)!==cumulative[k].p)throw Error('score mismatch '+c+' '+seed)
    }
   }
   const pct=m=>scores.filter(x=>x<=m).length/10
   rows.push({seed,ids:game.ids,median:(scores[499]+scores[500])/2,low:pct(29),forty:pct(40),fifty:pct(50),strong:pct(300)})
  }
  return {c,rows}
 },c)
 stats.push(result)
}
;(async()=>{
 const b=await chromium.launch()
 try{
 await Promise.all(Array.from({length:3},async()=>{
  const p=await b.newPage({reducedMotion:'reduce'})
  await p.route('**/*',route=>{
   const f=new URL(route.request().url()).pathname.slice(1)
   if(!/^(?:[a-z]+\.html|source\/(?:routes|music|standings)\.(?:css|js))$/.test(f))return route.abort()
   return route.fulfill({body:read(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8'})
  })
  while(queue.length)await check(p,queue.shift())
 }))
 }finally{await b.close()}
 const rows=stats.flatMap(x=>x.rows),A=key=>rows.map(x=>x[key])
 const summary=Object.fromEntries(['low','forty','fifty','median','strong'].map(k=>[k,[Math.min(...A(k)),Number((A(k).reduce((a,b)=>a+b,0)/rows.length).toFixed(2)),Math.max(...A(k))]]))
 console.log(stats.length,rows.length,summary)
 const bad=stats.filter(x=>x.rows.some(r=>r.low>10||r.forty<16||r.forty>24||r.fifty<16||r.fifty>24||Math.abs(r.median-250)>6))
 if(process.env.TEST_OUT)fs.writeFileSync(process.env.TEST_OUT+'/daily-field.json',JSON.stringify({summary,stats,bad},null,2))
 assert.equal(bad.length,0,bad.map(x=>x.c).join(','))
})().catch(e=>{console.error(e.message);process.exitCode=1})
