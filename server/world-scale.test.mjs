import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const window={};const context=vm.createContext({window});
for(const f of ['world-scale.js','library-scene.js'])vm.runInContext(await readFile(new URL('../dist/'+f,import.meta.url),'utf8'),context);
const S=window.GKPWorldScale,L=window.GKPLibraryScene;
test('metre scale migration expands every geographic feature once and preserves source heights',()=>{
 const map={meta:{scale:5},roads:[['Main',2,true,[[1,2],[3,4]],{oneway:1}]],buildings:[[8,[[2,3],[3,3],[3,4]],'Mapped']],rails:[[[1,2],[3,4]]],crossings:[[1,2]],landcover:[['water',[[1,2],[3,4]]]],pois:[['Shop',[1,2],'retail']],dem:{start:-1600,step:12,values:[23]}};
 S.normalize(map);assert.deepEqual(map.roads[0].slice(1,4),[10,true,[[5,10],[15,20]]]);assert.equal(map.buildings[0][0],8);assert.deepEqual(map.buildings[0][1][0],[10,15]);for(const loc of [map.rails[0][0],map.crossings[0],map.landcover[0][1][0],map.pois[0][1]])assert.deepEqual(loc,[5,10]);assert.equal(map.dem.start,-8000);assert.equal(map.dem.step,60);assert.equal(map.dem.values[0],23);S.normalize(map);assert.equal(map.roads[0][1],10);
});
test('legacy saves migrate correctly without double multiplying or accepting invalid positions',()=>{
 const old=S.migratePosition({position:{x:12,z:-70,yaw:2}},8000);assert.equal(old.x,60);assert.equal(old.z,-350);const fresh=S.migratePosition({worldScale:1,position:old},8000);assert.equal(fresh.x,old.x);assert.equal(fresh.z,old.z);assert.equal(S.migratePosition({position:{x:2000,z:1}},8000),null);assert.equal(S.migratePosition({position:{x:1,z:NaN}},8000),null);
});
test('camera-relative diagonal speed is normalized and shortest rotation is smooth',()=>{
 const left=S.direction(0,0,1),right=S.direction(0,0,-1),forward=S.direction(Math.PI/2,1,0),diagonal=S.direction(.2,1,1);assert.ok(left.x>.99&&right.x<-.99&&forward.x>.99);assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-9);assert.ok(Math.abs(S.angle(Math.PI-.1,-Math.PI+.1,.5)-Math.PI)<1e-9);
});
test('train consist keeps all coaches on route and fixed separation through reversal',()=>{
 for(const time of [0,10,47.999,48,48.001,95.99,96,500]){const train=S.consist(100,time);assert.equal(train.length,5);for(let k=0;k<train.length;k++){assert.ok(train[k].distance>=0&&train[k].distance<=100);if(k>0)assert.ok(Math.abs(Math.abs(train[k].distance-train[k-1].distance)-13)<1e-8)}}
 const a=S.consist(100,48-.0001).map(p=>p.distance).sort((a,b)=>a-b),b=S.consist(100,48+.0001).map(p=>p.distance).sort((a,b)=>a-b);for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<.001);assert.equal(S.consist(8,10).length,1);
});
test('licensed geometric model fit respects footprint and excludes registered landmarks',()=>{
 const b={cx:0,cz:0,poly:[{x:-5,z:-4},{x:5,z:-4},{x:5,z:4},{x:-5,z:4}]},road={d:4,r:{a:{x:-10,z:12},b:{x:10,z:12}}};const p={style:'home',r:.5};const fit=L.fitBuilding(b,p,road,4);assert.ok(fit);assert.equal(fit.id,'indian_house');assert.ok(fit.w<=10&&fit.d<=8);assert.equal(fit.h,4);assert.equal(L.fitBuilding(b,{...p,name:'Verified school'},road,4),null);assert.equal(L.fitBuilding(b,{...p,registered:true},road,4),null);assert.equal(L.model('indian_house',10,1),'library_indian_house_l1');assert.equal(L.model('indian_house',100,1),'library_indian_house_l2');
});

test('mapped bridge and ramp elevations interpolate continuously',()=>{
 const a={x:0,z:0,edges:[]},b={x:50,z:0,edges:[]},c={x:85,z:0,edges:[]},d={x:130,z:0,edges:[]};
 const bridge={a,b,len:50,bridge:true,name:'Mohaddipur Flyover'},ramp={a:b,b:c,len:35},next={a:c,b:d,len:45};
 for(const r of [bridge,ramp,next]){r.a.edges.push(r);r.b.edges.push(r)}
 S.gradeRoads([bridge,ramp,next]);assert.equal(S.roadHeight(bridge,25),6);assert.equal(S.roadHeight(ramp,0),6);assert.ok(S.roadHeight(ramp,35)>0);assert.equal(S.roadHeight(next,45),0);
});
