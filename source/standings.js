const RIVAL_COUNT=1000
const fieldPicks=new WeakMap()
let savedField
function fieldLookup(d){
 if(fieldPicks.has(d))return fieldPicks.get(d)
 let byScore=Array.from({length:501},()=>[])
 for(let i=d.start||0;i<d.a.length;i++)byScore[d.a[i][1]].push(i)
 let values=byScore.map((a,i)=>a.length?i:0).filter(Boolean),at=0
 if(!values.length)throw Error('Empty field for '+d.label)
 // Quantize a target to a real answer. Equal scores have equal selection odds.
 let bins=byScore.map((_,i)=>{
  while(at+1<values.length&&i-values[at]>values[at+1]-i)at++
  return byScore[values[at]]
 })
 fieldPicks.set(d,bins)
 return bins
}
// Quantile targets for a five-question game. This field is simulated.
// Convert displayed totals to per-question points before the 0.8 adjustment.
function challengeMean(q){
 const knots=[[0,3],[.074,29],[.18,40],[.22,54],[.25,110],[.30,180],[.36,221],[.43,239],[.50,250],[.62,265],[.72,280],[.80,300],[.90,345],[.96,403],[.99,482],[1,615]]
 let i=1
 while(i<knots.length-1&&q>knots[i][0])i++
 const [a,x]=knots[i-1],[b,y]=knots[i]
 return (x+(q-a)*(y-x)/(b-a))/4
}
// Existing saved runs keep the exact opponents they started with.
function priorField(game){return game.mode==='daily'&&!game.fieldVersion&&!game.board}
// Keep the original comparison pool and prices for a saved daily across the coverage update.
function comparisonCard(d,game){
 const prior=game.useFieldAAD48&&d.fieldAAD48
 if(!prior)return game.useFieldEd34265&&d.fieldEd34265?{...d,a:d.a.slice(0,d.fieldEd34265)}:game.useField5b59a86&&d.field5b59a86?{...d,a:d.a.slice(0,d.field5b59a86)}:game.useField168e569&&d.field168e569?{...d,a:d.a.slice(0,d.field168e569)}:game.useFielda5eb5cb&&d.fielda5eb5cb?{...d,a:d.a.slice(0,d.fielda5eb5cb)}:d
 const a=d.a.slice(0,prior.length)
 for(const [i,price] of Object.entries(prior.prices)){
  a[i]=a[i].slice()
  a[i][1]=price
 }
 return {...d,a}
}
function buildField(game){
 const legacy=priorField(game)
 let cards=game.ids.map(id=>comparisonCard(decks[id],game)),bins=cards.map(fieldLookup)
 let picks=cards.map(()=>new Int32Array(RIVAL_COUNT)),sums=cards.map(()=>new Uint16Array(RIVAL_COUNT))
 // Stratify skill, then shuffle it so real players replace an unbiased mix.
 let random=rng((game.seed^0x52db7595)>>>0)
 let skills=shuffle(Array.from({length:RIVAL_COUNT},(_,i)=>(i+random())/RIVAL_COUNT),random)
 for(let k=0;k<RIVAL_COUNT;k++){
  // Let the least experienced entrants struggle too, avoiding an artificial
  // floor where even five common answers would trail practically everyone.
  let skill=skills[k],novice=Math.max(0,1-skill/.35),mean=legacy?15+130*skill-13*novice:challengeMean(skill)
  // Less consistent players can have a specialty or a miss. Strong regulars
  // have less round-to-round variation. Totals still use the actual card scores.
  let width=.4+1.35*(1-skill*skill),miss=.24*(1-skill)**1.5+.25*novice
  let weights=cards.map(()=>random()<miss?0:Math.exp(width*(2*random()-1)))
  if(!legacy&&skill<.22){
   const count=Math.min(cards.length,Math.floor(cards.length*mean/(11+random()*5)+random()))
   const order=shuffle(cards.map((_,i)=>i),random)
   weights=cards.map(()=>0)
   for(let z=0;z<count;z++)weights[order[z]]=.65+.7*random()
  }
  let scale=cards.length*mean/(weights.reduce((a,b)=>a+b,0)||1),sum=0
  for(let j=0;j<cards.length;j++){
   let w=weights[j],bag=bins[j][Math.min(500,Math.round(w*scale))]
   let i=w?bag[Math.floor(random()*bag.length)]:-1
   picks[j][k]=i
   sum+=cards[j].a[i]?.[1]||0
   sums[j][k]=sum
  }
 }
 return {seed:game.seed,cards,picks,sums,legacy,sourceCards:game.ids.map(id=>decks[id]),priorPool:!!game.useField5b59a86,basePool:!!game.useField168e569,nextPool:!!game.useFielda5eb5cb,oldPool:!!game.useFieldAAD48,previousPool:!!game.useFieldEd34265}
}
function simulated(game,j,overall){
 if(!savedField||savedField.legacy!==priorField(game)||savedField.seed!==game.seed||game.ids.length!==savedField.cards.length||
    savedField.basePool!==!!game.useField168e569||savedField.nextPool!==!!game.useFielda5eb5cb||savedField.priorPool!==!!game.useField5b59a86||savedField.previousPool!==!!game.useFieldEd34265||savedField.oldPool!==!!game.useFieldAAD48||game.ids.some((id,h)=>decks[id]!==savedField.sourceCards[h]))savedField=buildField(game)
 const {cards,picks,sums}=savedField
 return Array.from({length:RIVAL_COUNT},(_,k)=>{
  let i=j<0?-1:picks[j][k],p=j<0?0:overall?(savedField.legacy?sums[j][k]:Math.round(sums[j][k]*0.8)):cards[j].a[i]?.[1]||0
  let n='User'+(k+1)
  return {n,id:k,p,i}
 })
}


function marks(field){
 const {me,all}=field,n=all.length,tied=all.filter(a=>a.p===me.p).length>1
 return (tied?'Tie ':'')+'#'+me.rank+' <i>of '+n.toLocaleString('en-US')+' ›</i><em class="mile" aria-hidden="true" style="--at:'+100*(n-me.rank)/Math.max(1,n-1)+'%"></em>'
}

function finishCard(ticket,data,prize){
 const fmt=n=>n.toLocaleString('en-US'),{me,all}=data
 const scores=all.filter(x=>!x.me).map(x=>x.p).sort((a,b)=>a-b),n=scores.length
 if(!n)return
 const mid=(scores[Math.floor((n-1)/2)]+scores[Math.floor(n/2)])/2
 const tied=scores.filter(x=>x===me.p).length
 const pct=Math.ceil(me.rank*100/(n+1)),high=me.p>mid&&pct<=10
 const best=Math.max(...run.rows.map(r=>r.p)),level=tier(best)
 const title=ticket.querySelector('h2'),rank=ticket.querySelector('.finalrank')
 ticket.classList.add('mileage')
 ticket.classList.toggle('summit',high)
 ticket.classList.toggle('find',level>=3)
 const personal=run.brokeBest&&me.p===profile.best
 ticket.classList.toggle('recordDay',!!personal)
 if(high||personal){
  const crest=document.createElement('div')
  crest.className='crest'
  const spray='<path d="M2 20Q18 21 30 5" fill="none" stroke="#88490e" stroke-width="1.6"/>'+[0,1,2,3].map(i=>'<path fill="#b4620d" transform="translate('+(6+i*6)+' '+(20-i*i)+') rotate('+(-i*10)+')" d="M0 0Q-5-2-5-8Q1-6 0 0M0 0Q3 0 7 4Q3 6 0 0"/>').join('')
  crest.innerHTML='<svg aria-hidden="true" viewBox="0 0 36 28">'+spray+'</svg><b></b><svg aria-hidden="true" viewBox="0 0 36 28">'+spray+'</svg>'
  title.replaceWith(crest)
  crest.replaceChild(title,crest.querySelector('b'))
 }
 title.textContent=me.rank===1?(tied?'Tied for first':'First place!'):personal?'New personal best!':pct<=50?'Top '+pct+'%':level>=3?'A rare find!':'Your daily score'
 const max=Math.max(1,me.p,scores[n-1]),step=Math.ceil(max/40),end=step*40
 const bins=Array(40).fill(0)
 for(const s of scores)bins[Math.min(39,Math.floor(s/step))]++
 const peak=Math.max(...bins),x=8+304*me.p/end,m=8+304*mid/end
 const bar=bins.map((v,i)=>{
  const h=44*v/peak
  return v?'<rect x="'+(8+i*7.6)+'" y="'+(68-h)+'" width="6.5" height="'+h+'" rx="1.8" fill="'+(i===Math.min(39,Math.floor(me.p/step))?'#ffd568':'#70cabc')+'"/>':''
 }).join('')
 const label=Math.max(30,Math.min(290,x))
 const where=(tied?'Tied at ':'')+'#'+fmt(me.rank)
 rank.innerHTML='<div class="roadNums"><div>'+fmt(me.p)+' <small>pts</small></div><div>'+where+' <small>of '+fmt(n+1)+' ›</small></div></div>'+
 '<svg class="spread" viewBox="0 0 320 73" aria-hidden="true"><g>'+bar+'</g><path d="M8 69H312" stroke="#d5f2e8" opacity=".5"/><path d="M'+m+' 23V69" stroke="white" stroke-width="1.6" stroke-dasharray="3 3"/><g class="locator"><path d="M'+label+' 14L'+x+' 23V69" fill="none" stroke="#ffd568" stroke-width="2"/><circle cx="'+x+'" cy="68" r="4" fill="#ffd568" stroke="#122e36"/><rect x="'+(label-22)+'" width="44" height="18" rx="8" fill="#ffd568"/><text x="'+label+'" y="13" text-anchor="middle" style="font:900 12px system-ui;fill:#102d39">YOU</text></g></svg>'+
 '<div class="roadScale"><small>0</small><small>Median '+fmt(mid)+'</small><small>'+fmt(end)+' pts</small></div><div class="boardLink">View simulated leaderboard ›</div>'
 rank.setAttribute('aria-label',fmt(me.p)+' points. '+where+' of '+fmt(n+1)+'. Median '+fmt(mid)+' points. Open simulated standings.')
 if(prize&&level>=0){
  const name=prize.querySelector('small')
  name.textContent=tiers[level]+' · '+arrangement.names[level]
  const art=prize.querySelector('canvas')
  if(art){
   const j=run.rows.findIndex(r=>r.p===best),scene=document.createElement('canvas')
   scene.width=840;scene.height=436
   const render=arrangement.code==='me'?catchArt(scene,j,level):localEncore(scene,j,level)
   const start=performance.now()
   function frame(now){
    if(!art.isConnected)return
    const t=(now-start)/1000
    render(3.1+t,1,1,false)
    art.getContext('2d').drawImage(scene,0,88,470,326,0,0,216,150)
    if(!pauseMotion.matches&&t<(high||level>=3?4:1.4))requestAnimationFrame(frame)
   }
   if(!pauseMotion.matches)requestAnimationFrame(frame)
  }
 }
 const head=document.createElement('div')
 head.className='roadColumns'
 head.innerHTML='<strong>By question</strong><small>Points &amp; rank</small>'
 ticket.querySelector('.log').prepend(head)
 ticket.querySelectorAll('.log button[data-row]').forEach(b=>{
  const f=fleet(+b.dataset.row,false)
  const pos=b.querySelector('strong')
  if(pos)pos.textContent=(f.all.some(x=>!x.me&&x.p===f.me.p)?'Tie ':'')+'#'+fmt(f.me.rank)+' ›'
 })
}
