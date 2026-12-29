/* Shared, cached original detail meshes augment the licensed textured GLBs.
   No geometry is placed on real buildings or traffic lanes except flush road surface details. */
(() => {
'use strict';
function create({mesh,box,cylinder,ellipsoid,limb,tri,quad,draw,drawAssetSized,drawLibrary,sign,person,frontLight,software}){
 const cache=new Map(),TAU=Math.PI*2;
 const B=(a,x,y,z,w,h,d,c)=>box(a,x,y,z,w,h,d,c);
 const C=(a,x,y,z,r,h,c,n=10,r2=r)=>cylinder(a,x,y,z,r,h,c,n,r2);
 const E=(a,x,y,z,rx,ry,rz,c)=>ellipsoid(a,x,y,z,rx,ry,rz,c,4,8);
 const L=(a,p,q,r,s,c)=>limb(a,p,q,r,s,c);
 function wheel(a,x,y,z,r){for(let k=0;k<16;k++){let t=k*TAU/16,n=(k+1)*TAU/16,p=[x,y+Math.sin(t)*r,z+Math.cos(t)*r],q=[x,y+Math.sin(n)*r,z+Math.cos(n)*r];L(a,p,q,.035,.035,'#383b37');if(k%2===0)L(a,[x,y,z],p,.011,.01,'#a7a49a')}C(a,x,y-.035,z,.065,.07,'#b6b3a7',8)}
 function bicycle(a,x=0,z=0){for(const d of [-.63,.63])wheel(a,x,.39,z+d,.37);const p=[x,.42,z],s=[x,.91,z-.28],h=[x,.92,z+.48];for(const [u,v] of [[p,s],[p,h],[s,h],[s,[x,.39,z-.63]],[p,[x,.39,z-.63]],[h,[x,.39,z+.63]]])L(a,u,v,.032,.029,'#416063');B(a,x,.92,z-.29,.24,.065,.28,'#383632');L(a,[x,.91,z+.48],[x,1.1,z+.50],.035,.022,'#807c73');B(a,x,1.08,z+.50,.49,.055,.08,'#474943')}
 function stool(a,x,z,c){B(a,x,.50,z,.39,.075,.39,c);for(const dx of [-.145,.145])for(const dz of [-.145,.145])B(a,x+dx,.04,z+dz,.07,.47,.07,c)}
 function crates(a,x,z,c){B(a,x,.06,z,.68,.32,.48,c);for(let k=0;k<5;k++)B(a,x-.29+k*.145,.10,z+.245,.075,.22,.035,'#a29171')}
 function canopy(a,color){for(const x of [-1.05,1.05])for(const z of [-.55,.55])C(a,x,.12,z,.035,2.12,'#5c584c',6);for(let k=0;k<8;k++){const x=-1.20+k*.3;B(a,x+.15,2.22,z0(),.31,.065,1.48,k%2?color:'#d0bf9f')}function z0(){return 0}}
 function itemModel(type){const key='item:'+type;if(cache.has(key))return cache.get(key);const a=[],food=['golgappa','samosa','jalebi','momo','litti','kulfi'].includes(type),cl=['#bd874c','#92734b','#e3bc69'];
  if(food){for(let k=0;k<3;k++){C(a,-.62+k*.62,.01,0,.25,.045,'#777e7c',14);for(let j=0;j<7;j++){const t=j*TAU/7;E(a,-.62+k*.62+Math.cos(t)*.12,.09,Math.sin(t)*.12,.065,.045,.065,type==='jalebi'?'#d78132':type==='momo'?'#e0d6be':cl[k])}}if(type==='golgappa'){C(a,.61,.06,-.3,.16,.31,'#9f9c90',12);C(a,.61,.37,-.3,.18,.035,'#62665c')}}
  else if(type==='produce'||type==='coconut'||type==='flower'){for(let k=0;k<3;k++){B(a,-.62+k*.62,.005,0,.57,.11,.47,'#97845d');for(let i=0;i<5;i++)for(let j=0;j<3;j++){const c=type==='flower'?['#e5982c','#e7bd44','#ffeaaa'][k]:type==='coconut'?'#769251':['#95a645','#b55342','#e2ae47'][k];E(a,-.85+k*.62+i*.115,.13,j*.135-.13,.065,.065,.066,c)}}}
  else if(type==='juice'){for(let k=0;k<7;k++)L(a,[-.82+k*.13,.06,-.25],[-.82+k*.13,.06,.35],.045,.038,'#bdc58b');B(a,.40,.02,0,.40,.28,.30,'#545c52');wheel(a,.64,.29,0,.21);C(a,.0,.03,-.37,.11,.2,'#c4c6b8')}
  else if(type==='balloon'){for(let k=0;k<7;k++){const t=k*2.4,x=Math.cos(t)*.45,z=Math.sin(t)*.3,y=.52+k%3*.14;L(a,[0,0,0],[x,y,z],.009,.009,'#c5beab');E(a,x,y+.17,z,.15,.19,.15,['#cb5043','#dca941','#60a8b7','#89ae62'][k%4])}}
  else if(type==='cycle'||type==='puncture'){for(let k=0;k<3;k++)wheel(a,-.6+k*.34,.2,0,.19);B(a,.55,.03,.1,.38,.12,.26,'#565c56');for(let k=0;k<4;k++)B(a,.41+k*.08,.15,.12,.028,.03,.13,'#a3a4a0')}
  else if(type==='iron'){B(a,-.22,.035,0,.42,.055,.18,'#b0b3aa');B(a,-.20,.09,0,.20,.11,.08,'#5c6864');B(a,.42,.01,0,.55,.05,.35,'#c9b480')}
  else if(type==='cobbler'){for(let k=0;k<3;k++){E(a,-.54+k*.5,.055,0,.13,.06,.22,'#5f4938');B(a,-.54+k*.5,.065,-.09,.22,.12,.16,'#6d5642')}}
  else if(type==='barber'){E(a,-.2,.13,0,.13,.16,.13,'#8e9a90');C(a,.38,.02,.14,.10,.19,'#b3d0bd');B(a,-.48,.02,-.18,.35,.03,.22,'#b9bfac')}
  else if(type==='paan'){for(let k=0;k<5;k++)E(a,-.45+k*.23,.05,.06,.13,.025,.16,'#6f9845');for(let k=0;k<3;k++)C(a,-.4+k*.4,.04,-.27,.105,.18,'#9fa7a2')}
  else{for(let k=0;k<4;k++)C(a,-.6+k*.37,.02,0,.09,.13,'#ad7650',9,.11);C(a,.58,.02,-.30,.18,.30,'#909893',12)}
  const m=mesh(a);cache.set(key,m);return m
 }
 function fallback(type,closed){const key='vendor:'+type+':'+closed;if(cache.has(key))return cache.get(key);const a=[],col=type==='chai'?'#755746':type==='market'?'#96965b':'#486d70';
  if(type==='erickshaw'){B(a,0,.45,0,1.18,.52,1.85,'#2d8174');for(const side of [-1,1])wheel(a,side*.53,.36,-.59,.33);wheel(a,0,.36,.80,.31);B(a,0,1.40,-.2,1.26,.11,1.25,'#d2ba79');for(const x of [-.55,.55])for(const z of [-.73,.43])C(a,x,.77,z,.04,.65,'#6d7774',6);B(a,0,.76,-.49,.96,.20,.62,'#4d554c')}
  else{B(a,0,.38,0,2.08,.70,1.04,col);B(a,0,1.06,0,2.22,.105,1.2,'#a98c68');for(const x of [-.96,.96])for(const z of [-.4,.4])wheel(a,x,.35,z,.33);canopy(a,col);if(closed)B(a,0,1.13,.51,2.1,1.06,.12,'#64716d')}
  const m=mesh(a);cache.set(key,m);return m
 }
 function propMesh(kind){const key='prop:'+kind;if(cache.has(key))return cache.get(key);const a=[];
  if(kind==='handpump'){B(a,0,.02,0,.7,.13,.65,'#a59e8d');C(a,0,.15,0,.105,.78,'#527764',10);C(a,0,.90,0,.16,.15,'#426b5c');L(a,[0,.7,0],[0,.7,.24],.065,.045,'#40735d');L(a,[0,1.0,0],[.44,1.36,0],.035,.025,'#435b51')}
  else if(kind==='cooler'){B(a,0,.15,0,.88,1.05,.66,'#a6b5b4');B(a,0,1.20,0,.95,.12,.74,'#929890');for(const x of [-.21,.21]){L(a,[x,.80,.35],[x,.71,.47],.042,.035,'#65726b');B(a,x,.68,.44,.13,.065,.12,'#454b42')}}
  else if(kind==='bicycle'){bicycle(a)}
  else if(kind==='charpai'){for(const x of [-.77,.77])for(const z of [-.38,.38])C(a,x,.05,z,.05,.47,'#806144');B(a,0,.47,0,1.62,.07,.84,'#755a3c');for(let j=0;j<12;j++)B(a,-.74+j*.135,.55,0,.075,.022,.75,'#b9ae84');for(let j=0;j<6;j++)B(a,0,.574,-.33+j*.13,1.48,.018,.045,'#887457')}
  else if(kind==='brickpile'){for(let y=0;y<3;y++)for(let x=0;x<4-y;x++)for(let z=0;z<2;z++)B(a,-.52+x*.29+y*.12,.05+y*.13,-.2+z*.29,.27,.11,.27,['#9b6653','#ad7c61'][x%2]);E(a,.54,.12,-.17,.38,.18,.35,'#b4a388')}
  else if(kind==='drain'){B(a,0,.035,0,.67,.03,1.85,'#444e46');for(const x of [-.4,.4])B(a,x,.035,0,.10,.17,1.85,'#9c9b8c');for(let k=0;k<8;k++)B(a,0,.15,-.83+k*.23,.74,.045,.055,'#777b73')}
  else if(kind==='shrine'){B(a,0,.06,0,.76,.48,.66,'#bd774a');B(a,0,.54,0,.66,.55,.56,'#e5c6a3');C(a,0,1.09,0,.31,.26,'#b98552',10,.06);B(a,0,.65,.29,.28,.34,.055,'#6b5244');C(a,.37,.07,.28,.026,1.74,'#796e5a',6);tri(a,[.37,1.81,.28],[.78,1.66,.28],[.37,1.51,.28],[0,0,1],'#d98028')}
  else if(kind==='stools'){stool(a,-.38,0,'#a7624a');stool(a,.38,0,'#587b84')}
  else if(kind==='cctv'){C(a,0,.04,0,.09,2.85,'#767f76',8);L(a,[0,2.73,0],[0,2.73,.40],.035,.03,'#747b74');B(a,0,2.60,.45,.24,.18,.35,'#d7d8ce');B(a,0,2.64,.65,.15,.10,.065,'#384648')}
  else if(kind==='directions'||kind==='poster'){for(const x of [-.55,.55])C(a,x,.05,0,.04,1.85,'#7a7e71',6);B(a,0,1.55,0,1.4,.5,.08,kind==='poster'?'#ae8963':'#436c5d')}
  else if(kind==='transformer'){for(const x of [-.46,.46])C(a,x,.05,0,.095,3.2,'#73756d',8);B(a,0,2.5,0,1.0,.63,.69,'#677d70');for(let x=-.48;x<.50;x+=.13)B(a,x,2.55,.37,.075,.52,.075,'#68766d');for(const x of [-.3,0,.3])C(a,x,3.13,0,.066,.25,'#e2d5bb',8)}
  else if(kind==='busShelter'){for(const x of [-.85,.85])for(const z of [-.32,.32])C(a,x,.03,z,.045,1.9,'#6f7872',6);B(a,0,1.93,0,2.05,.08,.86,'#629091');B(a,0,.42,-.20,1.6,.12,.3,'#8e8270');B(a,0,.8,-.36,1.7,.79,.06,'#91a4a0')}
  else if(kind==='laundry'){for(const x of [-.85,.85])C(a,x,.05,0,.043,1.65,'#987d5e',7);L(a,[-.85,1.65,0],[.85,1.65,0],.012,.012,'#66645c');for(let j=0;j<4;j++)B(a,-.62+j*.4,1.1,0,.31,.51,.025,['#cfa98d','#80a6af','#c0bb9a','#905d63'][j])}
  else if(kind==='snacks'){for(const x of [-.75,.75])C(a,x,.05,0,.04,1.55,'#7f755f',6);B(a,0,1.52,0,1.5,.075,.10,'#88816d');for(let j=0;j<8;j++)for(let k=0;k<3;k++)B(a,-.63+j*.18,1.15-k*.17,.02,.13,.14,.045,['#bd6a42','#b9a646','#69928e'][j%3])}
  else if(kind==='waterTank'){B(a,0,.04,0,.8,.14,.8,'#a6a099');C(a,0,.18,0,.41,.78,'#394b4b',16);for(let j=0;j<3;j++)C(a,0,.35+j*.19,0,.435,.055,'#61726f',16);C(a,0,.96,0,.37,.10,'#596965',12,.29)}
  else if(kind==='dish'){C(a,0,.05,0,.035,.88,'#92998e',6);E(a,0,.95,.06,.44,.12,.40,'#b7bbb6');L(a,[0,.92,0],[0,1.23,.30],.028,.02,'#77847c')}
  else if(kind==='lpg'){C(a,0,.1,0,.20,.48,'#a94d3e',14);E(a,0,.57,0,.20,.09,.20,'#a94d3e');C(a,0,.65,0,.12,.09,'#994437',10);C(a,0,.72,0,.035,.055,'#bead74',8);C(a,0,.025,0,.22,.08,'#6c4940',14)}
  else if(kind==='garbage'){for(let k=0;k<8;k++){const t=k*2.4;E(a,Math.sin(t)*.29,.10,Math.cos(t)*.26,.12,.11,.15,['#777969','#958b75','#b9a886'][k%3])}}
  else if(kind==='signalRed'||kind==='signalGreen'){E(a,0,0,0,.103,.103,.045,kind==='signalRed'?'#ff3024':'#35ee69')}
  else if(kind==='bucket'){C(a,0,.03,0,.21,.32,'#7c8b83',12,.28);C(a,0,.33,0,.29,.045,'#9aa39b',12)}
  else if(kind==='leafPile'){for(let k=0;k<14;k++){const t=k*2.4,x=Math.cos(t)*.52,z=Math.sin(t)*.42;tri(a,[x,.055,z],[x+.14,.056,z+.05],[x+.07,.085,z-.12],[0,1,0],['#8f7848','#a6985d','#786e4d'][k%3])}}
  else if(kind==='signal'){C(a,0,.02,0,.08,2.84,'#757c78',8);B(a,0,2.20,0,.43,.90,.29,'#424746');for(let k=0;k<3;k++)E(a,0,2.40+k*.27,.165,.113,.113,.045,['#3e886a','#998244','#963e37'][k])}
  else if(kind==='cone'){C(a,0,.03,0,.17,.43,'#d58a4e',9,.025);B(a,0,.03,0,.40,.055,.40,'#464c45')}
  else if(kind==='barrier'){B(a,0,.37,0,1.25,.46,.14,'#d5a449');for(const x of [-.46,.46])B(a,x,.03,0,.15,.35,.53,'#7f7b6a')}
  else if(kind==='trashbin'){B(a,0,.04,0,.55,.85,.55,'#4e7561');B(a,0,.89,0,.64,.10,.64,'#364e43')}
  else if(kind==='manhole'||kind==='patch'){C(a,0,.0,0,.43,.025,'#4e5551',16)}
  else if(kind==='hump'){B(a,0,.0,0,1.9,.08,.38,'#444948');for(let x=-.8;x<.8;x+=.3)B(a,x,.08,0,.13,.012,.37,'#c9b678')}
  else crates(a,0,0,'#93856e');
  const m=mesh(a);cache.set(key,m);return m
 }
 function local(v,dx,dz){return{x:v.x+Math.cos(v.yaw)*dx+Math.sin(v.yaw)*dz,z:v.z-Math.sin(v.yaw)*dx+Math.cos(v.yaw)*dz}}
 const sizes={chai:[2.35,2.4,1.65],cart:[1.75,2.35,1.75],market:[2.30,2.4,1.75],kirana:[2.3,2.3,1.66],erickshaw:[1.3,1.85,2.4]};
 function vendor(v,{open,detail,day,time,near,rain,customerCount=0}){
  const c=window.GKPStreet.catalog[v.type],size=sizes[c.asset]||sizes.cart,asset='street_'+c.asset;
  const imported=open&&!software&&near<38&&drawLibrary&&((v.type==='produce'&&drawLibrary('street_vendor_with_fruit_cart',v.x,.05,v.z,v.yaw,2.0,2.2,1.75,near,detail))||(['momo','jalebi','samosa'].includes(v.type)&&drawLibrary('street_food_kiosk',v.x,.05,v.z,v.yaw,2.1,2.4,1.7,near,detail)));
  const good=imported||open&&!software&&near<(detail===0?55:detail===1?105:140)&&drawAssetSized(asset,v.x,.05,v.z,v.yaw,...size);
  if(!good)draw(fallback(c.asset,!open),v.x,.05,v.z,v.yaw);
  if(!open)return;
  if(!software){const s=local(v,0,size[2]*.51+.015);draw(sign(c.hi,'retail'),s.x,size[1]-.45,s.z,v.yaw,Math.min(size[0]*.83,1.9),.33,1);
   if(day<.55){const l=local(v,0,.53);draw(frontLight,l.x,size[1]-.15,l.z,v.yaw,.9,.65,.8,0,3)}
  }
  if(near<47&&c.kind!=='ride'&&!imported){
   const item=local(v,0,.22);draw(itemModel(c.id),item.x,1.04,item.z,v.yaw,.86);
   if(c.id==='chai'&&detail>0){const p=local(v,-.66,.2),s=local(v,.62,.23);drawAssetSized('street_pot',p.x,1.12,p.z,v.yaw,.39,.26,.33);drawAssetSized('street_tea_set',s.x,1.10,s.z,v.yaw,.40,.16,.32);const cyl=local(v,-.62,-.52);draw(propMesh('lpg'),cyl.x,.07,cyl.z,v.yaw,.82)}
   const pos=local(v,0,-.75);person(2,pos.x,pos.z,v.yaw,0,.89);
   if(c.kind==='repair') {const p=local(v,1.0,.0);draw(propMesh('bicycle'),p.x,.07,p.z,v.yaw,.58)}
  }
  // Shoppers approach, queue, pause to eat/bargain, then leave along safe clear spots.
  for(let k=0;k<customerCount;k++){const phase=(time*.075+v.seed+k*.37)%1,slide=Math.sin(phase*TAU)*.24,p=local(v,(k%2?.62:-.62)+slide,.95+Math.floor(k/2)*.34);if(!v.customerSafe||v.customerSafe(p.x,p.z,.27)){const walking=phase<.24||phase>.76;person((k+4)%6,p.x,p.z,v.yaw+Math.PI,walking?Math.floor(time*7)%8:0,.86)}}
 }
 function prop(p,detail,day,minutes,near){if(near>100)return;let asset=null,size=null;
  if(p.kind==='trashbin'){asset='street_trashbin';size=[.56,.94,.62]}
  else if(p.kind==='barrier'){asset='street_barrier';size=[1.55,.78,.55]}
  else if(p.kind==='cone'){asset='street_cone';size=[.32,.46,.32]}
  else if(p.kind==='manhole'){asset='street_manhole';size=[.70,.035,.70]}
  const y=p.kind==='manhole'||p.kind==='hump'||p.kind==='patch'?.145:.055;
  const importedProps={handpump:['cast_iron_hand_pump',[.64,1.30,.72]],transformer:['electrical_transformer_model',[1.1,3.3,.84]],busShelter:['bus_stop_shelter',[2.05,2.0,.87]]},model=importedProps[p.kind];
  const imported=model&&!software&&near<46&&drawLibrary&&drawLibrary(model[0],p.x,y,p.z,p.yaw,...model[1],near,detail);
  if(!imported&&!(asset&&!software&&near<75&&drawAssetSized(asset,p.x,y,p.z,p.yaw,...size)))draw(propMesh(p.kind),p.x,y,p.z,p.yaw,p.kind==='hump'?p.width/1.9:1,1,1);
  if(!software&&near<65){if(p.kind==='directions'||p.kind==='poster'){const t=local(p,0,.055);draw(sign(p.kind==='poster'?'ADMISSION OPEN • COACHING':p.location+' →','retail'),t.x,1.60,t.z,p.yaw,1.32,.33,1)}
   if(p.kind==='signal'){const t=local(p,0,.20);const red=window.GKPStreet.signal(minutes,p.seed*100)==='red';draw(propMesh(red?'signalRed':'signalGreen'),t.x,red?2.94:2.40,t.z,p.yaw,1,1,1,0,3)}
   if(p.kind==='shrine'&&detail>0){const t=local(p,0,.40);drawAssetSized('street_diya',t.x,.55,t.z,p.yaw,.19,.19,.17)}
  }
 }
 return{vendor,prop};
}
window.GKPStreetScene={create};
})();
