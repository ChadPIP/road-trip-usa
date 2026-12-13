'use strict'
const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('@playwright/test'),digest=v=>require('node:crypto').createHash('sha256').update(v).digest('hex')
process.chdir(__dirname+'/..')
const args=process.argv.slice(2),files=Object.fromEntries(JSON.parse(fs.readFileSync('index.html','utf8').match(/const games=(\[.+?\]),connected=/)[1]).map(g=>[g.code,g.href])),codes=args.length?[...args]:Object.keys(files).filter(x=>x!=='index'),report=[]
function save(id,bytes){
 const data=Buffer.from(bytes,'base64'),a=Buffer.alloc(44)
 a.write('RIFF');a.writeUInt32LE(36+data.length,4);a.write('WAVEfmt ',8);a.writeUInt32LE(16,16);a.writeUInt16LE(1,20);a.writeUInt16LE(2,22)
 a.writeUInt32LE(24000,24);a.writeUInt32LE(96000,28);a.writeUInt16LE(4,32);a.writeUInt16LE(16,34);a.write('data',36);a.writeUInt32LE(data.length,40)
 if(process.env.WAV_DIR)fs.writeFileSync(require('path').join(process.env.WAV_DIR,id+'.wav'),Buffer.concat([a,data]))
}
async function render(p,c){
 const src=fs.readFileSync(files[c],'utf8')
 const transformed=fs.readFileSync('source/music.js','utf8').replaceAll('\r\n','\n'),next=transformed+';const roadBand=createRoadBand(arrangement)'
 const arrangement=JSON.parse(src.match(/const arrangement=(.*)/)[1])
 const data=await p.evaluate(async({arrangement,next,c})=>{
  const sr=24000
  async function take(source,kind){
   const old=kind==='old',reel=kind==='tour',seconds=reel?22:19
   const real=new OfflineAudioContext(2,sr*seconds,sr)
   const master=real.createGain();master.gain.value=.74;master.connect(real.destination)
   let time=0,seed=759
   const math=Object.create(Math);math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   const ctx=new Proxy(real,{get:(obj,k)=>{if(k==='currentTime')return time;const value=Reflect.get(obj,k);return typeof value==='function'?value.bind(obj):value}})
   const hooks=old?'return {cue,wire}':'return {cue,pulse,finish,retry,wire}'
   const test=source.replace(/return \{start,cue[^}]*\}/,hooks)
   const band=Function('ctx','master','profile','run','arrangement','Math',test+';return roadBand')(ctx,master,{sound:true},{},arrangement,math)
   band.wire()
   if(!reel){
    for(let i=0;i<7;i++){time=i*2.65+.08;band.cue(i-1)}
   }else{
    const pulse=(mode,a,b)=>{for(let i=0;a+i*30/arrangement.tempo<b;i++)band.pulse(mode,i,a+i*30/arrangement.tempo)}
    pulse('home',.09,4.45)
    pulse('think',5,7.5)
    time=6.5;band.retry()
    pulse('close',7.65,9.05)
    pulse('reveal',9.42,10.22)
    time=10.56;band.cue(0)
    time=12.26;band.cue(3)
    time=14.46;band.cue(5)
    time=17.25;band.finish(15,5)
   }
   const b=await real.startRendering(),a=b.getChannelData(0),r=b.getChannelData(1)
   const nt=reel?1:7,stats=[]
   for(let i=0;i<nt;i++){
    let sum=0,peak=0,jump=0,n=0,tail=0
    const lo=Math.floor(i*2.65*sr),end=reel?b.length:lo+Math.floor(2.65*sr)
    for(let j=lo;j<end;j++){
     sum+=a[j]**2+r[j]**2;n+=2;peak=Math.max(peak,Math.abs(a[j]),Math.abs(r[j]))
     if(j)jump=Math.max(jump,Math.abs(a[j]-a[j-1]),Math.abs(r[j]-r[j-1]))
     if(j>end-.025*sr)tail=Math.max(tail,Math.abs(a[j]),Math.abs(r[j]))
    }
    stats.push({peak,rms:Math.sqrt(sum/n),jump,tail})
   }
   let bytes=''
   if(['mn','me','tx','us'].includes(c)&&(!reel||c==='mn'||c==='us')){
    const pcm=new Int16Array(b.length*2)
    for(let i=0;i<b.length;i++){pcm[i*2]=Math.round(32767*a[i]);pcm[i*2+1]=Math.round(32767*r[i])}
    const u=new Uint8Array(pcm.buffer)
    for(let i=0;i<u.length;i+=8192)bytes+=String.fromCharCode(...u.subarray(i,i+8192))
   }
   return {stats,bytes:btoa(bytes)}
  }
  return {after:await take(next,'new'),tour:await take(next,'tour')}
 },{arrangement,next,c})
 for(const [name,take] of Object.entries(data)){
  if(take.bytes)save(c+'-'+name,take.bytes)
  delete take.bytes
 }
 const lows=data.after.stats.slice(1).map(o=>o.rms)
 assert(lows.every(a=>a>0.003),'silent '+c)
 assert(data.after.stats[0].rms<Math.min(...lows),'miss is louder '+c)
 if(args.length)console.log(c,data.after.stats,data.tour.stats)
 assert([...data.after.stats,...data.tour.stats].every(o=>o.peak<.9&&o.tail<.003),'clip or tail '+c)
 report.push({c,theme:arrangement.sound,voice:arrangement.instrument,test:digest(transformed),...data})
}
;(async()=>{
 const b=await chromium.launch()
 try{await Promise.all(Array.from({length:3},async()=>{const p=await b.newPage();while(codes.length)await render(p,codes.shift())}))}
 finally{await b.close()}
 const figures=report.flatMap(z=>z.after.stats.slice(1))
 console.log(report.length,'editions',figures.length,'successes',Math.max(...figures.map(o=>o.peak)),'peak',Math.max(...figures.map(o=>o.tail)),'tail',Math.max(...figures.map(o=>o.jump)),'jump')
 if(process.env.RENDER_RESULTS)fs.writeFileSync(process.env.RENDER_RESULTS,JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
