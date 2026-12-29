// Offline compatibility conversion only. Usage: node scripts/convert_library.mjs EXTRACTED_PACK THREE_PACKAGE
// Three.js's MIT Meshopt decoder and Basis Universal transcoder are build tools only.
// Expected package: three@0.188.0. Requires Python 3 + Pillow. No downloaded model is executed.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const [root,pkg]=process.argv.slice(2);
if(!root||!pkg)throw Error('Provide extracted asset library and Three.js package path');
const lib=path.resolve(pkg,'examples/jsm/libs');
const {MeshoptDecoder}=await import(pathToFileURL(path.join(lib,'meshopt_decoder.module.js')));
await MeshoptDecoder.ready;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gkp-basis-'));
const basisPath=path.join(tmp,'basis.cjs');
fs.copyFileSync(path.join(lib,'basis/basis_transcoder.js'),basisPath);
const basis=await createRequire(import.meta.url)(basisPath)({wasmBinary:fs.readFileSync(path.join(lib,'basis/basis_transcoder.wasm'))});
basis.initializeBasis();
const records=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
const selection={
 'indian-apartment-building':[1,2],'indian-house':[1,2],'indian-village-house':[1,2],'indian-market-shop-row':[1,2],
 'banyan-tree':[1,2],'neem-tree':[1,2],'bus-stop-shelter':[1],'electrical-transformer-model':[1],'cast-iron-hand-pump':[1],
 'street-vendor-with-fruit-cart':[1],'street-food-kiosk':[1],'domestic-water-buffalo':[1],'farm-goat':[1]
};
const outdir=path.resolve('dist/assets/models'), sha=b=>createHash('sha256').update(b).digest('hex');
const models=[];
const component={5120:[1,'getInt8',127],5121:[1,'getUint8',255],5122:[2,'getInt16',32767],5123:[2,'getUint16',65535],5125:[4,'getUint32',4294967295],5126:[4,'getFloat32',1]};
const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function align(b,pad=0){return b.length%4?Buffer.concat([b,Buffer.alloc(4-b.length%4,pad)]):b}
function convert(m,l){
 const src=fs.readFileSync(path.join(root,l.path));if(sha(src)!==l.sha256||src.length!==l.bytes)throw Error('Hash mismatch '+l.path);
 const n=src.readUInt32LE(12),j=JSON.parse(src.subarray(20,20+n)),bin=src.subarray(28+n);
 if(j.nodes.length!==1||j.meshes.length!==1||j.meshes[0].primitives.length!==1||j.materials.length!==1||j.nodes[0].rotation||j.nodes[0].matrix||j.nodes[0].children)throw Error('Unexpected topology '+m.id);
 const node=j.nodes[0],p=j.meshes[0].primitives[0],mat=j.materials[0];
 const data=j.bufferViews.map(v=>{const e=v.extensions?.EXT_meshopt_compression;if(!e){if(v.buffer!==0)throw Error('Missing buffer');return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)}if(e.buffer!==0)throw Error('Unsupported encoded buffer');const dst=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(dst,e.count,e.byteStride,bin.subarray(e.byteOffset||0,(e.byteOffset||0)+e.byteLength),e.mode,e.filter||'NONE');return dst;});
 function read(id){const a=j.accessors[id],v=j.bufferViews[a.bufferView],b=data[a.bufferView],d=new DataView(b.buffer,b.byteOffset,b.byteLength),[size,method,max]=component[a.componentType],dim=dims[a.type],out=new Float32Array(a.count*dim),stride=v.byteStride||size*dim;for(let i=0;i<a.count;i++)for(let k=0;k<dim;k++){let x=d[method]((a.byteOffset||0)+i*stride+k*size,true);if(a.normalized)x=Math.max(-1,x/max);out[i*dim+k]=x}return out}
 const pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),inds=read(p.indices),indices=Uint16Array.from(inds);
 if(inds.some((x,i)=>!Number.isInteger(x)||x<0||x>=pos.length/3||x!==indices[i]))throw Error('Invalid indices');
 const scale=node.scale||[1,1,1],trans=node.translation||[0,0,0],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<pos.length;i++){const k=i%3;pos[i]=pos[i]*scale[k]+trans[k];lo[k]=Math.min(lo[k],pos[i]);hi[k]=Math.max(hi[k],pos[i]);}
 for(let i=0;i<pos.length;i++){const k=i%3;pos[i]-=k===1?lo[k]:(lo[k]+hi[k])/2;norm[i]/=scale[k]}
 for(let i=0;i<norm.length;i+=3){const len=Math.hypot(norm[i],norm[i+1],norm[i+2])||1;for(let k=0;k<3;k++)norm[i+k]/=len}
 const tf=mat.pbrMetallicRoughness.baseColorTexture.extensions?.KHR_texture_transform||{};
 const ts=tf.scale||[1,1],to=tf.offset||[0,0],rot=tf.rotation||0;
 for(const ref of [mat.pbrMetallicRoughness.baseColorTexture,mat.pbrMetallicRoughness.metallicRoughnessTexture,mat.normalTexture]){
  const x=ref.extensions?.KHR_texture_transform||{};if(JSON.stringify(x)!==JSON.stringify(tf))throw Error('Different per-map UV transforms');
  delete ref.extensions;
 }
 for(let i=0;i<uv.length;i+=2){const u=uv[i]*ts[0],v=uv[i+1]*ts[1];uv[i]=u*Math.cos(rot)-v*Math.sin(rot)+to[0];uv[i+1]=u*Math.sin(rot)+v*Math.cos(rot)+to[1]}
 let parts=[],offset=0,views=[],accessors=[];
 function bv(buf,target){const id=views.length;views.push({buffer:0,byteOffset:offset,byteLength:buf.length,...(target?{target}:{})});const pad=align(buf);parts.push(pad);offset+=pad.length;return id}
 function ac(a,type,target){const count=a.length/dims[type],id=accessors.length;const acc={bufferView:bv(Buffer.from(a.buffer,a.byteOffset,a.byteLength),target),componentType:a instanceof Uint16Array?5123:5126,count,type};if(target===34962&&type==='VEC3'&&id===0){acc.min=[-(hi[0]-lo[0])/2,0,-(hi[2]-lo[2])/2];acc.max=[(hi[0]-lo[0])/2,hi[1]-lo[1],(hi[2]-lo[2])/2]}accessors.push(acc);return id}
 const attrs={POSITION:ac(pos,'VEC3',34962),NORMAL:ac(norm,'VEC3',34962),TEXCOORD_0:ac(uv,'VEC2',34962)},ix=ac(indices,'SCALAR',34963);
 const images=j.images.map((im,i)=>{
  const file=new basis.KTX2File(data[im.bufferView]);
  try{if(!file.isValid()||!file.startTranscoding())throw Error('KTX2 decode failed');const w=file.getWidth(),h=file.getHeight(),bytes=file.getImageTranscodedSizeInBytes(0,0,0,13),rgba=new Uint8Array(bytes);if(w*h*4!==bytes||!file.transcodeImage(rgba,0,0,0,13,0,-1,-1))throw Error('KTX2 RGBA transcode failed');
  const result=spawnSync('python',['-c',`from PIL import Image
import sys,io
w,h,cap=map(int,sys.argv[1:])
im=Image.frombytes("RGBA",(w,h),sys.stdin.buffer.read())
im.thumbnail((cap,cap),Image.Resampling.LANCZOS)
# WebGL 1 mipmaps require power-of-two textures.
im=im.resize(tuple(2**round(__import__("math").log2(n)) for n in im.size),Image.Resampling.LANCZOS)
alpha=im.getchannel("A").getextrema()[0]<250
out=io.BytesIO()
if alpha: im.save(out,format="PNG",optimize=True)
else: im.convert("RGB").save(out,format="JPEG",quality=84,subsampling=0,optimize=True)
sys.stdout.buffer.write(out.getvalue())`,String(w),String(h),String(l.lod===2?128:256)],{input:rgba,maxBuffer:4*1024*1024});
  if(result.status!==0)throw Error(String(result.stderr));const b=result.stdout;
  return{name:im.name,bufferView:bv(b),mimeType:b[0]===137?'image/png':'image/jpeg'};
  }finally{file.close();file.delete()}
 });
 const textures=j.textures.map(t=>({source:t.extensions.KHR_texture_basisu.source}));
 const output={asset:{version:'2.0',generator:'GKP offline compatibility conversion'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:m.id}],meshes:[{primitives:[{attributes:attrs,indices:ix,material:0}]}],materials:[mat],textures,images,accessors,bufferViews:views,buffers:[{byteLength:offset}]};
 const json=align(Buffer.from(JSON.stringify(output)),32),body=Buffer.concat(parts),head=Buffer.alloc(20),bh=Buffer.alloc(8);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+body.length,8);head.writeUInt32LE(json.length,12);head.write('JSON',16);bh.writeUInt32LE(body.length);bh.writeUInt32LE(0x004e4942,4);
 const bytes=Buffer.concat([head,json,bh,body]),name='library_'+m.id.replaceAll('-','_')+'_l'+l.lod,file=name+'.glb';
 fs.writeFileSync(path.join(outdir,file),bytes);
 return{name,file,id:m.id,creator:'Mint',category:m.category,source:m.source_url,license:m.license,sourceLicense:m.source_license_url,sourceHash:l.sha256,sourceLOD:l.lod,size:hi.map((x,i)=>x-lo[i]),triangles:indices.length/3,bytes:bytes.length,sha256:sha(bytes),textures:images.length};
}
try{
 for(const m of records){if(!selection[m.id])continue;for(const lod of selection[m.id]){const r=convert(m,m.lods.find(l=>l.lod===lod));models.push(r);console.log(r.name,r.bytes,r.triangles)}}
 fs.writeFileSync(path.join(outdir,'library-models.json'),JSON.stringify({version:1,models},null,2)+'\n');
 fs.writeFileSync(path.join(outdir,'library-catalog.json'),JSON.stringify({version:1,catalog:records.map(m=>({id:m.id,name:m.name,category:m.category,source:m.source_url,license:m.license,lods:m.lods.map(l=>({lod:l.lod,bytes:l.bytes,triangles:l.triangles,sha256:l.sha256})),imported:models.filter(x=>x.id===m.id).map(x=>x.file)}))},null,2)+'\n');
 console.log('Converted',models.length,'GLB variants',models.reduce((a,m)=>a+m.bytes,0),'bytes');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
