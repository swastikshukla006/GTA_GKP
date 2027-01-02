import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
for(const [mapped,software] of process.env.GKP_BENCH?[[true,true]]:[[false,false],[false,true],[true,false]])test('camera and transit controls in '+(mapped?'real mapped city':software?'CPU':'WebGL')+' compatibility harness',async()=>{
 let callbacks=[],draws=0,id=0,frameTime=performance.now();const audioCalls=[];const handlers=new Map(),els=new Map();
 const gl=new Proxy({}, {get(t,k){if(k in t)return t[k];if(typeof k==='string'&&k===k.toUpperCase())return t[k]=++id;if(k==='getAttribLocation')return (_,n)=>({aPosition:0,aNormal:1,aColor:2,aUV:3}[n]??-1);if(k==='getUniformLocation')return (_,n)=>n;if(k==='getShaderParameter'||k==='getProgramParameter')return()=>true;if(k==='checkFramebufferStatus')return()=>gl.FRAMEBUFFER_COMPLETE;if(k==='getExtension')return()=>null;if(k.startsWith('create'))return()=>({id:++id});if(k==='drawArrays'||k==='drawElements')return()=>draws++;return()=>{}}});
 const ctx2=new Proxy({}, {get(t,k){if(k==='measureText')return s=>({width:s.length*7});if(k==='createLinearGradient')return()=>({addColorStop(){}});return t[k]||(()=>{})}});
 function el(name){return {id:name,width:220,height:220,clientWidth:800,clientHeight:450,style:{},children:[],listeners:{},classList:{add(){},remove(){},toggle(){}},addEventListener(type,fn){this.listeners[type]=fn},appendChild(c){this.children.push(c)},append(...cs){this.children.push(...cs)},replaceChildren(...cs){this.children=cs},getContext:(kind)=>kind==='webgl'?(software?null:gl):ctx2,getBoundingClientRect:()=>({width:220,height:220,left:0,top:0}),toBlob:cb=>cb(new Blob([]))}}
 const get=n=>{if(!els.has(n))els.set(n,el(n));return els.get(n)};
 const document={getElementById:get,createElement:el,body:el('body'),addEventListener:(n,f)=>handlers.set(n,f),querySelectorAll:()=>[]};
 const window={addEventListener(){},GKPSettings:{get:()=>({quality:'medium',fps:true,weather:'rain',clock:'cycle',adaptive:true}),preset:()=>({label:'Medium',scale:.8,view:245,detail:1,cars:20,people:20,effects:true}),isOpen:()=>false},GKPhone:{isOpen:()=>false,isOnline:()=>false}};
 if(process.env.GKP_BENCH){
  window.GKPSettings.get=()=>({quality:'low',weather:'clear',clock:'day',adaptive:false});
  window.GKPSettings.preset=()=>({label:'Low',scale:.6,view:175,detail:0,cars:20,people:14,effects:false});
  Object.assign(get('world'),{clientWidth:1280,clientHeight:720})
 }
 const memory=new Map();const context=vm.createContext({document,window,console,performance:{now:()=>performance.now()},requestAnimationFrame:f=>callbacks.push(f),innerWidth:800,innerHeight:450,devicePixelRatio:1,setTimeout:()=>1,clearTimeout(){},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},TextDecoder,DataView,Uint8Array,Uint16Array,Uint32Array,Float32Array,Blob,URL,Audio:class {constructor(src){this.src=src;this.paused=true;this.ended=false}play(){audioCalls.push(this.src);this.paused=false;if(!this.loop)this.ended=true;return Promise.resolve()}pause(){this.paused=true}},Image:class {async decode(){}},fetch:async path=>{let a=await readFile(new URL('../dist/'+path,import.meta.url));return{ok:true,redirected:false,arrayBuffer:async()=>a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)}}});
 if(process.env.GKP_BENCH)vm.runInContext('let benchSeed=178899;Math.random=()=>((benchSeed=Math.imul(1664525,benchSeed)+1013904223>>>0)/4294967296)',context);
 for(const file of ['city.js','geo-data.js','routing.js','models.js','lighting.js','landmark-profiles.js','architecture.js','ecosystem.js','street-life.js','street-scene.js','jeeva.js','world-scale.js','library-scene.js'])vm.runInContext(await readFile(new URL('../dist/'+file,import.meta.url),'utf8'),context,{filename:file});

 if(mapped){const root=new URL('../dist/assets/world/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8')),read=async n=>JSON.parse(gunzipSync(await readFile(new URL(n,root))).toString());window.GU_GEO=await read(manifest.network);window.GU_GEO.roads=(await Promise.all(manifest.roads.map(read))).flat();window.GU_GEO.buildings=(await Promise.all(manifest.buildings.map(read))).flat();}
 const source=await readFile(new URL('../dist/game.js',import.meta.url),'utf8');
 vm.runInContext(source.replace('window.GKGame={','window.__test={update,motion:()=>seatMotion&&seatProgress(seatMotion),patrolTick,incident:jeeva.incident,callPatrol,recreation,matchStep,marketSites,flyoverRoads,underpassRoads,planStreet,underCut,cam:()=>({camMode,cameraYaw,cameraPitch,cameraZoom}),place:id=>{player.x=places[id].x;player.z=places[id].z;player.car=null;paused=false},inside:()=>activeInterior,transit:transitEntry,nearest,vehicle:()=>player.car,sitesNear,placeActivity,activity:openCityActivity,boat:()=>boatTrip,startBoat,endBoat,visitShop,advanceClock:()=>{for(let i=0;i<7;i++)gameTime=jeeva.tick(10,"clear")},life:jeeva.lifeDashboard,driveState:()=>({traffic,walkers}),legalRoute:connectedRoute};window.GKGame={'),context,{filename:'game.js'});
 const t=window.__test;if(mapped){assert.ok(t.flyoverRoads.length>0);assert.ok(t.underpassRoads.length>0);assert.ok(t.marketSites.length>10);const plans=new Map();for(const v of t.marketSites){const i=Math.floor(v.x/250),j=Math.floor(v.z/250),k=i+','+j;if(!plans.has(k))plans.set(k,t.planStreet(i,j))}const stalls=[...plans.values()].flatMap(p=>p?.vendors||[]).filter(v=>v.underbridge);assert.ok(stalls.length>5);console.log('Mapped infrastructure',JSON.stringify({flyoverSegments:t.flyoverRoads.length,underpassSegments:t.underpassRoads.length,validMarketSites:stalls.length}));}frameTime=performance.now();function frame(){const cb=callbacks.shift();assert.ok(cb);frameTime+=33.3;cb(frameTime)}
 const event=k=>handlers.get('keydown')({key:k,target:{tagName:'BODY'},preventDefault(){},repeat:false});const up=k=>handlers.get('keyup')({key:k});
 frame();get('playBtn').onclick();assert.equal(window.GKGame.started(),true);
 if(process.env.GKP_BENCH){
  // Fixed-step simulation. Canvas calls are stubs, not real raster timings.
  const sample=(scene,n)=>{
   const times=[],cpu=process.cpuUsage();
   for(let i=0;i<n;i++){const start=performance.now();frame();times.push(performance.now()-start)}
   times.sort((a,b)=>a-b);
   console.log(scene,JSON.stringify({frames:n,cpuMs:(process.cpuUsage(cpu).user+process.cpuUsage(cpu).system)/1000/n,meanMs:times.reduce((a,b)=>a+b)/n,p95Ms:times[Math.ceil(n*.95)-1]}))
  };
  sample('warmup',120);sample('street',120);
  event('w');sample('walk',90);up('w');
  t.place('station');event('j');assert.equal(t.inside().stage,'hall');frame();
  sample('hall',120);return
 }
 // Explicit button and hotkey both enter and safely exit the nearest parked vehicle.
 const settle=(enter,render=false)=>{
  assert.ok(t.motion(),get('toast').textContent);
  assert.equal(!!t.vehicle(),!enter);
  event('f'); // Repeated presses cannot interrupt or duplicate a reservation.
  let n=0,half=false;
  while(t.motion()&&n++<250){
   t.update(1/30);
   if(t.motion()?.k>.2&&t.motion()?.k<.8&&!half){half=true;if(render)frame()}
  }
  assert.ok(half);assert.equal(t.motion(),null);assert.equal(!!t.vehicle(),enter)
 };
 assert.ok(t.nearest(),"starter vehicle within entry range");
 get('vehicleBtn').onclick();settle(true,true);frame();for(let i=0;i<4;i++)event('c');
 assert.equal(t.cam().camMode,4);frame();event('r');event('f');settle(false,true);
 for(let i=0;i<10;i++){event('f');settle(true);event('f');settle(false)}
 if(mapped){
  assert.ok(t.callPatrol('lost'),'Chowk routes to a patrol');frame();
  for(let i=0;i<5400&&t.incident().status!=='resolved';i++)t.patrolTick(1/30);
  assert.equal(t.incident().status,'resolved');console.log('Patrol',t.incident().status);
  for(const id of ['airport','station','cantt']){
   const place=window.GKGame.places.find(p=>p.id===id),path=t.legalRoute(0,0,place.x,place.z,false);
   assert.ok(path.length>1,id+' route');
   const last=path.at(-1),gap=Math.hypot(last.x-place.x,last.z-place.z);
   console.log(id,path.length,'nodes, final gap',gap);
   assert.ok(gap<120,id+' within transfer radius');
   for(let i=1;i<path.length;i++)assert.ok(path[i-1].edges.some(e=>window.GKPRouting.canLeave(e,path[i-1])&&(e.a===path[i]||e.b===path[i])))
  }
  const g=window.GKGame.places.find(p=>p.id==='modi');const path=t.legalRoute(window.GKGame.position().x,window.GKGame.position().z,g.x,g.z,false);assert.ok(path.length>1);for(let i=1;i<path.length;i++)assert.ok(path[i-1].edges.some(e=>window.GKPRouting.canLeave(e,path[i-1])&&(e.a===path[i]||e.b===path[i])));console.log('Mapped legal route nodes',path.length);}
 const initial=t.cam(),orbit=get('world').listeners,ptr=(x,y)=>({pointerType:'mouse',button:0,pointerId:1,clientX:x,clientY:y,preventDefault(){}});
 orbit.pointerdown(ptr(0,0));orbit.pointermove(ptr(80,40));orbit.pointerup(ptr(80,40));assert.notEqual(t.cam().cameraYaw,initial.cameraYaw);assert.ok(t.cam().cameraPitch>initial.cameraPitch);
 orbit.wheel({deltaY:1,preventDefault(){}});assert.ok(t.cam().cameraZoom>initial.cameraZoom);get('cameraBtn').onclick();assert.equal(t.cam().camMode,1);event('r');assert.equal(t.cam().camMode,0);
 let captured=false;window.GKGame.capture(blob=>{captured=!!blob});frame();assert.equal(captured,true);
 if(mapped){const cassia=window.GKGame.places.find(p=>p.id==='cassia');assert.ok(cassia);const site=t.placeActivity({...cassia,accuracy:'public location'},'restaurant');assert.ok(site,'Cassia has safe activity site');const park=window.GKGame.places.find(p=>p.id==='madhuban');assert.ok(t.placeActivity({...park,accuracy:'approx'},'park'));t.advanceClock();t.place('cassia');t.visitShop({...site,kind:'restaurant',type:'restaurant'});assert.ok(t.inside());frame();event('e');assert.equal(t.inside(),null);const lake=window.GKGame.places.find(p=>p.id==='nauka');const boatSite=t.placeActivity({...lake,accuracy:'public waterfront'},'boat');assert.ok(boatSite,'Safe boating site');t.place('nauka');assert.ok(t.startBoat(boatSite),'Mapped boat launch');assert.ok(t.boat());event('w');frame();up('w');t.endBoat();assert.equal(t.boat(),null);}
 for(const mode of ['cricket','badminton']){
 t.recreation(mode);frame();const a=t.inside();assert.equal(a.type,mode);
 for(let i=0;i<(mode==='cricket'?6:5);i++){a.x=a.lane;a.clock=a.duration;event('e');event('e');frame();t.matchStep(a,1.3)}
 assert.equal(a.ended,true);assert.equal(a.score,mode==='cricket'?36:5);event('e');assert.equal(t.inside(),null)}
 t.recreation('cricket');frame();const lost=t.inside();for(let i=0;i<3;i++)t.matchStep(lost,4);assert.equal(lost.wickets,3);assert.ok(lost.ended);event('x');
 const balance=window.GKGame.balance();t.recreation('zoo');assert.equal(window.GKGame.balance(),balance-30);for(const z of [-6,0,6]){t.inside().z=z;frame();event('e')}assert.equal(t.inside().seen,7);event('x');assert.equal(t.inside(),null);

 for(const stop of ['station','airport']){
  t.place(stop);const before=window.GKGame.balance(),fare=stop==='station'?25:180;
  event('j');let a=t.inside();assert.equal(a.stage,'hall');frame();
  a.z=-2;event('e');assert.equal(window.GKGame.balance(),before-fare);event('x');assert.equal(window.GKGame.balance(),before);
  event('e');a.z=2;event('e');assert.equal(a.stage,'checked');
  for(let leg=0;leg<(stop==='airport'?2:1);leg++){
   a.z=6;event('e');assert.equal(a.stage,'cabin');frame();
   a.z=0;event('e');assert.equal(a.stage,'moving');frame();
   const saved=window.GKPWorldScale.readSave(memory.get('gu_save_v2'));assert.equal(saved.pass.stage,'moving');assert.equal(saved.jeeva.ledger.balance,before-fare);
   event('e');assert.equal(a.stage,'moving');a.time=stop==='station'?11.999:19.999;frame();assert.equal(a.stage,'arrived');
   a.z=4.5;event('e');assert.equal(a.stage,'exit');a.z=5;event('e');
  }
  assert.equal(t.inside(),null);assert.equal(window.GKGame.balance(),before-fare);assert.ok(window.GKGame.graphicsStats().zone)
 }
 t.place('station');event('b');assert.equal(t.inside().type,'train');frame();let indoorCapture=false;window.GKGame.capture(b=>indoorCapture=!!b);frame();assert.ok(indoorCapture);
 event('e');assert.equal(t.inside(),null);event('b');t.inside().z=4.7;event('e');assert.equal(t.inside().trip,12);t.inside().trip=0;event('e');assert.equal(t.inside(),null);
 t.place('airport');event('b');assert.equal(t.inside().type,'flight');t.inside().speed=32;event('q');frame();assert.ok(t.inside().y>0);up('q');event('e');assert.equal(t.inside().type,'flight');event('z');for(let i=0;i<10&&t.inside().y>0;i++)frame();up('z');assert.equal(t.inside().y,0);event('e');assert.equal(t.inside(),null);
});
