/* Original, deterministic mapped-building architecture. All geometry follows source polygons.
   The atlas uses procedural colour, relief normals, AO and roughness; no proprietary imagery. */
(() => {
'use strict';
const profiles=new Map((window.GKPLandmarks||[]).map(x=>[x.key,x]));
const styleByName=name=>/temple|mandir|church|bhavan/i.test(name)?'temple':/mall|plaza|complex|market|bazar|bazaar/i.test(name)?'mall':/hospital|clinic/i.test(name)?'hospital':/library|hostel|institute|college/i.test(name)?'campus':/restaurant|sweets|store|bank|corner|centre|parlour|shop|centre/i.test(name)?'retail':'heritage';
const styles={
 home:{wall:0,trim:3,roof:6,glass:4,color:[.94,.91,.86]},
 colony:{wall:1,trim:3,roof:6,glass:4,color:[.96,.88,.75]},
 retail:{wall:0,trim:2,roof:6,glass:4,color:[.88,.94,.92]},
 mall:{wall:3,trim:7,roof:6,glass:4,color:[.94,.97,1]},
 railway:{wall:1,trim:2,roof:6,glass:4,color:[1,.89,.73]},
 hospital:{wall:3,trim:0,roof:6,glass:4,color:[1,1,.99]},
 campus:{wall:2,trim:1,roof:6,glass:4,color:[.95,.91,.85]},
 heritage:{wall:1,trim:2,roof:6,glass:4,color:[1,.86,.68]},
 temple:{wall:7,trim:3,roof:7,glass:4,color:[1.08,1.10,1.12]},
 planetarium:{wall:3,trim:7,roof:7,glass:4,color:[.9,.94,1]},
 terminal:{wall:3,trim:7,roof:6,glass:4,color:[.91,.94,.96]}
};
const palette=[[.95,.94,.88],[.83,.9,.9],[.98,.83,.68],[.88,.92,.81],[.86,.82,.77],[.95,.9,.94]];
const key=p=>{const s=window.GU_GEO?.meta?.runtimeScale===1?window.GU_GEO.meta.sourceScale:1;return (p[0].x/s).toFixed(2)+','+(p[0].z/s).toFixed(2)+'|'+p.length};
function hash(x,z){let n=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n>>>0)/4294967296}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function info(b,near,priority){
 const registered=profiles.get(key(b.poly));const name=registered?.name||b.name||'';
 const r=hash(b.cx,b.cz);
 const style=registered?.style||(name?styleByName(name):near?.major&&near.distance<5&&r>.34?'retail':priority&&r>.53?'colony':r>.82?'campus':'home');
 const s=styles[style]||styles.home;
 return {registered:!!registered,match:registered?.match||(name?'named-footprint':null),name,style,s,r,tint:name?s.color:palette[Math.floor(r*palette.length)],commercial:['retail','mall','terminal'].includes(style)};
}
const N=128,W=N*4,H=N*2;
// Texture atlas is generated once, 512×256, 3 maps with mipmaps, stable across devices.
function maps(){
 const base=new Uint8Array(W*H*4),normal=new Uint8Array(W*H*4),mr=new Uint8Array(W*H*4);
 const heights=new Float32Array(W*H), roughs=new Float32Array(W*H),aos=new Float32Array(W*H),metals=new Float32Array(W*H);
 const colors=[[191,180,161],[170,137,107],[148,85,57],[184,183,175],[74,108,124],[125,137,130],[128,125,117],[202,183,146]];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const tile=Math.floor(x/N)+4*Math.floor(y/N),u=x%N,v=y%N,i=y*W+x;
  const n=hash(x+52,y+17)-.5,cloud=Math.sin(u*.075+Math.cos(v*.064)*2)*Math.cos(v*.048)*.5+.5;
  let relief=n*.035+cloud*.035,shade=(n*.13+cloud*.15-.08),ao=.94,rough=[.89,.94,.96,.73,.19,.48,.93,.82][tile],metal=0;
  if(tile===0||tile===1){const drip=Math.pow(Math.max(0,Math.sin(u*.22+Math.sin(u*.09)*2)),9)*Math.pow(v/N,.8);shade-=drip*.21;relief-=drip*.025;}
  if(tile===2){const brickY=v%16,brickX=(u+(Math.floor(v/16)%2)*16)%32;const joint=brickY<2||brickX<2;shade+=joint?.18:(hash(Math.floor((u+(Math.floor(v/16)%2)*16)/32),Math.floor(v/16))-.5)*.26;relief+=joint?-.19:.035;ao=joint?.58:.91}
  if(tile===3){const seam=u<2||v<2;shade-=seam?.26:0;relief+=seam?-.12:0;ao=seam?.65:.96}
  if(tile===4){shade=.12*Math.sin(v*.051)-.11*(u/N)+n*.025;relief=n*.002;rough=.19;metal=.15;ao=.98;}
  if(tile===5){const rib=Math.cos(v*Math.PI/4);relief+=rib*.13;shade+=rib*.10;rough=.48;metal=.65;ao=.84+rib*.10}
  if(tile===6){const stain=Math.sin(u*.11+Math.sin(v*.17))*.1+cloud*.12;shade-=stain;rough=.93;relief+=stain*.05}
  if(tile===7){const seam=(u+(Math.floor(v/24)%2)*24)%48<2||v%24<2;shade-=seam?.18:0;relief+=seam?-.11:0;ao=seam?.74:.96}
  const j=i*4;for(let c=0;c<3;c++)base[j+c]=clamp(colors[tile][c]*(1+shade),0,255);base[j+3]=255;
  heights[i]=relief;roughs[i]=rough;aos[i]=clamp(ao-.055*cloud,0,1);metals[i]=metal;
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,j=i*4,sx=x-x%N,sy=y-y%N,dx=(heights[y*W+sx+Math.min(N-1,x%N+1)]-heights[y*W+sx+Math.max(0,x%N-1)])*2,dy=(heights[(sy+Math.min(N-1,y%N+1))*W+x]-heights[(sy+Math.max(0,y%N-1))*W+x])*2,d=Math.hypot(dx,dy,1);
  normal.set([128-dx/d*127,128-dy/d*127,128+127/d,255],j);mr.set([aos[i]*255,roughs[i]*255,metals[i]*255,255],j);
 }
 return {base,normal,mr,width:W,height:H};
}
function texture(gl,pixels,w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);return t}
function material(gl){const m=maps();return {base:texture(gl,m.base,W,H),normal:texture(gl,m.normal,W,H),mr:texture(gl,m.mr,W,H),rough:1,metal:1,normalStrength:.7,urban:true,baseFactor:[1,1,1,1]}}
function uv(tile,u,v){return [(tile%4*N+5+u*(N-10))/W,(Math.floor(tile/4)*N+5+v*(N-10))/H]}
const white=[1,1,1];
function vertex(a,p,n,tile,u,v,tint){a.push(...p,...n,...tint,...uv(tile,u,v))}
function face(a,p,q,r,s,n,tile,tint=white){vertex(a,p,n,tile,0,1,tint);vertex(a,q,n,tile,1,1,tint);vertex(a,r,n,tile,1,0,tint);vertex(a,p,n,tile,0,1,tint);vertex(a,r,n,tile,1,0,tint);vertex(a,s,n,tile,0,0,tint)}
function roof(a,p,q,r,y,tile){for(const [v,u,w] of [[p,.1,.1],[q,.9,.1],[r,.5,.9]])vertex(a,[v.x,y,v.z],[0,1,0],tile,u,w,white)}
function layout(b,profile,height){
 const poly=b.poly;let area=0;
 for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];area+=p.x*q.z-q.x*p.z}
 const orientation=area>=0?1:-1;
 // Use the wall facing the nearest mapped road, supplied by the game.
 const edges=poly.map((p,i)=>{const q=poly[(i+1)%poly.length],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);return {p,q,d,dx:dx/(d||1),dz:dz/(d||1),nx:dz/(d||1)*orientation,nz:-dx/(d||1)*orientation,i}});
 let front=edges.reduce((best,e)=>e.d>best.d?e:best,edges[0]);
 if(profile.road){const r=profile.road;const score=e=>{const x=(e.p.x+e.q.x)/2,z=(e.p.z+e.q.z)/2,t=clamp(((x-r.a.x)*r.dx+(z-r.a.z)*r.dz),0,r.len);return Math.hypot(x-r.a.x-r.dx*t,z-r.a.z-r.dz*t)-Math.min(6,e.d)*.35};front=edges.filter(e=>e.d>1.4).reduce((best,e)=>score(e)<score(best)?e:best,front)}
 const floors=clamp(Math.round((height-.2)/3.15),1,16),storey=(height-.2)/floors;
 return {edges,front,floors,storey};
}
function geometry(b,profile,height,detail,triangles){
 const {edges,front,floors,storey}=layout(b,profile,height);
 const a=[],signs=[],shops=[],s=profile.s,tint=profile.tint;
 for(const e of edges){if(e.d<.08)continue;const n=[e.nx,0,e.nz],P=(u,y,off=0)=>[e.p.x+e.dx*u+e.nx*off,y,e.p.z+e.dz*u+e.nz*off],F=(u,v,y,h,off,tile,col=white)=>face(a,P(u,y,off),P(v,y,off),P(v,h,off),P(u,h,off),n,tile,col);
  // Coarse distant geometry uses one quad per edge.
  if(detail===0||e.d<1.1){F(0,e.d,.2,height,0,s.wall,tint);continue}
  const bays=clamp(Math.round(e.d/2.1),1,detail>1?16:8),bay=e.d/bays;
  for(let f=0;f<floors;f++){const bottom=.2+storey*f,top=bottom+storey;
   for(let j=0;j<bays;j++){
    const l=j*bay,r=(j+1)*bay;
    F(l,r,bottom,top,0,s.wall,tint);
    if(f===0&&e===front&&!profile.commercial&&profile.style!=='temple')F(l,r,bottom,Math.min(top,bottom+.28),.017,profile.style==='colony'?2:s.trim,[.72,.71,.65]);
    // Actual frontage geometry rather than identical box-model windows.
    const commercial=profile.commercial&&e===front&&f===0&&bay>1.25,glazed=profile.style==='mall'||profile.style==='terminal';
    const entry=f===0&&e===front&&j===Math.floor(bays/2)&&bay>1.35&&storey>2.22&&profile.style!=='temple';
    const margin=entry?(bay-Math.min(commercial?1.65:1.05,bay-.26))/2:bay*(glazed?.12:commercial?.07:.24);
    const y0=bottom+(entry?.025:commercial?.16:Math.min(.9,storey*.28)),y1=entry?bottom+2.12:Math.min(top-.24,bottom+2.28);
    if(y1-y0<.32||bay<.6)continue;
    if(profile.style==='temple'&&f===0&&!commercial){F(l+margin,r-margin,y0,y1,.024,7,[.7,.59,.43]);continue}
    F(l+margin-.04,r-margin+.04,y0-.05,y1+.05,.025,s.trim,[.77,.77,.74]);
    // Shadowed reveals, 2.1 m entrance and projecting threshold.
    if(entry||detail>1&&e===front){
     for(const side of [-1,1]){
      const u=side<0?l+margin:r-margin;
      face(a,P(u,y0,.05),P(u,y0,.17),P(u,y1,.17),P(u,y1,.05),[-e.dx*side,0,-e.dz*side],s.trim,[.59,.57,.53]);
      F(u-.043,u+.043,y0,y1+.075,.17,s.trim,tint)
     }
     face(a,P(l+margin,y0,.04),P(r-margin,y0,.04),P(r-margin,y0,.2),P(l+margin,y0,.2),[0,1,0],s.roof);
     F(l+margin-.05,r-margin+.05,y1,y1+.075,.17,s.trim,tint);
     if(entry){
      F(l+margin,r-margin,y0,y1,.055,profile.commercial?4:5,[.48,.51,.52]);
      F(r-margin-.17,r-margin-.12,y0+.82,y0+1.11,.12,3);
      continue
     }
    }
    // Shutters on some commercial bays; open-looking glazing on the rest.
    F(l+margin,r-margin,y0,y1,.052,commercial&&((j+Math.floor(profile.r*9))%3===0)?5:s.glass,white);
    if(e===front&&!commercial&&profile.style==='colony'&&f===0&&bay>1.4&&j%2===0){F(l+margin,r-margin,bottom+.08,y1,.063,5,[.76,.71,.62]);F(l+margin-.06,r-margin+.06,y1,y1+.06,.12,s.trim)}
    if(detail>1||e===front){F((l+r)/2-.025,(l+r)/2+.025,y0,y1,.073,s.trim,[.65,.68,.67]);F(l+margin,r-margin,y0+(.48*(y1-y0)),y0+(.48*(y1-y0))+.035,.073,s.trim,[.72,.74,.74])}
    if(detail>1&&f>0&&!glazed&&profile.r>.32&&j%2===0&&bay>1.5){const a0=l+margin-.10,a1=r-margin+.10;face(a,P(a0,y0-.12,.02),P(a1,y0-.12,.02),P(a1,y0-.12,.28),P(a0,y0-.12,.28),[0,1,0],s.trim);F(a0,a1,y0-.12,y0+.05,.28,s.trim);F(a0,a1,y0+.34,y0+.40,.26,s.trim);for(let bar=a0+.13;bar<a1;bar+=.19)F(bar,Math.min(a1,bar+.025),y0+.04,y0+.34,.26,s.trim,[.55,.57,.56])}
   }
   // Street-facing sunshades, returns and rainwater pipes at close range.
   if(e===front&&detail>1&&e.d>3&&storey>2.1&&!profile.commercial&&['home','colony','retail'].includes(profile.style)){
    const head=top-.42,depth=profile.style==='colony'?.46:.32;
    const cap=(l,r,y,d)=>face(a,P(l,y,.02),P(r,y,.02),P(r,y,d),P(l,y,d),[0,1,0],s.trim,tint);
    cap(.18,e.d-.18,head,depth);
    F(.18,e.d-.18,head-.095,head,depth,s.trim,[.84,.8,.72]);
    face(a,P(.18,head-.095,depth),P(e.d-.18,head-.095,depth),P(e.d-.18,head-.095,.02),P(.18,head-.095,.02),[0,-1,0],s.trim,[.58,.56,.51]);
    for(const u of [.18,e.d-.18])face(a,P(u,head-.095,.02),P(u,head-.095,depth),P(u,head,depth),P(u,head,.02),[e.dx,0,e.dz],s.trim);
    F(.06,.14,bottom,top,.09,5,[.76,.8,.78]);
    for(const y of [bottom+.35,top-.28])F(.035,.165,y,y+.045,.10,5,[.35,.37,.38])
   }
   // Horizontal slab bands and lintels distinguish levels.
   F(0,e.d,top-.08,top,.075,s.trim,tint);
  }
  // Parapet with a cap, not a floating oversized roof.
  F(0,e.d,height,height+.23,.04,s.trim,tint);
  F(0,e.d,height+.21,height+.29,.09,s.roof);
  if(e===front&&profile.commercial&&e.d>2.2){
   const width=Math.min(9,e.d*.88),mid=e.d/2,yy=.2+storey*.83,canopy=Math.min(.54,storey*.25);
   face(a,P(mid-width/2,yy,.03),P(mid+width/2,yy,.03),P(mid+width/2,yy-.15,canopy),P(mid-width/2,yy-.15,canopy),[0,1,0],s.trim);
   F(mid-width/2,mid+width/2,yy-.28,yy-.14,canopy,profile.style==='retail'?2:3);
   if(bay>1.2)shops.push({x:P(mid,.2,canopy+.70)[0],z:P(mid,.2,canopy+.70)[2],name:profile.name||'Neighbourhood shop',yaw:Math.atan2(e.nx,e.nz),nx:e.nx,nz:e.nz});
  }
 }
 for(const [p,q,r] of triangles)roof(a,p,q,r,height,s.roof);
 if(detail>0&&profile.name&&front.d>1.25){
  const e=front,y=.2+storey*.80,off=profile.commercial?.60:.10,w=Math.min(e.d*.85,12),x=(e.p.x+e.q.x)/2+e.nx*off,z=(e.p.z+e.q.z)/2+e.nz*off;
  signs.push({name:profile.name,x,z,y,yaw:Math.atan2(e.nx,e.nz),sx:w,sy:Math.min(.7,storey*.24),sz:1,style:profile.style})
 }
 return {vertices:a,signs,shops,front,style:profile.style};
}
window.GKPArchitecture={info,layout,geometry,maps,material,styles,profiles,key};
})();
