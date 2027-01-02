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
