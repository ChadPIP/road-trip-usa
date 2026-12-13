'use strict'
const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('@playwright/test'),hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex')
process.chdir(__dirname+'/..')
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
const html=c=>read(c+'.html'),codes=process.argv.slice(2),work=codes.length?[...codes]:JSON.parse(html('index').match(/const games=(\[.+?\]),connected=/)[1]).map(g=>g.code)
const root='https://chadpip.github.io/road-trip-usa/',fail=[],results=[]
async function play(c,page){
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const body=html(c)
 let skipBoard=c==='us'
 const native=c==='mn'
 if(native)await page.addInitScript(()=>{window.sent=[];Object.defineProperty(navigator,'share',{value:async item=>{window.sent.push(item);throw new DOMException('Canceled','AbortError')}})})
 await page.route('**/*',r=>{
  const path=new URL(r.request().url()).pathname.split('/').pop()
  if(path==='standings.js'&&skipBoard)return r.abort()
  if(!path||path===c+'.html')return r.fulfill({body:path?body:html('index'),contentType:'text/html;charset=utf-8'})
  if(['routes.css','routes.js','music.js','standings.css','standings.js','atlas.json'].includes(path))return r.fulfill({body:read('source/'+path),contentType:path.endsWith('.css')?'text/css':path.endsWith('.js')?'text/javascript':'application/json'})
  return r.abort()
 })
 await page.goto(root+'#'+c)
 if(skipBoard){
  const retry=page.getByRole('button',{name:'Try again'})
  await retry.waitFor({timeout:3500});skipBoard=false;await retry.click({timeout:2400});await page.waitForFunction(()=>!document.querySelector('iframe').inert,null,{timeout:4000})
 }
 await page.frameLocator('iframe').locator('#daily').waitFor({timeout:6000})
 const f=page.frames().find(x=>x.url().includes('/'+c+'.html'))
 const pic=async name=>{if(process.env.TEST_OUT&&codes.length)await page.screenshot({path:process.env.TEST_OUT+'/run-'+c+'-'+name+'.png'})}
 await f.locator('#daily').click()
 if(await f.locator('#begin').count())await f.locator('#begin').click()
 for(let j=0;j<5;j++){
  await f.locator('#answer').waitFor({timeout:3000})
  assert.equal(await f.locator('.boat').count(),0)
  if(j===1&&c==='me')await pic('ask')
  await f.evaluate(j=>{
   const d=decks[run.ids[j]],field=document.querySelector('#answer')
   const k=j
   const r=window.highTest&&k===3?d.a.reduce((a,b)=>a[1]>b[1]?a:b):d.a[0]
   field.value=r[0];field.dispatchEvent(new Event('input',{bubbles:true}));field.form.requestSubmit()
  },j)
  await f.locator('#next:enabled').waitFor({timeout:7500})
  assert(await f.evaluate(j=>['#questionRank','#ranks'].every((sel,k)=>{
   const field=fleet(j,!!k),el=document.querySelector(sel)
   return el.querySelector('.mile')&&el.innerText.includes('#'+field.me.rank)
  }),j),'rank rails')
  if(j===3)await pic('round')
  await f.locator('#next').click()
 }
 await f.locator('.mileage .spread').waitFor({timeout:3000})
 if(codes.length)await page.waitForTimeout(950)
 await pic('done')
 const data=await f.evaluate(()=>{
  if(run.fieldVersion!==2)throw Error('new run unversioned')
  const f=fleet(),others=f.all.filter(x=>!x.me),rank=1+others.filter(x=>x.p>score()).length
  const b=document.querySelector('.finalrank'),xs=others.map(x=>x.p).sort((a,b)=>a-b)
  const mid=(xs[499]+xs[500])/2,end=+b.querySelector('.roadScale small:last-child').innerText.split(' ')[0].replaceAll(',','')
  const x=+b.querySelector('circle').getAttribute('cx')
  return {rank,score:score(),caption:b.getAttribute('aria-label'),ok:Math.abs(x-8-304*score()/end)<.01&&b.textContent.includes('Median '+mid)&&b.textContent.includes('#'+rank.toLocaleString('en-US'))&&document.documentElement.scrollWidth<=innerWidth+1&&document.querySelectorAll('.log button').length===5}
 })
 assert(data.ok,JSON.stringify(data))
 await f.locator('.finalrank').click({timeout:2400})
 await f.locator('dialog[open]').waitFor({timeout:2600})
 await page.keyboard.press('Escape')
 await f.locator('#sendDaily').click({timeout:2600})
 if(native){
  const items=await page.evaluate(()=>window.sent)
  assert.equal(items.length,1)
  assert.equal(new URL(items[0].url).searchParams.get('beat'),String(data.score))
  assert.equal(new URL(items[0].url).searchParams.get('game'),c)
  assert.equal(await page.locator('dialog[open]').count(),0)
  await f.locator('#showPostcard').click()
 }
 await page.locator('#clip').waitFor({timeout:2600})
 await page.locator('#close').click()
 await f.locator('#again').click({timeout:2300})
 await f.locator('#answer').waitFor({timeout:2600})
 assert(await f.evaluate(()=>!!run.solo&&run.ids.length===1&&profile.daily.rows.length===5))
 assert.deepEqual(errors,[])
 results.push({c,hash:hash(body),...data})
}
;(async()=>{
 const browser=await chromium.launch()
 async function worker(){while(work.length&&fail.length<4){
  const c=work.shift(),page=await browser.newPage({reducedMotion:process.env.MOVING?'no-preference':'reduce',viewport:{width:+process.env.WIDTH||390,height:844},timezoneId:'America/Chicago'})
  if(process.env.HIGH)await page.addInitScript(()=>window.highTest=true)
  try{await play(c,page)}catch(e){fail.push([c,e.message.slice(0,240)]);console.log(fail.at(-1),await page.locator('iframe').count())}finally{await page.close()}
 }}
 try{await Promise.all(Array.from({length:4},worker))}finally{await browser.close()}
 console.log(results.length,'passed',fail.length,'failed',codes.length?results:'')
 if(process.env.TEST_OUT&&!codes.length)fs.writeFileSync(process.env.TEST_OUT+'/standings.json',JSON.stringify({index:hash(html('index')),results,fail},null,2))
 assert(!fail.length&&!work.length)
})().catch(e=>{console.error(e.message);process.exitCode=1})
