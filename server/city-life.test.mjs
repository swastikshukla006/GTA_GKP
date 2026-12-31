import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const load=async file=>{const c=vm.createContext({console});vm.runInContext(await readFile(new URL('../dist/'+file,import.meta.url),'utf8'),c);return c};
test('A* car routes exclude pedestrian-only paths and reverse one-way travel',async()=>{
 const {GKPRouting:r}=await load('routing.js');const n=(key,x,z)=>({key,x,z,edges:[]});const a=n('a',0,0),b=n('b',10,0),c=n('c',5,10),d=n('d',20,0),nodes=new Map([a,b,c,d].map(n=>[n.key,n]));const link=(a,b,highway,oneway=0)=>{let e={a,b,highway,oneway,len:Math.hypot(a.x-b.x,a.z-b.z)};a.edges.push(e);b.edges.push(e);return e};link(a,b,'footway');link(a,c,'residential',1);link(c,b,'residential');link(b,d,'residential',1);
 assert.equal(Array.from(r.find(a,d,nodes),v=>v.key).join(','),'a,c,b,d');assert.equal(r.find(d,a,nodes).length,0);assert.equal(Array.from(r.find(a,b,nodes,true),v=>v.key).join(','),'a,b');assert.equal(r.links(r.find(a,d,nodes)).length,3);
});
test('JEEVA schedules, needs, virtual PIN/ATM, calls and reports persist with no double spending',async()=>{
 const {GKPJeeva:J}=await load('jeeva.js');const place=id=>({name:id,x:0,z:0});const places={moh:place('moh'),kauwa:place('kauwa'),modi:place('modi'),madhuban:place('madhuban')};const events=[];const j=J.create({places,legacyCash:500,onEvent:e=>events.push(e)});
 assert.equal(j.businessOpen(7,9),true);assert.equal(j.businessOpen(9,12),false);
 assert.equal(j.perform('food','Golgappa',20),true);assert.equal(j.balance(),480);assert.equal(j.lifeDashboard().hunger,100);assert.equal(j.perform('fakeCost','x',1),false);assert.equal(j.perform('food','x',999),false);
 assert.equal(j.bank('set',0,'1234').ok,true);assert.equal(j.bank('deposit',100,'1234').ok,true);assert.equal(j.balance(),380);assert.equal(j.lifeDashboard().bank,100);
 assert.equal(j.bank('withdraw',101,'1234').ok,false);assert.equal(j.bank('pay',30,'1234').ok,true);assert.equal(j.lifeDashboard().bank,70);assert.equal(j.bank('withdraw',50,'1234').ok,true);assert.equal(j.balance(),430);
 assert.equal(j.bank('withdraw',1,'4321').ok,false);assert.equal(j.lifeDashboard().bank,20);
 j.tick(10,'clear');const call=j.lifeDashboard().calls[0];assert.ok(call);assert.equal(j.callAction(call.id,'answered'),true);assert.equal(j.callAction(call.id,'answered'),false);assert.equal(j.report('scam','Fake in-game caller'),true);assert.equal(j.report('invalid','bad'),false);
 const saved=j.snapshot(),loaded=J.create({places,saved});assert.equal(loaded.balance(),430);assert.equal(loaded.lifeDashboard().bank,20);assert.equal(loaded.lifeDashboard().reports.length,1);assert.equal(loaded.lifeDashboard().calls[0].status,'answered');assert.equal(loaded.lifeDashboard().hasPin,true);assert.equal(loaded.lifeDashboard().pin,undefined);assert.ok(events.some(e=>e.type==='phone.call'));
});
test('offline neural fallback recognizes short local requests and rejects unseen text',async()=>{
 const c=vm.createContext({window:{}});
 for(const f of ['intent','jeeva'])vm.runInContext(await readFile(new URL('../dist/'+f+'.js',import.meta.url),'utf8'),c);
 for(const [s,label] of [['bhook lagi','food'],['good morning','greet'],['zoo','zoo'],['bank balance','bank'],['नाव चलाना','boating'],['xyzabc','unknown']])assert.equal(c.window.GKPJeeva.classify(s),label)
});
