/* Source map stored at 1:5. Runtime coordinates are metres; height tags are already metres. */
(() => {
'use strict';
function normalize(g){if(!g||g.meta?.runtimeScale===1)return g;
 const s=Number(g.meta?.scale)||5;const pt=p=>{p[0]*=s;p[1]*=s;return p},line=p=>p.forEach(pt);
 for(const r of g.roads||[]){r[1]*=s;line(r[3])}
 for(const b of g.buildings||[])line(b[1]);
 for(const r of g.rails||[])line(r);
 for(const p of g.crossings||[])pt(p);
 for(const l of g.landcover||[])line(l[1]);
 for(const p of g.pois||[])pt(p[1]);
 if(g.dem){g.dem.start*=s;g.dem.step*=s}
 g.meta={...g.meta,sourceScale:s,runtimeScale:1};return g;
}
function migratePosition(save,bounds){const p=save?.position;if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return null;const s=save.worldScale===1?1:5,x=p.x*s,z=p.z*s;return Math.hypot(x,z)<bounds?{x,z,yaw:Number.isFinite(p.yaw)?p.yaw:0}:null}
function angle(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t}
function direction(yaw,forward,left){const len=Math.max(1,Math.hypot(forward,left));return {x:(Math.sin(yaw)*forward+Math.cos(yaw)*left)/len,z:(Math.cos(yaw)*forward-Math.sin(yaw)*left)/len}}
function consist(length,time,spacing=13,max=5){if(length<2)return[];const count=Math.min(max,Math.floor((length-1)/spacing)+1),tail=(count-1)*spacing,span=length-tail,cycle=((time%(span*2))+span*2)%(span*2),reverse=cycle>span,head=reverse?span*2-cycle:tail+cycle;return Array.from({length:count},(_,k)=>({distance:head+(reverse?1:-1)*k*spacing,reverse}))}
// Estimated vertical profiles from OSM road tags; not surveyed elevations.
function gradeRoads(roads){const levels=new Map(),queue=[];function seed(n,h){if(!levels.has(n)||Math.abs(h)>Math.abs(levels.get(n))){levels.set(n,h);queue.push(n)}}
 for(const r of roads){const h=r.bridge?(r.name==='Mohaddipur Flyover'?6:r.major?3:1.15):r.tunnel&&Math.hypot((r.a.x+r.b.x)/2+390,(r.a.z+r.b.z)/2+810)<160?-3.4:0;if(h){seed(r.a,h);seed(r.b,h)}}
 for(let i=0;i<queue.length;i++){const n=queue[i],h=levels.get(n);for(const r of n.edges||[]){if(r.bridge||r.tunnel)continue;const q=r.a===n?r.b:r.a,v=Math.sign(h)*Math.max(0,Math.abs(h)-r.len*.105);if(Math.abs(v)>.02)seed(q,v)}}
 for(const r of roads){r.gradeA=levels.get(r.a)||0;r.gradeB=levels.get(r.b)||0}return roads}
function roadHeight(r,t){return (r.gradeA||0)+((r.gradeB||0)-(r.gradeA||0))*Math.max(0,Math.min(1,t/r.len))}
// Half-open grid in the bundled metric projection. Regional roads keep their coordinates.
const core=Object.freeze({west:-3250,east:1750,north:-2250,south:2750,x:-750,z:250,chunk:250});
function zone(x,z){
 const i=Math.floor((x-core.west)/core.chunk),j=Math.floor((z-core.north)/core.chunk);
 return i>=0&&i<20&&j>=0&&j<20?'city:'+String(j*20+i).padStart(3,'0'):'region:'+i+','+j
}
function checksum(value){
 let sum=0;for(const ch of JSON.stringify(value))sum=(Math.imul(sum,31)+ch.codePointAt(0))>>>0;
 return sum.toString(16)
}
function readSave(raw){
 try{
  const v=JSON.parse(raw);if(!Number.isInteger(v?.stage)||v.stage<0||v.stage>8)return null;
  if(v.version>=5){const {check,...data}=v;if(v.version!==5||check!==checksum(data))return null}
  return v
 }catch{return null}
}
window.GKPWorldScale={core,zone,checksum,readSave,gradeRoads,roadHeight,normalize,migratePosition,angle,direction,consist};
})();
