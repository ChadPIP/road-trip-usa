'use strict'
const assert=require('node:assert/strict'),fs=require('fs'),{chromium}=require('@playwright/test'),git=require('node:child_process').execFileSync
process.chdir(__dirname+'/..')
const previous='a60aa2fb08fc2667906f61fc7677d4fd8dc98fc5'
const old=f=>git('git',['show',previous+':'+f],{maxBuffer:8000000})
const host='https://chadpip.github.io/road-trip-usa/'
async function resume(b,c,count){
 const p=await b.newPage({viewport:{width:375,height:812},reducedMotion:'reduce'})
 try{
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 let before=true
 const prior=old(c+'.html')
 await p.route('**/*',route=>{
  const key=new URL(route.request().url()).pathname.slice('/road-trip-usa/'.length)||'index.html'
  if(!['index.html',c+'.html','source/routes.js','source/routes.css','source/music.js','source/standings.js','source/standings.css'].includes(key))return route.abort()
  return route.fulfill({body:before&&key===c+'.html'?prior:fs.readFileSync(key),contentType:key.endsWith('.css')?'text/css':key.endsWith('.js')?'text/javascript':'text/html;charset=utf-8'})
 })
 async function enter(){
  await p.goto(host+'?before='+Number(before)+'#'+c)
  const f=p.frameLocator('iframe')
  await f.locator('#daily').click({timeout:4500})
  if(await f.locator('#begin').count())await f.locator('#begin').click()
  return p.frames().find(v=>v.url().includes('/'+c+'.html'))
 }
 const snapshot=f=>f.evaluate(()=>({ids:run.ids,points:score(),phase:run.phase,rows:run.rows,rank:fleet().me.rank,field:fleet().all.map(x=>[x.id,x.p,x.rank]),runs:profile.runs}))
 const f=await enter()
 for(let j=0;j<count;j++){
  await f.locator('#answer').waitFor({timeout:3000})
  await f.evaluate(()=>{const a=document.querySelector('#answer');a.value=decks[run.ids[run.rows.length]].a[0][0];a.form.requestSubmit()})
  await f.locator('#next:enabled').waitFor({timeout:4000})
  if(j<count-1||count===5)await f.locator('#next').click()
 }
 const snap=await snapshot(f)
 before=false
 const after=await enter()
 await after.locator(count===5?'.mileage':'#next:enabled').waitFor({timeout:4000})
 const next=await snapshot(after)
 assert.deepEqual(next,snap)
 assert.deepEqual(errors,[])
 console.log(c,snap.phase,snap.points,snap.rank,'all 1,001 positions retained')
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch()
 try{for(const n of [2,5])await Promise.all(['me','mn','ny','ca','us'].map(c=>resume(b,c,n)))}finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
