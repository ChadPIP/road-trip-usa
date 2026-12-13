'use strict'
// Content manifest for the static Pages tree. Read Git objects to avoid newline conversions.
// Usage: node source/release.cjs <revision> [output directory]
const git=(...args)=>require('node:child_process').execFileSync('git',args,{maxBuffer:100*1024*1024})
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const digest=v=>require('node:crypto').createHash('sha256').update(v).digest('hex')
process.chdir(path.join(__dirname,'..'))
function inventory(read){
 const index=read('index.html').toString()
 const list=JSON.parse(index.match(/const games=(\[.+?\]),connected=/)[1])
 assert.equal(list.length,51)
 assert.equal(list[0].code,'us')
 assert.equal(new Set(list.map(g=>g.code)).size,51)
 const shared=['index.html','source/routes.js','source/routes.css','source/atlas.json','source/music.js','source/standings.js','source/standings.css','postcard.jpg']
 const files=Object.fromEntries(shared.map(f=>[f,digest(read(f))]))
 const editions={}
 for(const g of list){
  assert(g.ready&&/^[a-z]{2}$/.test(g.code)&&g.href===g.code+'.html')
  const src=read(g.href).toString()
  const data=src.match(/\bdecks=(\[.*\]);/)[1]
  const arr=JSON.parse(src.match(/const arrangement=(.*)/)[1])
  assert.equal(arr.code,g.code)
  assert.equal(arr.notes.length,16)
  assert.equal(arr.chords.length,4)
  assert.equal(arr.names.length,6)
  assert(arr.tempo>=40&&arr.tempo<=200)
  assert.equal(src.split('src="source/music.js"').length,2)
  assert(!src.includes('const roadBand=(()=>'))
  assert.equal(src.split('src="source/standings.js"').length,2)
  assert.equal(src.split('href="source/standings.css"').length,2)
  assert(!src.includes('function buildField('))
  files[g.href]=digest(src)
  editions[g.code]={game:files[g.href],data:digest(data),arrangement:digest(JSON.stringify(arr)),sound:files['source/music.js'],ranking:files['source/standings.js'],chart:files['source/standings.css']}
 }
 return {files,editions}
}
function verifyIsolation(read,base){
 const edited=inventory(f=>{
  if(f!=='mn.html')return read(f)
  return read(f).toString().replace(/const arrangement=(.*)/,(_,json)=>{
   const a=JSON.parse(json);a.tempo+=1
   return 'const arrangement='+JSON.stringify(a)
  })
 })
 const diff=(x,y)=>Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]))
 assert.deepEqual(diff(base.files,edited.files),['mn.html'])
 assert.deepEqual(diff(base.editions,edited.editions),['mn'])
 assert.equal(base.editions.mn.data,edited.editions.mn.data)
 const shared=inventory(f=>f==='source/music.js'?read(f).toString().replace('master.gain.setTargetAtTime(.74','master.gain.setTargetAtTime(.72'):read(f))
 assert.deepEqual(diff(base.files,shared.files),['source/music.js'])
 assert.equal(diff(base.editions,shared.editions).length,51)
 const board=inventory(f=>f==='source/standings.js'?read(f).toString().replace('[.50,250]','[.50,245]'):read(f))
 assert.deepEqual(diff(base.files,board.files),['source/standings.js'])
 assert.equal(diff(base.editions,board.editions).length,51)
}
if(require.main===module){
 const ref=process.argv[2]||'HEAD',dest=process.argv[3]
 assert(/^[a-zA-Z0-9_./-]+$/.test(ref)&&!ref.startsWith('-'))
 const revision=git('rev-parse','--verify',ref+'^{commit}').toString().trim()
 const cache=new Map()
 const read=f=>{if(!cache.has(f))cache.set(f,git('show',revision+':'+f));return cache.get(f)}
 const base=inventory(read)
 verifyIsolation(read,base)
 const manifest=JSON.stringify({revision,...base},null,2)+'\n'
 if(dest){
  const dir=path.resolve(dest,revision)
  fs.mkdirSync(dir,{recursive:true})
  for(const [name,data]of [...cache,['manifest.json',Buffer.from(manifest)]]){
   const file=path.join(dir,name)
   fs.mkdirSync(path.dirname(file),{recursive:true})
   if(!fs.existsSync(file))fs.writeFileSync(file,data,{flag:'wx'})
   assert.equal(digest(fs.readFileSync(file)),digest(data),name)
  }
 }
 console.log(revision,digest(manifest),Object.keys(base.files).length,'files, isolated MN and shared engine checks passed')
}
module.exports={inventory,verifyIsolation}
