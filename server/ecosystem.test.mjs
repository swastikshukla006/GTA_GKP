import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const context=vm.createContext({window:{}});vm.runInContext(await readFile(new URL('../dist/ecosystem.js',import.meta.url),'utf8'),context);
const {create,advance}=context.window.GKPEcosystem;
const rectangle=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h]];
const roadNear=(x,z)=>({d:Math.abs(z-20)-2,r:{major:true}});
const fixtures={buildings:[{poly:rectangle(32,35,20,20).map(([x,z])=>({x,z}))}],cover:[['water',rectangle(65,65,25,25)],['park',rectangle(0,70,60,28)],['forest',rectangle(15,110,60,30)]],rails:[{a:{x:100,z:0},b:{x:100,z:150}}],ways:[['Test road',4,true,[[0,20],[160,20]],{}]],pois:[],roadNear,bounds:300,chunk:160};
test('ecosystem respects mapped footprints, road lanes, railways and water; samples biomes',()=>{
 const world=create(fixtures);
 for(const [x,z] of [[36,38],[30,20],[100,110],[72,75]])assert.equal(world.clear(x,z,.3),false);
 assert.equal(world.clear(12,40,.3),true);assert.equal(world.biome(25,83),'park');assert.equal(world.biome(25,125),'woodland');
 const plan=world.plan(0,0,2);assert.ok(plan.props.length>90);assert.ok(plan.animals.length>0);assert.ok(world.spanCount>0);
 for(const o of plan.props)assert.ok(world.clear(o.x,o.z,o.radius));
 for(const a of plan.animals)assert.ok(world.clear(a.x,a.z,.65));
 for(const s of plan.spans){assert.ok(world.clear(s.a.x,s.a.z,.4));assert.ok(world.clear(s.b.x,s.b.z,.4));assert.ok(Math.hypot(s.a.x-s.b.x,s.a.z-s.b.z)<=18)}
 assert.equal(JSON.stringify(world.plan(0,0,2)),JSON.stringify(plan));
 assert.equal(JSON.stringify(world.plan(0,0,0).animals),JSON.stringify(plan.animals));
 assert.ok(world.plan(0,0,0).props.length<plan.props.length);
});
test('birds react to nearby player, take off, and never cross forbidden ground',()=>{
 const world=create(fixtures),a={species:'pigeon',x:25,z:45,homeX:25,homeZ:45,phase:0,clock:0,height:0};
 for(let n=0;n<20;n++)advance(a,.1,{x:25,z:45},world.clear);assert.ok(a.height>0);assert.ok(world.clear(a.x,a.z,.25));
 for(let n=0;n<100;n++)advance(a,.1,{x:200,z:200},world.clear);assert.equal(a.height,0);assert.ok(world.clear(a.x,a.z,.25))
});
