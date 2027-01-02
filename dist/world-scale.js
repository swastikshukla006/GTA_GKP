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
// Rear axle bicycle model in metres and seconds. Grip is shared between
// longitudinal braking and cornering. Rates are stable at a fixed 30 Hz.
function drive(v,s,input,turn,handbrake,rain,limit,dt){
 const abs=Math.abs(v.speed),grip=9.81*(1-.38*rain),stop=handbrake||input*v.speed<0;
 const brake=Math.min(s.brake,grip)*(handbrake?.84:1);
 const steerTarget=s.steer*turn/(1+.003*abs*abs);
 const steer=steerTarget+((v.steer||0)-steerTarget)*Math.exp(-dt*8);
 const propulsion=input*s.accel*(input<0?.58:1)*(1-.55*Math.min(1,abs/limit)**2);
 const drag=.3+.004*abs*abs+(abs>limit?3:0);
 const accel=stop?-Math.sign(v.speed)*brake:Math.max(-grip,Math.min(grip,propulsion))-Math.sign(v.speed)*drag;
 let speed=v.speed+accel*dt;
 if(speed*v.speed<0&&(stop||!input))speed=0;
 speed=Math.max(-Math.min(limit*.4,8),Math.min(speed,Math.max(limit,abs)));
 const lateral=Math.sqrt(Math.max(0,grip*grip-Math.min(grip*.95,Math.abs(accel))**2));
 const maxRate=Math.min(2,lateral/Math.max(.1,abs));
 const target=speed*Math.tan(steer)/s.wheelbase;
 const rate=Math.max(-maxRate,Math.min(maxRate,target));
 const yawRate=Math.abs(speed)<.08?0:Math.max(-maxRate,Math.min(maxRate,rate+((v.yawRate||0)-rate)*Math.exp(-dt*(handbrake?4:10))));
 const slip=Math.atan(.48*Math.tan(steer))*Math.min(1,abs/2)*(handbrake?1.35:1);
 const travel=v.yaw+yawRate*dt*.5+slip;
 return {speed,steer,yawRate,yaw:v.yaw+yawRate*dt,dx:Math.sin(travel)*speed*dt,dz:Math.cos(travel)*speed*dt,braking:stop}
}
// Critically damped analytic step. Clamp the result, not just the desired camera.
function spring(position,velocity,target,dt,rate=14){
 const q=Math.exp(-dt*rate);
 return position.map((p,i)=>{
  const error=p-target[i],j=velocity[i]+error*rate;
  velocity[i]=(velocity[i]-j*rate*dt)*q;
  return target[i]+(error+j*dt)*q
 })
}
function clearArm(origin,end,blocked){
 const x=end[0]-origin[0],z=end[2]-origin[2],count=Math.ceil(Math.hypot(x,z)/.38);
 for(let i=1;i<=count;i++)if(blocked(origin[0]+x*i/count,origin[2]+z*i/count,.31)){
  const t=Math.max(.025,(i-1)/count);
  return origin.map((v,k)=>v+(end[k]-v)*t)
 }
 return end
}
// Route around the parked body's expanded rectangle in car-local space.
// A blocked door or path never teleports the driver through a wall.
function approach(start,s,blocked,exit=false){
 const w=s.width/2+.28,l=s.len/2+.37;
 const door={x:-w-.39,z:-.12};
 const clear=(a,b)=>{
  const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.22)||1;
  for(let i=1;i<=count;i++){
   const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count;
   if(Math.abs(x)<w-.001&&Math.abs(z)<l-.001||blocked(x,z))return false
  }
  return true
 };
 if(blocked(door.x,door.z)||blocked(-w-.45,.58))return null;
 if(exit)return {points:[door],length:0};
 const paths=[[door]];
 for(const z of [l,-l])paths.push([{x:-w,z},door],[{x:w,z},{x:-w,z},door]);
 let best=null;
 for(const steps of paths){
  let last=start,length=0;
  for(const p of steps){
   if(!clear(last,p)){length=Infinity;break}
   length+=Math.hypot(last.x-p.x,last.z-p.z);last=p
  }
  if(Number.isFinite(length)&&(!best||length<best.length))best={points:[start,...steps],length}
 }
 return best
}
window.GKPWorldScale={drive,spring,clearArm,approach,core,zone,checksum,readSave,gradeRoads,roadHeight,normalize,migratePosition,angle,direction,consist};
})();
