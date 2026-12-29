import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
const root=new URL('../dist/assets/world/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'));
const read=async n=>JSON.parse(gunzipSync(await readFile(new URL(n,root))).toString());
const base=await read(manifest.network);
const roads=(await Promise.all(manifest.roads.map(read))).flat();
const buildings=(await Promise.all(manifest.buildings.map(read))).flat();
const window={};
vm.runInNewContext(await readFile(new URL('../dist/routing.js',import.meta.url),'utf8'),{window});
vm.runInNewContext(await readFile(new URL('../dist/city.js',import.meta.url),'utf8'),{window});
test('bundled land data uses documented origin/date and local road / railway network',()=>{
 assert.equal(roads.length,manifest.meta.roads);assert.equal(buildings.length,manifest.meta.buildings);
 assert.ok(roads.length>10000);assert.ok(base.rails.length>100);assert.ok(base.crossings.length>50);assert.ok(base.pois.length>100);
 assert.equal(base.origin[0],26.74967778);assert.equal(base.origin[1],83.39764167);
 assert.match(base.meta.osmTimestamp,/^2026-12-28/);
 assert.ok(roads.some(r=>r[4].oneway===1));assert.ok(roads.some(r=>r[4].bridge));
 assert.ok(roads.every(r=>r[3].length>=2&&r[3].every(p=>p.every(Number.isFinite))));
 assert.ok(buildings.every(b=>b[1].length>=3&&b[0]>0&&b[1].every(p=>p.every(Number.isFinite))));
 assert.ok(manifest.meta.google>100000,'Google building coverage not present');
});
const nodes=new Map();
const n=(p)=>{const key=p.map(x=>Math.round(x*100)).join(',');if(!nodes.has(key))nodes.set(key,{key,x:p[0],z:p[1],edges:[]});return nodes.get(key)};
for(const [name,width,major,poly,info] of roads)for(let i=1;i<poly.length;i++){const a=n(poly[i-1]),b=n(poly[i]);if(Math.hypot(a.x,a.z)>1610||Math.hypot(b.x,b.z)>1610)continue;const len=Math.hypot(a.x-b.x,a.z-b.z);if(len<.008)continue;const edge={a,b,len,major,oneway:info.oneway,name};a.edges.push(edge);b.edges.push(edge)}
const near=(x,z)=>[...nodes.values()].filter(n=>n.edges.length).reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a);
function geo(id){const [,name,lat,lon]=window.GU_CITY.locations.find(p=>p[0]===id);return [(lon-base.origin[1])*111320*Math.cos(base.origin[0]*Math.PI/180)/5,(base.origin[0]-lat)*111320/5]}
test('real directed road routes connect Mohaddipur to city landmarks without fabricated shortcuts',()=>{
 const a=near(0,0);
 for(const id of ['golghar','station','civil','kauwa','cantt','gorakhnath']){
  const b=near(...geo(id)),path=window.GKPRouting.find(a,b,nodes,false);
  assert.ok(path.length>1,id+' missing route');
  for(let i=1;i<path.length;i++)assert.ok(path[i-1].edges.some(e=>(e.a===path[i]||e.b===path[i])&&window.GKPRouting.canLeave(e,path[i-1])),id+' invalid edge');
 }
});
test('one way routes obey vehicle direction but pedestrians may use a road in reverse',()=>{
  const a={key:'a',x:0,z:0,edges:[]},b={key:'b',x:1,z:0,edges:[]},e={a,b,len:1,oneway:1};a.edges.push(e);b.edges.push(e);const g=new Map([['a',a],['b',b]]);
 assert.equal(window.GKPRouting.find(a,b,g).length,2);assert.equal(window.GKPRouting.find(b,a,g).length,0);assert.equal(window.GKPRouting.find(b,a,g,true).length,2);
});
