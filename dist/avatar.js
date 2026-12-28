// GKA1: indexed, quantized position frames baked from the player's supplied rig.
window.GKAvatar = (async()=>{
 const r=await fetch('assets/avatar.anim');if(!r.ok)throw Error('Avatar failed to load');
 const b=await r.arrayBuffer(),v=new DataView(b);
 if(v.getUint32(0,false)!==0x474b4131)throw Error('Invalid avatar');
 const n=v.getUint32(4,true),t=v.getUint32(8,true),f=v.getUint32(12,true);
 if(n>10000||t>20000||f!==32||b.byteLength!==16+9*t+6*n*f)throw Error('Invalid avatar dimensions');
 const faces=[];for(let i=0;i<t;i++){const p=16+i*9;faces.push({idx:[v.getUint16(p,true),v.getUint16(p+2,true),v.getUint16(p+4,true)],color:[v.getUint8(p+6)/255,v.getUint8(p+7)/255,v.getUint8(p+8)/255]})}
 const frames=[];for(let j=0;j<f;j++){const out=[];for(let i=0;i<n;i++){const p=16+t*9+(j*n+i)*6;out.push([v.getInt16(p,true)/10000,v.getInt16(p+2,true)/10000,v.getInt16(p+4,true)/10000])}frames.push(out)}
 return {faces,frames};
})().catch(e=>{console.warn(e.message);return null});
