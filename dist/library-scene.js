// Original contextual placement. Never substitute a mapped landmark or assert a surveyed facade.
(() => {
'use strict';
const midOnly=new Set(['bus_stop_shelter','electrical_transformer_model','cast_iron_hand_pump','street_vendor_with_fruit_cart','street_food_kiosk','farm_goat','domestic_water_buffalo']);
const variants=['indian_house','indian_apartment_building','indian_village_house','indian_market_shop_row','banyan_tree','neem_tree',...midOnly];
function model(id,distance,detail){
 if(!variants.includes(id))return null;
 return 'library_'+id+'_l'+(midOnly.has(id)||distance<(detail===0?24:detail===1?44:66)?1:2);
}
function inside(x,z,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const p=poly[i],q=poly[j];if((p.z>z)!==(q.z>z)&&x<(q.x-p.x)*(z-p.z)/(q.z-p.z)+p.x)yes=!yes}return yes}
function fitBuilding(b,profile,road,h){
 if(profile.name||profile.registered||!['retail','home','colony'].includes(profile.style)||!road?.r||road.d<.8||road.d>45||h<2||h>18)return null;
 const poly=b.poly.filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>.015);
 if(poly.length<4||poly.length>7)return null;
 const edges=poly.map((p,i)=>({p,q:poly[(i+1)%poly.length]})).filter(e=>Math.hypot(e.q.x-e.p.x,e.q.z-e.p.z)>1).sort((a,b)=>Math.hypot(b.q.x-b.p.x,b.q.z-b.p.z)-Math.hypot(a.q.x-a.p.x,a.q.z-a.p.z));
 if(!edges.length)return null;
 const e=edges[0];let yaw=Math.atan2(e.p.z-e.q.z,e.q.x-e.p.x);
 const axes=()=>({c:Math.cos(yaw),s:Math.sin(yaw)});
 let {c,s}=axes();const r=road.r,rx=r.a.x+(r.b.x-r.a.x)*.5,rz=r.a.z+(r.b.z-r.a.z)*.5;
 if((rx-b.cx)*s+(rz-b.cz)*c<0){yaw+=Math.PI;({c,s}=axes())}
 const px=poly.map(p=>p.x*c-p.z*s),pz=poly.map(p=>p.x*s+p.z*c),minX=Math.min(...px),maxX=Math.max(...px),minZ=Math.min(...pz),maxZ=Math.max(...pz),w=maxX-minX,d=maxZ-minZ;
 const area=Math.abs(poly.reduce((a,p,i)=>a+p.x*poly[(i+1)%poly.length].z-poly[(i+1)%poly.length].x*p.z,0)/2);
 if(w<3||d<3||w>30||d>30||Math.max(w/d,d/w)>2.65||area/(w*d)<.86)return null;
 const xx=(minX+maxX)/2,zz=(minZ+maxZ)/2,x=xx*c+zz*s,z=-xx*s+zz*c;
 let f=.94;for(;f>=.78;f-=.04){if([-1,0,1].every(u=>[-1,0,1].every(v=>inside(x+u*w*f/2*c+v*d*f/2*s,z-u*w*f/2*s+v*d*f/2*c,poly))))break}
 if(f<.78)return null;
 const id=profile.style==='retail'?'indian_market_shop_row':h>7?'indian_apartment_building':profile.r>.72?'indian_village_house':'indian_house';
 // Imported examples have a fixed number of floors. Reject severe anisotropic
 // stretch and let the original polygon facade handle unsuitable parcels.
 const dims=window.GKPModels?.manifest?.['library_'+id+'_l1']?.size;
 if(dims){
  const scale=h/dims[1],targetX=dims[0]*scale,targetZ=dims[2]*scale;
  if(w*f<targetX*.82||d*f<targetZ*.82||w*f>targetX*1.32||d*f>targetZ*1.32)return null;
  return {id,x,z,yaw,w:Math.min(w*f,targetX*1.12),h,d:Math.min(d*f,targetZ*1.12)}
 }
 return{id,x,z,yaw,w:w*f,h,d:d*f};
}
window.GKPLibraryScene={model,fitBuilding,variants};
})();
