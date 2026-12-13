function createRoadBand(arrangement){
 let clock,head,step=0,bus,room,comp,backing,lead,echo
 const notes=new Map(),{instrument:voice,notes:line,chords,tempo}=arrangement
 const beat=60/tempo,steel=voice==='steel',swing=/steel|banjo|piano|bass|reed/.test(voice)?.118:.033
 const profiles={
 steel:[.017,1.55,1,.54,.34,.14,.15,.1,.07],mandolin:[.006,.74,1,.81,.32,.46,.16,.09,.11],piano:[.006,1.85,1,.59,.31,.12,.15,.06,.042],
 guitar:[.006,1.21,1,.43,.29,.19,.07,.068,.05],banjo:[.004,.55,.93,.8,.54,.2,.38,.11,.13],bell:[.012,2,1,.6,.37,.09,.16,.04,.025],
 bass:[.011,1.07,.93,.65,.26,.14,.092,.05,.02],fiddle:[.065,1,1,.63,.41,.22,.34,.14,.17],organ:[.025,1,1,.63,.11,.44,.16,.05,.05],
 reed:[.047,1,1,.23,.66,.2,.18,.07,.12],marimba:[.004,.85,1,.24,.13,.056,.04,.03,.02]}
 function wire(){
  if(bus)return
  bus=ctx.createGain();comp=ctx.createDynamicsCompressor();comp.threshold.value=-15;comp.knee.value=13;comp.ratio.value=3;comp.attack.value=.008;comp.release.value=.18
  bus.connect(comp);comp.connect(master)
  backing=ctx.createGain();lead=ctx.createGain()
  backing.connect(bus);lead.connect(bus)
  room=ctx.createConvolver()
  const sr=ctx.sampleRate,ir=ctx.createBuffer(2,Math.floor(.84*sr),sr)
  for(let side=0;side<2;side++){
   const a=ir.getChannelData(side)
   for(let j=Math.floor(sr*.023);j<a.length;j++)a[j]=(Math.random()*2-1)*Math.exp(-j/(sr*.142))
  }
  room.buffer=ir;echo=ctx.createGain();echo.gain.value=.155;room.connect(echo).connect(bus)
  backing.connect(room);lead.connect(room)
 }
function strings(ctx,kind,midi){
 const sr=24000,f=440*2**((midi-69)/12),tau=Math.PI*2
 const mandolin=kind==='mandolin',fiddle=kind==='fiddle',steel=kind==='steel'
 const life=fiddle?1.45:steel?1.85:mandolin?1.24:1.63
 const buf=ctx.createBuffer(1,Math.round(sr*life),sr),a=buf.getChannelData(0)
 let seed=(midi*15731+kind.charCodeAt(0)*4831)>>>0
 const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1
 const ring=(hz,bw)=>{
  const r=Math.exp(-Math.PI*bw/sr),k=2*r*Math.cos(tau*hz/sr)
  let u=0,v=0
  return x=>{const y=x+k*u-r*r*v;v=u;u=y;return (1-r)*y}
 }
 const wood=ring(fiddle?485:mandolin?432:189,87)
 const body=ring(fiddle?2650:mandolin?1320:710,fiddle?925:357)
 let sm=0,power=0,peak=0
 if(!fiddle&&!steel){
  function course(detune,offset,gain){
   const freq=f*detune
   // Fractional delay includes the loss filter's own group delay.
   const loss=mandolin?.21:.34,period=sr/freq-loss,whole=Math.floor(period),alpha=period-whole
   const length=Math.round(sr*offset),pick=mandolin?.19:.27
   const line=new Float32Array(whole+2),trace=new Float32Array(whole)
   let y=0,avg=0
   for(let i=0;i<whole;i++){
    const phase=i/whole
    const shape=phase<pick?phase/pick:(1-phase)/(1-pick)
    trace[i]=1.5*(shape-.5)+noise()*(mandolin?.19:.12)
    avg+=trace[i]/whole
   }
   for(let i=0;i<whole;i++)line[i]=trace[i]-avg
   const damp=Math.exp(-4.7/(freq*life))
   let x=0,z=0
   for(let j=length;j<a.length;j++){
    const later=line[(x+1)%line.length],now=line[(x+2)%line.length]
    const sample=now+alpha*(later-now)
    line[x]=((1-loss)*sample+loss*z)*damp
    z=sample;x=(x+1)%line.length
    a[j]+=gain*sample
   }
  }
  course(mandolin?.9985:1,0,mandolin?.59:1)
  if(mandolin)course(1.0018,.004,.47)
 }else{
  const harmonics=fiddle?[.58,.32,.315,.21,.16,.105,.082,.061,.047,.043,.03,.02]:[.84,.34,.23,.16,.084,.061,.039,.03]
  const weights=harmonics.map((w,n)=>{
   const hz=f*(n+1)
   return hz>10000?0:w*(fiddle?(.82+.71*Math.exp(-((hz-2550)**2)/1170000)):1)
  })
  let phase=0
  for(let j=0;j<a.length;j++){
   const t=j/sr
   const vibrato=Math.min(1,Math.max(0,(t-.045)*5))*(fiddle?.005:.0037)*Math.sin(tau*(fiddle?5.83:4.47)*t)
   phase+=tau*f/sr*(1+vibrato-(fiddle?.012:.044)*Math.exp(-(fiddle?91:35)*t))
   let x=0
   for(let k=0;k<weights.length;k++)x+=weights[k]*Math.sin((k+1)*phase+.23*k*k)
   a[j]=(x+(fiddle?.036:.015)*noise())*Math.exp(-(fiddle?.9:2.6)*t)
  }
 }
 for(let j=0;j<a.length;j++){
  const t=j/sr,transient=noise()*Math.exp(-t*(fiddle?40:170))
  const raw=a[j]+transient*(mandolin?.18:.084)
  const v=(raw+.072*wood(raw)+.40*body(raw))*Math.min(1,t/(fiddle?.033:steel?.009:.0035),(life-t)/.085)
  sm+=.84*(v-sm);a[j]=sm
  if(t<.18)power+=sm*sm
  peak=Math.max(peak,Math.abs(sm))
 }
 const gain=Math.min(.87/peak,(fiddle?.29:steel?.30:.32)/Math.sqrt(power/(.18*sr)))
 for(let j=0;j<a.length;j++)a[j]*=gain
 return buf
}
 function sample(kind,midi){
  const id=kind+':'+midi
  if(notes.has(id))return notes.get(id)
  if(['guitar','mandolin','steel','fiddle'].includes(kind)){const buf=strings(ctx,kind,midi);notes.set(id,buf);return buf}
  const sr=24000,drum=['brush','boot','tap','rim'].includes(kind),profile=profiles[kind]||profiles.guitar
  let [attack,decay,...harm]=profile
  const dur=drum?.32:decay+.16,buf=ctx.createBuffer(1,Math.ceil(sr*dur),sr),a=buf.getChannelData(0)
  const hz=440*2**((midi-69)/12),tau=Math.PI*2,legato=/fiddle|organ|reed/.test(kind),twin=/piano|mandolin|steel/.test(kind)
  const initial=kind==='steel'?-.46:kind==='bass'?.14:0
  const ratios=kind==='bell'?[1,2.01,2.73,3.76,4.07,5.53,6.88]:kind==='marimba'?[1,3.99,9.94,11,12,13,14]:harm.map((_,i)=>(i+1)*(1+(kind==='piano'?.00021:.000038)*i*i))
  let phase=0,smooth=0,prev=0
  for(let j=0;j<a.length;j++){
   const t=j/sr,noise=Math.random()*2-1
   smooth+=.32*(noise-smooth)
   const grain=noise-smooth
   if(drum){
    const v=kind==='boot'?Math.sin(tau*(51*t+1.72*(1-Math.exp(-40*t))))*.77*Math.exp(-16*t)+.2*grain*Math.exp(-220*t):
    kind==='brush'?(grain*.32+smooth*.44)*Math.exp(-t*16)*Math.min(1,t*105):
    kind==='rim'?(.31*Math.sin(tau*507*t)+.46*Math.sin(tau*862*t)+.26*noise)*Math.exp(-75*t):
    (.62*grain+.18*Math.sin(tau*2310*t))*Math.exp(-t*68)
    a[j]=v*Math.min(1,j/25,(a.length-j)/80);continue
   }
   const mod=(kind==='fiddle'||kind==='steel'||kind==='reed')?.0034*Math.sin(tau*5.25*t)*Math.min(1,t*4):0
   phase+=tau*hz/sr*(1+mod+initial*.059*Math.exp(-23*t))
   let s=0
   for(let n=0;n<ratios.length;n++){
    if(ratios[n]*hz>9700)continue
    let tone=Math.sin(phase*ratios[n]+n*.28)
    if(twin&&n<3)tone=.63*tone+.37*Math.sin(phase*ratios[n]*1.0027+n*.28)
    s+=harm[n]*tone*(legato?1:Math.exp(-t*n*.99))
   }
   s+=.14*grain*Math.exp(-92*t)+(kind==='reed'||kind==='fiddle'?.024*smooth:0)
   prev+=(s-prev)*Math.min(.96,.35+hz/1420)
   a[j]=.53*prev*Math.min(1,t/attack,(dur-t)/.14)*(legato?Math.exp(-.68*t):Math.exp(-4.2*t/decay))
  }
  notes.set(id,buf);return buf
 }
 function hit(kind,midi,when,gain,pos=0,front=false,hold=1.9){
  if(!midi)return
  const src=ctx.createBufferSource(),volume=ctx.createGain(),pan=ctx.createStereoPanner()
  src.buffer=sample(kind,midi);pan.pan.value=pos
  const t=Math.max(when,ctx.currentTime+.006)
  volume.gain.setValueAtTime(gain,t);volume.gain.setTargetAtTime(.0001,t+hold,.048)
  src.connect(volume).connect(pan).connect(front?lead:backing)
  const job={src,volume,front}
  active.add(job);src.onended=()=>active.delete(job)
  src.start(t);src.stop(t+Math.min(hold+.32,src.buffer.duration))
 }

 let scene='',quietUntil=0
 const active=new Set()
 const tonic=chords[0]>45?chords[0]-12:chords[0]
 let outerDialog
 try{if(parent!==window)outerDialog=parent.document.querySelector('dialog')}catch{}
 const playing=()=>profile.sound&&ctx&&!document.hidden&&!outerDialog?.open
 const style={
  fiddle:['guitar',.04,1.17],reed:['piano',.13,1.15],steel:['piano',.17,1.02],
  mandolin:['guitar',.025,.92],guitar:['piano',.075,.98],organ:['guitar',.135,1.09],
  piano:['guitar',.11,1.04]
 }[voice]||['guitar',.09,1]
 const [reply,lag,length]=style
 const opening=line.filter(Boolean).slice(0,4)
 const leap=opening[1]-opening[0],pickup=line.indexOf(0)
 const localStep=leap>=6?7:leap>0?4:2
 const color=opening.some(m=>(m-tonic)%12===9)?9:7
 const hold=(when,amount,release)=>{
  backing.gain.cancelScheduledValues(when)
  backing.gain.setTargetAtTime(amount,when,.023)
  backing.gain.setTargetAtTime(1,release,.16)
 }
 function cut(front,t){
  for(const x of active){
   if(front!==null&&x.front!==front)continue
   x.volume.gain.cancelScheduledValues(t)
   x.volume.gain.setTargetAtTime(0,t,.012)
   x.src.stop(t+.075)
   active.delete(x)
  }
 }
 function soundScene(){
  if(document.querySelector('dialog[open]'))return 'dialog'
  if(document.querySelector('.reveal'))return 'reveal'
  if(document.querySelector('.done'))return 'summary'
  if(document.querySelector('.asking'))return document.body.classList.contains('hot')?'close':'think'
  return 'home'
 }
 function pulse(mode,k,when){
  const i=k%16,r=i%4,pass=(k>>4)%4,b=chords[i>>2]
  const t=when+(r%2?lag*beat:0)
  if(mode==='dialog'||mode==='summary')return
  if(mode==='reveal'){
   if(!k){hit('brush',38,t,.10,.2);hit(reply,tonic+19,t,.062,-.1,false,.38)}
   if(k===1)hit(reply,tonic+26,t,.05,.13,false,.32)
   return
  }
  if(mode==='think'||mode==='close'){
   if(!r)hit('bass',b,t,.117,0,false,beat*1.23)
   if(mode==='think'){
    if(i===2||i===10)hit(reply,b+19,t,.049,.21,false,.45)
    if(i===6&&pass%2===0)hit(voice,b+24,t,.038,-.18,false,.42)
   }else{
    if(r===2)hit('brush',38,t,.081,.15)
    if(!(r%2))hit(reply,b+19,t,.065,-.14,false,.16)
   }
   return
  }
  if(!r){
   hit('bass',b,t,.205,-.07)
   hit('boot',36,t,.11)
   if(pass!==3)hit(reply,b+19,t+.015,.073,.29,false,.46)
  }
  if(r===2){
   hit('brush',38,t,.096,.19);hit('bass',b+7,t+.014,.095,.03)
   if(pass!==1)hit('rim',37,t+.004,.045,.14)
  }
  if(r%2)hit('tap',40,t,.033,-.3)
  let m=line[i]
  if(m&&(pass!==1||i<6||i>11)&&(pass!==3||r===0)){
   if(pass===2&&i>7&&m>61)m-=12
   hit(voice,m,t+.009,.16*(r%2?.77:1),-.16,false,beat*(line[i+1]?.48:.89))
   if(pass===3&&!r)hit(reply,b+24,t+.034,.077,.31,false,beat*.72)
  }
 }
 function bar(){
  if(!playing()){head=0;return}
  const mode=soundScene(),now=ctx.currentTime
  if(mode!==scene){
   cut(false,now)
   if(mode==='home'||mode==='think'||mode==='dialog')cut(true,now)
   scene=mode;step=0;head=0
  }
  if(!head||head<now-.15)head=now+.05
  while(head<now+.20){
   if(head>quietUntil)pulse(mode,step,head)
   step++;head+=beat/2
  }
 }
 function start(){
  if(!profile.sound||document.hidden||outerDialog?.open){
   clearInterval(clock);clock=0;head=0;scene='';quietUntil=0
   if(master){
    const now=ctx.currentTime
    cut(null,now)
    backing?.gain.cancelScheduledValues(now)
    backing?.gain.setTargetAtTime(1,now,.012)
    master.gain.cancelScheduledValues(now);master.gain.setTargetAtTime(0,now,.012)
   }
   return
  }
  if(!ctx){try{ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)}catch{profile.sound=false;return}}
  wire()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  master.gain.setTargetAtTime(.74,ctx.currentTime,.035)
  if(clock)return
  bar();clock=setInterval(bar,90)
 }
 function cue(rank){
  if(!playing())return
  wire()
  const now=ctx.currentTime+.023
  cut(false,ctx.currentTime);cut(true,ctx.currentTime)
  if(rank<0){
   hold(now,.10,now+.38)
   hit('brush',38,now,.13,.11,true)
   hit(reply,tonic+19,now+.042,.071,-.09,true,.29)
   quietUntil=now+.42
   return
  }
  // Resolve upward into the home chord. Local rhythm, answer instrument,
  // register and chord voicing evolve independently of point thresholds.
  const phrase=[
   [4,7],[0,localStep,12],[0,4,color,12],[0,7,4,12,16],
   [0,4,7,9,12,19],[0,localStep,12,9,16,14,19,24]
  ][rank]
  const dance=arrangement.code==='mn'||arrangement.code==='wi'
  const western=arrangement.code==='tx'||arrangement.code==='ok'
  // Mandolin pairs ring an octave above the guitar. Let the other players
  // answer a successful phrase, leaving the next question completely clear.
  const capo=(voice==='mandolin'||(voice==='fiddle'&&tonic<=38))&&rank<=3?12:0
  const subdivision=[.28,.275,.24,.245,.22,.204][rank]*beat*length
  let at=now
  hit('bass',tonic,now,.235,-.04,true,.68)
  hit(reply,tonic+12,now+.008,.107,.23,true,.55)
  if(rank>=2)hit('boot',36,now,.139,0,true)
  for(let i=0;i<phrase.length;i++){
   const final=i===phrase.length-1
   const pitch=tonic+12+phrase[i]+capo
   if(i)at+=subdivision*(final?1.35:1)+(i%2?lag:-lag)*subdivision+(i===pickup?.32*subdivision:0)
   hit(voice,pitch,at,final?.245:.182,-.16+i*.025,true,final?.94:subdivision*1.16)
   if(!final&&i%2&&rank>=3)hit(reply,tonic+19,at+.015,.091,.22,true,.21)
  }
  hit(reply,tonic+(rank<2?16:19),at+.017,.106,.19,true,.62)
  if(rank>=2){hit('brush',38,at,.134,.25,true);hit('bass',tonic+12,at,.112,.06,true,.56)}
  if(rank>=4){hit(reply,tonic+28,at+.043,.098,.27,true,.6);hit('boot',36,at,.14,0,true)}
  const lastNote=tonic+12+capo+phrase.at(-1)
  if(voice==='mandolin'){
   const pair=rank<2?1:rank<4?3:5
   for(let j=1;j<=pair;j++)hit(voice,lastNote,at+j*.066,j%2?.083:.123,j%2?.13:-.11,true,.27)
   if(rank>=3)hit('guitar',tonic+12,at+.14,.129,.16,true,.49)
  }else if(dance){
   hit(reply,tonic+19,at+beat*.46,.115,.23,true,.14)
   hit(reply,tonic+28,at+beat*.46+.014,.11,.21,true,.14)
   if(rank>=3)hit('bass',tonic+7,at+beat*.9,.105,-.13,true,.28)
  }else if(western){
   hit('rim',37,at+.09,.12,.23,true,.13)
   hit('piano',tonic+21,at+beat*.31,.092,.20,true,.33)
   hit('piano',tonic+24,at+beat*.55,.124,.19,true,.47)
  }else if(voice==='reed'&&rank>=2){
   hit('brush',38,at+.14,.105,.16,true,.18)
   hit('piano',tonic+21,at+.18,.093,.13,true,.32)
  }
  quietUntil=at+.48
  hold(now,.09,quietUntil)
 }
 function finish(rank,correct){
  if(!playing())return
  wire()
  const t=ctx.currentTime+.018
  cut(null,ctx.currentTime)
  const big=rank<=100||run.brokeBest
  const part=correct===0?[0,7]:big?[0,4,7,12,9,14,16,19,24]:[0,localStep,12,16]
  const dt=beat*(big?.255:.36)
  part.forEach((m,i)=>{
   const a=t+dt*i+(i%2?dt*lag:0),final=i===part.length-1
   hit(i<2?reply:voice,tonic+12+m,a,correct?(final?.219:.16):.095,-.10,true,final?1.2:.23)
   if(!i||final)hit('bass',tonic,a,.176,0,true)
   if(i%2&&big)hit('brush',38,a,.115,.22,true)
   if(final&&correct){hit(reply,tonic+16,a+.02,.119,.23,true);hit(reply,tonic+19,a+.035,.115,.13,true)}
  })
  quietUntil=t+dt*part.length+.45
  hold(t,.05,quietUntil)
 }
 function retry(){
  if(playing()){wire();hit('brush',38,ctx.currentTime+.015,.123,0,true,.20)}
 }
 if(outerDialog){
  const watch=new MutationObserver(()=>{if(ctx)start()})
  const connect=()=>watch.observe(outerDialog,{attributes:true,attributeFilter:['open']})
  connect()
  window.addEventListener('pagehide',()=>watch.disconnect())
  window.addEventListener('pageshow',e=>{if(e.persisted)connect()})
 }
 document.addEventListener('visibilitychange',()=>{if(ctx)start()})
 window.addEventListener('pagehide',()=>{if(ctx){clearInterval(clock);clock=0;head=0;cut(null,ctx.currentTime)}})
 window.addEventListener('pageshow',e=>{if(e.persisted&&ctx)start()})
 document.addEventListener('pointerdown',()=>{if(profile.sound&&(!ctx||ctx.state==='suspended'))start()})
 return {start,cue,retry,finish}
}
