import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({window:{}});
for(const name of ['world-scale','city','jeeva'])vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),context);
const {GKPWorldScale:S,GU_CITY:city,GKPJeeva:J}=context.window;
const places=Object.fromEntries(city.locations.map(([id,name,lat,lon])=>[id,{id,name,x:(lon-city.origin[1])*111320*Math.cos(city.origin[0]*Math.PI/180),z:(city.origin[0]-lat)*111320}]));
const make=(saved,onEvent)=>J.create({places,saved,onEvent,legacyCash:500});
test('400 independent sectors with regional airport and reversible checksum migration',()=>{
 const keys=new Set();
 for(let x=-3250;x<1750;x+=250)for(let z=-2250;z<2750;z+=250)keys.add(S.zone(x,z));
 assert.equal(keys.size,400);assert.ok([...keys].every(k=>k.startsWith('city:')));
 for(const id of ['station','kauwa','civil','moh','golghar','modi','madhuban','padley','airport']){
 const p=places[id];assert.equal(S.zone(p.x,p.z).startsWith('region:'),id==='airport')}
 const v={version:5,stage:2,position:{x:0,z:0}};v.check=S.checksum(v);assert.equal(S.readSave(JSON.stringify(v)).stage,2);
 v.stage=3;assert.equal(S.readSave(JSON.stringify(v)),null);assert.ok(S.readSave('{"version":4,"stage":0}'))
});
test('10 cash sales, 10 cancels, replay, sold out, try-on, ledger reconciliation',()=>{
 let j=make();const quote=()=>j.offerItem('Chowk','Chai',10,'drink');
 for(let i=0;i<10;i++){
 const a=quote();j.cancel(a.token);assert.equal(j.checkout(a.token),null);
 const q=quote(),r=j.checkout(q.token);assert.ok(r);if(!i)assert.equal(r.change,49000);
 assert.equal(j.checkout(q.token),null);j=make(j.snapshot());assert.equal(j.checkout(q.token),null);
 assert.equal(j.balance(),500-10*(i+1));const w=j.wallet();assert.equal(w.notes.reduce((n,v,k)=>n+v*w.wallet[k],0),j.balance())}
 const q=quote();assert.equal(j.bargain(q.token,1).reply,'refused');j.checkout(q.token);
 const last=quote();const other=quote();assert.equal(j.checkout(last.token),null);assert.ok(j.checkout(other.token));assert.equal(quote(),null);
 const shirt=j.offerItem('Clothing','Indigo',120,'shirt',5);assert.ok(j.bargain(shirt.token,119));assert.ok(j.checkout(shirt.token));
 j=make(j.snapshot());assert.equal(j.shirt(),5);assert.equal(j.wear(4),false);assert.ok(j.wear(0));
 const expensive=j.offerItem('Store','Goods',1000);assert.equal(j.checkout(expensive.token),null);
 const expired=j.offerItem('Store','Goods',10);j.tick(3,'rain');assert.equal(j.checkout(expired.token),null)
});
test('bank posts only after both legs and rejects stale revisions across reloads',()=>{
 let seen=[],j=make(null,e=>{if(e.type==='story.transaction')seen.push(j.balance()+j.lifeDashboard().bank)});
 j.bank('set',0,'1029');assert.ok(j.bank('deposit',300,'1029').ok);
 for(let i=0;i<10;i++){const id=j.nextId();assert.ok(j.bank('withdraw',10,'1029','',id).ok);assert.equal(j.bank('withdraw',10,'1029','',id).ok,false);assert.equal(make(j.snapshot()).bank('withdraw',10,'1029','',id).ok,false)}
 assert.equal(seen.length,11);assert.ok(seen.every(t=>t===500));assert.equal(j.balance(),300);assert.equal(j.lifeDashboard().bank,200);
 assert.equal(j.bank('withdraw',201,'1029').ok,false);assert.equal(j.bank('pay',20,'1029').ok,true);assert.equal(j.lifeDashboard().bank,180)
});
test('call, cancel, weather, witness report, route, exit, attend, resolve and restore',()=>{
 const j=make(),road=[{x:0,z:0},{x:0,z:30},{x:10,z:30}],site={x:12,z:32};
 assert.ok(j.dispatch('lost','Patrol 1',road,site));assert.ok(j.recall());
 assert.equal(j.incident().status,'cancelled');j.tick(1,'rain');
 assert.ok(j.dispatch('traffic','Patrol 2',road,site,'resident:1'));assert.equal(j.recall(),false);assert.equal(j.dispatch('lost','Patrol 1',road,site),false);
 for(let i=0;i<30;i++)j.respond(1/30);
 assert.ok(Math.abs(j.incident().z-6)<.01);
 const r=make(j.snapshot());for(let i=0;i<450;i++)r.respond(1/30);
 const c=r.incident();assert.equal(c.status,'resolved');assert.equal(c.park.x,10);
 assert.equal(r.dashboard().events.filter(e=>e.type==='civic.update'&&e.correlation===c.id).length,4);
 assert.ok(r.dashboard().events.some(e=>e.type==='weather.changed'))
});

test('single booking, exact refund and gated return survive reload without recharging',()=>{
 const j=make(),id='journey:'+j.nextId();
 assert.equal(j.travel(id,'airport','moving'),false);
 assert.ok(j.travel(id,'airport','ticket'));
 assert.equal(j.travel(id,'airport','ticket'),false);
 assert.equal(j.travel(id,'station','hall'),false);
 assert.equal(j.balance(),320);
 const re=make(j.snapshot());
 assert.ok(re.travel(id,'airport','hall'));
 assert.equal(re.travel(id,'airport','hall'),false);
 assert.equal(re.balance(),500);
 assert.equal(re.travel(id,'airport','ticket'),false);
 const next='journey:'+re.nextId();
 for(const stage of ['ticket','checked','cabin','moving'])assert.ok(re.travel(next,'airport',stage));
 const saved=make(re.snapshot());
 assert.equal(saved.booking().seat,'4A');assert.equal(saved.booking().stage,'moving');
 assert.equal(saved.travel(next,'airport','hall'),false);
 for(const stage of ['arrived','exit'])assert.ok(saved.travel(next,'airport',stage));
 assert.equal(saved.travel(next,'away','complete'),false);
 assert.ok(saved.travel(next,'away','checked'));
 assert.equal(saved.travel(next,'away','hall'),false);
 for(const stage of ['cabin','moving','arrived','exit'])assert.ok(saved.travel(next,'away',stage));
 assert.ok(saved.travel(next,'airport','complete'));
 assert.equal(saved.booking(),null);assert.equal(saved.balance(),320);
 assert.equal(saved.travel(next,'airport','complete'),false);
 assert.equal(saved.dashboard().events.filter(e=>e.type==='travel.update'&&e.correlation===next).length,12)
});
test('driver sight corridor ignores other decks and rain lengthens stopping distance',()=>{
 const j=make(),v={x:0,z:0,yaw:0,speed:8},test=(x,z,deck=0,wet=false)=>j.hazard(v,{x,z,deck},2,2,wet);
 assert.ok(test(0,9));assert.ok(!test(0,-1)&&!test(0,9,5)&&!test(4,3));
 assert.ok(!test(0,13)&&test(0,13,0,true));
 j.reaction('cit:moh:0');j.reaction('cit:moh:0');
 const restored=make(j.snapshot());restored.reaction('cit:moh:0');
 assert.equal(restored.dashboard().events.filter(e=>e.type==='citizen.alert').length,1)
});
test('braking, reversing, stationary steering, grip envelope and camera sweep',()=>{
 const spec={brake:12,accel:7,wheelbase:2.6,steer:.62,len:4.1,width:2};
 const step=(v,input,turn,rain=0)=>S.drive(v,spec,input,turn,false,rain,25,1/30);
 assert.equal(step({speed:0,yaw:0},0,1).yaw,0);
 assert.ok(step({speed:-3,yaw:0},-1,1).yaw<0);
 const braking=rain=>{
  let v={speed:18,yaw:0},d=0;
  for(let i=0;i<150&&v.speed>0;i++){
   const n=step(v,-1,1,rain);assert.ok(n.speed>=0);assert.ok(Math.abs(n.yawRate*v.speed)<=9.811);
   d+=Math.hypot(n.dx,n.dz);v=n
  }
  assert.equal(v.speed,0);return d
 };
 assert.ok(braking(1)>braking(0)*1.35);
 const end=S.clearArm([0,1,0],[10,3,0],x=>x>=4&&x<=4.45);
 assert.ok(end[0]<4&&end[0]>3.5);
 const run=n=>{let p=[0],v=[0];for(let i=0;i<n;i++)p=S.spring(p,v,[5],.5/n);return p[0]};
 assert.ok(Math.abs(run(15)-run(60))<1e-6);
 const route=S.approach({x:3,z:0},spec,()=>false);
 assert.ok(route.points.length>=4&&route.length>6);
 assert.equal(S.approach({x:3,z:0},spec,(x,z)=>x<0&&Math.abs(z)<1),null)
});
test('both source windings have outward normals and metre-storeys on road facade',()=>{
 vm.runInContext(fs.readFileSync('dist/architecture.js','utf8'),context);
 const A=context.window.GKPArchitecture,poly=[{x:-4,z:2},{x:4,z:2},{x:4,z:-2},{x:-4,z:-2}];
 const p={road:{a:{x:-10,z:4},dx:1,dz:0,len:20},style:'home',s:A.styles.home,r:.6,tint:[1,1,1]};
 for(const ring of [poly,poly.slice().reverse()]){
  const l=A.layout({poly:ring},p,9.65);assert.equal(l.floors,3);
  assert.equal(l.front.nz,1);assert.ok(Math.abs(l.storey-3.15)<.01);
  const g=A.geometry({poly:ring},p,9.65,2,[]);assert.ok(g.vertices.length>600&&g.vertices.every(Number.isFinite))
 }
});
test('real GLB recovers after a failed request, bounded retries and no duplicate loads',async()=>{
 const window={},data=fs.readFileSync('dist/assets/models/sedan.glb');
 let now=0,loads=0;
 const ctx=vm.createContext({window,console:{warn(){}},TextDecoder,Blob,URL,Image:class{async decode(){}},
  performance:{now:()=>now},fetch:async()=>({ok:++loads>1,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)})});
 for(const file of ['models','library-scene'])vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),ctx);
 const gl=new Proxy({getExtension:()=>null},{get:(obj,k)=>obj[k]||(()=>({}))});
 const m=window.GKPModels.create(gl);
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 m.get('sedan');m.get('sedan');await wait();assert.equal(loads,1);
 assert.ok(m.stats().failed.includes('sedan'));now=2000;m.get('sedan');assert.equal(loads,1);
 now=3000;m.get('sedan');await wait();assert.ok(m.get('sedan')?.length);
 assert.equal(loads,2);assert.equal(m.stats().failed.length,0);
 const b={cx:0,cz:0,poly:[{x:-5,z:-4},{x:5,z:-4},{x:5,z:4},{x:-5,z:4}]},road={d:4,r:{a:{x:-10,z:12},b:{x:10,z:12}}};
 assert.equal(window.GKPLibraryScene.fitBuilding(b,{style:'home',r:.5},road,4),null);
 assert.ok(window.GKPLibraryScene.fitBuilding(b,{style:'home',r:.5},road,13))
});
