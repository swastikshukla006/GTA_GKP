import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
test('asset inventory covers all bundled GLBs and matches actual checksums and triangle counts',async()=>{
 const dir=new URL('../dist/assets/models/',import.meta.url);
 const manifest=JSON.parse(await readFile(new URL('asset-manifest.json',dir),'utf8'));
 const actual=(await readdir(dir)).filter(x=>x.endsWith('.glb')).sort();
 assert.deepEqual(manifest.assets.map(x=>x.file).sort(),actual);
 for(const x of manifest.assets){
  const b=await readFile(new URL(x.file,dir));
  assert.equal(x.bytes,b.length);assert.equal(x.sha256,createHash('sha256').update(b).digest('hex'));
  const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
  const triangles=j.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices??p.attributes.POSITION].count/3,0);
  assert.equal(x.triangles,triangles);assert.equal(x.textures,j.textures?.length??0);
  assert.ok(x.creator && x.license && x.licenseUrl.startsWith('https://') && x.source.startsWith('https://'));
 }
});
