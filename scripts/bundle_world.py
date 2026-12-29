"""Produce offline map data from a local OSM GDAL extract and optionally licensed
Google Open Buildings India 2023 vector tiles. No map scraping. See attribution.
"""
import argparse, glob, gzip, json, math, pathlib, struct, subprocess
from collections import Counter, defaultdict
O=(26.74967778,83.39764167); R=1600; S=5
def xy(lon,lat):
 return [round((lon-O[1])*111320*math.cos(math.radians(O[0]))/S,2),round((O[0]-lat)*111320/S,2)]
def area(p):return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1])))*.5
def center(p):return [sum(a[0] for a in p)/len(p),sum(a[1] for a in p)/len(p)]
def valid(p):return math.hypot(*p)<=R+5
def simplify(p):
 q=[]
 for a in p:
  if not q or a!=q[-1]:q.append(a)
 if len(q)>1 and q[0]==q[-1]:q.pop()
 return q
def poly_ll(p):return simplify([xy(*v[:2]) for v in p])
def clean(s):return ''.join(' ' if c in '<>&"\'' or ord(c)<32 else c for c in str(s or '')).strip()[:100]
def var(b,i):
 n=0;sh=0
 while True:
  x=b[i];i+=1;n|=(x&127)<<sh
  if x<128:return n,i
  sh+=7
def fields(b):
 i=0
 while i<len(b):
  k,i=var(b,i);f,w=k>>3,k&7
  if w==0:v,i=var(b,i)
  elif w==2:
   n,i=var(b,i);v=b[i:i+n];i+=n
  elif w in (1,5):
   n=8 if w==1 else 4;v=b[i:i+n];i+=n
  else:raise ValueError('wire type '+str(w))
  yield f,v
def packed(b):
 i=0
 while i<len(b):v,i=var(b,i);yield v
def zig(n):return (n>>1)^-(n&1)
def value(b):
 for f,v in fields(b):
  if f==1:return v.decode()
  if f==2:return struct.unpack('<f',v)[0]
  if f==3:return struct.unpack('<d',v)[0]
  if f in (4,5):return v
  if f==6:return zig(v)
  if f==7:return bool(v)
def decode_tile(file):
 x,y=map(int,pathlib.Path(file).stem.split('-'));z=13;n=2**z
 b=pathlib.Path(file).read_bytes()
 if b[:2]==b'\x1f\x8b':b=gzip.decompress(b)
 for f,layer in fields(b):
  if f!=3:continue
  keys=[];vals=[];features=[];extent=4096
  for lf,v in fields(layer):
   if lf==2:features.append(v)
   if lf==3:keys.append(v.decode())
   if lf==4:vals.append(value(v))
   if lf==5:extent=v
  for feature in features:
   t={f:v for f,v in fields(feature)}
   if t.get(3)!=3:continue
   tags=list(packed(t.get(2,b'')));tags={keys[a]:vals[b] for a,b in zip(tags[::2],tags[1::2])}
   g=list(packed(t.get(4,b'')));i=0;px=py=0;rings=[];ring=[]
   while i<len(g):
    cmd=g[i]&7;count=g[i]>>3;i+=1
    if cmd in (1,2):
     for _ in range(count):
      px+=zig(g[i]);py+=zig(g[i+1]);i+=2
      if cmd==1:
       if ring:rings.append(ring)
       ring=[]
      lon=(x+px/extent)/n*360-180;lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+py/extent)/n))))
      ring.append(xy(lon,lat))
    elif cmd==7:
     if ring:rings.append(ring);ring=[]
    else:break
   if ring:rings.append(ring)
   if rings:yield tags,[simplify(r) for r in rings]
def polygons(g):
 if g['type']=='Polygon':return [g['coordinates'][0]]
 if g['type']=='MultiPolygon':return [p[0] for p in g['coordinates']]
 return []
def lines(g):
 if g['type']=='LineString':return [g['coordinates']]
 if g['type']=='MultiLineString':return g['coordinates']
 return []
def records(gpkg,layer):
 p=subprocess.run(['ogr2ogr','-f','GeoJSON','/vsistdout/',gpkg,layer],check=True,stdout=subprocess.PIPE)
 return json.loads(p.stdout)['features']
def props(f):
 p=f['properties'];s=p.get('other_tags')
 if s:
  try:p.update(json.loads(s))
  except (TypeError,ValueError):pass
 return p
def num(v,default=0):
 try:return float(str(v).split()[0])
 except (TypeError,ValueError,IndexError):return default
def main():
 ap=argparse.ArgumentParser();ap.add_argument('gpkg');ap.add_argument('tiles');ap.add_argument('out');ap.add_argument('--date',required=True);args=ap.parse_args()
 out=pathlib.Path(args.out);out.mkdir(parents=True,exist_ok=True)
 roads=[];rail=[];cross=[];pois=[];cover=[];buildings=[];counts=Counter();buildgrid=defaultdict(list)
 def add_build(poly,h,name='',known=False,src='osm'):
  if len(poly)<3 or len(poly)>240 or area(poly)<.2:return False
  c=center(poly)
  if not valid(c):return False
  k=tuple(math.floor(v/4) for v in c);a=area(poly)
  if src=='google':
   for i in range(k[0]-1,k[0]+2):
    for j in range(k[1]-1,k[1]+2):
     for v,aa in buildgrid.get((i,j),[]):
      if math.dist(c,v)<max(.5,min(2,math.sqrt(min(a,aa))*.65)):return False
  buildgrid[k].append((c,a));buildings.append([round(max(2,min(80,h)),1),poly,name,known]);counts[src]+=1;counts['sourceHeight' if known else 'estimatedHeight']+=1;return True
 for f in records(args.gpkg,'lines'):
  p=props(f);g=f['geometry'];hw=p.get('highway');rw=p.get('railway')
  if not g:continue
  for ll in lines(g):
   pol=[xy(*v[:2]) for v in ll];pol=[a for i,a in enumerate(pol) if i==0 or a!=pol[i-1]]
   if len(pol)<2 or not any(valid(a) for a in pol):continue
   if rw in ('rail','light_rail','narrow_gauge'):rail.append(pol);continue
   if hw not in ('motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','residential','unclassified','service','living_street','road','track'):continue
   if p.get('access') in ('private','no') or p.get('motor_vehicle') in ('no','private') or p.get('motorcar') in ('no','private'):continue
   major=hw in ('motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link')
   ow=p.get('oneway');direction=-1 if ow=='-1' else 1 if ow in ('yes','1','true') or (ow!='no' and (p.get('junction')=='roundabout' or hw=='motorway')) else 0
   width=num(p.get('width'))/S
   if width<=0:width=3.6 if major else 2.25 if hw in ('residential','unclassified','living_street') else 1.65
   roads.append([clean(p.get('name') or p.get('ref') or hw.replace('_',' ').title()),round(min(max(width,1.5),6.5),2),major,pol,{'oneway':direction,'bridge':p.get('bridge') not in (None,'','no'),'tunnel':p.get('tunnel') not in (None,'','no'),'highway':hw}])
 for f in records(args.gpkg,'multipolygons'):
  p=props(f);g=f['geometry']
  if not g:continue
  for ll in polygons(g):
   pol=poly_ll(ll)
   if len(pol)<3:continue
   c=center(pol)
   if p.get('building') not in (None,'no',''):
    h=num(p.get('height'));levels=num(p.get('building:levels'));known=h>0 or levels>0
    add_build(pol,h or levels*3 or 6,clean(p.get('name')) if p.get('shop') or p.get('amenity') else '',known)
   else:
    k=p.get('natural') or p.get('landuse') or p.get('leisure')
    if k in ('water','wetland','reservoir','wood','forest','grass','meadow','farmland','park','scrub') and len(pol)<1500 and any(valid(a) for a in pol):cover.append(['water' if k=='reservoir' else k,pol])
   if valid(c) and p.get('name') and (p.get('shop') or p.get('amenity') in ('marketplace','hospital','restaurant','cafe') or p.get('railway')=='station'):pois.append([clean(p['name']),[round(a,2) for a in c],'station' if p.get('railway')=='station' else 'hospital' if p.get('amenity')=='hospital' else 'market'])
 for f in records(args.gpkg,'points'):
  p=props(f);g=f['geometry']
  if not g:continue
  point=xy(*g['coordinates'][:2])
  if not valid(point):continue
  if p.get('railway') in ('level_crossing','crossing'):cross.append(point)
  if p.get('name') and (p.get('shop') or p.get('amenity') in ('marketplace','hospital','restaurant','cafe') or p.get('railway') in ('station','halt')):pois.append([clean(p['name']),point,'station' if p.get('railway') else 'hospital' if p.get('amenity')=='hospital' else 'market'])
 print('OSM',len(roads),len(rail),len(cross),len(buildings),len(cover),len(pois),flush=True)
 tilefiles=sorted(glob.glob(args.tiles+'/*.pbf'))
 for file in tilefiles:
  before=counts['google']
  for tags,rings in decode_tile(file):
   # Google's temporal presence is a probability, not proof of occupancy.
   h=next((num(tags[k]) for k in ('height','height_m','building_height','height_2023','mean_height') if k in tags and num(tags[k])>0),0)
   for poly in rings:add_build(poly,h or 5.3,'',h>0,'google')
  print(pathlib.Path(file).name,'added',counts['google']-before,flush=True)
 if len(roads)<500 or len(buildings)<500:raise ValueError('Incomplete extract')
 # Deterministic compressed shards; network and buildings kept separate.
 def writefile(name,obj):
  raw=json.dumps(obj,separators=(',',':'),ensure_ascii=False).encode();p=out/name;p.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0));return name
 meta=dict(counts,osmTimestamp=args.date,googleYear=2023 if tilefiles else None,tiles=len(tilefiles),scale=S,roads=len(roads),buildings=len(buildings),rails=len(rail),crossings=len(cross),pois=len(pois))
 world={'source':'OpenStreetMap contributors (ODbL)'+(' + Google Open Buildings 2023 (CC BY 4.0/ODbL)' if counts['google'] else ''),'origin':O,'roads':roads,'landcover':cover,'rails':rail,'crossings':cross,'pois':pois,'meta':{**meta,'heights':counts['sourceHeight'],'estimate':counts['estimatedHeight']}}
 # Keep any one blob below 350kb for reliable transfer.
 roadparts=[];others={k:v for k,v in world.items() if k!='roads'}
 files=[writefile('network.json.gz',{**others,'roads':[]})]
 for i in range(0,len(roads),4000):roadparts.append(writefile(f'roads-{i//4000:02d}.json.gz',roads[i:i+4000]))
 buildings.sort(key=lambda b:(math.floor(center(b[1])[0]/160),math.floor(center(b[1])[1]/160)))
 buildparts=[writefile(f'buildings-{i//6500:02d}.json.gz',buildings[i:i+6500]) for i in range(0,len(buildings),6500)]
 (out/'manifest.json').write_text(json.dumps({'version':7,'network':files[0],'roads':roadparts,'buildings':buildparts,'files':files+roadparts+buildparts,'meta':meta},indent=2))
 print(meta,flush=True)
if __name__=='__main__':main()
