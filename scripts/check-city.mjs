// Reproducible asset integrity and GIS coverage checks, independent of WebGL.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root='dist/assets/',world=root+'world/',models=root+'models/';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8')),decode=file=>JSON.parse(gunzipSync(fs.readFileSync(world+file)));
const manifest=read(models+'asset-manifest.json'),data=read(world+'manifest.json');
let bytes=0,count=0;
for(const a of manifest.assets.filter(a=>a.file.endsWith('.glb'))){
 const b=fs.readFileSync(models+a.file);
 assert.ok(a.creator&&a.license&&a.source,a.file);assert.equal(b.readUInt32LE(0),0x46546c67);
 assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256,a.file);
 const model=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 for(const mesh of model.meshes)for(const p of mesh.primitives)assert.ok(model.accessors[p.attributes.POSITION]?.count>0);
 count++;bytes+=b.length
}
console.log('GLBs checked',count,'bytes',bytes);
const c=vm.createContext({window:{}});
for(const name of ['city','world-scale'])vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),c);
const {GU_CITY:C,GKPWorldScale:S}=c.window,[lat,lon]=C.origin,k=111320*Math.cos(lat*Math.PI/180);
const geo={...decode(data.network),roads:data.roads.flatMap(decode),buildings:data.buildings.flatMap(decode)};
S.normalize(geo);
const core=p=>S.zone(...p).startsWith('city:');
const roads=geo.roads.filter(r=>r[3].some(core)),buildings=geo.buildings.filter(b=>core(b[1][0]));
const cells=new Set(roads.flatMap(r=>r[3].filter(core).map(p=>S.zone(...p))));
console.log('Core road ways, cells with road vertices, building first corners, rail ways',roads.length,cells.size,buildings.length,geo.rails.filter(l=>l.some(core)).length);
console.log('SW / NE',lat-S.core.south/111320,lon+S.core.west/k,lat-S.core.north/111320,lon+S.core.east/k);
for(const [id,name,y,x,,quality] of C.locations){
 const px=(x-lon)*k,pz=(lat-y)*111320;
 if(Math.hypot(px,pz)<8000)console.log(id,S.zone(px,pz),name,quality)
}
// Horizontal distance to polylines, not to sparse OSM vertices.
// This checks site proximity only. A nearby road need not allow cars or foot traffic.
function nearestLine(x,z,lines){
 let best=Infinity;
 for(const line of lines)for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],[u,v]=line[i],dx=u-a,dz=v-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  best=Math.min(best,(x-a-t*dx)**2+(z-b-t*dz)**2)
 }
 return Math.sqrt(best)
}
for(const [id,,y,x] of C.locations.filter(([id])=>['station','cantt','airport','moh','madhuban'].includes(id))){
 const px=(x-lon)*k,pz=(lat-y)*111320;
 const d=nearestLine(px,pz,geo.roads.map(r=>r[3]));
 console.log('Anchor',id,'road',d.toFixed(1),'m, track',nearestLine(px,pz,geo.rails).toFixed(1),'m');
 assert.ok(Number.isFinite(d)&&Math.hypot(px,pz)<C.radius)
}
