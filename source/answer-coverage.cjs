// Run from repo root with the 2024 Census national place TSV as argument.
// Only extend exact, already-ambiguous surnames on individual sports rosters.
// A leading low-point player is a proposed completion only, never a direct hit.
const fs=require('node:fs')
const key=s=>s.toLowerCase().normalize('NFKD').replace(/&/g,'and').replace(/[^a-z0-9]/g,'')
const places=fs.readFileSync(process.argv[2],'utf8').split('\n').map(x=>x.split('\t')).filter(r=>r[5]=='A'&&/ (city|town|village|metro township)$/.test(r[3]))
if(!places.some(r=>r[1]=='4940470'))throw Error('Missing Census data')
const rosters='az4 co3 ct7 in8 in9 ma4 md4 mi9 mo4 nj7 pa5 ri8 ut2 wa4 wy7'.split(' ')
const types={
 ut4:'Arch Canyon Cliff Mountain Peak Ridge Valley Range Butte Mesa Plateau',
 nv1:'Mountain Peak Range Pass Canyon Valley Basin Desert',
 sd2:'Mountain Peak Range Butte Canyon Cliff Cave Waterfall'
}
const cityScores={Kearns:85,Magna:92,'White City':145,'Emigration Canyon':121,Copperton:220}
const census='https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_gaz_place_national.zip'
const district='https://msd.utah.gov/189/History'
function update(q,id){
 const used=new Set(q.a.slice(q.start||0).flatMap(a=>[a[0],...a.slice(3)]).map(key))
 if(id==='mo0'||id==='ut0'){
  const ut=id==='ut0'
  for(const [state,geo,,full] of places){
   if(state!==(ut?'UT':'MO'))continue
   const name=full.replace(/ (city|town|village|metro township)$/,'')
   if(used.has(key(name))||used.has(key(full)))continue
   if(ut&&!Object.hasOwn(cityScores,name))throw Error(name)
   const kind=ut?(name==='Copperton'?'town':'city'):full.split(' ').pop()
   const fact=kind[0].toUpperCase()+kind.slice(1)+(ut?' since May 2024':' · 2024 Census place '+geo)
   const aliases=[name+' '+(ut?'Utah':'Missouri'),name+' '+kind].filter(a=>!used.has(key(a)))
   q.a.push([name,ut?cityScores[name]:303,fact,...aliases])
   for(const a of [name,...aliases])used.add(key(a))
  }
  if(ut){
   q.detail='Incorporated cities and towns count, including former metro townships.'
   q.by='Utah cities and towns · 2024 Census places with the May 2024 municipal changes under HB 35. Points are estimates.'
  }else{
   q.prompt='Name a Missouri city, town, village or postal community.'
   q.detail='Missouri ZIP directory names and incorporated places from the 2024 Census list count.'
   q.by='Missouri Open Data ZIP directory and 2024 Census Gazetteer. ZIP examples refer to postal communities. Points are estimates.'
  }
  for(const link of ut?[district,census]:[census])if(!q.links.includes(link))q.links.push(link)
 }
 if(types[id]){
  for(const label of types[id].split(' ').concat(id==='sd2'?['Rock formation']:[])){
   if(used.has(key(label)))continue
   const example=q.a.find(a=>new RegExp('\\b'+label+'s?\\b','i').test(a[0]))?.[0]
   if(!example&&!['Rock formation','Waterfall','Cliff'].includes(label))continue
   const aliases=[label+(label==='Arch'?'es':label==='Pass'?'es':'s'),...(label==='Range'?['mountain range','mountain ranges']:label==='Arch'?['natural arch','rock arch']:[])].filter(x=>!used.has(key(x)))
   q.a.push([label,10,'Landform type'+' · a named place can earn more',...aliases])
   for(const a of [label,...aliases])used.add(key(a))
  }
  q.detail='A landform type earns 10 points. A specific place can earn more.'
  q.hint='Try a kind of landform or a place you remember.'
 }
 if(!rosters.includes(id))return
 const groups=new Map(),first=new Set()
 q.a.forEach(([name],i)=>{
  if(i<(q.start||0))return
  const parts=name.replace(/,? (Jr\.?|Sr\.?|II|III|IV)$/i,'').split(' ')
  if(parts.length<2)return
  first.add(key(parts[0]))
  const last=key(parts.at(-1))
  if(last.length<4||q.nameHints?.[last]!==-1||used.has(last))return
  if(!groups.has(last))groups.set(last,[])
  groups.get(last).push(i)
 })
 const offers={}
 for(const [last,ids] of groups){
  if(first.has(last)||ids.length<2)continue
  ids.sort((a,b)=>q.a[a][1]-q.a[b][1])
  if(q.a[ids[0]][1]<=40&&q.a[ids[1]][1]-q.a[ids[0]][1]>=80)offers[last]=ids[0]
 }
 if(Object.keys(offers).length){
  q.surnameOffers=offers
  for(const field of ['shared','ambiguous'])if(Array.isArray(q[field]))q[field]=q[field].filter(k=>!Object.hasOwn(offers,k))
  if(id==='ut2')q.detail='Try a last name. Confirm the suggested player or type a full name when players share it.'
 }
}
for(const file of fs.readdirSync('.').filter(x=>/^..\.html$/.test(x))){
 let s=fs.readFileSync(file,'utf8')
 const data=s.match(/\bdecks=(\[.*\]);/)[1],ds=JSON.parse(data)
 ds.forEach((q,i)=>{if(q.trial)update(q,file.slice(0,2)+i)})
 const after=JSON.stringify(ds)
 if(after===JSON.stringify(JSON.parse(data)))continue
 let out=s.replace(data,()=>after)
 if(ds.some(q=>q.surnameOffers)&&!s.includes('d.surnameOffers')){
  const line="if(pos===-1)return {kind:'clarify'}"
  if(!s.includes(line))throw Error(file)
  out=out.replace(line,"if(pos===-1&&onSubmit&&Number.isInteger(d.surnameOffers?.[k]))return {kind:'suggest',name:d.a[d.surnameOffers[k]][0]}\n "+line)
 }
 fs.writeFileSync(file,out)
 console.log(file,ds.flatMap(q=>Object.keys(q.surnameOffers||{})).join(' '))
}