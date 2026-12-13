"""Offline rebuild from US Atlas states-albers-10m and GeoNames US.zip."""
from pathlib import Path
import sys, json, zipfile, hashlib, math
here=Path(__file__).parent
code={r['name']:r['code'] for r in json.loads((here.parent/'index.html').read_text(encoding='utf8').split('const games=')[1].split('],connected=')[0]+']') if r['code']!='us'}
atlas,post=map(Path,sys.argv[1:])
d=json.loads(atlas.read_text(encoding='utf8'))
sx,sy=d['transform']['scale']
tx,ty=d['transform']['translate']
def simple(a):
 if len(a)<3:return a
 (x,y),(u,v)=a[0],a[-1]
 z=max(math.hypot(u-x,v-y),.001)
 m,i=max((abs((u-x)*(b-y)-(v-y)*(p-x))/z,i) for i,(p,b) in enumerate(a))
 if m<.65:
  if (x,y)==(u,v) and len(a)>5:i=len(a)//2
  else:return [a[0],a[-1]]
 return simple(a[:i+1])[:-1]+simple(a[i:])
def arc(a):
 x=y=0;ps=[]
 for u,v in a:
  x+=u;y+=v;ps.append((round(tx+sx*x),round(ty+sy*y)))
 return simple(ps)
arcs=list(map(arc,d['arcs']))
shapes={}
for g in d['objects']['states']['geometries']:
 k=code.get(g['properties']['name'])
 if not k:continue
 path=''
 for poly in g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]:
  for ring in poly:
   ps=[p for n in ring for p in (arcs[n] if n>=0 else arcs[~n][::-1])[:-1]]
   if len(set(ps))>=3:path+='M'+' '.join('%d,%d'%p for p in ps)+'Z'
 assert path,k
 shapes[k]=path
zips={k:set() for k in code.values()}
for row in zipfile.ZipFile(post).read('US.txt').decode().splitlines():
 fields=row.split('\t');k=fields[4].lower()
 if k in zips and len(fields[1])==5 and fields[1].isdigit():zips[k].add(int(fields[1]))
def ranges(vals):
 out=[]
 for v in sorted(vals):
  if out and out[-1][1]==v-1:out[-1][1]=v
  else:out.append([v,v])
 return out
assert len(shapes)==50 and all(zips.values())
out={'paths':shapes,'zip':{k:ranges(v) for k,v in zips.items()},'inputs':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in [atlas,post]}}
(here/'atlas.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
print(len(shapes),sum(map(len,zips.values())),len(zips['ut']),len(set.union(*zips.values())))
