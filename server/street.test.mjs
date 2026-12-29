import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const window={};vm.runInNewContext(await readFile(new URL('../dist/street-life.js',import.meta.url),'utf8'),{window});const s=window.GKPStreet;
test('All 18 vendor categories plus ride stand, local prices, Hindi and Bhojpuri calls, distinct hours',()=>{
 assert.equal(s.types.length,19);assert.equal(s.types.filter(c=>c.kind!=='ride').length,18);
 for(const c of s.types){assert.ok(c.hi&&c.call&&c.bho);assert.ok(c.start<c.end);assert.equal(s.isOpen(c,c.start*60),true);assert.equal(s.isOpen(c,(c.end%24)*60),false);for(const [,p] of c.items)assert.ok(p>0)}
 assert.equal(s.isOpen(s.catalog.balloon,17*60,1),false);assert.ok(s.crowd(18*60)>s.crowd(2*60));assert.ok(s.crowd(18*60,1)<s.crowd(18*60,0));
});
test('Bargaining only discounts eligible vendors; local wallet checked and no repeated reward through value logic',()=>{
 assert.equal(s.quote(20,true,.8),17);assert.equal(s.quote(20,true,.1),20);assert.equal(s.buy(5,20),null);assert.equal(s.buy(50,20),30);assert.equal(s.buy(50,-20),null);
 assert.ok(s.fare(150)>s.fare(5));const job=s.newJob({id:'v1',place:'moh',location:'Mohaddipur',x:0,z:0},{id:'station',name:'Station',x:100,z:50});assert.ok(s.validJob(job,{station:{}}));assert.equal(s.validJob({...job,reward:100000},{station:{}}),false);
});
test('Stable road-side vendor layout respects clearances and neighbourhood context',()=>{
 const a={x:5,z:50,key:'a',edges:[]},b={x:150,z:50,key:'b',edges:[]},r={a,b,len:145,dx:1,dz:0,width:4,major:true};const clear=(x,z,r)=>Math.abs(z-50)>2+r&&!(x>30&&x<48);
 const args={i:0,j:0,roads:[r],clear,biome:()=> 'market',nearest:()=>({id:'golghar',name:'Golghar'})};
 const plan=s.makePlan(args);assert.ok(plan.vendors.length>3);assert.equal(JSON.stringify(plan),JSON.stringify(s.makePlan(args)));
 for(const v of plan.vendors){assert.ok(clear(v.x,v.z,v.radius));assert.equal(v.area,'golghar');for(const other of plan.vendors.filter(o=>o.id!==v.id))assert.ok(Math.hypot(v.x-other.x,v.z-other.z)>=v.radius+other.radius)}
 assert.ok(plan.props.length>0);assert.ok(plan.patches.length>0);
});
