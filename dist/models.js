/* Licensed, self-contained GLB assets; loaded only when the 3D engine requests them.
   Supports the deliberately constrained, uncompressed glTF 2.0 export from convert_assets.py. */
(() => {
'use strict';
const manifest={
 sedan:{file:'sedan.glb',size:[1.99,1.67,4.13]},auto:{file:'auto.glb',size:[1.3,1.91,2.2]},
 bus:{file:'bus.glb',size:[2.7,3.4,9.73]},van:{file:'van.glb',size:[2.42,2.5,5.13]},
 motorbike:{file:'motorbike.glb',size:[.97,1.5,1.68]},building:{file:'building.glb',size:[4.455,7.386,4.011]},
 utility_box_01:{file:'utility_box_01.glb',size:[.52,1.12,.43]},
 street_lamp_01:{file:'street_lamp_01.glb',size:[.704,3.871,.386]},
 rollershutter_door:{file:'rollershutter_door.glb',size:[1.08,2.4,.3]},
 ...{"street_chai":{"file":"street_chai.glb","size":[1.7949,1.9006,1.3829],"poses":false},"street_cart":{"file":"street_cart.glb","size":[0.9757,1.9062,1.2941],"poses":false},"street_market":{"file":"street_market.glb","size":[1.6487,1.8927,1.6373],"poses":false},"street_erickshaw":{"file":"street_erickshaw.glb","size":[0.8606,1.4438,1.8934],"poses":false},"street_kirana":{"file":"street_kirana.glb","size":[1.8959,1.8478,1.7234],"poses":false},"street_manhole":{"file":"street_manhole.glb","size":[0.6908,0.0676,0.6908],"poses":false},"street_trashbin":{"file":"street_trashbin.glb","size":[1.1465,1.9047,1.3091],"poses":false},"street_pot":{"file":"street_pot.glb","size":[0.2629,0.1783,0.1805],"poses":false},"street_tea_set":{"file":"street_tea_set.glb","size":[0.9185,0.165,0.4839],"poses":false},"street_diya":{"file":"street_diya.glb","size":[0.123,0.3808,0.123],"poses":false},"street_barrier":{"file":"street_barrier.glb","size":[0.105,0.1187,0.225],"poses":false},"street_cone":{"file":"street_cone.glb","size":[0.075,0.0938,0.075],"poses":false},"street_pig":{"file":"street_pig.glb","size":[3.3036,4.575,9.7705],"poses":false},"street_cow":{"file":"street_cow.glb","size":[2.3122,5.5312,8.067],"poses":true},"street_dog":{"file":"street_dog.glb","size":[1.9021,4.0909,4.1619],"poses":true}},
 ...{"library_indian_apartment_building_l1":{"file":"library_indian_apartment_building_l1.glb","size":[1.2910828590393066,1.9114233255386353,1.2621484398841858]},"library_indian_apartment_building_l2":{"file":"library_indian_apartment_building_l2.glb","size":[1.28548264503479,1.9114233255386353,1.2558481693267822]},"library_indian_house_l1":{"file":"library_indian_house_l1.glb","size":[1.7709055542945862,1.8993614315986633,1.7695143222808838]},"library_indian_house_l2":{"file":"library_indian_house_l2.glb","size":[1.7702087759971619,1.859774887561798,1.7689600586891174]},"library_indian_village_house_l1":{"file":"library_indian_village_house_l1.glb","size":[1.7817549109458923,1.3070507645606995,1.9235907793045044]},"library_indian_village_house_l2":{"file":"library_indian_village_house_l2.glb","size":[1.776982605457306,1.3096214532852173,1.924780547618866]},"library_indian_market_shop_row_l1":{"file":"library_indian_market_shop_row_l1.glb","size":[1.6984853148460388,1.3238513469696045,1.872941017150879]},"library_indian_market_shop_row_l2":{"file":"library_indian_market_shop_row_l2.glb","size":[1.6804492473602295,1.313985824584961,1.8651039600372314]},"library_street_vendor_with_fruit_cart_l1":{"file":"library_street_vendor_with_fruit_cart_l1.glb","size":[1.17372065782547,1.8479265570640564,1.8978548645973206]},"library_street_food_kiosk_l1":{"file":"library_street_food_kiosk_l1.glb","size":[1.7791053652763367,1.752471387386322,1.9137940406799316]},"library_cast_iron_hand_pump_l1":{"file":"library_cast_iron_hand_pump_l1.glb","size":[1.1427198648452759,1.8933231234550476,1.5013221502304077]},"library_domestic_water_buffalo_l1":{"file":"library_domestic_water_buffalo_l1.glb","size":[1.0710399746894836,1.6297473907470703,1.9041614532470703]},"library_banyan_tree_l1":{"file":"library_banyan_tree_l1.glb","size":[1.8645166158676147,1.3600841164588928,1.8816296458244324]},"library_banyan_tree_l2":{"file":"library_banyan_tree_l2.glb","size":[1.8629555702209473,1.3603870868682861,1.8666014671325684]},"library_neem_tree_l1":{"file":"library_neem_tree_l1.glb","size":[1.8607829213142395,1.8134199976921082,1.8498792052268982]},"library_neem_tree_l2":{"file":"library_neem_tree_l2.glb","size":[1.840797483921051,1.8168647289276123,1.828999638557434]},"library_farm_goat_l1":{"file":"library_farm_goat_l1.glb","size":[0.5597399473190308,1.7384030222892761,1.904906451702118]},"library_electrical_transformer_model_l1":{"file":"library_electrical_transformer_model_l1.glb","size":[1.7754164934158325,1.299445390701294,1.904698371887207]},"library_bus_stop_shelter_l1":{"file":"library_bus_stop_shelter_l1.glb","size":[1.9207326769828796,1.7703145742416382,1.1634835600852966]}}
};
function parse(bytes) {
 const d=new DataView(bytes);
 if(d.byteLength<28||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==d.byteLength)throw Error('Invalid GLB');
 const n=d.getUint32(12,true);
 if(d.getUint32(16,true)!==0x4e4f534a||20+n+8>d.byteLength||d.getUint32(24+n,true)!==0x004e4942)throw Error('Missing GLB chunks');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n))),bin=28+n;
 if(json.extensionsRequired?.length)throw Error('Unsupported required GLB extension');
 const kinds={5121:[1,'getUint8'],5123:[2,'getUint16'],5125:[4,'getUint32'],5126:[4,'getFloat32']};
 function accessor(id){const a=json.accessors[id],v=json.bufferViews[a.bufferView],kind=kinds[a.componentType],count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];if(!kind||!count||a.sparse||v.buffer!==0)throw Error('Unsupported accessor');const stride=v.byteStride||kind[0]*count,start=bin+(v.byteOffset||0)+(a.byteOffset||0);if(start+(a.count-1)*stride+kind[0]*count>d.byteLength)throw Error('Invalid accessor bounds');const out=new (a.type==='SCALAR'&&a.componentType!==5126?Uint32Array:Float32Array)(a.count*count);for(let i=0;i<a.count;i++)for(let k=0;k<count;k++)out[i*count+k]=d[kind[1]](start+i*stride+k*kind[0],true);return out}
 function image(id){let v=json.bufferViews[json.images[id].bufferView];return new Blob([new Uint8Array(bytes,bin+(v.byteOffset||0),v.byteLength)],{type:json.images[id].mimeType})}
 const primitives=[];
 for(const node of json.nodes||[]){if(node.mesh===undefined)continue;if(node.rotation||node.scale||node.matrix||node.children)throw Error('Unexpected non-baked transform');const pivot=node.translation||[0,0,0];for(const p of json.meshes[node.mesh].primitives){if((p.mode??4)!==4)throw Error('Only triangles supported');const pos=accessor(p.attributes.POSITION),nor=accessor(p.attributes.NORMAL),uv=p.attributes.TEXCOORD_0===undefined?new Float32Array(pos.length/3*2):accessor(p.attributes.TEXCOORD_0),ind=accessor(p.indices);const verts=new Float32Array(pos.length/3*11);for(let i=0;i<pos.length/3;i++){verts.set([pos[i*3]+pivot[0],pos[i*3+1]+pivot[1],pos[i*3+2]+pivot[2],nor[i*3],nor[i*3+1],nor[i*3+2],1,1,1,uv[i*2],uv[i*2+1]],11*i)}let max=0;for(const i of ind){if(i>=pos.length/3)throw Error('Index outside primitive');max=Math.max(max,i)}if(max>65535)throw Error('Asset exceeds 16-bit index budget');primitives.push({verts,indices:new Uint16Array(ind),material:json.materials[p.material]||{},pivot,wheel:node.name?.startsWith('wheel_'),pose:node.name?.match(/^pose_(walk[0-3]|eat[0-1]|idle[0-1])_/i)?.[1]||null})}}
 return{json,primitives,image};
}
function create(gl,onReady=()=>{}) {
 const cache=new Map(),pending=new Set(),failed=new Set(),retries=new Map(),todo=[];let loading=0;
 function texture(){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));return tex}
 const white=texture(),flat=texture();gl.bindTexture(gl.TEXTURE_2D,flat);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,255,255]));
 async function upload(blob){const tex=texture(),u=URL.createObjectURL(blob);try{const img=new Image();img.src=u;await img.decode();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);const ext=gl.getExtension('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));return tex}catch(error){gl.deleteTexture(tex);throw error}finally{URL.revokeObjectURL(u)}}
 async function load(name){const r=await fetch('assets/models/'+manifest[name].file);if(!r.ok||r.redirected)throw Error('Model not available');const data=parse(await r.arrayBuffer());
 const uploaded=await Promise.allSettled((data.json.images||[]).map((_,i)=>upload(data.image(i))));
 const failure=uploaded.find(x=>x.status==='rejected');
 if(failure){
  for(const x of uploaded)if(x.status==='fulfilled')gl.deleteTexture(x.value);
  throw failure.reason
 }
 const textures=uploaded.map(x=>x.value);
 const tex=(ref,fallback)=>ref?textures[data.json.textures[ref.index].source]||fallback:fallback;
 const result=data.primitives.map(p=>{const b=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,p.verts,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.indices,gl.STATIC_DRAW);const m=p.material,pbr=m.pbrMetallicRoughness||{};return{b,ib,n:p.indices.length,stride:44,uv:true,pivot:p.pivot,wheel:p.wheel,pose:p.pose,material:{base:tex(pbr.baseColorTexture,white),normal:tex(m.normalTexture,flat),mr:tex(pbr.metallicRoughnessTexture,white),rough:pbr.roughnessFactor??1,metal:pbr.metallicFactor??1,normalStrength:m.normalTexture?(m.normalTexture.scale??1):0,baseFactor:pbr.baseColorFactor||[1,1,1,1],alpha:m.alphaMode==='MASK'?(m.alphaCutoff??.5):0}}});cache.set(name,result);onReady(name);
 }
 // Retry transient failures only when the asset is needed again. Never queue
 // duplicate loads or retry corrupt assets on every animation frame.
 function pump(){
  while(loading<2&&todo.length){
   const name=todo.shift();loading++;
   load(name).then(()=>{failed.delete(name);retries.delete(name)}).catch(e=>{
    failed.add(name);
    const attempts=(retries.get(name)?.attempts||0)+1;
    retries.set(name,{attempts,at:performance.now()+(attempts===1?2500:15000)});
    console.warn('Model fallback:',name,e.message)
   }).finally(()=>{pending.delete(name);loading--;pump()})
  }
 }
 function get(name){
  if(!Object.hasOwn(manifest,name))return null;
  const retry=retries.get(name);
  if(!cache.has(name)&&!pending.has(name)&&(!retry||retry.attempts<3&&performance.now()>=retry.at)){
   pending.add(name);todo.push(name);pump()
  }
  return cache.get(name)||null
 }
 return{get,white,flat,manifest,stats:()=>({loaded:[...cache.keys()],failed:[...failed],pending:[...pending]})};
}
window.GKPModels={parse,create,manifest};
})();
