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
window.GKPWorldScale={normalize,migratePosition,angle,direction,consist};
})();
