const {chromium}=require('@playwright/test'),fs=require('fs'),assert=require('node:assert/strict')
process.chdir(__dirname+'/..')
;(async()=>{
 const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(3500)
 try{
 await p.route('**/*',r=>{
  const path=new URL(r.request().url()).pathname.replace('/road-trip-usa/','')||'index.html'
  if(!/^(source\/atlas.json|source\/(?:routes|standings|music)\.(css|js)|[a-z]+.html)$/.test(path))return r.abort()
  return r.fulfill({path,contentType:({html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json'})[path.split('.').pop()]})
 })
 await p.goto('https://chadpip.github.io/road-trip-usa/')
 await p.frameLocator('iframe').locator('#daily').waitFor()
 const inner=p.frameLocator('iframe')
 await inner.locator('#help').click()
 await inner.locator('#mapInfo summary').click()
 assert.equal(await inner.locator('#mapInfo a').count(),3)
 await p.keyboard.press('Escape')
 await p.click('#pick');await p.waitForSelector('.roadMap')
 const shot=name=>p.screenshot({path:'../route-'+name+'.png'})
 assert.equal(await p.locator('.shortcuts a:first-child').getAttribute('href'),'#us')
 assert.equal(await p.locator('.routes a[href^=https]').count(),0)
 await shot('mobile')
 for(const width of [320,390,866,1100]){
  await p.setViewportSize({width,height:844})
  assert(await p.evaluate(()=>[...document.querySelectorAll('.eastKeys a,.westKeys a')].every(a=>a.offsetWidth>=44&&a.offsetHeight>=44)&&document.querySelector('#list').scrollWidth<=document.querySelector('#list').clientWidth),width)
 }
 await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
 const violations=await p.evaluate(async()=> (await axe.run(document.querySelector('dialog'))).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target]))
 console.log('dialog accessibility',violations)
 await p.setViewportSize({width:1100,height:940});await shot('wide')
 await p.setViewportSize({width:320,height:730})
 const check=await p.evaluate(()=>{
  const expected=games.filter(g=>g.code!=='us'),links=s=>Array.from(document.querySelectorAll(s),a=>a.getAttribute('href'))
  const map=links('.maps>.roadMap a')
  for(const el of document.querySelectorAll('.roadMap .land text')){
   const path=el.previousElementSibling
   if(!path.isPointInFill(new DOMPoint(+el.getAttribute('x'),+el.getAttribute('y'))))throw Error(el.textContent)
  }
  document.querySelector('#routeTools button:last-child').click()
  const grid=links('.routeGrid a')
  return expected.filter(g=>!map.includes('#'+g.code)||!grid.includes('#'+g.code))
 })
 assert.deepEqual(check,[])
 for(const [q,k] of Object.entries({'84101':'ut','84770':'ut','84601':'ut','84003':'ut','UT':'ut','utah':'ut','02840':'ri','07102':'nj','96815':'hi','99501':'ak','00000':'','8410':'','new':'many','usa':'us'})){
  await p.fill('#filter',q)
  const links=p.locator('.routeGrid a')
  if(k==='many')assert(await links.count()>1)
  else if(k)assert.equal(await links.getAttribute('href'),'#'+k,q)
  else assert.equal(await links.count(),0,q)
 }
 await p.fill('#filter','84101');await p.keyboard.press('Enter')
 await p.waitForURL('**/#ut');await p.frameLocator('iframe').locator('#daily').waitFor()
 await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.location.pathname.endsWith('/ut.html')&&!document.querySelector('iframe').hasAttribute('data-loading'))
 await shot('ut')
 await p.click('#pick');await p.click('.eastKeys a[href="#ri"]')
 await p.waitForURL('**/#ri');await p.goBack();await p.waitForURL('**/#ut')
 await p.click('#pick');await p.click('.westKeys a[href="#nj"]');await p.waitForURL('**/#nj')
 await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.location.pathname.endsWith('/nj.html'))
 await p.click('#pick');await p.click('.island.hi');await p.waitForURL('**/#hi')
 await p.waitForFunction(()=>document.querySelector('iframe').contentWindow.location.pathname.endsWith('/hi.html'))
 await p.click('#pick');await p.click('.shortcuts .national');await p.waitForURL('**/#us')
 await p.click('#pick');await p.keyboard.press('Escape');assert(await p.locator('#pick').evaluate(n=>n===document.activeElement))
 await p.click('#send');await p.waitForSelector('dialog.post');await p.keyboard.press('Escape')
 for(const c of await p.evaluate(()=>games.map(g=>g.code))){
  await p.evaluate(c=>location.hash=c,c)
  await p.waitForFunction(c=>{let frame=document.querySelector('iframe');return frame.contentWindow.location.pathname.endsWith('/'+c+'.html')&&!frame.hasAttribute('data-loading')&&!!frame.contentDocument.querySelector('#daily')},c)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),c)
 }
 await p.route('**/source/atlas.json',r=>r.abort())
 await p.click('#pick');await p.waitForSelector('.routeGrid')
 assert.equal(await p.locator('.routeGrid a').count(),51)
 await p.fill('#filter','Utah');assert.equal(await p.locator('.routeGrid a').getAttribute('href'),'#ut')
 assert.deepEqual(errors,[])
 console.log('Passed 50 map/list destinations, 14 searches, Utah, Rhode Island, back, focus, share')
 }finally{console.log(errors);await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
