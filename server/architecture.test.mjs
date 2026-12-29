import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,readdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const root=new URL('../dist/',import.meta.url),window={};
for(const file of ['landmark-profiles.js','architecture.js'])vm.runInNewContext(await readFile(new URL(file,root),'utf8'),{window,Uint8Array,Float32Array,Math});
const a=window.GKPArchitecture;
test('curated profiles map uniquely onto bundled real footprints, no invented polygons',async()=>{
 const dir=new URL('assets/world/',root),keys=new Map();
 for(const n of (await readdir(dir)).filter(n=>n.startsWith('buildings-'))){
  for(const [h,points,name] of JSON.parse(gunzipSync(await readFile(new URL(n,dir))))){
   const poly=points.map(([x,z])=>({x,z})),k=a.key(poly);
   if(a.profiles.has(k))keys.set(k,{name,poly})
  }
 }
 assert.equal(a.profiles.size,36);assert.equal(keys.size,36);
 for(const [k,p] of a.profiles)if(p.match==='named-footprint')assert.equal(p.name,keys.get(k).name);
 for(const id of ['station','smartmoh','orion','gorakhnath','gita','citymall','tara'])assert.ok(window.GKPLandmarks.some(p=>p.id===id));
});
test('procedural atlas contains distinct colour, relief, AO, roughness and metallic values',()=>{
 const m=a.maps(),n=m.width*m.height*4;
 for(const map of [m.base,m.normal,m.mr])assert.equal(map.length,n);
 assert.ok(new Set(m.normal.filter((_,i)=>i%4===0)).size>20);
 assert.ok(new Set(m.mr.filter((_,i)=>i%4===1)).size>=5);
 assert.ok(new Set(m.mr.filter((_,i)=>i%4===0)).size>10);
});
test('architecture LOD is bounded, creates real facade triangles and frontage signs',()=>{
 const poly=[{x:0,z:0},{x:8,z:0},{x:8,z:6},{x:0,z:6}],b={cx:4,cz:3,poly,name:'Test Mall'};
 const profile=a.info(b,{major:true,distance:1},true);assert.equal(profile.style,'mall');
 const tri=[[poly[0],poly[1],poly[2]],[poly[0],poly[2],poly[3]]];
 const low=a.geometry(b,profile,6,0,tri),high=a.geometry(b,profile,6,2,tri);
 assert.ok(low.vertices.length>0&&high.vertices.length>low.vertices.length*3);
 assert.ok(high.vertices.every(Number.isFinite));assert.equal(high.vertices.length%33,0);
 assert.equal(high.signs[0].name,'Test Mall');assert.equal(high.shops.length,1);
 // All surface and canopy geometry remains close to source polygon; no huge duplicated box.
 for(let j=0;j<high.vertices.length;j+=11){
  const [x,y,z,nx,ny,nz,,,,u,v]=high.vertices.slice(j,j+11);
  assert.ok(x>=-1&&x<=9&&z>=-1&&z<=7&&y>=.19&&y<=6.4);
  assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.001);assert.ok(u>=0&&u<=1&&v>=0&&v<=1)
 }
});
