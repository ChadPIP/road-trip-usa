// Coordinates on the 975px US Atlas Albers projection. Small coastal states also have direct controls.
const labels={wa:[127,54],or:[95,126],ca:[61,280],id:[192,156],nv:[124,234],ut:[233,266],az:[202,379],mt:[281,91],wy:[290,179],co:[319,274],nm:[295,378],nd:[425,101],sd:[421,160],ne:[429,238],ks:[450,308],ok:[478,380],tx:[430,459],mn:[528,123],ia:[542,228],mo:[566,299],ar:[557,373],la:[564,464],wi:[601,171],il:[611,262],ms:[611,444],mi:[687,192],in:[669,251],oh:[721,248],ky:[691,319],tn:[680,357],al:[670,428],ga:[735,423],fl:[797,535],sc:[788,386],nc:[816,353],va:[805,299],wv:[762,282],pa:[807,226],ny:[840,159],me:[922,84],ak:[105,518],hi:[319,589]}
function choose(){
 turn++;modal.classList.remove('post');modal.classList.add('routes')
 $('#title').textContent='Choose your route'
 $('#note').textContent=''
 res.hidden=true;list.hidden=search.hidden=false;search.value=''
 const states=games.filter(g=>g.ready&&g.code!=='us')
 let view='Map',atlas=null,failed=false
 const link=g=>'<a href="#'+g.code+'"'+(g===current?' data-current aria-current="page"':'')+'><b>'+g.code.toUpperCase()+'</b>'+g.name+'</a>'
 const national='<a class="national" href="#us"><b>USA</b><span>Road Trip USA<small>Play all 50 states together</small></span><span aria-hidden="true">›</span></a>'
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
   return '<a tabindex="-1" href="#'+k+'" aria-label="'+g.name+'"'+(current===g?' data-current':'')+'><title>'+g.name+'</title>'+(inset?'':pad)+'<path d="'+atlas.paths[k]+'"/>'+(!inset&&xy&&!isle?'<text x="'+xy[0]+'" y="'+xy[1]+'">'+k.toUpperCase()+'</text>':'')+'</a>'
  }
  const line=(k,i)=>{
   const [x,y]=coastal[k],right=i>=4
   const px=x-686,py=(y-92)*1.16
   return '<path d="M'+px+' '+py+' L'+(right?245:114)+' '+(right?23+46*(i-4):28.75+57.5*i)+'" /><circle cx="'+px+'" cy="'+py+'" r="3"/>'
  }
  const btn=k=>'<a href="#'+k+'" aria-label="'+states.find(g=>g.code===k).name+'"'+(current.code===k?' data-current':'')+'>'+({vt:'Vermont',ny:'New York',nj:'New Jersey',md:'Maryland',nh:'New Hampshire',ma:'Massachusetts',ri:'Rhode Island',ct:'Connecticut',de:'Delaware'})[k]+'</a>'
  list.innerHTML='<div class="maps"><div class="roadMap"><svg viewBox="-65 0 1040 625" aria-hidden="true">'+states.map(g=>shape(g)).join('')+'<rect x="797" y="93" width="143" height="196" rx="12" class="regionBox"/></svg><a class="island ak" href="#ak" aria-label="Alaska">AK</a><a class="island hi" href="#hi" aria-label="Hawaii">HI</a></div>'+
   '<div class="coast"><div class="roadMap zoom"><svg viewBox="0 0 360 230" preserveAspectRatio="none" aria-hidden="true"><g transform="scale(1 1.16) translate(-686 -92)">'+states.filter(g=>east.includes(g.code)||["pa","me","va","wv"].includes(g.code)).map(g=>shape(g,true)).join('')+'</g><g class="leaders">'+east.map(line).join('')+'</g></svg></div><div class="westKeys">'+east.slice(0,4).map(btn).join('')+'</div><div class="eastKeys">'+east.slice(4).map(btn).join('')+'</div></div></div><div class="shortcuts">'+national+'</div>'

 }
 const tools=document.createElement('div');tools.id='routeTools'
 tools.innerHTML='<button aria-pressed="true">Map</button><button aria-pressed="false">List</button>'
 search.after(tools)

 for(const btn of tools.querySelectorAll('button'))btn.onclick=()=>{
  view=btn.textContent;search.value='';tools.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));draw();modal.scrollTop=0
 }
 search.oninput=()=>{draw();modal.scrollTop=0}
 search.onkeydown=e=>{
  if(e.key==='Enter'&&search.value.trim()&&list.querySelectorAll('a').length===1){e.preventDefault();list.querySelector('a').click()}
 }
 const foot=document.createElement('footer')
 foot.innerHTML='Map from <a href="https://github.com/topojson/us-atlas" target="_blank" rel="noopener">US Atlas</a> · ZIPs adapted from <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>'
 list.after(foot)
 const stop=()=>{tools.remove();foot.remove();modal.classList.remove('routes');search.onkeydown=search.oninput=null}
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
