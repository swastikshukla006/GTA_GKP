import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
for(const mapped of [false,true])test(mapped?'dense mapped city boots, renders and navigates using mocked WebGL':'render loop boot, gameplay input, mission interaction and GLB loading with mocked browser/GPU',async()=>{
 let callbacks=[],draws=0,id=0,frameTime=0;const handlers=new Map(),els=new Map();
 const gl=new Proxy({}, {get(t,k){if(k in t)return t[k];if(typeof k==='string'&&k===k.toUpperCase())return t[k]=++id;if(k==='getAttribLocation')return (_,n)=>({aPosition:0,aNormal:1,aColor:2,aUV:3}[n]??-1);if(k==='getUniformLocation')return (_,n)=>n;if(k==='getShaderParameter'||k==='getProgramParameter')return()=>true;if(k==='checkFramebufferStatus')return()=>gl.FRAMEBUFFER_COMPLETE;if(k==='getExtension')return()=>null;if(k.startsWith('create'))return()=>({id:++id});if(k==='drawArrays'||k==='drawElements')return()=>draws++;return()=>{}}});
 const ctx2=new Proxy({}, {get(t,k){if(k==='measureText')return s=>({width:s.length*7});if(k==='createLinearGradient')return()=>({addColorStop(){}});return t[k]||(()=>{})}});
 function el(name){return {id:name,width:220,height:220,clientWidth:800,clientHeight:450,style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},appendChild(){},append(){},getContext:(kind)=>kind==='webgl'?gl:ctx2,getBoundingClientRect:()=>({width:220,height:220,left:0,top:0}),toBlob:cb=>cb(new Blob([]))}}
 const get=n=>{if(!els.has(n))els.set(n,el(n));return els.get(n)};
 const document={getElementById:get,createElement:el,body:el('body'),addEventListener:(n,f)=>handlers.set(n,f),querySelectorAll:()=>[]};
 const window={addEventListener(){},GKPSettings:{get:()=>({quality:'medium',fps:true,weather:'rain',clock:'cycle',adaptive:true}),preset:()=>({label:'Medium',scale:.8,view:245,detail:1,cars:20,people:20,effects:true}),isOpen:()=>false},GKPhone:{isOpen:()=>false,isOnline:()=>false}};
 const context=vm.createContext({document,window,console,performance:{now:()=>frameTime},requestAnimationFrame:f=>callbacks.push(f),innerWidth:800,innerHeight:450,devicePixelRatio:1,setTimeout:()=>1,clearTimeout(){},localStorage:{getItem:()=>null,setItem(){}},TextDecoder,DataView,Uint8Array,Uint16Array,Uint32Array,Float32Array,Blob,URL,Image:class {async decode(){}},fetch:async path=>{let a=await readFile(new URL('../dist/'+path,import.meta.url));return{ok:true,redirected:false,arrayBuffer:async()=>a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)}}});
 for(const file of ['city.js','geo-data.js','routing.js','models.js','lighting.js'])vm.runInContext(await readFile(new URL('../dist/'+file,import.meta.url),'utf8'),context,{filename:file});
 if(mapped){const root=new URL('../dist/assets/world/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8')),read=async n=>JSON.parse(gunzipSync(await readFile(new URL(n,root))).toString());window.GU_GEO=await read(manifest.network);window.GU_GEO.roads=(await Promise.all(manifest.roads.map(read))).flat();window.GU_GEO.buildings=(await Promise.all(manifest.buildings.map(read))).flat();}
 vm.runInContext(await readFile(new URL('../dist/game.js',import.meta.url),'utf8'),context,{filename:'game.js'});
 assert.ok(window.GKGame);
 function frame(){const cb=callbacks.shift();assert.ok(cb);frameTime+=16.7;cb(frameTime)}
 frame();get('playBtn').onclick();assert.equal(window.GKGame.started(),true);if(mapped){window.GKGame.setWaypoint('station');for(let i=0;i<4;i++)frame();assert.ok(window.GKGame.graphicsStats().roads>20000);assert.ok(window.GKGame.graphicsStats().chunks>0);assert.ok(!get('bearing').textContent.includes('No mapped route'));assert.ok(draws>0);return;}const key=(k)=>handlers.get('keydown')({key:k,target:{tagName:'BODY'},preventDefault(){},repeat:false});
 key('e');assert.equal(window.GKGame.saveState().phase,1);handlers.get('keyup')({key:'e'});key('f');key('w');for(let i=0;i<7;i++){frame();await new Promise(r=>setTimeout(r,30));}
 assert.ok(window.GKGame.graphicsStats().roads>100);assert.ok(draws>0);assert.ok(window.GKGame.graphicsStats().models.loaded.length>=1);assert.equal(window.GKGame.graphicsStats().models.failed.length,0);assert.equal(get('drivingLabel').textContent,'SEDAN');
 let captured=false;window.GKGame.capture(()=>{captured=true});frame();assert.equal(captured,true);
});
