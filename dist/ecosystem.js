/* Original deterministic scenery planner; mapped coordinates are preserved.
   Utility lines and animals are simulation, NOT surveyed infrastructure or sightings. */
(() => {
'use strict';
const CELL=16, TAU=Math.PI*2, clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function hash(x,z,s=0){let n=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^Math.imul(s+19,83492791);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296}
function extent(poly){let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const p of poly){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}return{x0,x1,z0,z1}}
function polygon(x,z,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)yes=!yes}return yes}
function segment(x,z,a,b){const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)}
function nearPoly(x,z,p,r){if(x<p.x0-r||x>p.x1+r||z<p.z0-r||z>p.z1+r)return false;if(polygon(x,z,p.poly))return true;for(let i=0;i<p.poly.length;i++)if(segment(x,z,p.poly[i],p.poly[(i+1)%p.poly.length])<r)return true;return false}
function index(cell=CELL){const grid=new Map(),key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);return{add(o){for(let i=Math.floor(o.x0/cell);i<=Math.floor(o.x1/cell);i++)for(let j=Math.floor(o.z0/cell);j<=Math.floor(o.z1/cell);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o)}},at(x,z){return grid.get(key(x,z))||[]},around(x,z,r){const found=new Set();for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++)for(const o of grid.get(i+','+j)||[])found.add(o);return found}}}
function create({buildings=[],cover=[],rails=[],ways=[],pois=[],roadNear,bounds,chunk=160}){
 const structures=index(),land=index(96),track=index(32),utility=index(chunk),used=index(16);
 for(const b of buildings){if(b.poly.length<3)continue;structures.add({...extent(b.poly),poly:b.poly})}
 for(const [kind,points] of cover){const poly=points.map(([x,z])=>({x,z}));if(poly.length>=3)land.add({...extent(poly),poly,kind})}
 for(const r of rails)track.add({...extent([r.a,r.b]),a:r.a,b:r.b});
 function clear(x,z,r=.2){if(!Number.isFinite(x+z)||Math.hypot(x,z)>bounds-r||roadNear(x,z).d<r+.18)return false;for(const b of structures.around(x,z,r))if(nearPoly(x,z,b,r))return false;
 for(const l of land.around(x,z,r))if(['water','wetland'].includes(l.kind)&&nearPoly(x,z,l,r))return false;
 for(const t of track.around(x,z,r+1.5))if(segment(x,z,t.a,t.b)<r+1.4)return false;return true}
 function biome(x,z){let water=false;for(const l of land.around(x,z,8)){if(['water','wetland'].includes(l.kind)){if(nearPoly(x,z,l,7))water=true;continue}if(nearPoly(x,z,l,0)){if(['forest','wood'].includes(l.kind))return'woodland';if(l.kind==='farmland')return'farm';if(['park','grass'].includes(l.kind))return'park'}}
 if(water)return'shore';const n=structures.around(x,z,22).size;if(pois.some(p=>['market','mall','station','terminal'].includes(p.kind)&&Math.hypot(x-p.x,z-p.z)<50))return'market';if(n>25)return roadNear(x,z).r?.major?'market':'residential';if(n>5)return'residential';return'open'}
 // Sample entire source road ways rather than independent segments. Spans always have two poles.
 let spanCount=0;for(const [name,w,major,poly,info] of ways){if(!major||info?.bridge||info?.tunnel||poly.length<2)continue;
 const side=hash(poly[0][0],poly[0][1],9)>.5?1:-1,off=w/2+1.0;let prev=null,next=3,walk=0;
 for(let n=1;n<poly.length;n++){const a=poly[n-1],b=poly[n],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.01)continue;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
 while(next<=walk+len){const t=next-walk,x=a[0]+dx*t-dz*off*side,z=a[1]+dz*t+dx*off*side;next+=13;
 if(!clear(x,z,.4)||[...used.around(x,z,3)].some(p=>Math.hypot(p.x-x,p.z-z)<3)){prev=null;continue}
 const p={x,z,h:4.9+hash(x,z,4)*.5,dx,dz};used.add({...p,x0:x,x1:x,z0:z,z1:z});
 if(prev&&Math.hypot(prev.x-x,prev.z-z)<18&&[.25,.5,.75].every(t=>clear(prev.x+(x-prev.x)*t,prev.z+(z-prev.z)*t,.1))){
 const span={a:prev,b:p,id:spanCount++};const mid={x:(prev.x+x)/2,z:(prev.z+z)/2};utility.add({...span,x0:mid.x,x1:mid.x,z0:mid.z,z1:mid.z})}
 prev=p;
 }walk+=len}
 }
 const animalByBiome={market:['dog','pigeon','rat','pigeon','cow','pig','sparrow'],residential:['dog','cat','pigeon','cat','sparrow','rat','goat'],park:['pigeon','dog','squirrel','sparrow','cat','crow'],woodland:['pigeon','crow','monkey','squirrel','sparrow'],farm:['cow','buffalo','goat','pig','crow','dog'],shore:['pigeon','crow','sparrow','goat','dog'],open:['cow','buffalo','goat','pig','dog','crow']};
 function* planSteps(i,j,lod=1){let work=0;const x0=i*chunk,z0=j*chunk,props=[],animals=[],spans=utility.at(x0+.5,z0+.5),step=lod===0?12:lod===1?9:7.5,cap=lod===0?70:lod===1?150:235;
 const occupied=[],points=[];for(let x=x0+step/2;x<x0+chunk;x+=step)for(let z=z0+step/2;z<z0+chunk;z+=step)points.push([x,z]);points.sort((a,b)=>hash(a[0],a[1],81)-hash(b[0],b[1],81));for(const [x,z] of points){if(++work%18===0)yield;const a=x+(hash(x,z,1)-.5)*step*.75,b=z+(hash(x,z,2)-.5)*step*.75,r=hash(a,b,3);if(!clear(a,b,.4))continue;const zone=biome(a,b),d=roadNear(a,b).d;let kind;
 if(zone==='market'&&d<6){kind=r<.22?'stall':r<.45?'bin':r<.62?'crate':r<.80?'planter':'grass'}
 else if(zone==='residential'){kind=r<.24?'tree':r<.4?'shrub':r<.52&&d<8?'wall':r<.65?'planter':'grass'}
 else if(zone==='park'){kind=r<.19?'tree':r<.30?'bench':r<.56?'shrub':'grass'}
 else if(zone==='woodland'){kind=r<.52?'tree':r<.78?'shrub':'grass'}
 else if(zone==='farm'){kind=r<.12?'tree':r<.72?'crop':'grass'}
 else if(zone==='shore'){kind=r<.25?'reed':r<.46?'shrub':r<.58?'tree':'grass'}
 else {kind=r<.16?'tree':r<.33?'shrub':r<.56?'crop':'grass'}
 const radius={tree:2.3,stall:1.9,wall:1.5,bench:1.2,shrub:.85,planter:.7,bin:.45,crate:.55,grass:.45,crop:1.4,reed:.65}[kind];
 if(props.length<cap&&clear(a,b,radius)&&![...used.around(a,b,radius+1)].some(p=>Math.hypot(p.x-a,p.z-b)<radius+1)&&!occupied.some(p=>Math.hypot(p.x-a,p.z-b)<p.r+radius)){props.push({x:a,z:b,kind,zone,radius,variant:r,yaw:hash(a,b,8)*TAU});occupied.push({x:a,z:b,r:radius})}
 }
 // A stable independent spawn grid keeps habitat/species stable across graphics LODs.
 for(let x=x0+6;x<x0+chunk;x+=12)for(let z=z0+6;z<z0+chunk;z+=12){
 if(++work%24===0)yield;const a=x+(hash(x,z,11)-.5)*9,b=z+(hash(x,z,12)-.5)*9;if(hash(x,z,13)>.30||!clear(a,b,.65))continue;
 const zone=biome(a,b),species=animalByBiome[zone];animals.push({id:i+','+j+':'+x+':'+z,x:a,z:b,species:species[Math.floor(hash(a,b,11)*species.length)],phase:hash(a,b,12)*TAU,zone});
 }
 animals.sort((a,b)=>hash(a.x,a.z,16)-hash(b.x,b.z,16));animals.length=Math.min(animals.length,24);
 return{props,animals,spans}}
 function plan(i,j,lod=1){const g=planSteps(i,j,lod);let r;do{r=g.next()}while(!r.done);return r.value}
 return{clear,planSteps,structureBlocked:(x,z,r=.2)=>[...structures.around(x,z,r)].some(b=>nearPoly(x,z,b,r)),biome,plan,spanCount,buildingCount:buildings.length};
}
function advance(a,dt,player,clear,context={}){
 const bird=['pigeon','crow','sparrow'].includes(a.species),large=['cow','buffalo'].includes(a.species);
 const distance=Math.hypot(a.x-player.x,a.z-player.z),danger=(context.vehicles||[]).find(v=>Math.abs(v.speed||0)>1.4&&Math.hypot(v.x-a.x,v.z-a.z)<4.5),scared=!!danger||distance<(bird?5:large?1.5:3.2);
 const h=(context.time??720)/60,night=h<5||h>=22;
 let state=scared?'avoid':a.interactUntil>a.clock?'observe':night&&!bird&&a.species!=='rat'?'sleep':Math.sin(a.clock*.21+a.phase)>.6?'eat':Math.sin(a.clock*.37+a.phase)<-.55?'search':'walk';
 if(context.rain>.8&&!scared&&!bird)state='sleep';if(a.species==='rat'&&night&&!scared)state='search';
 a.state=state;a.flying=bird&&(scared||a.flying&&a.flight>0);a.flight=scared&&bird?2.5:Math.max(0,(a.flight||0)-dt);
 const threat=danger||player,dx=a.x-threat.x,dz=a.z-threat.z;
 let theta=scared?Math.atan2(dx,dz):a.phase+Math.sin(a.clock*.19+a.phase)*1.8;const fromHome=Math.hypot(a.x-a.homeX,a.z-a.homeZ);if(fromHome>8&&!scared)theta=Math.atan2(a.homeX-a.x,a.homeZ-a.z);
 const pace=(scared||a.flying?2.2:state==='walk'?.55:state==='search'?.34:0)*(a.species==='rat'||a.species==='squirrel'?1.5:large?.55:1);a.clock+=dt;a.yaw=theta;
 for(const angle of [theta,theta+1.5,theta-1.5]){const x=a.x+Math.sin(angle)*pace*dt,z=a.z+Math.cos(angle)*pace*dt;if(clear(x,z,.25)){a.x=x;a.z=z;a.yaw=angle;break}}
 a.height=clamp((a.height||0)+(a.flying?dt*1.8:-dt*1.6),0,2.8);return pace
}
window.GKPEcosystem={create,advance,hash};
})();
