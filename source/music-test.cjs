'use strict'
const {chromium}=require('@playwright/test'),digest=v=>require('node:crypto').createHash('sha256').update(v).digest('hex'),fs=require('fs'),assert=require('node:assert/strict')
process.chdir(__dirname+'/..')
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),index=Object.fromEntries(JSON.parse(read('index.html').match(/const games=(\[.+?\]),connected=/)[1]).map(g=>[g.code,g.href])),args=process.argv.slice(2),codes=args.length?[...args]:Object.keys(index).filter(x=>x!=='index'),records=[],fail=[]
async function check(b,c){
 const p=await b.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'})
 const html=read(index[c])
 let loaded=0
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4500)
 try{
 await p.route('**/*',route=>{
  const k=new URL(route.request().url()).pathname.split('/').pop()
  if(k==='')return route.fulfill({body:read('index.html'),contentType:'text/html;charset=utf-8'})
  if(k===c+'.html')return route.fulfill({body:html,contentType:'text/html;charset=utf-8'})
  if(k==='music.js')loaded++
  if(['routes.css','routes.js','music.js','standings.js','standings.css'].includes(k))return route.fulfill({body:read('source/'+k),contentType:k.endsWith('.css')?'text/css':'text/javascript'})
  return route.abort()
 })
 await p.goto('https://chadpip.github.io/road-trip-usa/#'+c)
  const chooser=p.frameLocator('iframe').locator('#audio')
  await chooser.waitFor()
  const pre=p.frames().find(x=>x.url().includes('/'+c+'.html'))
  assert(await pre.evaluate(()=>!profile.sound&&(!ctx||ctx.state!=='running')),'autoplay on cold start')
  await chooser.click()
 const f=p.frames().find(x=>x.url().includes('/'+c+'.html'))
 await f.waitForFunction(()=>ctx?.state==='running')
 if(['us','mn','me'].includes(c)){
  await p.click('#pick')
  await f.waitForFunction(()=>master.gain.value<.001)
  await p.keyboard.press('Escape')
  await f.waitForFunction(()=>master.gain.value>.5)
 }
 const played=await f.evaluate(async()=>{
  const el=id=>document.querySelector(id),events=[]
  const sleep=ms=>new Promise(r=>setTimeout(r,ms))
  const wait=async q=>{for(let t=0;t<100;t++){if(el(q))return;await sleep(20)}throw Error('Missing '+q+' '+document.body.innerText.slice(0,80))}
  for(const k of ['cue','finish','retry']){
   const play=roadBand[k]
   roadBand[k]=(...v)=>{events.push([k,...v]);return play(...v)}
  }
  Object.defineProperty(document,'hidden',{configurable:true,value:true})
  document.dispatchEvent(new Event('visibilitychange'))
  const tick=async()=>{const start=ctx.currentTime;for(let n=0;n<50&&ctx.state==='running'&&ctx.currentTime-start<.16;n++)await sleep(15)}
  await tick()
  const quietWhileHidden=ctx.state==='suspended'||master.gain.value<.001
  delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'));await sleep(30);await tick()
  const resumed=master.gain.value>.5
  el('#daily').click();el('#begin')?.click()
  for(let i=0;i<5;i++){
   await wait('#answer')
   const d=decks[run.ids[i]],field=el('#answer')
   const submit=v=>{field.value=v;field.dispatchEvent(new Event('input',{bubbles:true}));field.form.requestSubmit()}
   if(!i)submit('zzqzzyzzz')
   if(i===2)el('#pass').click()
   else submit((i===3?d.a.reduce((a,b)=>a[1]>b[1]?a:b):d.a[0])[0])
   await wait('#next:enabled')
   if(i===0)await sleep(160)
   el('#next').click()
  }
  await wait('.done .ticket')
  const check=run.rows.map(r=>tier(r.p))
  el('#audio').click();await tick()
  return {events,check,quietWhileHidden,resumed,quiet:!profile.sound&&master.gain.value<.001}
 })
 assert.deepEqual(played.events.filter(r=>r[0]==='cue').map(r=>r[1]),played.check)
 assert.equal(played.events.filter(r=>r[0]==='finish').length,1)
 assert.equal(played.events.filter(r=>r[0]==='retry').length,1)
 if(args.length)console.log(c,played);assert(played.quiet,'mute');assert(played.quietWhileHidden&&played.resumed,'background')
 assert.equal(loaded,1)
 if(['us','mn','me'].includes(c)){
  await p.reload()
  const mute=p.frameLocator('iframe').locator('#audio')
  await mute.waitFor()
  assert.equal(await mute.getAttribute('aria-pressed'),'false')
 }
 assert.deepEqual(errors,[])
 records.push({c,sound:digest(read('source/music.js')),test:digest(html),...played})
 }catch(e){fail.push([c,e.message.slice(0,200),errors.slice(0,3)]);console.log(fail.at(-1))}
 finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch()
 try{await Promise.all(Array.from({length:3},async()=>{while(codes.length&&fail.length<4)await check(b,codes.shift())}))}
 finally{await b.close()}
 console.log(records.length,'passed',fail.length,'failed')
 if(!args.length&&process.env.SOUND_RESULTS)fs.writeFileSync(process.env.SOUND_RESULTS,JSON.stringify({records,fail},null,2))
 assert(!fail.length)
})().catch(e=>{console.error(e);process.exitCode=1})
