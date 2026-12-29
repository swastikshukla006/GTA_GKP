import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const window={};vm.runInNewContext(await readFile(new URL('../dist/models.js',import.meta.url),'utf8'),{window,DataView,Uint8Array,Uint16Array,Uint32Array,Float32Array,TextDecoder,Blob,Math,Error,JSON,Map,Set});
for(const [name,info] of Object.entries(window.GKPModels.manifest))test('Optimized textured GLB: '+name,async()=>{
 const raw=await readFile(new URL('../dist/assets/models/'+info.file,import.meta.url)),bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
 const parsed=window.GKPModels.parse(bytes);
 assert.ok(parsed.primitives.length>0);
 const animal=['street_cow','street_dog','street_pig'].includes(name);if(!animal)assert.ok(parsed.json.images?.length>=1);if(info.poses){for(const pose of ['walk0','walk1','walk2','walk3','eat0','eat1','idle0','idle1'])assert.ok(parsed.primitives.some(p=>p.pose===pose));const a=parsed.primitives.find(p=>p.pose==='walk0'),b=parsed.primitives.find(p=>p.pose==='walk1');assert.notDeepEqual([...a.verts],[...b.verts],'source animation frames differ');}
 const triangles=parsed.primitives.reduce((a,p)=>a+p.indices.length/3,0);
 assert.ok(triangles<=12000,'triangle budget');
 for(const p of parsed.primitives){assert.ok(p.verts.every(Number.isFinite));assert.ok(p.indices.length%3===0);assert.ok(p.material.pbrMetallicRoughness?.baseColorTexture||name==='street_lamp_01'||animal||name==='street_diya'||name==='street_tea_set'||name==='street_pot');}
 if(name==='sedan')assert.equal(parsed.primitives.filter(p=>p.wheel).length,3);
 if(['utility_box_01','rollershutter_door'].includes(name))assert.ok(parsed.primitives.some(p=>p.material.normalTexture&&p.material.pbrMetallicRoughness.metallicRoughnessTexture));
});
test('reject malformed GLB',()=>assert.throws(()=>window.GKPModels.parse(new ArrayBuffer(20))));
