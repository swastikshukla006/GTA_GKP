// GKA1: indexed, quantized position frames baked from the player's supplied rig.
(()=>{
function decode(b){
 const v=new DataView(b);
 if(v.getUint32(0,false)!==0x474b4131)throw Error('Invalid avatar');
 const n=v.getUint32(4,true),t=v.getUint32(8,true),f=v.getUint32(12,true);
 if(n>10000||t>20000||f!==32||b.byteLength!==16+9*t+6*n*f)throw Error('Invalid avatar dimensions');
 const faces=[];for(let i=0;i<t;i++){const p=16+i*9;faces.push({idx:[v.getUint16(p,true),v.getUint16(p+2,true),v.getUint16(p+4,true)],color:[v.getUint8(p+6)/255,v.getUint8(p+7)/255,v.getUint8(p+8)/255]})}
 const frames=[];for(let j=0;j<f;j++){const out=[];for(let i=0;i<n;i++){const p=16+t*9+(j*n+i)*6;out.push([v.getInt16(p,true)/10000,v.getInt16(p+2,true)/10000,v.getInt16(p+4,true)/10000])}frames.push(out)}
 if(!n||!t||faces.some(face=>face.idx.some(i=>i>=n)))throw Error('Invalid face index');
 return {faces,frames};

}
function storage(mode,bytes){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('gkp-local-character',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('models');
 req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{const db=req.result,tx=db.transaction('models',mode),store=tx.objectStore('models');
 const q=mode==='readonly'?store.get('avatar'):bytes?store.put(bytes,'avatar'):store.delete('avatar');
 tx.oncomplete=()=>{db.close();resolve(q.result)};tx.onabort=()=>{db.close();reject(tx.error)};
 };
 });
}
window.GKAvatarDecode=decode;
const label=document.getElementById('avatarState'),file=document.getElementById('avatarFile');
window.GKAvatar=storage('readonly').then(b=>{if(!b)return null;const data=decode(b);label.textContent='Custom character ready on this device';return data}).catch(()=>null);
file.onchange=async()=>{const f=file.files[0];if(!f)return;try{
 if(f.size>2200000)throw Error();const b=await f.arrayBuffer();decode(b);
 await storage('readwrite',b);location.reload()
 }catch{label.textContent='Choose a valid GKA1 .anim file and enable site storage.'}};
document.getElementById('avatarReset').onclick=async()=>{try{await storage('readwrite',null);location.reload()}catch{label.textContent='Device storage unavailable'}};
})();
