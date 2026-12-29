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
function draw(m,x=0,y=0,z=0,yaw=0,sx=1,sy=sx,sz=sx,spin=0,emissive=0){if(!m.staticWorld&&!activeInterior)y+=terrainHeight(x,z);if(software){softwareDraw(m,x,y,z,yaw,sx,sy,sz);return}drawQueue.push({m,x,y,z,yaw,sx,sy,sz,spin,emissive})}
function drawAsset(name,x,y,z,yaw,sx=1,sy=sx,sz=sx,spin=0){if(!assetManager)return false;const models=assetManager.get(name);if(!models)return false;for(const m of models)draw(m,x,y,z,yaw,sx,sy,sz,m.wheel?spin:0);return true}
function norm(a){const l=Math.hypot(...a)||1;return a.map(x=>x/l)}function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function look(eye,target){const z=norm(eye.map((v,i)=>v-target[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function perspective(fov,a,n,f){const k=1/Math.tan(fov/2);return new Float32Array([k/a,0,0,0,0,k,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
function multiply(a,b){const r=new Float32Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[col*4+row]+=a[k*4+row]*b[col*4+k];return r}
let vp,eye=[0,0,0];
const GEO=window.GU_GEO;if(GEO?.roads?.length){const credit=document.createElement('a');credit.href='assets/ATTRIBUTION.txt';credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent=GEO.meta?.google?'© OpenStreetMap · Google Open Buildings (2023)':'© OpenStreetMap contributors';credit.className='map-source-credit';document.body.append(credit)}
const CITY=window.GU_CITY, WORLD_SCALE=CITY.scale, bounds=CITY.radius/WORLD_SCALE, CHUNK=160;
function terrainHeight(x,z){const d=GEO?.dem;if(!d)return 0;const u=clamp((x-d.start)/d.step,0,d.size-1.001),v=clamp((z-d.start)/d.step,0,d.size-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*d.size+i;return mix(mix(d.values[k],d.values[k+1],a),mix(d.values[k+d.size],d.values[k+d.size+1],a),b)}
function geo(lat,lon){return {x:(lon-CITY.origin[1])*111320*Math.cos(CITY.origin[0]*Math.PI/180)/WORLD_SCALE,z:(CITY.origin[0]-lat)*111320/WORLD_SCALE}}
const landmarks=CITY.locations.map(([id,name,lat,lon,kind,accuracy])=>({...geo(lat,lon),id,name,kind,accuracy,y:kind==='station'||kind==='temple'?17:kind==='hospital'?14:7})).filter(l=>Math.hypot(l.x,l.z)<=bounds);
if(GEO?.pois){for(const [i,p] of GEO.pois.entries()){if(i>=180)break;const [name,loc,kind]=p;const safe=String(name).replace(/[<>&"']/g,' ').trim().slice(0,85);if(!safe||!Array.isArray(loc)||!loc.every(Number.isFinite)||Math.hypot(...loc)>bounds||landmarks.some(l=>l.name.toLowerCase()===safe.toLowerCase()||Math.hypot(l.x-loc[0],l.z-loc[1])<8&&l.kind===kind))continue;landmarks.push({id:'osm'+i,name:safe,x:loc[0],z:loc[1],kind,accuracy:'OSM',y:6})}}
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
 a=node(a);b=node(b);const r={a,b,len,width,name,major,oneway:info.oneway||0,bridge:!!info.bridge,tunnel:!!info.tunnel,highway:info.highway||'',dx:(b.x-a.x)/len,dz:(b.z-a.z)/len};
 roads.push(r);a.edges.push(r);b.edges.push(r);
 // Fine index prevents repeated scans of thousands of road segments around dense blocks.
 const steps2=Math.ceil(len/24);for(let i=0;i<steps2;i++){const x=mix(a.x,b.x,(i+.5)/steps2),z=mix(a.z,b.z,(i+.5)/steps2);for(let ix=Math.floor((x-20)/24);ix<=Math.floor((x+20)/24);ix++)for(let iz=Math.floor((z-20)/24);iz<=Math.floor((z+20)/24);iz++){const k=ix+','+iz;if(!roadSpatial.has(k))roadSpatial.set(k,new Set());roadSpatial.get(k).add(r)}}
 // Split long roads into spatial buckets for renderer and collision queries.
 const steps=Math.ceil(len/(CHUNK*.65));for(let i=0;i<steps;i++){const p={x:mix(a.x,b.x,(i+.5)/steps),z:mix(a.z,b.z,(i+.5)/steps)};for(const k of nearbyBuckets(p.x,p.z,CHUNK*.48)){if(!roadBuckets.has(k))roadBuckets.set(k,new Set());roadBuckets.get(k).add(r)}}
}
if(!GEO?.roads?.length){for(const [name,...ids] of CITY.roads){for(let i=1;i<ids.length;i++)addRoad(places[ids[i-1]],places[ids[i]],i===1?17:15,name,true)}
// Jittered local-street graph connects the areas between public geographic anchors.
const lattice=new Map();const grid=140;for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){const x=i*grid+Math.sin(i*7+j*2.7)*22,z=j*grid+Math.sin(j*8+i*3.1)*19;if(Math.hypot(x,z)<bounds-8&&!water(x,z)){const p=node({x,z,id:'grid:'+i+','+j});lattice.set(i+','+j,p)}}
for(const [k,a] of lattice){const [i,j]=k.split(',').map(Number);for(const b of [lattice.get((i+1)+','+j),lattice.get(i+','+(j+1))])if(b)addRoad(a,b,Math.hypot(a.x+200,a.z)<700?9.5:7.5,'Local street')}
for(const l of landmarks){let nearest=[...lattice.values()].sort((a,b)=>Math.hypot(a.x-l.x,a.z-l.z)-Math.hypot(b.x-l.x,b.z-l.z));for(const p of nearest.slice(0,3)){addRoad(l,p,10,'Neighborhood connector');if(node(l).edges.length>=4)break}}
}else{
for(const [name,width,major,poly,info] of GEO.roads)for(let i=1;i<poly.length;i++){const a={x:poly[i-1][0],z:poly[i-1][1]},b={x:poly[i][0],z:poly[i][1]};addRoad(a,b,width,name,major,info)}
// Destinations snap to mapped streets; no invented landmark road shortcuts.
}
function roadNear(x,z){let list=roadSpatial.get(Math.floor(x/24)+','+Math.floor(z/24))||roadBuckets.get(bucketAt(x,z));let best=null,d=Infinity;if(list)for(const r of list){const v=roadDistance(x,z,r)-r.width/2;if(v<d){d=v;best=r}}return {r:best,d}}
const districtColors={market:'#d8b995',district:'#c1b5a2',hospital:'#e2ddd0',campus:'#d5bd92',park:'#85a16b',forest:'#638656',zoo:'#83a365',terminal:'#b6bba9'};
function nearestPlace(x,z){let answer=landmarks[0],d=Infinity;for(const l of landmarks){const dd=(l.x-x)**2+(l.z-z)**2;if(dd<d){d=dd;answer=l}}return answer}
function strip(a,b,width,y,col){const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,px=-dz/len*width/2,pz=dx/len*width/2;quad(world,[a.x+px,y,a.z+pz],[b.x+px,y,b.z+pz],[b.x-px,y,b.z-pz],[a.x-px,y,a.z-pz],[0,1,0],col)}
function roadSection(r,from,to){const a={x:r.a.x+r.dx*from,z:r.a.z+r.dz*from},b={x:r.a.x+r.dx*to,z:r.a.z+r.dz*to};if(r.tunnel)return;strip(a,b,r.width+(GEO?.roads?.length?.65:2.8),.09,'#bab3a0');strip(a,b,r.width,.12,r.major?'#414747':'#545655');if(r.major){for(const side of [-1,1]){const edge=side*(r.width/2+.20);strip({x:a.x-r.dz*edge,z:a.z+r.dx*edge},{x:b.x-r.dz*edge,z:b.z+r.dx*edge},.08,.128,'#777a70');const off=side*(r.width/2-.28);strip({x:a.x-r.dz*off,z:a.z+r.dx*off},{x:b.x-r.dz*off,z:b.z+r.dx*off},.10,.145,'#c9c5b3');}for(let t=Math.ceil(from/12)*12;t+5<to;t+=12){strip({x:r.a.x+r.dx*t,z:r.a.z+r.dz*t},{x:r.a.x+r.dx*(t+5),z:r.a.z+r.dz*(t+5)},.18,.14,'#e9dbb6')}}}
function groundPolygon(poly,y,col){const mid=poly.reduce((a,p)=>({x:a.x+p.x/poly.length,z:a.z+p.z/poly.length}),{x:0,z:0});for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];tri(world,[mid.x,y,mid.z],[p.x,y,p.z],[q.x,y,q.z],[0,1,0],col)}}
// Entire circular region: green open land under an original, stylized lake and broad urban textures.
box(world,0,-.7,0,bounds*2+700,.7,bounds*2+700,'#97a479');
if(!mappedWater.length)groundPolygon(lake,.065,'#568d98');
for(let k=0;k<120;k++){const x=150+(rng()-.5)*450,z=285+(rng()-.5)*500;if(water(x,z))box(world,x,.07,z,4+rng()*9,.004,.15,'#8eb6b4')}
const worldMesh=mesh(world,true);worldMesh.staticWorld=true;world=[];
const railway=['domingarh','station','railcol','kauwa','bichhiya','cantt','nanda'].map(id=>places[id]).filter(Boolean);
function railSeg(a,b){const len=Math.hypot(a.x-b.x,a.z-b.z);return len>.1?{a,b,len,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len}:null}
const railSegments=[];if(GEO?.rails?.length){for(const line of GEO.rails)for(let j=1;j<line.length;j++){const a={x:line[j-1][0],z:line[j-1][1]},b={x:line[j][0],z:line[j][1]},r=railSeg(a,b);if(r&&Math.hypot(a.x,a.z)<bounds+50&&Math.hypot(b.x,b.z)<bounds+50)railSegments.push(r)}}else for(let i=1;i<railway.length;i++){const r=railSeg(railway[i-1],railway[i]);if(r)railSegments.push(r)}
function connectedRail(){if(!GEO?.rails?.length)return railSegments;const key=p=>Math.round(p.x*10)+','+Math.round(p.z*10),adj=new Map();for(const r of railSegments)for(const p of [r.a,r.b]){const k=key(p);if(!adj.has(k))adj.set(k,[]);adj.get(k).push(r)}if(!railSegments.length)return[];const station=places.station||places.moh,near=railSegments.reduce((a,b)=>Math.hypot(b.a.x-station.x,b.a.z-station.z)<Math.hypot(a.a.x-station.x,a.a.z-station.z)?b:a),used=new Set([near]);function walk(start,prev){let out=[],p=start,heading=prev;while(out.length<3500){const options=(adj.get(key(p))||[]).filter(r=>!used.has(r));if(!options.length)break;const opts=options.map(r=>({r,q:key(r.a)===key(p)?r.b:r.a}));opts.sort((a,b)=>{const ra=railSeg(p,a.q),rb=railSeg(p,b.q);return (rb?.dx||0)*heading[0]+(rb?.dz||0)*heading[1]-(ra?.dx||0)*heading[0]-(ra?.dz||0)*heading[1]});const {r,q}=opts[0],seg=railSeg(p,q);used.add(r);if(!seg)break;out.push(seg);heading=[seg.dx,seg.dz];p=q}return out}const before=walk(near.a,[-near.dx,-near.dz]).reverse().map(r=>railSeg(r.b,r.a)),after=walk(near.b,[near.dx,near.dz]);return[...before,near,...after]}
const trainRoute=connectedRail(),trainLength=trainRoute.reduce((n,r)=>n+r.len,0),crossings=(GEO?.crossings||[]).map(([x,z])=>({x,z}));function trainPosition(offset=0){if(trainLength<2)return null;const cycle=((elapsed*12+90+offset)%(trainLength*2)+trainLength*2)%(trainLength*2),reverse=cycle>trainLength;let d=reverse?trainLength*2-cycle:cycle;for(const r of trainRoute){if(d<=r.len)return{x:r.a.x+r.dx*d,z:r.a.z+r.dz*d,yaw:Math.atan2(r.dx,r.dz)+(reverse?Math.PI:0),reverse};d-=r.len}return null}
let activeTrain=null;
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
function ecologyScenery(plan,lod){
 const cols=['#678449','#8a9754','#5a7845','#9b9c5e','#607c45'];
 for(const o of plan.props){const {x,z,kind,variant:v}=o,col=cols[Math.floor(v*cols.length)],sz=.6+v*.5;
  if(kind==='tree'){if(lod===0){cylinder(world,x,.08,z,.15,3.1*sz,'#756348',6);ellipsoid(world,x,3.1*sz,z,1.55*sz,1.8*sz,1.5*sz,col,3,6)}else tree(x,z,sz)}
  else if(kind==='shrub'){ellipsoid(world,x,.34,z,.64*sz,.51*sz,.61*sz,col,3,7);if(lod>0)ellipsoid(world,x+.36,.22,z+.25,.38,.36,.36,'#718b43',3,6)}
  else if(kind==='grass'||kind==='reed'||kind==='crop'){const n=lod===0?3:kind==='crop'?8:6,high=kind==='reed'?.68:kind==='crop'?.46:.22;for(let j=0;j<n;j++){const a=o.yaw+j*2.399,xx=x+Math.cos(a)*.46,zz=z+Math.sin(a)*.46,hh=high*(.65+window.GKPEcosystem.hash(xx,zz,j)*.65),w=.045;tri(world,[xx-w,.07,zz],[xx+w,.07,zz],[xx+Math.cos(a)*.13,hh,zz+Math.sin(a)*.13],[Math.sin(a),.3,Math.cos(a)],col);if(lod>0)tri(world,[xx,.07,zz-w],[xx,.07,zz+w],[xx+Math.cos(a)*.13,hh,zz+Math.sin(a)*.13],[Math.cos(a),.3,Math.sin(a)],col)}}
  else if(kind==='bench'){bench(x,z)}
  else if(kind==='stall'){stall(x,z);obstacle(x,z,3.2,2)}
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
 // Keep mapped shape and source heights, with a vertical compression appropriate to the 1:5 street scale.
 const height=Math.max(1.45,b.h*.46),poly=b.poly;const approx=roadNear(b.cx,b.cz);
 const isCurated=A8.profiles.has(A8.key(poly));
 if(!isCurated&&approx.d<-.45&&poly.length<7&&poly.every(p=>Math.hypot(p.x-b.cx,p.z-b.cz)<2.7))return;
 const xs=poly.map(p=>p.x),zs=poly.map(p=>p.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 activeObstacles.push({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,poly});
 const core=Math.hypot(b.cx,b.cz)<400||Math.hypot(b.cx-places.kauwa.x,b.cz-places.kauwa.z)<200;
 const profile=A8.info(b,{major:approx.r?.major,distance:approx.d},core);profile.road=approx.r;
 const triangles=polygonTriangles(poly);
 if(software){const col=profile.style==='mall'?'#b8c3c3':profile.style==='railway'?'#bba285':'#c7b7a0';for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],d=Math.hypot(q.x-p.x,q.z-p.z)||1;quad(world,[p.x,.2,p.z],[q.x,.2,q.z],[q.x,height,q.z],[p.x,height,p.z],[(q.z-p.z)/d,0,(p.x-q.x)/d],col)}for(const [p,q,r] of triangles)tri(world,[p.x,height,p.z],[q.x,height,q.z],[r.x,height,r.z],[0,1,0],'#a9a69a');return}
 // Bound near-detail geometry; tiny footprints and distant chunks retain their precise outlines.
 const detail=poly.length>20||Math.max(x1-x0,z1-z0)<1.4?0:Math.max(architectureLOD,profile.name?1:0);
 const geo8=A8.geometry(b,profile,height,detail,triangles);for(let j=0;j<geo8.vertices.length;j++)urbanData.push(geo8.vertices[j]);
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
function disposeChunk(m){if(!gl||!m)return;if(m.b)gl.deleteBuffer(m.b);if(m.urban?.b)gl.deleteBuffer(m.urban.b)}
function makeChunk(i,j,lod=0){const key=chunkKey(i,j);if(chunks.has(key))return chunks.get(key);architectureLOD=software?0:lod;urbanData=[];chunkShops=[];const oldSeed=seed;seed=(1847+Math.imul(i+53,99173)+Math.imul(j+71,131921))>>>0;world=[];activeObstacles=[];chunkProps=[];chunkLights=[];
 const x=i*CHUNK+CHUNK/2,z=j*CHUNK+CHUNK/2;
 const area=Math.hypot(x+260,z-40),dense=area<780,mid=area<1120;
 const terrainColor=area<720?'#bcaf8d':area<1050?'#a7ac79':'#8fa36b';
if(GEO){const step=20;for(let a=i*CHUNK;a<(i+1)*CHUNK;a+=step)for(let b=j*CHUNK;b<(j+1)*CHUNK;b+=step){const eco=habitat?.biome(a+step/2,b+step/2)||'open',colors={market:'#ad9d88',residential:'#b5a98e',park:'#849b65',woodland:'#708754',farm:'#a2a773',shore:'#9b9a68',open:terrainColor},base=rgb(colors[eco]),noise=window.GKPEcosystem.hash(a,b,24)*.065-.032,col=base.map(v=>clamp(v+noise,0,1));quad(world,[a,.005,b],[a+step,.005,b],[a+step,.005,b+step],[a,.005,b+step],[0,1,0],software?colors[eco]:col)}}else box(world,x,.001,z,CHUNK,.006,CHUNK,terrainColor);
for(const v of mappedCover.get(key)||[]){const col=['water','wetland'].includes(v.kind)?'#568d98':['wood','forest','scrub'].includes(v.kind)?'#668b50':'#92a968';for(const [a,b,c] of polygonTriangles(v.poly))tri(world,[a.x,.055,a.z],[b.x,.055,b.z],[c.x,.055,c.z],[0,1,0],col)}
const localBuildings=mappedBuildings.get(key)||[];const drawBuildings=software?localBuildings.filter((b,i)=>i%3===0||b.name):localBuildings;for(const b of drawBuildings)footprint(b);
 splitRoadGeometry(i,j);railSection(i,j);for(const c of crossings)if(bucketAt(c.x,c.z)===key){for(const dx of [-3,3]){cylinder(world,c.x+dx,.1,c.z,.14,3.7,"#3d4141",8);box(world,c.x+dx,3.3,c.z,.8,.5,.4,"#dedbd1");box(world,c.x+dx,3.37,c.z+.25,.38,.31,.06,"#b03f2e")}}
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
 const ecosystem=habitat?habitat.plan(i,j,software?0:lod):null;
 if(ecosystem)ecologyScenery(ecosystem,software?0:lod);
 // Public recreation areas: locally placed benches, shade and paved paths on clear mapped land.
 if(GEO?.buildings?.length)for(const id of ['nauka','ramgarh','madhuban','balvihar','ambedkar','zoo']){const l=places[id];if(!l||bucketAt(l.x,l.z)!==key)continue;let count=0;for(let k=0;k<16;k++){const t=k*TAU/16,tx=l.x+Math.cos(t)*(8+k%3*3),tz=l.z+Math.sin(t)*(8+k%3*3);if(!openLot(tx,tz,2.2)||(habitat&&!habitat.clear(tx,tz,2.2)))continue;box(world,tx,.11,tz,3.5,.08,2.1,'#b8ab93');bench(tx,tz);if(count++%3===0)lamp(tx+2,tz);if(count>=6)break}}
 if(!dense&&!GEO){for(let k=0;k<6;k++){const tx=i*CHUNK+20+rng()*(CHUNK-40),tz=j*CHUNK+20+rng()*(CHUNK-40);if(!water(tx,tz)&&roadNear(tx,tz).d>18&&Math.hypot(tx,tz)<bounds){box(world,tx,.01,tz,16+rng()*15,.02,14+rng()*22,pick(['#a4b171','#879d5b','#c4b27c','#a5b47f']));for(let row=-5;row<=5;row+=5)box(world,tx+row,.04,tz,.10,.012,12,'#6e8d50')}}}
 // Make Mohaddipur feel inhabited right from the start.
 if(!GEO&&i===0&&j===0){for(let k=0;k<3;k++)stall(12+k*4,12);for(let k=0;k<4;k++)tree(12+k*6,26,.85)}
 const m=mesh(world,true);m.staticWorld=true;m.center=[x,z];m.props=chunkProps;m.lights=chunkLights;m.shops=chunkShops;m.ecosystem=ecosystem;m.lod=lod;m.urban=urbanMesh(urbanData);if(m.urban)m.urban.center=m.center;urbanData=[];chunks.set(key,m);obstacleBuckets.set(key,activeObstacles);if(chunks.size>(GEO?56:110)){const first=chunks.keys().next().value,old=chunks.get(first);disposeChunk(old);chunks.delete(first);obstacleBuckets.delete(first);}activeObstacles=obstacles;world=[];seed=oldSeed;return m;
}
let chunkAssetRev=-1;function ensureChunks(x,z,dist=250,quality=1){if(chunkAssetRev!==assetRevision){chunkAssetRev=assetRevision;for(const m of chunks.values())disposeChunk(m);chunks.clear();obstacleBuckets.clear()}const list=[],candidates=[];for(let i=Math.floor((x-dist)/CHUNK);i<=Math.floor((x+dist)/CHUNK);i++)for(let j=Math.floor((z-dist)/CHUNK);j<=Math.floor((z+dist)/CHUNK);j++){const cx=i*CHUNK+CHUNK/2,cz=j*CHUNK+CHUNK/2,d=Math.hypot(cx-x,cz-z);if(Math.hypot(cx,cz)>bounds+CHUNK||d>dist+CHUNK*.72)continue;candidates.push({i,j,d,cx,cz})}candidates.sort((a,b)=>a.d-b.d);let budget=3;for(const c of candidates){const k=chunkKey(c.i,c.j);let m=chunks.get(k);const core=Math.hypot(c.cx,c.cz)<480||Math.hypot(c.cx-places.kauwa.x,c.cz-places.kauwa.z)<240,lod=quality===0?0:c.d<(core?150:116)?(quality>=2?2:1):c.d<(quality>=2?250:195)?1:0;if(m&&m.lod!==lod&&budget>0&&(c.d<115||m.lod<lod||c.d>245)){disposeChunk(m);chunks.delete(k);obstacleBuckets.delete(k);m=null;}if(!m&&(budget>0||c.d<CHUNK*.85)){m=makeChunk(c.i,c.j,lod);budget--}if(m&&(software||visibleSphere(c.cx,8,c.cz,CHUNK*.82)))list.push(m)}return list}
function worldBlocked(x,z,r){if(Math.hypot(x,z)>bounds-r)return true;const near=roadNear(x,z);if(water(x,z)&&!(near.r?.bridge&&near.d<.4))return true;if(GEO&&near.r&&!near.r.tunnel&&near.d<-.15)return false;for(const k of nearbyBuckets(x,z,35)){const b=obstacleBuckets.get(k)||[];if(b.some(o=>{if(Math.abs(x-o.x)>=o.w/2+r||Math.abs(z-o.z)>=o.d/2+r)return false;if(!o.poly)return true;if(insidePoly(x,z,o.poly))return true;for(let i=0;i<o.poly.length;i++){const a=o.poly[i],b=o.poly[(i+1)%o.poly.length],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<r*.65)return true}return false}))return true}return false}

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
function ellipsoid(a,x,y,z,rx,ry,rz,col,rings=5,segs=8){if(software){cylinder(a,x,y-ry,z,rx,ry*2,col,7,rx*.8);return}const v=(i,j)=>{const t=Math.PI*i/rings,k=TAU*j/segs;return [x+rx*Math.sin(t)*Math.cos(k),y+ry*Math.cos(t),z+rz*Math.sin(t)*Math.sin(k)]};for(let i=0;i<rings;i++)for(let j=0;j<segs;j++){const p=v(i,j),q=v(i,j+1),r=v(i+1,j+1),t=v(i+1,j),n=norm([(p[0]+q[0]+r[0]+t[0]-4*x)/(rx*rx),(p[1]+q[1]+r[1]+t[1]-4*y)/(ry*ry),(p[2]+q[2]+r[2]+t[2]-4*z)/(rz*rz)]);quad(a,p,q,r,t,n,col)}}
function limb(a,p,q,r0,r1,col){if(software){const m=p.map((v,i)=>(v+q[i])/2);box(a,m[0],Math.min(p[1],q[1]),m[2],r0*2,Math.abs(q[1]-p[1])+.04,r0*2,col);return}const d=norm(q.map((v,i)=>v-p[i])),u=norm(cross(d,[1,0,0])),v=cross(d,u);for(let j=0;j<8;j++){const theta=j*TAU/8,phi=(j+1)*TAU/8;const ring=(c,r,t)=>c.map((w,i)=>w+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));const n=norm(u.map((w,i)=>w*Math.cos((theta+phi)/2)+v[i]*Math.sin((theta+phi)/2)));quad(a,ring(p,r0,theta),ring(p,r0,phi),ring(q,r1,phi),ring(q,r1,theta),n,col)}}
const shirts=['#557d86','#b05d41','#d6c6ab','#78885b','#c6a35a','#535866'],skinTones=['#bd8966','#a87552','#c99571','#9e6a4b','#d0a27b','#b98361'];
function personMesh(shirt,phase=null,variant=0){const a=[],skin=skinTones[variant%skinTones.length],stride=phase===null?0:Math.sin(phase)*.36,bob=phase===null?0:Math.cos(phase*2)*.025;
 const pants=variant%2?'#424344':'#314454';ellipsoid(a,0,.84+bob,0,.22,.18,.135,pants);ellipsoid(a,0,1.18+bob,0,.27,.34,.155,shirt);ellipsoid(a,0,1.47+bob,0,.08,.095,.08,skin);ellipsoid(a,0,1.66+bob,.005,.145,.194,.14,skin,6,10);ellipsoid(a,0,1.78+bob,-.035,.15,.10,.142,'#2e2c29');
 for(const side of [-1,1]){const hip=[side*.12,.84+bob,0],knee=[side*.12,.46+bob,side*stride*.56],ankle=[side*.12,.11+.09*Math.max(0,-side*stride)*2,side*stride],shoulder=[side*.245,1.37+bob,0],elbow=[side*.31,1.08+bob,-side*stride*.48],wrist=[side*.30,.84+bob,-side*stride*.72];limb(a,hip,knee,.10,.083,pants);limb(a,knee,ankle,.083,.065,pants);ellipsoid(a,ankle[0],ankle[1]-.035,ankle[2]+.055,.083,.056,.137,'#262b2b',4,8);limb(a,shoulder,elbow,.079,.061,shirt);limb(a,elbow,wrist,.058,.044,skin);ellipsoid(a,wrist[0],wrist[1],wrist[2],.048,.075,.053,skin,4,6);ellipsoid(a,side*.055,1.68+bob,.127,.017,.018,.009,'#4d3a32',3,6)}
 return mesh(a)}
const peopleModels=shirts.map((s,i)=>personMesh(s,null,i)),walkPoses=new Map();
function walkModel(i,phase,detail){if(software||detail===0)return peopleModels[i];const k=i+':'+phase;if(!walkPoses.has(k))walkPoses.set(k,personMesh(shirts[i],phase*TAU/8,i));return walkPoses.get(k)}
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
 {asset:null,top:13,accel:3.4,brake:8,wheelbase:1.45,steer:.68,radius:.25,len:3.1,width:1.7},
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
 if(species==='pigeon'||species==='crow'){
  const crow=species==='crow',c=crow?'#333b42':'#78868f',d=crow?'#20282c':'#495565';E(0,.26,0,.19,.21,.34,c);E(0,.46,.24,.105,.13,.12,d);E(0,.42,.36,.06,.05,.095,'#af9473');E(0,.21,-.31,.12,.055,.24,d);
  for(const side of [-1,1]){const y=.27+sw*.20,z=.01;E(side*.23,y,z,.23,.08,.24,d);if(hi){E(side*.077,.49,.32,.024,.024,.025,'#e9ba64');limb(a,[side*.09,.16,0],[side*.09,.025,.04],.025,.016,'#ba7969')}}
 }else{
 const rat=species==='rat',cat=species==='cat',cow=species==='cow',col=cow?'#e5dfcf':cat?'#8b8276':rat?'#746a67':'#b58a5d',dark=cow?'#594c3f':cat?'#514943':rat?'#625550':'#76513c',scale=cow?1.65:rat?.48:cat?.72:1;
 const E2=(x,y,z,rx,ry,rz,c)=>E(x*scale,y*scale,z*scale,rx*scale,ry*scale,rz*scale,c);
 const L2=(p,q,r,s,c)=>limb(a,p.map(v=>v*scale),q.map(v=>v*scale),r*scale,s*scale,c);
 E2(0,.61,0,.27,.26,.51,col);E2(0,.63,.35,.24,.26,.24,col);E2(0,.67,-.34,.24,.23,.23,dark);
 E2(0,.89,.53,.20,.22,.23,col);E2(0,.80,.74,.13,.12,.17,dark);E2(0,.84,.86,.08,.06,.055,'#322e2c');
 for(const side of [-1,1]){E2(side*.16,.99,.53,rat?.10:.075,cat?.19:.14,.08,dark);if(hi)E2(side*.15,.95,.67,.033,.032,.026,'#241f1e');for(const z of [-.32,.32]){const swing=sw*side*Math.sign(z)*.14;L2([side*.18,.52,z],[side*.19,.24,z+swing],.10,.065,col);L2([side*.19,.24,z+swing],[side*.19,.07,z-swing],.065,.045,dark);E2(side*.19,.06,z-swing+.035,.09,.065,.12,dark)}}
 const end=rat?[.09+sw*.15,.13,-1.0]:cow?[sw*.12,.24,-.88]:[sw*.13,.91,-.87];L2([0,.67,-.42],[sw*.07,.65,-.68],.08,.055,dark);L2([sw*.07,.65,-.68],end,.055,.018,dark);
 if(cow)for(const side of [-1,1])L2([side*.14,1.02,.48],[side*.26,1.18,.45],.065,.012,'#c7b58f')
 }
 const m=mesh(a);animalMeshes.set(key,m);return m;
}
function drawWildlife(quality,dt){
 if(!habitat||software){animalsVisible=0;return}const radius=[38,66,95,125][quality.detail]||66,limit=[10,20,34,46][quality.detail]||20,near=[];
 for(const m of chunks.values()){if(!m.ecosystem||Math.hypot(m.center[0]-player.x,m.center[1]-player.z)>radius+CHUNK*.72)continue;for(const a of m.ecosystem.animals){const d=Math.hypot(a.x-player.x,a.z-player.z);if(d<radius+12)near.push({a,d})}}
 near.sort((a,b)=>a.d-b.d);const keep=new Set();animalsVisible=0;
 for(const {a} of near.slice(0,limit)){keep.add(a.id);let w=liveAnimals.get(a.id);if(!w||w.species!==a.species){w={...a,homeX:a.x,homeZ:a.z,clock:a.phase,yaw:a.phase,height:0};liveAnimals.set(a.id,w)}const safe=(x,z,r)=>habitat.clear(x,z,r)&&!worldBlocked(x,z,r)&&!(chunks.get(bucketAt(x,z))?.ecosystem?.props||[]).some(o=>['tree','stall','wall','bench','bin','planter','crate','shrub'].includes(o.kind)&&Math.hypot(o.x-x,o.z-z)<Math.min(o.radius,1.2)+r);if(!safe(w.x,w.z,.23)){let found=false;for(let n=0;n<12;n++){const x=a.x+Math.cos(n*2.4)*(1+n*.27),z=a.z+Math.sin(n*2.4)*(1+n*.27);if(safe(x,z,.23)){w.x=x;w.z=z;found=true;break}}if(!found)continue}const pace=window.GKPEcosystem.advance(w,dt,player,safe);if(!visibleSphere(w.x,w.height+1,w.z,2))continue;
 const pose=Math.floor(w.clock*(w.flying?12:pace>0?6:1.3))%6;draw(wildlifeModel(w.species,pose,Math.min(1,quality.detail)),w.x,.10+w.height,w.z,w.yaw,1);animalsVisible++}
 for(const id of liveAnimals.keys())if(!keep.has(id))liveAnimals.delete(id)
}
function renderVehicle(v,quality,day,dt){const spec=vehicleSpecs[v.model],near=Math.hypot(v.x-eye[0],v.z-eye[2]);const limit=quality.detail===0?46:quality.detail===1?90:quality.detail===2?150:210;v.spin=((v.spin||0)+(v.speed||0)*dt/spec.radius)%(Math.PI*2);
 const used=spec.asset&&near<limit&&drawAsset(spec.asset,v.x,.19,v.z,v.yaw,1,1,1,v.spin);if(!used)draw(carModels[v.model],v.x,.18,v.z,v.yaw);
 if(near<75&&!software&&used){const len=spec.len,width=spec.width,kind=spec.asset,hy=kind==='bus'?1.05:kind==='motorbike'?.86:kind==='auto'?.83:.64;for(const side of [-1,1]){const x=side*width*.31;for(const [model,z,height,em] of [[frontLight,len*.49,hy,day<.48?3.2:.05],[rearLight,-len*.49,hy*.91,v.braking?3.5:day<.48?1.25:.03]]){const xx=v.x+Math.cos(v.yaw)*x+Math.sin(v.yaw)*z,zz=v.z-Math.sin(v.yaw)*x+Math.cos(v.yaw)*z;draw(model,xx,.19+height,zz,v.yaw,.83,.83,.83,0,em)}if(v.indicator===side&&Math.sin(elapsed*7)>0){const z=-len*.495,xx=v.x+Math.cos(v.yaw)*side*width*.42+Math.sin(v.yaw)*z,zz=v.z-Math.sin(v.yaw)*side*width*.42+Math.cos(v.yaw)*z;draw(turnLight,xx,.19+hy,zz,v.yaw,1,1,1,0,4)}}}
}

const vehicles=[{x:3,z:2,yaw:-Math.PI/2,model:0,speed:0,kind:'Sedan'},{x:-3,z:-5,yaw:-Math.PI/2,model:6,speed:0,kind:'Scooter'},{x:5,z:-6,yaw:-Math.PI/2,model:10,speed:0,kind:'Motorcycle'},{x:11,z:4,yaw:-Math.PI/2,model:5,speed:0,kind:'Auto-rickshaw'}];
for(let i=0;i<landmarks.length;i++){const l=landmarks[i];if(l.id==='moh')continue;const n=GEO?nearNode(l.x,l.z):node(l),r=n?.edges[0];if(!r)continue;const d=r.a.key===n.key?1:-1;const x=n.x+r.dx*d*2+r.dz*(r.width*.38),z=n.z+r.dz*d*2-r.dx*(r.width*.38);if(!water(x,z))vehicles.push({x,z,yaw:Math.atan2(r.dx*d,r.dz*d),model:i%carModels.length,speed:0,kind:carKinds[i%carModels.length]})}
if(GEO){const candidates=[...(roadBuckets.get(bucketAt(0,0))||[])].filter(r=>r.len>9&&!r.tunnel);const spawn=candidates.sort((a,b)=>roadDistance(0,0,a)-roadDistance(0,0,b))[0]||roadNear(0,0).r||roads[0];if(spawn){const t=clamp(-((spawn.a.x)*spawn.dx+(spawn.a.z)*spawn.dz),0,spawn.len);for(let i=0;i<4;i++){let d=clamp(t+(i-1)*2.7,0,spawn.len),off=(i%2===0?1:-1)*spawn.width*.34;Object.assign(vehicles[i],{x:spawn.a.x+spawn.dx*d-spawn.dz*off,z:spawn.a.z+spawn.dz*d+spawn.dx*off,yaw:Math.atan2(spawn.dx,spawn.dz)})}}}
const traffic=[],walkers=[];
function randomRoadNear(x,z,maxD=220){const nearby=new Set();for(const k of nearbyBuckets(x,z,maxD))for(const r of roadBuckets.get(k)||[])nearby.add(r);const options=[...nearby].filter(r=>!r.tunnel&&r.len>1.5&&roadDistance(x,z,r)<maxD);return options.length?options[Math.floor(rng()*options.length)]:roads[Math.floor(rng()*roads.length)]}
function initMover(x,z,walker=false){const r=randomRoadNear(x,z,walker?145:260),dir=!walker&&r.oneway?r.oneway:rng()>.5?1:-1,p=rng()*r.len;return {r,dir,p,x:0,z:0,yaw:0,model:Math.floor(rng()*(walker?peopleModels.length:carModels.length)),speed:walker?.7+rng()*.9:GEO?3+rng()*5:7+rng()*8,walker}}
function positionMover(v){let r=v.r,side=v.walker?-(r.width/2+.28)*v.dir:-r.width*.22*v.dir;v.x=r.a.x+r.dx*v.p-r.dz*side;v.z=r.a.z+r.dz*v.p+r.dx*side;v.yaw=Math.atan2(r.dx*v.dir,r.dz*v.dir)}
function moveNpc(v,dt){if(!v.walker){v.cruise??=v.speed;const front=traffic.some(o=>o!==v&&o.r===v.r&&o.dir===v.dir&&(o.p-v.p)*v.dir>0&&(o.p-v.p)*v.dir<Math.max(5,v.speed*.65));v.braking=front;v.speed=mix(v.speed,front?0:v.cruise,Math.min(1,dt*(front?3:1)));}if(!v.walker&&activeTrain&&crossings.some(c=>Math.hypot(c.x-activeTrain.x,c.z-activeTrain.z)<45&&Math.hypot(c.x-v.x,c.z-v.z)<9))return;let remaining=v.speed*dt;for(let nstep=0;nstep<24&&remaining>0;nstep++){const available=v.dir===1?v.r.len-v.p:v.p;if(remaining<=available){v.p+=v.dir*remaining;break}remaining-=Math.max(0,available);const n=v.dir===1?v.r.b:v.r.a;const opts=n.edges.filter(r=>r!==v.r&&!r.tunnel&&(v.walker||!r.oneway||r.oneway===(r.a.key===n.key?1:-1)));if(opts.length){v.r=pick(opts);v.dir=v.r.a.key===n.key?1:-1;v.p=v.dir===1?0:v.r.len}else if(v.walker||!v.r.oneway){v.dir*=-1;v.p=clamp(v.p,0,v.r.len)}else{const replacement=initMover(v.x,v.z,v.walker);Object.assign(v,replacement);break}}positionMover(v)}
for(let i=0;i<(GEO?85:35);i++){let v=initMover(0,0);positionMover(v);traffic.push(v)}
for(let i=0;i<36;i++){let v=initMover(0,0,true);positionMover(v);walkers.push(v)}
let avatarFrames=null;const avatarMeshes=new Map();window.GKAvatar?.then(a=>{avatarFrames=a});
function avatarMesh(i){if(!avatarFrames)return null;if(avatarMeshes.has(i))return avatarMeshes.get(i);const a=[],verts=avatarFrames.frames[i];for(const f of avatarFrames.faces){const [p,q,r]=f.idx.map(j=>verts[j]);const n=norm(cross(q.map((x,j)=>x-p[j]),r.map((x,j)=>x-p[j])));tri(a,p,q,r,n,f.color)}const m=mesh(a);avatarMeshes.set(i,m);return m}
let jumpAt=-10;
let lastNPCReaction=-100,cheatTurbo=false,pendingCapture=null;let player={x:0,z:0,yaw:-Math.PI/2,speed:0,car:null},stage=0,phase=0,cash=0,begun=false,paused=false,camMode=0,gameTime=8*60,elapsed=0;
let mapZoom=1,waypoint=null,visited=new Set(['moh']),lastRegion='moh',gpsCache=null;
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
try{const saved=JSON.parse(localStorage.getItem('gu_save_v2'));const older=JSON.parse(localStorage.getItem('gu_save'));if(saved&&Number.isInteger(saved.stage)&&saved.stage>=0&&saved.stage<=missions.length){stage=saved.stage;phase=Number.isInteger(saved.phase)&&saved.phase>=0&&saved.phase<2?saved.phase:0;cash=Math.max(0,Number(saved.cash)||0);visited=new Set(Array.isArray(saved.visited)?saved.visited:['moh']);if(saved.position&&Number.isFinite(saved.position.x)&&Math.hypot(saved.position.x,saved.position.z)<bounds&&!water(saved.position.x,saved.position.z)){Object.assign(player,{x:saved.position.x,z:saved.position.z,yaw:saved.position.yaw||0})}}else if(older)cash=Math.max(0,Number(older.cash)||0)}catch(e){}
if(GEO){const near=roadNear(player.x,player.z);let migrated=false;try{migrated=!!localStorage.getItem('gu_map_v7')}catch{}if(near.r&&(near.d>3||!migrated)){const r=near.r,d=clamp((player.x-r.a.x)*r.dx+(player.z-r.a.z)*r.dz,0,r.len);player.x=r.a.x+r.dx*d;player.z=r.a.z+r.dz*d;player.yaw=Math.atan2(r.dx,r.dz);try{localStorage.setItem('gu_map_v7','1')}catch{}}}
function save(){try{localStorage.setItem('gu_save_v2',JSON.stringify({stage,phase,cash,visited:[...visited],position:{x:player.x,z:player.z,yaw:player.yaw}}))}catch(e){}}
function target(){return stage<missions.length?missions[stage].steps[phase]:null;}
function navTarget(){return waypoint||target()}
function nearNode(x,z,mode='any'){let n=null,d=Infinity;const nearby=new Set(),local=roadSpatial.get(Math.floor(x/24)+','+Math.floor(z/24));if(local)for(const r of local)for(const v of [r.a,r.b])nearby.add(v);if(!nearby.size)for(const k of nearbyBuckets(x,z,120))for(const r of roadBuckets.get(k)||[])for(const v of [r.a,r.b])nearby.add(v);for(const v of (nearby.size?nearby:nodes.values())){if(!v.edges.length||mode==='out'&&!v.edges.some(r=>!r.oneway||r.oneway===(r.a.key===v.key?1:-1))||mode==='in'&&!v.edges.some(r=>!r.oneway||r.oneway===(r.b.key===v.key?1:-1)))continue;const q=(v.x-x)**2+(v.z-z)**2;if(q<d){d=q;n=v}}return n}
function routeTo(t){if(!t)return [];const walk=!player.car,a=nearNode(player.x,player.z,walk?'any':'out'),b=nearNode(t.x,t.z,walk?'any':'in');if(!a||!b)return[];
if(gpsCache&&gpsCache.a===a.key&&gpsCache.b===b.key&&gpsCache.walk===walk)return gpsCache.path;
const path=window.GKPRouting?.find(a,b,nodes,walk)||[];gpsCache={a:a.key,b:b.key,walk,path};return path}

function meters(d){const m=Math.round(d*WORLD_SCALE);return m>=1000?(m/1000).toFixed(m>=10000?1:2)+' km':m+' m'}
function travelTo(l){if(!l)return;activeInterior=null;ensureChunks(l.x,l.z,180);let x=l.x,z=l.z;for(let d=0;d<50&&worldBlocked(x,z,1.3);d+=5){let a=d*1.4;x=l.x+Math.cos(a)*d;z=l.z+Math.sin(a)*d}if(worldBlocked(x,z,1.3)){toast('This location is not accessible. Choose another landmark.');return}
 player.x=x;player.z=z;player.speed=0;const n=GEO?nearNode(l.x,l.z):node(l),r=n?.edges[0];if(r){let dir=r.a.key===n.key?1:-1;player.yaw=Math.atan2(r.dx*dir,r.dz*dir)}if(player.car){Object.assign(player.car,{x,z,speed:0,yaw:player.yaw})}waypoint=null;visited.add(l.id);gpsCache=null;cameraPos=null;save();hidePanel();hud();toast('Arrived at '+l.name)}
function dist(x,z){return Math.hypot(x-player.x,z-player.z)}
function blocked(x,z,r){return worldBlocked(x,z,r)}
function move(x,z,r){if(!blocked(x,z,r)){player.x=x;player.z=z;return true}if(!blocked(x,player.z,r)){player.x=x;return true}if(!blocked(player.x,z,r)){player.z=z;return true}return false}
const keys={};const key=k=>keys[k]===true;let toastT;
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('show'),2700)}
function nearest(){let a=null,m=Infinity;for(const v of vehicles){const d=dist(v.x,v.z);if(d<m){m=d;a=v}}return m<5.5?a:null}
function toggleVehicle(){if(!begun||paused||activeInterior)return;if(player.car){const v=player.car;let x=v.x+Math.cos(v.yaw)*2.3,z=v.z-Math.sin(v.yaw)*2.3;if(blocked(x,z,.6)){x=v.x-Math.cos(v.yaw)*2.3;z=v.z+Math.sin(v.yaw)*2.3}if(blocked(x,z,.6)){toast('Move to an open space before exiting.');return}v.speed=0;player.car=null;player.x=x;player.z=z;player.speed=0;toast('On foot');}else{const v=nearest();if(v){player.car=v;player.x=v.x;player.z=v.z;player.yaw=v.yaw;player.speed=0;toast('Driving • '+v.kind)}else toast('Move closer to a parked vehicle.')}}
const shopHours=()=>gameTime>=8*60&&gameTime<22*60;
function nearbyShop(){if(player.car)return null;let nearest=null,d=4.2;for(const k of nearbyBuckets(player.x,player.z,8))for(const shop of chunks.get(k)?.shops||[]){const v=dist(shop.x,shop.z);if(v<d){nearest=shop;d=v}}return nearest}
let activeInterior=null,interiorMesh=null;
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
function visitShop(shop){if(!shopHours()){toast('दुकान बंद है • Open 08:00–22:00 (game time)');return}
 if(!gl){openShopCounter(shop);return}
 activeInterior={shop,x:0,z:-3.6,yaw:0,moving:false};clearKeys();toast('Enter shop • Walk to counter, E to order');syncCityAudio()
}
function leaveInterior(){activeInterior=null;cameraPos=null;clearKeys();toast('Back on the street')}
function openShopCounter(shop){
 paused=true;clearKeys();$('panel').classList.remove('hidden');$('panelKicker').textContent='NEIGHBOURHOOD SHOP';const p=$('panelContent');p.replaceChildren();const h=document.createElement('h2');h.textContent=shop.name;p.append(h);const desc=document.createElement('p');desc.textContent='नमस्ते भैया! • Fictional shop inventory · Story wallet ₹'+cash;p.append(desc);
 for(const [item,price] of [['Masala chai',10],['Water bottle',20],['Samosa',15]]){const b=document.createElement('button');b.className='outline';b.textContent=item+' · ₹'+price;b.addEventListener('click',()=>{if(window.GKPhone?.isOnline()){toast('Story purchases are available in offline mode only');return}if(cash<price){toast('Not enough story credits');return}cash-=price;save();updateMission();desc.textContent='Purchased '+item+' • Story wallet ₹'+cash;toast('धन्यवाद भैया!')});p.append(b)}const back=document.createElement('button');back.className='play';back.textContent=activeInterior?'BACK TO SHOP':'BACK TO STREET';back.onclick=hidePanel;p.append(back)
}
function interiorFrame(now,dt,w,h,quality){
 const a=activeInterior,forward=(key('w')||key('arrowup')?1:0)-(key('s')||key('arrowdown')?1:0),turn=(key('a')||key('arrowleft')?1:0)-(key('d')||key('arrowright')?1:0);if(!window.GKPSettings.isOpen()){a.yaw+=turn*dt*1.85;const x=clamp(a.x+Math.sin(a.yaw)*forward*2.3*dt,-2.5,2.5),z=clamp(a.z+Math.cos(a.yaw)*forward*2.3*dt,-4.0,2.25);a.x=x;a.z=z;a.moving=!!forward}
 const aim=[a.x,1.1,a.z+.5];eye=[a.x-Math.sin(a.yaw)*3.0,3.65,a.z-Math.cos(a.yaw)*3.0];vp=multiply(perspective(Math.PI/3,w/h,.08,55),look(eye,aim));draw(shopRoom());draw(peopleModels[2],.05,.03,3.6,Math.PI);draw(a.moving?walkModel(0,Math.floor(now/100)%8,quality.detail):peopleModels[0],a.x,.02,a.z,a.yaw);
 flush(w,h,aim,[.11,.12,.11],.82,0,norm([.3,.87,.25]),{...quality,detail:0,view:50,effects:false},now);
 $('rainOverlay').classList.toggle('raining',false);$('worldMarker').style.display='none';$('bearing').style.display='none';for(const e of lmDivs)e.style.display='none';
 $('district').textContent='INDOOR • '+a.shop.name.toUpperCase();$('drivingLabel').textContent='ON FOOT';$('speed').textContent='0';$('speedBar').style.width='0%';
 $('interaction').innerHTML=a.z<-2.8?'<b>E</b> Exit to street':a.z>1.05?'<b>E</b> Shop counter':'Walk toward the counter or exit';$('interaction').classList.toggle('visible',true);
 frame++;requestAnimationFrame(render)
}
function doMission(){if(!begun||paused)return;if(activeInterior){if(activeInterior.z<-2.8)leaveInterior();else if(activeInterior.z>1.05)openShopCounter(activeInterior.shop);else toast('Walk to the counter or entrance');return}const t=target();if(waypoint&&dist(waypoint.x,waypoint.z)<11){toast('Waypoint reached');waypoint=null;gpsCache=null;updateMission();return}if(!t||dist(t.x,t.z)>11){const shop=nearbyShop();if(shop){visitShop(shop);return}if(!player.car&&walkers.some(v=>dist(v.x,v.z)<4)){toast(pick(['भैया, नमस्ते! मोहद्दीपुर कैसे जाना है?','अरे भाई, आज बाज़ार में खूब भीड़ है।','चाय पी लो भैया!','गोरखपुर में स्वागत है!','स्टेशन जाना है? सड़क से सीधे जाइए।']));return}toast(t?'Get closer to the mission marker or a pedestrian.':'Free roam · Open Rider Hub for delivery jobs.');return}if(player.car&&Math.abs(player.speed)>3){player.speed=0;player.car.speed=0;}if(phase===0){phase=1;waypoint=null;gpsCache=null;toast('Checkpoint reached • Next destination');}else{cash+=missions[stage].reward;toast('Mission complete! +₹'+missions[stage].reward);stage++;phase=0;waypoint=null;gpsCache=null;}save();updateMission();}
function camera(){camMode=(camMode+1)%3;toast(['Chase camera','Wide camera','Elevated camera'][camMode])}
function updateMission(){const t=target();$('missionCount').textContent=String(Math.min(stage+1,missions.length)).padStart(2,'0')+' / '+String(missions.length).padStart(2,'0');$('missionTitle').textContent=t?missions[stage].name:'City explorer';$('missionText').textContent=t?t.text:'All missions completed. Explore the city at your own pace.';$('reward').textContent=t?'₹'+missions[stage].reward:'COMPLETE';$('money').textContent='₹'+cash.toLocaleString('en-IN');$('markerName').textContent=navTarget()?navTarget().label||navTarget().name.toUpperCase():'';}
updateMission();
function clearKeys(){Object.keys(keys).forEach(k=>keys[k]=false);document.querySelectorAll('.active').forEach(el=>el.classList.remove('active'))}
document.addEventListener('keydown',e=>{if(window.GKPSettings?.isOpen()||window.GKPhone?.isOpen()||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='t'&&begun&&!paused){window.GKPhone?.open();return}if(k===' '&&begun&&!paused&&!player.car&&elapsed-jumpAt>1.2)jumpAt=elapsed;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','shift','f','e','c','m','p','escape'].includes(k))e.preventDefault();keys[k]=true;if(e.repeat)return;if(k==='f')toggleVehicle();if(k==='e')doMission();if(k==='c'&&begun&&!paused)camera();if(k==='m'&&begun){if(paused)hidePanel();else showPanel('map');}if(k==='p'||k==='escape'){if(begun){if(paused)hidePanel();else showPanel('pause')}}});
document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys()});document.addEventListener('contextmenu',e=>e.preventDefault());
document.querySelectorAll('[data-key]').forEach(el=>{let k=el.dataset.key;el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys[k]=true;el.classList.add('active')});const end=()=>{keys[k]=false;el.classList.remove('active')};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end)});
document.querySelectorAll('[data-act]').forEach(el=>el.onclick=()=>({vehicle:toggleVehicle,interact:doMission,camera}[el.dataset.act])());
let cityAudio=null,audioPlaying=false;
function syncCityAudio(){if(typeof Audio!=='function')return;const on=begun&&!paused&&!activeInterior&&!document.hidden&&window.GKPSettings.get().sound!==false&&!window.GKPhone?.isOpen();if(on===audioPlaying)return;audioPlaying=on;if(on){if(!cityAudio){cityAudio=new Audio('assets/audio/city-street.mp3');cityAudio.loop=true;cityAudio.volume=.5;cityAudio.preload='auto'}cityAudio.play().catch(()=>{audioPlaying=false})}else cityAudio?.pause()}
document.addEventListener('visibilitychange',syncCityAudio);document.addEventListener('gkp-settings',syncCityAudio);
function begin(){begun=true;paused=false;$('game').classList.add('playing');clearKeys();$('startScreen').classList.add('hidden');$('panel').classList.add('hidden');toast('Welcome to Gorakhpur!');syncCityAudio();}
$('playBtn').onclick=begin;$('helpBtn').onclick=()=>showPanel('help');$('pauseBtn').onclick=()=>showPanel('pause');$('mapBtn').onclick=()=>showPanel('map');$('closePanel').onclick=hidePanel;
function hidePanel(){paused=false;clearKeys();$('panel').classList.add('hidden')}
function showPanel(type){paused=true;clearKeys();$('panel').classList.remove('hidden');const p=$('panelContent');if(type==='map'){mapPanel(p)}else if(type==='help'){$('panelKicker').textContent='FIELD GUIDE';p.innerHTML='<h2>How to play</h2><p>Follow the yellow mission marker or explore freely. Approach a parked vehicle to drive it.</p><ul><li>Move / drive <b>W A S D or arrow keys</b></li><li>Enter / exit vehicle <b>F</b></li><li>Interact at destination <b>E</b></li><li>Sprint / boost <b>Shift</b></li><li>Brake while driving <b>Space</b></li><li>Switch camera <b>C</b></li><li>City map <b>M</b></li><li>Pause <b>P / Esc</b></li></ul><p>Explore the 8 km radius around Mohaddipur. Open the map to set a GPS waypoint or fast-travel between public landmarks. On a phone, use the direction pad and nearby action buttons. Your progress, wallet and location save automatically.</p><button class="play" id="guidePlay"> '+(begun?'CONTINUE':'PLAY GAME')+' </button>';$('guidePlay').onclick=begun?hidePanel:begin}else{$('panelKicker').textContent='GAME PAUSED';p.innerHTML='<h2>Take a break</h2><p>Progress: '+Math.min(stage,missions.length)+' / '+missions.length+' missions completed · ₹'+cash+' earned.</p><button class="play" id="resume">RESUME</button><button class="outline" id="guide">CONTROLS</button><button class="outline" id="reset">RESTART MISSIONS</button>';$('resume').onclick=begun?hidePanel:begin;$('guide').onclick=()=>showPanel('help');$('reset').onclick=()=>{if(confirm('Reset your missions and wallet?')){activeInterior=null;stage=0;phase=0;cash=0;save();updateMission();player.car=null;player.x=0;player.z=0;player.speed=0;player.yaw=-Math.PI/2;waypoint=null;gpsCache=null;visited=new Set(['moh']);save();hidePanel();toast('New journey started.')}}}}
function mapPanel(p){
 $('panelKicker').textContent='CITY MAP • 8 KM RADIUS';
 p.innerHTML='<h2>Explore Gorakhpur</h2><div class="map-summary"><span><b>'+landmarks.length+'</b> mapped areas</span><span><b>'+visited.size+'/'+landmarks.length+'</b> discovered</span><span><b>1:5</b> scale</span></div><div class="map-zoom"><button data-zoom="1">Full city</button><button data-zoom="2">Zoom in</button><button data-zoom="4">Local detail</button></div><canvas class="fullmap" id="fullMap" width="760" height="760" aria-label="Gorakhpur game map"></canvas><div class="map-legend"><span><i class="legend-dot" style="background:#fdd378"></i>Mission</span><span><i class="legend-dot" style="background:#a4e4e5"></i>You</span><span><i class="legend-dot" style="background:#9ab77e"></i>Landmark</span><span><i class="legend-dot" style="background:#548f95"></i>Water</span></div><label class="location-label" for="placeSelect">Choose a destination</label><select id="placeSelect"><option value="">Select a landmark or neighborhood</option>'+landmarks.map(l=>'<option value="'+l.id+'">'+l.name+' · '+meters(dist(l.x,l.z))+(visited.has(l.id)?' ✓':'')+'</option>').join('')+'</select><div id="landmarkReference" class="landmark-reference" hidden></div><div class="map-actions"><button class="play" id="setWaypoint">SET GPS</button><button class="outline" id="fastTravel">FAST TRAVEL</button></div><button class="outline" id="clearWaypoint">RETURN TO MISSION GPS</button><details class="map-info"><summary>Map information & sources</summary><p>This is a geographically anchored, fictional game rendition of an 8 km radius around Mohaddipur Chowk (about 201 km² in geographic extent). The playable distances are compressed 1:5; '+(GEO?'Imported mapped roads and footprints when provided. © OpenStreetMap contributors (ODbL).':'Streets, buildings, lake outline and neighborhood centers are generalized, not an exact survey or live street map.')+'</p>'+CITY.sources.map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener noreferrer">'+s[0]+'</a>').join('')+'</details>';
 const sel=$('placeSelect');if(waypoint&&waypoint.id)sel.value=waypoint.id;
 function selected(){return places[sel.value]}
 const refresh=()=>{const v=selected();const ref=$('landmarkReference'),refs={gorakhnath:['gorakhnath-temple','Gorakhnath mandir in Gorakhpur.jpg','Genysis9125','4.0'],station:['gorakhpur-junction','Gorakhpur Junction Railway Station.jpg','Mahendra3006','3.0']},r=refs[v?.id];ref.hidden=!r;ref.innerHTML=r?'<img src="assets/references/'+r[0]+'.webp" alt="'+r[1]+'" loading="lazy"><div><b>Real-world reference</b><p>'+r[1]+' · '+r[2]+' · <a href="https://creativecommons.org/licenses/by-sa/'+r[3]+'/" target="_blank" rel="noopener noreferrer">CC BY-SA '+r[3]+'</a> · <a href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(r[1].replaceAll(' ','_'))+'" target="_blank" rel="noopener noreferrer">Source photo</a></p><small>Resized photograph. In-game architecture is an approximation.</small></div>':'';$('setWaypoint').disabled=!v;$('fastTravel').disabled=!v;for(const b of p.querySelectorAll('[data-zoom]'))b.classList.toggle('selected',+b.dataset.zoom===mapZoom);drawMap($('fullMap'),true,v)};for(const b of p.querySelectorAll('[data-zoom]'))b.onclick=()=>{mapZoom=+b.dataset.zoom;refresh()};
 sel.onchange=refresh;$('setWaypoint').onclick=()=>{const v=selected();if(!v)return;waypoint={...v,label:v.name.toUpperCase()};gpsCache=null;updateMission();hidePanel();toast('GPS set • '+v.name)};
 $('fastTravel').onclick=()=>travelTo(selected());$('clearWaypoint').onclick=()=>{waypoint=null;gpsCache=null;updateMission();hidePanel();toast('Mission GPS enabled')};
 $('fullMap').addEventListener('click',e=>{const cv=$('fullMap'),r=cv.getBoundingClientRect(),center=mapZoom>1?(selected()||player):{x:0,z:0},x=center.x+((e.clientX-r.left)/r.width-.5)*bounds*2.16/mapZoom,z=center.z+((e.clientY-r.top)/r.height-.5)*bounds*2.16/mapZoom;let l=nearestPlace(x,z);if(Math.hypot(x-l.x,z-l.z)<220/mapZoom){sel.value=l.id;refresh()}});
 refresh();
}
function drawMap(cv,full,selected=null){
 if(!cv)return;const ctx=cv.getContext('2d'),w=cv.width,h=cv.height,range=full?bounds*2.16/mapZoom:220,scale=w/range,ox=full?(mapZoom>1?(selected||player).x:0):player.x,oz=full?(mapZoom>1?(selected||player).z:0):player.z,X=x=>w/2+(x-ox)*scale,Z=z=>h/2+(z-oz)*scale;
 ctx.fillStyle='#253931';ctx.fillRect(0,0,w,h);
 if(full){ctx.beginPath();ctx.arc(X(0),Z(0),bounds*scale,0,TAU);ctx.fillStyle='#465e48';ctx.fill();ctx.strokeStyle='#93b0a0';ctx.lineWidth=1.7;ctx.stroke();ctx.save();ctx.clip()}else{ctx.fillStyle='#465e48';ctx.fillRect(0,0,w,h);}
 // Stylized districts and green spaces.
 if(GEO){for(const [kind,points] of GEO.landcover||[]){if(['water','wetland'].includes(kind)||!points.length)continue;ctx.beginPath();for(let i=0;i<points.length;i++){const [x,z]=points[i];if(i===0)ctx.moveTo(X(x),Z(z));else ctx.lineTo(X(x),Z(z))}ctx.closePath();ctx.fillStyle=kind==='forest'||kind==='wood'?'#537544':kind==='farmland'?'#8b895e':'#69865b';ctx.fill()}}else for(const l of landmarks){let r=l.kind==='park'||l.kind==='forest'||l.kind==='zoo'?42:60;if(!full&&dist(l.x,l.z)>200)continue;ctx.beginPath();ctx.arc(X(l.x),Z(l.z),r*scale,0,TAU);ctx.fillStyle=l.kind==='park'||l.kind==='forest'||l.kind==='zoo'?'#6e8f5d':'#536955';ctx.fill()}
 for(const poly of (mappedWater.length?mappedWater.map(v=>v.p):[lake])){ctx.beginPath();poly.forEach((p,i)=>i===0?ctx.moveTo(X(p.x),Z(p.z)):ctx.lineTo(X(p.x),Z(p.z)));ctx.closePath();ctx.fillStyle='#548e96';ctx.fill();}
 for(const major of [false,true]){ctx.strokeStyle=major?'#c5c6ab':'#7e9280';ctx.lineWidth=full?(major?2.1:.7):(major?8:4);ctx.lineCap='round';ctx.beginPath();const mapRoads=full?roads:new Set(nearbyBuckets(ox,oz,165).flatMap(k=>[...(roadBuckets.get(k)||[])]));for(const r of mapRoads){if(r.major!==major)continue;if(!full&&roadDistance(player.x,player.z,r)>165)continue;ctx.moveTo(X(r.a.x),Z(r.a.z));ctx.lineTo(X(r.b.x),Z(r.b.z));}ctx.stroke()}
 ctx.beginPath();ctx.strokeStyle='#b5a184';ctx.lineWidth=full?1.2:2;ctx.setLineDash([3,3]);for(const r of railSegments){ctx.moveTo(X(r.a.x),Z(r.a.z));ctx.lineTo(X(r.b.x),Z(r.b.z))}ctx.stroke();ctx.setLineDash([]);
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
 else {for(const v of vehicles){if(v!==player.car&&dist(v.x,v.z)<130){ctx.fillStyle='#e0e4ce';ctx.fillRect(X(v.x)-2,Z(v.z)-2,4,4)}}}
 ctx.save();ctx.translate(X(player.x),Z(player.z));ctx.rotate(-player.yaw);ctx.fillStyle='#a9e6e8';ctx.strokeStyle='#173335';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(6,-5);ctx.lineTo(0,-2);ctx.lineTo(-6,-5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}

const lmDivs=landmarks.map(l=>{let elem=document.createElement('div');elem.className='landmark';elem.textContent=l.name;$('landmarks').appendChild(elem);return elem});
function project(x,y,z){let a=vp;y+=terrainHeight(x,z);const w=a[3]*x+a[7]*y+a[11]*z+a[15];if(w<.1)return null;const nx=(a[0]*x+a[4]*y+a[8]*z+a[12])/w,ny=(a[1]*x+a[5]*y+a[9]*z+a[13])/w;return {x:(nx*.5+.5)*innerWidth,y:(.5-ny*.5)*innerHeight,visible:Math.abs(nx)<1.05&&Math.abs(ny)<1.05}}
function update(dt){
elapsed+=dt;activeTrain=trainPosition();gameTime=(gameTime+dt*.65)%1440;
const up=key('w')||key('arrowup'),down=key('s')||key('arrowdown'),left=key('a')||key('arrowleft'),right=key('d')||key('arrowright'),boost=key('shift');
const input=(up?1:0)-(down?1:0),turn=(left?1:0)-(right?1:0);
if(player.car){const spec=vehicleSpecs[player.car.model];let top=spec.top;if(boost)top*=1.27;if(cheatTurbo&&!window.GKPhone?.isOnline())top*=1.5;player.speed+=input*(input<0?spec.brake:spec.accel)*dt;if(!input)player.speed*=Math.pow(.47,dt);if(key(' '))player.speed*=Math.pow(.025,dt);player.speed=clamp(player.speed,-9,top*1.15);if(Math.abs(player.speed)>.18){const steer=turn*spec.steer/(1+Math.abs(player.speed)*.055);player.yaw+=clamp(player.speed/spec.wheelbase*Math.tan(steer),-2.2,2.2)*dt;}else if(input)player.yaw+=turn*dt*.55;
const nextX=player.x+Math.sin(player.yaw)*player.speed*dt,nextZ=player.z+Math.cos(player.yaw)*player.speed*dt;if(activeTrain&&crossings.some(c=>Math.hypot(c.x-activeTrain.x,c.z-activeTrain.z)<45&&Math.hypot(c.x-nextX,c.z-nextZ)<5)){player.speed*=.1;if(elapsed-lastNPCReaction>4){toast('रेलवे फाटक बंद है, भाई! ट्रेन जाने दो।');lastNPCReaction=elapsed}}else if(!move(nextX,nextZ,clamp(spec.width*.56,.49,1.5)))player.speed*=.2;
Object.assign(player.car,{x:player.x,z:player.z,yaw:player.yaw,speed:player.speed,braking:down||key(' '),indicator:turn})
}else{player.yaw+=turn*2.25*dt;player.speed= mix(player.speed,input*(boost?6.5:3.8),Math.min(1,dt*13));move(player.x+Math.sin(player.yaw)*player.speed*dt,player.z+Math.cos(player.yaw)*player.speed*dt,.49)}
for(const group of [traffic,walkers])for(let i=0;i<group.length;i++){const v=group[i];if(Math.hypot(v.x-player.x,v.z-player.z)>430){const a=initMover(player.x,player.z,v.walker);positionMover(a);group[i]=a}else moveNpc(v,dt)}
if(elapsed-lastNPCReaction>9&&Math.abs(player.speed)>3){const nearby=walkers.find(w=>Math.hypot(w.x-player.x,w.z-player.z)<5)||traffic.find(v=>Math.hypot(v.x-player.x,v.z-player.z)<5);if(nearby){const lines=player.car?['अरे भाई, धीरे चला!','ओ भैया, गाड़ी संभाल!','क्या बे, रास्ता देख के चला!','अबे यार, हॉर्न कम बजा!']:['अरे भैया, कहाँ जा रहे हो?','का हाल बा, गोरखपुर में स्वागत है!','रामगढ़ ताल घूम आओ!'];toast(lines[Math.floor(rng()*lines.length)]);lastNPCReaction=elapsed}}
if(Math.floor(elapsed/15)!==Math.floor((elapsed-dt)/15))save();
}
function hud(){
 const t=target(),nav=navTarget(),v=nearest(),d=t?dist(t.x,t.z):0,nd=nav?dist(nav.x,nav.z):0;
 $('distance').textContent=t?meters(d):'FREE ROAM';$('speed').textContent=Math.round(Math.abs(player.speed)*3.6);$('speedBar').style.width=clamp(Math.abs(player.speed)*3.6/128*100,0,100)+'%';$('drivingLabel').textContent=player.car?player.car.kind.toUpperCase():'ON FOOT';$('touchF').textContent=player.car?'EXIT':'GET IN';
 let prompt='';if(waypoint&&nd<11)prompt='<b>E</b> Waypoint reached';else if(t&&d<11)prompt='<b>E</b> '+t.action;else if(player.car)prompt='Driving · <b>F</b> Exit vehicle';else if(nearbyShop())prompt=shopHours()?'<b>E</b> Visit neighbourhood shop':'Shop closed · 08:00–22:00';else if(v)prompt='<b>F</b> Enter '+v.kind;else if(walkers.some(w=>dist(w.x,w.z)<4))prompt='<b>E</b> Talk to local resident';
 $('interaction').innerHTML=prompt;$('interaction').classList.toggle('visible',!!prompt);
 const p=nearestPlace(player.x,player.z);let area=p.name.toUpperCase();$('district').textContent=area;
 if(begun&&p.id!==lastRegion){lastRegion=p.id;if(dist(p.x,p.z)<75&&!visited.has(p.id)){visited.add(p.id);save();toast('Discovered • '+p.name)}}
 const hours=Math.floor(gameTime/60),mins=Math.floor(gameTime%60);$('clock').textContent=(hours%12||12)+':'+String(mins).padStart(2,'0')+' '+(hours>=12?'PM':'AM');
 $('markerName').textContent=nav?(nav.label||nav.name.toUpperCase()):'';const b=$('bearing');if(nav){const path=routeTo(nav);const next=path.find(p=>dist(p.x,p.z)>4)||nav;let delta=Math.atan2(next.x-player.x,next.z-player.z)-player.yaw;delta=Math.atan2(Math.sin(delta),Math.cos(delta));b.textContent=(nd>11&&path.length===0?'No mapped route':nd<11?'At destination':Math.abs(delta)>2.5?'↶ Turn around':delta>.38?'← Head left':delta<-.38?'Head right →':'↑ Ahead')+' · '+(waypoint?'GPS':'Mission')+' '+meters(path.length>1?path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-path[i].x,p.z-path[i].z),0):nd);b.style.display='block';}else b.style.display='none';
 drawMap($('miniMap'),false)
}
// CPU fallback: renders the same world, gameplay and camera when WebGL is disabled.
let soft={ground:[],faces:[]};
function softwareBegin(e,t,fog,day,w,h){
 const mat=look(e,t); soft={ground:[],faces:[],e,mat,fog,day,w,h,focal:h/(2*Math.tan(Math.PI/(begun?6:6.4)))};
 const grad=ctx3.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#83aebd');grad.addColorStop(.58,'#c4d5cb');grad.addColorStop(1,'#9da586');ctx3.fillStyle=grad;ctx3.fillRect(0,0,w,h);
}
function viewPoint(p){const m=soft.mat;return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],-(m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])]}
function softFace(pts,n,col,ground,level){
 const e=soft.e,unit=norm(n);if(!ground&&dot(unit,[e[0]-pts[0][0],e[1]-pts[0][1],e[2]-pts[0][2]])<-.05)return;
 let p=pts.map(viewPoint),clip=[],near=.25;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],av=a[2]>=near,bv=b[2]>=near;if(av)clip.push(a);if(av!==bv){const t=(near-a[2])/(b[2]-a[2]);clip.push([mix(a[0],b[0],t),mix(a[1],b[1],t),near])}}
 if(clip.length<3)return;const z=clip.reduce((a,b)=>a+b[2],0)/clip.length;
 const scr=clip.map(v=>[soft.w/2+v[0]/v[2]*soft.focal,soft.h/2-v[1]/v[2]*soft.focal]);
 if(scr.every(v=>v[0]<0)||scr.every(v=>v[0]>soft.w)||scr.every(v=>v[1]<0)||scr.every(v=>v[1]>soft.h))return;
 const light=.65+Math.max(0,dot(unit,[-.51,.77,-.39]))*.43,f=clamp((z-110)/300,0,.74);
 const color=c(col).map((v,i)=>Math.round(255*clamp(mix(v*light*soft.day,soft.fog[i],f),0,1)));
 (ground?soft.ground:soft.faces).push({scr,depth:z,level,fill:'rgb('+color.join(',')+')'});
}
function softwareDraw(m,x,y,z,yaw,sx,sy,sz){
 const cos=Math.cos(yaw),sin=Math.sin(yaw),xf=(p)=>[p[0]*sx*cos+p[2]*sz*sin+x,p[1]*sy+y+(m.staticWorld?terrainHeight(p[0],p[2]):0),-p[0]*sx*sin+p[2]*sz*cos+z],nf=(p)=>[p[0]*cos+p[2]*sin,p[1],-p[0]*sin+p[2]*cos];const isWorld=m===worldMesh||m.staticWorld;
 for(const o of m.shapes){
 if(o.kind==='tri'){softFace(o.p.map(xf),nf(o.n),o.col,isWorld&&o.p.every(p=>p[1]<.55),o.p[0][1]+y);continue}
 const center=xf([o.x,o.y+o.h/2,o.z]),distance=Math.hypot(center[0]-soft.e[0],center[2]-soft.e[2]),size=Math.max(o.w*sx,o.d*sz,o.h*sy),ground=isWorld&&o.y+o.h<.55&&o.w>.8&&o.d>.05;
 if(distance-size/2>320||(!ground&&size<2.4&&distance>65)||(!ground&&size<4.0&&distance>150))continue;
 const v=viewPoint(center);if(!ground&&(v[2]<-size||Math.abs(v[0])>Math.max(0,v[2])*soft.w/soft.h+size*2||Math.abs(v[1])>Math.max(0,v[2])*.8+size*2))continue;
 const add=(pts,n)=>softFace(pts.map(xf),nf(n),o.col,ground,o.y+o.h);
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
function softwareEnd(){soft.ground.sort((a,b)=>a.level-b.level||b.depth-a.depth);soft.faces.sort((a,b)=>b.depth-a.depth);for(const f of [...soft.ground,...soft.faces]){const p=f.scr;ctx3.fillStyle=f.fill;ctx3.beginPath();ctx3.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx3.lineTo(p[i][0],p[i][1]);ctx3.closePath();ctx3.fill();}}

let last=performance.now(),cameraPos=null,frame=0,adaptiveScale=1,frameAverage=1/45,qualityLast='';function render(now){const dt=Math.min(.14,(now-last)/1000);last=now;if(frame%20===0||paused||window.GKPhone?.isOpen())syncCityAudio();if(begun&&(paused||window.GKPhone?.isOpen())){requestAnimationFrame(render);return}const cfg=window.GKPSettings.get(),quality=window.GKPSettings.preset();if(cfg.quality!==qualityLast){qualityLast=cfg.quality;adaptiveScale=1;frameAverage=1/45}frameAverage=frameAverage*.94+dt*.06;if(cfg.adaptive&&frame%75===0&&begun){if(frameAverage>1/28)adaptiveScale=Math.max(.58,adaptiveScale-.08);else if(frameAverage<1/48)adaptiveScale=Math.min(1,adaptiveScale+.035)}if(!cfg.adaptive)adaptiveScale=1;if(begun&&!activeInterior&&!window.GKPSettings.isOpen())update(dt);if(cfg.clock==='day')gameTime=13*60;else if(cfg.clock==='night')gameTime=22*60;const ratio=software?Math.min(quality.scale,1000/Math.max(canvas.clientWidth,canvas.clientHeight)):Math.min((devicePixelRatio||1)*quality.scale*adaptiveScale,1.5),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;if(gl)gl.viewport(0,0,w,h)}
if(activeInterior){interiorFrame(now,dt,w,h,quality);return}
let aim,pos;
if(!begun){const a=now*.000045;pos=[-90+Math.sin(a)*16,44,-82+Math.cos(a)*12];aim=[0,4,0]}
else{const vehicle=!!player.car,mode=camMode,d=mode===2?24:mode===1?15:vehicle?9:6.5,high=mode===2?27:mode===1?8:vehicle?4.8:3.8;pos=[player.x-Math.sin(player.yaw)*d,high,player.z-Math.cos(player.yaw)*d];aim=[player.x+Math.sin(player.yaw)*(mode===2?2:5),vehicle?1.4:1.5,player.z+Math.cos(player.yaw)*(mode===2?2:5)]}
pos[1]+=terrainHeight(pos[0],pos[2]);aim[1]+=terrainHeight(aim[0],aim[2]);if(!cameraPos||!begun||Math.hypot(cameraPos[0]-pos[0],cameraPos[2]-pos[2])>45)cameraPos=pos;else cameraPos=cameraPos.map((p,i)=>mix(p,pos[i],Math.min(1,dt*7)));eye=cameraPos;vp=multiply(perspective(Math.PI/(begun?3:3.2),w/h,.18,780),look(eye,aim));
const angle=(gameTime/1440)*TAU-Math.PI/2,day=clamp((Math.sin(angle)+.16)*1.13,.10,1),weather=cfg.weather==='auto'?(Math.sin(elapsed*.0035)>0.82?'rain':Math.sin(elapsed*.0035)>.40?'cloudy':'clear'):cfg.weather,rain=weather==='rain'?1:weather==='cloudy'?.25:0,fog=[mix(.075,.68,day)*(1-rain*.18),mix(.105,.78,day)*(1-rain*.15),mix(.17,.85,day)*(1-rain*.12)];
$('rainOverlay').classList.toggle('raining',weather==='rain'&&quality.effects);
const sun=norm([Math.cos(angle),Math.max(.045,Math.sin(angle)),.45]);if(software)softwareBegin(eye,aim,fog,day,w,h);draw(worldMesh);for(const m of ensureChunks(eye[0],eye[2],software?Math.min(190,quality.view):quality.view,quality.detail)){draw(m);if(m.urban)draw(m.urban);if(gl){for(const o of m.props||[]){if(Math.hypot(o.x-eye[0],o.z-eye[2])<quality.view*.68&&visibleSphere(o.x,o.y+3,o.z,9)){if(o.mesh)draw(o.mesh,o.x,o.y,o.z,o.yaw,o.sx,o.sy,o.sz);else drawAsset(o.name,o.x,o.y,o.z,o.yaw,o.sx,o.sy,o.sz)}}if(day<.55)for(const l of m.lights||[]){if(Math.hypot(l.x-eye[0],l.z-eye[2])<120)draw(frontLight,l.x,6.17,l.z+.65,0,1.5,.7,1.4,0,4)}}}
const fpsEl=$('fpsHud');fpsEl.hidden=!cfg.fps;if(frame%20===0){fpsEl.textContent=Math.round(1/Math.max(.001,frameAverage))+' FPS · '+quality.label+(software?' · CPU':' · WebGL PBR');}

let drawnTraffic=0;for(const v of [...vehicles,...traffic]){if(Math.hypot(v.x-eye[0],v.z-eye[2])>quality.view*.82||(!vehicles.includes(v)&&drawnTraffic++>=quality.cars))continue;if(quality.detail===0)draw(shadow,v.x,.205,v.z,v.yaw,vehicleSpecs[v.model].width*.58,1,vehicleSpecs[v.model].len*.53);renderVehicle(v,quality,day,dt)}
let drawnPeople=0;for(const a of walkers){if(Math.hypot(a.x-eye[0],a.z-eye[2])>Math.min(160,quality.view*.48)||drawnPeople++>=quality.people)continue;draw(walkModel(a.model,Math.floor((elapsed*8+a.p*2)%8),quality.detail),a.x,.22,a.z,a.yaw,.93)}
drawWildlife(quality,dt);
// Animated train follows the connected mapped rail corridor (or stylized fallback).
for(let k=0;k<5;k++){const pos=trainPosition(-k*13);if(pos&&Math.hypot(pos.x-eye[0],pos.z-eye[2])<quality.view)draw(trainCoach,pos.x,.19,pos.z,pos.yaw)}
for(const c of crossings){if(Math.hypot(c.x-eye[0],c.z-eye[2])>quality.view*.7)continue;if(activeTrain&&Math.hypot(c.x-activeTrain.x,c.z-activeTrain.z)<45)draw(crossingBarrier,c.x,.25,c.z,0)}

if(!player.car){draw(shadow,player.x,.21,player.z,player.yaw,.5,1,.38);let jump=elapsed-jumpAt;const speed=Math.abs(player.speed);const i=jump<1.15?24+Math.min(7,Math.floor(jump/1.15*8)):speed>4.5?16+Math.floor(elapsed*12)%8:speed>.15?6+Math.floor(elapsed*10)%10:Math.floor(elapsed*3)%6;draw(avatarMesh(i)||(speed>.15?walkModel(0,Math.floor(elapsed*(speed>4.5?13:8))%8,quality.detail):peopleModels[0]),player.x,.22,player.z,player.yaw)}
const t=navTarget();if(t){draw(markerMesh,t.x,.23,t.z,0,1+Math.sin(now*.003)*.07);const p=project(t.x,3.3,t.z);const mk=$('worldMarker');mk.style.display=begun&&p?.visible?'block':'none';if(p){mk.style.left=p.x+'px';mk.style.top=p.y+'px'}}else $('worldMarker').style.display='none';
for(let i=0;i<landmarks.length;i++){const l=landmarks[i],p=project(l.x,l.y,l.z),el=lmDivs[i];el.style.display=begun&&p?.visible&&dist(l.x,l.z)<125?'block':'none';if(p){el.style.left=p.x+'px';el.style.top=p.y+'px'}}
if(software)softwareEnd();else flush(w,h,aim,fog,day*(1-rain*.23),rain,sun,quality,now);if(pendingCapture){const cb=pendingCapture;pendingCapture=null;canvas.toBlob(cb,'image/png')}if(frame++%(GEO?6:3)===0)hud();requestAnimationFrame(render)}
window.GKGame={graphicsStats:()=>({renderer:software?'CPU':'WebGL PBR',instancing:!!instanceExt,models:assetManager?.stats(),chunks:chunks.size,roads:roads.length,registeredBuildings,namedBuildings,ecosystem:habitat?{mappedFootprints:habitat.buildingCount,utilitySpans:habitat.spanCount,scenery:[...chunks.values()].reduce((n,m)=>n+(m.ecosystem?.props.length||0),0),animalAnchors:[...chunks.values()].reduce((n,m)=>n+(m.ecosystem?.animals.length||0),0),animalsActive:liveAnimals.size,animalsVisible}:null,urbanChunks:[...chunks.values()].filter(m=>m.urban).length,urbanVertices:[...chunks.values()].reduce((n,m)=>n+(m.urban?.n||0),0)}),position:()=>({x:player.x,z:player.z,place:nearestPlace(player.x,player.z).id}),places:landmarks.map(({id,name,x,z})=>({id,name,x,z})),balance:()=>cash,addLocalCash:(amount)=>{if(Number.isFinite(amount)&&amount>=0&&amount<=1000){cash+=amount;save();updateMission()}},setWaypoint:(id)=>{const l=places[id];if(!l)return;waypoint={...l,label:l.name.toUpperCase()};gpsCache=null;updateMission();toast('GPS set • '+l.name)},capture:cb=>{if(typeof cb==='function'){pendingCapture=cb;return true}return false},cheat:code=>{const q=String(code).trim().toUpperCase();if(['GKP DAY','GKP NIGHT','GKP RAIN','GKP CLEAR'].includes(q)){const v=q.split(' ')[1].toLowerCase();window.GKPSettings.change(['day','night'].includes(v)?'clock':'weather',v);return 'Cheat activated: '+v}if(window.GKPhone?.isOnline())return 'Story cheats are disabled while signed in.';if(q==='GKP500'){cash+=500;save();updateMission();return '₹500 story credits added.'}if(q==='GKPTURBO'){cheatTurbo=!cheatTurbo;return 'Turbo '+(cheatTurbo?'enabled':'disabled')}if(q==='GKPHOME'){activeInterior=null;player.car=null;player.x=0;player.z=0;player.speed=0;save();return 'Returned to Mohaddipur.'}return 'Unknown cheat code.'},clearKeys,started:()=>begun,saveState:()=>({stage,phase,position:{x:player.x,z:player.z,yaw:player.yaw},visited:[...visited]})};
requestAnimationFrame(render);
})();
