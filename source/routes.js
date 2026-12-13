// Coordinates on the 975px US Atlas Albers projection. Small coastal states also have direct controls.
const labels={wa:[127,54],or:[95,126],ca:[61,280],id:[192,156],nv:[124,234],ut:[233,266],az:[202,379],mt:[281,91],wy:[290,179],co:[319,274],nm:[295,378],nd:[425,101],sd:[421,160],ne:[429,238],ks:[450,308],ok:[478,380],tx:[430,459],mn:[528,123],ia:[542,228],mo:[566,299],ar:[557,373],la:[564,464],wi:[601,171],il:[611,262],ms:[611,444],mi:[687,192],in:[669,251],oh:[721,248],ky:[691,319],tn:[680,357],al:[670,428],ga:[735,423],fl:[797,535],sc:[788,386],nc:[816,353],va:[805,299],wv:[762,282],pa:[807,226],ny:[840,159],me:[922,84],ak:[105,518],hi:[319,589]}
function choose(){
 turn++;modal.classList.remove('post');modal.classList.add('routes')
 $('#title').textContent='Where to next?'
 $('#note').textContent=''
 search.placeholder=innerWidth<480?'State or ZIP':'State, abbreviation or ZIP code';res.hidden=true;list.hidden=search.hidden=false;search.value=''
 const states=games.filter(g=>g.ready&&g.code!=='us')
 let view='Map',atlas=null,failed=false
 const link=g=>'<a href="#'+g.code+'"'+(g===current?' data-current aria-current="page"':'')+'><b>'+g.code.toUpperCase()+'</b>'+g.name+'</a>'
 const national='<a class="national" href="#us"><svg viewBox="0 0 108 68" aria-hidden="true"><circle cx="49" cy="32" r="25" fill="#ffcc63"/><path fill="#e78341" d="M0 30 22 16 40 31 71 12 100 27V68H0"/><path fill="#a0462b" d="M0 34 15 28 28 34 65 27 87 30 105 24V68H0"/><path fill="#f6b955" d="M0 40H108V68H0"/><path fill="#103c44" d="M0 0H8V6H13V21H16V30H20V39H26V45H0M76 41V35H81V22H85V8H94V28H100V38L108 48H71Z"/><path fill="#123740" d="M26 68 53 40H57L85 68Z"/><path stroke="#ffdf83" stroke-dasharray="8 4" d="M55 68V42"/></svg><span>Road Trip USA<small>Play the national game</small></span><span aria-hidden="true">›</span></a>'
 function draw(){
  const q=search.value.trim().toLowerCase(),zip=/^\d{5}$/.test(q)
  const exact=games.find(g=>g.code===q||g.name.toLowerCase()===q||g.code==='us'&&['usa','national'].includes(q))
  let matches=exact?[exact]:zip?states.filter(g=>atlas?.zip[g.code].some(([a,b])=>+q>=a&&+q<=b)):states.filter(g=>g.name.toLowerCase().includes(q))
  if(q||view==='List'){
   const empty=zip?(failed?'Search by state name or abbreviation.':!atlas?'Loading ZIP codes…':'No matching state for that ZIP. Try the state name.'): /^\d+$/.test(q)?'Enter all five digits.':'Try a state name or two-letter abbreviation.'
   list.innerHTML='<div class="routeGrid">'+(q?'':national)+(matches.map(link).join('')||'<p role="status">'+empty+'</p>')+'</div>'
   return
  }
  if(!atlas){list.innerHTML='<p role="status">Opening map…</p>';return}
  const coastal={vt:[872,136],ny:[830,166],nj:[861,228],md:[831,256],nh:[895,140],ma:[898,170],ri:[904,186],ct:[885,191],de:[854,259]}
  const east=Object.keys(coastal)
  const shape=(g,inset=false)=>{
   const k=g.code,xy=labels[k],isle=k==='hi'||k==='ak'
   const pad=isle?'<rect x="'+(k==='hi'?209:28)+'" y="'+(k==='hi'?493:441)+'" width="'+(k==='hi'?136:166)+'" height="'+(k==='hi'?125:162)+'" fill="transparent" stroke="none"/>':''
   const color=['wa or id mt wy co ut nv ca ak hi','az nm tx ok','mn ia ks ne sd nd mo il in wi oh mi','la ar ms al tn ky wv va nc sc ga fl','me vt nh ny ma ri ct pa nj de md'].findIndex(r=>r.split(' ').includes(k))
   return '<a class="land zone'+color+'" tabindex="-1" href="#'+k+'" aria-label="'+g.name+'"'+(current===g?' data-current':'')+'><title>'+g.name+'</title>'+(inset?'':pad)+'<path d="'+atlas.paths[k]+'"/>'+(!inset&&xy&&!isle?'<text x="'+xy[0]+'" y="'+xy[1]+'">'+k.toUpperCase()+'</text>':'')+'</a>'
  }
  const line=(k,i)=>{
   const [x,y]=coastal[k],right=i>=4
   const px=x-686,py=(y-92)*1.16
   return '<path d="M'+px+' '+py+' L'+(right?245:114)+' '+(right?23+46*(i-4):28.75+57.5*i)+'" /><circle cx="'+px+'" cy="'+py+'" r="3"/>'
  }
  const btn=k=>'<a href="#'+k+'" aria-label="'+states.find(g=>g.code===k).name+'"'+(current.code===k?' data-current':'')+'>'+({vt:'Vermont',ny:'New York',nj:'New Jersey',md:'Maryland',nh:'New Hampshire',ma:'Massachusetts',ri:'Rhode Island',ct:'Connecticut',de:'Delaware'})[k]+'</a>'
  list.innerHTML='<div class="maps"><div class="roadMap"><svg viewBox="-65 0 1040 625" aria-hidden="true"><g class="compass" transform="translate(911 478)"><circle r="45"/><circle r="36"/><path d="M0-62 10-10 59 0 10 10 0 59-10 10-59 0-10-10Z"/><path fill="#165963" d="M0-62V0L10-10M59 0H0L10 10M0 59V0L-10 10M-59 0H0L-10-10"/><text y="-83">N</text></g>'+states.map(g=>shape(g)).join('')+'<rect x="797" y="93" width="143" height="196" rx="12" class="regionBox"/></svg><a class="island ak" href="#ak" aria-label="Alaska">AK</a><a class="island hi" href="#hi" aria-label="Hawaii">HI</a></div>'+
   '<div class="coast"><div class="roadMap zoom"><svg viewBox="0 0 360 230" preserveAspectRatio="none" aria-hidden="true"><g transform="scale(1 1.16) translate(-686 -92)">'+states.filter(g=>east.includes(g.code)||["pa","me","va","wv"].includes(g.code)).map(g=>shape(g,true)).join('')+'</g><g class="leaders">'+east.map(line).join('')+'</g></svg></div><div class="westKeys">'+east.slice(0,4).map(btn).join('')+'</div><div class="eastKeys">'+east.slice(4).map(btn).join('')+'</div></div></div><div class="shortcuts">'+national+'</div>'

 }
 const tools=document.createElement('div');tools.id='routeTools'
 tools.innerHTML='<button aria-pressed="true"><svg viewBox="0 0 24 24"><path d="M2 5 8 2 16 5 22 2V19L16 22 8 19 2 22ZM8 2V19M16 5V22"/></svg>Map</button><button aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2 5H3M2 12H3M2 19H3M8 5H22M8 12H22M8 19H22"/></svg>List</button>'
 search.after(tools)

 for(const btn of tools.querySelectorAll('button'))btn.onclick=()=>{
  view=btn.textContent;search.value='';tools.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));draw();modal.scrollTop=0
 }
 search.oninput=()=>{draw();modal.scrollTop=0}
 search.onkeydown=e=>{
  if(e.key==='Enter'&&search.value.trim()&&list.querySelectorAll('a').length===1){e.preventDefault();list.querySelector('a').click()}
 }
 const stop=()=>{tools.remove();modal.classList.remove('routes');search.onkeydown=search.oninput=null}
 modal.addEventListener('close',stop,{once:true})
 draw();modal.showModal();modal.scrollTop=0
 if(innerWidth>600)search.focus()
 fetch('source/atlas.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(a=>{
  if(!tools.isConnected)return
  atlas=a;draw()
 }).catch(()=>{
  if(!tools.isConnected)return
  failed=true;tools.querySelector('button').disabled=true;tools.lastChild.click()
  $('#note').textContent='Map and ZIP lookup unavailable. Search by state name or abbreviation.'
  search.placeholder='State name or abbreviation'
  modal.addEventListener('close',()=>{search.placeholder='State, abbreviation or ZIP code'},{once:true})
 })
}

// Data license information stays with the existing help material.
document.addEventListener('DOMContentLoaded',()=>frame.addEventListener('load',()=>{
 const doc=frame.contentDocument
 if(!doc)return
 doc.addEventListener('click',()=>{
  const src=doc.querySelector('#sources')
  if(!src||doc.querySelector('#mapInfo'))return
  const details=doc.createElement('details')
  details.id='mapInfo'
  details.style.cssText='font:14px/1.5 system-ui;margin:12px auto'
  details.innerHTML='<summary style="cursor:pointer">Map and ZIP data</summary>State outlines adapted from <a href="https://github.com/topojson/us-atlas" target="_blank" rel="noopener">US Atlas</a>. ZIP codes grouped by state from <a href="https://download.geonames.org/export/zip/" target="_blank" rel="noopener">GeoNames</a> under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.'
  src.parentElement.append(details)
 })
}))
