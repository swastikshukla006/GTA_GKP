import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const window={};vm.runInNewContext(await readFile(new URL('../dist/models.js',import.meta.url),'utf8'),{window,DataView,Uint8Array,Uint16Array,Uint32Array,Float32Array,TextDecoder,Blob,Math,Error,JSON,Map,Set});
for(const [name,info] of Object.entries(window.GKPModels.manifest))test('Optimized textured GLB: '+name,async()=>{
 const raw=await readFile(new URL('../dist/assets/models/'+info.file,import.meta.url)),bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
 const parsed=window.GKPModels.parse(bytes);
 assert.ok(parsed.primitives.length>0);
 assert.ok(parsed.json.images.length>=1);
 const triangles=parsed.primitives.reduce((a,p)=>a+p.indices.length/3,0);
 assert.ok(triangles<=12000,'triangle budget');
 for(const p of parsed.primitives){assert.ok(p.verts.every(Number.isFinite));assert.ok(p.indices.length%3===0);assert.ok(p.material.pbrMetallicRoughness.baseColorTexture||name==='street_lamp_01');}
 if(name==='sedan')assert.equal(parsed.primitives.filter(p=>p.wheel).length,3);
 if(['utility_box_01','rollershutter_door'].includes(name))assert.ok(parsed.primitives.some(p=>p.material.normalTexture&&p.material.pbrMetallicRoughness.metallicRoughnessTexture));
});
test('reject malformed GLB',()=>assert.throws(()=>window.GKPModels.parse(new ArrayBuffer(20))));
