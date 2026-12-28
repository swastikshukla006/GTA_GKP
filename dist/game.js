'use strict';
(() => {
const $ = id => document.getElementById(id), canvas=$('world');
const gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});
const software=!gl, ctx3=software?canvas.getContext('2d'):null, primitives=new WeakMap();
if(software&&!ctx3){$('error').classList.remove('hidden');return;}
function primitive(a,v){if(!primitives.has(a))primitives.set(a,[]);primitives.get(a).push(v);}
const VS=`attribute vec3 aPosition;attribute vec3 aNormal;attribute vec3 aColor;uniform mat4 uVP;uniform vec3 uTranslation;uniform vec2 uYaw;uniform vec3 uScale;uniform vec3 uEye;varying vec3 vColor;varying vec3 vNormal;varying vec3 vWorld;varying float vDistance;void main(){vec3 p=aPosition*uScale;vec3 n=aNormal;vec3 w=vec3(p.x*uYaw.x+p.z*uYaw.y,p.y,-p.x*uYaw.y+p.z*uYaw.x)+uTranslation;vNormal=normalize(vec3(n.x*uYaw.x+n.z*uYaw.y,n.y,-n.x*uYaw.y+n.z*uYaw.x));vColor=aColor;vWorld=w;vDistance=distance(w,uEye);gl_Position=uVP*vec4(w,1.);}`;
const FS=`precision mediump float;varying vec3 vColor;varying vec3 vNormal;varying vec3 vWorld;varying float vDistance;uniform vec3 uFog;uniform float uDay;uniform vec3 uSun;uniform vec3 uEye;uniform float uRain;uniform float uDetail;uniform float uView;float noise(vec2 v){return fract(sin(dot(mod(v,129.),vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 n=normalize(vNormal);float sun=max(dot(n,uSun),0.);float sky=.54+.17*n.y;float ambient=sky*(.22+.78*uDay);vec3 col=vColor*(ambient+sun*uDay*.57);col+=vColor*vec3(.08,.12,.22)*(1.-uDay);float flat=step(.85,n.y);float gray=1.-smoothstep(.035,.14,max(max(vColor.r,vColor.g),vColor.b)-min(min(vColor.r,vColor.g),vColor.b));float dark=1.-smoothstep(.33,.49,(vColor.r+vColor.g+vColor.b)/3.);float road=flat*gray*dark;if(uDetail>.5){float grain=noise(floor(vWorld.xz*19.+vWorld.y*11.));col*=1.+(grain-.5)*(.09+.13*road);float weathering=noise(floor(vWorld.xz*.56+vWorld.y*.65));col*=.95+.10*weathering;float viewSpec=pow(max(dot(reflect(-uSun,n),normalize(uEye-vWorld)),0.),18.);col+=vec3(.52,.59,.64)*viewSpec*(.07+road*uRain*.52+uDetail*.025)*uDay;}col*=1.-road*uRain*.27;float pale=step(.74,vColor.r)*step(.69,vColor.g)*step(.53,vColor.b);col+=vColor*pale*(1.-uDay)*.32;float fog=smoothstep(uView*.32,uView*1.08,vDistance);fog=clamp(fog+uRain*smoothstep(30.,uView,vDistance)*.14,0.,1.);vec3 exposed=max(col,vec3(0.))*1.13;vec3 filmic=clamp((exposed*(2.51*exposed+.03))/(exposed*(2.43*exposed+.59)+.14),0.,1.);col=mix(col,filmic,.45+uDetail*.08);gl_FragColor=vec4(mix(col,uFog,fog),1.);}`;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let pg,A,U={};if(gl){pg=gl.createProgram();gl.attachShader(pg,shader(gl.VERTEX_SHADER,VS));gl.attachShader(pg,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);
A={p:gl.getAttribLocation(pg,'aPosition'),n:gl.getAttribLocation(pg,'aNormal'),c:gl.getAttribLocation(pg,'aColor')};for(const k of ['VP','Translation','Yaw','Scale','Eye','Fog','Day','Sun','Rain','Detail','View'])U[k]=gl.getUniformLocation(pg,'u'+k);
gl.enable(gl.DEPTH_TEST);gl.clearDepth(1);}
let seed=1847;function rng(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}const pick=a=>a[Math.floor(rng()*a.length)], clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
function rgb(h){h=h.replace('#','');return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]}
const colors=new Map();function c(v){if(Array.isArray(v))return v;if(!colors.has(v))colors.set(v,rgb(v));return colors.get(v)}
function tri(a,p,q,r,n,col){if(software){primitive(a,{kind:'tri',p:[p,q,r],n,col});return;}col=c(col);for(const v of [p,q,r])a.push(...v,...n,...col)}
function quad(a,p,q,r,s,n,col){tri(a,p,q,r,n,col);tri(a,p,r,s,n,col)}
function box(a,x,y,z,w,h,d,col){if(software){primitive(a,{kind:'box',x,y,z,w,h,d,col});return;}const l=x-w/2,r=x+w/2,b=y,t=y+h,f=z+d/2,k=z-d/2;quad(a,[l,b,f],[r,b,f],[r,t,f],[l,t,f],[0,0,1],col);quad(a,[r,b,k],[l,b,k],[l,t,k],[r,t,k],[0,0,-1],col);quad(a,[l,b,k],[l,b,f],[l,t,f],[l,t,k],[-1,0,0],col);quad(a,[r,b,f],[r,b,k],[r,t,k],[r,t,f],[1,0,0],col);quad(a,[l,t,f],[r,t,f],[r,t,k],[l,t,k],[0,1,0],col);quad(a,[l,b,k],[r,b,k],[r,b,f],[l,b,f],[0,-1,0],col)}
function cylinder(a,x,y,z,r,h,col,sides=10,r2=r){if(software){primitive(a,{kind:'cyl',x,y,z,r,h,r2,col,w:r*2,d:r*2});return;}for(let i=0;i<sides;i++){const a1=i*TAU/sides,a2=(i+1)*TAU/sides,p=[x+Math.cos(a1)*r,y,z+Math.sin(a1)*r],q=[x+Math.cos(a2)*r,y,z+Math.sin(a2)*r],r1=[x+Math.cos(a2)*r2,y+h,z+Math.sin(a2)*r2],s=[x+Math.cos(a1)*r2,y+h,z+Math.sin(a1)*r2];quad(a,p,q,r1,s,[Math.cos((a1+a2)/2),.15,Math.sin((a1+a2)/2)],col);tri(a,[x,y+h,z],s,r1,[0,1,0],col)}}
function roof(a,x,y,z,w,d,h,col){if(software){primitive(a,{kind:'roof',x,y,z,w,d,h,col});return;}const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2;quad(a,[l,y,f],[r,y,f],[r,y+h,z],[l,y+h,z],[0,.8,.6],col);quad(a,[r,y,b],[l,y,b],[l,y+h,z],[r,y+h,z],[0,.8,-.6],col);tri(a,[l,y,b],[l,y,f],[l,y+h,z],[-1,0,0],col);tri(a,[r,y,f],[r,y,b],[r,y+h,z],[1,0,0],col)}
function mesh(a,terrain=false){if(software)return {shapes:primitives.get(a)||[]};const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);if(terrain&&GEO?.dem)for(let i=0;i<a.length;i+=9)a[i+1]+=terrainHeight(a[i],a[i+2]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return {b,n:a.length/9}}
function draw(m,x=0,y=0,z=0,yaw=0,sx=1,sy=sx,sz=sx){if(!m.staticWorld)y+=terrainHeight(x,z);if(software){softwareDraw(m,x,y,z,yaw,sx,sy,sz);return;}gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(const [k,off] of [['p',0],['n',12],['c',24]]){gl.enableVertexAttribArray(A[k]);gl.vertexAttribPointer(A[k],3,gl.FLOAT,false,36,off)}gl.uniform3f(U.Translation,x,y,z);gl.uniform2f(U.Yaw,Math.cos(yaw),Math.sin(yaw));gl.uniform3f(U.Scale,sx,sy,sz);gl.drawArrays(gl.TRIANGLES,0,m.n)}
function norm(a){const l=Math.hypot(...a)||1;return a.map(x=>x/l)}function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function look(eye,target){const z=norm(eye.map((v,i)=>v-target[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function perspective(fov,a,n,f){const k=1/Math.tan(fov/2);return new Float32Array([k/a,0,0,0,0,k,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
function multiply(a,b){const r=new Float32Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[col*4+row]+=a[k*4+row]*b[col*4+k];return r}
let vp,eye=[0,0,0];
const GEO=window.GU_GEO;if(GEO?.roads?.length){const credit=document.createElement('a');credit.href='https://www.openstreetmap.org/copyright';credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent='© OpenStreetMap contributors';credit.className='map-source-credit';document.body.append(credit)}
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
let world=[],obstacles=[],activeObstacles=obstacles;
const roads=[],nodes=new Map(),roadBuckets=new Map(),chunks=new Map(),obstacleBuckets=new Map();
function chunkKey(i,j){return i+','+j}
function bucketAt(x,z){return chunkKey(Math.floor(x/CHUNK),Math.floor(z/CHUNK))}
function nearbyBuckets(x,z,range){const out=[];for(let i=Math.floor((x-range)/CHUNK);i<=Math.floor((x+range)/CHUNK);i++)for(let j=Math.floor((z-range)/CHUNK);j<=Math.floor((z+range)/CHUNK);j++)out.push(chunkKey(i,j));return out}
function node(p){const key=p.id||'n'+Math.round(p.x*10)+','+Math.round(p.z*10);if(!nodes.has(key))nodes.set(key,{...p,key,edges:[]});return nodes.get(key)}
function addRoad(a,b,width,name,major=false){if(!a||!b)return;const len=Math.hypot(b.x-a.x,b.z-a.z);if(len<(GEO?.roads?.length ? .15 : 5))return;
 // Preserve the lake, with connecting streets skirting the water rather than cutting through it.
 if([0,.2,.4,.6,.8,1].some(t=>water(mix(a.x,b.x,t),mix(a.z,b.z,t))))return;
 if(Math.hypot(a.x,a.z)>bounds+10||Math.hypot(b.x,b.z)>bounds+10)return;
 a=node(a);b=node(b);const r={a,b,len,width,name,major,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len};
 roads.push(r);a.edges.push(r);b.edges.push(r);
 // Split long roads into spatial buckets for renderer and collision queries.
 const steps=Math.ceil(len/(CHUNK*.65));for(let i=0;i<steps;i++){const p={x:mix(a.x,b.x,(i+.5)/steps),z:mix(a.z,b.z,(i+.5)/steps)};for(const k of nearbyBuckets(p.x,p.z,CHUNK*.48)){if(!roadBuckets.has(k))roadBuckets.set(k,new Set());roadBuckets.get(k).add(r)}}
}
if(!GEO?.roads?.length){for(const [name,...ids] of CITY.roads){for(let i=1;i<ids.length;i++)addRoad(places[ids[i-1]],places[ids[i]],i===1?17:15,name,true)}
// Jittered local-street graph connects the areas between public geographic anchors.
const lattice=new Map();const grid=140;for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){const x=i*grid+Math.sin(i*7+j*2.7)*22,z=j*grid+Math.sin(j*8+i*3.1)*19;if(Math.hypot(x,z)<bounds-8&&!water(x,z)){const p=node({x,z,id:'grid:'+i+','+j});lattice.set(i+','+j,p)}}
for(const [k,a] of lattice){const [i,j]=k.split(',').map(Number);for(const b of [lattice.get((i+1)+','+j),lattice.get(i+','+(j+1))])if(b)addRoad(a,b,Math.hypot(a.x+200,a.z)<700?9.5:7.5,'Local street')}
for(const l of landmarks){let nearest=[...lattice.values()].sort((a,b)=>Math.hypot(a.x-l.x,a.z-l.z)-Math.hypot(b.x-l.x,b.z-l.z));for(const p of nearest.slice(0,3)){addRoad(l,p,10,'Neighborhood connector');if(node(l).edges.length>=4)break}}
}else{
for(const [name,width,major,poly] of GEO.roads)for(let i=1;i<poly.length;i++){const a={x:poly[i-1][0],z:poly[i-1][1]},b={x:poly[i][0],z:poly[i][1]};addRoad(a,b,width,name,major)}
const realNodes=[...nodes.values()];for(const l of landmarks){let closest=null,d=Infinity;for(const n of realNodes){const v=Math.hypot(n.x-l.x,n.z-l.z);if(v<d){closest=n;d=v}}if(closest&&d<100)addRoad(l,closest,3,'Landmark access')}
}
function roadNear(x,z){let list=roadBuckets.get(bucketAt(x,z));let best=null,d=Infinity;if(list)for(const r of list){const v=roadDistance(x,z,r)-r.width/2;if(v<d){d=v;best=r}}return {r:best,d}}
const districtColors={market:'#d8b995',district:'#c1b5a2',hospital:'#e2ddd0',campus:'#d5bd92',park:'#85a16b',forest:'#638656',zoo:'#83a365',terminal:'#b6bba9'};
function nearestPlace(x,z){let answer=landmarks[0],d=Infinity;for(const l of landmarks){const dd=(l.x-x)**2+(l.z-z)**2;if(dd<d){d=dd;answer=l}}return answer}
function strip(a,b,width,y,col){const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,px=-dz/len*width/2,pz=dx/len*width/2;quad(world,[a.x+px,y,a.z+pz],[b.x+px,y,b.z+pz],[b.x-px,y,b.z-pz],[a.x-px,y,a.z-pz],[0,1,0],col)}
function roadSection(r,from,to){const a={x:r.a.x+r.dx*from,z:r.a.z+r.dz*from},b={x:r.a.x+r.dx*to,z:r.a.z+r.dz*to};strip(a,b,r.width+2.8,.09,'#c6bc9e');strip(a,b,r.width,.12,r.major?'#465357':'#586061');if(r.major){for(const side of [-1,1]){const off=side*(r.width/2-.28);strip({x:a.x-r.dz*off,z:a.z+r.dx*off},{x:b.x-r.dz*off,z:b.z+r.dx*off},.10,.145,'#c9c5b3');}for(let t=Math.ceil(from/12)*12;t+5<to;t+=12){strip({x:r.a.x+r.dx*t,z:r.a.z+r.dz*t},{x:r.a.x+r.dx*(t+5),z:r.a.z+r.dz*(t+5)},.18,.14,'#e9dbb6')}}}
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

function splitRoadGeometry(i,j){const lowX=i*CHUNK,lowZ=j*CHUNK,highX=lowX+CHUNK,highZ=lowZ+CHUNK;const k=chunkKey(i,j);const list=roadBuckets.get(k);if(!list)return;
 for(const r of list){ // render each road in contiguous 50-unit pieces, assigning each to one chunk.
 for(let a=0;a<r.len;a+=50){const b=Math.min(r.len,a+50),mx=r.a.x+r.dx*(a+b)/2,mz=r.a.z+r.dz*(a+b)/2;if(mx>=lowX&&mx<highX&&mz>=lowZ&&mz<highZ){roadSection(r,a,b);if(r.major&&rng()>.38){const lx=mx-r.dz*(r.width/2+1.7),lz=mz+r.dx*(r.width/2+1.7);if(roadNear(lx,lz).d>.5){lamp(lx,lz);if(rng()>.67){const ox=lx+r.dx*3,oz=lz+r.dz*3;cylinder(world,ox,.1,oz,.14,7.2,'#777d77',6);box(world,ox,6.7,oz,1.25,.12,.15,'#6b706a');for(const side of [-1,1])box(world,ox+side*.45,6.83,oz,.15,.22,.15,'#4b5555');}}}}}}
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
if(GEO){for(const [h,points] of GEO.buildings||[]){const poly=points.map(([x,z])=>({x,z}));const cx=poly.reduce((a,p)=>a+p.x,0)/poly.length,cz=poly.reduce((a,p)=>a+p.z,0)/poly.length,k=bucketAt(cx,cz);if(!mappedBuildings.has(k))mappedBuildings.set(k,[]);mappedBuildings.get(k).push({h,poly,cx,cz})}
for(const [kind,points] of GEO.landcover||[]){const poly=points.map(([x,z])=>({x,z})),cx=poly.reduce((a,p)=>a+p.x,0)/poly.length,cz=poly.reduce((a,p)=>a+p.z,0)/poly.length,k=bucketAt(cx,cz);if(!mappedCover.has(k))mappedCover.set(k,[]);mappedCover.get(k).push({kind,poly})}}
function polygonTriangles(poly){let ids=poly.map((_,i)=>i),out=[];const sign=poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.z-q.x*p.z},0)>=0?1:-1;
const orient=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
for(let guard=0;ids.length>2&&guard<poly.length*poly.length;guard++){let clipped=false;for(let j=0;j<ids.length;j++){const a=ids[(j+ids.length-1)%ids.length],b=ids[j],c=ids[(j+1)%ids.length],p=poly[a],q=poly[b],r=poly[c];if(orient(p,q,r)*sign<=1e-9)continue;if(ids.some(i=>i!==a&&i!==b&&i!==c&&orient(p,q,poly[i])*sign>=0&&orient(q,r,poly[i])*sign>=0&&orient(r,p,poly[i])*sign>=0))continue;out.push([p,q,r]);ids.splice(j,1);clipped=true;break}if(!clipped)break}return out}
function footprint(b){const height=b.h,poly=b.poly,col=pick(facades);for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],d=Math.hypot(q.x-p.x,q.z-p.z)||1;quad(world,[p.x,.2,p.z],[q.x,.2,q.z],[q.x,height,q.z],[p.x,height,p.z],[(q.z-p.z)/d,0,(p.x-q.x)/d],col)}for(const [p,q,r] of polygonTriangles(poly))tri(world,[p.x,height,p.z],[q.x,height,q.z],[r.x,height,r.z],[0,1,0],'#b2ada0');const xs=poly.map(p=>p.x),zs=poly.map(p=>p.z);obstacle(b.cx,b.cz,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))}
function makeChunk(i,j){const key=chunkKey(i,j);if(chunks.has(key))return chunks.get(key);const oldSeed=seed;seed=(1847+Math.imul(i+53,99173)+Math.imul(j+71,131921))>>>0;world=[];activeObstacles=[];
 const x=i*CHUNK+CHUNK/2,z=j*CHUNK+CHUNK/2;
 const area=Math.hypot(x+260,z-40),dense=area<780,mid=area<1120;
 const terrainColor=area<720?'#bcaf8d':area<1050?'#a7ac79':'#8fa36b';
if(GEO?.dem){for(let a=i*CHUNK;a<(i+1)*CHUNK;a+=20)for(let b=j*CHUNK;b<(j+1)*CHUNK;b+=20)quad(world,[a,.005,b],[a+20,.005,b],[a+20,.005,b+20],[a,.005,b+20],[0,1,0],terrainColor)}else box(world,x,.001,z,CHUNK,.006,CHUNK,terrainColor);
for(const v of mappedCover.get(key)||[]){const col=['water','wetland'].includes(v.kind)?'#568d98':['wood','forest','scrub'].includes(v.kind)?'#668b50':'#92a968';for(const [a,b,c] of polygonTriangles(v.poly))tri(world,[a.x,.055,a.z],[b.x,.055,b.z],[c.x,.055,c.z],[0,1,0],col)}
for(const b of mappedBuildings.get(key)||[])footprint(b);
 splitRoadGeometry(i,j);railSection(i,j);for(const c of crossings)if(bucketAt(c.x,c.z)===key){for(const dx of [-3,3]){cylinder(world,c.x+dx,.1,c.z,.14,3.7,"#3d4141",8);box(world,c.x+dx,3.3,c.z,.8,.5,.4,"#dedbd1");box(world,c.x+dx,3.37,c.z+.25,.38,.31,.06,"#b03f2e")}}
 // A curated landmark model when its anchor sits in this terrain chunk.
 if(!GEO?.buildings?.length)for(const l of landmarks)if(Math.floor(l.x/CHUNK)===i&&Math.floor(l.z/CHUNK)===j)placeModel(l);
 // Populate blocks with shops, homes, rooftop tanks, roadside vendors, trees and farmland.
 const n=GEO?.buildings?.length?0:dense?36:mid?23:13;for(let t=0;t<n;t++){const bx=i*CHUNK+8+rng()*(CHUNK-16),bz=j*CHUNK+8+rng()*(CHUNK-16);if(Math.hypot(bx,bz)>bounds-5||water(bx,bz))continue;
 const near=roadNear(bx,bz),p=nearestPlace(bx,bz),d=Math.hypot(bx-p.x,bz-p.z);
 if(d<38&&p.kind!=='district'&&p.kind!=='junction')continue;
 const w=6+rng()*(dense?13:8),dd=5+rng()*(dense?12:8);
 if((dense||mid||rng()>.72)&&near.d>Math.hypot(w,dd)/2+2 && near.d<(dense?44:25) && !activeObstacles.some(o=>Math.abs(o.x-bx)<(o.w+w)/2+2&&Math.abs(o.z-bz)<(o.d+dd)/2+2)){
 const h=3+Math.floor(rng()*(dense?4:2))*3;box(world,bx,.04,bz,w+2,.04,dd+2,'#c6b99b');building(bx,bz,w,dd,h,dense&&near.d<15,pick(facades));
 }else if(near.d>2&&rng()<.5)tree(bx,bz,.62+rng()*.65)
 }
 if(!GEO?.buildings?.length&&(dense||mid)){const list=roadBuckets.get(key)||[];let made=0;for(const r of list){if(!r.major)continue;for(let d=14;d<r.len-15;d+=24){const mx=r.a.x+r.dx*d,mz=r.a.z+r.dz*d;if(mx<i*CHUNK+5||mx>i*CHUNK+CHUNK-5||mz<j*CHUNK+5||mz>j*CHUNK+CHUNK-5)continue;for(const side of [-1,1]){if(made>=(dense?21:10))break;const off=r.width/2+8.8,x0=mx-r.dz*side*off,z0=mz+r.dx*side*off,w=7+rng()*4,dd=6+rng()*6;if(water(x0,z0)||roadNear(x0,z0).d<Math.hypot(w,dd)/2+1||Math.hypot(x0,z0)>bounds-8||landmarks.some(l=>l.kind!=='district'&&l.kind!=='junction'&&Math.hypot(x0-l.x,z0-l.z)<22)||activeObstacles.some(o=>Math.abs(o.x-x0)<(o.w+w)/2+2&&Math.abs(o.z-z0)<(o.d+dd)/2+2))continue;building(x0,z0,w,dd,6+Math.floor(rng()*3)*3,true);made++;}}}}
 if(!dense){for(let k=0;k<6;k++){const tx=i*CHUNK+20+rng()*(CHUNK-40),tz=j*CHUNK+20+rng()*(CHUNK-40);if(!water(tx,tz)&&roadNear(tx,tz).d>18&&Math.hypot(tx,tz)<bounds){box(world,tx,.01,tz,16+rng()*15,.02,14+rng()*22,pick(['#a4b171','#879d5b','#c4b27c','#a5b47f']));for(let row=-5;row<=5;row+=5)box(world,tx+row,.04,tz,.10,.012,12,'#6e8d50')}}}
 // Make Mohaddipur feel inhabited right from the start.
 if(!GEO&&i===0&&j===0){for(let k=0;k<3;k++)stall(12+k*4,12);for(let k=0;k<4;k++)tree(12+k*6,26,.85)}
 const m=mesh(world,true);m.staticWorld=true;chunks.set(key,m);obstacleBuckets.set(key,activeObstacles);if(chunks.size>110){const first=chunks.keys().next().value,old=chunks.get(first);if(gl&&old.b)gl.deleteBuffer(old.b);chunks.delete(first);obstacleBuckets.delete(first);}activeObstacles=obstacles;world=[];seed=oldSeed;return m;
}
function ensureChunks(x,z,dist=250){const list=[];for(let i=Math.floor((x-dist)/CHUNK);i<=Math.floor((x+dist)/CHUNK);i++)for(let j=Math.floor((z-dist)/CHUNK);j<=Math.floor((z+dist)/CHUNK);j++){const cx=i*CHUNK+CHUNK/2,cz=j*CHUNK+CHUNK/2;if(Math.hypot(cx,cz)>bounds+CHUNK||Math.hypot(cx-x,cz-z)>dist+CHUNK*.72)continue;list.push(makeChunk(i,j))}return list}
function worldBlocked(x,z,r){if(Math.hypot(x,z)>bounds-r||water(x,z))return true;for(const k of nearbyBuckets(x,z,35)){const b=obstacleBuckets.get(k)||[];if(b.some(o=>Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r))return true}return false}

const facades=['#d3b58d','#c1c0b1','#d5c4a7','#d0a67f','#c6bcb0','#a8b9ae','#c2a68e','#b8ab97'];
const shops=['#496b75','#84534a','#a56a3e','#536e58','#9a7453'];
function obstacle(x,z,w,d){activeObstacles.push({x,z,w,d})}
function tree(x,z,s=1){cylinder(world,x,.15,z,.28*s,4.5*s,'#77654d',7,.20*s);for(let i=0;i<3;i++){const ang=i*TAU/3;const col=['#577a40','#66884c','#789450'][i];cylinder(world,x+Math.cos(ang)*1.1*s,2.8*s,z+Math.sin(ang)*1.1*s,1.8*s,2.6*s,col,7,.5*s)}cylinder(world,x,4*s,z,2*s,2.5*s,'#668d4d',8,.25*s)}
function lamp(x,z){cylinder(world,x,.1,z,.13,6.4,'#6d7772',6);box(world,x,.1+6.1,z,.35,.23,1.8,'#626d69');box(world,x,6.15,z+.75,.62,.18,.52,'#e5daba')}
function bench(x,z){box(world,x,.18,z,2.2,.75,.62,'#805b3f');box(world,x,.91,z-.25,2.2,.65,.18,'#9b7751');box(world,x-.75,.05,z,.22,.33,.6,'#655b50');box(world,x+.75,.05,z,.22,.33,.6,'#655b50')}
function building(x,z,w,d,h,shop=false,col=pick(facades)){const base=.2;box(world,x,base,z,w,h,d,col);obstacle(x,z,w,d);box(world,x,base+h,z,w+.5,.35,d+.5,'#a59d8b');box(world,x,base+h+.35,z,w+.2,.15,d+.2,'#d5c9b3');const floors=Math.floor(h/3);const nx=Math.max(2,Math.floor(w/3.4)),nz=Math.max(2,Math.floor(d/3.8));for(let f=0;f<floors;f++){const yy=base+1.15+f*3;for(let i=0;i<nx;i++){const xx=x-w/2+(i+.5)*w/nx;for(const side of [-1,1]){const zz=z+side*(d/2+.025);box(world,xx,yy,zz,1.45,1.22,.07, f===0&&shop?'#48575e':'#536e77');box(world,xx,yy-.07,zz+side*.065,1.65,.09,.17,'#ded4bd');box(world,xx,yy,zz+side*.045,.07,1.22,.06,'#bdc8c9')}}for(let i=0;i<nz;i++){const zz=z-d/2+(i+.5)*d/nz;for(const side of [-1,1])box(world,x+side*(w/2+.035),yy,zz,.07,1.18,1.4,'#58737a')}if(f===1||f===3)box(world,x,yy-.35,z,w+.15,.17,d+.15,'#b5ac99')}
if(shop){for(let i=0;i<Math.floor(w/4);i++){const xx=x-w/2+2+i*4;box(world,xx,.2,z+d/2+.06,3.6,2.9,.12,'#4c5553');box(world,xx,3.0,z+d/2+.6,3.75,.35,1.8,pick(shops));box(world,xx,3.4,z+d/2+.12,3.6,.86,.16,pick(shops));box(world,xx,.25,z+d/2+1.3,2.5,.15,1.5,'#bfb6a2')}}
if(rng()>.58){box(world,x+w*.22,base+h+.45,z,2.2,1.6,2.5,'#98998a');cylinder(world,x-w*.19,base+h+.45,z,1.1,1.45,'#4e5960',10)}
}
function stall(x,z){box(world,x,.23,z,3.2,1.05,1.9,'#ac8154');for(const dx of [-1.4,1.4])for(const dz of [-.8,.8])box(world,x+dx,.2,z+dz,.1,3,.1,'#695f52');box(world,x,3.1,z,3.7,.2,2.3,pick(['#b95c43','#d6b85b','#618682']));for(let i=0;i<4;i++)box(world,x-1.1+i*.7,1.29,z,.45,.35,.6,pick(['#ae6f3b','#ca9a46','#7d8e4c']))}

function carMesh(color,kind='car'){const a=[];let w=2.05,d=4.1;if(kind==='auto'){w=1.75;d=3.0}const body=kind==='auto'?'#d8ad43':color;box(a,0,.2,0,w,.68,d,body);box(a,0,.88,.12,w*.85,.36,d*.57,body);box(a,0,1.22,.08,w*.76,.52,d*.49,'#41616a');box(a,0,1.74,.08,w*.85,.12,d*.53,kind==='auto'?'#346b50':body);if(kind==='auto')box(a,0,.95,-.64,w*.88,.9,1.1,'#386c51');for(const side of [-1,1]){for(const z of [-d*.34,d*.34]){box(a,side*w*.48,.12,z,.38,.65,.73,'#262c2e');box(a,side*w*.57,.24,z,.06,.37,.39,'#939b96')}box(a,side*w*.32,.53,d*.508,.42,.25,.07,'#eae2b2');box(a,side*w*.32,.48,-d*.508,.42,.20,.07,'#a13f30');box(a,side*w*.49,1.24,.37,.08,.46,.08,'#a1b4b7');box(a,side*w*.55,1.18,.8,.2,.13,.25,body)}box(a,0,.3,d*.51,w*.8,.13,.1,'#58605e');box(a,0,.3,-d*.51,w*.8,.13,.1,'#58605e');box(a,0,.53,-d*.51,.66,.21,.075,'#f1e9ce');return mesh(a)}
function bikeMesh(){const a=[];for(const z of [-.9,.94]){box(a,0,.12,z,.25,.7,.55,'#292d30');box(a,0,.28,z,.28,.37,.33,'#8f9a9c')}box(a,0,.57,.16,.7,.42,1.75,'#c8453c');box(a,0,.99,-.1,.62,.16,.95,'#303336');box(a,0,1.03,.75,.67,.36,.33,'#b33c32');box(a,0,1.29,.82,.86,.10,.12,'#383d3c');box(a,0,1.08,.96,.4,.25,.09,'#f5e9c7');return mesh(a)}
function heavyMesh(kind){const a=[],bus=kind==='bus',electric=kind==='electric',w=electric?1.7:2.5,d=electric?3.1:bus?7.5:5.6,color=bus?'#d1ba72':electric?'#4c946e':'#b36e4e';box(a,0,.22,0,w,.7,d,color);if(electric){box(a,0,.91,-.3,w*.94,.25,d*.7,'#ded8b4');for(const x of [-.72,.72])for(const z of [-1.2,1.2])box(a,x,.8,z,.09,1.1,.1,'#687e76');box(a,0,1.88,0,w, .13,d*.95,'#337650');box(a,0,1.1,1.1,w*.9,.5,.12,'#729ba0')}else if(bus){box(a,0,.92,0,w,1.65,d,color);box(a,0,2.58,0,w+.1,.17,d+.1,'#b9b5a4');for(let k=-3;k<=3;k++)for(const side of [-1,1])box(a,side*w/2,1.56,k*.90,.04,.75,.68,'#476a77');box(a,0,1.38,d/2+.03,w*.84,.92,.08,'#416572')}else{box(a,0,.92,1.45,w,1.18,2.25,color);box(a,0,1.45,2.59,w*.83,.57,.07,'#456b75');box(a,0,.92,-1.3,w*.9,1.5,2.8,'#979c8b')}
 for(const side of [-1,1])for(const k of [-.32,.32]){box(a,side*w*.48,.12,k*d,.38,.78,.8,'#252a2e');box(a,side*w*.57,.3,k*d,.05,.38,.40,'#9ca39d')}for(const side of [-1,1]){box(a,side*w*.35,.52,d/2+.03,.45,.25,.06,'#f0dfb2');box(a,side*w*.35,.55,-d/2-.03,.38,.19,.06,'#a73e30')}return mesh(a)}
function trainModel(){const a=[];box(a,0,.35,0,3.0,2.6,12.3,'#557f9a');box(a,0,2.95,0,3.1,.3,12.3,'#c5c0ac');box(a,0,.72,0,3.03,.43,12.3,'#e4d6af');for(let i=-5;i<=5;i++)for(const x of [-1.51,1.51])box(a,x,1.58,i,.06,.76,.68,'#b9d2cf');for(const x of [-1.05,1.05])for(const z of [-4.4,4.4])box(a,x,.14,z,.38,.6,1.0,'#333939');return mesh(a)}
const trainCoach=trainModel();const crossingParts=[];box(crossingParts,0,1.1,0,7,.15,.2,'#f2e5d6');for(let i=-3;i<=3;i+=2)box(crossingParts,i,1.11,0,.8,.16,.21,'#b34134');const crossingBarrier=mesh(crossingParts);
const carModels=[carMesh('#b85b42'),carMesh('#d1d8d5'),carMesh('#506e87'),carMesh('#898d79'),carMesh('#e0a34e'),carMesh('#d6c6a6','auto'),bikeMesh(),heavyMesh('bus'),heavyMesh('truck'),heavyMesh('electric')];
function personMesh(shirt){const a=[];box(a,-.17,0,0,.26,.78,.28,'#333f4d');box(a,.17,0,0,.26,.78,.28,'#333f4d');box(a,-.17,0,.10,.27,.16,.43,'#222a2c');box(a,.17,0,.10,.27,.16,.43,'#222a2c');box(a,0,.77,0,.65,.67,.35,shirt);box(a,-.42,.81,0,.18,.62,.22,shirt);box(a,.42,.81,0,.18,.62,.22,shirt);box(a,-.42,.68,0,.18,.20,.21,'#bd8966');box(a,.42,.68,0,.18,.20,.21,'#bd8966');box(a,0,1.43,0,.37,.38,.34,'#c99571');box(a,0,1.76,-.015,.39,.12,.38,'#262e30');box(a,0,1.55,.175,.24,.035,.015,'#6c5143');return mesh(a)}
const peopleModels=['#557d86','#b05d41','#d6c6ab','#78885b','#c6a35a','#535866'].map(personMesh);
const markerData=[];for(let i=0;i<36;i++){const t=i*TAU/36,v=(i+1)*TAU/36;quad(markerData,[Math.cos(t)*2.6,.02,Math.sin(t)*2.6],[Math.cos(v)*2.6,.02,Math.sin(v)*2.6],[Math.cos(v)*2.35,.02,Math.sin(v)*2.35],[Math.cos(t)*2.35,.02,Math.sin(t)*2.35],[0,1,0],'#ffcf6a')}const markerMesh=mesh(markerData);
const shadowData=[];cylinder(shadowData,0,0,0,1,.012,'#424b48',16);const shadow=mesh(shadowData);
const carKinds=['Sedan','Hatchback','SUV','Car','Taxi','Auto-rickshaw','Scooter','City Bus','Mini Truck','E-rickshaw'];
const vehicles=[{x:3,z:2,yaw:-Math.PI/2,model:0,speed:0,kind:'Sedan'},{x:-3,z:-5,yaw:-Math.PI/2,model:6,speed:0,kind:'Scooter'}];
for(let i=0;i<landmarks.length;i++){const l=landmarks[i];if(l.id==='moh')continue;const n=node(l),r=n.edges[0];if(!r)continue;const d=r.a.key===n.key?1:-1;const x=l.x+r.dx*d*7+r.dz*3,z=l.z+r.dz*d*7-r.dx*3;if(!water(x,z))vehicles.push({x,z,yaw:Math.atan2(r.dx*d,r.dz*d),model:i%carModels.length,speed:0,kind:carKinds[i%carModels.length]})}
const traffic=[],walkers=[];
function randomRoadNear(x,z,maxD=220){const nearby=new Set();for(const k of nearbyBuckets(x,z,maxD))for(const r of roadBuckets.get(k)||[])nearby.add(r);const options=[...nearby].filter(r=>roadDistance(x,z,r)<maxD);return options.length?options[Math.floor(rng()*options.length)]:roads[Math.floor(rng()*roads.length)]}
function initMover(x,z,walker=false){const r=randomRoadNear(x,z,walker?145:260),dir=rng()>.5?1:-1,p=rng()*r.len;return {r,dir,p,x:0,z:0,yaw:0,model:Math.floor(rng()*(walker?peopleModels.length:carModels.length)),speed:walker?.75+rng()*1.1:7+rng()*8,walker}}
function positionMover(v){let r=v.r,side=v.walker?(r.width/2+1.45)*v.dir:r.width*.22*v.dir;v.x=r.a.x+r.dx*v.p-r.dz*side;v.z=r.a.z+r.dz*v.p+r.dx*side;v.yaw=Math.atan2(r.dx*v.dir,r.dz*v.dir)}
function moveNpc(v,dt){if(!v.walker&&activeTrain&&crossings.some(c=>Math.hypot(c.x-activeTrain.x,c.z-activeTrain.z)<45&&Math.hypot(c.x-v.x,c.z-v.z)<9))return;v.p+=v.dir*v.speed*dt;if(v.p>v.r.len||v.p<0){let n=v.dir===1?v.r.b:v.r.a,opts=n.edges.filter(r=>r!==v.r);if(opts.length){v.r=pick(opts);v.dir=v.r.a.key===n.key?1:-1;v.p=v.dir===1?0:v.r.len}else{v.dir*=-1;v.p=clamp(v.p,0,v.r.len)}}positionMover(v)}
for(let i=0;i<35;i++){let v=initMover(0,0);positionMover(v);traffic.push(v)}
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
function save(){try{localStorage.setItem('gu_save_v2',JSON.stringify({stage,phase,cash,visited:[...visited],position:{x:player.x,z:player.z,yaw:player.yaw}}))}catch(e){}}
function target(){return stage<missions.length?missions[stage].steps[phase]:null;}
function navTarget(){return waypoint||target()}
function nearNode(x,z){let n=null,d=Infinity;for(const v of nodes.values()){if(!v.edges.length)continue;const q=(v.x-x)**2+(v.z-z)**2;if(q<d){d=q;n=v}}return n}
function routeTo(t){if(!t)return [];const a=nearNode(player.x,player.z),b=t.id?nodes.get(t.id)||nearNode(t.x,t.z):nearNode(t.x,t.z);if(!a||!b)return [];
 if(gpsCache&&gpsCache.a===a.key&&gpsCache.b===b.key)return gpsCache.path;
 const distances=new Map([[a.key,0]]),prev=new Map(),open=[{n:a,d:0}];let found=false;
 while(open.length){open.sort((x,y)=>y.d-x.d);const {n,d}=open.pop();if(d!==distances.get(n.key))continue;if(n.key===b.key){found=true;break}for(const r of n.edges){const next=r.a.key===n.key?r.b:r.a;const nd=d+r.len*(r.major?.92:1);if(nd<(distances.get(next.key)??Infinity)){distances.set(next.key,nd);prev.set(next.key,n.key);open.push({n:next,d:nd})}}}
 let path=[];if(found){for(let key=b.key;key;key=prev.get(key)){path.push(nodes.get(key));if(key===a.key)break}path.reverse()}gpsCache={a:a.key,b:b.key,path};return path
}
function meters(d){const m=Math.round(d*WORLD_SCALE);return m>=1000?(m/1000).toFixed(m>=10000?1:2)+' km':m+' m'}
function travelTo(l){if(!l)return;ensureChunks(l.x,l.z,180);let x=l.x,z=l.z;for(let d=0;d<50&&worldBlocked(x,z,1.3);d+=5){let a=d*1.4;x=l.x+Math.cos(a)*d;z=l.z+Math.sin(a)*d}if(worldBlocked(x,z,1.3)){toast('This location is not accessible. Choose another landmark.');return}
 player.x=x;player.z=z;player.speed=0;const n=node(l),r=n.edges[0];if(r){let dir=r.a.key===n.key?1:-1;player.yaw=Math.atan2(r.dx*dir,r.dz*dir)}if(player.car){Object.assign(player.car,{x,z,speed:0,yaw:player.yaw})}waypoint=null;visited.add(l.id);gpsCache=null;cameraPos=null;save();hidePanel();hud();toast('Arrived at '+l.name)}
function dist(x,z){return Math.hypot(x-player.x,z-player.z)}
function blocked(x,z,r){return worldBlocked(x,z,r)}
function move(x,z,r){if(!blocked(x,z,r)){player.x=x;player.z=z;return true}if(!blocked(x,player.z,r)){player.x=x;return true}if(!blocked(player.x,z,r)){player.z=z;return true}return false}
const keys={};const key=k=>keys[k]===true;let toastT;
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('show'),2700)}
function nearest(){let a=null,m=Infinity;for(const v of vehicles){const d=dist(v.x,v.z);if(d<m){m=d;a=v}}return m<5.5?a:null}
function toggleVehicle(){if(!begun||paused)return;if(player.car){const v=player.car;let x=v.x+Math.cos(v.yaw)*2.3,z=v.z-Math.sin(v.yaw)*2.3;if(blocked(x,z,.6)){x=v.x-Math.cos(v.yaw)*2.3;z=v.z+Math.sin(v.yaw)*2.3}if(blocked(x,z,.6)){toast('Move to an open space before exiting.');return}v.speed=0;player.car=null;player.x=x;player.z=z;player.speed=0;toast('On foot');}else{const v=nearest();if(v){player.car=v;player.x=v.x;player.z=v.z;player.yaw=v.yaw;player.speed=0;toast('Driving • '+v.kind)}else toast('Move closer to a parked vehicle.')}}
function doMission(){if(!begun||paused)return;const t=target();if(waypoint&&dist(waypoint.x,waypoint.z)<11){toast('Waypoint reached');waypoint=null;gpsCache=null;updateMission();return}if(!t){toast('All missions complete! Enjoy free roam.');return}if(dist(t.x,t.z)>11){toast('Get closer to the yellow mission marker.');return}if(player.car&&Math.abs(player.speed)>3){player.speed=0;player.car.speed=0;}if(phase===0){phase=1;waypoint=null;gpsCache=null;toast('Checkpoint reached • Next destination');}else{cash+=missions[stage].reward;toast('Mission complete! +₹'+missions[stage].reward);stage++;phase=0;waypoint=null;gpsCache=null;}save();updateMission();}
function camera(){camMode=(camMode+1)%3;toast(['Chase camera','Wide camera','Elevated camera'][camMode])}
function updateMission(){const t=target();$('missionCount').textContent=String(Math.min(stage+1,missions.length)).padStart(2,'0')+' / '+String(missions.length).padStart(2,'0');$('missionTitle').textContent=t?missions[stage].name:'City explorer';$('missionText').textContent=t?t.text:'All missions completed. Explore the city at your own pace.';$('reward').textContent=t?'₹'+missions[stage].reward:'COMPLETE';$('money').textContent='₹'+cash.toLocaleString('en-IN');$('markerName').textContent=navTarget()?navTarget().label||navTarget().name.toUpperCase():'';}
updateMission();
function clearKeys(){Object.keys(keys).forEach(k=>keys[k]=false);document.querySelectorAll('.active').forEach(el=>el.classList.remove('active'))}
document.addEventListener('keydown',e=>{if(window.GKPSettings?.isOpen()||window.GKPhone?.isOpen()||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='t'&&begun&&!paused){window.GKPhone?.open();return}if(k===' '&&begun&&!paused&&!player.car&&elapsed-jumpAt>1.2)jumpAt=elapsed;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','shift','f','e','c','m','p','escape'].includes(k))e.preventDefault();keys[k]=true;if(e.repeat)return;if(k==='f')toggleVehicle();if(k==='e')doMission();if(k==='c'&&begun&&!paused)camera();if(k==='m'&&begun){if(paused)hidePanel();else showPanel('map');}if(k==='p'||k==='escape'){if(begun){if(paused)hidePanel();else showPanel('pause')}}});
document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys()});document.addEventListener('contextmenu',e=>e.preventDefault());
document.querySelectorAll('[data-key]').forEach(el=>{let k=el.dataset.key;el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys[k]=true;el.classList.add('active')});const end=()=>{keys[k]=false;el.classList.remove('active')};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end)});
document.querySelectorAll('[data-act]').forEach(el=>el.onclick=()=>({vehicle:toggleVehicle,interact:doMission,camera}[el.dataset.act])());
function begin(){begun=true;paused=false;$('game').classList.add('playing');clearKeys();$('startScreen').classList.add('hidden');$('panel').classList.add('hidden');toast('Welcome to Gorakhpur!');}
$('playBtn').onclick=begin;$('helpBtn').onclick=()=>showPanel('help');$('pauseBtn').onclick=()=>showPanel('pause');$('mapBtn').onclick=()=>showPanel('map');$('closePanel').onclick=hidePanel;
function hidePanel(){paused=false;clearKeys();$('panel').classList.add('hidden')}
function showPanel(type){paused=true;clearKeys();$('panel').classList.remove('hidden');const p=$('panelContent');if(type==='map'){mapPanel(p)}else if(type==='help'){$('panelKicker').textContent='FIELD GUIDE';p.innerHTML='<h2>How to play</h2><p>Follow the yellow mission marker or explore freely. Approach a parked vehicle to drive it.</p><ul><li>Move / drive <b>W A S D or arrow keys</b></li><li>Enter / exit vehicle <b>F</b></li><li>Interact at destination <b>E</b></li><li>Sprint / boost <b>Shift</b></li><li>Brake while driving <b>Space</b></li><li>Switch camera <b>C</b></li><li>City map <b>M</b></li><li>Pause <b>P / Esc</b></li></ul><p>Explore the 8 km radius around Mohaddipur. Open the map to set a GPS waypoint or fast-travel between public landmarks. On a phone, use the direction pad and nearby action buttons. Your progress, wallet and location save automatically.</p><button class="play" id="guidePlay"> '+(begun?'CONTINUE':'PLAY GAME')+' </button>';$('guidePlay').onclick=begun?hidePanel:begin}else{$('panelKicker').textContent='GAME PAUSED';p.innerHTML='<h2>Take a break</h2><p>Progress: '+Math.min(stage,missions.length)+' / '+missions.length+' missions completed · ₹'+cash+' earned.</p><button class="play" id="resume">RESUME</button><button class="outline" id="guide">CONTROLS</button><button class="outline" id="reset">RESTART MISSIONS</button>';$('resume').onclick=begun?hidePanel:begin;$('guide').onclick=()=>showPanel('help');$('reset').onclick=()=>{if(confirm('Reset your missions and wallet?')){stage=0;phase=0;cash=0;save();updateMission();player.car=null;player.x=0;player.z=0;player.speed=0;player.yaw=-Math.PI/2;waypoint=null;gpsCache=null;visited=new Set(['moh']);save();hidePanel();toast('New journey started.')}}}}
function mapPanel(p){
 $('panelKicker').textContent='CITY MAP • 8 KM RADIUS';
 p.innerHTML='<h2>Explore Gorakhpur</h2><div class="map-summary"><span><b>'+landmarks.length+'</b> mapped areas</span><span><b>'+visited.size+'/'+landmarks.length+'</b> discovered</span><span><b>1:5</b> scale</span></div><div class="map-zoom"><button data-zoom="1">Full city</button><button data-zoom="2">Zoom in</button><button data-zoom="4">Local detail</button></div><canvas class="fullmap" id="fullMap" width="760" height="760" aria-label="Gorakhpur game map"></canvas><div class="map-legend"><span><i class="legend-dot" style="background:#fdd378"></i>Mission</span><span><i class="legend-dot" style="background:#a4e4e5"></i>You</span><span><i class="legend-dot" style="background:#9ab77e"></i>Landmark</span><span><i class="legend-dot" style="background:#548f95"></i>Water</span></div><label class="location-label" for="placeSelect">Choose a destination</label><select id="placeSelect"><option value="">Select a landmark or neighborhood</option>'+landmarks.map(l=>'<option value="'+l.id+'">'+l.name+' · '+meters(dist(l.x,l.z))+(visited.has(l.id)?' ✓':'')+'</option>').join('')+'</select><div class="map-actions"><button class="play" id="setWaypoint">SET GPS</button><button class="outline" id="fastTravel">FAST TRAVEL</button></div><button class="outline" id="clearWaypoint">RETURN TO MISSION GPS</button><details class="map-info"><summary>Map information & sources</summary><p>This is a geographically anchored, fictional game rendition of an 8 km radius around Mohaddipur Chowk (about 201 km² in geographic extent). The playable distances are compressed 1:5; '+(GEO?'Imported mapped roads and footprints when provided. © OpenStreetMap contributors (ODbL).':'Streets, buildings, lake outline and neighborhood centers are generalized, not an exact survey or live street map.')+'</p>'+CITY.sources.map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener noreferrer">'+s[0]+'</a>').join('')+'</details>';
 const sel=$('placeSelect');if(waypoint&&waypoint.id)sel.value=waypoint.id;
 function selected(){return places[sel.value]}
 const refresh=()=>{const v=selected();$('setWaypoint').disabled=!v;$('fastTravel').disabled=!v;for(const b of p.querySelectorAll('[data-zoom]'))b.classList.toggle('selected',+b.dataset.zoom===mapZoom);drawMap($('fullMap'),true,v)};for(const b of p.querySelectorAll('[data-zoom]'))b.onclick=()=>{mapZoom=+b.dataset.zoom;refresh()};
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
 for(const l of landmarks){let r=l.kind==='park'||l.kind==='forest'||l.kind==='zoo'?42:60;if(!full&&dist(l.x,l.z)>200)continue;ctx.beginPath();ctx.arc(X(l.x),Z(l.z),r*scale,0,TAU);ctx.fillStyle=l.kind==='park'||l.kind==='forest'||l.kind==='zoo'?'#6e8f5d':'#536955';ctx.fill()}
 for(const poly of (mappedWater.length?mappedWater.map(v=>v.p):[lake])){ctx.beginPath();poly.forEach((p,i)=>i===0?ctx.moveTo(X(p.x),Z(p.z)):ctx.lineTo(X(p.x),Z(p.z)));ctx.closePath();ctx.fillStyle='#548e96';ctx.fill();}
 for(const major of [false,true]){ctx.strokeStyle=major?'#c5c6ab':'#7e9280';ctx.lineWidth=full?(major?2.1:.7):(major?8:4);ctx.lineCap='round';ctx.beginPath();const mapRoads=full?roads:new Set(nearbyBuckets(ox,oz,165).flatMap(k=>[...(roadBuckets.get(k)||[])]));for(const r of mapRoads){if(r.major!==major)continue;if(!full&&roadDistance(player.x,player.z,r)>165)continue;ctx.moveTo(X(r.a.x),Z(r.a.z));ctx.lineTo(X(r.b.x),Z(r.b.z));}ctx.stroke()}
 ctx.beginPath();ctx.strokeStyle='#b5a184';ctx.lineWidth=full?1.2:2;ctx.setLineDash([3,3]);for(const r of railSegments){ctx.moveTo(X(r.a.x),Z(r.a.z));ctx.lineTo(X(r.b.x),Z(r.b.z))}ctx.stroke();ctx.setLineDash([]);
 if(!full){for(const key of nearbyBuckets(player.x,player.z,130)){const ob=obstacleBuckets.get(key)||[];ctx.fillStyle='#6a7763';for(const b of ob)ctx.fillRect(X(b.x-b.w/2),Z(b.z-b.d/2),b.w*scale,b.d*scale)}}
 const t=navTarget();if(t){let dx=X(t.x),dz=Z(t.z);const path=routeTo(t);ctx.strokeStyle=waypoint?'#81dbe5':'#f6cf77';ctx.lineWidth=full?2.8:3;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(X(player.x),Z(player.z));for(const p of path)ctx.lineTo(X(p.x),Z(p.z));ctx.lineTo(dx,dz);ctx.stroke();ctx.setLineDash([]);if(!full){const len=Math.hypot(dx-w/2,dz-h/2),max=w*.42;if(len>max){dx=w/2+(dx-w/2)*max/len;dz=h/2+(dz-h/2)*max/len}}ctx.save();ctx.translate(dx,dz);ctx.rotate(Math.PI/4);ctx.fillStyle=waypoint?'#81dbe5':'#fbd374';ctx.fillRect(-5,-5,10,10);ctx.restore()}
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
if(player.car){let top=player.car.model===6?16:player.car.model===5||player.car.model===9?13:player.car.model>=7?18:25;if(boost)top*=1.27;if(cheatTurbo&&!window.GKPhone?.isOnline())top*=1.5;player.speed+=input*(input<0?13:8)*dt;if(!input)player.speed*=Math.pow(.47,dt);if(key(' '))player.speed*=Math.pow(.025,dt);player.speed=clamp(player.speed,-9,top*1.15);if(Math.abs(player.speed)>.18)player.yaw+=turn*1.65*dt*(player.speed<0?-1:1)*clamp(Math.abs(player.speed)/4,.35,1);else if(input)player.yaw+=turn*dt*.7;
const nextX=player.x+Math.sin(player.yaw)*player.speed*dt,nextZ=player.z+Math.cos(player.yaw)*player.speed*dt;if(activeTrain&&crossings.some(c=>Math.hypot(c.x-activeTrain.x,c.z-activeTrain.z)<45&&Math.hypot(c.x-nextX,c.z-nextZ)<5)){player.speed*=.1;if(elapsed-lastNPCReaction>4){toast('रेलवे फाटक बंद है, भाई! ट्रेन जाने दो।');lastNPCReaction=elapsed}}else if(!move(nextX,nextZ,1.3))player.speed*=.2;
Object.assign(player.car,{x:player.x,z:player.z,yaw:player.yaw,speed:player.speed})
}else{player.yaw+=turn*2.25*dt;player.speed= mix(player.speed,input*(boost?6.5:3.8),Math.min(1,dt*13));move(player.x+Math.sin(player.yaw)*player.speed*dt,player.z+Math.cos(player.yaw)*player.speed*dt,.49)}
for(const group of [traffic,walkers])for(let i=0;i<group.length;i++){const v=group[i];if(Math.hypot(v.x-player.x,v.z-player.z)>430){const a=initMover(player.x,player.z,v.walker);positionMover(a);group[i]=a}else moveNpc(v,dt)}
if(elapsed-lastNPCReaction>9&&Math.abs(player.speed)>3){const nearby=walkers.find(w=>Math.hypot(w.x-player.x,w.z-player.z)<5)||traffic.find(v=>Math.hypot(v.x-player.x,v.z-player.z)<5);if(nearby){const lines=player.car?['अरे भाई, धीरे चला!','ओ भैया, गाड़ी संभाल!','क्या बे, रास्ता देख के चला!','अबे यार, हॉर्न कम बजा!']:['अरे भैया, कहाँ जा रहे हो?','का हाल बा, गोरखपुर में स्वागत है!','रामगढ़ ताल घूम आओ!'];toast(lines[Math.floor(rng()*lines.length)]);lastNPCReaction=elapsed}}
if(Math.floor(elapsed/15)!==Math.floor((elapsed-dt)/15))save();
}
function hud(){
 const t=target(),nav=navTarget(),v=nearest(),d=t?dist(t.x,t.z):0,nd=nav?dist(nav.x,nav.z):0;
 $('distance').textContent=t?meters(d):'FREE ROAM';$('speed').textContent=Math.round(Math.abs(player.speed)*3.6);$('speedBar').style.width=clamp(Math.abs(player.speed)*3.6/128*100,0,100)+'%';$('drivingLabel').textContent=player.car?player.car.kind.toUpperCase():'ON FOOT';$('touchF').textContent=player.car?'EXIT':'GET IN';
 let prompt='';if(waypoint&&nd<11)prompt='<b>E</b> Waypoint reached';else if(t&&d<11)prompt='<b>E</b> '+t.action;else if(player.car)prompt='Driving · <b>F</b> Exit vehicle';else if(v)prompt='<b>F</b> Enter '+v.kind;
 $('interaction').innerHTML=prompt;$('interaction').classList.toggle('visible',!!prompt);
 const p=nearestPlace(player.x,player.z);let area=p.name.toUpperCase();$('district').textContent=area;
 if(begun&&p.id!==lastRegion){lastRegion=p.id;if(dist(p.x,p.z)<75&&!visited.has(p.id)){visited.add(p.id);save();toast('Discovered • '+p.name)}}
 const hours=Math.floor(gameTime/60),mins=Math.floor(gameTime%60);$('clock').textContent=(hours%12||12)+':'+String(mins).padStart(2,'0')+' '+(hours>=12?'PM':'AM');
 $('markerName').textContent=nav?(nav.label||nav.name.toUpperCase()):'';const b=$('bearing');if(nav){let delta=Math.atan2(nav.x-player.x,nav.z-player.z)-player.yaw;delta=Math.atan2(Math.sin(delta),Math.cos(delta));b.textContent=(nd<11?'At destination':Math.abs(delta)>2.5?'↶ Turn around':delta>.38?'← Head left':delta<-.38?'Head right →':'↑ Ahead')+' · '+(waypoint?'GPS':'Mission')+' '+meters(nd);b.style.display='block';}else b.style.display='none';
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

let last=performance.now(),cameraPos=null,frame=0;function render(now){const dt=Math.min(.14,(now-last)/1000);last=now;if(begun&&(paused||window.GKPhone?.isOpen())){requestAnimationFrame(render);return}const cfg=window.GKPSettings.get(),quality=window.GKPSettings.preset();if(begun&&!window.GKPSettings.isOpen())update(dt);if(cfg.clock==='day')gameTime=13*60;else if(cfg.clock==='night')gameTime=22*60;const ratio=software?Math.min(quality.scale,1000/Math.max(canvas.clientWidth,canvas.clientHeight)):Math.min((devicePixelRatio||1)*quality.scale,1.5),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;if(gl)gl.viewport(0,0,w,h)}
let aim,pos;
if(!begun){const a=now*.000045;pos=[-90+Math.sin(a)*16,44,-82+Math.cos(a)*12];aim=[0,4,0]}
else{const vehicle=!!player.car,mode=camMode,d=mode===2?24:mode===1?15:vehicle?9:6.5,high=mode===2?27:mode===1?8:vehicle?4.8:3.8;pos=[player.x-Math.sin(player.yaw)*d,high,player.z-Math.cos(player.yaw)*d];aim=[player.x+Math.sin(player.yaw)*(mode===2?2:5),vehicle?1.4:1.5,player.z+Math.cos(player.yaw)*(mode===2?2:5)]}
pos[1]+=terrainHeight(pos[0],pos[2]);aim[1]+=terrainHeight(aim[0],aim[2]);if(!cameraPos||!begun||Math.hypot(cameraPos[0]-pos[0],cameraPos[2]-pos[2])>45)cameraPos=pos;else cameraPos=cameraPos.map((p,i)=>mix(p,pos[i],Math.min(1,dt*7)));eye=cameraPos;vp=multiply(perspective(Math.PI/(begun?3:3.2),w/h,.18,780),look(eye,aim));
const angle=(gameTime/1440)*TAU-Math.PI/2,day=clamp((Math.sin(angle)+.16)*1.13,.10,1),weather=cfg.weather==='auto'?(Math.sin(elapsed*.0035)>0.82?'rain':Math.sin(elapsed*.0035)>.40?'cloudy':'clear'):cfg.weather,rain=weather==='rain'?1:weather==='cloudy'?.25:0,fog=[mix(.075,.68,day)*(1-rain*.18),mix(.105,.78,day)*(1-rain*.15),mix(.17,.85,day)*(1-rain*.12)];
$('rainOverlay').classList.toggle('raining',weather==='rain'&&quality.effects);
if(gl){gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(U.VP,false,vp);gl.uniform3fv(U.Eye,eye);gl.uniform3fv(U.Fog,fog);gl.uniform1f(U.Day,day*(1-rain*.25));gl.uniform3fv(U.Sun,norm([Math.cos(angle),Math.max(.12,Math.sin(angle)),.45]));gl.uniform1f(U.Rain,rain);gl.uniform1f(U.Detail,quality.detail);gl.uniform1f(U.View,quality.view);}else softwareBegin(eye,aim,fog,day,w,h);draw(worldMesh);for(const m of ensureChunks(eye[0],eye[2],software?Math.min(190,quality.view):quality.view))draw(m);
const fpsEl=$('fpsHud');fpsEl.hidden=!cfg.fps;if(frame%20===0){fpsEl.textContent=Math.round(1/Math.max(.001,dt))+' FPS · '+quality.label+(software?' · CPU':' · WebGL');}

let drawnTraffic=0;for(const v of [...vehicles,...traffic]){if(Math.hypot(v.x-eye[0],v.z-eye[2])>quality.view*.82||(!vehicles.includes(v)&&drawnTraffic++>=quality.cars))continue;draw(shadow,v.x,.205,v.z,v.yaw,1.2,1,2.08);draw(carModels[v.model],v.x,.18,v.z,v.yaw)}
let drawnPeople=0;for(const a of walkers){if(Math.hypot(a.x-eye[0],a.z-eye[2])>Math.min(160,quality.view*.48)||drawnPeople++>=quality.people)continue;draw(peopleModels[a.model],a.x,.22,a.z,a.yaw,.93)}
// Animated train follows the connected mapped rail corridor (or stylized fallback).
for(let k=0;k<5;k++){const pos=trainPosition(-k*13);if(pos&&Math.hypot(pos.x-eye[0],pos.z-eye[2])<quality.view)draw(trainCoach,pos.x,.19,pos.z,pos.yaw)}
for(const c of crossings){if(Math.hypot(c.x-eye[0],c.z-eye[2])>quality.view*.7)continue;if(activeTrain&&Math.hypot(c.x-activeTrain.x,c.z-activeTrain.z)<45)draw(crossingBarrier,c.x,.25,c.z,0)}

if(!player.car){draw(shadow,player.x,.21,player.z,player.yaw,.5,1,.38);let jump=elapsed-jumpAt;const speed=Math.abs(player.speed);const i=jump<1.15?24+Math.min(7,Math.floor(jump/1.15*8)):speed>4.5?16+Math.floor(elapsed*12)%8:speed>.15?6+Math.floor(elapsed*10)%10:Math.floor(elapsed*3)%6;draw(avatarMesh(i)||peopleModels[0],player.x,.22,player.z,player.yaw)}
const t=navTarget();if(t){draw(markerMesh,t.x,.23,t.z,0,1+Math.sin(now*.003)*.07);const p=project(t.x,3.3,t.z);const mk=$('worldMarker');mk.style.display=begun&&p?.visible?'block':'none';if(p){mk.style.left=p.x+'px';mk.style.top=p.y+'px'}}else $('worldMarker').style.display='none';
for(let i=0;i<landmarks.length;i++){const l=landmarks[i],p=project(l.x,l.y,l.z),el=lmDivs[i];el.style.display=begun&&p?.visible&&dist(l.x,l.z)<125?'block':'none';if(p){el.style.left=p.x+'px';el.style.top=p.y+'px'}}
if(software)softwareEnd();if(pendingCapture){const cb=pendingCapture;pendingCapture=null;canvas.toBlob(cb,'image/png')}if(frame++%3===0)hud();requestAnimationFrame(render)}
window.GKGame={position:()=>({x:player.x,z:player.z,place:nearestPlace(player.x,player.z).id}),places:landmarks.map(({id,name,x,z})=>({id,name,x,z})),balance:()=>cash,addLocalCash:(amount)=>{if(Number.isFinite(amount)&&amount>=0&&amount<=1000){cash+=amount;save();updateMission()}},setWaypoint:(id)=>{const l=places[id];if(!l)return;waypoint={...l,label:l.name.toUpperCase()};gpsCache=null;updateMission();toast('GPS set • '+l.name)},capture:cb=>{if(typeof cb==='function'){pendingCapture=cb;return true}return false},cheat:code=>{const q=String(code).trim().toUpperCase();if(['GKP DAY','GKP NIGHT','GKP RAIN','GKP CLEAR'].includes(q)){const v=q.split(' ')[1].toLowerCase();window.GKPSettings.change(['day','night'].includes(v)?'clock':'weather',v);return 'Cheat activated: '+v}if(window.GKPhone?.isOnline())return 'Story cheats are disabled while signed in.';if(q==='GKP500'){cash+=500;save();updateMission();return '₹500 story credits added.'}if(q==='GKPTURBO'){cheatTurbo=!cheatTurbo;return 'Turbo '+(cheatTurbo?'enabled':'disabled')}if(q==='GKPHOME'){player.car=null;player.x=0;player.z=0;player.speed=0;save();return 'Returned to Mohaddipur.'}return 'Unknown cheat code.'},clearKeys,started:()=>begun,saveState:()=>({stage,phase,position:{x:player.x,z:player.z,yaw:player.yaw},visited:[...visited]})};
requestAnimationFrame(render);
})();
