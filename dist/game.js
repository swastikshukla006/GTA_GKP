'use strict';
(() => {
const $ = id => document.getElementById(id), canvas=$('world');
const gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('error').classList.remove('hidden')});canvas.addEventListener('webglcontextrestored',()=>location.reload());
const software=!gl, ctx3=software?canvas.getContext('2d'):null, primitives=new WeakMap();
if(software&&!ctx3){$('error').classList.remove('hidden');return;}
function primitive(a,v){if(!primitives.has(a))primitives.set(a,[]);primitives.get(a).push(v);}
const L=window.GKPLighting, A8=window.GKPArchitecture;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function program(v,f){const pg=gl.createProgram();gl.attachShader(pg,shader(gl.VERTEX_SHADER,v));gl.attachShader(pg,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));return pg}
function locations(pg,attrs,uniforms){return {pg,A:Object.fromEntries(attrs.map(k=>[k,gl.getAttribLocation(pg,'a'+k)])),U:Object.fromEntries(uniforms.map(k=>[k,gl.getUniformLocation(pg,'u'+k)]))}}
let main,instanced,instanceExt,instanceBuffer,shadowProgram,skyProgram,postProgram,screenBuffer,assetManager,shadowTarget,sceneTarget,urbanMaterial;const drawQueue=[];let assetRevision=0;
if(gl){const transforms=['VP','Translation','Yaw','Scale','Pivot','Spin'];main=locations(program(L.vs,L.fs(!!gl.getExtension('OES_standard_derivatives'))),['Position','Normal','Color','UV'],[...transforms,'LightVP','Eye','Fog','Day','Sun','Rain','Detail','View','Time','Base','Normal','MR','Shadow','ShadowTexel','Material','BaseFactor','Emissive','AlphaCutoff']);
 instanceExt=gl.getExtension('ANGLE_instanced_arrays');if(instanceExt){try{instanced=locations(program(L.instancedVS,L.fs(!!gl.getExtension('OES_standard_derivatives'))),['Position','Normal','Color','UV','Instance','InstanceScale'],Object.keys(main.U));instanceBuffer=gl.createBuffer()}catch(e){instanceExt=null;console.warn('Instancing disabled',e.message)}}
 shadowProgram=locations(program(L.shadowVS,L.shadowFS),['Position'],transforms);
 skyProgram=locations(program(L.screenVS,L.skyFS),['Position'],['Fog','Sun','Right','Up','Forward','Aspect','Fov','Day','Rain','Time']);
 postProgram=locations(program(L.screenVS,L.postFS),['Position'],['Scene','Pixel','Detail']);
 screenBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,screenBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enable(gl.DEPTH_TEST);gl.clearDepth(1);
 assetManager=window.GKPModels.create(gl,name=>{if(['building','street_lamp_01'].includes(name))assetRevision++});
 urbanMaterial=A8.material(gl);
}
function targetBuffer(w,h,old,filter){if(old&&old.w===w&&old.h===h)return old;if(old){gl.deleteTexture(old.tex);gl.deleteFramebuffer(old.fb);gl.deleteRenderbuffer(old.depth)}const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(!ok){gl.deleteTexture(tex);gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(depth);return null}return{w,h,tex,fb,depth}}
function ortho(r,n,f){return new Float32Array([1/r,0,0,0,0,1/r,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
function screen(p){for(const i of Object.values(main.A))if(i>=0)gl.disableVertexAttribArray(i);gl.bindBuffer(gl.ARRAY_BUFFER,screenBuffer);gl.enableVertexAttribArray(p.A.Position);gl.vertexAttribPointer(p.A.Position,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(p.A.Position)}
function bindTexture(unit,tex,loc){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc,unit)}
function renderCommand(p,cmd,material=false,batch=null){const {m,x,y,z,yaw,sx,sy,sz,spin,emissive}=cmd;const {A,U}=p;gl.bindBuffer(gl.ARRAY_BUFFER,m.b);const stride=m.stride||36;
 const attr=(id,count,offset)=>{if(id<0||id==null)return;gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,count,gl.FLOAT,false,stride,offset)};
 attr(A.Position,3,0);if(material){attr(A.Normal,3,12);attr(A.Color,3,24);if(m.uv)attr(A.UV,2,36);else if(A.UV>=0){gl.disableVertexAttribArray(A.UV);gl.vertexAttrib2f(A.UV,0,0)}
 const mat=m.material;bindTexture(0,mat?.base||assetManager.white,U.Base);bindTexture(1,mat?.normal||assetManager.flat,U.Normal);bindTexture(2,mat?.mr||assetManager.white,U.MR);gl.uniform4f(U.Material,mat?.rough??.72,mat?.metal??.0,mat?.normalStrength??0,mat?.urban?2:mat?1:0);gl.uniform4fv(U.BaseFactor,mat?.baseFactor||[1,1,1,1]);gl.uniform1f(U.Emissive,emissive||0);gl.uniform1f(U.AlphaCutoff,mat?.alpha||0);
 }
 gl.uniform3f(U.Translation,x,y,z);gl.uniform2f(U.Yaw,Math.cos(yaw),Math.sin(yaw));gl.uniform3f(U.Scale,sx,sy,sz);gl.uniform3fv(U.Pivot,m.pivot||[0,0,0]);gl.uniform2f(U.Spin,Math.cos(spin||0),Math.sin(spin||0));
 if(batch){const data=new Float32Array(batch.length*7);batch.forEach((c,i)=>data.set([c.x,c.y,c.z,c.yaw,c.sx,c.sy,c.sz],i*7));gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);for(const [at,n,offset] of [[A.Instance,4,0],[A.InstanceScale,3,16]]){gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,n,gl.FLOAT,false,28,offset);instanceExt.vertexAttribDivisorANGLE(at,1)}if(m.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);instanceExt.drawElementsInstancedANGLE(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,batch.length)}else instanceExt.drawArraysInstancedANGLE(gl.TRIANGLES,0,m.n,batch.length);for(const at of [A.Instance,A.InstanceScale]){instanceExt.vertexAttribDivisorANGLE(at,0);gl.disableVertexAttribArray(at)}}else if(m.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)}else gl.drawArrays(gl.TRIANGLES,0,m.n);
}
function visibleSphere(x,y,z,r){const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2];const m=vp,clip=[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[3]*x+m[7]*y+m[11]*z+m[15]];return clip[2]>-r&&Math.abs(clip[0])<clip[2]+r*2.4&&Math.abs(clip[1])<clip[2]+r*2.4}
function flush(w,h,aim,fog,day,rain,sun,quality,now){
 const size=quality.detail>=3?1536:quality.detail>=2?1024:quality.detail>=1?512:0;let lightVP=new Float32Array(16),hasShadow=false;
 if(size&&day>.15){shadowTarget=targetBuffer(size,size,shadowTarget,gl.NEAREST);if(shadowTarget){const center=[Math.round(player.x/2)*2,0,Math.round(player.z/2)*2],radius=quality.detail>=2?105:77,le=center.map((v,i)=>v+sun[i]*160);lightVP=multiply(ortho(radius,.1,340),look(le,center));gl.bindFramebuffer(gl.FRAMEBUFFER,shadowTarget.fb);gl.viewport(0,0,size,size);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);gl.useProgram(shadowProgram.pg);gl.uniformMatrix4fv(shadowProgram.U.VP,false,lightVP);for(const cmd of drawQueue){if(cmd.m===worldMesh||cmd.m===shadow||cmd.m===markerMesh||cmd.emissive)continue;const cx=cmd.m.center?.[0]??cmd.x,cz=cmd.m.center?.[1]??cmd.z;if(Math.hypot(cx-center[0],cz-center[2])<radius+(cmd.m.center?120:8))renderCommand(shadowProgram,cmd)}gl.disable(gl.POLYGON_OFFSET_FILL);hasShadow=true}}
 const post=quality.effects&&quality.detail>=1;sceneTarget=post?targetBuffer(w,h,sceneTarget,gl.LINEAR):sceneTarget;const usePost=post&&!!sceneTarget;gl.bindFramebuffer(gl.FRAMEBUFFER,usePost?sceneTarget.fb:null);gl.viewport(0,0,w,h);gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);gl.useProgram(skyProgram.pg);const forward=norm(aim.map((v,i)=>v-eye[i])),right=norm(cross(forward,[0,1,0])),up=cross(right,forward),su=skyProgram.U;
 gl.uniform3fv(su.Fog,fog);gl.uniform3fv(su.Sun,sun);gl.uniform3fv(su.Forward,forward);gl.uniform3fv(su.Right,right);gl.uniform3fv(su.Up,up);gl.uniform1f(su.Aspect,w/h);gl.uniform1f(su.Fov,Math.tan(Math.PI/(begun?6:6.4)));gl.uniform1f(su.Day,day);gl.uniform1f(su.Rain,rain);gl.uniform1f(su.Time,now*.001);screen(skyProgram);
 gl.enable(gl.DEPTH_TEST);
 function prepare(p){gl.useProgram(p.pg);const U=p.U;gl.uniformMatrix4fv(U.VP,false,vp);gl.uniformMatrix4fv(U.LightVP,false,lightVP);gl.uniform3fv(U.Eye,eye);gl.uniform3fv(U.Fog,fog);gl.uniform3fv(U.Sun,sun);gl.uniform1f(U.Day,day);gl.uniform1f(U.Rain,rain);gl.uniform1f(U.Detail,quality.detail);gl.uniform1f(U.View,quality.view);gl.uniform1f(U.Time,now*.001);gl.uniform1f(U.ShadowTexel,hasShadow?1/size:0);bindTexture(3,hasShadow?shadowTarget.tex:assetManager.white,U.Shadow)}
 prepare(main);const batches=new Map();for(const cmd of drawQueue){if(instanced&&instanceExt&&cmd.m.uv&&!cmd.m.wheel&&!cmd.emissive&&!cmd.spin){if(!batches.has(cmd.m))batches.set(cmd.m,[]);batches.get(cmd.m).push(cmd)}else renderCommand(main,cmd,true)}
 for(const group of batches.values())if(group.length===1)renderCommand(main,group[0],true);
 if(instanced&&[...batches.values()].some(g=>g.length>1)){prepare(instanced);for(const group of batches.values())if(group.length>1)renderCommand(instanced,group[0],true,group)}
 if(usePost){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.useProgram(postProgram.pg);bindTexture(0,sceneTarget.tex,postProgram.U.Scene);gl.uniform2f(postProgram.U.Pixel,1/w,1/h);gl.uniform1f(postProgram.U.Detail,quality.detail);screen(postProgram);gl.enable(gl.DEPTH_TEST)}
 drawQueue.length=0;
}
let seed=1847;function rng(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}const pick=a=>a[Math.floor(rng()*a.length)], clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
function rgb(h){h=h.replace('#','');return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]}
const colors=new Map();function c(v){if(Array.isArray(v))return v;if(!colors.has(v))colors.set(v,rgb(v));return colors.get(v)}
function tri(a,p,q,r,n,col){if(software){primitive(a,{kind:'tri',p:[p,q,r],n,col});return;}col=c(col);for(const v of [p,q,r])a.push(...v,...n,...col)}
function quad(a,p,q,r,s,n,col){tri(a,p,q,r,n,col);tri(a,p,r,s,n,col)}
function box(a,x,y,z,w,h,d,col){if(software){primitive(a,{kind:'box',x,y,z,w,h,d,col});return;}const l=x-w/2,r=x+w/2,b=y,t=y+h,f=z+d/2,k=z-d/2;quad(a,[l,b,f],[r,b,f],[r,t,f],[l,t,f],[0,0,1],col);quad(a,[r,b,k],[l,b,k],[l,t,k],[r,t,k],[0,0,-1],col);quad(a,[l,b,k],[l,b,f],[l,t,f],[l,t,k],[-1,0,0],col);quad(a,[r,b,f],[r,b,k],[r,t,k],[r,t,f],[1,0,0],col);quad(a,[l,t,f],[r,t,f],[r,t,k],[l,t,k],[0,1,0],col);quad(a,[l,b,k],[r,b,k],[r,b,f],[l,b,f],[0,-1,0],col)}
function cylinder(a,x,y,z,r,h,col,sides=10,r2=r){if(software){primitive(a,{kind:'cyl',x,y,z,r,h,r2,col,w:r*2,d:r*2});return;}for(let i=0;i<sides;i++){const a1=i*TAU/sides,a2=(i+1)*TAU/sides,p=[x+Math.cos(a1)*r,y,z+Math.sin(a1)*r],q=[x+Math.cos(a2)*r,y,z+Math.sin(a2)*r],r1=[x+Math.cos(a2)*r2,y+h,z+Math.sin(a2)*r2],s=[x+Math.cos(a1)*r2,y+h,z+Math.sin(a1)*r2];quad(a,p,q,r1,s,[Math.cos((a1+a2)/2),.15,Math.sin((a1+a2)/2)],col);tri(a,[x,y+h,z],s,r1,[0,1,0],col)}}
function roof(a,x,y,z,w,d,h,col){if(software){primitive(a,{kind:'roof',x,y,z,w,d,h,col});return;}const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2;quad(a,[l,y,f],[r,y,f],[r,y+h,z],[l,y+h,z],[0,.8,.6],col);quad(a,[r,y,b],[l,y,b],[l,y+h,z],[r,y+h,z],[0,.8,-.6],col);tri(a,[l,y,b],[l,y,f],[l,y+h,z],[-1,0,0],col);tri(a,[r,y,f],[r,y,b],[r,y+h,z],[1,0,0],col)}
function mesh(a,terrain=false){if(software)return {shapes:primitives.get(a)||[]};const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);if(terrain&&GEO?.dem)for(let i=0;i<a.length;i+=9)a[i+1]+=terrainHeight(a[i],a[i+2]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return {b,n:a.length/9}}
function draw(m,x=0,y=0,z=0,yaw=0,sx=1,sy=sx,sz=sx,spin=0,emissive=0){if(!m.staticWorld&&!activeInterior)y+=terrainHeight(x,z);if(software){soft.glow=emissive;softwareDraw(m,x,y,z,yaw,sx,sy,sz);return}drawQueue.push({m,x,y,z,yaw,sx,sy,sz,spin,emissive})}
function drawAsset(name,x,y,z,yaw,sx=1,sy=sx,sz=sx,spin=0){if(!assetManager)return false;const models=assetManager.get(name);if(!models)return false;for(const m of models)draw(m,x,y,z,yaw,sx,sy,sz,m.wheel?spin:0);return true}
function drawAssetSized(name,x,y,z,yaw,w,h,d,pose=null){if(!assetManager||!assetManager.manifest[name])return false;const m=assetManager.manifest[name],models=assetManager.get(name);if(!models||!m.size.every(v=>v>0))return false;const chosen=m.poses?models.filter(q=>q.pose===(pose||'idle0')):models;if(!chosen.length)return false;for(const q of chosen)draw(q,x,y,z,yaw,w/m.size[0],h/m.size[1],d/m.size[2]);return true}
let libraryVisible=0;
function drawLibrary(id,x,y,z,yaw,w,h,d,distance,detail){if(software)return false;const name=window.GKPLibraryScene.model(id,distance,detail);if(!name)return false;let ok=drawAssetSized(name,x,y,z,yaw,w,h,d);if(!ok&&name.endsWith('_l1')&&assetManager.manifest[name.replace(/_l1$/,'_l2')])ok=drawAssetSized(name.replace(/_l1$/,'_l2'),x,y,z,yaw,w,h,d);if(ok)libraryVisible++;return ok}
let libraryTreeFallback=null;
function treeFallback(){if(!libraryTreeFallback){const a=[];cylinder(a,0,.01,0,.15,2.8,'#74654e',6);ellipsoid(a,0,3.2,0,1.58,1.75,1.58,'#637f43',3,7);libraryTreeFallback=mesh(a)}return libraryTreeFallback}


function norm(a){const l=Math.hypot(...a)||1;return a.map(x=>x/l)}function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function look(eye,target){const z=norm(eye.map((v,i)=>v-target[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function perspective(fov,a,n,f){const k=1/Math.tan(fov/2);return new Float32Array([k/a,0,0,0,0,k,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
function multiply(a,b){const r=new Float32Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[col*4+row]+=a[k*4+row]*b[col*4+k];return r}
let vp,eye=[0,0,0];
const Scale=window.GKPWorldScale,GEO=Scale.normalize(window.GU_GEO);if(GEO?.roads?.length){const credit=document.createElement('a');credit.href='assets/ATTRIBUTION.txt';credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent=GEO.meta?.google?'© OpenStreetMap · Google Open Buildings (2023)':'© OpenStreetMap contributors';credit.className='map-source-credit';document.body.append(credit)}
const CITY=window.GU_CITY, WORLD_SCALE=CITY.scale, bounds=CITY.radius/WORLD_SCALE, CHUNK=Scale.core.chunk;
function terrainHeight(x,z){const d=GEO?.dem;if(!d)return 0;const u=clamp((x-d.start)/d.step,0,d.size-1.001),v=clamp((z-d.start)/d.step,0,d.size-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*d.size+i;return mix(mix(d.values[k],d.values[k+1],a),mix(d.values[k+d.size],d.values[k+d.size+1],a),b)}
function geo(lat,lon){return {x:(lon-CITY.origin[1])*111320*Math.cos(CITY.origin[0]*Math.PI/180)/WORLD_SCALE,z:(CITY.origin[0]-lat)*111320/WORLD_SCALE}}
const landmarks=CITY.locations.map(([id,name,lat,lon,kind,accuracy])=>({...geo(lat,lon),id,name,kind,accuracy,y:kind==='station'||kind==='temple'?17:kind==='hospital'?14:7})).filter(l=>Math.hypot(l.x,l.z)<=bounds);
if(GEO?.pois){for(const [i,p] of GEO.pois.entries()){if(i>=180)break;const [name,loc,kind]=p;const safe=String(name).replace(/[<>&"']/g,' ').trim().slice(0,85);if(!safe||!Array.isArray(loc)||!loc.every(Number.isFinite)||Math.hypot(...loc)>bounds||landmarks.some(l=>l.name.toLowerCase()===safe.toLowerCase()||Math.hypot(l.x-loc[0],l.z-loc[1])<8&&l.kind===kind))continue;landmarks.push({id:'osm'+i,name:safe,x:loc[0],z:loc[1],kind:/hotel|guest house/i.test(safe)?'hotel':/cafe|restaurant|coffee|dhaba/i.test(safe)?'restaurant':/bank|atm/i.test(safe)?'bank':/mandir|temple/i.test(safe)?'temple':kind,accuracy:'OSM mapped point',y:6})}}
if(GEO?.landcover)for(const [idx,l] of GEO.landcover.entries()){if(l[0]!=='park'||l[1].length<3)continue;const pts=l[1],x=pts.reduce((a,p)=>a+p[0],0)/pts.length,z=pts.reduce((a,p)=>a+p[1],0)/pts.length;if(Math.hypot(x,z)>bounds||landmarks.some(p=>['park','stadium','zoo'].includes(p.kind)&&Math.hypot(x-p.x,z-p.z)<90))continue;landmarks.push({id:'park'+idx,name:'Mapped public park',kind:'park',x,z,accuracy:'OSM park polygon centroid',y:3})}
const places=Object.fromEntries(landmarks.map(l=>[l.id,l]));
const lake=CITY.lake.map(([lat,lon])=>geo(lat,lon));
function insidePoly(x,z,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes}
const mappedWater=(GEO?.landcover||[]).filter(v=>['water','wetland'].includes(v[0])).map(v=>({p:v[1].map(([x,z])=>({x,z})),minX:Math.min(...v[1].map(p=>p[0])),maxX:Math.max(...v[1].map(p=>p[0])),minZ:Math.min(...v[1].map(p=>p[1])),maxZ:Math.max(...v[1].map(p=>p[1]))}));function water(x,z){return mappedWater.length?mappedWater.some(v=>x>=v.minX&&x<=v.maxX&&z>=v.minZ&&z<=v.maxZ&&insidePoly(x,z,v.p)):insidePoly(x,z,lake)}
function roadDistance(x,z,r){const dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,t=clamp(((x-r.a.x)*dx+(z-r.a.z)*dz)/(r.len*r.len),0,1);return Math.hypot(x-r.a.x-t*dx,z-r.a.z-t*dz)}
let world=[],obstacles=[],activeObstacles=obstacles,chunkProps=[],chunkLights=[],urbanData=[],chunkShops=[],architectureLOD=0;
const roads=[],nodes=new Map(),roadBuckets=new Map(),roadSpatial=new Map(),chunks=new Map(),obstacleBuckets=new Map();
function chunkKey(i,j){return i+','+j}
function bucketAt(x,z){return chunkKey(Math.floor(x/CHUNK),Math.floor(z/CHUNK))}
function nearbyBuckets(x,z,range){const out=[];for(let i=Math.floor((x-range)/CHUNK);i<=Math.floor((x+range)/CHUNK);i++)for(let j=Math.floor((z-range)/CHUNK);j<=Math.floor((z+range)/CHUNK);j++)out.push(chunkKey(i,j));return out}
function node(p){const key=p.id||'n'+Math.round(p.x*(GEO?100:10))+','+Math.round(p.z*(GEO?100:10));if(!nodes.has(key))nodes.set(key,{...p,key,edges:[]});return nodes.get(key)}
function addRoad(a,b,width,name,major=false,info={}){if(!a||!b)return;const len=Math.hypot(b.x-a.x,b.z-a.z);if(len<(GEO?.roads?.length ? .008 : 5))return;
 // Preserve the lake, with connecting streets skirting the water rather than cutting through it.
 if(!GEO&&[0,.2,.4,.6,.8,1].some(t=>water(mix(a.x,b.x,t),mix(a.z,b.z,t))))return;
 if(Math.hypot(a.x,a.z)>bounds+10||Math.hypot(b.x,b.z)>bounds+10)return;
 a=node(a);b=node(b);const r={a,b,len,width,name,major,oneway:info.oneway||0,bridge:!!info.bridge,tunnel:!!info.tunnel,highway:info.highway||'',access:info.access,motor_vehicle:info.motor_vehicle,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len};
 roads.push(r);a.edges.push(r);b.edges.push(r);
 // Fine index prevents repeated scans of thousands of road segments around dense blocks.
 const steps2=Math.ceil(len/24);for(let i=0;i<steps2;i++){const x=mix(a.x,b.x,(i+.5)/steps2),z=mix(a.z,b.z,(i+.5)/steps2);for(let ix=Math.floor((x-20)/24);ix<=Math.floor((x+20)/24);ix++)for(let iz=Math.floor((z-20)/24);iz<=Math.floor((z+20)/24);iz++){const k=ix+','+iz;if(!roadSpatial.has(k))roadSpatial.set(k,new Set());roadSpatial.get(k).add(r)}}
 // Split long roads into spatial buckets for renderer and collision queries.
 const steps=Math.ceil(len/(CHUNK*.65));for(let i=0;i<steps;i++){const p={x:mix(a.x,b.x,(i+.5)/steps),z:mix(a.z,b.z,(i+.5)/steps)};for(const k of nearbyBuckets(p.x,p.z,CHUNK*.48)){if(!roadBuckets.has(k))roadBuckets.set(k,new Set());roadBuckets.get(k).add(r)}}
}
if(!GEO?.roads?.length){for(const [name,...ids] of CITY.roads){for(let i=1;i<ids.length;i++)addRoad(places[ids[i-1]],places[ids[i]],i===1?17:15,name,true)}
// Jittered local-street graph connects the areas between public geographic anchors.
const lattice=new Map();const grid=700;for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){const x=i*grid+Math.sin(i*7+j*2.7)*22,z=j*grid+Math.sin(j*8+i*3.1)*19;if(Math.hypot(x,z)<bounds-8&&!water(x,z)){const p=node({x,z,id:'grid:'+i+','+j});lattice.set(i+','+j,p)}}
for(const [k,a] of lattice){const [i,j]=k.split(',').map(Number);for(const b of [lattice.get((i+1)+','+j),lattice.get(i+','+(j+1))])if(b)addRoad(a,b,Math.hypot(a.x+200,a.z)<700?9.5:7.5,'Local street')}
for(const l of landmarks){let nearest=[...lattice.values()].sort((a,b)=>Math.hypot(a.x-l.x,a.z-l.z)-Math.hypot(b.x-l.x,b.z-l.z));for(const p of nearest.slice(0,3)){addRoad(l,p,10,'Neighborhood connector');if(node(l).edges.length>=4)break}}
}else{
for(const [name,width,major,poly,info] of GEO.roads)for(let i=1;i<poly.length;i++){const a={x:poly[i-1][0],z:poly[i-1][1]},b={x:poly[i][0],z:poly[i][1]};addRoad(a,b,width,name,major,info)}
// Destinations snap to mapped streets; no invented landmark road shortcuts.
}
Scale.gradeRoads(roads);
const flyoverRoads=roads.filter(r=>r.bridge&&r.name==='Mohaddipur Flyover'),underpassRoads=roads.filter(r=>r.tunnel&&Math.min(r.gradeA,r.gradeB)<-2),cutRoads=roads.filter(r=>Math.min(r.gradeA,r.gradeB)<-.1);
const underCut=cutRoads.length?{minX:Math.min(...cutRoads.flatMap(r=>[r.a.x-r.width/2-2,r.b.x-r.width/2-2])),maxX:Math.max(...cutRoads.flatMap(r=>[r.a.x+r.width/2+2,r.b.x+r.width/2+2])),minZ:Math.min(...cutRoads.flatMap(r=>[r.a.z-r.width/2-2,r.b.z-r.width/2-2])),maxZ:Math.max(...cutRoads.flatMap(r=>[r.a.z+r.width/2+2,r.b.z+r.width/2+2]))}:null;
function roadLevel(r,x,z){return Scale.roadHeight(r,(x-r.a.x)*r.dx+(z-r.a.z)*r.dz)}
function surfaceLevel(x,z,previous=0){const list=roadSpatial.get(Math.floor(x/24)+','+Math.floor(z/24));if(!list)return 0;let best=Infinity,y=0;for(const r of list){const d=roadDistance(x,z,r);if(d>r.width/2+.4)continue;const h=roadLevel(r,x,z),score=d+Math.abs(h-previous)*2.3;if(score<best){best=score;y=h}}return Math.abs(y-previous)>1.4&&Math.abs(previous)<1?0:y}
const marketSites=[];if(flyoverRoads.length){const types=['produce','chai','samosa','cycle','cobbler','paan','iron','golgappa'];for(const r of flyoverRoads){for(let t=5;t<r.len&&marketSites.length<80;t+=9){for(const side of [-1,1]){const off=side*r.width*.38,x=r.a.x+r.dx*t-r.dz*off,z=r.a.z+r.dz*t+r.dx*off;if(marketSites.some(v=>Math.hypot(v.x-x,v.z-z)<7))continue;const n=marketSites.length;marketSites.push({x,z,yaw:Math.atan2(r.dz*side,-r.dx*side),id:'charphatak:'+n,type:types[n%types.length],place:'charphatak',location:'Char Phatak under-bridge market',radius:1.75,seed:(n%7+1)/8,zone:'market',area:'moh',underbridge:true});if(marketSites.length>=80)break}}}
 const m=marketSites[Math.floor(marketSites.length/2)];if(m){const p={id:'charphatak',name:'Char Phatak under-bridge market',x:m.x+Math.sin(m.yaw)*4,z:m.z+Math.cos(m.yaw)*4,kind:'market',accuracy:'Verified market corridor; simulated stall layout',y:2.7};landmarks.push(p);places[p.id]=p}}
if(underpassRoads.length){const r=underpassRoads[0],p={id:'kauwaunderpass',name:'Kauwa Bagh underpass',x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2,kind:'junction',accuracy:'Mapped tunnel; estimated elevation',y:2};landmarks.push(p);places[p.id]=p}
function roadNear(x,z){let list=roadSpatial.get(Math.floor(x/24)+','+Math.floor(z/24))||roadBuckets.get(bucketAt(x,z));let best=null,d=Infinity;if(list)for(const r of list){const v=roadDistance(x,z,r)-r.width/2;if(v<d){d=v;best=r}}return {r:best,d}}
const districtColors={market:'#d8b995',district:'#c1b5a2',hospital:'#e2ddd0',campus:'#d5bd92',park:'#85a16b',forest:'#638656',zoo:'#83a365',terminal:'#b6bba9'};
function nearestPlace(x,z){let answer=landmarks[0],d=Infinity;for(const l of landmarks){const dd=(l.x-x)**2+(l.z-z)**2;if(dd<d){d=dd;answer=l}}return answer}
function strip(a,b,width,y,col){const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,px=-dz/len*width/2,pz=dx/len*width/2;quad(world,[a.x+px,y,a.z+pz],[b.x+px,y,b.z+pz],[b.x-px,y,b.z-pz],[a.x-px,y,a.z-pz],[0,1,0],col)}
function flatRoadSection(r,from,to){const a={x:r.a.x+r.dx*from,z:r.a.z+r.dz*from},b={x:r.a.x+r.dx*to,z:r.a.z+r.dz*to};if(r.tunnel)return;strip(a,b,r.width+(GEO?.roads?.length?.65:2.8),.09,'#bab3a0');strip(a,b,r.width,.12,r.major?'#414747':'#545655');if(r.major){for(const side of [-1,1]){const edge=side*(r.width/2+.20);strip({x:a.x-r.dz*edge,z:a.z+r.dx*edge},{x:b.x-r.dz*edge,z:b.z+r.dx*edge},.08,.128,'#777a70');const off=side*(r.width/2-.28);strip({x:a.x-r.dz*off,z:a.z+r.dx*off},{x:b.x-r.dz*off,z:b.z+r.dx*off},.10,.145,'#c9c5b3');}for(let t=Math.ceil(from/12)*12;t+5<to;t+=12){strip({x:r.a.x+r.dx*t,z:r.a.z+r.dz*t},{x:r.a.x+r.dx*(t+5),z:r.a.z+r.dz*(t+5)},.18,.14,'#e9dbb6')}}}
function roadSection(r,from,to){const at=t=>({x:r.a.x+r.dx*t,z:r.a.z+r.dz*t,y:Scale.roadHeight(r,t)}),a=at(from),b=at(to),h=Math.max(Math.abs(a.y),Math.abs(b.y));if(!h&&!r.tunnel)return flatRoadSection(r,from,to);
 const p=(o,off,y)=>[o.x-r.dz*off,o.y+y,o.z+r.dx*off],w=r.width/2;
 quad(world,p(a,-w,.12),p(b,-w,.12),p(b,w,.12),p(a,w,.12),[0,1,0],'#44484b');
 for(const side of [-1,1]){let o=side*w,wall=a.y<-.1||b.y<-.1?3.5:r.tunnel?4.4:1.1;quad(world,p(a,o,-.35),p(b,o,-.35),p(b,o,wall),p(a,o,wall),[r.dz*side,0,-r.dx*side],'#95948b');quad(world,p(a,o-side*.26,wall),p(b,o-side*.26,wall),p(b,o+side*.24,wall),p(a,o+side*.24,wall),[0,1,0],'#d0cbbb')}
 if(r.bridge&&Math.min(a.y,b.y)>1.6){for(let t=Math.ceil(from/22)*22;t<to;t+=22){const q=at(t);if(q.y>1.6){box(world,q.x,0,q.z,1.25,q.y-.4,1.25,'#9b9990');box(world,q.x,q.y-.55,q.z,2.6,.48,2.0,'#aca99f')}}}
 if(r.tunnel&&h<.1)quad(world,p(a,-w,4.4),p(b,-w,4.4),p(b,w,4.4),p(a,w,4.4),[0,-1,0],'#777b78');
 if(r.major)for(let t=Math.ceil(from/12)*12;t+5<to;t+=12){const a=at(t),b=at(t+5);quad(world,p(a,-.09,.145),p(b,-.09,.145),p(b,.09,.145),p(a,.09,.145),[0,1,0],'#e9dbb6')}
}
function groundPolygon(poly,y,col){const mid=poly.reduce((a,p)=>({x:a.x+p.x/poly.length,z:a.z+p.z/poly.length}),{x:0,z:0});for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];tri(world,[mid.x,y,mid.z],[p.x,y,p.z],[q.x,y,q.z],[0,1,0],col)}}
// Entire circular region: green open land under an original, stylized lake and broad urban textures.
const edge=bounds+350;function groundArea(x0,z0,x1,z1,y=0){if(x1>x0&&z1>z0)box(world,(x0+x1)/2,y-.7,(z0+z1)/2,x1-x0,.7,z1-z0,'#97a479')}
if(underCut){const u=underCut;groundArea(-edge,-edge,u.minX,edge);groundArea(u.maxX,-edge,edge,edge);groundArea(u.minX,-edge,u.maxX,u.minZ);groundArea(u.minX,u.maxZ,u.maxX,edge);const step=3;
 for(let z=u.minZ;z<u.maxZ;z+=step){const z1=Math.min(z+step,u.maxZ);let start=u.minX,last=null;for(let x=u.minX;x<u.maxX;x+=step){const cut=cutRoads.some(r=>roadDistance(x+step/2,z+step/2,r)<r.width/2+1&&roadLevel(r,x+step/2,z+step/2)<-.18),level=cut?-4:0;if(last===null)last=level;if(level!==last){groundArea(start,z,x,z1,last);start=x;last=level}}groundArea(start,z,u.maxX,z1,last)}
}else groundArea(-edge,-edge,edge,edge);
if(!mappedWater.length)groundPolygon(lake,.065,'#568d98');
for(let k=0;k<120;k++){const x=150+(rng()-.5)*450,z=285+(rng()-.5)*500;if(water(x,z))box(world,x,.07,z,4+rng()*9,.004,.15,'#8eb6b4')}
const worldMesh=mesh(world,true);worldMesh.staticWorld=true;world=[];
const railway=['domingarh','station','railcol','kauwa','bichhiya','cantt','nanda'].map(id=>places[id]).filter(Boolean);
function railSeg(a,b){const len=Math.hypot(a.x-b.x,a.z-b.z);return len>.1?{a,b,len,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len}:null}
const railSegments=[];if(GEO?.rails?.length){for(const line of GEO.rails)for(let j=1;j<line.length;j++){const a={x:line[j-1][0],z:line[j-1][1]},b={x:line[j][0],z:line[j][1]},r=railSeg(a,b);if(r&&Math.hypot(a.x,a.z)<bounds+50&&Math.hypot(b.x,b.z)<bounds+50)railSegments.push(r)}}else for(let i=1;i<railway.length;i++){const r=railSeg(railway[i-1],railway[i]);if(r)railSegments.push(r)}
function connectedRail(){if(!GEO?.rails?.length)return railSegments;const key=p=>Math.round(p.x*10)+','+Math.round(p.z*10),adj=new Map();for(const r of railSegments)for(const p of [r.a,r.b]){const k=key(p);if(!adj.has(k))adj.set(k,[]);adj.get(k).push(r)}if(!railSegments.length)return[];const station=places.station||places.moh,near=railSegments.reduce((a,b)=>Math.hypot(b.a.x-station.x,b.a.z-station.z)<Math.hypot(a.a.x-station.x,a.a.z-station.z)?b:a),used=new Set([near]);function walk(start,prev){let out=[],p=start,heading=prev;while(out.length<3500){const options=(adj.get(key(p))||[]).filter(r=>!used.has(r));if(!options.length)break;const opts=options.map(r=>({r,q:key(r.a)===key(p)?r.b:r.a}));opts.sort((a,b)=>{const ra=railSeg(p,a.q),rb=railSeg(p,b.q);return (rb?.dx||0)*heading[0]+(rb?.dz||0)*heading[1]-(ra?.dx||0)*heading[0]-(ra?.dz||0)*heading[1]});const {r,q}=opts[0],seg=railSeg(p,q);used.add(r);if(!seg)break;out.push(seg);heading=[seg.dx,seg.dz];p=q}return out}const before=walk(near.a,[-near.dx,-near.dz]).reverse().map(r=>railSeg(r.b,r.a)),after=walk(near.b,[near.dx,near.dz]);return[...before,near,...after]}
const trainRoute=connectedRail(),trainLength=trainRoute.reduce((n,r)=>n+r.len,0),crossings=(GEO?.crossings||[]).map(([x,z])=>({x,z}));function trainPositions(){return Scale.consist(trainLength,jeeva.absoluteMinute()*12+90).map(({distance,reverse})=>{let d=distance;for(const r of trainRoute){if(d<=r.len+.00001)return{x:r.a.x+r.dx*d,z:r.a.z+r.dz*d,yaw:Math.atan2(r.dx,r.dz)+(reverse?Math.PI:0),reverse};d-=r.len}return null}).filter(Boolean)}
let activeTrain=[],activeCrossings=new Set();
function trainBlocks(c){return activeCrossings.has(c)}
function railSection(i,j){for(const r of railSegments){for(let a=0;a<r.len;a+=40){const b=Math.min(r.len,a+40),mx=r.a.x+r.dx*(a+b)/2,mz=r.a.z+r.dz*(a+b)/2;if(Math.floor(mx/CHUNK)!==i||Math.floor(mz/CHUNK)!==j)continue;
 const p={x:r.a.x+r.dx*a,z:r.a.z+r.dz*a},q={x:r.a.x+r.dx*b,z:r.a.z+r.dz*b};strip(p,q,3.6,.155,'#937d62');for(const side of [-1,1]){const u={x:p.x+r.dz*side*.7,z:p.z-r.dx*side*.7},v={x:q.x+r.dz*side*.7,z:q.z-r.dx*side*.7};strip(u,v,.15,.185,'#626c6c')}for(let t=a+2;t<b;t+=4){const x=r.a.x+r.dx*t,z=r.a.z+r.dz*t;strip({x:x-r.dz*1.4,z:z+r.dx*1.4},{x:x+r.dz*1.4,z:z-r.dx*1.4},.28,.17,'#625a4a')}}}}

function openLot(x,z,r=2){return !water(x,z)&&roadNear(x,z).d>r*.65&&!activeObstacles.some(o=>Math.abs(o.x-x)<o.w/2+r&&Math.abs(o.z-z)<o.d/2+r)}
function splitRoadGeometry(i,j){const lowX=i*CHUNK,lowZ=j*CHUNK,highX=lowX+CHUNK,highZ=lowZ+CHUNK;const k=chunkKey(i,j);const list=roadBuckets.get(k);if(!list)return;
 if(GEO){const done=new Set();for(const r of list)if(r.major)for(const n of [r.a,r.b]){if(done.has(n.key)||n.edges.length<2||bucketAt(n.x,n.z)!==k)continue;done.add(n.key);const radius=Math.max(...n.edges.map(e=>e.width))*.5;for(let j=0;j<8;j++){const a=j*TAU/8,b=(j+1)*TAU/8;tri(world,[n.x,.123,n.z],[n.x+Math.cos(a)*radius,.123,n.z+Math.sin(a)*radius],[n.x+Math.cos(b)*radius,.123,n.z+Math.sin(b)*radius],[0,1,0],'#414747')}}}
 for(const r of list){ // render each road in contiguous 50-unit pieces, assigning each to one chunk.
 for(let a=0;a<r.len;a+=50){const b=Math.min(r.len,a+50),mx=r.a.x+r.dx*(a+b)/2,mz=r.a.z+r.dz*(a+b)/2;if(mx>=lowX&&mx<highX&&mz>=lowZ&&mz<highZ){roadSection(r,a,b);if(r.major&&(!GEO||r.len>16)&&rng()>.6){const lx=mx-r.dz*(r.width/2+1.7),lz=mz+r.dx*(r.width/2+1.7);if(roadNear(lx,lz).d>.5){lamp(lx,lz);if(!GEO&&rng()>.67){const ox=lx+r.dx*3,oz=lz+r.dz*3;cylinder(world,ox,.1,oz,.14,7.2,'#777d77',6);box(world,ox,6.7,oz,1.25,.12,.15,'#6b706a');for(const side of [-1,1])box(world,ox+side*.45,6.83,oz,.15,.22,.15,'#4b5555');if(!software)chunkProps.push({name:'utility_box_01',x:ox+.8,z:oz+.8,y:.12,yaw:Math.atan2(r.dx,r.dz),sx:1.4,sy:1.4,sz:1.4});for(let k=0;k<5;k++){const t=k/5,nt=(k+1)/5;for(const side of [-1,1]){const yy=6.8-Math.sin(t*Math.PI)*.5,ny=6.8-Math.sin(nt*Math.PI)*.5;const xx=ox+r.dx*Math.min(50,r.len)*t-r.dz*side*.43,zz=oz+r.dz*Math.min(50,r.len)*t+r.dx*side*.43,ex=ox+r.dx*Math.min(50,r.len)*nt-r.dz*side*.43,ez=oz+r.dz*Math.min(50,r.len)*nt+r.dx*side*.43;quad(world,[xx,yy,zz],[ex,ny,ez],[ex,ny+.045,ez],[xx,yy+.045,zz],[0,0,1],'#3b3731')}}}}}}}}
}
function placeModel(l){
 // Buildings offset from the public map pin: these are not faithful floor plans.
 const angle=(l.x+l.z)*.03,ox=Math.cos(angle)*28,oz=Math.sin(angle)*28;
 let x=l.x+ox,z=l.z+oz; if(water(x,z)||roadNear(x,z).d<7){x=l.x-ox;z=l.z-oz}if(water(x,z))return;
 if(l.kind==='junction'||l.kind==='district')return;
 if(l.kind==='station'){box(world,x,.14,z,39,.1,25,'#c7b89c');building(x,z,37,15,7,false,'#d4b58b');roof(world,x,7.4,z,39,17,3.1,'#9a6051');box(world,x,7.65,z,8,5,8,'#d1b58c');roof(world,x,12.65,z,9,9,2.3,'#985b4a');for(let k=-16;k<=16;k+=8)box(world,x+k,.2,z+9,.45,4,.45,'#cbbd9a');box(world,x,4.35,z+9,37,.35,3,'#8f5e4d')}
 else if(l.kind==='temple'){box(world,x,.2,z,32,.7,25,'#d7c9ae');box(world,x,.9,z,16,5.2,16,'#ebd5a7');obstacle(x,z,16,16);for(let k=0;k<5;k++)cylinder(world,x,6+k*1.65,z,7.4-k*1.1,1.65,'#e2bd7f',8,6.1-k*1.1);cylinder(world,x,14.25,z,.5,2.8,'#d9953e',6,.10);box(world,x,2,z+9,8,1,5,'#cdb98d')}
 else if(l.kind==='hospital'||l.kind==='campus'){building(x,z,27,18,12,false,l.kind==='hospital'?'#d6ded8':'#d1b18b');box(world,x,3.2,z+9.2,13,1.2,.25,'#427f8a');box(world,x,0.15,z+11,9,.1,5,'#d8d2bd');if(l.kind==='hospital'){box(world,x,9,z+9.1,2.8,.8,.2,'#b15a4e');box(world,x,8,z+9.1,.8,2.8,.2,'#b15a4e')}}
 else if(l.kind==='mall'){building(x,z,30,20,9,true,'#b8b8ae');box(world,x,3.9,z+10.2,25,3.8,.15,'#527b85');box(world,x,8.8,z+10.4,32,1.25,.7,'#d5ae77');for(let i=-2;i<=2;i++)box(world,x+i*4,.2,z+12,.5,3.7,.5,'#aab4af')}
 else if(l.kind==='school'){building(x,z,29,13,6,false,'#d9b68a');box(world,x,6.4,z,30,.4,14,'#b7664e');box(world,x,.04,z+19,31,.04,16,'#8eac65');box(world,x,3.2,z+6.7,17,.8,.18,'#7b4f46');cylinder(world,x-13,.1,z+12,.12,7.5,'#969c8d',6)}
 else if(l.kind==='planetarium'){cylinder(world,x,.2,z,10,4.8,'#d4b78a',14);for(let k=0;k<6;k++)cylinder(world,x,5+k*.75,z,Math.cos(k/6*Math.PI/2)*10,.75,'#628994',14,Math.cos((k+1)/6*Math.PI/2)*10);obstacle(x,z,18,18)}
 else if(l.kind==='park'||l.kind==='zoo'||l.kind==='forest'){const sz=l.kind==='zoo'?66:42;box(world,x,.05,z,sz,.035,sz,'#799860');for(let k=0;k<18;k++){const tx=x+(rng()-.5)*sz,tz=z+(rng()-.5)*sz;if(!water(tx,tz)&&roadNear(tx,tz).d>2)tree(tx,tz,.9+rng()*.45)}if(l.kind==='zoo'){box(world,x-5,.2,z+12,1.5,7,2,'#b69c73');box(world,x+5,.2,z+12,1.5,7,2,'#b69c73');box(world,x,6.5,z+12,11,1.6,2,'#6d8153')}else if(l.kind==='park')for(let k=-1;k<=1;k++)bench(x+k*5,z)}
 else if(l.kind==='stadium'){box(world,x,.03,z,54,.05,36,'#6b9759');box(world,x,.2,z-18,54,3,4,'#b9b8a5');box(world,x,.2,z+18,54,3,4,'#b9b8a5')}
 else if(l.kind==='terminal'){building(x,z,41,17,7,false,'#d5d6cb');box(world,x,7.4,z,43,.45,20,'#637e87');box(world,x,3,z+8.6,34,2.3,.07,'#577680')}
 else if(l.kind==='heritage'){building(x,z,22,15,7,true,'#cab286');for(let k=-1;k<=1;k++){cylinder(world,x+k*8,7.4,z+4,1.3,2.2,'#d5b176',8,.3)}}
 else if(l.kind==='market'){for(let k=-2;k<=2;k++){let tx=x+k*4.2;if(roadNear(tx,z).d>2&&!water(tx,z))stall(tx,z)}}
}
const mappedBuildings=new Map(),mappedCover=new Map();
let registeredBuildings=0,namedBuildings=0;
if(GEO){for(const [h,points,name,mapped] of GEO.buildings||[]){const poly=points.map(([x,z])=>({x,z}));const cx=poly.reduce((a,p)=>a+p.x,0)/poly.length,cz=poly.reduce((a,p)=>a+p.z,0)/poly.length,k=bucketAt(cx,cz);if(!mappedBuildings.has(k))mappedBuildings.set(k,[]);const b={h,poly,cx,cz,name,mapped};if(A8.profiles.has(A8.key(poly)))registeredBuildings++;if(name)namedBuildings++;mappedBuildings.get(k).push(b)}
for(const [kind,points] of GEO.landcover||[]){const poly=points.map(([x,z])=>({x,z})),cx=poly.reduce((a,p)=>a+p.x,0)/poly.length,cz=poly.reduce((a,p)=>a+p.z,0)/poly.length,k=bucketAt(cx,cz);if(!mappedCover.has(k))mappedCover.set(k,[]);mappedCover.get(k).push({kind,poly})}}
// Spatial ecosystem uses all source footprints, including across chunk boundaries.
const habitat=GEO?.buildings?.length?window.GKPEcosystem.create({buildings:[...mappedBuildings.values()].flat(),cover:GEO.landcover,rails:railSegments,ways:GEO.roads,pois:landmarks,roadNear,bounds,chunk:CHUNK}):null;
const Street=window.GKPStreet,streetPlans=new Map();
function* planStreetSteps(i,j){if(!habitat||!Street)return null;const k=chunkKey(i,j);if(streetPlans.has(k))return streetPlans.get(k);const plan=yield* Street.planSteps({i,j,chunk:CHUNK,roads:roadBuckets.get(k)||[],clear:habitat.clear,biome:habitat.biome,nearest:nearestPlace});if(plan){const extra=marketSites.filter(v=>bucketAt(v.x,v.z)===k&&Street.catalog[v.type]&&!habitat.structureBlocked(v.x,v.z,1.6)&&!water(v.x,v.z));plan.vendors=plan.vendors.filter(v=>!extra.some(s=>Math.hypot(s.x-v.x,s.z-v.z)<4));plan.vendors.push(...extra)}streetPlans.set(k,plan);if(streetPlans.size>150)streetPlans.delete(streetPlans.keys().next().value);return plan}
function planStreet(i,j){const g=planStreetSteps(i,j);let r;do{r=g.next()}while(!r.done);return r.value}
function ecologyScenery(plan,lod){
 const cols=['#678449','#8a9754','#5a7845','#9b9c5e','#607c45'];
 for(const o of plan.props){const {x,z,kind,variant:v}=o,col=cols[Math.floor(v*cols.length)],sz=.6+v*.5;
  if(kind==='tree'){if(!software&&lod>0&&v>.18&&chunkProps.filter(o=>o.kind==='libraryTree').length<10){chunkProps.push({kind:'libraryTree',id:v>.66?'banyan_tree':'neem_tree',x,z,y:.06,yaw:o.yaw||0,w:3.4*sz,h:4.7*sz,d:3.4*sz,scale:sz,fallback:treeFallback()});continue}if(lod===0){cylinder(world,x,.08,z,.15,3.1*sz,'#756348',6);ellipsoid(world,x,3.1*sz,z,1.55*sz,1.8*sz,1.5*sz,col,3,6)}else tree(x,z,sz)}
  else if(kind==='shrub'){ellipsoid(world,x,.34,z,.64*sz,.51*sz,.61*sz,col,3,7);if(lod>0)ellipsoid(world,x+.36,.22,z+.25,.38,.36,.36,'#718b43',3,6)}
  else if(kind==='grass'||kind==='reed'||kind==='crop'){const n=lod===0?3:kind==='crop'?8:6,high=kind==='reed'?.68:kind==='crop'?.46:.22;for(let j=0;j<n;j++){const a=o.yaw+j*2.399,xx=x+Math.cos(a)*.46,zz=z+Math.sin(a)*.46,hh=high*(.65+window.GKPEcosystem.hash(xx,zz,j)*.65),w=.045;tri(world,[xx-w,.07,zz],[xx+w,.07,zz],[xx+Math.cos(a)*.13,hh,zz+Math.sin(a)*.13],[Math.sin(a),.3,Math.cos(a)],col);if(lod>0)tri(world,[xx,.07,zz-w],[xx,.07,zz+w],[xx+Math.cos(a)*.13,hh,zz+Math.sin(a)*.13],[Math.cos(a),.3,Math.sin(a)],col)}}
  else if(kind==='bench'){bench(x,z)}
  else if(kind==='stall'){if(!habitat){stall(x,z);obstacle(x,z,3.2,2)}}
  else if(kind==='bin'){cylinder(world,x,.1,z,.33,.84,v>.36?'#466550':'#426b78',8);cylinder(world,x,.94,z,.38,.12,'#334944',8)}
  else if(kind==='crate'){for(let j=0;j<3;j++)box(world,x+(j-1)*.37,.08,z,.34,.33,.44,j%2?'#b28955':'#7f6850')}
  else if(kind==='planter'){cylinder(world,x,.08,z,.46,.39,'#ab7353',10,.58);ellipsoid(world,x,.65,z,.48,.46,.47,col,3,6)}
  else if(kind==='wall'){box(world,x,.06,z,2.7,.66,.18,'#a8866a');box(world,x,.72,z,2.8,.12,.26,'#c4b299');for(let j=-1;j<=1;j++)box(world,x+j*1.3,.05,z,.20,.87,.28,'#bc9b7b')}
 }
 const poles=new Set();for(const span of plan.spans){for(const p of [span.a,span.b]){const k=p.x+','+p.z;if(poles.has(k))continue;poles.add(k);cylinder(world,p.x,.1,p.z,.135,p.h,'#777b72',7,.095);box(world,p.x,p.h-.25,p.z,.95,.13,.18,'#5d605a');for(const o of [-.36,.36])cylinder(world,p.x+o,p.h-.13,p.z,.08,.17,'#e2d9be',6)}
 if(!software)for(const o of [-.36,.36])for(let n=0;n<6;n++){const a=n/6,b=(n+1)/6,p=span.a,q=span.b,pt=t=>[mix(p.x,q.x,t)+o,mix(p.h,q.h,t)-Math.sin(t*Math.PI)*.43,mix(p.z,q.z,t)];const v=pt(a),w=pt(b);quad(world,v,w,[w[0],w[1]+.035,w[2]],[v[0],v[1]+.035,v[2]],[0,0,1],'#30332f');quad(world,v,[v[0]+.035,v[1],v[2]],[w[0]+.035,w[1],w[2]],w,[0,1,0],'#30332f')}
 }
}
function polygonTriangles(poly){let ids=poly.map((_,i)=>i),out=[];const sign=poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.z-q.x*p.z},0)>=0?1:-1;
const orient=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
for(let guard=0;ids.length>2&&guard<poly.length*poly.length;guard++){let clipped=false;for(let j=0;j<ids.length;j++){const a=ids[(j+ids.length-1)%ids.length],b=ids[j],c=ids[(j+1)%ids.length],p=poly[a],q=poly[b],r=poly[c];if(orient(p,q,r)*sign<=1e-9)continue;if(ids.some(i=>i!==a&&i!==b&&i!==c&&orient(p,q,poly[i])*sign>=0&&orient(q,r,poly[i])*sign>=0&&orient(r,p,poly[i])*sign>=0))continue;out.push([p,q,r]);ids.splice(j,1);clipped=true;break}if(!clipped)break}return out}
function footprint(b){
 // Preserve source footprint and building height in metre-scale world coordinates.
 const height=Math.max(2,b.h),poly=b.poly;const approx=roadNear(b.cx,b.cz);
 const isCurated=A8.profiles.has(A8.key(poly));
 if(!isCurated&&approx.d<-.45&&poly.length<7&&poly.every(p=>Math.hypot(p.x-b.cx,p.z-b.cz)<2.7))return;
 const xs=poly.map(p=>p.x),zs=poly.map(p=>p.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 activeObstacles.push({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,poly});
 const core=Math.hypot(b.cx,b.cz)<400||Math.hypot(b.cx-places.kauwa.x,b.cz-places.kauwa.z)<200;
 const profile=A8.info(b,{major:approx.r?.major,distance:approx.d},core);profile.road=approx.r;
 const triangles=polygonTriangles(poly);
 if(software){const palette=['#c3ad91','#d5c4ac','#c2b7a6','#b2bda8','#bf9f83','#b8b7af','#d5caad'],col=profile.style==='mall'?'#b8c3c3':profile.style==='railway'?'#bba285':palette[Math.floor(window.GKPEcosystem.hash(b.cx,b.cz,7)*palette.length)];
  const {edges,front,floors,storey}=A8.layout(b,profile,height);
  for(const e of edges){
   if(e.d<.08)continue;
   // One sorted panel owns its trim. Windings in the two GIS sources can differ.
   primitive(world,{kind:'wall',x:(e.p.x+e.q.x)/2,z:(e.p.z+e.q.z)/2,
    y:.2,w:e.d,d:e.d,h:height-.2,col,n:[e.nx,0,e.nz],x0:e.p.x,z0:e.p.z,
    dx:e.dx,dz:e.dz,floors,storey,front:e===front,shop:profile.commercial&&e===front,variant:profile.r})
  }
  for(const [p,q,r] of triangles)tri(world,[p.x,height,p.z],[q.x,height,q.z],[r.x,height,r.z],[0,1,0],'#a9a69a');return}
 // Bound near-detail geometry; tiny footprints and distant chunks retain their precise outlines.
 const detail=poly.length>20||Math.max(x1-x0,z1-z0)<1.4?0:Math.max(architectureLOD,profile.name?1:0);
 const geo8=A8.geometry(b,profile,height,detail,triangles);
 const imported=detail>0&&profile.r>.35&&chunkProps.filter(o=>o.kind==='libraryBuilding').length<8?window.GKPLibraryScene.fitBuilding(b,profile,approx,height):null;
 if(imported){const fallback=urbanMesh(geo8.vertices);if(fallback)chunkProps.push({kind:'libraryBuilding',...imported,y:.12,fallback});else for(const v of geo8.vertices)urbanData.push(v)}
 else for(let j=0;j<geo8.vertices.length;j++)urbanData.push(geo8.vertices[j]);
 for(const sign of geo8.signs)if(chunkProps.length<90)chunkProps.push({...sign,mesh:landmarkSign(sign.name,sign.style)});
 for(const shop of geo8.shops)if(chunkShops.length<18&&roadNear(shop.x,shop.z).d>.05)chunkShops.push(shop);
 // Landmark-specific roof silhouettes, full-height architecture retained inside the footprint.
 const radius=Math.min(x1-x0,z1-z0)*.28;
 if(detail>0&&radius>.55&&insidePoly(b.cx,b.cz,poly)){
  if(profile.style==='planetarium'){for(let k=0;k<7;k++){const t=k/7*Math.PI/2,u=(k+1)/7*Math.PI/2;cylinder(world,b.cx,height+radius*Math.sin(t),b.cz,Math.max(.03,radius*Math.cos(t)),radius*(Math.sin(u)-Math.sin(t)),'#879f9d',16,Math.max(.03,radius*Math.cos(u)))}}
  else if(profile.style==='temple'){
   // Reference photo: pale shikhara, tiered bands, gold finial; fit every tower within the mapped roof.
   const landmark=profile.name==='Gorakhnath Mandir',edge=poly.map((p,i)=>({a:p,b:poly[(i+1)%poly.length]})).sort((a,b)=>Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z)-Math.hypot(a.b.x-a.a.x,a.b.z-a.a.z))[0],length=Math.hypot(edge.b.x-edge.a.x,edge.b.z-edge.a.z)||1,ux=(edge.b.x-edge.a.x)/length,uz=(edge.b.z-edge.a.z)/length;
   function tower(x,z,r,high){if(!insidePoly(x,z,poly)||r<.24)return;for(let k=0;k<8;k++){const t=k/8,n=(k+1)/8,a=r*(1-.80*Math.pow(t,1.3)),bb=r*(1-.80*Math.pow(n,1.3));cylinder(world,x,height+high*t,z,a,high/8,k%2?'#e8e2d4':'#d7d2c4',12,bb);cylinder(world,x,height+high*t,z,a*1.05,.075,'#c2baaa',12,a*1.02)}cylinder(world,x,height+high,z,r*.26,r*.22,'#b99650',10,r*.17);cylinder(world,x,height+high+r*.21,z,.045,r*.48,'#aa7e37',8,.014)}
   const fit=(x,z)=>Math.min(...poly.map((p,i)=>{const q=poly[(i+1)%poly.length],dx=q.x-p.x,dz=q.z-p.z,t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-p.x-t*dx,z-p.z-t*dz)}))*.82;
   const r=Math.min(radius,fit(b.cx,b.cz));tower(b.cx,b.cz,r,r*(landmark?3.6:2.3));
   if(landmark)for(const side of [-1,1]){const x=b.cx+ux*r*2.05*side,z=b.cz+uz*r*2.05*side,rr=Math.min(r*.69,fit(x,z));tower(x,z,rr,rr*3.1)}
  }
  else if(profile.style==='railway'&&profile.name==='Gorakhpur Junction'){const r=Math.min(.85,...poly.map((p,i)=>{const q=poly[(i+1)%poly.length],dx=q.x-p.x,dz=q.z-p.z,t=clamp(((b.cx-p.x)*dx+(b.cz-p.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(b.cx-p.x-t*dx,b.cz-p.z-t*dz)}))*.7;if(r>.18){box(world,b.cx,height,b.cz,r*1.9,2.3,r*1.9,'#c6b297');box(world,b.cx,height+2.19,b.cz,r*2.1,.19,r*2.1,'#6d5347');for(let k=0;k<12;k++){const a=k*TAU/12,bb=(k+1)*TAU/12,cy=height+1.42,z=b.cz+r+.012;tri(world,[b.cx,cy,z],[b.cx+Math.cos(a)*r*.71,cy+Math.sin(a)*r*.71,z],[b.cx+Math.cos(bb)*r*.71,cy+Math.sin(bb)*r*.71,z],[0,0,1],'#f4e7ba')}box(world,b.cx,height+1.42,b.cz+r+.03,.025,r*.53,.045,'#433b31');box(world,b.cx+r*.15,height+1.42,b.cz+r+.04,r*.31,.023,.035,'#433b31')}}
  else if(detail>1&&height>2.5&&radius>1.0&&profile.r>.65){cylinder(world,b.cx,height+.12,b.cz,.44,.55,'#3f4b4a',12);box(world,b.cx,height,b.cz,1.1,.12,1.1,'#8b867b')}
 }
}
function urbanMesh(data){if(!data.length||!gl)return null;if(GEO?.dem)for(let i=0;i<data.length;i+=11)data[i+1]+=terrainHeight(data[i],data[i+2]);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {b,n:data.length/11,stride:44,uv:true,material:urbanMaterial,staticWorld:true}}
function disposeChunk(m){if(!gl||!m)return;if(m.b)gl.deleteBuffer(m.b);if(m.urban?.b)gl.deleteBuffer(m.urban.b);for(const o of m.props||[])if(o.kind==='libraryBuilding'&&o.fallback?.b)gl.deleteBuffer(o.fallback.b)}
function* makeChunk(i,j,lod=0){const key=chunkKey(i,j);architectureLOD=software?0:lod;urbanData=[];chunkShops=[];const oldSeed=seed;seed=(1847+Math.imul(i+53,99173)+Math.imul(j+71,131921))>>>0;world=[];activeObstacles=[];chunkProps=[];chunkLights=[];
 const x=i*CHUNK+CHUNK/2,z=j*CHUNK+CHUNK/2;
 const area=Math.hypot(x+260,z-40),dense=area<780,mid=area<1120;
 const terrainColor=area<720?'#bcaf8d':area<1050?'#a7ac79':'#8fa36b';
if(GEO){const step=20;for(let a=i*CHUNK;a<(i+1)*CHUNK;a+=step)for(let b=j*CHUNK;b<(j+1)*CHUNK;b+=step){const eco=habitat?.biome(a+step/2,b+step/2)||'open',colors={market:'#ad9d88',residential:'#b5a98e',park:'#849b65',woodland:'#708754',farm:'#a2a773',shore:'#9b9a68',open:terrainColor},base=rgb(colors[eco]),noise=window.GKPEcosystem.hash(a,b,24)*.065-.032,col=base.map(v=>clamp(v+noise,0,1));quad(world,[a,.005,b],[a+step,.005,b],[a+step,.005,b+step],[a,.005,b+step],[0,1,0],software?colors[eco]:col)}}else box(world,x,.001,z,CHUNK,.006,CHUNK,terrainColor);
for(const v of mappedCover.get(key)||[]){const col=['water','wetland'].includes(v.kind)?'#568d98':['wood','forest','scrub'].includes(v.kind)?'#668b50':'#92a968';for(const [a,b,c] of polygonTriangles(v.poly))tri(world,[a.x,.055,a.z],[b.x,.055,b.z],[c.x,.055,c.z],[0,1,0],col)}
yield;const localBuildings=mappedBuildings.get(key)||[];const drawBuildings=localBuildings;for(let bi=0;bi<drawBuildings.length;bi++){footprint(drawBuildings[bi]);if(bi%12===11)yield;}yield;
 splitRoadGeometry(i,j);yield;railSection(i,j);for(const c of crossings)if(bucketAt(c.x,c.z)===key){for(const dx of [-3,3]){cylinder(world,c.x+dx,.1,c.z,.14,3.7,"#3d4141",8);box(world,c.x+dx,3.3,c.z,.8,.5,.4,"#dedbd1");box(world,c.x+dx,3.37,c.z+.25,.38,.31,.06,"#b03f2e")}}
 // A curated landmark model when its anchor sits in this terrain chunk.
 if(!GEO?.buildings?.length)for(const l of landmarks)if(Math.floor(l.x/CHUNK)===i&&Math.floor(l.z/CHUNK)===j)placeModel(l);
 // Populate blocks with shops, homes, rooftop tanks, roadside vendors, trees and farmland.
 const n=GEO?.buildings?.length?0:dense?36:mid?23:13;for(let t=0;t<n;t++){const bx=i*CHUNK+8+rng()*(CHUNK-16),bz=j*CHUNK+8+rng()*(CHUNK-16);if(Math.hypot(bx,bz)>bounds-5||water(bx,bz))continue;
 const near=roadNear(bx,bz),p=nearestPlace(bx,bz),d=Math.hypot(bx-p.x,bz-p.z);
 if(d<38&&p.kind!=='district'&&p.kind!=='junction')continue;
 const w=6+rng()*(dense?13:8),dd=5+rng()*(dense?12:8);
 if((dense||mid||rng()>.72)&&near.d>Math.hypot(w,dd)/2+2 && near.d<(dense?44:25) && !activeObstacles.some(o=>Math.abs(o.x-bx)<(o.w+w)/2+2&&Math.abs(o.z-bz)<(o.d+dd)/2+2)){
 const h=3+Math.floor(rng()*(dense?4:2))*3;box(world,bx,.04,bz,w+2,.04,dd+2,'#c6b99b');building(bx,bz,w,dd,h,dense&&near.d<15,pick(facades),true);
 }else if(near.d>2&&rng()<.5)tree(bx,bz,.62+rng()*.65)
 }
 if(!GEO?.buildings?.length&&(dense||mid)){const list=roadBuckets.get(key)||[];let made=0;for(const r of list){if(!r.major)continue;for(let d=14;d<r.len-15;d+=24){const mx=r.a.x+r.dx*d,mz=r.a.z+r.dz*d;if(mx<i*CHUNK+5||mx>i*CHUNK+CHUNK-5||mz<j*CHUNK+5||mz>j*CHUNK+CHUNK-5)continue;for(const side of [-1,1]){if(made>=(dense?21:10))break;const off=r.width/2+8.8,x0=mx-r.dz*side*off,z0=mz+r.dx*side*off,w=7+rng()*4,dd=6+rng()*6;if(water(x0,z0)||roadNear(x0,z0).d<Math.hypot(w,dd)/2+1||Math.hypot(x0,z0)>bounds-8||landmarks.some(l=>l.kind!=='district'&&l.kind!=='junction'&&Math.hypot(x0-l.x,z0-l.z)<22)||activeObstacles.some(o=>Math.abs(o.x-x0)<(o.w+w)/2+2&&Math.abs(o.z-z0)<(o.d+dd)/2+2))continue;building(x0,z0,w,dd,6+Math.floor(rng()*3)*3,true,pick(facades),true);made++;}}}}
 yield;const ecosystem=habitat?(yield* habitat.planSteps(i,j,software?0:lod)):null;yield;
 const street=yield* planStreetSteps(i,j);yield;
 if(street&&ecosystem){const reserved=[...street.vendors,...street.props];ecosystem.props=ecosystem.props.filter(o=>!reserved.some(v=>Math.hypot(v.x-o.x,v.z-o.z)<v.radius+o.radius+.15));for(const v of street.vendors)obstacle(v.x,v.z,2.30,1.72);for(const v of street.props)if(['trashbin','cooler','charpai','transformer','busShelter','brickpile'].includes(v.kind))obstacle(v.x,v.z,v.radius*1.3,v.radius*1.25)}

 if(ecosystem)ecologyScenery(ecosystem,software?0:lod);yield;
 // Public recreation areas: locally placed benches, shade and paved paths on clear mapped land.
 if(GEO?.buildings?.length)for(const id of ['nauka','ramgarh','madhuban','balvihar','ambedkar','zoo']){const l=places[id];if(!l||bucketAt(l.x,l.z)!==key)continue;let count=0;for(let k=0;k<16;k++){const t=k*TAU/16,tx=l.x+Math.cos(t)*(8+k%3*3),tz=l.z+Math.sin(t)*(8+k%3*3);if(!openLot(tx,tz,2.2)||(habitat&&!habitat.clear(tx,tz,2.2))||(street&&[...street.vendors,...street.props].some(v=>Math.hypot(v.x-tx,v.z-tz)<v.radius+2)))continue;box(world,tx,.11,tz,3.5,.08,2.1,'#b8ab93');bench(tx,tz);if(count++%3===0)lamp(tx+2,tz);if(count>=6)break}}
 if(!dense&&!GEO){for(let k=0;k<6;k++){const tx=i*CHUNK+20+rng()*(CHUNK-40),tz=j*CHUNK+20+rng()*(CHUNK-40);if(!water(tx,tz)&&roadNear(tx,tz).d>18&&Math.hypot(tx,tz)<bounds){box(world,tx,.01,tz,16+rng()*15,.02,14+rng()*22,pick(['#a4b171','#879d5b','#c4b27c','#a5b47f']));for(let row=-5;row<=5;row+=5)box(world,tx+row,.04,tz,.10,.012,12,'#6e8d50')}}}
 // Make Mohaddipur feel inhabited right from the start.
 if(!GEO&&i===0&&j===0){for(let k=0;k<3;k++)stall(12+k*4,12);for(let k=0;k<4;k++)tree(12+k*6,26,.85)}
 yield;const m=mesh(world,true);m.staticWorld=true;m.center=[x,z];m.props=chunkProps;m.lights=chunkLights;m.shops=chunkShops;m.ecosystem=ecosystem;m.street=street;m.lod=lod;m.urban=urbanMesh(urbanData);if(m.urban)m.urban.center=m.center;urbanData=[];const previous=chunks.get(key);if(previous)disposeChunk(previous);chunks.delete(key);chunks.set(key,m);if(!previous&&typeof activityCache!=='undefined')activityCache.delete(key);obstacleBuckets.set(key,activeObstacles);activeObstacles=obstacles;world=[];seed=oldSeed;return m;
}
// One background builder, cooperatively scheduled. Existing chunks remain visible
// until a replacement is complete. Building collision is independent of render LOD.
let chunkTask=null,chunkBuilds=0,chunkSteps=0,chunkWorstStep=0;
function scratch(){return [world,activeObstacles,chunkProps,chunkLights,urbanData,chunkShops,architectureLOD,seed]}
function restoreScratch(a){[world,activeObstacles,chunkProps,chunkLights,urbanData,chunkShops,architectureLOD,seed]=a}
function advanceChunk(task){const outside=scratch();if(task.scratch)restoreScratch(task.scratch);const start=performance.now();try{const r=task.generator.next();task.scratch=scratch();chunkSteps++;chunkWorstStep=Math.max(chunkWorstStep,performance.now()-start);if(r.done){chunkBuilds++;return true}return false}finally{restoreScratch(outside)}}
function ensureChunks(x,z,dist=250,quality=1){
 const list=[],candidates=[];
 if(begun&&Math.hypot(player.x-x,player.z-z)<35){const lead=clamp(player.speed*1.6,-20,42);x+=Math.sin(player.yaw)*lead;z+=Math.cos(player.yaw)*lead;dist+=Math.abs(lead)}for(let i=Math.floor((x-dist)/CHUNK);i<=Math.floor((x+dist)/CHUNK);i++)for(let j=Math.floor((z-dist)/CHUNK);j<=Math.floor((z+dist)/CHUNK);j++){const cx=i*CHUNK+CHUNK/2,cz=j*CHUNK+CHUNK/2,d=Math.hypot(cx-x,cz-z);if(Math.hypot(cx,cz)>bounds+CHUNK||d>dist+CHUNK*.72)continue;const core=Math.hypot(cx,cz)<480||Math.hypot(cx-places.kauwa.x,cz-places.kauwa.z)<240,edge=Math.hypot(Math.max(0,Math.abs(cx-player.x)-CHUNK/2),Math.max(0,Math.abs(cz-player.z)-CHUNK/2)),
 lod=software?0:quality>=2&&edge<(core?48:28)?2:edge<(quality===0?18:quality===1?65:110)?1:0;
 candidates.push({i,j,d:Math.min(d,edge+.001*d),cx,cz,lod,k:chunkKey(i,j)})}
 candidates.sort((a,b)=>a.d-b.d);const desired=new Set(candidates.map(c=>c.k));
 // Cancel distant unfinished work after fast travel; no resources were uploaded yet.
 if(chunkTask&&!desired.has(chunkTask.k))chunkTask=null;
 const deadline=performance.now()+(begun?6:12);let steps=0;
 while(steps<18&&(steps===0||performance.now()<deadline)){
  if(!chunkTask){const c=candidates.find(c=>!chunks.has(c.k))||candidates.find(c=>{const m=chunks.get(c.k);return m.lod<c.lod&&c.d<120||m.lod>c.lod&&c.d>130});if(!c)break;chunkTask={...c,generator:makeChunk(c.i,c.j,c.lod),scratch:null}}
  if(advanceChunk(chunkTask))chunkTask=null;steps++;
 }
 // Evict farthest non-required tiles, not the oldest arbitrary tile next to the player.
 const limit=GEO?32:64;if(chunks.size>limit){const remove=[...chunks.entries()].filter(([k])=>!desired.has(k)).sort((a,b)=>Math.hypot(...a[1].center.map((v,i)=>v-[x,z][i]))>Math.hypot(...b[1].center.map((v,i)=>v-[x,z][i]))?-1:1);for(const [k,m] of remove){if(chunks.size<=limit)break;disposeChunk(m);chunks.delete(k);obstacleBuckets.delete(k)}}
 for(const c of candidates){const m=chunks.get(c.k);if(m&&visibleSphere(c.cx,8,c.cz,CHUNK*.82))list.push(m)}return list
}
function worldBlocked(x,z,r){if(Math.hypot(x,z)>bounds-r)return true;const near=roadNear(x,z);if(water(x,z)&&!(near.r?.bridge&&near.d<.4))return true;if(GEO&&near.r&&near.d<-.15)return false;if(habitat?.structureBlocked(x,z,r*.65))return true;for(const k of nearbyBuckets(x,z,35)){const b=obstacleBuckets.get(k)||[];if(b.some(o=>{if(Math.abs(x-o.x)>=o.w/2+r||Math.abs(z-o.z)>=o.d/2+r)return false;if(!o.poly)return true;if(insidePoly(x,z,o.poly))return true;for(let i=0;i<o.poly.length;i++){const a=o.poly[i],b=o.poly[(i+1)%o.poly.length],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<r*.65)return true}return false}))return true}return false}

const facades=['#d3b58d','#c1c0b1','#d5c4a7','#d0a67f','#c6bcb0','#a8b9ae','#c2a68e','#b8ab97'];
const shops=['#496b75','#84534a','#a56a3e','#536e58','#9a7453'];
const signMeshes=[];if(gl){const labels=[['चाय • नाश्ता','TEA & SNACKS','#813c26'],['किराना स्टोर','GROCERY','#194b40'],['मोबाइल रिपेयर','MOBILE REPAIR','#213c72'],['मिठाई घर','SWEETS & NAMKEEN','#974f17'],['जनरल स्टोर','GENERAL STORE','#72334a'],['दवा केंद्र','PHARMACY','#1e685f']];
 for(const [hi,en,bg] of labels){const cv=document.createElement('canvas');cv.width=512;cv.height=128;const c2=cv.getContext('2d');c2.fillStyle=bg;c2.fillRect(0,0,512,128);c2.strokeStyle='#f5d9a1';c2.lineWidth=4;c2.strokeRect(5,5,502,118);c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle='#fff5d5';c2.font='bold 45px sans-serif';c2.fillText(hi,256,45);c2.font='bold 20px sans-serif';c2.fillText(en,256,95);const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 const vs=[];for(const [x,y,u,v] of [[-.5,0,0,1],[.5,0,1,1],[.5,1,1,0],[-.5,0,0,1],[.5,1,1,0],[-.5,1,0,0]])vs.push(x,y,0,0,0,1,1,1,1,u,v);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.STATIC_DRAW);signMeshes.push({b,n:6,stride:44,uv:true,material:{base:tex,normal:assetManager.flat,mr:assetManager.white,rough:.74,metal:0,normalStrength:0,baseFactor:[1,1,1,1]}})}
}
const landmarkSigns=new Map();
function landmarkSign(label,style){
 const name=String(label).slice(0,65),key=style+'|'+name;if(landmarkSigns.has(key))return landmarkSigns.get(key);
 const cv=document.createElement('canvas');cv.width=512;cv.height=128;const c2=cv.getContext('2d');
 c2.fillStyle=style==='railway'?'#e8b632':style==='hospital'?'#f1eee2':style==='temple'?'#9d5f29':style==='mall'?'#273e48':style==='retail'?'#435d4c':'#5c4032';
 c2.fillRect(0,0,512,128);c2.strokeStyle='#f1d5a2';c2.lineWidth=5;c2.strokeRect(4,4,504,120);
 c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle=['railway','hospital'].includes(style)?'#24292b':'#f7f1df';c2.font='bold '+Math.max(19,Math.min(47,730/name.length))+'px sans-serif';const hindi={'Gorakhpur Junction':'गोरखपुर जंक्शन','Gorakhpur Cantt':'गोरखपुर कैंट','Gorakhnath Mandir':'गोरखनाथ मंदिर','Gita Press':'गीता प्रेस','SMART Bazaar Mohaddipur':'स्मार्ट बाज़ार','Rail Museum':'रेल संग्रहालय'}[name];if(hindi){c2.font='bold 40px sans-serif';c2.fillText(hindi,256,43,482);c2.font='bold 24px sans-serif';c2.fillText(name,256,94,482)}else c2.fillText(name,256,64,482);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 const a=[];for(const [x,y,u,v] of [[-.5,0,0,1],[.5,0,1,1],[.5,1,1,0],[-.5,0,0,1],[.5,1,1,0],[-.5,1,0,0]])a.push(x,y,0,0,0,1,1,1,1,u,v);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);const m={b,n:6,stride:44,uv:true,material:{base:tex,normal:assetManager.flat,mr:assetManager.white,rough:.66,metal:0,normalStrength:0,baseFactor:[1,1,1,1]}};landmarkSigns.set(key,m);return m
}
function obstacle(x,z,w,d){activeObstacles.push({x,z,w,d})}
function tree(x,z,s=1){cylinder(world,x,.15,z,.22*s,3.8*s,'#71604c',8,.13*s);
 if(software){for(let k=0;k<3;k++)cylinder(world,x+Math.cos(k*TAU/3)*s,2.7*s,z+Math.sin(k*TAU/3)*s,1.6*s,2.3*s,'#587a43',7,.35*s);return}
 const shades=['#3c6037','#50713a','#658443','#78944b'];function crown(cx,cy,cz,rx,ry,rz){const rings=5,segs=10;const points=[];for(let j=0;j<=rings;j++){const t=Math.PI*j/rings;const row=[];for(let k=0;k<segs;k++){const a=k*TAU/segs,rr=1+.13*Math.sin(k*5+j*3);row.push([cx+Math.cos(a)*Math.sin(t)*rx*rr,cy+Math.cos(t)*ry*rr,cz+Math.sin(a)*Math.sin(t)*rz*rr])}points.push(row)}for(let j=0;j<rings;j++)for(let k=0;k<segs;k++){const p=points[j][k],q=points[j][(k+1)%segs],r=points[j+1][(k+1)%segs],t=points[j+1][k],n=norm([(p[0]+q[0]+r[0]+t[0])/4-cx,((p[1]+q[1]+r[1]+t[1])/4-cy)*1.3,(p[2]+q[2]+r[2]+t[2])/4-cz]);quad(world,p,q,r,t,n,shades[(k+j)%4])}}
 for(let i=0;i<4;i++){const a=i*TAU/4;crown(x+Math.cos(a)*1.1*s,(3.3+.24*(i%2))*s,z+Math.sin(a)*1.1*s,1.65*s,1.45*s,1.65*s)}crown(x,4.65*s,z,1.75*s,1.47*s,1.68*s);
}function lamp(x,z){chunkLights.push({x,z});if(!software&&assetManager.get('street_lamp_01')){chunkProps.push({name:'street_lamp_01',x,z,y:.1,yaw:0,sx:1.25,sy:1.65,sz:1.25});return;}cylinder(world,x,.1,z,.13,6.4,'#6d7772',6);box(world,x,.1+6.1,z,.35,.23,1.8,'#626d69');box(world,x,6.15,z+.75,.62,.18,.52,'#e5daba')}
function bench(x,z){box(world,x,.18,z,2.2,.75,.62,'#805b3f');box(world,x,.91,z-.25,2.2,.65,.18,'#9b7751');box(world,x-.75,.05,z,.22,.33,.6,'#655b50');box(world,x+.75,.05,z,.22,.33,.6,'#655b50')}
function building(x,z,w,d,h,shop=false,col=pick(facades),eligible=false){const base=.2;
 if(eligible&&h>=5&&rng()<.28&&!software){const asset='building',size=window.GKPModels.manifest[asset].size;if(assetManager.get(asset)){chunkProps.push({name:asset,x,z,y:.2,yaw:0,sx:w/size[0],sy:h/size[1],sz:d/size[2]});obstacle(x,z,w,d);return;}}
box(world,x,base,z,w,h,d,col);obstacle(x,z,w,d);box(world,x,base+h,z,w+.5,.35,d+.5,'#a59d8b');box(world,x,base+h+.35,z,w+.2,.15,d+.2,'#d5c9b3');const floors=Math.floor(h/3);const nx=Math.max(2,Math.floor(w/3.4)),nz=Math.max(2,Math.floor(d/3.8));for(let f=0;f<floors;f++){const yy=base+1.15+f*3;for(let i=0;i<nx;i++){const xx=x-w/2+(i+.5)*w/nx;for(const side of [-1,1]){const zz=z+side*(d/2+.025);box(world,xx,yy,zz,1.45,1.22,.07, f===0&&shop?'#48575e':'#536e77');box(world,xx,yy-.07,zz+side*.065,1.65,.09,.17,'#ded4bd');box(world,xx,yy,zz+side*.045,.07,1.22,.06,'#bdc8c9')}}for(let i=0;i<nz;i++){const zz=z-d/2+(i+.5)*d/nz;for(const side of [-1,1])box(world,x+side*(w/2+.035),yy,zz,.07,1.18,1.4,'#58737a')}if(f===1||f===3)box(world,x,yy-.35,z,w+.15,.17,d+.15,'#b5ac99')}
if(shop){for(let i=0;i<Math.floor(w/4);i++){const xx=x-w/2+2+i*4;box(world,xx,.2,z+d/2+.06,3.6,2.9,.12,'#4c5553');box(world,xx,3.0,z+d/2+.6,3.75,.35,1.8,pick(shops));box(world,xx,3.4,z+d/2+.12,3.6,.86,.16,pick(shops));box(world,xx,.25,z+d/2+1.3,2.5,.15,1.5,'#bfb6a2');if(!software){chunkProps.push({mesh:signMeshes[Math.floor(rng()*signMeshes.length)],x:xx,z:z+d/2+.21,y:3.47,yaw:0,sx:3.46,sy:.72,sz:1});}if(!software&&i%2===0)chunkProps.push({name:'rollershutter_door',x:xx,z:z+d/2+.11,y:.22,yaw:0,sx:2.95,sy:1.12,sz:.7})}}
if(rng()>.58){box(world,x+w*.22,base+h+.45,z,2.2,1.6,2.5,'#98998a');cylinder(world,x-w*.19,base+h+.45,z,1.1,1.45,'#4e5960',10)}
}
function stall(x,z){box(world,x,.23,z,3.2,1.05,1.9,'#ac8154');for(const dx of [-1.4,1.4])for(const dz of [-.8,.8])box(world,x+dx,.2,z+dz,.1,3,.1,'#695f52');box(world,x,3.1,z,3.7,.2,2.3,pick(['#b95c43','#d6b85b','#618682']));for(let i=0;i<4;i++)box(world,x-1.1+i*.7,1.29,z,.45,.35,.6,pick(['#ae6f3b','#ca9a46','#7d8e4c']))}

function carMesh(color,kind='car'){const a=[];let w=2.05,d=4.1;if(kind==='auto'){w=1.75;d=3.0}const body=kind==='auto'?'#d8ad43':color;box(a,0,.2,0,w,.68,d,body);box(a,0,.88,.12,w*.85,.36,d*.57,body);box(a,0,1.22,.08,w*.76,.52,d*.49,'#41616a');box(a,0,1.74,.08,w*.85,.12,d*.53,kind==='auto'?'#346b50':body);if(kind==='auto')box(a,0,.95,-.64,w*.88,.9,1.1,'#386c51');for(const side of [-1,1]){for(const z of [-d*.34,d*.34]){box(a,side*w*.48,.12,z,.38,.65,.73,'#262c2e');box(a,side*w*.57,.24,z,.06,.37,.39,'#939b96')}box(a,side*w*.32,.53,d*.508,.42,.25,.07,'#eae2b2');box(a,side*w*.32,.48,-d*.508,.42,.20,.07,'#a13f30');box(a,side*w*.49,1.24,.37,.08,.46,.08,'#a1b4b7');box(a,side*w*.55,1.18,.8,.2,.13,.25,body)}box(a,0,.3,d*.51,w*.8,.13,.1,'#58605e');box(a,0,.3,-d*.51,w*.8,.13,.1,'#58605e');box(a,0,.53,-d*.51,.66,.21,.075,'#f1e9ce');return mesh(a)}
function bikeMesh(){const a=[];for(const z of [-.9,.94]){box(a,0,.12,z,.25,.7,.55,'#292d30');box(a,0,.28,z,.28,.37,.33,'#8f9a9c')}box(a,0,.57,.16,.7,.42,1.75,'#c8453c');box(a,0,.99,-.1,.62,.16,.95,'#303336');box(a,0,1.03,.75,.67,.36,.33,'#b33c32');box(a,0,1.29,.82,.86,.10,.12,'#383d3c');box(a,0,1.08,.96,.4,.25,.09,'#f5e9c7');return mesh(a)}
function heavyMesh(kind){const a=[],bus=kind==='bus',electric=kind==='electric',w=electric?1.7:2.5,d=electric?3.1:bus?7.5:5.6,color=bus?'#d1ba72':electric?'#4c946e':'#b36e4e';box(a,0,.22,0,w,.7,d,color);if(electric){box(a,0,.91,-.3,w*.94,.25,d*.7,'#ded8b4');for(const x of [-.72,.72])for(const z of [-1.2,1.2])box(a,x,.8,z,.09,1.1,.1,'#687e76');box(a,0,1.88,0,w, .13,d*.95,'#337650');box(a,0,1.1,1.1,w*.9,.5,.12,'#729ba0')}else if(bus){box(a,0,.92,0,w,1.65,d,color);box(a,0,2.58,0,w+.1,.17,d+.1,'#b9b5a4');for(let k=-3;k<=3;k++)for(const side of [-1,1])box(a,side*w/2,1.56,k*.90,.04,.75,.68,'#476a77');box(a,0,1.38,d/2+.03,w*.84,.92,.08,'#416572')}else{box(a,0,.92,1.45,w,1.18,2.25,color);box(a,0,1.45,2.59,w*.83,.57,.07,'#456b75');box(a,0,.92,-1.3,w*.9,1.5,2.8,'#979c8b')}
 for(const side of [-1,1])for(const k of [-.32,.32]){box(a,side*w*.48,.12,k*d,.38,.78,.8,'#252a2e');box(a,side*w*.57,.3,k*d,.05,.38,.40,'#9ca39d')}for(const side of [-1,1]){box(a,side*w*.35,.52,d/2+.03,.45,.25,.06,'#f0dfb2');box(a,side*w*.35,.55,-d/2-.03,.38,.19,.06,'#a73e30')}return mesh(a)}
function trainModel(){const a=[];box(a,0,.35,0,3.0,2.6,12.3,'#557f9a');box(a,0,2.95,0,3.1,.3,12.3,'#c5c0ac');box(a,0,.72,0,3.03,.43,12.3,'#e4d6af');for(let i=-5;i<=5;i++)for(const x of [-1.51,1.51])box(a,x,1.58,i,.06,.76,.68,'#b9d2cf');for(const x of [-1.05,1.05])for(const z of [-4.4,4.4])box(a,x,.14,z,.38,.6,1.0,'#333939');return mesh(a)}
const trainCoach=trainModel();const crossingParts=[];box(crossingParts,0,1.1,0,7,.15,.2,'#f2e5d6');for(let i=-3;i<=3;i+=2)box(crossingParts,i,1.11,0,.8,.16,.21,'#b34134');const crossingBarrier=mesh(crossingParts);
const carModels=[carMesh('#b85b42'),carMesh('#d1d8d5'),carMesh('#506e87'),carMesh('#898d79'),carMesh('#e0a34e'),carMesh('#d6c6a6','auto'),bikeMesh(),heavyMesh('bus'),heavyMesh('truck'),heavyMesh('electric'),bikeMesh(),heavyMesh('truck')];
// Rounded human silhouettes with baked, shared walking poses (one draw per pedestrian).
function ellipsoid(a,x,y,z,rx,ry,rz,col,rings=5,segs=8){if(software){primitive(a,{kind:'oval',x,y,z,rx,ry,rz,col});return}const v=(i,j)=>{const t=Math.PI*i/rings,k=TAU*j/segs;return [x+rx*Math.sin(t)*Math.cos(k),y+ry*Math.cos(t),z+rz*Math.sin(t)*Math.sin(k)]};for(let i=0;i<rings;i++)for(let j=0;j<segs;j++){const p=v(i,j),q=v(i,j+1),r=v(i+1,j+1),t=v(i+1,j),n=norm([(p[0]+q[0]+r[0]+t[0]-4*x)/(rx*rx),(p[1]+q[1]+r[1]+t[1]-4*y)/(ry*ry),(p[2]+q[2]+r[2]+t[2]-4*z)/(rz*rz)]);quad(a,p,q,r,t,n,col)}}
function limb(a,p,q,r0,r1,col){if(software){primitive(a,{kind:'limb',p,q,r0,r1,col});return}const d=norm(q.map((v,i)=>v-p[i])),u=norm(cross(d,Math.abs(d[0])>.98?[0,0,1]:[1,0,0])),v=cross(d,u);for(let j=0;j<8;j++){const theta=j*TAU/8,phi=(j+1)*TAU/8;const ring=(c,r,t)=>c.map((w,i)=>w+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));const n=norm(u.map((w,i)=>w*Math.cos((theta+phi)/2)+v[i]*Math.sin((theta+phi)/2)));quad(a,ring(p,r0,theta),ring(p,r0,phi),ring(q,r1,phi),ring(q,r1,theta),n,col)}}
const shirts=['#557d86','#b05d41','#d6c6ab','#78885b','#c6a35a','#535866'],skinTones=['#bd8966','#a87552','#c99571','#9e6a4b','#d0a27b','#b98361'];
function personMesh(shirt,phase=null,variant=0){const a=[],skin=skinTones[variant%skinTones.length],stride=phase===null?0:Math.sin(phase)*.36,bob=phase===null?0:Math.cos(phase*2)*.025;
 const pants=variant%2?'#424344':'#314454';ellipsoid(a,0,.84+bob,0,.22,.18,.135,pants);ellipsoid(a,0,1.18+bob,0,.27,.34,.155,shirt);ellipsoid(a,0,1.47+bob,0,.08,.095,.08,skin);ellipsoid(a,0,1.66+bob,.005,.145,.194,.14,skin,6,10);ellipsoid(a,0,1.78+bob,-.035,.15,.10,.142,'#2e2c29');
 for(const side of [-1,1]){const hip=[side*.12,.84+bob,0],knee=[side*.12,.46+bob,side*stride*.56],ankle=[side*.12,.11+.09*Math.max(0,-side*stride)*2,side*stride],shoulder=[side*.245,1.37+bob,0],elbow=[side*.31,1.08+bob,-side*stride*.48],wrist=[side*.30,.84+bob,-side*stride*.72];limb(a,hip,knee,.10,.083,pants);limb(a,knee,ankle,.083,.065,pants);ellipsoid(a,ankle[0],ankle[1]-.035,ankle[2]+.055,.083,.056,.137,'#262b2b',4,8);limb(a,shoulder,elbow,.079,.061,shirt);limb(a,elbow,wrist,.058,.044,skin);ellipsoid(a,wrist[0],wrist[1],wrist[2],.048,.075,.053,skin,4,6);ellipsoid(a,side*.055,1.68+bob,.127,.017,.018,.009,'#4d3a32',3,6)}
 return mesh(a)}
const peopleModels=shirts.map((s,i)=>personMesh(s,null,i)),walkPoses=new Map();
function walkModel(i,phase,detail){if(detail===0)phase=Math.floor(phase/2)*2;const k=i+':'+phase;if(!walkPoses.has(k))walkPoses.set(k,personMesh(shirts[i],phase*TAU/8,i));return walkPoses.get(k)}
const markerData=[];for(let i=0;i<(GEO?75:36);i++){const t=i*TAU/36,v=(i+1)*TAU/36;quad(markerData,[Math.cos(t)*2.6,.02,Math.sin(t)*2.6],[Math.cos(v)*2.6,.02,Math.sin(v)*2.6],[Math.cos(v)*2.35,.02,Math.sin(v)*2.35],[Math.cos(t)*2.35,.02,Math.sin(t)*2.35],[0,1,0],'#ffcf6a')}const markerMesh=mesh(markerData);
const shadowData=[];cylinder(shadowData,0,0,0,1,.012,'#424b48',16);const shadow=mesh(shadowData);
const carKinds=['Sedan','Hatchback','SUV','Car','Taxi','Auto-rickshaw','Scooter','City Bus','Mini Truck','E-rickshaw','Motorcycle','Delivery Van'];
const vehicleSpecs=[
 {asset:'sedan',top:25,accel:7,brake:12,wheelbase:2.60,steer:.62,radius:.30,len:4.13,width:1.99},
 {asset:'sedan',top:22,accel:7,brake:12,wheelbase:2.6,steer:.66,radius:.30,len:4.13,width:1.99},
 {asset:null,top:22,accel:5,brake:10,wheelbase:3.15,steer:.53,radius:.38,len:5.13,width:2.42},
 {asset:'sedan',top:25,accel:7,brake:12,wheelbase:2.60,steer:.62,radius:.30,len:4.13,width:1.99},
 {asset:'sedan',top:23,accel:6,brake:12,wheelbase:2.60,steer:.62,radius:.30,len:4.13,width:1.99},
 {asset:'auto',top:13,accel:4,brake:8,wheelbase:1.45,steer:.68,radius:.25,len:2.20,width:1.3},
 {asset:null,top:16,accel:8,brake:10,wheelbase:1.14,steer:.53,radius:.28,len:1.90,width:.75},
 {asset:'bus',top:18,accel:3.3,brake:7,wheelbase:5.9,steer:.42,radius:.48,len:9.73,width:2.7},
 {asset:null,top:19,accel:4.6,brake:9,wheelbase:3.15,steer:.5,radius:.38,len:5.13,width:2.42},
 {asset:'street_erickshaw',top:13,accel:3.4,brake:8,wheelbase:1.45,steer:.68,radius:.25,len:3.1,width:1.7},
 {asset:'motorbike',top:20,accel:8,brake:10,wheelbase:1.14,steer:.53,radius:.28,len:1.68,width:.97},
 {asset:'van',top:22,accel:5,brake:10,wheelbase:3.15,steer:.53,radius:.38,len:5.13,width:2.42}
];
const lampParts=[];box(lampParts,0,0,0,.36,.17,.07,'#f7edc7');const frontLight=mesh(lampParts);
const brakeParts=[];box(brakeParts,0,0,0,.27,.14,.065,'#d8341b');const rearLight=mesh(brakeParts);
const turnParts=[];box(turnParts,0,0,0,.15,.105,.07,'#ffab25');const turnLight=mesh(turnParts);
// Shared, pose-cached wildlife models: original geometry, species silhouettes, articulated limbs.
const animalMeshes=new Map(),liveAnimals=new Map();let animalsVisible=0;
function wildlifeModel(species,pose,lod){
 const key=species+':'+pose+':'+lod;if(animalMeshes.has(key))return animalMeshes.get(key);
 const a=[],t=pose*TAU/6,sw=Math.sin(t),hi=lod>0,rings=hi?4:3,segs=hi?8:6;
 const E=(x,y,z,rx,ry,rz,c)=>ellipsoid(a,x,y,z,rx,ry,rz,c,rings,segs);
 if(['pigeon','crow','sparrow'].includes(species)){
  const crow=species==='crow',small=species==='sparrow',c=crow?'#333b42':small?'#9d8064':'#78868f',d=crow?'#20282c':small?'#66543e':'#495565';E(0,.26,0,.19,.21,.34,c);E(0,.46,.24,.105,.13,.12,d);E(0,.42,.36,.06,.05,.095,'#af9473');E(0,.21,-.31,.12,.055,.24,d);
  for(const side of [-1,1]){const y=.27+sw*.20,z=.01;E(side*.23,y,z,.23,.08,.24,d);if(hi){E(side*.077,.49,.32,.024,.024,.025,'#e9ba64');limb(a,[side*.09,.16,0],[side*.09,.025,.04],.025,.016,'#ba7969')}}
 }else{
 const rat=species==='rat'||species==='squirrel',cat=species==='cat'||species==='monkey',cow=['cow','buffalo','goat'].includes(species),pig=species==='pig',buff=species==='buffalo',goat=species==='goat',monkey=species==='monkey',squirrel=species==='squirrel',col=buff?'#4b514f':goat?'#d0c7b3':pig?'#b18b7d':monkey?'#9d8a6b':squirrel?'#7d7160':cow?'#e5dfcf':cat?'#8b8276':rat?'#746a67':'#b58a5d',dark=buff?'#353b38':goat?'#7f7868':pig?'#946c66':monkey?'#6d5948':cow?'#594c3f':cat?'#514943':rat?'#625550':'#76513c',scale=buff?1.75:goat?1.03:cow?1.65:pig?.95:rat?.48:monkey?.92:cat?.72:1;
 const E2=(x,y,z,rx,ry,rz,c)=>E(x*scale,y*scale,z*scale,rx*scale,ry*scale,rz*scale,c);
 const L2=(p,q,r,s,c)=>limb(a,p.map(v=>v*scale),q.map(v=>v*scale),r*scale,s*scale,c);
 E2(0,.61,0,pig?.32:.27,pig?.31:.26,.51,col);E2(0,.63,.35,.24,.26,.24,col);E2(0,.67,-.34,.24,.23,.23,dark);
 E2(0,.89,.53,.20,.22,.23,col);E2(0,.80,.74,pig?.17:.13,.12,.17,dark);E2(0,.84,.86,pig?.13:.08,.06,.055,pig?'#805d55':'#322e2c');if(monkey)E2(0,.93,.72,.13,.14,.055,'#b8a38d');
 for(const side of [-1,1]){E2(side*.16,.99,.53,rat?.10:.075,cat?.19:.14,.08,dark);if(hi)E2(side*.15,.95,.67,.033,.032,.026,'#241f1e');for(const z of [-.32,.32]){const swing=sw*side*Math.sign(z)*.14;L2([side*.18,.52,z],[side*.19,.24,z+swing],.10,.065,col);L2([side*.19,.24,z+swing],[side*.19,.07,z-swing],.065,.045,dark);E2(side*.19,.06,z-swing+.035,.09,.065,.12,dark)}}
 const end=squirrel?[sw*.15,1.12,-.92]:monkey?[sw*.15,.95,-1.16]:pig?[.12,.73,-.64]:rat?[.09+sw*.15,.13,-1.0]:cow?[sw*.12,.24,-.88]:[sw*.13,.91,-.87];L2([0,.67,-.42],[sw*.07,.65,-.68],.08,.055,dark);L2([sw*.07,.65,-.68],end,.055,.018,dark);
 if(cow)for(const side of [-1,1])L2([side*.14,1.02,.48],[side*(buff?.44:.26),buff?1.10:1.18,goat?.30:.45],.065,.012,'#c7b58f');if(squirrel)E2(sw*.14,.91,-.72,.15,.28,.20,dark);if(goat)E2(0,.70,.75,.08,.15,.07,'#7f7868')
 }
 const m=mesh(a);animalMeshes.set(key,m);return m;
}
function drawWildlife(quality,dt){
 if(!habitat||software){animalsVisible=0;return}const radius=[38,66,95,125][quality.detail]||66,limit=quality.animals??([10,20,34,46][quality.detail]||20),near=[];
 for(const m of chunks.values()){if(!m.ecosystem||Math.hypot(m.center[0]-player.x,m.center[1]-player.z)>radius+CHUNK*.72)continue;for(const a of m.ecosystem.animals){const d=Math.hypot(a.x-player.x,a.z-player.z);if(d<radius+12)near.push({a,d})}}
 near.sort((a,b)=>a.d-b.d);const keep=new Set();animalsVisible=0;
 for(const {a} of near.slice(0,limit)){keep.add(a.id);let w=liveAnimals.get(a.id);if(!w||w.species!==a.species){w={...a,homeX:a.x,homeZ:a.z,clock:a.phase,yaw:a.phase,height:0};liveAnimals.set(a.id,w)}const safe=(x,z,r)=>habitat.clear(x,z,r)&&!worldBlocked(x,z,r)&&!(chunks.get(bucketAt(x,z))?.ecosystem?.props||[]).some(o=>['tree','stall','wall','bench','bin','planter','crate','shrub'].includes(o.kind)&&Math.hypot(o.x-x,o.z-z)<Math.min(o.radius,1.2)+r);if(!safe(w.x,w.z,.23)){let found=false;for(let n=0;n<12;n++){const x=a.x+Math.cos(n*2.4)*(1+n*.27),z=a.z+Math.sin(n*2.4)*(1+n*.27);if(safe(x,z,.23)){w.x=x;w.z=z;found=true;break}}if(!found)continue}const danger=[...traffic.filter(v=>Math.hypot(v.x-w.x,v.z-w.z)<7),...(player.car?[player.car]:[])];const pace=window.GKPEcosystem.advance(w,dt,player,safe,{time:gameTime,rain:currentRain,vehicles:danger});if(!visibleSphere(w.x,w.height+1,w.z,2))continue;
 const pose=Math.floor(w.clock*(w.flying?12:pace>0?6:1.3))%6;
 const sleeping=w.state==='sleep',eating=w.state==='eat',animalAsset=['cow','dog'].includes(w.species)?'street_'+w.species:null,frameName=pace>0?'walk'+Math.floor(w.clock*6)%4:eating?'eat'+Math.floor(w.clock*2)%2:'idle'+Math.floor(w.clock*.9)%2,dims=w.species==='cow'?[.82,1.6,2.45]:[.45,.91,1.03];
 const useAsset=animalAsset&&Math.hypot(w.x-eye[0],w.z-eye[2])<68&&!sleeping&&drawAssetSized(animalAsset,w.x,.10+w.height,w.z,w.yaw,...dims,frameName);
 const pigAsset=w.species==='pig'&&pace===0&&!sleeping&&Math.hypot(w.x-eye[0],w.z-eye[2])<45&&drawAssetSized('street_pig',w.x,.10,w.z,w.yaw,.65,.72,1.25);
 const idleImport=!useAsset&&!pigAsset&&pace===0&&!sleeping&&!eating&&Math.hypot(w.x-eye[0],w.z-eye[2])<32&&(['goat','buffalo'].includes(w.species))&&drawLibrary(w.species==='goat'?'farm_goat':'domestic_water_buffalo',w.x,.1+w.height,w.z,w.yaw,...(w.species==='goat'?[.44,.97,1.18]:[.95,1.65,2.55]),Math.hypot(w.x-eye[0],w.z-eye[2]),quality.detail);
 if(!useAsset&&!pigAsset&&!idleImport){const scale=w.species==='sparrow'?.48:1;draw(wildlifeModel(w.species,sleeping?0:pose,Math.min(1,quality.detail)),w.x,.10+w.height,w.z,w.yaw,scale,(sleeping?.52:eating?.84:1)*scale,scale)}animalsVisible++}
 for(const id of liveAnimals.keys())if(!keep.has(id))liveAnimals.delete(id)
}
// Original open-window right-hand-drive touring body. The local +Z axis is forward.
function socket(v,x,z){return [v.x+Math.cos(v.yaw)*x+Math.sin(v.yaw)*z,v.z-Math.sin(v.yaw)*x+Math.cos(v.yaw)*z]}
function touringCar(v,lift,day){
 const skin='#a63f32',dark='#252b30',trim='#c2c6c6';
 const body=prop('touring',g=>{
  box(g,0,.24,0,1.76,.19,4.04,dark);
  box(g,0,.4,0,1.73,.07,3.92,'#302f2c');
  for(const end of [-1,1]){
   ellipsoid(g,0,.59,end*1.44,1,.32,.71,skin,6,16);
   box(g,0,.34,end*1.55,1.86,.39,.91,skin);
   box(g,0,.38,end*2.02,1.78,.075,.055,trim);
   box(g,0,.43,end*2.065,.46,.117,.022,'#ffeaac');
   for(let j=0;j<3;j++)box(g,0,.61+j*.035,end*2.04,.81,.022,.054,dark)
  }
  for(const side of [-1,1]){
   const x=side*.43;
   box(g,x,.5,0,.67,.15,.61,'#816951');
   box(g,x,.58,-.27,.64,.59,.14,'#795f4e');
   ellipsoid(g,x,1.28,-.26,.18,.14,.1,'#826e59');
   box(g,side*.90,.4,-.65,.095,.48,.87,skin);
   if(side>0)box(g,side*.9,.4,.34,.095,.48,1.14,skin);
   box(g,side*.91,.79,-.68,.09,.05,.21,trim);
   for(const end of [-1,1])limb(g,[side*.88,.82,end*1.16],[side*.71,1.59,end*.71],.059,.043,skin);
   box(g,side*.69,1.56,0,.08,.065,1.49,skin);
   box(g,side*.9,.9,-.3,.063,.63,.06,dark);
   ellipsoid(g,side*1.01,1,.79,.13,.07,.08,skin)
  }
  box(g,0,1.585,0,1.43,.052,1.48,skin);
  box(g,0,1.557,0,1.31,.027,1.39,'#baa995');
  box(g,0,.65,.86,1.72,.28,.23,dark);
  box(g,0,.67,.72,.31,.19,.04,'#518d99');
  for(let k=0;k<12;k++){
   const a=k*TAU/12,b=(k+1)*TAU/12,p=t=>[-.43+.18*Math.cos(t),1.00+.175*Math.sin(t),.52+.042*Math.sin(t)];
   limb(g,p(a),p(b),.021,.021,dark)
  }
  box(g,-.43,.98,.52,.27,.048,.05,trim)
 });
 const y=.19+lift;
 body.stationary=true;draw(body,v.x,y,v.z,v.yaw);
 const door=prop('touring-door',g=>{box(g,0,.4,-.57,.095,.48,1.14,skin);box(g,-.052,.77,-.93,.045,.04,.2,trim);box(g,0,.88,-.57,.1,.034,1.14,dark)});
 const inMotion=seatMotion?.v===v?seatMotion:null;
 const motion=inMotion&&seatProgress(inMotion);
 door.stationary=true;const [dx,dz]=socket(v,-.9,.91);draw(door,dx,y,dz,v.yaw+(motion?.door||0)*1.02);
 const wheel=prop('touring-wheel',g=>{
  for(let j=0;j<16;j++){
   const p=(i,x,r)=>[x,r*Math.sin(i*TAU/16),r*Math.cos(i*TAU/16)];
   const n=p(j+.5,0,1);
   quad(g,p(j,-.11,.313),p(j,.11,.313),p(j+1,.11,.313),p(j+1,-.11,.313),n,'#232428');
   for(const side of [-1,1]){
    const x=side*.11;
    quad(g,p(j,x,.315),p(j+1,x,.315),p(j+1,x,.205),p(j,x,.205),[side,0,0],'#202329');
    tri(g,[x,0,0],p(j,x,.205),p(j+1,x,.205),[side,0,0],j%2?'#bbc4ce':'#464c55')
   }
  }
 });
 for(const side of [-1,1])for(const end of [-1,1]){
  const [x,z]=socket(v,side*.88,end*1.31);
  const steering=end===1?v.steer??(v.indicator||0)*.24:0;
  if(software){
   const p=viewPoint([x,y+.32+terrainHeight(x,z),z]);
   if(p[2]>.15){
    const k=soft.focal/p[2],u=soft.w*.5+p[0]*k,t=soft.h*.5-p[1]*k;
    const dir=v.yaw+steering,face=((eye[0]-x)*Math.cos(dir)-(eye[2]-z)*Math.sin(dir))*side;
    const a=Math.min(1,Math.abs(face)/Math.max(.1,Math.hypot(eye[0]-x,eye[2]-z)));
    soft.faces.push({oval:true,x:u,y:t,rx:(.115+.20*a)*k,ry:.315*k,depth:p[2],fill:'#25262a'});
    if(face>0){
     soft.faces.push({oval:true,x:u,y:t,rx:.2*a*k,ry:.2*k,depth:p[2]-.1,fill:'#9fa7aa'});
     for(let j=0;j<5;j++){
      const theta=v.spin+j*TAU/5;
      soft.faces.push({oval:true,x:u+.12*k*a*Math.cos(theta),y:t+.12*k*Math.sin(theta),rx:.038*k*a,ry:.038*k,depth:p[2]-.12,fill:'#454d53'})
     }
    }
   }
  }else draw(wheel,x,y+.32,z,v.yaw+steering,1,1,1,v.spin);
  const [lx,lz]=socket(v,side*.65,end*2.01);
  draw(end===1?frontLight:rearLight,lx,y+.68,lz,v.yaw,1,1,1,0,end<0&&v.braking?4:day<.48?2:.1)
 }
 if(v!==player.car&&!inMotion)return;
 const [sx,sz]=socket(v,-.43,.06);
 const k=motion?.k??1;
 const x=motion?mix(motion.x,sx,k):sx,z=motion?mix(motion.z,sz,k):sz;
 const driver=motion?.walk?dressed(true,Math.floor(elapsed*10)%8,1):poseMesh('drive',elapsed,fitIndex(),k,v.steer||0);
 draw(driver,x,y+.28*k-.10*Math.sin(k*Math.PI),z,motion?.yaw??v.yaw,1-.09*k)
}
let seatMotion=null;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
function seatProgress(m){
 const clock=elapsed-m.time,walk=m.route.length/2.5;
 const f=clamp(m.enter?(clock-walk)/1.35:1-clock/1.35,0,1);
 const {points}=m.route;
 let distance=clock*2.5,p=points[0],yaw=m.v.yaw;
 for(let i=1;i<points.length;i++){
  const q=points[i],d=Math.hypot(p.x-q.x,p.z-q.z);
  if(distance<d){yaw+=Math.atan2(q.x-p.x,q.z-p.z);p={x:mix(p.x,q.x,distance/d),z:mix(p.z,q.z,distance/d)};break}
  p=q;distance-=d
 }
 const [x,z]=socket(m.v,p.x,p.z);
 return {x,z,yaw,f,walk:clock<walk,k:smooth((f-.28)/.48),door:smooth(f/.27)*smooth((1-f)/.23)}
}
function seatTick(){
 const m=seatMotion;if(!m||elapsed-m.time<m.duration)return;
 seatMotion=null;activityPose=null;
 if(m.enter){
  Object.assign(player,{car:m.v,x:m.v.x,z:m.v.z,yaw:m.v.yaw,speed:0});
  toast('Driving • '+m.v.kind)
 }else{
  const p=seatProgress(m);
  Object.assign(player,{car:null,x:p.x,z:p.z,yaw:m.v.yaw,speed:0});
  toast('On foot')
 }
 cameraYaw=player.yaw;gpsCache=null;save();hud()
}
function renderVehicle(v,quality,day,dt){const lift=v===player.car?playerLevel:v.r?roadLevel(v.r,v.x,v.z):surfaceLevel(v.x,v.z,0);const spec=vehicleSpecs[v.model],near=Math.hypot(v.x-eye[0],v.z-eye[2]);const limit=quality.detail===0?46:quality.detail===1?90:quality.detail===2?150:210;v.spin=((v.spin||0)+(v.speed||0)*dt/spec.radius)%(Math.PI*2);
 if((v===vehicles[0]||v===player.car||v===seatMotion?.v)&&spec.asset==='sedan')return touringCar(v,lift,day);
 const used=spec.asset&&near<limit&&(spec.asset==='street_erickshaw'?drawAssetSized(spec.asset,v.x,.19+lift,v.z,v.yaw,1.7,1.95,3.1):drawAsset(spec.asset,v.x,.19+lift,v.z,v.yaw,1,1,1,v.spin));if(!used)draw(carModels[v.model],v.x,.18+lift,v.z,v.yaw);if(v===player.car||seatMotion?.v===v){
  const motion=seatMotion?.v===v?seatProgress(seatMotion):null,k=motion?.k??1;
  const narrow=spec.width<1.4,[x,z]=socket(v,narrow?0:-spec.width*.2,narrow?-.1:spec.len*.14);
  draw(motion?.walk?dressed(true,Math.floor(elapsed*10)%8,1):poseMesh('drive',elapsed,fitIndex(),k,v.steer||0),motion?mix(motion.x,x,k):x,.2+.23*k+lift,motion?mix(motion.z,z,k):z,motion?.yaw??v.yaw,1-.1*k)
 }
 if(near<75&&!software&&used){const len=spec.len,width=spec.width,kind=spec.asset,hy=kind==='bus'?1.05:kind==='motorbike'?.86:kind==='auto'?.83:.64;for(const side of [-1,1]){const x=side*width*.31;for(const [model,z,height,em] of [[frontLight,len*.49,hy,day<.48?3.2:.05],[rearLight,-len*.49,hy*.91,v.braking?3.5:day<.48?1.25:.03]]){const xx=v.x+Math.cos(v.yaw)*x+Math.sin(v.yaw)*z,zz=v.z-Math.sin(v.yaw)*x+Math.cos(v.yaw)*z;draw(model,xx,.19+lift+height,zz,v.yaw,.83,.83,.83,0,em)}if(v.indicator===side&&Math.sin(elapsed*7)>0){const z=-len*.495,xx=v.x+Math.cos(v.yaw)*side*width*.42+Math.sin(v.yaw)*z,zz=v.z-Math.sin(v.yaw)*side*width*.42+Math.cos(v.yaw)*z;draw(turnLight,xx,.19+lift+hy,zz,v.yaw,1,1,1,0,4)}}}
}

const vehicles=[{x:3,z:2,yaw:-Math.PI/2,model:0,speed:0,kind:'Sedan'},{x:-3,z:-5,yaw:-Math.PI/2,model:6,speed:0,kind:'Scooter'},{x:5,z:-6,yaw:-Math.PI/2,model:10,speed:0,kind:'Motorcycle'},{x:11,z:4,yaw:-Math.PI/2,model:5,speed:0,kind:'Auto-rickshaw'}];
for(let i=0;i<landmarks.length;i++){const l=landmarks[i];if(l.id==='moh'||l.id.startsWith('park')||l.id.startsWith('osm'))continue;const n=GEO?nearNode(l.x,l.z,'out'):node(l),r=n?.edges.find(e=>window.GKPRouting.canLeave(e,n,false));if(!r)continue;const d=r.a.key===n.key?1:-1;const x=n.x+r.dx*d*2+r.dz*(r.width*.38),z=n.z+r.dz*d*2-r.dx*(r.width*.38);if(!water(x,z))vehicles.push({x,z,yaw:Math.atan2(r.dx*d,r.dz*d),model:i%carModels.length,speed:0,kind:carKinds[i%carModels.length]})}
if(GEO){const candidates=[...(roadBuckets.get(bucketAt(0,0))||[])].filter(r=>r.len>5&&!r.tunnel&&!r.bridge&&window.GKPRouting.allowed(r,false)).sort((a,b)=>roadDistance(0,0,a)-roadDistance(0,0,b));const bays=[];for(const r of candidates){if(roadDistance(0,0,r)>80)break;const t=clamp(-(r.a.x*r.dx+r.a.z*r.dz),2,r.len-2);for(const d of [t,t+6,t-6]){if(d<2||d>r.len-2)continue;const dir=r.oneway||1,off=-r.width*.37*dir,x=r.a.x+r.dx*d-r.dz*off,z=r.a.z+r.dz*d+r.dx*off;if(!water(x,z)&&!habitat?.structureBlocked(x,z,.8)&&bays.every(b=>Math.hypot(b.x-x,b.z-z)>5)){bays.push({x,z,yaw:Math.atan2(r.dx*dir,r.dz*dir),r});if(bays.length>=16)break}}if(bays.length>=16)break}bays.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));for(let i=0;i<4&&i<bays.length;i++)Object.assign(vehicles[i],bays[i]);}
// Keep stable garage indices when two landmark candidates share a road node.
function spaceParking(){
 for(let i=4;i<vehicles.length;i++){
  const v=vehicles[i];v.suppressed=vehicles.slice(0,i).some(o=>!o.suppressed&&Math.hypot(o.x-v.x,o.z-v.z)<(vehicleSpecs[o.model].len+vehicleSpecs[v.model].len)*.53)
 }
}
spaceParking();
const traffic=[],walkers=[];
const trafficProhibited=new Set(['footway','path','pedestrian','steps','cycleway','bridleway']);
function canUse(r,walker){return window.GKPRouting.allowed(r,walker)}
function randomRoadNear(x,z,maxD,walker){const nearby=new Set();for(const k of nearbyBuckets(x,z,maxD))for(const r of roadBuckets.get(k)||[])nearby.add(r);const options=[...nearby].filter(r=>canUse(r,walker)&&r.len>1.5&&roadDistance(x,z,r)<maxD);return options.length?options[Math.floor(rng()*options.length)]:[...nearby].find(r=>canUse(r,walker))||roads.find(r=>canUse(r,walker))||roads[0]}
function initMover(x,z,walker=false){const radius=walker?64:105,r=randomRoadNear(x,z,radius,walker),dir=!walker&&r.oneway?r.oneway:rng()>.5?1:-1,center=clamp((x-r.a.x)*r.dx+(z-r.a.z)*r.dz,0,r.len),p=clamp(center+(rng()-.5)*Math.min(r.len,90),0,r.len),hx=r.a.x+r.dx*p,hz=r.a.z+r.dz*p,cruise=walker?.85+rng()*.65:4+rng()*4;return {r,dir,p,x:hx,z:hz,homeX:hx,homeZ:hz,radar:walker?170:350,yaw:Math.atan2(r.dx*dir,r.dz*dir),model:Math.floor(rng()*(walker?peopleModels.length:carModels.length)),speed:cruise,cruise,walker}}
function positionMover(v,dt=0){const r=v.r,cx=r.a.x+r.dx*v.p,cz=r.a.z+r.dz*v.p,walkPath=trafficProhibited.has(r.highway);const sides=v.walker?(walkPath?[0]:[-(r.width/2+.45)*v.dir,(r.width/2+.45)*v.dir]):[-r.width*.24*v.dir];let found=false;for(const side of sides){const x=cx-r.dz*side,z=cz+r.dx*side;if(v.walker&&habitat&&(habitat.structureBlocked(x,z,.25)||water(x,z)))continue;v.x=x;v.z=z;found=true;break}
if(!found){v.speed=0;v.obstructed=true;v.blockedFor=(v.blockedFor||0)+dt}else{v.blockedFor=0;v.obstructed=false}
const target=Math.atan2(r.dx*v.dir,r.dz*v.dir);v.yaw=target;const k=dt?1-Math.exp(-dt*13):1;v.rx=mix(v.rx??v.x,v.x,k);v.rz=mix(v.rz??v.z,v.z,k);v.ryaw=Scale.angle(v.ryaw??target,target,k);return found}
let scheduleEpoch=0,activeWalkerCount=0,activeCarCount=0;
function avoidTraffic(v){
 if(!v.walker){
  const s=vehicleSpecs[v.model];
  if(jeeva.hazard(v,player,s.width,s.len/2,currentRain>.4))return true;
  for(let i=0;i<activeWalkerCount;i++)if(!walkers[i].obstructed&&jeeva.hazard(v,walkers[i],s.width,s.len/2,currentRain>.4))return true;
  return false
 }
 if(elapsed<v.yieldUntil)return true;
 for(let i=-1;i<activeCarCount;i++){
  const car=i<0?player.car:traffic[i];
  if(!car||car.speed<1.2)continue;
  const s=vehicleSpecs[car.model];
  if(jeeva.hazard(car,v,s.width+.5,s.len/2,currentRain>.4)){
   v.yieldUntil=elapsed+.6;jeeva.reaction(v.citizenId);return true
  }
 }
 return false
}
function moveNpc(v,dt){if(v.walker&&v.citizenId&&v.scheduleAt!==scheduleEpoch){v.scheduleAt=scheduleEpoch;const c=jeeva.citizen(v.citizenId),dest=c&&places[c.place];v.plan=[];if(dest&&Math.hypot(dest.x-v.homeX,dest.z-v.homeZ)<v.radar&&Math.hypot(dest.x-v.x,dest.z-v.z)>12){const start=v.dir===1?v.r.b:v.r.a,end=nearNode(dest.x,dest.z);const p=window.GKPRouting.find(start,end,nodes,true);if(p.length>1&&p.every(n=>Math.hypot(n.x-v.homeX,n.z-v.homeZ)<v.radar))v.plan=p.slice(1).map(n=>n.key)}}if(v.offerUntil>elapsed){v.speed=0;positionMover(v,dt);return}const slow=v.walker?{mult:1,red:false}:streetTraffic(v),cap=v.walker?1.5:v.r.major?11:6.5;
 const junction=v.dir===1?v.r.b:v.r.a,gap=v.dir===1?v.r.len-v.p:v.p;
 let giveWay=false;
 if(!v.walker&&gap<Math.max(7,v.speed*1.4)&&junction.edges.length>2&&!slow.red){
  const lock=junction.reserved;
  if(lock&&lock.until>elapsed&&lock.owner!==v)giveWay=true;
  else if(!lock||lock.until<=elapsed)junction.reserved={owner:v,until:elapsed+1.65}
 }
 const front=avoidTraffic(v)||!v.walker&&(giveWay||slow.red||traffic.some((o,i)=>i<activeCarCount&&o!==v&&o.r===v.r&&o.dir===v.dir&&(o.p-v.p)*v.dir>0&&(o.p-v.p)*v.dir<Math.max(4,v.speed*.9))),crossing=[...activeCrossings].some(c=>Math.hypot(c.x-v.x,c.z-v.z)<(v.walker?4:12));
 v.braking=front||crossing;v.speed=mix(v.speed,v.braking?0:Math.min(cap,v.cruise)*slow.mult*(1-currentRain*.26),1-Math.exp(-dt*(v.braking?6:2)));if(crossing||front&&v.speed<.28){positionMover(v,dt);return}
 let remaining=v.speed*dt;for(let nstep=0;nstep<12&&remaining>0;nstep++){const available=v.dir===1?v.r.len-v.p:v.p;if(remaining<=available){v.p+=v.dir*remaining;break}remaining-=Math.max(0,available);const n=v.dir===1?v.r.b:v.r.a;
 const opts=n.edges.filter(r=>r!==v.r&&canUse(r,v.walker)&&(v.walker||!r.oneway||r.oneway===(r.a.key===n.key?1:-1))&&Math.hypot((r.a.x+r.b.x)*.5-v.homeX,(r.a.z+r.b.z)*.5-v.homeZ)<v.radar);
 if(opts.length){const planned=v.plan?.[0],nextFor=r=>r.a===n?r.b.key:r.a.key;const intended=opts.find(r=>nextFor(r)===planned);if(intended)v.plan.shift();else if(planned)v.plan=[];const old=v.yaw;opts.sort((a,b)=>{const turn=r=>Math.abs(Math.atan2(Math.sin(Math.atan2(r.dx*(r.a.key===n.key?1:-1),r.dz*(r.a.key===n.key?1:-1))-old),Math.cos(Math.atan2(r.dx*(r.a.key===n.key?1:-1),r.dz*(r.a.key===n.key?1:-1))-old)));return turn(a)-turn(b)});v.r=intended||opts[Math.floor(rng()*Math.min(2,opts.length))];v.dir=v.r.a.key===n.key?1:-1;v.p=v.dir===1?0:v.r.len}
 else if(v.walker){v.dir*=-1;v.p=clamp(v.p,0,v.r.len);v.speed=0;break}
 else if(!v.r.oneway){v.dir*=-1;v.p=v.dir===1?0:v.r.len;v.speed=0;break}
 else{const exits=n.edges.filter(r=>canUse(r,false)&&window.GKPRouting.canLeave(r,n));if(exits.length){v.r=exits[0];v.dir=window.GKPRouting.direction(v.r,n);v.p=v.dir===1?0:v.r.len;v.homeX=n.x;v.homeZ=n.z;v.speed=0;break}v.p=v.dir===1?v.r.len:0;v.speed=0;v.stuck=(v.stuck||0)+dt;if(v.stuck>6&&Math.hypot(v.x-player.x,v.z-player.z)>40){Object.assign(v,initMover(player.x,player.z));v.rx=v.x;v.rz=v.z;v.stuck=0}break}}
 positionMover(v,dt);
}
function trafficSpawn(x,z){
 let v;
 for(let n=0;n<7;n++){
  v=initMover(x,z);positionMover(v);
  if(Math.hypot(v.x-x,v.z-z)>22&&![...traffic,...vehicles].some(o=>!o.suppressed&&Math.hypot(o.x-v.x,o.z-v.z)<5))break
 }
 return v
}
for(let i=0;i<(GEO?85:35);i++)traffic.push(trafficSpawn(0,0))
for(let i=0;i<36;i++){let v=initMover(0,0,true);positionMover(v);walkers.push(v)}
let avatarFrames=null;const avatarMeshes=new Map();window.GKAvatar?.then(a=>{avatarFrames=a});
function avatarMesh(i){if(!avatarFrames)return null;if(avatarMeshes.has(i))return avatarMeshes.get(i);const a=[],verts=avatarFrames.frames[i];for(const f of avatarFrames.faces){const [p,q,r]=f.idx.map(j=>verts[j]);const n=norm(cross(q.map((x,j)=>x-p[j]),r.map((x,j)=>x-p[j])));tri(a,p,q,r,n,f.color)}const m=mesh(a);avatarMeshes.set(i,m);return m}
let jumpAt=-10;
let lastNPCReaction=-100,cheatTurbo=false,pendingCapture=null,currentRain=0,streetJob=null,hiredRide=null,streetPurchaseCount=0,lastVendorCall=-100,streetVisible=0,streetCustomers=0;let player={x:0,z:0,yaw:-Math.PI/2,speed:0,car:null},stage=0,phase=0,cash=500,begun=false,paused=false,camMode=0,gameTime=8*60,elapsed=0;
let playerLevel=0;let cameraYaw=null,orbitOffset=0,cameraPitch=.40,cameraZoom=7,footVX=0,footVZ=0,orbitDrag=null;
let mapZoom=3,waypoint=null,visited=new Set(['moh']),lastRegion='moh',gpsCache=null;
const step=(id,text,action='Check in')=>({...places[id],text,label:places[id].name.toUpperCase(),action});
const missions=[
 {name:'Mohaddipur courier',reward:250,steps:[step('moh','Collect a parcel at Mohaddipur Chowk.','Collect parcel'),step('golghar','Deliver the parcel to Golghar market.','Deliver parcel')]},
 {name:'Railway run',reward:350,steps:[step('station','Meet your passenger near Gorakhpur Junction.','Pick up passenger'),step('kauwa','Drop off at Kauwa Bagh Colony.','Drop off passenger')]},
 {name:'Medical express',reward:500,steps:[step('aiims','Collect supplies outside AIIMS.','Collect supplies'),step('brd','Deliver the supplies to BRD Medical College.','Deliver supplies')]},
 {name:'Lakeside weekend',reward:400,steps:[step('tara','Visit Taramandal Planetarium.','Check in'),step('nauka','Continue to Nauka Vihar on Ramgarh Tal.','Check in')]},
 {name:'Wildlife tour',reward:400,steps:[step('zoo','Visit the zoo entrance.','Check in'),step('khorabar','Drive toward Khorabar.','Check in')]},
 {name:'Old town heritage',reward:350,steps:[step('gita','Visit the Gita Press neighborhood.','Check in'),step('gorakhnath','Continue to Gorakhnath Mandir.','Check in')]},
 {name:'Eastern circuit',reward:550,steps:[step('cantt','Check in near Gorakhpur Cantt station.','Check in'),step('airport','Travel to the airport neighborhood.','Check in')]},
 {name:'Across the north',reward:650,steps:[step('rapti','Visit Rapti Nagar.','Check in'),step('bargadwa','Finish the city tour at Bargadwa.','Complete tour')]}
];
let legacySave=null;
try{legacySave=Scale.readSave(localStorage.getItem('gu_save_v2'))||Scale.readSave(localStorage.getItem('gu_save_backup'))}catch{}
try{const saved=legacySave;const older=JSON.parse(localStorage.getItem('gu_save'));if(saved&&Number.isInteger(saved.stage)&&saved.stage>=0&&saved.stage<=missions.length){stage=saved.stage;phase=Number.isInteger(saved.phase)&&saved.phase>=0&&saved.phase<2?saved.phase:0;cash=Math.max(0,Number(saved.cash)||0);streetJob=Street.validJob(saved.streetJob,places)?saved.streetJob:null;streetPurchaseCount=Math.max(0,Math.min(100000,Number(saved.streetPurchaseCount)||0));visited=new Set(Array.isArray(saved.visited)?saved.visited:['moh']);const position=Scale.migratePosition(saved,bounds);if(position&&!water(position.x,position.z)){Object.assign(player,position);if(Number.isFinite(saved.position.height))playerLevel=clamp(saved.position.height,-4,7)}}else if(older)cash=Math.max(0,Number(older.cash)||0)}catch(e){}
if(GEO){const near=roadNear(player.x,player.z);let migrated=false;try{migrated=!!localStorage.getItem('gu_map_v7')}catch{}if(near.r&&legacySave?.version!==5&&(near.d>3||!migrated)){const r=near.r,d=clamp((player.x-r.a.x)*r.dx+(player.z-r.a.z)*r.dz,0,r.len);player.x=r.a.x+r.dx*d;player.z=r.a.z+r.dz*d;player.yaw=Math.atan2(r.dx,r.dz);try{localStorage.setItem('gu_map_v7','1')}catch{}}}
const jeeva=window.GKPJeeva.create({places,saved:legacySave?.jeeva,legacyCash:cash});cash=jeeva.balance();gameTime=jeeva.minute();
function cityWeather(){const c=window.GKPSettings.get().weather;if(c&&c!=='auto')return c;const x=Math.sin((gameTime+jeeva.day()*171)*.0065);return x>.82?'rain':x>.40?'cloudy':'clear'}
let saveWarning=false,lastAutosave=0;
function save(){
 try{
  const old=localStorage.getItem('gu_save_v2'),previous=Scale.readSave(old);
  if(previous&&old.length<1500000){
   if(previous.version!==5&&!localStorage.getItem('gu_before_v13'))localStorage.setItem('gu_before_v13',old);
   localStorage.setItem('gu_save_backup',old)
  }
  const position={x:boatTrip?.dock.x??player.x,z:boatTrip?.dock.z??player.z,yaw:player.yaw,height:playerLevel};
  const ride=vehicles.indexOf(player.car);
  const data={pass:activeInterior?.type==="passenger"?activeInterior:null,version:5,worldScale:1,zone:Scale.zone(position.x,position.z),stage,phase,cash:jeeva.balance(),streetJob,streetPurchaseCount,visited:[...visited],position,ride,garage:vehicles.map(({x,z,yaw,condition,model})=>[x,z,yaw,condition??100,model]),jeeva:jeeva.snapshot()};
  localStorage.setItem('gu_save_v2',JSON.stringify({...data,check:Scale.checksum(data)}));return true
 }catch{if(!saveWarning){saveWarning=true;toast('Device save failed. Check free storage.')}return false}
}
if(legacySave?.version===5&&Array.isArray(legacySave.garage)){
 vehicles.forEach((v,i)=>{
  const row=legacySave.garage[i];if(!Array.isArray(row)||row.length!==5||!row.every(Number.isFinite)||row[4]!==v.model)return;
  const [x,z,yaw,condition]=row;if(Math.hypot(x,z)>=bounds||water(x,z))return;
  Object.assign(v,{x,z,yaw,condition:clamp(condition,0,100),r:roadNear(x,z).r});
  if(i===legacySave.ride&&dist(x,z)<1)player.car=v
 })
}
spaceParking();if(player.car)player.car.suppressed=false;
// Foot collision and spawn recovery use the same oriented parked-car footprint.
function parkedAt(x,z,pad,ignore=null){
 for(const v of vehicles){
  if(v===ignore||v.suppressed||Math.abs(v.x-x)>7||Math.abs(v.z-z)>7)continue;
  const dx=x-v.x,dz=z-v.z,s=vehicleSpecs[v.model],c=Math.cos(v.yaw),t=Math.sin(v.yaw);
  if(Math.abs(dx*c-dz*t)>s.width/2+pad||Math.abs(dx*t+dz*c)>s.len/2+pad)continue;
  if(Math.abs((v.r?roadLevel(v.r,v.x,v.z):surfaceLevel(v.x,v.z,0))-playerLevel)<1.9)return v
 }
 return null
}
function recoverFoot(){
 if(player.car)return;
 const v=parkedAt(player.x,player.z,.3);if(!v)return;
 for(const side of [-1,1])for(const offset of [-.12,-1,1,-2,2]){
  const [x,z]=socket(v,side*(vehicleSpecs[v.model].width/2+1.25),offset);
  if(!parkedAt(x,z,.38)&&!worldBlocked(x,z,.38)&&Math.abs(surfaceLevel(x,z,playerLevel)-playerLevel)<1.2){
   Object.assign(player,{x,z,yaw:v.yaw});return
  }
 }
}
recoverFoot();
function storyChange(delta,label,award=null){if(!jeeva.transaction(delta,label,award))return false;cash=jeeva.balance();return true}
function bindCitizen(v,index){const excluded=walkers.filter(w=>w!==v&&w.citizenId).map(w=>w.citizenId);v.citizenId=jeeva.chooseCitizen(v,excluded);if(v.citizenId){v.model=Number(v.citizenId.split(':').at(-1))%peopleModels.length;v.scheduleAt=-1;v.plan=[]}}
walkers.forEach(bindCitizen);
function localResident(range=4){return walkers.slice(0,Math.ceil((streetSettings().people||0)*Street.crowd(gameTime,currentRain))).filter(v=>!v.obstructed&&v.citizenId&&dist(v.x,v.z)<range).sort((a,b)=>dist(a.x,a.z)-dist(b.x,b.z))[0]||null}
function openResident(v){if(!v||player.car||dist(v.x,v.z)>4.2)return false;const c=jeeva.meet(v.citizenId);if(!c)return false;save();paused=true;clearKeys();$('panel').classList.remove('hidden');$('panelKicker').textContent='JEEVA • LOCAL RESIDENT';const p=$('panelContent');p.replaceChildren();const h=document.createElement('h2');h.textContent=c.name;p.append(h);const desc=document.createElement('p');desc.textContent=c.role+' · '+places[c.home].name+' · '+c.activity;p.append(desc);const answer=document.createElement('p');answer.textContent='नमस्ते!';p.append(answer);
 const profile=document.createElement('p');profile.textContent='Familiarity '+c.relationship.meetings+' · Trust '+c.relationship.trust+'/100';p.append(profile);
 const input=document.createElement('input');input.setAttribute?.('aria-label','Message resident');input.placeholder='Say something in Hindi, English or Hinglish';input.maxLength=200;input.className='street-dialog-input';p.append(input);
 const talk=text=>{if(!String(text).trim())return;const r=jeeva.talk(c.id,text,false);answer.textContent=r.text;profile.textContent='Trust '+(r.relationship?.trust??c.relationship.trust)+'/100'+(r.relationship?.friend?' · Friend':'');save();if(window.GKPSettings.get().vendorVoice&&typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance==='function'){try{const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^hi(-|_)/i.test(v.lang));if(voice&&!speechSynthesis.speaking){const u=new SpeechSynthesisUtterance(r.text);u.lang='hi-IN';u.voice=voice;speechSynthesis.speak(u)}}catch{}}};
 streetButton(p,'SEND',()=>{talk(input.value);input.value=''},true);for(const [title,line] of [['Greet','Namaste'],['Ask about work','Kaam kya karte ho?'],['Hobbies','What is your hobby?'],['Ask for friendship','Dost banoge?'],['Ask for directions','Rasta batao']])streetButton(p,title,()=>talk(line));streetButton(p,'BACK TO STREET',hidePanel);return true}
function meetingTarget(){const v=jeeva.invitation();return v?.status==='accepted'&&places[v.place]?{...places[v.place],label:'MEET FRIEND'}:null}
function finishMeeting(){if(!jeeva.finishMeet(player))return false;waypoint=null;gpsCache=null;save();updateMission();toast('Friend meetup complete!');return true}

function target(){return stage<missions.length?missions[stage].steps[phase]:null;}
function navTarget(){return waypoint||meetingTarget()||(streetJob?{...places[streetJob.to],label:'DELIVERY • '+streetJob.destination.toUpperCase()}:target())}
function nearNodes(x,z,mode='any',limit=1){const nearby=new Set();for(const k of nearbyBuckets(x,z,120))for(const r of roadBuckets.get(k)||[])for(const v of [r.a,r.b])nearby.add(v);const R=window.GKPRouting;return [...(nearby.size?nearby:nodes.values())].filter(v=>v.edges.some(r=>mode==='out'?R.canLeave(r,v,false):mode==='in'?R.canArrive(r,v,false):R.allowed(r,true))).map(v=>({v,d:(v.x-x)**2+(v.z-z)**2})).sort((a,b)=>a.d-b.d).slice(0,limit).map(a=>a.v)}
function nearNode(x,z,mode='any'){return nearNodes(x,z,mode,1)[0]||null}
function connectedRoute(x,z,tx,tz,walk){const aa=nearNodes(x,z,walk?'any':'out',3),bb=nearNodes(tx,tz,walk?'any':'in',3);for(const a of aa)for(const b of bb){const path=window.GKPRouting.find(a,b,nodes,walk);if(path.length>1||a===b&&path.length)return path}return[]}
function routeTo(t){if(!t)return [];const walk=!player.car;
if(gpsCache&&gpsCache.tx===t.x&&gpsCache.tz===t.z&&gpsCache.walk===walk&&dist(gpsCache.x,gpsCache.z)<3)return gpsCache.path;
const path=connectedRoute(player.x,player.z,t.x,t.z,walk);gpsCache={x:player.x,z:player.z,tx:t.x,tz:t.z,walk,path};return path}

function meters(d){const m=Math.round(d*WORLD_SCALE);return m>=1000?(m/1000).toFixed(m>=10000?1:2)+' km':m+' m'}
function travelTo(l){if(!l)return;seatMotion=null;if(boatTrip)endBoat();if(hiredRide)finishRide('Ride ended before fast travel');ensureChunks(l.x,l.z,180);let x=l.x,z=l.z;for(let d=0;d<50&&worldBlocked(x,z,1.3);d+=5){let a=d*1.4;x=l.x+Math.cos(a)*d;z=l.z+Math.sin(a)*d}if(worldBlocked(x,z,1.3)){toast('This location is not accessible. Choose another landmark.');return}
 activeInterior=null;player.x=x;player.z=z;playerLevel=l.id==='charphatak'?0:l.id==='kauwaunderpass'?-3.4:surfaceLevel(x,z,0);player.speed=0;const n=GEO?nearNode(l.x,l.z,'out'):node(l),r=n?.edges.find(e=>window.GKPRouting.canLeave(e,n,false));if(r){let dir=r.a.key===n.key?1:-1;player.yaw=Math.atan2(r.dx*dir,r.dz*dir)}if(player.car){Object.assign(player.car,{x,z,speed:0,yaw:player.yaw})}recoverFoot();waypoint=null;visited.add(l.id);gpsCache=null;cameraPos=null;cameraYaw=player.yaw;footVX=footVZ=0;orbitOffset=0;save();hidePanel();hud();toast('Arrived at '+l.name)}
function dist(x,z){return Math.hypot(x-player.x,z-player.z)}
function blocked(x,z,r){return worldBlocked(x,z,r)}
function vehicleClear(x,z,r){
 const v=player.car;
 if(!v)return !parkedAt(x,z,.28)&&!blocked(x,z,r);
 const s=vehicleSpecs[v.model],reach=Math.max(0,(s.len-s.width)/2);
 const count=Math.max(1,Math.ceil(reach/(r*.85)));
 // Ignore sideways sliding on contact. Probe the full body, including the overhangs.
 for(let i=-count;i<=count;i++){
  const d=i*reach/count,a=x+d*Math.sin(player.yaw),b=z+d*Math.cos(player.yaw);
  if(parkedAt(a,b,r*.83,v)||blocked(a,b,r))return false
 }
 return true
}
function move(x,z,r){const usable=(a,b)=>vehicleClear(a,b,r)&&(Math.abs(playerLevel)<1.2||Math.abs(surfaceLevel(a,b,playerLevel)-playerLevel)<1.25);if(usable(x,z)){player.x=x;player.z=z;return true}if(player.car)return false;if(usable(x,player.z)){player.x=x;return true}if(usable(player.x,z)){player.z=z;return true}return false}
const keys={};const key=k=>keys[k]===true;let toastT;
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('show'),2700)}
function nearest(range=9){let a=null,m=Infinity;for(const v of vehicles){if(v.hired||v.suppressed)continue;const d=dist(v.x,v.z);if(d<m&&Math.abs((v.r?roadLevel(v.r,v.x,v.z):surfaceLevel(v.x,v.z,0))-playerLevel)<2.1){m=d;a=v}}return m<range?a:null}
function toggleVehicle(){
 if(!begun||paused||activeInterior||boatTrip||seatMotion||window.GKPhone?.isOpen()||elapsed-jumpAt<.78)return;
 if(hiredRide){finishRide('Ride stopped');return}
 const enter=!player.car,v=player.car||nearest();
 if(!v)return toast('Walk within 9 metres of a parked vehicle.');
 if(Math.abs(enter?v.speed:player.speed)>.6)return toast('Wait for the vehicle to stop');
 const s=vehicleSpecs[v.model],dx=player.x-v.x,dz=player.z-v.z;
 const start={x:dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw),z:dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw)};
 const route=Scale.approach(start,s,(u,t)=>{
  const [x,z]=socket(v,u,t);
  return blocked(x,z,.38)||Math.abs(surfaceLevel(x,z,playerLevel)-playerLevel)>1.2||
   !!parkedAt(x,z,.3,v)
 },!enter);
 if(!route)return toast('Driver side blocked. Move to an open space.');
 if(!enter)v.r=roadNear(v.x,v.z).r;
 Object.assign(v,{speed:0,yawRate:0,steer:0,braking:true});
 seatMotion={v,enter,route,time:elapsed,duration:route.length/2.5+1.35};
 playPose(enter?'enter':'exit',seatMotion.duration);
 if(camMode>=3)camMode=0;
 orbitOffset=0;clearKeys()
}

const shopHours=()=>jeeva.businessOpen(8,22);
function nearbyShop(){if(player.car)return null;let nearest=null,d=4.2;for(const k of nearbyBuckets(player.x,player.z,8))for(const shop of chunks.get(k)?.shops||[]){const v=dist(shop.x,shop.z);if(v<d){nearest=shop;d=v}}return nearest}
// Story street economy is deliberately local and separate from authenticated online balances.
// Keep the selected GPU preset; cap effective detail only in adaptive CPU compatibility mode.
function effectiveQuality(){const q=window.GKPSettings.preset();if(!software||!window.GKPSettings.get().adaptive)return q;return{...q,label:'Low',scale:Math.min(q.scale,.60),view:Math.min(q.view,175),detail:0,cars:Math.min(q.cars,20),people:Math.min(q.people,14),effects:false}}
const streetSettings=effectiveQuality;
function streetFactor(){return streetSettings().propsDensity??1}
function visibleVendor(v){return true} // Interactive sites remain present at every prop density.
function nearbyVendor(range=5.1){if(!Street||!habitat)return null;let best=null,d=range;for(const k of nearbyBuckets(player.x,player.z,range+2))for(const v of chunks.get(k)?.street?.vendors||[]){if(!visibleVendor(v)||v.underbridge&&Math.abs(playerLevel)>1.2)continue;const n=dist(v.x,v.z);if(n<d){best=v;d=n}}return best}
function vendorOpen(v){const c=Street.catalog[v.type];return !!c&&jeeva.businessOpen(c.start,c.end)&&Street.isOpen(v,gameTime,currentRain)}
function sayVendor(v,force=false){if(!v||!vendorOpen(v)||!begun||(!force&&elapsed-lastVendorCall<18))return;lastVendorCall=elapsed;const c=Street.catalog[v.type],line=v.seed>.48?c.bho:c.call;toast(line);if(!window.GKPSettings.get().sound||window.GKPSettings.get().vendorVoice===false)return;try{if(typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance==='function'&&!speechSynthesis.speaking){const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^hi(-|_)/i.test(v.lang));if(voice){const u=new SpeechSynthesisUtterance(line);u.lang='hi-IN';u.voice=voice;u.rate=.94;u.pitch=1;speechSynthesis.speak(u)}}}catch{}}
function streetButton(parent,text,fn,primary=false){const b=document.createElement('button');b.className=primary?'play':'outline';b.textContent=text;b.addEventListener('click',fn);parent.append(b);return b}
function finishJob(){if(!streetJob||!places[streetJob.to]||dist(places[streetJob.to].x,places[streetJob.to].z)>13)return false;const reward=streetJob.reward;streetJob=null;waypoint=null;gpsCache=null;storyChange(reward,'Local delivery completed');save();updateMission();toast('सामान पहुँच गया! • Delivery complete +₹'+reward);speakClip('mission_success');return true}
function chooseJob(v){if(streetJob){toast('Finish the current local delivery first');return}const choices=['moh','golghar','station','kauwa','civil','padley','nauka'].map(id=>places[id]).filter(p=>p&&p.id!==v.place&&Math.hypot(p.x-v.x,p.z-v.z)>28);if(!choices.length)return;choices.sort((a,b)=>Math.hypot(a.x-v.x,a.z-v.z)-Math.hypot(b.x-v.x,b.z-v.z));const dest=choices[Math.floor(v.seed*Math.min(choices.length,4))];streetJob=Street.newJob(v,dest);if(!streetJob)return;waypoint=null;gpsCache=null;save();updateMission();hidePanel();toast('Delivery accepted • '+dest.name+' · ₹'+streetJob.reward)}
function chargeStory(n,label='Street purchase'){if(!storyChange(-n,label))return false;save();updateMission();return true}
function startRide(destination,price){
 if(!destination||player.car||hiredRide)return false;
 const path=connectedRoute(player.x,player.z,destination.x,destination.z,false),links=window.GKPRouting.links(path);
 if(path.length<2||links.length!==path.length-1){toast('No connected driving route to that stop');return false}
 if(!chargeStory(price,'Auto-rickshaw fare')){toast('Not enough story credits');return false}
 const first=links[0],v={...first,p:first.dir===1?0:first.r.len,walker:false,model:9,kind:'Hired e-rickshaw',speed:0,condition:100,hired:true};positionMover(v);vehicles.push(v);
 player.car=v;Object.assign(player,{x:v.x,z:v.z,yaw:v.yaw,speed:0});playerLevel=roadLevel(v.r,v.x,v.z);hiredRide={v,links,index:0,destination:destination.name};cameraPos=null;cameraYaw=player.yaw;hidePanel();toast('रिक्शा चल पड़ा! • F to stop ride');return true
}
function finishRide(message){if(!hiredRide)return;const v=hiredRide.v;hiredRide=null;player.speed=0;player.car=null;const at=vehicles.indexOf(v);if(at>=0)vehicles.splice(at,1);for(const side of [1,-1]){const nx=player.x+Math.cos(player.yaw)*1.8*side,nz=player.z-Math.sin(player.yaw)*1.8*side;if(!worldBlocked(nx,nz,.45)){player.x=nx;player.z=nz;break}}cameraPos=null;footVX=footVZ=0;save();toast(message)}
function advanceRide(dt){if(!hiredRide)return;const ride=hiredRide,v=ride.v,rule=streetTraffic(v),cross=Math.abs(playerLevel)<1.5&&crossings.some(c=>trainBlocks(c)&&dist(c.x,c.z)<10),front=traffic.some(o=>o.r===v.r&&o.dir===v.dir&&(o.p-v.p)*v.dir>0&&(o.p-v.p)*v.dir<5);v.speed=mix(v.speed,rule.red||cross||front?0:6*rule.mult,1-Math.exp(-dt*5));let amount=v.speed*dt;while(amount>0){const remain=v.dir===1?v.r.len-v.p:v.p;if(amount<remain){v.p+=amount*v.dir;break}amount-=remain;if(++ride.index>=ride.links.length){v.p=v.dir===1?v.r.len:0;positionMover(v,dt);Object.assign(player,{x:v.x,z:v.z,yaw:v.yaw});finishRide('Arrived • '+ride.destination);return}Object.assign(v,ride.links[ride.index]);v.p=v.dir===1?0:v.r.len}positionMover(v,dt);Object.assign(player,{x:v.x,z:v.z,yaw:v.yaw,speed:v.speed});}
let openQuote=null,previewShirt=null;
const colours=['Teal','Terracotta','Linen','Olive','Marigold','Indigo'];
function fitIndex(){return previewShirt??jeeva.shirt()}
function dressed(moving,phase,detail){const i=fitIndex();return moving?walkModel(i,phase,detail):peopleModels[i]}
function checkoutPanel(seller,item,price,kind,shirt){
 let q=jeeva.offerItem(seller,item,price,kind,shirt);
 if(!q){toast('Sold out today or already owned');return}
 openQuote=q.token;
 const p=activityPanel(item,'₹'+cash+' in your wallet · '+q.remaining+' left today'+(q.visits?' · Welcome back!':''));
 const response=document.createElement('p');p.append(response);
 const amount=document.createElement('input');amount.type='number';amount.className='street-dialog-input';amount.min=1;amount.value=String(Math.max(1,Math.floor(price*.88)));amount.setAttribute?.('aria-label','Your offer in game rupees');p.append(amount);
 const offer=streetButton(p,'Make an offer',()=>{
  const next=jeeva.bargain(q.token,Number(amount.value));
  if(!next){response.textContent='Offer a whole amount below ₹'+q.ask;return}
  q=next;response.textContent=({refused:'इतने में नहीं होगा। Too low.',counter:'थोड़ा और दीजिए। Best offer ₹'+q.ask,accepted:'ठीक है! Agreed at ₹'+q.ask})[q.reply];
  amount.value=String(Math.max(1,q.ask-1));offer.disabled=q.round>=2;pay.textContent='Pay cash · ₹'+q.ask
 });
 const pay=streetButton(p,'Pay cash · ₹'+price,()=>{
  if(openQuote!==q.token)return;
  const r=jeeva.checkout(q.token);if(!r){response.textContent='Insufficient cash or expired offer. No charge.';return}
  streetPurchaseCount++;cash=jeeva.balance();save();updateMission();hidePanel();
  toast(item+' · Paid ₹'+(r.amount+r.change)/100+' · Change ₹'+r.change/100);
  playPose(kind==='drink'?'drink':kind==='food'?'eat':'wallet',2.4)
 },true);
 streetButton(p,'Cancel',hidePanel)
}
function wardrobe(seller){
 const p=activityPanel('Cloth house','Try a cotton shirt. Your selection is local to this game.');
 for(let i=0;i<colours.length;i++){
  const owned=jeeva.wallet().wardrobe.includes(i);
  const b=streetButton(p,colours[i]+(owned?' · Wear':' · Try on ₹120'),()=>{
   if(owned){jeeva.wear(i);save();hidePanel();return}
   previewShirt=i;hidePanel();playPose('wallet',2);
   const until=elapsed+1.6;
   function preview(){
    if(previewShirt!==i)return;
    if(paused||window.GKPhone?.isOpen()||!currentPose()){previewShirt=null;return}
    if(elapsed<until){requestAnimationFrame(preview);return}
    previewShirt=null;checkoutPanel(seller,colours[i]+' shirt',120,'shirt',i)
   }
   requestAnimationFrame(preview)
  });b.style.borderLeft='12px solid '+shirts[i]
 }
 streetButton(p,'Back',hidePanel)
}
function atMachine(){
 const l=jeeva.lifeDashboard(),book=jeeva.wallet(),id=jeeva.nextId();
 const p=activityPanel('GKP • Cash point','Game only · Bank ₹'+l.bank+' · Cash ₹'+cash+' · Machine ₹'+book.atm);
 const amount=document.createElement('input'),pin=document.createElement('input');
 pin.type='password';pin.inputMode='numeric';pin.maxLength=4;pin.placeholder='Fictional game PIN only';pin.autocomplete='off';pin.className='street-dialog-input';
 amount.type='number';amount.min=1;amount.placeholder='Amount in game rupees';amount.className='street-dialog-input';
 if(l.hasPin)p.append(amount);p.append(pin);
 const hint=document.createElement('p');hint.textContent='Never use a real PIN.';p.append(hint);
 const expires=performance.now()+60000;
 for(const action of l.hasPin?['withdraw','deposit']:['set'])streetButton(p,action==='set'?'Create game PIN':action.toUpperCase(),()=>{
  if(performance.now()>expires){hidePanel();toast('Session expired');return}
  const n=Number(amount.value);
  const confirm=()=>{
   const r=jeeva.bank(action,n,pin.value,'',id);pin.value='';cash=jeeva.balance();save();updateMission();
   if(!r.ok){hint.textContent=r.text;return}
   if(action==='set'){atMachine();return}
   hidePanel();playPose('wallet',1.8);toast('Cash ₹'+cash+' · Bank ₹'+jeeva.lifeDashboard().bank)
  };
  if(action==='set')return confirm();
  for(const b of p.querySelectorAll?.('button')||[])b.remove();
  amount.disabled=true;hint.textContent=action+' ₹'+n+'? Confirm to complete.';
  streetButton(p,action==='withdraw'?'Collect cash':'Confirm deposit',confirm,true);streetButton(p,'Cancel',hidePanel)
 });
 streetButton(p,'Cancel',hidePanel)
}
function openVendor(v){
 if(!v)return;if(!vendorOpen(v)){const c=Street.catalog[v.type];toast('दुकान बंद है • '+String(c.start).padStart(2,'0')+':00–'+String(c.end).padStart(2,'0')+':00');return}
 if(player.car&&Math.abs(player.speed)>1.2){toast('Stop your vehicle first');return}
 const c=Street.catalog[v.type];if(v.type==='chai'){toast(c.call);speakClip('tea_break')}else sayVendor(v,true);paused=true;clearKeys();$('panel').classList.remove('hidden');$('panelKicker').textContent='STREET LIFE · SIMULATED VENDOR';const p=$('panelContent');p.replaceChildren();
 const h=document.createElement('h2');h.textContent=c.name+' · '+c.hi;p.append(h);const desc=document.createElement('p');desc.textContent=v.location+' · '+c.call+' · Opens '+c.start+':00–'+c.end+':00';p.append(desc);
 const wallet=document.createElement('p');wallet.className='street-wallet';wallet.textContent='Story wallet ₹'+cash+' · fictional in-game purchases';p.append(wallet);
 const list=document.createElement('div');list.className='street-menu';p.append(list);
 const seller=v.type+':'+Math.round(v.x)+','+Math.round(v.z);
 for(const [item,price] of c.items)streetButton(list,item+' · ₹'+price,()=>checkoutPanel(seller,item,price,foodPose(item)==='drink'?'drink':foodPose(item)?'food':'goods'));
 if(c.kind==='repair')streetButton(p,'REPAIR VEHICLE · ₹45',()=>{const car=player.car||nearest();if(!car){desc.textContent='Park a vehicle within reach and try again.';return}if(car.condition===undefined||car.condition>=100){desc.textContent='Your vehicle is already in good condition.';return}const amount=45;if(!chargeStory(amount,'Vehicle service')){desc.textContent='Not enough story credits.';return}car.condition=100;wallet.textContent='Story wallet ₹'+cash;desc.textContent='Vehicle serviced · 100% condition';toast('गाड़ी ठीक हो गई!')});
 if(c.kind==='ride'){if(player.car)desc.textContent='Exit your vehicle to hire a ride.';else for(const dest of ['moh','golghar','station','kauwa','civil','padley','nauka'].map(id=>places[id]).filter(l=>l&&dist(l.x,l.z)>24).sort((a,b)=>dist(a.x,a.z)-dist(b.x,b.z)).slice(0,4)){const n=Street.fare(dist(dest.x,dest.z));streetButton(list,dest.name+' · ₹'+n,()=>startRide(dest,n))}}
 else streetButton(p,streetJob?'DELIVERY IN PROGRESS':'ACCEPT LOCAL DELIVERY JOB',()=>chooseJob(v));
 streetButton(p,'BACK TO STREET',hidePanel,true)
}
function streetInteract(){if(seatMotion)return;if(!begun||paused||activeInterior)return;if(boatTrip){endBoat();return}if(finishJob())return;const v=nearbyVendor(player.car?7.5:5.1);if(v){if(player.car&&Street.catalog[v.type].kind!=='repair'){toast('Exit your vehicle to visit the vendor');return}openVendor(v);return}
 if(!player.car){const animal=[...liveAnimals.values()].filter(a=>dist(a.x,a.z)<3.5).sort((a,b)=>dist(a.x,a.z)-dist(b.x,b.z))[0];if(animal){animal.interactUntil=(animal.clock||0)+5;toast(['dog','cat','cow','goat'].includes(animal.species)?'You quietly greet the '+animal.species+'.':'You watch the '+animal.species+' from a safe distance.');return}}
 if(!tryActivity())toast('Approach a street vendor, public activity, repair stall, rickshaw stand or animal.')}
const streetScene=Street&&window.GKPStreetScene.create({mesh,box,cylinder,ellipsoid,limb,tri,quad,draw,drawAssetSized,drawLibrary,sign:landmarkSign,person:(i,x,z,yaw,pose,scale)=>draw(pose?walkModel(i%peopleModels.length,pose,1):peopleModels[i%peopleModels.length],x,.10,z,yaw,scale),frontLight,software});
function renderStreet(quality,day,dt){
 streetVisible=0;streetCustomers=0;if(!streetScene||!habitat)return;const density=streetFactor(),radius=[58,102,125,150][quality.detail]||102,near=[],props=[];
 for(const m of chunks.values()){if(!m.street||Math.hypot(m.center[0]-eye[0],m.center[1]-eye[2])>radius+CHUNK*.72)continue;
 for(const v of m.street.vendors){const d=Math.hypot(v.x-eye[0],v.z-eye[2]);if(d<radius&&visibleVendor(v)&&visibleSphere(v.x,terrainHeight(v.x,v.z)+2,v.z,4))near.push({v,d})}
 for(const v of [...m.street.props,...m.street.patches]){const d=Math.hypot(v.x-eye[0],v.z-eye[2]);if(d<radius*.85&&(v.kind==='signal'||v.seed===undefined||v.seed<Math.min(1,density))&&visibleSphere(v.x,terrainHeight(v.x,v.z)+1.5,v.z,3))props.push({v,d})}}
 near.sort((a,b)=>a.d-b.d);props.sort((a,b)=>a.d-b.d);let customers=software?Math.min(3,Math.floor((quality.people||12)*.2)):Math.floor((quality.people??15)*Street.crowd(gameTime,currentRain)*.45);const vendorLimit=software?5:Math.max(9,Math.round([9,18,29,40][quality.detail]*Math.max(.65,density))),propLimit=software?8:Math.round([16,36,60,86][quality.detail]*density);
 for(const {v,d} of near.slice(0,vendorLimit)){const open=vendorOpen(v);const count=open&&d<45?Math.min(customers,Math.round(2*Street.crowd(gameTime,currentRain))):0;customers-=count;streetCustomers+=count;streetVisible++;streetScene.vendor({...v,customerSafe:(x,z,r)=>habitat.clear(x,z,r)},{open,detail:quality.detail,day,time:elapsed,near:d,rain:currentRain,customerCount:count})}
 for(const {v,d} of props.slice(0,propLimit))streetScene.prop(v,quality.detail,day,gameTime,d);
}
function callPatrol(kind,witness='player'){
 if(!begun||activeInterior||boatTrip)return false;
 const choices=nearNodes(player.x,player.z,'out',200).filter(v=>dist(v.x,v.z)>50&&dist(v.x,v.z)<240);
 const targets=nearNodes(player.x,player.z,'in',4);
 for(const [i,origin] of choices.slice(0,6).entries())for(const goal of targets){
  const path=window.GKPRouting.find(origin,goal,nodes,false);
  if(path.length<2||path.length>100||dist(goal.x,goal.z)>65)continue;
  const route=path.map((n,j)=>{
   const next=path[j+1]||path[j-1],edge=n.edges.find(e=>e.a===next||e.b===next);
   if(!edge)return n;
   const dir=(edge.a===n?1:-1)*(j===path.length-1?-1:1),lane=Math.min(2,edge.width*.23)*dir;
   return {x:n.x+edge.dz*lane,z:n.z-edge.dx*lane}
  });
  const ok=jeeva.dispatch(kind,'Patrol '+(i+1),route,player,witness);if(ok)save();return ok
 }
 return false
}
let reportCooldown=0;
function patrolTick(dt){
 const c=jeeva.incident();if(!c||!['assigned','approach','attending'].includes(c.status))return;
 const hold=c.status==='assigned'&&(streetTraffic(c).red||[...activeCrossings].some(p=>Math.hypot(p.x-c.x,p.z-c.z)<10));
 jeeva.respond(dt,hold)
}
function patrolDraw(q,day,dt){
 const c=jeeva.incident();if(!c||['cancelled','resolved'].includes(c.status))return;
 const v=c.park||c;if(dist(v.x,v.z)>q.view)return;
 const car={...v,model:1,speed:c.park?0:8};renderVehicle(car,q,day,dt);
 const lift=surfaceLevel(v.x,v.z,0);
 for(const side of [-1,1])draw(prop('beacon'+side,g=>box(g,side*.27,0,0,.49,.14,.25,side<0?'#2864f6':'#ef3937')),v.x,1.87+lift,v.z,v.yaw,1,1,1,0,Math.sin(elapsed*10)*side>0?4:.1);
 if(c.park)draw(c.status==='approach'?walkModel(4,Math.floor(elapsed*8)%8,q.detail):peopleModels[4],c.x,.2+surfaceLevel(c.x,c.z,0),c.z,c.yaw)
}
function streetTraffic(v){if(!habitat)return {mult:1,red:false};let mult=1,red=false;for(const k of nearbyBuckets(v.x,v.z,15)){const plan=chunks.get(k)?.street;if(!plan)continue;
 if(plan.vendors.some(p=>(!p.underbridge||Math.abs(v.r?roadLevel(v.r,v.x,v.z):playerLevel)<1.2)&&visibleVendor(p)&&vendorOpen(p)&&Math.hypot(p.x-v.x,p.z-v.z)<13))mult=Math.min(mult,.58);
 if(plan.patches.some(p=>p.kind==='hump'&&Math.hypot(p.x-v.x,p.z-v.z)<4))mult=Math.min(mult,.44);
 if(plan.props.some(p=>p.kind==='signal'&&Street.signal(gameTime,p.seed*100)==='red'&&Math.hypot(p.nodeX-v.x,p.nodeZ-v.z)>1&&Math.hypot(p.nodeX-v.x,p.nodeZ-v.z)<7&&((p.nodeX-v.x)*Math.sin(v.yaw)+(p.nodeZ-v.z)*Math.cos(v.yaw))>0))red=true
 }return {mult,red}}
let activeInterior=null,restaurantMesh=null,interiorMesh=null,coachRoomMesh=null,airfieldMesh=null,trainingPlaneMesh=null;
// Passenger services use local coordinates. Long-haul air service is a compressed round trip.
const stations={station:'Gorakhpur Junction',cantt:'Gorakhpur Cantt',airport:'Gorakhpur Airport',away:'Lucknow · simulated terminal'};
const stages=['hall','ticket','checked','cabin','moving','arrived','exit'];
function validPass(a){
 return a?.type==='passenger'&&Object.hasOwn(stations,a.from)&&stages.includes(a.stage)&&
  [a.x,a.z,a.yaw,a.time].every(Number.isFinite)&&Math.abs(a.x)<=5&&Math.abs(a.z)<=8&&a.time>=0&&a.time<=30
}
function newPass(from){
 return {type:'passenger',from,stage:'hall',x:0,z:-6,yaw:0,time:0,tripId:'journey:'+jeeva.nextId()}
}
function terminalEntry(){
 if(!begun||paused||player.car||activeInterior||boatTrip||seatMotion)return;
 const origin=transitPlace();
 if(!origin){toast('Use J near a station or airport. See Trips on your phone.');return}
 activeInterior=newPass(origin.id);cameraYaw=player.yaw;cameraPos=null;clearKeys();save();syncCityAudio();
 toast('Walk forward to the counter • E to interact')
}
const airTrip=a=>['airport','away'].includes(a.from);
const destination=a=>({airport:'away',away:'airport',station:'cantt',cantt:'station'})[a.from];
function servicePrompt(a){
 const air=airTrip(a),dest=stations[destination(a)],fare=air?180:25;
 switch(a.stage){
 case 'hall':return a.z>-.75?'S · Return to ticket counter':a.z<-5?'E · Leave  /  W · Ticket counter ahead':a.z<-3?'Walk to the amber counter':'E · '+dest+' · ₹'+fare+(air?' round trip':'');
 case 'ticket':return a.z>3.25?'S · Return to validation':a.z<1?'Walk to '+(air?'check-in':'platform access')+' · X to refund':'E · '+(air?'Check in baggage':'Validate ticket');
 case 'checked':return a.z<5?'Walk to '+(air?'Gate 2':'Platform 2')+' · X to refund':'E · Board for '+dest;
 case 'cabin':return a.z>.95?'S · Return to amber seat 4A':a.z<-.9?'Walk along aisle to amber seat 4A':'E · Sit in 4A and depart';
 case 'moving':return (air?(a.time<3?'Taxi':a.time<7?'Climb':a.time<15?'Cruise':'Landing'):'On board')+' · '+dest+' · '+Math.ceil((air?20:12)-a.time)+' s';
 case 'arrived':return a.z<4?'Walk forward to the exit':'E · Alight at '+dest;
 case 'exit':return a.z<4?'Walk to '+(a.from==='away'?'baggage claim':'the exit'):a.from==='away'?'E · Collect bag and check in for return':'E · Exit to '+stations[a.from]
 }
}
function passengerAction(a,cancel=false){
 const from=a.from;
 let stage;
 if(cancel){
  if(a.stage==='hall')return leaveInterior();
  if(!['checked','ticket'].includes(a.stage)||from==='away')return toast('Please finish this leg first');
  stage='hall'
 }else if(a.stage==='hall'){
  if(a.z<-5)return leaveInterior();
  if(Math.abs(a.z+2)<=1.25)stage='ticket'
 }else if(a.stage==='ticket'&&Math.abs(a.z-2)<=1.25)stage='checked';
 else if(a.stage==='checked'&&Math.abs(a.z-6)<=1.25)stage='cabin';
 else if(a.stage==='cabin'&&Math.abs(a.z)<=.95)stage='moving';
 else if(a.stage==='arrived'&&a.z>=4)stage='exit';
 else if(a.stage==='exit'&&a.z>=4)stage=from==='away'?'checked':'complete';
 if(!stage)return toast(servicePrompt(a));
 if(stage==='ticket')a.tripId='journey:'+jeeva.nextId();
 if(!jeeva.travel(a.tripId,from,stage))return toast(stage==='ticket'?'Check your balance or current booking':'Unable to change ticket');
 cash=jeeva.balance();a.stage=stage;clearKeys();
 if(stage==='complete'){travelTo(places[from]);return}
 if(stage==='hall'){a.tripId='journey:'+jeeva.nextId();toast('Ticket refunded')}
 if(stage==='cabin')Object.assign(a,{x:0,z:-3.06,yaw:0,time:0});
 if(stage==='moving')Object.assign(a,{seatStart:a.z,x:1.09,z:.04,yaw:0,time:0});
 if(stage==='exit')Object.assign(a,{from:jeeva.booking().from,x:0,z:-6,yaw:0});
 if(stage==='checked'&&from==='away')Object.assign(a,{x:0,z:1.4,yaw:0,time:0});
 save();updateMission()
}
function publicHall(air){
 return prop('hall'+air,g=>{
  const trim=air?'#1c6979':'#9e4335',tile=air?'#d6e0da':'#d7c9b2';
  box(g,0,-.16,0,13,.16,18,tile);
  for(let z=-8;z<9;z++)box(g,0,.006,z,12,.007,.015,'#afa996');
  for(const side of [-1,1]){
   box(g,side*1.1,.02,0,.12,.015,16,'#efaf39');
   box(g,side*5.95,0,0,.16,.94,18,trim);
   for(let z=-8;z<=8;z+=4){
    cylinder(g,side*5.9,.8,z,.14,3.55,'#e9e5d8');
    box(g,side*3.05,4.18,z,6.1,.15,.25,'#939b99');
    box(g,side*3,4.08,z,4.8,.08,.14,'#fff5d9');
    if(z<8)box(g,side*6,.95,z+2,.05,3.1,3.88,air?'#a8c6ce':'#b7c2b0')
   }
   for(let z=-5;z<=5;z+=2){
    box(g,side*4.2,.36,z,.95,.15,1.75,'#395967');box(g,side*4.63,.5,z,.12,.62,1.75,'#476b78');
    for(const k of [-.6,.6])box(g,side*4.2,0,z+k,.68,.38,.09,'#585758')
   }
   for(const z of [-2,2,6]){
    const x=side*2.3;
    box(g,x,0,z,1.62,1,.62,trim);box(g,x,1,z,1.74,.08,.76,'#ffdfab');
    box(g,x,1.08,z,.56,.34,.09,'#273d44');box(g,x,2.55,z,2,.54,.15,'#213b48');
    for(let k=0;k<3;k++)box(g,x-.3,2.64+k*.13,z-.081,.95,.045,.015,'#f6c250')
   }
  }
  // Public hall only. Keep the centre line clear for walking and wheelchair access.
  for(const side of [-1,1]){
   if(air){
    // Bag drop rollers, a check-in scale and a recessed luggage return belt.
    const x=side*3.04;
    box(g,x,.22,2,.75,.29,2.75,'#465359');
    for(let i=-7;i<=7;i++)limb(g,[x-.34,.53,2+i*.17],[x+.34,.53,2+i*.17],.064,.064,'#b3bfc2');
    box(g,x,.59,2.77,.54,.52,.41,'#ac5636');
    for(const h of [-.15,.15])box(g,x+h,1.11,2.77,.025,.18,.025,'#d0d8db');
    box(g,x,1.27,2.77,.32,.03,.04,'#242f39');
    for(let i=-3;i<=3;i++)box(g,side*5.84,1.02,i*2,.08,3.15,.062,'#f4f6f2');
    // Curved roof ribs and clerestory.
    for(let z=-6;z<=6;z+=3)for(let i=0;i<6;i++){
     const point=k=>[side*k,4.95-.021*k*k,z];
     limb(g,point(i),point(i+1),.075,.075,'#ced8da')
    }
   }else{
    // Masonry piers and the segmented arch of the ticket arcade.
    for(const z of [-4,0,4]){
     const point=k=>[side*5.65,2.19+1.53*Math.sin(k*Math.PI/12),z+1.91*Math.cos(k*Math.PI/12)];
     for(let i=0;i<12;i++)limb(g,point(i),point(i+1),.16,.16,i%3?'#a64d35':'#ddbd90');
     box(g,side*5.65,0,z-1.91,.37,2.22,.35,'#a44c37')
    }
    for(const z of [-2,2]){
     for(let i=-5;i<=5;i++)box(g,side*2.3+i*.14,1.09,z+.18,.024,1.38,.024,'#545652');
     box(g,side*2.3,2.43,z+.18,1.58,.066,.05,'#604332')
    }
   }
  }
  if(!air){
   const p=(a,r)=>[Math.sin(a)*r,3.52+Math.cos(a)*r,5.88];
   for(let i=0;i<24;i++)tri(g,p(0,0),p(i*TAU/24,.49),p((i+1)*TAU/24,.49),[0,0,-1],'#fff5dc');
   for(let i=0;i<12;i++)limb(g,p(i*TAU/12,.36),p(i*TAU/12,.46),.019,.019,'#302c26')
  }
  for(const x of [-3.65,3.65]){box(g,x,0,8,4.85,4,.18,tile);box(g,x,2.8,7.89,4.85,.47,.08,trim)}
  box(g,0,2.8,8,2.5,.48,.2,'#247756');
  if(!air)for(const z of [8.4,9.85])box(g,0,0,z,12,.15,.12,'#51585a')
 })
}
function carriage(air){
 return prop('passenger'+air,g=>{
  const wall=air?'#e7e5da':'#b2c9ba';
  box(g,0,-.1,0,3.7,.1,12,'#535755');
  for(const side of [-1,1]){
   box(g,side*.47,.008,0,.045,.008,12,'#ecc469');
   box(g,side*1.8,0,0,.09,.95,12,wall);
   box(g,side*1.8,1.98,0,.09,.86,12,wall);
   if(air){
    // Sloped luggage bins follow the cabin shell, with curved window reveals.
    for(let i=0;i<4;i++){
     const p=(k,z)=>[side*(1.78-.22*k),1.95+.29*Math.sqrt(k),z];
     quad(g,p(i,-5.8),p(i,5.8),p(i+1,5.8),p(i+1,-5.8),[-side*.7,-.7,0],'#e6e4da')
    }
    for(let i=-3;i<=3;i++){
     const z=i*1.48;
     const p=k=>[side*1.73,1.46+.49*Math.sin(k*TAU/16),z+.37*Math.cos(k*TAU/16)];
     for(let k=0;k<16;k++)limb(g,p(k),p(k+1),.045,.045,'#f4f2e8');
     box(g,side*.93,2.11,z,.045,.06,.35,'#525962')
    }
   }else{
    // Steel luggage racks, brackets, window sills and berth dividers.
    for(let j=0;j<5;j++)box(g,side*(1.05+j*.14),1.95,0,.034,.034,10.6,'#888f91');
    for(let z=-5.18;z<=5.2;z+=1.48){
     limb(g,[side*1.73,1.6,z],[side*1.04,1.95,z],.027,.027,'#48595c');
     box(g,side*1.59,.89,z+.74,.29,.06,1.4,'#667579')
    }
   }

   for(let i=-3;i<=3;i++){
    const z=i*1.48,x=side*1.09,col=i===0&&side===1?'#db972f':air?'#245168':'#407698';
    box(g,side*1.8,.94,z-.7,.1,1.12,air?.72:.27,wall);
    if(!air)for(let j=0;j<3;j++)box(g,side*1.75,1.13+j*.24,z,.04,.03,1.4,'#635e57');
    box(g,x,.06,z,.62,.32,.41,'#393c42');box(g,x,.37,z,1.08,.14,.66,col);box(g,x,.48,z-.34,1.07,air?.92:.64,.14,col);
    if(air)box(g,x,1.16,z-.25,.79,.21,.06,'#f8f4e5');
    box(g,side*.57,.55,z,.06,.10,.54,'#9d9993');
    box(g,side*1.3,2.02,z,.66,.035,.88,'#fff6db')
   }
  }
  for(const z of [-5.9,5.9])for(const x of [-1.24,1.24])box(g,x,0,z,1.14,2.74,.09,wall);
  box(g,0,2.7,0,3.75,.07,12,wall)
 })
}
function passengerFrame(now,dt,w,h,q,a){
 const air=airTrip(a),cabin=['moving','cabin','arrived'].includes(a.stage),seated=a.stage==='moving';
 const move=(key('w')||key('arrowup')?1:0)-(key('s')||key('arrowdown')?1:0);
 if(seated){
  a.time+=dt;
  if(a.time>=(air?20:12)&&jeeva.travel(a.tripId,a.from,'arrived')){
   a.stage='arrived';a.x=0;a.z=.3;save();updateMission();toast('Arrived • Please exit at the front')}
 }else{
  a.yaw+=((key('a')||key('arrowleft')?1:0)-(key('d')||key('arrowright')?1:0))*dt*1.95;
  const x=a.x+Math.sin(a.yaw)*move*2.55*dt,z=a.z+Math.cos(a.yaw)*move*2.55*dt;
  const free=(x,z)=>cabin?Math.abs(x)<.30&&Math.abs(z)<5.25:Math.abs(x)<3.38&&Math.abs(z)<7&&!(air&&Math.abs(x)>2.33&&Math.abs(z-2)<1.7)&&!(Math.abs(x)>1.16&&[-2,2,6].some(k=>Math.abs(k-z)<.99));
  if(free(x,a.z))a.x=x;if(free(a.x,z))a.z=z
 }
 const yaw=a.yaw+(cameraYaw===null?0:Math.atan2(Math.sin(cameraYaw-player.yaw),Math.cos(cameraYaw-player.yaw)))*.35;
 const bend=seated?smooth(a.time/.91):0;
 const seatX=seated?1.09*bend:a.x,seatZ=seated?mix(Number.isFinite(a.seatStart)?a.seatStart:0,.04,bend):a.z;
 const side=seated?-.22*bend:a.x;
 eye=[side-Math.sin(yaw)*(cabin?1.75:2.7),cabin?2.16:2.51,clamp(seatZ-Math.cos(yaw)*(cabin?2.18:3.15),cabin?-5.77:-9.85,cabin?5.77:7.72)];
 if(cabin)eye[0]=clamp(eye[0],-.46,.46);
 let aim=[seatX,1.12,seatZ+(seated?.24:.52)];
 if(camMode===3){eye=[seatX,1.62-.28*bend,seatZ+.16];aim=[seatX+Math.sin(yaw)*2,eye[1],seatZ+Math.cos(yaw)*2]}
 renderTransitScene(now,w,h,q,aim,()=>{
  if(cabin){
   draw(carriage(air));
   for(const [x,z,look] of [[-1,-2.96,2],[-1,1.48,1],[1,2.96,4]])draw(poseMesh('sit',elapsed,look),x,.1,z,0,.93);
   for(const s of [-1,1])for(let k=0;k<7;k++){
    const z=16+k*6-(a.time*(air?6:13)%42);
    draw(prop('window'+air,g=>{if(air)ellipsoid(g,0,0,0,2.5,.74,2.7,'#e5eef2',4,8);else{cylinder(g,0,0,0,.15,2.7,'#735743');ellipsoid(g,0,2.7,0,1.65,1.8,1.4,'#658558',4,8)}}),s*6,air?.8-Math.sin(a.time*Math.PI/20)*2:-1,z)
   }
  }else{
   draw(publicHall(air));
   if(!air){
    for(const [period,len] of [[60,.33],[720,.23]]){
     const angle=gameTime*TAU/period;
     const tick=Math.floor((angle%TAU)*60/TAU),a=tick*TAU/60;
     draw(prop('clock'+period+':'+tick,g=>limb(g,[0,0,0],[Math.sin(a)*len,Math.cos(a)*len,0],.021,.018,'#292e35')),0,3.52,5.82);
    }
   }
   for(const side of [-1,1])for(let i=0;i<3;i++){
    const label=(air?['Tickets','Check-in','Gate 2']:['Tickets','Validation','Platform 2'])[i],z=-2+i*4-.104;
    if(gl)draw(landmarkSign(label,air?'mall':'railway'),side*2.3,2.54,z,Math.PI,2.05,.55,1);
    else{
     const [x,y,d]=viewPoint([side*2.3,2.82,z]);
     if(d>.6&&eye[2]<z)soft.faces.push({label,depth:d-.04,x:w/2+x*soft.focal/d,y:h/2-y*soft.focal/d,size:clamp(soft.focal*.26/d,7,42)})
    }
   }
   for(let i=0;i<3;i++)draw(peopleModels[i+2],-2.2,.04,i*4-1.3,Math.PI);
   for(let i=0;i<4;i++)draw(poseMesh('sit',elapsed,i+1),4.18,.07,2*i-5,-Math.PI/2,.94)
  }
  if(camMode!==3)draw(seated?poseMesh('sit',elapsed,fitIndex(),bend):dressed(move,Math.floor(elapsed*9)%8,q.detail),seatX,.04+.1*bend,seatZ,a.yaw)
 },air?[.58,.76,.85]:[.68,.75,.71]);
 transitHud(stations[a.from]+' · SIMULATED',0,servicePrompt(a),seated?'SEAT 4A':cabin?'AISLE':'PUBLIC HALL');frame++;requestAnimationFrame(render)
}
if(validPass(legacySave?.pass)&&!player.car&&jeeva.restoreTravel(legacySave.pass))activeInterior=legacySave.pass;
else if(!player.car&&jeeva.booking()){
 const {id,from,stage}=jeeva.booking();
 activeInterior={...newPass(from),tripId:id,stage,z:stage==='moving'?.04:stage==='cabin'?-3:stage==='arrived'?0:-6,x:stage==='moving'?1.09:0}
}
const legacyAirport=geo(26.73971,83.44971);
function transitPlace(){
 if(dist(legacyAirport.x,legacyAirport.z)<120)return places.airport;
 return [places.station,places.cantt,places.airport].filter(Boolean).find(p=>dist(p.x,p.z)<120)}
function transitEntry(){if(!begun||paused||player.car||activeInterior)return;const p=transitPlace();if(!p){toast('Visit Railway Junction, Cantt station or the airport first');return}
 if(p.id==='airport'){activeInterior={type:'flight',shop:{name:'Airport flight training'},origin:p,x:0,z:-390,y:0,yaw:0,speed:0,airborne:false};toast('Flight training: W throttle, A/D steer, Q climb, Z descend')}
 else{activeInterior={type:'train',shop:{name:'Passenger coach'},origin:p,dest:p.id==='station'?places.cantt:places.station,x:0,z:-4.8,yaw:0,moving:false,trip:null};toast('Passenger coach • Walk down the aisle to travel, E to exit')}
 cameraPos=null;cameraYaw=player.yaw;clearKeys();syncCityAudio()
}
function trainRoom(){if(coachRoomMesh)return coachRoomMesh;const a=[];
 box(a,0,-.12,0,3.35,.12,12,'#b6b4aa');box(a,0,.006,0,.98,.015,11.9,'#827d72');
 for(const side of [-1,1]){const x=side*1.65;box(a,x,0,0,.10,.94,12,'#deccb0');box(a,x,2.05,0,.10,.55,12,'#dfd3bc');for(let z=-4.75;z<5;z+=1.9){box(a,x,.94,z,.09,1.1,1.38,'#739aa7');box(a,x,0,z+.85,.12,2.05,.3,'#e5d6bc');box(a,side*1.02,.42,z,1.04,.17,1.40,'#436d88');box(a,side*1.02,.59,z+.58,1.04,.72,.20,'#42627d');box(a,side*1.02,1.82,z,1.05,.10,1.5,'#9d9a90');for(let k=-1;k<=1;k++)box(a,side*1.02,1.84,z+k*.45,.98,.05,.045,'#d5d4c6')}}
 for(const z of [-5.95,5.95]){box(a,-1.08,0,z,1.1,2.6,.12,'#d7c7ad');box(a,1.08,0,z,1.1,2.6,.12,'#d7c7ad');box(a,0,2.1,z,1.1,.5,.12,'#d7c7ad')}
 coachRoomMesh=mesh(a);coachRoomMesh.staticWorld=true;return coachRoomMesh
}
function flightWorld(){if(airfieldMesh)return airfieldMesh;const a=[];box(a,0,-.4,0,3200,.4,3200,'#7d9563');box(a,0,.015,0,38,.07,900,'#4d5253');for(let z=-425;z<=425;z+=40)box(a,0,.09,z,.35,.005,19,'#ece8da');for(const x of [-17,17])box(a,x,.09,0,.24,.006,895,'#ece8dc');for(const z of [-436,436])for(let x=-13;x<=13;x+=3)box(a,x,.09,z,.8,.006,10,'#ece8da');
 for(let i=0;i<5;i++){box(a,-68-i*17,0,-300+i*45,14,7,26,'#c1b7a5');box(a,-68-i*17,7,-300+i*45,15,.35,27,'#7d8587')}airfieldMesh=mesh(a);airfieldMesh.staticWorld=true;return airfieldMesh}
function trainingPlane(){if(trainingPlaneMesh)return trainingPlaneMesh;const a=[];ellipsoid(a,0,1.1,0,.66,.64,3.2,'#e3e1d8',7,12);ellipsoid(a,0,1.5,1.55,.59,.36,.8,'#3b6779');box(a,0,.83,-.22,9.5,.13,1.65,'#d4dadb');box(a,0,1.22,-2.55,3.0,.12,.82,'#d1d6d6');box(a,0,1.25,-2.55,.14,1.05,.85,'#436f8a');for(const x of [-1.3,1.3]){box(a,x,.09,-.25,.08,.65,.08,'#6e7779');ellipsoid(a,x,.17,-.25,.16,.17,.17,'#242728')}ellipsoid(a,0,.17,1.55,.15,.17,.15,'#26282a');trainingPlaneMesh=mesh(a);return trainingPlaneMesh}
function renderTransitScene(now,w,h,quality,aim,drawScene,fog){vp=multiply(perspective(Math.PI/3,w/h,.08,2200),look(eye,aim));if(software)softwareBegin(eye,aim,fog,.9,w,h);drawScene();if(software)softwareEnd();else flush(w,h,aim,fog,.9,0,norm([.3,.87,.25]),{...quality,effects:false},now);completeCapture()}
function flightFrame(now,dt,w,h,quality){const a=activeInterior,up=key('w')||key('arrowup'),down=key('s')||key('arrowdown'),turn=(key('a')||key('arrowleft')?1:0)-(key('d')||key('arrowright')?1:0);
 a.speed=clamp(a.speed+(up?9:down?-13:-.65)*dt,0,68);a.yaw+=turn*dt*(a.y>0?.38:.56)*Math.min(1,a.speed/5);a.x+=Math.sin(a.yaw)*a.speed*dt;a.z+=Math.cos(a.yaw)*a.speed*dt;
 const vz=a.speed>=25?(key('q')?7:key('z')?-7:0):a.y>0?-5:0;const old=a.y;a.y=clamp(a.y+vz*dt,0,350);if(a.y>0)a.airborne=true;
 if(old>0&&a.y===0){if(Math.abs(a.x)<17&&Math.abs(a.z)<445&&a.speed<52){a.landed=true;toast('Landing complete • E to leave training')}else{a.x=0;a.z=-390;a.speed=0;a.yaw=0;a.airborne=false;toast('Restarted training: land on runway below 187 km/h')}}
 if(Math.abs(a.x)>1450||Math.abs(a.z)>1450){a.x=0;a.z=-390;a.y=0;a.yaw=0;a.speed=0;a.airborne=false;toast('Training area boundary • returned to runway')}
 eye=[a.x-Math.sin(a.yaw)*16,a.y+7,a.z-Math.cos(a.yaw)*16];const aim=[a.x,a.y+1.2,a.z];renderTransitScene(now,w,h,quality,aim,()=>{draw(flightWorld());draw(trainingPlane(),a.x,a.y,a.z,a.yaw)},[.57,.73,.84]);
 transitHud('AIRPORT • FLIGHT TRAINING',Math.round(a.speed*3.6),a.y>0?'Altitude '+Math.round(a.y)+' m · Q climb / Z descend':'W throttle · Q take off · E exit',a.y>0?'AIRBORNE':'ON RUNWAY');frame++;requestAnimationFrame(render)
}
function transitHud(label,speed,prompt,mode){$('vehicleBtn').hidden=true;$('activityBtn').hidden=activeInterior.type!=='passenger'||!['ticket','checked'].includes(activeInterior.stage)||activeInterior.from==='away';$('activityBtn').textContent='REFUND (X)';$('rainOverlay').classList.toggle('raining',false);$('worldMarker').style.display='none';$('bearing').style.display='none';for(const e of lmDivs)e.style.display='none';$('district').textContent=label;$('drivingLabel').textContent=mode;$('speed').textContent=speed;$('speedBar').style.width=clamp(speed/250*100,0,100)+'%';$('interaction').textContent=prompt;$('interaction').classList.toggle('visible',true);$('game').classList.toggle('flight-active',activeInterior?.type==='flight');$('transportBtn').hidden=true}
function coachFrame(now,dt,w,h,quality){const a=activeInterior,forward=(key('w')||key('arrowup')?1:0)-(key('s')||key('arrowdown')?1:0),turn=(key('a')||key('arrowleft')?1:0)-(key('d')||key('arrowright')?1:0);a.yaw+=turn*dt*1.85;a.x=clamp(a.x+Math.sin(a.yaw)*forward*2.1*dt,-.36,.36);a.z=clamp(a.z+Math.cos(a.yaw)*forward*2.1*dt,-5.3,5.3);a.moving=!!forward;if(a.trip!==null)a.trip=Math.max(0,a.trip-dt);
 const yaw=a.yaw+(cameraYaw===null?0:cameraYaw-player.yaw)*.33;eye=[a.x-Math.sin(yaw)*1.1,2.05,clamp(a.z-Math.cos(yaw)*2.2,-5.7,5.7)];const aim=[a.x,1.1,a.z+.35];if(camMode===3){eye=[a.x,1.62,a.z];aim[0]=a.x+Math.sin(yaw)*2;aim[2]=a.z+Math.cos(yaw)*2;aim[1]=1.62+(cameraPitch-.4)}else if(camMode===2)eye=[a.x,3.2,a.z-1];renderTransitScene(now,w,h,quality,aim,()=>{draw(trainRoom());if(camMode!==3)draw(dressed(a.moving,Math.floor(now/100)%8,quality.detail),a.x,.02,a.z,a.yaw)},[.18,.19,.18]);
 transitHud('RAILWAY • PASSENGER COACH',0,a.trip!==null?(a.trip>0?'Travelling to '+a.dest.name+' · '+Math.ceil(a.trip)+' s':'E · Disembark at '+a.dest.name):a.z<-3.8?'E · Exit coach':a.z>3.8?'E · Travel to '+a.dest.name:'Walk toward the end of the aisle','ON FOOT');frame++;requestAnimationFrame(render)
}

function shopRoom(){if(interiorMesh)return interiorMesh;const a=[];
 // An original fictional retail interior; not a reconstruction of any business floor plan.
 box(a,0,-.15,0,8,.15,9,'#c3b6a0');for(let x=-3.5;x<4;x++)for(let z=-4;z<4.5;z++)box(a,x,.005,z,.98,.012,.98,(Math.round(x+z)%2===0?'#c5b9a6':'#b9ad9b'));
 box(a,-4,0,0,.18,3,9,'#d7cbb5');box(a,4,0,0,.18,3,9,'#d7cbb5');box(a,0,0,4.5,8,3,.18,'#d7cbb5');
 // Open front of the model is the room entrance; no ceiling occludes the game camera.
 for(const side of [-1,1]){const x=side*3.26;box(a,x,.03,1.1,.88,2.10,5.4,'#777b70');for(let y=.25;y<2.04;y+=.42){box(a,x,y,1.1,.95,.065,5.55,'#c0b6a1');for(let j=0;j<12;j++){const z=-1.35+j*.43;box(a,x-side*.15,y+.07,z,.33,.27,.33,['#d1a751','#9a5747','#7b986c','#e0d2b5'][(j+Math.round(y*10))%4]);}}}
 box(a,0,.02,3.0,3.6,1.05,.85,'#6d5a48');box(a,0,1.07,3.0,3.75,.12,.98,'#b5a993');box(a,.9,1.19,3,.49,.37,.24,'#343d40');box(a,-.85,1.19,3,.35,.30,.32,'#b8a372');
 box(a,0,.02,-3.7,1.7,.02,.65,'#546b63');box(a,-2.5,2.65,4.3,2.0,.28,.08,'#53776a');box(a,2.5,2.65,4.3,2,.28,.08,'#886649');box(a,0,2.77,.5,2.2,.12,.34,'#e6dec4');
 interiorMesh=mesh(a);interiorMesh.staticWorld=true;return interiorMesh
}
function visitShop(shop){if(!(shop.type?activityOpen(shop):shopHours())){toast('दुकान बंद है • Open 08:00–22:00 (game time)');return}
 activeInterior={shop,x:0,z:-3.6,yaw:0,moving:false};clearKeys();toast('Enter shop • Walk to counter, E to order');syncCityAudio()
}
function leaveInterior(){activeInterior=null;save();hud();cameraPos=null;$('game').classList.toggle('flight-active',false);clearKeys();toast('Back on the street')}
function openShopCounter(shop){
 paused=true;clearKeys();$('panel').classList.remove('hidden');$('panelKicker').textContent='NEIGHBOURHOOD SHOP';const p=$('panelContent');p.replaceChildren();const h=document.createElement('h2');h.textContent=shop.name;p.append(h);const desc=document.createElement('p');desc.textContent='नमस्ते भैया! • Fictional shop inventory · Story wallet ₹'+cash;p.append(desc);
 for(const [item,price] of (shop.kind==='restaurant'?[['Masala chai',30],['Veg thali',160],['Paneer snack',90],['Cold coffee',95],['Water bottle',20]]:[['Masala chai',10],['Water bottle',20],['Samosa',15],['Chips',20]]))streetButton(p,item+' · ₹'+price,()=>checkoutPanel(shop.id||shop.name,item,price,foodPose(item)==='drink'?'drink':'food'));
 if(shop.kind!=='restaurant')streetButton(p,'Try on clothing',()=>wardrobe(shop.id||shop.name));
 streetButton(p,'Back',hidePanel)
}
// JEEVA local activities. Public anchors are geographic references; gameplay details are original.
let activityPose=null,boatTrip=null,autoOffer=null,roadWait=0,lastAutoOffer=-120,activityCache=new Map(),activityMeshes=new Map(),poseMeshes=new Map(),boatMesh=null;
const placeRules={temple:'temple',park:'park',stadium:'cricket',zoo:'zoo',restaurant:'restaurant',cafe:'restaurant',hotel:'hotel',bank:'bank',atm:'bank',market:'market',mall:'market',heritage:'visit',planetarium:'visit',forest:'park',car:'dealer',car_dealer:'dealer',sports_centre:'cricket'};
const activityNames={temple:'Temple courtyard',park:'Neighbourhood park',cricket:'Local cricket ground',zoo:'Zoo visit',restaurant:'Cafe & restaurant',hotel:'Guest house',bank:'Bank / ATM',market:'Local shops',visit:'Public visitor area',dealer:'Vehicle dealership',home:'Railway colony home',help:'Community assistance',boat:'Lakeside boating'};
const hours={temple:[5,21],park:[5,22],cricket:[6,19],zoo:[9,17],restaurant:[9,23],hotel:[0,24],bank:[0,24],market:[8,22],visit:[8,19],dealer:[9,20],home:[0,24],help:[7,21],boat:[7,19]};
function activityOpen(site){const h=hours[site.type]||[8,22];return jeeva.businessOpen(...h,['boat','cricket'].includes(site.type))}
function clearActivity(x,z,r=1){return !water(x,z)&&roadNear(x,z).d>r&&(!habitat||habitat.clear(x,z,r))&&!worldBlocked(x,z,r*.5)}
function placeActivity(l,type){const radius=type==='cricket'?3.5:1.3;let best=null,score=Infinity;for(let d=0;d<=96;d+=4){const steps=d?Math.max(8,Math.ceil(d/2)):1;for(let j=0;j<steps;j++){const t=j*TAU/steps,x=l.x+Math.cos(t)*d,z=l.z+Math.sin(t)*d;if(!clearActivity(x,z,radius))continue;const road=roadNear(x,z).d;if(type!=='cricket'&&road>36||type==='cricket'&&road>80)continue;let value=d+Math.max(0,road-12)*.3;if(['park','cricket'].includes(type)&&habitat?.biome(x,z)==='park')value-=12;if(value<score){best={x,z};score=value}}if(best&&d>score+18)break}return best?{...best,id:'act:'+l.id,anchor:l.id,name:l.name,type,verified:l.accuracy,simulated:true}:null}
function localActivities(k){if(activityCache.has(k))return activityCache.get(k);const [i,j]=k.split(',').map(Number),x0=i*CHUNK,z0=j*CHUNK,out=[];
 for(const l of landmarks){let t=placeRules[l.kind];if(l.id==='nauka')t='boat';if(l.id==='madhuban')t='park';if(!t||bucketAt(l.x,l.z)!==k)continue;const site=placeActivity(l,t);if(site)out.push(site)}
 if(bucketAt(places.kauwa.x,places.kauwa.z)===k){const home=placeActivity({...places.kauwa,id:'colonyhome',name:'Railway colony residence · fictional'},'home');if(home){out.push(home);home.verified='Fictional location near colony; not a private address'}}
 // Each developed street chunk gets up to two accessible local activities, not fake buildings in fields.
 const roadsHere=[...(roadBuckets.get(k)||[])].filter(r=>window.GKPRouting.allowed(r,false)&&r.len>7&&!r.tunnel&&!r.bridge);
 const chunk=chunks.get(k),reserved=[...(chunk?.street?.vendors||[]),...(chunk?.street?.props||[])];
 const types=['market','help','restaurant','bank','dealer','hotel','park','cricket'];const wave=Math.abs((i*31+j*17)%types.length);
 let tried=0;for(const r of (chunk?roadsHere:[])){if(tried++>90||out.filter(a=>a.id.startsWith('local:')).length>=2)break;for(const f of [.4,.65]){for(const side of [-1,1]){const dx=r.dx*r.len*f,dz=r.dz*r.len*f,x=r.a.x+dx-r.dz*side*(r.width/2+3.2),z=r.a.z+dz+r.dx*side*(r.width/2+3.2);if(x<x0+2||x>x0+CHUNK-2||z<z0+2||z>z0+CHUNK-2||!clearActivity(x,z,1.3)||out.some(a=>Math.hypot(x-a.x,z-a.z)<22)||reserved.some(a=>Math.hypot(x-a.x,z-a.z)<(a.radius||1)+2))continue;
 const biome=habitat?.biome(x,z)||'residential';if(!['residential','market','park','shore'].includes(biome))continue;
 let type=(i===0||i===-1)&&(j===0||j===-1)&&out.filter(a=>a.id.startsWith('local:')).length===0?(i===j?'market':'bank'):biome==='park'?'park':types[(wave+out.length)%types.length];if(type==='cricket'&&!clearActivity(x,z,4))type='park';out.push({id:'local:'+k+':'+out.length,name:activityNames[type],type,x,z,verified:'Simulated street activity',simulated:true});if(out.filter(a=>a.id.startsWith('local:')).length>=2)break}if(out.filter(a=>a.id.startsWith('local:')).length>=2)break}}
 activityCache.set(k,out);if(activityCache.size>180)activityCache.delete(activityCache.keys().next().value);return out}
function sitesNear(x,z,range=90){const list=[];for(const k of nearbyBuckets(x,z,range+96)){if(!chunks.has(k))continue;for(const a of localActivities(k))if(Math.hypot(x-a.x,z-a.z)<range)list.push(a)}return list.sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))}
function nearbyActivity(){if(player.car||activeInterior)return null;return sitesNear(player.x,player.z,12)[0]||null}
function activityPanel(title,description){paused=true;clearKeys();$('panel').classList.remove('hidden');$('panelKicker').textContent='JEEVA • CITY LIFE';const p=$('panelContent');p.replaceChildren();const h=document.createElement('h2'),d=document.createElement('p');h.textContent=title;d.textContent=description;p.append(h,d);return p}
function performActivity(action,label,cost=0,pose=null){if(!jeeva.perform(action,label,cost)){toast('Not enough story credits');return false}cash=jeeva.balance();save();updateMission();hidePanel();if(pose)playPose(pose,action==='cricket'?4:3);toast(label+(cost?' · ₹'+cost:''));return true}
function foodPose(item){return /chai|coffee|water|juice|drink|coconut/i.test(item)?'drink':/golgapp|batasha|paan|samosa|kachori|jalebi|momo|chowmein|litti|chips|biscuit|kulfi|ice cream|thali|paneer|fruit|guava|banana|cardamom|snack/i.test(item)?'eat':null}
function doFoodPurchase(item,price,isFood){const pose=foodPose(item);return isFood&&pose?performFood(pose==='drink'?'drink':'food',item,price):chargeStory(price,'Bought '+item)}
function performFood(action,item,price){if(!jeeva.perform(action,'Bought '+item,price))return false;cash=jeeva.balance();save();updateMission();return true}
function openCityActivity(site){if(!activityOpen(site)){const [a,b]=hours[site.type];toast('Closed · '+a+':00–'+b+':00, or weather restriction');return false}const p=activityPanel(site.name,site.verified+' · fictional activity and prices; game credits only. Story wallet ₹'+cash);const act=(title,action,price,pose)=>streetButton(p,title+(price?' · ₹'+price:''),()=>performActivity(action,title,price,pose),true);
 switch(site.type){
 case 'temple':act('Quiet prayer / प्रणाम','pray',0,'pray');act('Offer flowers','pray',10,'pray');break;
 case 'park':streetButton(p,'PLAY BADMINTON · FIRST TO 5',()=>recreation('badminton'),true);act('Sit on a bench','sit',0,'sit');act('Relax / enjoy the park','visit',0,'sit');if(clearActivity(site.x,site.z,3))act('Practice a cricket shot','cricket',0,'cricket');break;
 case 'cricket':streetButton(p,'PLAY A SIX-BALL OVER',()=>recreation('cricket'),true);act('Join local cricket practice','cricket',0,'cricket');act('Watch a game','sit',0,'sit');break;
 case 'zoo':streetButton(p,'EXPLORE THREE HABITATS · ₹30',()=>recreation('zoo'),true);break;
 case 'boat':streetButton(p,'Hire paddle boat · ₹50',()=>startBoat(site),true);act('Watch the lake','sit',0,'sit');break;
 case 'restaurant':case 'market':if(site.type==='market'){streetButton(p,'Clothing · try on',()=>wardrobe(site.id));streetButton(p,'Use cash point',atMachine)}streetButton(p,'ENTER ORIGINAL INTERIOR',()=>{hidePanel();visitShop({...site,kind:site.type==='restaurant'?'restaurant':'shop'})},true);act('Chai','drink',10,'drink');act('Chips','food',20,'eat');if(site.type==='market')act('Tobacco-free sweet paan','food',15,'eat');break;
 case 'hotel':act('Rest at fictional guest house','rest',80,'sit');break;
 case 'home':act('Rest at your fictional home','rest',0,'sit');act('Drink water','drink',0,'drink');break;
 case 'help':act('Offer food to a resident in need','help',15,'pray');act('Greet a local resident','visit',0,null);break;
 case 'bank':streetButton(p,'Use cash point',atMachine,true);streetButton(p,'Open GKP Pay / ATM',()=>{hidePanel();window.GKPhone?.openApp?.('pay')},true);break;
 case 'dealer':for(const [m,label,price] of [[6,'Scooter',250],[10,'Motorcycle',350],[0,'Sedan',500]])streetButton(p,'Hire '+label+' · ₹'+price,()=>{const r=nearNode(site.x,site.z,'out')?.edges.find(e=>window.GKPRouting.allowed(e,false));if(!r||!r.len)return toast('No accessible vehicle bay');const dir=r.oneway||1,t=clamp((site.x-r.a.x)*r.dx+(site.z-r.a.z)*r.dz,0,r.len),x=r.a.x+r.dx*t+r.dz*r.width*.35*dir,z=r.a.z+r.dz*t-r.dx*r.width*.35*dir;if(worldBlocked(x,z,.7)||vehicles.some(v=>Math.hypot(v.x-x,v.z-z)<3))return toast('Vehicle bay occupied');if(performActivity('visit','Hired '+label,price)){vehicles.push({x,z,yaw:Math.atan2(r.dx*dir,r.dz*dir),model:m,kind:label,speed:0});toast('Vehicle waiting at the curb · F to enter')}});break;
 default:act('Visit public place','visit',0,'sit');
 }streetButton(p,'BACK TO STREET',hidePanel);return true}
function tryActivity(){if(seatMotion)return true;if(!paused&&activeInterior?.type==='passenger'){passengerAction(activeInterior,true);return true}if(!paused&&['cricket','badminton','zoo'].includes(activeInterior?.type)){leaveInterior();return true}if(!begun||paused||activeInterior)return false;if(boatTrip){endBoat();return true}if(player.car)return false;if(autoOffer){openAutoOffer();return true}
 const venue=[places.modi,places.madhuban,places.zoo].find(l=>l&&dist(l.x,l.z)<55);
 if(venue)return openCityActivity({...venue,type:placeRules[venue.kind],verified:venue.accuracy});
 const site=nearbyActivity();if(!site)return false;return openCityActivity(site)}
function showNearbyActivities(){if(!begun||paused||activeInterior)return;const p=activityPanel('Nearby city activities','Follow the mapped roads to a public activity. Named anchors are geographic; other activities are simulated.');const nearby=sitesNear(player.x,player.z,220);for(const a of nearby.slice(0,14))streetButton(p,a.name+' · '+Math.round(dist(a.x,a.z))+' m'+(activityOpen(a)?'':' · closed'),()=>{waypoint={...a,label:a.name.toUpperCase()};gpsCache=null;hidePanel();toast('Activity route set')});if(!nearby.length)streetButton(p,'Open city map',()=>showPanel('map'));streetButton(p,'BACK',hidePanel)}
function updateAutoOffer(dt){if(!begun||player.car||boatTrip||activeInterior||player.speed>.4||currentPose()||roadNear(player.x,player.z).d>2){roadWait=0;if(autoOffer){autoOffer.v.offerUntil=0;autoOffer=null}return}roadWait+=dt;if(autoOffer){if(elapsed>autoOffer.until||dist(autoOffer.v.x,autoOffer.v.z)>17){autoOffer.v.offerUntil=0;autoOffer=null}return}if(roadWait<7||elapsed-lastAutoOffer<35)return;const v=traffic.find(v=>[5,9].includes(v.model)&&dist(v.x,v.z)<13&&dist(v.x,v.z)>2&&Math.abs(roadLevel(v.r,v.x,v.z)-playerLevel)<1);if(v){v.offerUntil=elapsed+14;autoOffer={v,until:elapsed+14};lastAutoOffer=elapsed;toast('ऑटो वाला: भैया, कहाँ चलना है? • X to hire');if(window.GKPSettings.get().sound!==false&&window.GKPSettings.get().vendorVoice!==false){try{if(typeof speechSynthesis!=='undefined'&&!speechSynthesis.speaking){const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^hi/i.test(v.lang));if(voice){const u=new SpeechSynthesisUtterance('भैया, कहाँ चलना है?');u.voice=voice;u.lang='hi-IN';speechSynthesis.speak(u)}}}catch{}}}}
function openAutoOffer(){const offer=autoOffer;if(!offer)return;const panel=activityPanel('Auto-rickshaw ride','भैया, कहाँ चलना है? Choose a destination. F to stop the ride.');for(const dest of ['moh','kauwa','station','golghar','civil','padley','nauka'].map(id=>places[id]).filter(p=>p&&dist(p.x,p.z)>25).sort((a,b)=>dist(a.x,a.z)-dist(b.x,b.z)).slice(0,5)){const fare=Street.fare(dist(dest.x,dest.z));streetButton(panel,dest.name+' · ₹'+fare,()=>{if(startRide(dest,fare)){offer.v.offerUntil=0;autoOffer=null}})}streetButton(panel,'NO THANKS',()=>{offer.v.offerUntil=0;autoOffer=null;hidePanel()})}
function playPose(kind,seconds){activityPose={kind,until:elapsed+seconds};footVX=footVZ=0;player.speed=0}
function currentPose(){return activityPose&&elapsed<activityPose.until?activityPose.kind:null}
function poseMesh(kind,clock=elapsed,look=fitIndex(),bend=1,steer=0){
 bend=Math.round(bend*12)/12;steer=Math.round(steer*6)/6;
 if(!kind)return null;if(kind==='enter'||kind==='exit')kind='sit';const phase=['eat','drink','cricket','racket','sneak'].includes(kind)?Math.floor(clock*12)%12:0,key=kind+':'+phase+':'+look+':'+bend+':'+steer;if(poseMeshes.has(key))return poseMeshes.get(key);const a=[],skin=skinTones[look],shirt=shirts[look],pants='#314454',seated=kind==='sit'||kind==='drive',low=kind==='crouch'||kind==='sneak',y=seated?-.32*bend:low?-.27:0,handUp=.5-.5*Math.cos(phase*TAU/12),sw=kind==='cricket'?Math.sin(phase/12*TAU):0;ellipsoid(a,0,.84+y,0,.22,.18,.14,pants);ellipsoid(a,0,1.18+y,0,.27,.34,.155,shirt);ellipsoid(a,0,1.66+y,.02,.145,.194,.14,skin);ellipsoid(a,0,1.78+y,-.035,.15,.10,.14,'#2e2c29');for(const side of [-1,1]){const hip=[side*.12,.84+y,0],knee=[side*.12,seated?.48:.46,seated?.35*bend:0],ankle=[side*.12,.11,seated?.4*bend:0],shoulder=[side*.24,1.37+y,0];if(low){
 const step=side*Math.sin(phase*TAU/12);ankle[2]=step*.19;
 ankle[1]+=.09*Math.max(0,side*(kind==='sneak'?Math.cos(phase*TAU/12):0));
 knee[1]=.34+step*.06;knee[2]=.26+step*.09
}let elbow=[side*.30,1.07+y,.12],wrist=[side*.27,.85+y,.23];if(kind==='drive'){elbow=[side*.255,1.07-.21*bend,.12+.08*bend];wrist=[side*(.27-.09*bend),.85+(.09+side*steer*.19)*bend,.23+.26*bend]}if(kind==='wallet'){elbow=[side*.27,1.11,.12];wrist=[side*.09,1.04,.36];if(side===1){box(a,0,1,.36,.19,.11,.04,'#703c2d');box(a,0,1.08,.36,.15,.06,.02,'#a9c091')}}if(kind==='pray'){elbow=[side*.23,1.13,.19];wrist=[side*.035,1.39,.25]}if((kind==='eat'||kind==='drink')&&side===1){elbow=[.25,1.24,.18];wrist=[.17-handUp*.11,1.21+.38*handUp,.34-.16*handUp]}if(kind==='racket'&&side===1){elbow=[.38,1.3,.15];wrist=[.32,1+.43*handUp,.32]}if(kind==='cricket'){elbow=[side*.25+sw*.18,1.19,.17];wrist=[sw*.45+side*.06,1.2,.30]}limb(a,hip,knee,.10,.083,pants);limb(a,knee,ankle,.083,.065,pants);ellipsoid(a,ankle[0],.07,ankle[2]+.06,.083,.055,.13,'#252a2b');limb(a,shoulder,elbow,.078,.061,shirt);limb(a,elbow,wrist,.057,.045,skin);ellipsoid(a,...wrist,.048,.07,.053,skin,4,6);if(side===1&&kind==='drink')cylinder(a,wrist[0],wrist[1]-.04,wrist[2]+.06,.045,.10,'#bf9768',8);if(side===1&&kind==='eat')ellipsoid(a,wrist[0],wrist[1]+.025,wrist[2]+.06,.056,.045,.055,'#c6a05d');if(side===1&&kind==='cricket')limb(a,wrist,[wrist[0]+sw*.60,wrist[1]-.65,wrist[2]+.32],.045,.06,'#bba078')};const m=mesh(a);poseMeshes.set(key,m);return m}
function restaurantRoom(){if(restaurantMesh)return restaurantMesh;const a=[];box(a,0,-.12,0,8,.12,9,'#d4c7ae');for(const x of [-4,4])box(a,x,0,0,.17,3,9,'#d3c1a2');box(a,0,0,4.5,8,3,.17,'#5f7160');for(const side of [-1,1])for(const z of [-1.2,1.2]){const x=side*2.55;cylinder(a,x,.02,z,.09,.76,'#504236');box(a,x,.76,z,1.45,.10,1.12,'#997953');for(const dz of [-.78,.78]){box(a,x,.02,z+dz,.50,.46,.45,'#7b6a51');box(a,x,.43,z+dz,.53,.10,.49,'#c1a789')}cylinder(a,x,.86,z,.10,.21,'#d6c9ad',8);ellipsoid(a,x,.91,z,.22,.045,.16,'#f1e5d1')}box(a,0,.02,3.3,3.5,1.06,.82,'#6e5a42');box(a,0,1.08,3.3,3.7,.10,.95,'#cbb292');for(const x of [-2.5,0,2.5]){cylinder(a,x,2.52,.4,.26,.20,'#d8ba78',10,.12)}restaurantMesh=mesh(a);return restaurantMesh}
function activityMarker(type){
 if(type==='bank')return prop('cash-point',g=>{
  box(g,0,.08,0,1.55,.12,1.35,'#827969');
  box(g,0,.2,-.2,1.2,1.95,.7,'#226367');
  box(g,0,.24,.165,.95,1.55,.13,'#b3bbb9');
  box(g,0,1.09,.25,.72,.51,.08,'#303935');
  box(g,0,1.14,.30,.61,.39,.02,'#84c8bf');
  box(g,0,.85,.31,.86,.11,.4,'#506365');
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)box(g,i*.079-.13,.96,.27+j*.075,.06,.018,.052,i===3?'#537c57':'#eae8e2');
  box(g,0,.66,.25,.53,.07,.09,'#27343a');
  box(g,0,2.12,.05,1.54,.12,1.13,'#1e4a4d')
 });
 if(type==='market')return prop('fabric-counter',g=>{
  box(g,0,.08,0,2.25,.12,1.55,'#887c68');box(g,0,.2,-.57,2.2,2.15,.18,'#815c43');
  for(const x of [-1,1])cylinder(g,x,.2,.59,.048,2.16,'#474d48');
  for(const y of [.42,.98,1.54]){
   box(g,0,y,-.25,2.1,.045,.55,'#b3a18c');
   for(let i=0;i<5;i++)for(let k=0;k<4;k++)box(g,(i-2)*.39,y+.05+k*.074,-.27,.36,.069,.43,shirts[(i+k+Math.floor(y*8))%6])
  }
  for(let k=0;k<9;k++){const x=(k-4)*.268;box(g,x,2.32,0,.27,.075,1.65,k%2?'#ecccc0':'#994b36');box(g,x,2.17,.78,.27,.2,.05,k%2?'#ecccc0':'#994b36')}
  box(g,0,.2,.52,1.93,.68,.46,'#925d46');box(g,0,.88,.52,2,.055,.54,'#cfb58c')
 });
 if(activityMeshes.has(type))return activityMeshes.get(type);const a=[];if(['park','cricket','boat','visit','zoo','help'].includes(type)){box(a,0,.07,0,2.0,.05,1.15,'#c1b79d');for(const x of [-.7,.7])box(a,x,.12,0,.12,.40,.56,'#5b5b51');box(a,0,.52,0,1.85,.14,.55,'#8b6847');box(a,0,.73,-.23,1.85,.40,.11,'#8b6847');if(type==='cricket'){for(const x of [-.15,0,.15])cylinder(a,x,.08,2,.026,.72,'#beac88',6);box(a,0,.80,2,.4,.04,.05,'#beac88')}}else{cylinder(a,0,.06,0,.075,1.8,'#656a64',8);box(a,0,1.52,0,.84,.35,.09,type==='temple'?'#bd893b':type==='bank'?'#4f7d87':'#688579')};const m=mesh(a);activityMeshes.set(type,m);return m}
function renderActivities(quality,day){const radius=software?42:75;for(const a of sitesNear(player.x,player.z,radius).slice(0,software?4:12)){if(!activityOpen(a))continue;const facing=['market','bank'].includes(a.type)?Math.PI:0;
 draw(activityMarker(a.type),a.x,.05,a.z,facing);
 if(gl&&facing)draw(landmarkSign(a.type==='bank'?'GKP • ATM':'वस्त्र • CLOTH HOUSE','mall'),a.x,a.type==='bank'?1.86:1.89,a.z-(a.type==='bank'?.2:.83),facing,a.type==='bank'?1.04:1.96,.31,1);if(dist(a.x,a.z)<35&&['park','cricket','help','boat'].includes(a.type)){draw(poseMesh(a.type==='cricket'?'cricket':'sit'),a.x,.18,a.z,Math.PI,.87);if(a.type==='cricket'){const f=Math.sin(elapsed*.6);for(const [dx,dz,model] of [[0,-3,1],[2.7,1.5,3],[-2.7,1.5,4]]){const x=a.x+dx+(model===1?f*.42:0),z=a.z+dz;if(clearActivity(x,z,.4))draw(model===1?walkModel(model,Math.floor(elapsed*5)%8,quality.detail):peopleModels[model],x,.09,z,0,.90)}}}}}
function boatModel(){if(boatMesh)return boatMesh;const a=[];ellipsoid(a,0,.25,0,1.0,.29,1.9,'#a46f42',5,10);box(a,0,.32,0,1.40,.20,2.35,'#866746');box(a,0,.52,0,1.45,.12,.48,'#d7c0a1');boatMesh=mesh(a);return boatMesh}
function startBoat(site){let launch=null;for(let d=2;d<=75&&!launch;d+=2)for(let i=0;i<32;i++){const t=i*TAU/32,x=site.x+Math.cos(t)*d,z=site.z+Math.sin(t)*d;if(water(x,z)&&water(x+1,z)&&water(x-1,z)&&water(x,z+1)&&water(x,z-1)){launch={x,z,yaw:t};break}}if(!launch){toast('No mapped water access at this activity');return false}if(!performActivity('boat','Boat hire',50))return false;boatTrip={dock:{x:player.x,z:player.z},origin:launch};Object.assign(player,launch,{speed:0});cameraPos=null;cameraYaw=player.yaw;toast('W/S paddle · A/D turn · X to dock');return true}
function advanceBoat(dt,input,turn){player.yaw+=turn*dt*1.1;const speed=input*2.1,x=player.x+Math.sin(player.yaw)*speed*dt,z=player.z+Math.cos(player.yaw)*speed*dt;if(water(x,z)&&Math.hypot(x-boatTrip.origin.x,z-boatTrip.origin.z)<140){player.x=x;player.z=z;player.speed=speed}else player.speed=0;cameraYaw=player.yaw;playerLevel=0}
function endBoat(){if(!boatTrip)return;Object.assign(player,boatTrip.dock,{speed:0});boatTrip=null;cameraPos=null;save();toast('Returned to the dock')}

function completeCapture(){if(!pendingCapture)return;const cb=pendingCapture;pendingCapture=null;try{canvas.toBlob(cb,'image/png')}catch{cb(null)}}
// All recreation scenes are separate from world coordinates. Leaving restores the street.
const recreationMeshes=new Map();
function prop(id,build){
 if(!recreationMeshes.has(id)){const a=[];build(a);const result=mesh(a);result.fixedInterior=/^(hall|passenger)/.test(id);recreationMeshes.set(id,result)}
 return recreationMeshes.get(id)
}
function recreation(type){
 if(activeInterior||player.car||boatTrip)return;
 if(type==='zoo'&&!performActivity('zoo','Wildlife trail admission',30))return;
 hidePanel();clearKeys();
 activeInterior={type,clock:0,ball:0,score:0,wickets:0,opponent:0,hit:false,ended:false,x:0,z:-6,seen:0,phase:0,shot:0};
 $('activityBtn').hidden=false;$('activityBtn').textContent='LEAVE (X)';$('vehicleBtn').hidden=true;
 syncCityAudio()
}
function playPoint(a){
 if(a.ended){leaveInterior();return}
 if(a.type==='zoo'){
 const index=Math.round((a.z+6)/6);
 if(Math.abs(a.z-(index*6-6))>1.6){toast('Walk closer to a viewing rail');return}
 a.seen|=1<<index;
 toast(['Macaques · watch the climbing branches','Waterbirds · look for the island flock','Blackbuck · look for the ringed horns'][index]);
 if(a.seen===7&&!a.complete){a.complete=true;jeeva.perform('visit','Observed all three habitats');save()}
 return
 }
 if(!a.duration||a.hit||a.clock<.25||a.clock>=a.duration+.22)return;
 a.hit=true;a.shot=a.clock;
 const error=Math.abs(a.clock-a.duration);
 if(a.type==='cricket'){
 a.runs=error<.075?6:error<.15?4:error<.23?2:error<.33?1:0;
 }else a.runs=error<.21&&Math.abs(a.x-a.lane)<1.25?1:0
}
function matchStep(a,dt){
 if(a.ended)return;
 const bat=a.type==='cricket';
 if(!a.duration){a.duration=bat?1.5:2;a.lane=0}
 a.clock+=dt;
 if(!bat)a.x=clamp(a.x+((key('a')||key('arrowleft')?1:0)-(key('d')||key('arrowright')?1:0))*dt*4,-2.8,2.8);
 if(a.clock<a.duration+1.15)return;
 const won=a.hit&&a.runs>0;
 if(won)a.score+=a.runs;else if(bat)a.wickets++;else a.opponent++;
 a.ball++;
 a.ended=bat?a.ball>=6||a.wickets>=3:Math.max(a.score,a.opponent)>=5;
 if(a.ended){jeeva.perform(bat?'cricket':'visit',bat?'One over · '+a.score+' runs for '+a.wickets:'Badminton · '+a.score+'–'+a.opponent);save();return}
 a.clock=0;a.shot=0;a.hit=false;a.runs=0;
 a.duration=(bat?1.24:1.72)+rng()*.55;a.lane=bat?0:(rng()-.5)*4.8
}
function sportsCourt(bat){
 return prop(bat?'pitch':'court',a=>{
 box(a,0,-.15,0,54,.15,56,'#668447');
 box(a,0,.01,0,bat?3.1:6.1,.03,bat?21:13.4,bat?'#cdaa7b':'#328577');
 for(const side of [-1,1]){
 const z=side*(bat?9:6.62);
 box(a,0,.045,z,bat?3:6.1,.012,.06,'#fff6dc');
 if(bat){for(let i=-1;i<=1;i++)cylinder(a,i*.115,.05,side*9.65,.019,.71,'#efd7aa',6);box(a,0,.76,side*9.65,.29,.025,.035,'#fff2be')}
 else{box(a,side*3,.05,0,.055,.01,13.3,'#ffffff');box(a,0,.05,side*1.98,6,.01,.055,'#ffffff');box(a,0,.05,side*4.3,.05,.01,4.6,'#ffffff');cylinder(a,side*3.05,0,0,.04,1.55,'#34534b')}
 }
 if(!bat){
 for(const side of [-1,1])for(const z of [-6,0,6]){
 const x=side*7;
 for(const offset of [-1,1])cylinder(a,x,0,z+offset,.065,2.6,'#614a36');
 roof(a,x,2.6,z,2.7,3.4,.55,'#994f31');box(a,x,.46,z,.62,.14,2.3,'#8c633e');
 box(a,x+side*.26,.56,z,.08,.55,2.3,'#805337');
 for(const dz of [-1.5,1.5])ellipsoid(a,x+side*.9,.48,z+dz,.8,.61,.73,'#3f7139')
 }
 for(const side of [-1,1])box(a,side*4.7,.014,0,1.55,.015,18,'#bba184');
 for(let y=.8;y<=1.5;y+=.14)box(a,0,y,0,6.1,.015,.015,'#32393e');box(a,0,1.53,0,6.15,.045,.035,'#fffef6')}
 for(let j=0;j<18;j++){const t=j*TAU/18,x=21*Math.sin(t),z=21*Math.cos(t);cylinder(a,x,0,z,.23,3,'#755f47');ellipsoid(a,x,3.6,z,2.1,2.4,2.2,j%2?'#53793b':'#446c41')}
 })
}
function habitatGround(){
 return prop('trail',a=>{
 box(a,0,-.2,0,32,.2,29,'#759950');box(a,0,0,0,3.6,.04,22,'#cab797');
 for(const side of [-1,1])for(let i=-10;i<11;i++){
 cylinder(a,side*1.85,0,i,.055,1.15,'#675745',7);
 if(i===0)for(const y of [.5,1.04])box(a,side*1.85,y,0,.09,.09,20,'#8a7353')
 }
 for(const z of [-9,-3,3,9])for(const side of [-1,1]){box(a,side*7,.1,z,10,1.15,.12,'#876d4b')}
 for(const x of [4,7,10]){cylinder(a,x,0,-6,.17,3.5,'#694a36');ellipsoid(a,x,4,-6,1.9,1.6,2,'#477845')}
 limb(a,[4,1,-6],[7,2,-6],.12,.12,'#74513b');limb(a,[7,2,-6],[10,1,-6],.12,.12,'#74513b');
 ellipsoid(a,-6,.015,0,3.8,.12,2.65,'#478f9e',5,18);ellipsoid(a,-6,.13,0,1.6,.16,1.15,'#ada678');
 for(let i=0;i<45;i++){const t=TAU*i/45;cylinder(a,-6+3.6*Math.sin(t),.04,2.5*Math.cos(t),.04,.4+.3*Math.cos(3*t),'#607732',5,.01)}
 for(let i=0;i<16;i++){const x=3+(i*7%13)*.65,z=4+Math.cos(i)*.7;ellipsoid(a,x,.24,z,.48,.43,.38,'#938775')}
 for(const x of [6,9])for(const z of [6,8])cylinder(a,x,0,z,.09,2.55,'#886543');
 roof(a,7.5,2.55,7,4.4,3.3,.8,'#a37b44')
 })
}
function buck(frame){
 return prop('antelope'+frame,a=>{
 const swing=Math.sin(frame*TAU/12);ellipsoid(a,0,.84,0,.26,.32,.63,'#825233');ellipsoid(a,0,.69,.02,.25,.21,.56,'#f2e4c9');
 limb(a,[0,.86,.39],[0,1.41,.66],.19,.10,'#895839');ellipsoid(a,0,1.45,.74,.14,.16,.225,'#71492f');
 for(const s of [-1,1]){for(const z of [-.39,.39]){const k=s*z*swing*.36;limb(a,[s*.14,.78,z],[s*.145,.36,z+k],.074,.039,'#ac784a');limb(a,[s*.145,.36,z+k],[s*.14,.04,z+2*k],.04,.028,'#4e3829')}
 ellipsoid(a,s*.13,1.49,.79,.02,.025,.026,'#181817');limb(a,[s*.09,1.51,.69],[s*.24,1.62,.61],.055,.008,'#855d3d');
 const horn=i=>[s*(.06+i*.014+.018*Math.sin(i*1.4)),1.56+i*.041,.68-i*.017+.022*Math.cos(i*1.4)];
 for(let i=0;i<12;i++)limb(a,horn(i),horn(i+1),.037-i*.002,.031-i*.002,'#40372f')}
 })
}
function recreationFrame(now,dt,w,h,q,a){
 const bat=a.type==='cricket',zoo=a.type==='zoo';
 let aim,prompt,label,scene;
 if(zoo){
 a.clock+=dt;
 a.z=clamp(a.z+((key('w')||key('arrowup')?1:0)-(key('s')||key('arrowdown')?1:0))*dt*3,-7,7);
 const n=Math.round((a.z+6)/6),side=n===1?-1:1;
 eye=[-1.15*side,2.05,a.z-1.55];aim=[side*5,1,a.z];label='Wildlife trail · '+['Macaques','Waterbirds','Blackbuck'][n];
 prompt='W/S walk · E observe · '+[1,2,4].filter(b=>a.seen&b).length+'/3 · X leave';
 scene=()=>{draw(habitatGround());const t=a.clock;
 for(let i=0;i<3;i++){
 const x=5.6+1.3*Math.sin(t+i*2);
 draw(wildlifeModel('monkey',Math.floor(t*5+i)%6,1),x,1+(x-4)/3,-6,Math.PI/2,.85);
 draw(wildlifeModel('pigeon',Math.floor(t*3+i)%6,1),-6+Math.cos(t*.4+i*2),.24,Math.sin(t*.4+i*2)*.65,t*.4+i*2,1.12);
 const u=t*.36+i*2;draw(buck(Math.floor(t*7+i)%12),6+2.1*Math.sin(u),.03,6+1.25*Math.cos(u),Math.atan2(2.1*Math.cos(u),-1.25*Math.sin(u)))
 }}
 }else{
 matchStep(a,dt);
 const t=a.clock/a.duration,hit=a.hit&&a.runs>0,back=Math.max(0,a.clock-a.shot),reach=bat?8.7:5.5;
 const u=hit?Math.min(1,back*1.15):Math.min(1.11,t);
 const z=hit?-reach+2*reach*u:reach*(1-2*u);
 const y=bat?(hit?.7+4*u*(1-u)*a.runs:Math.max(.14,t<.72?1.85-1.7*(t/.72)**2:.15+2.5*(t-.72))):1.2+2.7*4*u*(1-u);
 eye=[bat?1.3:0,bat?3.3:4.6,-reach-5];aim=[0,1,bat?-4:0];
 label=bat?'Cricket · '+a.score+'/'+a.wickets+' · '+a.ball+'/6 balls':'Badminton · '+a.score+' – '+a.opponent;
 prompt=a.ended?(bat?(a.wickets>=3?'All out':'Over complete'):a.score===5?'You won':'Opponent won')+' · E finish':(a.hit?(hit?'+'+a.runs:(bat?'Wicket':'Opponent scores')):Math.abs(a.clock-a.duration)<.2?'E · HIT NOW':bat?'E swing at the crease':'A/D move · E return')+' · X leave';
 scene=()=>{draw(sportsCourt(bat));draw(peopleModels[2],0,.06,reach,Math.PI);
 const swing=a.hit&&back<.55;
 draw(swing?poseMesh(bat?'cricket':'racket',back*1.8):peopleModels[0],a.x-.32,.06,-reach,0);
 if(!bat)draw(prop('racket',m=>{limb(m,[0,0,0],[0,.38,.15],.033,.025,'#48423f');for(let i=0;i<14;i++){const pt=j=>[.16*Math.sin(j*TAU/14),.59+.22*Math.cos(j*TAU/14),.15];limb(m,pt(i),pt(i+1),.016,.016,'#e7ead8')}}),a.x,1+(swing?.43*(.5-.5*Math.cos(back*1.8*TAU)):0),-reach+.32,swing?back*5:0);
 if(!a.ended)draw(prop(bat?'ball':'shuttle',m=>{ellipsoid(m,0,0,0,.082,.082,.082,bat?'#b3272a':'#fcf8da');if(!bat)cylinder(m,0,.03,0,.04,.16,'#fffdfa',8,.12)}),a.lane*Math.min(1,t),y,z)
 }
 }
 renderTransitScene(now,w,h,q,aim,scene,[.6,.73,.79]);transitHud(label,0,prompt,zoo?'TRAIL':'MATCH');frame++;requestAnimationFrame(render)
}
function interiorFrame(now,dt,w,h,quality){elapsed+=dt;if(activeInterior.type==='passenger')return passengerFrame(now,dt,w,h,quality,activeInterior);if(['cricket','badminton','zoo'].includes(activeInterior.type))return recreationFrame(now,dt,w,h,quality,activeInterior);if(activeInterior.type==='flight')return flightFrame(now,dt,w,h,quality);if(activeInterior.type==='train')return coachFrame(now,dt,w,h,quality);
 const a=activeInterior,forward=(key('w')||key('arrowup')?1:0)-(key('s')||key('arrowdown')?1:0),turn=(key('a')||key('arrowleft')?1:0)-(key('d')||key('arrowright')?1:0);if(!window.GKPSettings.isOpen()&&!currentPose()){a.yaw+=turn*dt*1.85;const x=clamp(a.x+Math.sin(a.yaw)*forward*2.3*dt,-2.5,2.5),z=clamp(a.z+Math.cos(a.yaw)*forward*2.3*dt,-4.0,2.25);a.x=x;a.z=z;a.moving=!!forward}
 const aim=[a.x,1.1,a.z+.5];eye=[a.x-Math.sin(a.yaw)*3.0,3.65,a.z-Math.cos(a.yaw)*3.0];vp=multiply(perspective(Math.PI/3,w/h,.08,55),look(eye,aim));if(software)softwareBegin(eye,aim,[.11,.12,.11],.82,w,h);draw(a.shop.kind==='restaurant'?restaurantRoom():shopRoom());draw(peopleModels[2],.05,.03,3.6,Math.PI);draw(poseMesh(currentPose())||(dressed(a.moving,Math.floor(now/100)%8,quality.detail)),a.x,.02,a.z,a.yaw);
 if(software)softwareEnd();else flush(w,h,aim,[.11,.12,.11],.82,0,norm([.3,.87,.25]),{...quality,detail:0,view:50,effects:false},now);
 $('rainOverlay').classList.toggle('raining',false);$('worldMarker').style.display='none';$('bearing').style.display='none';for(const e of lmDivs)e.style.display='none';
 $('district').textContent='INDOOR • '+a.shop.name.toUpperCase();$('drivingLabel').textContent='ON FOOT';$('speed').textContent='0';$('speedBar').style.width='0%';
 $('interaction').innerHTML=a.z<-2.8?'<b>E</b> Exit to street':a.z>1.05?'<b>E</b> Shop counter':'Walk toward the counter or exit';$('interaction').classList.toggle('visible',true);
 completeCapture();frame++;requestAnimationFrame(render)
}
function doMission(){if(seatMotion)return;if(!begun||paused)return;if(boatTrip){endBoat();return}if(activeInterior){const a=activeInterior;if(a.type==='passenger')return passengerAction(a);if(['cricket','badminton','zoo'].includes(a.type))return playPoint(a);if(a.type==='flight'){if(a.y>0)toast('Land before exiting flight training');else leaveInterior();return}if(a.type==='train'){if(a.trip!==null){if(a.trip===0){travelTo(a.dest);$('game').classList.toggle('flight-active',false)}else toast('Wait until arrival');return}if(a.z<-3.8)leaveInterior();else if(a.z>3.8){a.trip=12;toast('Simulated passenger journey • '+a.dest.name)}else toast('Walk toward the end of the aisle');return}if(activeInterior.z<-2.8)leaveInterior();else if(activeInterior.z>1.05)openShopCounter(activeInterior.shop);else toast('Walk to the counter or entrance');return}const t=target();if(finishJob()||finishMeeting())return;if(waypoint&&dist(waypoint.x,waypoint.z)<11){toast('Waypoint reached');waypoint=null;gpsCache=null;updateMission();return}if(!t||dist(t.x,t.z)>11){const vendor=nearbyVendor(player.car?7:5.1);if(vendor&&(!player.car||Street.catalog[vendor.type].kind==='repair')){openVendor(vendor);return}if(tryActivity())return;const shop=nearbyShop();if(shop){visitShop(shop);return}if(!player.car&&[...liveAnimals.values()].some(a=>dist(a.x,a.z)<2.8)){streetInteract();return}if(!player.car&&openResident(localResident()))return;toast(t?'Get closer to the mission marker or a pedestrian.':'Free roam · Open Rider Hub for delivery jobs.');return}if(player.car&&Math.abs(player.speed)>3){player.speed=0;player.car.speed=0;}if(phase===0){phase=1;waypoint=null;gpsCache=null;toast('Checkpoint reached • Next destination');}else{storyChange(missions[stage].reward,'Story mission: '+missions[stage].name,'mission:'+stage);toast('Mission complete! +₹'+missions[stage].reward);speakClip('mission_success');stage++;phase=0;waypoint=null;gpsCache=null;}save();updateMission();}
function resetCamera(){cameraYaw=player.yaw;orbitOffset=0;cameraPitch=.40;cameraZoom=7;camMode=0;cameraPos=null;orbitDrag=null;toast('Camera reset')}
function camera(){if(seatMotion)return;if(!begun||paused||window.GKPhone?.isOpen())return;if(activeInterior?.type==='flight'){toast('Flight training uses chase camera');return}camMode=(camMode+1)%(player.car&&vehicleSpecs[player.car.model].asset==='sedan'?5:4);cameraPos=null;toast(['Orbit camera','Wide camera','Elevated camera','First person','Cabin camera'][camMode])}
const orbitCanvas=$('world');if(orbitCanvas){const ready=()=>begun&&!paused&&!window.GKPhone?.isOpen()&&!window.GKPSettings?.isOpen();
 orbitCanvas.addEventListener('pointerdown',e=>{if(!ready()||orbitDrag||e.pointerType!=='touch'&&e.button!==0&&e.button!==2)return;orbitDrag={x:e.clientX,y:e.clientY,id:e.pointerId};try{orbitCanvas.setPointerCapture?.(e.pointerId)}catch{}e.preventDefault()});
 orbitCanvas.addEventListener('pointermove',e=>{if(!ready()||!orbitDrag||orbitDrag.id!==e.pointerId)return;const dx=e.clientX-orbitDrag.x,dy=e.clientY-orbitDrag.y;orbitDrag.x=e.clientX;orbitDrag.y=e.clientY;if(player.car)orbitOffset-=dx*.006;else cameraYaw=(cameraYaw??player.yaw)-dx*.006;cameraPitch=clamp(cameraPitch+dy*.006,.10,1.18);cameraPos=null;e.preventDefault()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])orbitCanvas.addEventListener(type,e=>{if(!orbitDrag||e.pointerId===orbitDrag.id)orbitDrag=null});
 orbitCanvas.addEventListener('wheel',e=>{if(!ready())return;cameraZoom=clamp(cameraZoom+Math.sign(e.deltaY)*1.1,3.2,20);cameraPos=null;e.preventDefault()},{passive:false});window.addEventListener('blur',()=>orbitDrag=null)}
$('transportBtn').onclick=()=>{const p=activityPanel('Transport','Passenger services are simulated.');streetButton(p,'Walk into public hall (J)',()=>{hidePanel();terminalEntry()},true);streetButton(p,transitPlace()?.id==='airport'?'Flight training (B)':'Quick coach (B)',()=>{hidePanel();transitEntry()});streetButton(p,'Back',hidePanel)};$('cameraBtn').onclick=camera;$('cameraBtn').addEventListener('dblclick',resetCamera);
function updateMission(){const t=target(),meeting=meetingTarget();$('missionCount').textContent=String(Math.min(stage+1,missions.length)).padStart(2,'0')+' / '+String(missions.length).padStart(2,'0');$('missionTitle').textContent=meeting?'Meet a friend':streetJob?'Local shop delivery':t?missions[stage].name:'City explorer';$('missionText').textContent=meeting?'Meet your friend at '+meeting.name+'.':streetJob?'Deliver shop supplies to '+streetJob.destination+'.':t?t.text:'All missions completed. Explore the city at your own pace.';$('reward').textContent=meeting?'SOCIAL':streetJob?'₹'+streetJob.reward:t?'₹'+missions[stage].reward:'COMPLETE';$('money').textContent='₹'+cash.toLocaleString('en-IN');$('markerName').textContent=navTarget()?navTarget().label||navTarget().name.toUpperCase():'';}
updateMission();
function clearKeys(){Object.keys(keys).forEach(k=>keys[k]=false);document.querySelectorAll('.active').forEach(el=>el.classList.remove('active'))}
document.addEventListener('keydown',e=>{if(window.GKPSettings?.isOpen()||window.GKPhone?.isOpen()||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='i'&&begun&&!paused){diagnostics();return}if(k==='t'&&begun&&!paused){window.GKPhone?.open();return}if(seatMotion&&k==='escape'&&!paused){
 seatMotion=null;activityPose=null;clearKeys();toast('Vehicle action cancelled');return
}if(seatMotion&&['b','v','e','x','j','c',' '].includes(k))return;if(k===' '&&!e.repeat&&begun&&!paused&&!currentPose()&&!activeInterior&&!boatTrip&&!player.car&&elapsed-jumpAt>1.2)jumpAt=elapsed;if(['b','q','z','w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','shift','f','e','v','x','c','r','m','p','escape'].includes(k))e.preventDefault();keys[k]=true;if(e.repeat)return;if(k==='j')terminalEntry();if(k==='b')transitEntry();if(k==='f')toggleVehicle();if(k==='e')doMission();if(k==='v')streetInteract();if(k==='x'&&!tryActivity())showNearbyActivities();if(k==='c'&&begun&&!paused)camera();if(k==='r'&&begun&&!paused)resetCamera();if(k==='m'&&begun&&activeInterior?.type!=='passenger'){if(paused)hidePanel();else showPanel('map');}if(k==='p'||k==='escape'){if(begun){if(paused)hidePanel();else showPanel('pause')}}});
document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys()});document.addEventListener('contextmenu',e=>e.preventDefault());
document.querySelectorAll('[data-key]').forEach(el=>{let k=el.dataset.key;el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys[k]=true;el.classList.add('active')});const end=()=>{keys[k]=false;el.classList.remove('active')};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end)});
document.querySelectorAll('[data-act]').forEach(el=>el.onclick=()=>({vehicle:toggleVehicle,interact:doMission,street:streetInteract,camera}[el.dataset.act])());
let cityAudio=null,audioPlaying=false,dialogueAudio=null,lastDialogue=-100,lastPassengerLine=-100;
const dialogueLines={greeting:'अरे भाई, कैसे हो? गोरखपुर में तुम्हारा स्वागत है।',slow_driver:'इतना धीरे क्यों चला रहे हो? हमें आज ही पहुँचना है।',tea_break:'पहले एक कप चाय पी लेते हैं। फिर काम की बात करेंगे।',mission_success:'बहुत बढ़िया! तुमने तो कमाल कर दिया। अब घर चलें?'};
function speechFallback(id){try{if(typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance==='function'&&!speechSynthesis.speaking){const u=new SpeechSynthesisUtterance(dialogueLines[id]);u.lang='hi-IN';u.rate=.95;u.volume=.78;const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('hi'));if(voice)u.voice=voice;speechSynthesis.speak(u);return true}}catch{}return false}
function speakClip(id){if(!dialogueLines[id]||window.GKPSettings.get().sound===false||window.GKPSettings.get().vendorVoice===false||document.hidden||elapsed-lastDialogue<3||dialogueAudio&&!dialogueAudio.paused&&!dialogueAudio.ended)return false;lastDialogue=elapsed;try{if(typeof Audio==='function'){dialogueAudio=new Audio('assets/audio/dialogues/'+id+'.mp3');dialogueAudio.volume=.78;dialogueAudio.play().catch(()=>{if(window.GKPSettings.get().sound!==false&&!document.hidden)speechFallback(id)});return true}}catch{}return speechFallback(id)}
document.addEventListener('visibilitychange',()=>{if(document.hidden){dialogueAudio?.pause();if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel()}});document.addEventListener('gkp-settings',()=>{if(window.GKPSettings.get().sound===false||window.GKPSettings.get().vendorVoice===false){dialogueAudio?.pause();if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel()}});
function syncCityAudio(){if(typeof Audio!=='function')return;const on=begun&&!paused&&!activeInterior&&!document.hidden&&window.GKPSettings.get().sound!==false&&!window.GKPhone?.isOpen();if(on===audioPlaying)return;audioPlaying=on;if(on){if(!cityAudio){cityAudio=new Audio('assets/audio/city-street.mp3');cityAudio.loop=true;cityAudio.volume=.5;cityAudio.preload='auto'}cityAudio.play().catch(()=>{audioPlaying=false})}else cityAudio?.pause()}
document.addEventListener('visibilitychange',syncCityAudio);document.addEventListener('gkp-settings',syncCityAudio);
function begin(){if(activeInterior?.type==='passenger')cameraYaw=player.yaw;begun=true;paused=false;$('game').classList.add('playing');clearKeys();$('startScreen').classList.add('hidden');$('panel').classList.add('hidden');toast('Welcome to Gorakhpur!');syncCityAudio();speakClip('greeting');}
$('playBtn').onclick=begin;$('helpBtn').onclick=()=>showPanel('help');$('pauseBtn').onclick=()=>showPanel('pause');$('mapBtn').onclick=()=>showPanel('map');$('closePanel').onclick=hidePanel;
function hidePanel(){if(openQuote){jeeva.cancel(openQuote);openQuote=null}paused=false;clearKeys();$('panel').classList.add('hidden')}
function showPanel(type){if(type==='map'&&activeInterior?.type==='passenger'){toast('Complete or cancel the trip first');return}paused=true;clearKeys();$('panel').classList.remove('hidden');const p=$('panelContent');if(type==='map'){mapPanel(p)}else if(type==='help'){$('panelKicker').textContent='FIELD GUIDE';p.innerHTML='<h2>How to play</h2><p>J · Walk into a station or airport. E · Ticket, board or sit. X · Refund before boarding. T · Open Trips or Patrol. I · Performance and event log.</p><p>Follow the yellow mission marker or explore freely. Approach a parked vehicle to drive it.</p><ul><li>Camera-relative walking / vehicle steering <b>W A S D or arrow keys</b></li><li>Enter / exit vehicle <b>F</b></li><li>Interact at destination <b>E</b></li><li>Street vendor / animal <b>V</b></li><li>Nearby city activities / auto offer / boat dock <b>X</b></li><li>Sprint / boost <b>Shift</b></li><li>Brake while driving <b>Space</b></li><li>Orbit camera <b>Mouse or touch drag</b>; zoom <b>mouse wheel</b>; switch view <b>C</b>; reset <b>R</b></li><li>Near Junction, Cantt or airport: <b>B</b> / TRAIN / FLY. Flight: W throttle, S brake, A/D steer, Q climb, Z descend, E exit on ground.</li><li>City map <b>M</b></li><li>Pause <b>P / Esc</b></li></ul><p>Explore the 8 km radius around Mohaddipur. Open the map to set a GPS waypoint or fast-travel between public landmarks. On a phone, use the direction pad and nearby action buttons. Your progress, wallet and location save automatically.</p><button class="play" id="guidePlay"> '+(begun?'CONTINUE':'PLAY GAME')+' </button>';$('guidePlay').onclick=begun?hidePanel:begin}else{$('panelKicker').textContent='GAME PAUSED';p.innerHTML='<h2>Take a break</h2><p>Progress: '+Math.min(stage,missions.length)+' / '+missions.length+' missions completed · ₹'+cash+' earned.</p><button class="play" id="resume">RESUME</button><button class="outline" id="guide">CONTROLS</button><button class="outline" id="reset">RESTART MISSIONS</button>';if(frameSamples.length>=20){const values=[...frameSamples].sort((a,b)=>a-b),note=document.createElement('p');note.textContent=(software?'CPU':'WebGL')+' · '+values.length+' recent frames · '+Math.round(1000*values.length/values.reduce((s,n)=>s+n,0))+' FPS average · 95th percentile '+Math.round(values[Math.floor((values.length-1)*.95)])+' ms';p.append(note)}
$('resume').onclick=begun?hidePanel:begin;$('guide').onclick=()=>showPanel('help');$('reset').onclick=()=>{if(confirm('Reset your missions and wallet?')){activeInterior=null;stage=0;phase=0;jeeva.resetStoryLedger();cash=jeeva.balance();streetJob=null;streetPurchaseCount=0;save();updateMission();player.car=null;player.x=0;player.z=0;player.speed=0;player.yaw=-Math.PI/2;cameraYaw=player.yaw;cameraPos=null;footVX=footVZ=0;waypoint=null;gpsCache=null;visited=new Set(['moh']);save();hidePanel();toast('New journey started.')}}}}
function diagnostics(){
 const d=jeeva.dashboard(),g=window.GKGame.graphicsStats(),s=g.streaming;
 const sorted=frameSamples.slice().sort((a,b)=>a-b),total=sorted.reduce((a,b)=>a+b,0);
 const p=activityPanel('Runtime · '+g.zone,g.renderer+' · '+canvas.width+' × '+canvas.height+' · '+window.GKPSettings.get().quality);
 const lines=[
  sorted.length+' frames · '+(total?(sorted.length*1000/total).toFixed(1):'—')+' FPS · p95 '+s.frameP95Ms.toFixed(1)+' ms',
  g.chunks+' chunks · '+s.builds+' built · loading '+(s.pending||'none')+' · slowest step '+s.worstStepMs+' ms',
  d.population+' residents · '+d.weather+' · cash ₹'+jeeva.balance()+' · bank ₹'+d.life.bank,
  'Patrol '+(jeeva.incident()?.status||'idle')+' · '+(activeInterior?.type||'street'),
  'Recorded resource transfer (excludes cached bytes) '+Math.round((performance.getEntriesByType?.('resource')||[]).reduce((n,r)=>n+r.transferSize,0)/1024)+' KiB · JS heap '+(performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576)+' MB':'unavailable'),
  ...d.events.slice(-12).reverse().map(e=>[e.at,e.type,e.correlation,e.label].join(' · '))
 ];
 for(const line of lines){const el=document.createElement('p');el.textContent=line;p.append(el)}
 streetButton(p,'Resume',hidePanel,true)
}
function mapPanel(p){
 $('panelKicker').textContent='5 × 5 KM CITY • 400 SECTORS';
 p.innerHTML='<h2>Explore Gorakhpur</h2><div class="map-summary"><span><b>'+landmarks.length+'</b> mapped areas</span><span><b>'+visited.size+'/'+landmarks.length+'</b> discovered</span><span><b>1:1</b> scale</span></div><div class="map-zoom"><button data-zoom="1">Region</button><button data-zoom="3">City core</button><button data-zoom="4">Local detail</button></div><canvas class="fullmap" id="fullMap" width="760" height="760" aria-label="Gorakhpur game map"></canvas><div class="map-legend"><span><i class="legend-dot" style="background:#fdd378"></i>Mission</span><span><i class="legend-dot" style="background:#a4e4e5"></i>You</span><span><i class="legend-dot" style="background:#9ab77e"></i>Landmark</span><span><i class="legend-dot" style="background:#548f95"></i>Water</span></div><label class="location-label" for="placeSelect">Choose a destination</label><select id="placeSelect"><option value="">Select a landmark or neighborhood</option>'+landmarks.map(l=>'<option value="'+l.id+'">'+l.name+(/approx/i.test(l.accuracy)?' ≈':'')+(Scale.zone(l.x,l.z).startsWith('region')?' (regional)':'')+' · '+meters(dist(l.x,l.z))+(visited.has(l.id)?' ✓':'')+'</option>').join('')+'</select><div id="landmarkReference" class="landmark-reference" hidden></div><div class="map-actions"><button class="play" id="setWaypoint">SET GPS</button><button class="outline" id="fastTravel">FAST TRAVEL</button></div><button class="outline" id="clearWaypoint">RETURN TO MISSION GPS</button><details class="map-info"><summary>Map information & sources</summary><p>This is a geographically anchored, fictional game rendition of a 25 km² city core. ≈ marks approximate locations. Beyond its gold outline, regional roads stream continuously to preserve older journeys and access to the airport. The mapped world uses metre-scale distances; building heights may be estimates. '+(GEO?'Imported mapped roads and footprints when provided. © OpenStreetMap contributors (ODbL).':'Streets, buildings, lake outline and neighborhood centers are generalized, not an exact survey or live street map.')+'</p>'+CITY.sources.map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener noreferrer">'+s[0]+'</a>').join('')+'</details>';
 const sel=$('placeSelect');if(waypoint&&places[waypoint.id])sel.value=waypoint.id;
 function selected(){return places[sel.value]}
 const refresh=()=>{const v=selected();const ref=$('landmarkReference'),refs={gorakhnath:['gorakhnath-temple','Gorakhnath mandir in Gorakhpur.jpg','Genysis9125','4.0'],station:['gorakhpur-junction','Gorakhpur Junction Railway Station.jpg','Mahendra3006','3.0']},r=refs[v?.id];ref.hidden=!r;ref.innerHTML=r?'<img src="assets/references/'+r[0]+'.webp" alt="'+r[1]+'" loading="lazy"><div><b>Real-world reference</b><p>'+r[1]+' · '+r[2]+' · <a href="https://creativecommons.org/licenses/by-sa/'+r[3]+'/" target="_blank" rel="noopener noreferrer">CC BY-SA '+r[3]+'</a> · <a href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(r[1].replaceAll(' ','_'))+'" target="_blank" rel="noopener noreferrer">Source photo</a></p><small>Resized photograph. In-game architecture is an approximation.</small></div>':'';$('setWaypoint').disabled=!v;$('fastTravel').disabled=!v;for(const b of p.querySelectorAll('[data-zoom]'))b.classList.toggle('selected',+b.dataset.zoom===mapZoom);drawMap($('fullMap'),true,v)};for(const b of p.querySelectorAll('[data-zoom]'))b.onclick=()=>{mapZoom=+b.dataset.zoom;refresh()};
 sel.onchange=refresh;$('setWaypoint').onclick=()=>{const v=selected();if(!v)return;waypoint={...v,label:v.name.toUpperCase()};gpsCache=null;updateMission();hidePanel();toast('GPS set • '+v.name)};
 $('fastTravel').onclick=()=>travelTo(selected());$('clearWaypoint').onclick=()=>{waypoint=null;gpsCache=null;updateMission();hidePanel();toast('Mission GPS enabled')};
 $('fullMap').addEventListener('click',e=>{const cv=$('fullMap'),r=cv.getBoundingClientRect(),center=mapZoom===3?Scale.core:mapZoom>1?(selected()||player):{x:0,z:0},x=center.x+((e.clientX-r.left)/r.width-.5)*bounds*2.16/mapZoom,z=center.z+((e.clientY-r.top)/r.height-.5)*bounds*2.16/mapZoom;let l=nearestPlace(x,z);if(Math.hypot(x-l.x,z-l.z)<220/mapZoom){sel.value=l.id;refresh()}});
 refresh();
}
function drawMap(cv,full,selected=null){
 if(!cv)return;const ctx=cv.getContext('2d'),w=cv.width,h=cv.height,range=full?bounds*2.16/mapZoom:220,scale=w/range,ox=full?(mapZoom===3?Scale.core.x:mapZoom>1?(selected||player).x:0):player.x,oz=full?(mapZoom===3?Scale.core.z:mapZoom>1?(selected||player).z:0):player.z,X=x=>w/2+(x-ox)*scale,Z=z=>h/2+(z-oz)*scale;
 ctx.fillStyle='#253931';ctx.fillRect(0,0,w,h);
 if(full){ctx.beginPath();ctx.arc(X(0),Z(0),bounds*scale,0,TAU);ctx.fillStyle='#465e48';ctx.fill();ctx.strokeStyle='#93b0a0';ctx.lineWidth=1.7;ctx.stroke();ctx.save();ctx.clip()}else{ctx.fillStyle='#465e48';ctx.fillRect(0,0,w,h);}
 // Stylized districts and green spaces.
 if(GEO){for(const [kind,points] of GEO.landcover||[]){if(['water','wetland'].includes(kind)||!points.length)continue;
 if(!full){
  if(!points.extent){let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const [x,z] of points){l=Math.min(x,l);t=Math.min(z,t);r=Math.max(r,x);b=Math.max(b,z)}points.extent={l,t,r,b}}
  const {l,t,r,b}=points.extent;if(l>ox+112||t>oz+112||r<ox-112||b<oz-112)continue
 }ctx.beginPath();for(let i=0;i<points.length;i++){const [x,z]=points[i];if(i===0)ctx.moveTo(X(x),Z(z));else ctx.lineTo(X(x),Z(z))}ctx.closePath();ctx.fillStyle=kind==='forest'||kind==='wood'?'#537544':kind==='farmland'?'#8b895e':'#69865b';ctx.fill()}}else for(const l of landmarks){let r=l.kind==='park'||l.kind==='forest'||l.kind==='zoo'?42:60;if(!full&&dist(l.x,l.z)>200)continue;ctx.beginPath();ctx.arc(X(l.x),Z(l.z),r*scale,0,TAU);ctx.fillStyle=l.kind==='park'||l.kind==='forest'||l.kind==='zoo'?'#6e8f5d':'#536955';ctx.fill()}
 for(const poly of (mappedWater.length?mappedWater.map(v=>v.p):[lake])){ctx.beginPath();poly.forEach((p,i)=>i===0?ctx.moveTo(X(p.x),Z(p.z)):ctx.lineTo(X(p.x),Z(p.z)));ctx.closePath();ctx.fillStyle='#548e96';ctx.fill();}
 for(const major of [false,true]){ctx.strokeStyle=major?'#c5c6ab':'#7e9280';ctx.lineWidth=full?(major?2.1:.7):(major?8:4);ctx.lineCap='round';ctx.beginPath();const mapRoads=full?roads:new Set(nearbyBuckets(ox,oz,165).flatMap(k=>[...(roadBuckets.get(k)||[])]));for(const r of mapRoads){if(r.major!==major)continue;if(!full&&roadDistance(player.x,player.z,r)>165)continue;ctx.moveTo(X(r.a.x),Z(r.a.z));ctx.lineTo(X(r.b.x),Z(r.b.z));}ctx.stroke()}
 ctx.beginPath();ctx.strokeStyle='#b5a184';ctx.lineWidth=full?1.2:2;ctx.setLineDash([3,3]);for(const r of railSegments){if(!full&&(Math.min(r.a.x,r.b.x)>ox+112||Math.min(r.a.z,r.b.z)>oz+112||Math.max(r.a.x,r.b.x)<ox-112||Math.max(r.a.z,r.b.z)<oz-112))continue;ctx.moveTo(X(r.a.x),Z(r.a.z));ctx.lineTo(X(r.b.x),Z(r.b.z))}ctx.stroke();ctx.setLineDash([]);
 if(GEO&&(!full||mapZoom>=2)){const range=full?bounds*1.2/mapZoom:135;ctx.fillStyle='#778374';for(const key of nearbyBuckets(ox,oz,range))for(const b of mappedBuildings.get(key)||[]){if(Math.abs(b.cx-ox)>range||Math.abs(b.cz-oz)>range)continue;ctx.beginPath();for(let i=0;i<b.poly.length;i++){const p=b.poly[i];if(i===0)ctx.moveTo(X(p.x),Z(p.z));else ctx.lineTo(X(p.x),Z(p.z))}ctx.closePath();ctx.fill()}}else if(!full){for(const key of nearbyBuckets(player.x,player.z,130)){const ob=obstacleBuckets.get(key)||[];ctx.fillStyle='#6a7763';for(const b of ob)ctx.fillRect(X(b.x-b.w/2),Z(b.z-b.d/2),b.w*scale,b.d*scale)}}
 const t=navTarget();if(t){let dx=X(t.x),dz=Z(t.z);const path=routeTo(t);ctx.strokeStyle=waypoint?'#81dbe5':'#f6cf77';ctx.lineWidth=full?2.8:3;ctx.setLineDash([5,4]);if(path.length>1){ctx.beginPath();ctx.moveTo(X(path[0].x),Z(path[0].z));for(const p of path.slice(1))ctx.lineTo(X(p.x),Z(p.z));ctx.stroke();}ctx.setLineDash([]);if(!full){const len=Math.hypot(dx-w/2,dz-h/2),max=w*.42;if(len>max){dx=w/2+(dx-w/2)*max/len;dz=h/2+(dz-h/2)*max/len}}ctx.save();ctx.translate(dx,dz);ctx.rotate(Math.PI/4);ctx.fillStyle=waypoint?'#81dbe5':'#fbd374';ctx.fillRect(-5,-5,10,10);ctx.restore()}
 const important=new Set(['moh','station','golghar','gorakhnath','brd','aiims','airport','zoo','nauka','gita','bargadwa','kushmi','khorabar','domingarh','rapti','kauwa','tara','orion','ramgarh']);
 if(full){
 ctx.restore();ctx.textBaseline='middle';ctx.font='bold '+(mapZoom>1?13:12)+'px Arial';
 const drawn=[];const order=[...landmarks].sort((a,b)=>(b===selected?3:important.has(b.id)?2:1)-(a===selected?3:important.has(a.id)?2:1));
 for(const l of order){const sx=X(l.x),sz=Z(l.z),size=important.has(l.id)?3.8:2.8;if(sx<0||sx>w||sz<0||sz>h)continue;ctx.fillStyle=l===selected?'#fff2b0':visited.has(l.id)?'#95e6c0':'#afc392';ctx.beginPath();ctx.arc(sx,sz,size,0,TAU);ctx.fill();
 if(important.has(l.id)||l===selected||mapZoom>1){const label=l.name.replace('Gorakhpur ','').replace(' Chowk',''),width=ctx.measureText(label).width+6;
 for(const [dx,dy] of [[6,-9],[6,9],[-width-4,-9],[-width-4,9],[6,-25],[6,25]]){let tx=clamp(sx+dx,4,w-width-4),ty=sz+dy;if(ty<12||ty>h-12)continue;const box={x:tx-3,y:ty-7,w:width,h:14};if(l!==selected&&drawn.some(q=>box.x<q.x+q.w+3&&box.x+box.w+3>q.x&&box.y<q.y+q.h+2&&box.y+box.h+2>q.y))continue;drawn.push(box);ctx.fillStyle='#16292be5';ctx.fillRect(box.x,box.y,box.w,box.h);ctx.fillStyle=l===selected?'#ffe092':'#eaf0db';ctx.textAlign='left';ctx.fillText(label,tx,ty);break}}
 }
 const lac=geo(26.735,83.403);if(X(lac.x)>20&&X(lac.x)<w-85&&Z(lac.z)>15&&Z(lac.z)<h-20){ctx.fillStyle='#e0f2e8';ctx.font='italic bold 14px Arial';ctx.textAlign='center';ctx.fillText('Ramgarh Tal',X(lac.x),Z(lac.z))}
 ctx.font='bold 12px Arial';ctx.textAlign='left';ctx.fillStyle='#c8dfca';ctx.fillText('N ↑',16,22);let len=mapZoom===4?250:mapZoom===2?500:1000;ctx.fillRect(18,h-23,len/WORLD_SCALE*scale,2);ctx.fillText(len>=1000?'1 km':len+' m',18,h-32);ctx.textAlign='right';ctx.fillText(mapZoom===1?'16 km across':(16/mapZoom)+' km view',w-16,h-21)
}
 else {for(const v of vehicles){if(!v.suppressed&&v!==player.car&&dist(v.x,v.z)<130){ctx.fillStyle='#e0e4ce';ctx.fillRect(X(v.x)-2,Z(v.z)-2,4,4)}}}
 if(full){ctx.strokeStyle='#ffd271';ctx.lineWidth=2;ctx.strokeRect(X(Scale.core.west),Z(Scale.core.north),scale*5000,scale*5000)}
 ctx.save();ctx.translate(X(player.x),Z(player.z));ctx.rotate(-player.yaw);ctx.fillStyle='#a9e6e8';ctx.strokeStyle='#173335';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(6,-5);ctx.lineTo(0,-2);ctx.lineTo(-6,-5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}

const lmDivs=landmarks.map(l=>{let elem=document.createElement('div');elem.className='landmark';elem.textContent=l.name;$('landmarks').appendChild(elem);return elem});
function project(x,y,z){let a=vp;y+=terrainHeight(x,z);const w=a[3]*x+a[7]*y+a[11]*z+a[15];if(w<.1)return null;const nx=(a[0]*x+a[4]*y+a[8]*z+a[12])/w,ny=(a[1]*x+a[5]*y+a[9]*z+a[13])/w;return {x:(nx*.5+.5)*innerWidth,y:(.5-ny*.5)*innerHeight,visible:Math.abs(nx)<1.05&&Math.abs(ny)<1.05}}
function update(dt){
elapsed+=dt;seatTick();patrolTick(dt);activeTrain=trainPositions();activeCrossings=new Set(crossings.filter(c=>activeTrain.some(p=>Math.hypot(c.x-p.x,c.z-p.z)<19)));
const up=key('w')||key('arrowup'),down=key('s')||key('arrowdown'),left=key('a')||key('arrowleft'),right=key('d')||key('arrowright'),boost=key('shift');
const input=currentPose()?0:(up?1:0)-(down?1:0),turn=currentPose()?0:(left?1:0)-(right?1:0);
if(seatMotion){player.speed=0}else if(boatTrip){advanceBoat(dt,input,turn)}else if(hiredRide){advanceRide(dt)}else if(player.car){const spec=vehicleSpecs[player.car.model];player.car.condition??=100;let top=spec.top*(.55+.45*player.car.condition/100)*streetTraffic(player.car).mult;if(boost)top*=1.27;if(cheatTurbo&&!window.GKPhone?.isOnline())top*=1.5;const step=Scale.drive({...player.car,speed:player.speed,yaw:player.yaw},spec,input,turn,key(' '),currentRain,top,dt);
 player.speed=step.speed;player.yaw=step.yaw;
 const nextX=player.x+step.dx,nextZ=player.z+step.dz;
 if(Math.abs(playerLevel)<1.5&&activeTrain&&crossings.some(c=>trainBlocks(c)&&Math.hypot(c.x-nextX,c.z-nextZ)<5)){player.speed*=.1;if(elapsed-lastNPCReaction>4){toast('रेलवे फाटक बंद है, भाई! ट्रेन जाने दो।');lastNPCReaction=elapsed}}else if(!move(nextX,nextZ,clamp(spec.width*.56,.49,1.5))){player.yaw=player.car.yaw;if(Math.abs(player.speed)>10&&elapsed>=reportCooldown){
 const witness=localResident(9);if(witness&&callPatrol('traffic',witness.citizenId)){reportCooldown=elapsed+150;toast('A witness reported the collision')}
 }if(Math.abs(player.speed)>2)player.car.condition=Math.max(30,player.car.condition-Math.min(6,Math.abs(player.speed)*.42));player.speed*=.2;}
Object.assign(player.car,{x:player.x,z:player.z,yaw:player.yaw,speed:player.speed,braking:step.braking,indicator:turn,steer:step.steer,yawRate:step.yawRate})
}else{cameraYaw??=player.yaw;const dir=Scale.direction(cameraYaw,input,turn),top=key('control')?1.45:boost?6.5:3.8,k=1-Math.exp(-dt*12);footVX=mix(footVX,dir.x*top,k);footVZ=mix(footVZ,dir.z*top,k);if(input||turn)player.yaw=Scale.angle(player.yaw,Math.atan2(dir.x,dir.z),1-Math.exp(-dt*16));const x=player.x,z=player.z;const nx=x+footVX*dt,nz=z+footVZ*dt;if(Math.abs(playerLevel)<1.5&&crossings.some(c=>trainBlocks(c)&&Math.hypot(c.x-nx,c.z-nz)<4&&Math.hypot(c.x-x,c.z-z)>Math.hypot(c.x-nx,c.z-nz))||!move(nx,nz,.42)){footVX=0;footVZ=0}player.speed=Math.hypot(player.x-x,player.z-z)/Math.max(.001,dt)}if(player.car||hiredRide){footVX=footVZ=0;cameraYaw=player.yaw;}
if(!boatTrip)playerLevel=surfaceLevel(player.x,player.z,playerLevel);updateAutoOffer(dt);const gq=streetSettings(),ambient=Street.crowd(gameTime,currentRain),pedCap=Math.ceil((gq.people||0)*ambient),carCap=Math.ceil((gq.cars||0)*(.65+.35*ambient));activeWalkerCount=Math.min(pedCap,walkers.length);activeCarCount=Math.min(carCap,traffic.length);
 scheduleEpoch=Math.floor(gameTime/15)*2+Number(currentRain>.4);player.deck=playerLevel;if(player.car)player.car.deck=playerLevel;
 for(const group of [traffic,walkers])for(let i=0;i<(group===walkers?activeWalkerCount:activeCarCount);i++){
  group[i].deck=roadLevel(group[i].r,group[i].x,group[i].z);
 const v=group[i];if(Math.hypot(v.x-player.x,v.z-player.z)>(v.walker?135:220)){const a=v.walker?initMover(player.x,player.z,true):trafficSpawn(player.x,player.z);positionMover(a);if(group===walkers)bindCitizen(a,i);group[i]=a}else moveNpc(v,dt)}
if(elapsed-lastNPCReaction>9&&Math.abs(player.speed)>3){const nearby=walkers.find(w=>Math.hypot(w.x-player.x,w.z-player.z)<5)||traffic.find(v=>Math.hypot(v.x-player.x,v.z-player.z)<5);if(nearby){const lines=player.car?['अरे भाई, धीरे चला!','ओ भैया, गाड़ी संभाल!','क्या बे, रास्ता देख के चला!','अबे यार, हॉर्न कम बजा!']:['अरे भैया, कहाँ जा रहे हो?','का हाल बा, गोरखपुर में स्वागत है!','रामगढ़ ताल घूम आओ!'];toast(lines[Math.floor(rng()*lines.length)]);lastNPCReaction=elapsed}}
if(stage===1&&phase===1&&player.car&&input>0&&player.speed>1&&player.speed<3&&elapsed-lastPassengerLine>40&&dist(places.kauwa.x,places.kauwa.z)>40){if(speakClip('slow_driver')){toast(dialogueLines.slow_driver);lastPassengerLine=elapsed}}if(elapsed-lastVendorCall>18&&!player.car){const v=nearbyVendor(6.5);if(v&&vendorOpen(v))sayVendor(v)}if(Math.floor(elapsed/15)!==Math.floor((elapsed-dt)/15))save();
}
function hud(){$('game').classList.toggle('flight-active',false);const transport=transitPlace();$('transportBtn').hidden=!begun||!!player.car||!transport;$('transportBtn').textContent='TRAVEL (J)';
 const activity=nearbyActivity(),vehicleBtn=$('vehicleBtn'),activityBtn=$('activityBtn');vehicleBtn.hidden=!begun||!!activeInterior||!!boatTrip;const nearbyVehicle=nearest();vehicleBtn.textContent=player.car?'EXIT (F)':nearbyVehicle?'ENTER '+nearbyVehicle.kind.toUpperCase()+' (F)':'VEHICLE (F)';activityBtn.hidden=!begun||!!activeInterior;activityBtn.textContent=boatTrip?'DOCK (X)':autoOffer?'AUTO (X)':activity?'ACTIVITY (X)':'NEARBY (X)';
 const t=target(),nav=navTarget(),v=nearest(),d=t?dist(t.x,t.z):0,nd=nav?dist(nav.x,nav.z):0;
 $('distance').textContent=t?meters(d):'FREE ROAM';$('speed').textContent=Math.round(Math.abs(player.speed)*3.6);$('speedBar').style.width=clamp(Math.abs(player.speed)*3.6/128*100,0,100)+'%';$('drivingLabel').textContent=player.car?(player.car.kind.toUpperCase()+(hiredRide?' · HIRED':player.car.condition!==undefined?' · '+Math.round(player.car.condition)+'%':'')):boatTrip?'PADDLE BOAT':'ON FOOT';$('touchF').textContent=player.car?'EXIT':'GET IN';
 let prompt='';const vendor=nearbyVendor(player.car?7:5.1);if(meetingTarget()&&dist(meetingTarget().x,meetingTarget().z)<13)prompt='<b>E</b> Meet friend';else if(streetJob&&dist(places[streetJob.to].x,places[streetJob.to].z)<13)prompt='<b>E</b> Complete local delivery';else if(waypoint&&nd<11)prompt='<b>E</b> Waypoint reached';else if(t&&d<11)prompt='<b>E</b> '+t.action;else if(vendor&&(!player.car||Street.catalog[vendor.type].kind==='repair'))prompt=vendorOpen(vendor)?'<b>V / E</b> '+Street.catalog[vendor.type].name:'Vendor closed';else if(player.car)prompt=hiredRide?'Hired ride · <b>F</b> Stop':'Driving · <b>F</b> Exit vehicle';else if(activity)prompt='<b>X</b> '+(activityOpen(activity)?'Local activity':'Activity closed');else if(nearbyShop())prompt=shopHours()?'<b>E</b> Visit neighbourhood shop':'Shop closed · 08:00–22:00';else if([...liveAnimals.values()].some(a=>dist(a.x,a.z)<2.8))prompt='<b>V / E</b> Observe animal';else if(v)prompt='<b>F</b> Enter '+v.kind;else if(localResident())prompt='<b>E</b> Talk to local resident';
 $('interaction').innerHTML=prompt;$('interaction').classList.toggle('visible',!!prompt);
 const p=nearestPlace(player.x,player.z);let area=p.name.toUpperCase();$('district').textContent=area;
 if(begun&&p.id!==lastRegion){lastRegion=p.id;if(dist(p.x,p.z)<75&&!visited.has(p.id)){visited.add(p.id);save();toast('Discovered • '+p.name)}}
 const hours=Math.floor(gameTime/60),mins=Math.floor(gameTime%60);$('clock').textContent=(hours%12||12)+':'+String(mins).padStart(2,'0')+' '+(hours>=12?'PM':'AM');
 $('markerName').textContent=nav?(nav.label||nav.name.toUpperCase()):'';const b=$('bearing');if(nav){const path=routeTo(nav);const next=path.find(p=>dist(p.x,p.z)>4)||nav;let delta=Math.atan2(next.x-player.x,next.z-player.z)-player.yaw;delta=Math.atan2(Math.sin(delta),Math.cos(delta));b.textContent=(nd>11&&path.length===0?'No mapped route':nd<11?'At destination':Math.abs(delta)>2.5?'↶ Turn around':delta>.38?'← Head left':delta<-.38?'Head right →':'↑ Ahead')+' · '+(waypoint?'GPS':'Mission')+' '+meters(path.length>1?path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-path[i].x,p.z-path[i].z),0):nd);b.style.display='block';}else b.style.display='none';
 drawMap($('miniMap'),false)
}
// CPU fallback: renders the same world, gameplay and camera when WebGL is disabled.
let soft={ground:[],faces:[]};
let cpuCacheHits=0,cpuCacheMisses=0;const cpuFaceCache=new WeakMap();
function softwareBegin(e,t,fog,day,w,h){
 const mat=look(e,t); soft={ambient:.46+.54*day,ground:[],faces:[],e,mat,fog,day,w,h,focal:h/(2*Math.tan(Math.PI/(begun?6:6.4)))};
 soft.cacheKey=[w,h,...e.map(v=>Math.round(v*50)),...t.map(v=>Math.round(v*50)),Math.round(day*20),...fog.map(v=>Math.round(v*20))].join(':');
 const grad=ctx3.createLinearGradient(0,0,0,h);const sky=(a,b)=>'rgb('+a.map((v,i)=>Math.round(mix(v,b[i],day))).join(',')+')';
 grad.addColorStop(0,sky([4,10,27],[131,174,189]));grad.addColorStop(.58,sky([52,58,78],[196,213,203]));grad.addColorStop(1,sky([26,37,51],[157,165,134]));ctx3.fillStyle=grad;ctx3.fillRect(0,0,w,h);
}
function viewPoint(p){const m=soft.mat;return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],-(m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])]}
function channel(n){return n<=0?0:n>=1?255:(n*255+.5)|0}
function tint(rgb,light,fog){
 const k=light*(1-fog),sky=soft.fog;
 return 'rgb('+channel(rgb[0]*k+sky[0]*fog)+','+channel(rgb[1]*k+sky[1]*fog)+','+channel(rgb[2]*k+sky[2]*fog)+')'
}
// Fast path for convex faces. Only allocate the clipped ring across the near plane.
function softFace(pts,n,col,ground,level){
 const e=soft.e,p=pts[0],nx=n[0],ny=n[1],nz=n[2];
 if(!ground&&nx*(e[0]-p[0])+ny*(e[1]-p[1])+nz*(e[2]-p[2])<-.05)return;
 let ring=[],mask=15,sum=0,inside=0;
 const w=soft.w,h=soft.h,near=.25;
 for(let i=0;i<pts.length;i++){
  const v=viewPoint(pts[i]);ring.push(v);
  if(v[2]>=near)inside++
 }
 if(!inside)return;
 if(inside<ring.length){
  const clip=[];
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length];
   if(a[2]>=near)clip.push(a);
   if((a[2]>=near)!==(b[2]>=near)){
    const t=(near-a[2])/(b[2]-a[2]);clip.push([mix(a[0],b[0],t),mix(a[1],b[1],t),near])
   }
  }
  ring=clip
 }
 for(let i=0;i<ring.length;i++){
  const v=ring[i],s=soft.focal/v[2],x=w*.5+v[0]*s,y=h*.5-v[1]*s;
  sum+=v[2];v[0]=x;v[1]=y;
  mask&=(x<0?1:x>w?2:0)|(y<0?4:y>h?8:0)
 }
 if(mask||ring.length<3)return;
 const z=sum/ring.length,l=nx*nx+ny*ny+nz*nz,d=-.51*nx+.77*ny-.39*nz;
 const light=.65+(d>0?.43*d/(l===1?1:Math.sqrt(l)):0);
 const fill=tint(c(col),light*soft.ambient*(1+Math.min(2,soft.glow||0)),z<110?0:Math.min(.74,(z-110)/300));
 (ground?soft.ground:soft.faces).push({scr:ring,depth:z,level,fill})
}
function softwareDraw(m,x,y,z,yaw,sx,sy,sz){
 const key=soft.cacheKey;
 if(!m.staticWorld&&!m.fixedInterior&&!m.stationary&& !activeInterior&&(x||z)){
  const a=soft.mat,dx=x-soft.e[0],dz=z-soft.e[2],dy=y-soft.e[1];
  const depth=-(a[2]*dx+a[6]*dy+a[10]*dz);
  if(depth<-9||Math.abs(a[0]*dx+a[8]*dz)>depth*soft.w/(2*soft.focal)+12)return
 }
 // Cache the static projected polygons while the camera is nearly stationary.
 // Animated people/vehicles and moving camera are never served stale geometry.
 if(!m.stationary&&((!m.staticWorld&&!m.fixedInterior)||x||y||z||yaw||sx!==1||sy!==1||sz!==1)){softwareDrawUncached(m,x,y,z,yaw,sx,sy,sz);return}
 const cached=cpuFaceCache.get(m);
 if(cached?.key===key&&cached.x===x&&cached.y===y&&cached.z===z&&cached.yaw===yaw&&cached.glow===soft.glow){cpuCacheHits++;for(const f of cached.ground)soft.ground.push(f);for(const f of cached.faces)soft.faces.push(f);return}
 const a=soft.ground.length,b=soft.faces.length;softwareDrawUncached(m,x,y,z,yaw,sx,sy,sz);
 cpuCacheMisses++;cpuFaceCache.set(m,{key,x,y,z,yaw,glow:soft.glow,ground:soft.ground.slice(a),faces:soft.faces.slice(b)});
}
// Project rounded meshes into one depth-sorted silhouette in the CPU fallback.
function silhouette(o,xf,scale){
 const oval=o.kind==='oval',a=viewPoint(xf(oval?[o.x,o.y,o.z]:o.p)),b=oval?a:viewPoint(xf(o.q));
 if(a[2]<.16||b[2]<.16)return;
 const depth=(a[2]+b[2])*.5,k=soft.focal*scale/depth;
 const x=soft.w/2+a[0]*soft.focal/a[2],y=soft.h/2-a[1]*soft.focal/a[2];
 const rx=(oval?Math.max(o.rx,o.rz):o.r0)*k,ry=(oval?o.ry:o.r1)*k;
 if(Math.max(rx,ry)<.47||depth>240)return;
 const f=clamp((depth-70)/250,0,.78);
 const fill=tint(c(o.col),.91*soft.ambient,f);
 if(oval){
  if(x+rx<0||x-rx>soft.w||y+ry<0||y-ry>soft.h)return;
  soft.faces.push({oval:true,x,y,rx,ry,fill,depth});return
 }
 const u=soft.w/2+b[0]*soft.focal/b[2],v=soft.h/2-b[1]*soft.focal/b[2],dx=u-x,dy=v-y;
 const length=Math.max(.001,Math.hypot(dx,dy)),nx=-dy/length,ny=dx/length;
 soft.faces.push({depth,fill,scr:[[x+nx*rx,y+ny*rx],[u+nx*ry,v+ny*ry],[u-nx*ry,v-ny*ry],[x-nx*rx,y-ny*rx]]})
}
// A concave lot can have many walls. Reject back-facing walls before projecting trim.
function softWall(o,xf,distance){
 const n=o.n;
 if(n[0]*(soft.e[0]-o.x)+n[2]*(soft.e[2]-o.z)<=0)return;
 const p=(u,y)=>xf([o.x0+u*o.dx,y,o.z0+u*o.dz]);
 const panel=(l,r,b,t,color)=>softFace([p(l,b),p(r,b),p(r,t),p(l,t)],n,color,false,t);
 const bays=distance<68&&o.w>1.45?clamp(Math.round(o.w/2.85),1,12):1;
 const width=o.w/bays;
 for(let i=0;i<bays;i++){
  const l=i*width,r=l+width,before=soft.faces.length;
  panel(l,r,.2,.2+o.h,o.col);
  if(before===soft.faces.length||distance>68||width<1.3)continue;
  // Give every inset the parent bay depth to avoid painter-order flicker.
  const depth=soft.faces[before].depth;
  for(let floor=0;floor<Math.min(7,o.floors);floor++){
   const y=.2+floor*o.storey,door=o.front&&!floor&&i===Math.floor(bays/2);
   const inset=door?(width-1.03)/2:o.shop&&!floor?.12:width*.24;
   const b=y+(door?.02:o.shop&&!floor?.14:.82),t=y+Math.min(2.14,o.storey-.17);
   if(t<=b)continue;
   panel(l+inset,r-inset,b,t,door?'#563f31':soft.day<.4&&(i+floor+Math.floor(o.variant*21))%3===1?'#ffe4a5':'#3b5662');
   if(distance>38)continue;
   panel(l+inset-.07,r-inset+.07,t,t+.11,'#e6dcc4');
   if(!door){
    panel((l+r)/2-.035,(l+r)/2+.035,b,t,'#98a8a4');
    panel(l+inset-.08,r-inset+.08,b-.09,b,'#ada087')
   }
   if(o.front)panel(l,r,y+o.storey-.13,y+o.storey,o.shop&&!floor?'#ad4d32':'#eee5cf')
  }
  for(let j=before+1;j<soft.faces.length;j++)soft.faces[j].depth=depth
 }
}
// Index static primitives once by local cell, including their true bounding radius.
// Dynamic models keep their own transforms and never enter this cache.
function visibleCells(m){
 if(!m.cells){
  const cells=new Map();
  for(const o of m.shapes){
   const tri=o.kind==='tri',x=tri?o.p[0][0]:o.x,z=tri?o.p[0][2]:o.z;
   const i=Math.floor(x/28),j=Math.floor(z/28),id=i+':'+j;
   let c=cells.get(id);
   if(!c){c={x:i*28+14,z:j*28+14,r:20,items:[]};cells.set(id,c)}
   const span=tri?Math.max(...o.p.map(p=>Math.hypot(p[0]-x,p[2]-z))):Math.max(o.w||0,o.d||0,o.r||0,o.r2||0);
   c.r=Math.max(c.r,20+span);c.items.push(o)
  }
  m.cells=[...cells.values()]
 }
 const out=[],mat=soft.mat,dx=mat[0],dz=mat[8],fov=soft.w/(2*soft.focal);
 for(const c of m.cells){
  const x=c.x-soft.e[0],z=c.z-soft.e[2],d=Math.hypot(x,z);
  if(d>320+c.r||Math.abs(dx*x+dz*z)>d*fov+c.r+1)continue;
  out.push(c.items)
 }
 return out
}
function softwareDrawUncached(m,x,y,z,yaw,sx,sy,sz){
 const cos=Math.cos(yaw),sin=Math.sin(yaw),xf=(p)=>[p[0]*sx*cos+p[2]*sz*sin+x,p[1]*sy+y+(m.staticWorld&&!activeInterior?terrainHeight(p[0],p[2]):0),-p[0]*sx*sin+p[2]*sz*cos+z],nf=(p)=>[p[0]*cos+p[2]*sin,p[1],-p[0]*sin+p[2]*cos];const isWorld=m===worldMesh||m.staticWorld;
 for(const group of isWorld&&!activeInterior?visibleCells(m):[m.shapes])for(const o of group){
 if(o.kind==='oval'||o.kind==='limb'){silhouette(o,xf,sx);continue}
 if(o.kind==='tri'){const ground=isWorld&&o.p.every(p=>p[1]<.55);if(isWorld){const a=o.p[0],b=o.p[1],c=o.p[2],cx=(a[0]+b[0]+c[0])/3,cz=(a[2]+b[2]+c[2])/3,dx=cx-soft.e[0],dz=cz-soft.e[2],d2=dx*dx+dz*dz,extent=o.extent??=(Math.max(Math.hypot(a[0]-b[0],a[2]-b[2]),Math.hypot(a[0]-c[0],a[2]-c[2]),Math.abs(a[1]-b[1]),Math.abs(a[1]-c[1])));if(d2>(220+extent)**2||!ground&&extent<1.2&&d2>784||!ground&&extent<2.4&&d2>5625)continue}softFace(o.p.map(xf),nf(o.n),o.col,ground,o.p[0][1]+y);continue}
 const center=xf([o.x,o.y+o.h/2,o.z]),distance=Math.hypot(center[0]-soft.e[0],center[2]-soft.e[2]),size=Math.max(o.w*sx,o.d*sz,o.h*sy),ground=isWorld&&o.y+o.h<.55&&o.w>.8&&o.d>.05;
 if(distance-size/2>320||(!ground&&size<2.4&&distance>65)||(!ground&&size<4.0&&distance>150))continue;
 const v=viewPoint(center);if(!ground&&(v[2]<-size||Math.abs(v[0])>Math.max(0,v[2])*soft.w/soft.h+size*2||Math.abs(v[1])>Math.max(0,v[2])*.8+size*2))continue;
 if(o.kind==='wall'){softWall(o,xf,distance);continue}
 const add=(pts,n)=>{
  const normal=nf(n);
  if(!ground&&normal[0]*(soft.e[0]-center[0])+normal[1]*(soft.e[1]-center[1])+normal[2]*(soft.e[2]-center[2])<0)return;
  softFace(pts.map(xf),normal,o.col,ground,o.y+o.h)
 };
 if(o.kind==='box'){
 const l=o.x-o.w/2,r=o.x+o.w/2,b=o.y,t=o.y+o.h,f=o.z+o.d/2,k=o.z-o.d/2;
 add([[l,t,f],[r,t,f],[r,t,k],[l,t,k]],[0,1,0]);
 if(!ground){add([[l,b,f],[r,b,f],[r,t,f],[l,t,f]],[0,0,1]);add([[r,b,k],[l,b,k],[l,t,k],[r,t,k]],[0,0,-1]);add([[l,b,k],[l,b,f],[l,t,f],[l,t,k]],[-1,0,0]);add([[r,b,f],[r,b,k],[r,t,k],[r,t,f]],[1,0,0]);}
 }else if(o.kind==='cyl'){
 const num=6;let top=[];for(let i=0;i<num;i++){const a=i*TAU/num,b=(i+1)*TAU/num,p=[o.x+Math.cos(a)*o.r,o.y,o.z+Math.sin(a)*o.r],q=[o.x+Math.cos(b)*o.r,o.y,o.z+Math.sin(b)*o.r],r=[o.x+Math.cos(b)*o.r2,o.y+o.h,o.z+Math.sin(b)*o.r2],t=[o.x+Math.cos(a)*o.r2,o.y+o.h,o.z+Math.sin(a)*o.r2];add([p,q,r,t],[Math.cos((a+b)/2),.12,Math.sin((a+b)/2)]);top.push(t)}add(top,[0,1,0]);
 }else if(o.kind==='roof'){
 const l=o.x-o.w/2,r=o.x+o.w/2,f=o.z+o.d/2,b=o.z-o.d/2,yy=o.y,h=o.h;add([[l,yy,f],[r,yy,f],[r,yy+h,o.z],[l,yy+h,o.z]],[0,.8,.6]);add([[r,yy,b],[l,yy,b],[l,yy+h,o.z],[r,yy+h,o.z]],[0,.8,-.6]);add([[l,yy,b],[l,yy,f],[l,yy+h,o.z]],[-1,0,0]);add([[r,yy,f],[r,yy,b],[r,yy+h,o.z]],[1,0,0]);
 }
 }
}
let groundRaster=null,groundRasterKey='';
function paintPolygons(ctx,faces){for(const f of faces){if(f.label){ctx.fillStyle='#233c46';ctx.fillRect(f.x-3.8*f.size,f.y-f.size,7.6*f.size,2*f.size);ctx.font='bold '+f.size+'px sans-serif';ctx.fillStyle='#fff1ae';ctx.textAlign='center';ctx.fillText(f.label,f.x,f.y+.35*f.size);continue}const p=f.scr;ctx.fillStyle=f.fill;ctx.beginPath();if(f.oval){ctx.ellipse(f.x,f.y,f.rx,f.ry,0,0,TAU);ctx.fill();continue}ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath();ctx.fill()}}
function softwareEnd(){const key=soft.cacheKey+'|'+chunkBuilds+'|'+soft.ground.length+'|'+(activeInterior?.type||(activeInterior?'shop':'outside'));if(!groundRaster){groundRaster=document.createElement('canvas');groundRasterKey=''}if(key!==groundRasterKey){groundRaster.width=soft.w;groundRaster.height=soft.h;const ctx=groundRaster.getContext('2d');if(ctx){soft.ground.sort((a,b)=>a.level-b.level||b.depth-a.depth);paintPolygons(ctx,soft.ground);groundRasterKey=key}}if(groundRasterKey===key)ctx3.drawImage(groundRaster,0,0);else{soft.ground.sort((a,b)=>a.level-b.level||b.depth-a.depth);paintPolygons(ctx3,soft.ground)}soft.faces.sort((a,b)=>b.depth-a.depth);paintPolygons(ctx3,soft.faces)}


const armVelocity=[0,0,0];let last=performance.now(),cameraPos=null,frame=0,adaptiveScale=1,frameAverage=1/45,qualityLast='',physicsAccum=0,frameSamples=[];function render(now){const realDt=Math.max(0,(now-last)/1000),dt=Math.min(.14,realDt);last=now;if(begun&&!paused&&!document.hidden&&!window.GKPhone?.isOpen()&&!window.GKPSettings.isOpen()&&realDt>0){frameSamples.push(realDt*1000);if(frameSamples.length>300)frameSamples.shift()}if(frame%20===0||paused||window.GKPhone?.isOpen())syncCityAudio();if(begun&&(paused||window.GKPhone?.isOpen()||window.GKPSettings.isOpen()||document.hidden)){physicsAccum=0;requestAnimationFrame(render);return}const cfg=window.GKPSettings.get(),quality=effectiveQuality();if(cfg.quality!==qualityLast){qualityLast=cfg.quality;adaptiveScale=1;frameAverage=1/45}frameAverage=frameAverage*.94+Math.max(.001,Math.min(1,realDt))*.06;if(cfg.adaptive&&frame%75===0&&begun){if(frameAverage>1/28)adaptiveScale=Math.max(.58,adaptiveScale-.08);else if(frameAverage<1/48)adaptiveScale=Math.min(1,adaptiveScale+.035)}if(!cfg.adaptive)adaptiveScale=1;if(begun&&!window.GKPSettings.isOpen()){gameTime=jeeva.tick(Math.min(realDt,5),cityWeather(),false);if(elapsed-lastAutosave>30){lastAutosave=elapsed;save()}physicsAccum=Math.min(.15,physicsAccum+dt);if(!activeInterior){while(physicsAccum>=1/30){update(1/30);physicsAccum-=1/30}}else physicsAccum=0}else physicsAccum=0;const ratio=software?Math.min(quality.scale*(cfg.adaptive?adaptiveScale:1),1000/Math.max(canvas.clientWidth,canvas.clientHeight)):Math.min((devicePixelRatio||1)*quality.scale*adaptiveScale,1.5),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;if(gl)gl.viewport(0,0,w,h)}
if(activeInterior){interiorFrame(now,dt,w,h,quality);return}
let aim,pos;
if(!begun){const a=now*.000045;pos=[-90+Math.sin(a)*16,44,-82+Math.cos(a)*12];aim=[0,4,0]}
else{const vehicle=!!player.car,mode=camMode,yaw=vehicle?player.yaw+orbitOffset:(cameraYaw??player.yaw),height=vehicle?1.55:key('control')?1.38:1.65;if(vehicle&&mode===4){const [x,z]=socket(player.car,.33,-.67),[tx,tz]=socket(player.car,-.35,.56);pos=[x,1.59,z];aim=[tx,1.24,tz]}else if(mode===3){const nose=vehicle?vehicleSpecs[player.car.model].len*.53:0;pos=[player.x+Math.sin(yaw)*nose,height,player.z+Math.cos(yaw)*nose];aim=[pos[0]+Math.sin(yaw)*10,height+(cameraPitch-.4)*10,pos[2]+Math.cos(yaw)*10]}else{const d=mode===2?25:mode===1?15:cameraZoom*(vehicle?1.35:1),pitch=mode===2?1.05:cameraPitch,back=d*Math.cos(pitch),high=height+d*Math.sin(pitch);pos=[player.x-Math.sin(yaw)*back,high,player.z-Math.cos(yaw)*back];aim=[player.x,height,player.z]}}
if(seatMotion){
 const m=seatProgress(seatMotion),k=m.k,v=seatMotion.v;
 const dx=mix(m.x,v.x,k)-player.x,dz=mix(m.z,v.z,k)-player.z;
 aim[0]+=dx;aim[2]+=dz;pos[0]+=dx;pos[2]+=dz
}
const floor=terrainHeight(aim[0],aim[2])+(begun?playerLevel:0);
pos[1]+=floor;aim[1]+=floor;
if(!cameraPos||!begun||camMode===3||camMode===4||Math.hypot(cameraPos[0]-pos[0],cameraPos[2]-pos[2])>45){
 cameraPos=pos;armVelocity.fill(0)
}else cameraPos=Scale.spring(cameraPos,armVelocity,pos,dt);
if(begun&&habitat&&camMode<2){
 const safe=Scale.clearArm(aim,cameraPos,(x,z,r)=>habitat.structureBlocked(x,z,r));
 if(safe!==cameraPos){cameraPos=safe;armVelocity.fill(0)}
}
eye=cameraPos;vp=multiply(perspective(Math.PI/(begun?3:3.2),w/h,.18,780),look(eye,aim));
const lightingTime=cfg.clock==='day'?13*60:cfg.clock==='night'?22*60:gameTime;const angle=(lightingTime/1440)*TAU-Math.PI/2,day=clamp((Math.sin(angle)+.16)*1.13,.10,1),weather=cityWeather(),rain=mix(currentRain,weather==='rain'?1:weather==='cloudy'?.25:0,1-Math.exp(-dt*.7)),fog=[mix(.075,.68,day)*(1-rain*.18),mix(.105,.78,day)*(1-rain*.15),mix(.17,.85,day)*(1-rain*.12)];
currentRain=rain;$('rainOverlay').classList.toggle('raining',weather==='rain'&&quality.effects);
libraryVisible=0;const sun=norm([Math.cos(angle),Math.max(.045,Math.sin(angle)),.45]);if(software)softwareBegin(eye,aim,fog,day,w,h);draw(worldMesh);for(const m of ensureChunks(eye[0],eye[2],software?Math.min(190,quality.view):quality.view,quality.detail)){draw(m);if(m.urban)draw(m.urban);if(gl){for(const o of m.props||[]){if(o.kind==='libraryBuilding'||o.kind==='libraryTree'){const d=Math.hypot(o.x-eye[0],o.z-eye[2]);if(!visibleSphere(o.x,o.h/2,o.z,Math.max(o.w,o.h,o.d)))continue;const loaded=d<Math.min(quality.view*.68,130)&&drawLibrary(o.id,o.x,o.y,o.z,o.yaw,o.w,o.h,o.d,d,quality.detail);if(!loaded){if(o.kind==='libraryBuilding')draw(o.fallback);else draw(o.fallback,o.x,o.y,o.z,o.yaw,o.scale)}continue}if(Math.hypot(o.x-eye[0],o.z-eye[2])<quality.view*.68&&visibleSphere(o.x,o.y+3,o.z,9)){if(o.mesh)draw(o.mesh,o.x,o.y,o.z,o.yaw,o.sx,o.sy,o.sz);else drawAsset(o.name,o.x,o.y,o.z,o.yaw,o.sx,o.sy,o.sz)}}if(day<.55)for(const l of m.lights||[]){if(Math.hypot(l.x-eye[0],l.z-eye[2])<120)draw(frontLight,l.x,6.17,l.z+.65,0,1.5,.7,1.4,0,4)}}}
const fpsEl=$('fpsHud');fpsEl.hidden=!cfg.fps;if(frame%20===0){fpsEl.textContent=Math.round(1/Math.max(.001,frameAverage))+' FPS · '+quality.label+(software?' · CPU':' · WebGL PBR');}

patrolDraw(quality,day,dt);renderStreet(quality,day,dt);renderActivities(quality,day);if(boatTrip)draw(boatModel(),player.x,.17,player.z,player.yaw);const crowdFactor=Street.crowd(gameTime,currentRain);let drawnTraffic=0;for(const v of [...vehicles,...traffic.slice(0,Math.ceil((quality.cars||0)*(.65+.35*crowdFactor)))]){if(v.suppressed||v!==player.car&&v!==seatMotion?.v&&!visibleSphere(v.rx??v.x,terrainHeight(v.x,v.z)+1+(v.deck??0),v.rz??v.z,vehicleSpecs[v.model].len+2)||Math.hypot(v.x-eye[0],v.z-eye[2])>quality.view*.82||(!vehicles.includes(v)&&drawnTraffic++>=quality.cars))continue;if(quality.detail===0)draw(shadow,v.x,.205+(v===player.car?playerLevel:v.r?roadLevel(v.r,v.x,v.z):0),v.z,v.yaw,vehicleSpecs[v.model].width*.58,1,vehicleSpecs[v.model].len*.53);if(v.rx!==undefined&&v!==player.car){const pose={...v,x:v.rx,z:v.rz,yaw:v.ryaw};renderVehicle(pose,quality,day,dt);v.spin=pose.spin}else renderVehicle(v,quality,day,dt)}
let drawnPeople=0;for(const a of walkers.slice(0,Math.ceil((quality.people||0)*crowdFactor))){if(Math.hypot(a.x-eye[0],a.z-eye[2])>Math.min(160,quality.view*.48)||drawnPeople++>=quality.people)continue;if(!a.obstructed&&visibleSphere(a.rx??a.x,terrainHeight(a.x,a.z)+1+(a.deck??0),a.rz??a.z,2))draw(a.speed>.1?walkModel(a.model,Math.floor((elapsed*8+a.p*2)%8),quality.detail):peopleModels[a.model],a.rx??a.x,.22+roadLevel(a.r,a.x,a.z),a.rz??a.z,a.ryaw??a.yaw,.93)}
drawWildlife(quality,dt);
// Animated train follows the connected mapped rail corridor (or stylized fallback).
for(const pos of trainPositions()){if(Math.hypot(pos.x-eye[0],pos.z-eye[2])<quality.view)draw(trainCoach,pos.x,.19,pos.z,pos.yaw)}
for(const c of crossings){if(Math.hypot(c.x-eye[0],c.z-eye[2])>quality.view*.7)continue;if(activeTrain&&trainBlocks(c))draw(crossingBarrier,c.x,.25,c.z,0)}

if(!player.car&&camMode!==3&&!seatMotion){draw(shadow,player.x,.21+playerLevel,player.z,player.yaw,.5,1,.38);let jump=elapsed-jumpAt;const speed=Math.abs(player.speed);const i=jump<1.15?24+Math.min(7,Math.floor(jump/1.15*8)):speed>4.5?16+Math.floor(elapsed*12)%8:speed>.15?6+Math.floor(elapsed*10)%10:Math.floor(elapsed*3)%6;const pose=boatTrip?'sit':currentPose()||(key('control')?(speed>.15?'sneak':'crouch'):null);
 const avatar=!pose&&!fitIndex()&&avatarMesh(i);
 const model=poseMesh(pose)||avatar||dressed(speed>.15,Math.floor(elapsed*(speed>4.5?13:8))%8,quality.detail);
 draw(model,player.x,.22+playerLevel+(jump<.78&&!avatar&&!boatTrip?4.9*jump*(.78-jump):0),player.z,player.yaw)
}
const t=navTarget();if(t){draw(markerMesh,t.x,.23,t.z,0,1+Math.sin(now*.003)*.07);const p=project(t.x,3.3,t.z);const mk=$('worldMarker');mk.style.display=begun&&p?.visible?'block':'none';if(p){mk.style.left=p.x+'px';mk.style.top=p.y+'px'}}else $('worldMarker').style.display='none';
for(let i=0;i<landmarks.length;i++){const l=landmarks[i],el=lmDivs[i];
 if(!begun||Math.abs(l.x-player.x)>125||Math.abs(l.z-player.z)>125||dist(l.x,l.z)>125){if(el.style.display!=='none')el.style.display='none';continue}
 const p=project(l.x,l.y,l.z);el.style.display=p?.visible?'block':'none';if(p?.visible){el.style.left=p.x+'px';el.style.top=p.y+'px'}}
if(software)softwareEnd();else flush(w,h,aim,fog,day*(1-rain*.23),rain,sun,quality,now);completeCapture();if(frame++%(GEO?6:3)===0)hud();requestAnimationFrame(render)}
$('vehicleBtn').onclick=toggleVehicle;$('activityBtn').onclick=()=>{if(!tryActivity())showNearbyActivities()};jeeva.subscribe('civic.update',e=>{toast(e.label+(e.status==='attending'?' · नमस्ते, सब ठीक है?':''));save()});jeeva.subscribe('phone.call',e=>toast(e.label+' • Open phone'));
window.GKPJeevaGame={incident:jeeva.incident,callPatrol:kind=>callPatrol(kind),recall:jeeva.recall,location:()=>nearestPlace(player.x,player.z).name,pass:()=>activeInterior?.type==='passenger'?servicePrompt(activeInterior):null,wallet:jeeva.wallet,nextId:jeeva.nextId,bank:(action,n,pin,old,id)=>{const result=jeeva.bank(action,n,pin,old,id);cash=jeeva.balance();save();updateMission();return result},callAction:(id,a)=>{const ok=jeeva.callAction(id,a);save();return ok},report:(k,n)=>{const ok=jeeva.report(k,n);save();return ok},dashboard:jeeva.dashboard,profile:f=>{const ok=jeeva.profile(f);if(ok)save();return ok},message:(id,text)=>{const r=jeeva.talk(id,text,true);save();return r},invitation:action=>{const ok=jeeva.inviteAction(action);if(ok){save();updateMission()}return ok},citizen:jeeva.citizen};
window.GKGame={graphicsStats:()=>({zone:Scale.zone(player.x,player.z),renderer:software?'CPU':'WebGL PBR',library:{rendered:libraryVisible,placements:[...chunks.values()].reduce((n,m)=>n+(m.props||[]).filter(o=>o.kind==='libraryBuilding'||o.kind==='libraryTree').length,0)},compatibility:software&&window.GKPSettings.get().adaptive,cpuCache:{hits:cpuCacheHits,misses:cpuCacheMisses},instancing:!!instanceExt,models:assetManager?.stats(),chunks:chunks.size,streaming:{pending:chunkTask?.k||null,builds:chunkBuilds,steps:chunkSteps,worstStepMs:Math.round(chunkWorstStep),frameP95Ms:frameSamples.length?[...frameSamples].sort((a,b)=>a-b)[Math.floor((frameSamples.length-1)*.95)]:0},roads:roads.length,registeredBuildings,namedBuildings,ecosystem:habitat?{mappedFootprints:habitat.buildingCount,utilitySpans:habitat.spanCount,scenery:[...chunks.values()].reduce((n,m)=>n+(m.ecosystem?.props.length||0),0),animalAnchors:[...chunks.values()].reduce((n,m)=>n+(m.ecosystem?.animals.length||0),0),animalsActive:liveAnimals.size,animalsVisible}:null,activities:{loaded:[...activityCache.values()].flat().length,nearby:sitesNear(player.x,player.z,100).length,completed:jeeva.lifeDashboard().count,boating:!!boatTrip},street:{vendors:[...chunks.values()].reduce((n,m)=>n+(m.street?.vendors.length||0),0),props:[...chunks.values()].reduce((n,m)=>n+(m.street?.props.length||0),0),visibleVendors:streetVisible,customers:streetCustomers,purchases:streetPurchaseCount,job:streetJob?.destination||null,hiredRide:!!hiredRide},urbanChunks:[...chunks.values()].filter(m=>m.urban).length,urbanVertices:[...chunks.values()].reduce((n,m)=>n+(m.urban?.n||0),0)}),position:()=>({x:player.x,z:player.z,place:nearestPlace(player.x,player.z).id}),places:landmarks.map(({id,name,x,z})=>({id,name,x,z})),balance:()=>cash,addLocalCash:(amount)=>{if(Number.isFinite(amount)&&amount>=0&&amount<=1000){if(storyChange(Math.floor(amount),'Offline rider earnings')){save();updateMission()}}},setWaypoint:(id)=>{const l=places[id];if(!l)return;waypoint={...l,label:l.name.toUpperCase()};gpsCache=null;updateMission();toast('GPS set • '+l.name)},capture:cb=>{if(typeof cb==='function'&&!pendingCapture){pendingCapture=cb;return true}return false},cheat:code=>{const q=String(code).trim().toUpperCase();if(['GKP DAY','GKP NIGHT','GKP RAIN','GKP CLEAR'].includes(q)){const v=q.split(' ')[1].toLowerCase();window.GKPSettings.change(['day','night'].includes(v)?'clock':'weather',v);return 'Cheat activated: '+v}if(window.GKPhone?.isOnline())return 'Story cheats are disabled while signed in.';if(q==='GKP500'){storyChange(500,'Story cheat');save();updateMission();return '₹500 story credits added.'}if(q==='GKPTURBO'){cheatTurbo=!cheatTurbo;return 'Turbo '+(cheatTurbo?'enabled':'disabled')}if(q==='GKPHOME'){if(activeInterior?.type==='passenger')return 'Complete or cancel the trip first.';activeInterior=null;player.car=null;player.x=0;player.z=0;player.speed=0;save();return 'Returned to Mohaddipur.'}return 'Unknown cheat code.'},clearKeys,started:()=>begun,saveState:()=>({stage,phase,streetJob,streetPurchaseCount,position:{x:player.x,z:player.z,yaw:player.yaw,height:playerLevel},visited:[...visited]})};
window.addEventListener('pagehide',()=>{if(begun)save()});requestAnimationFrame(render);
})();
