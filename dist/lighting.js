/* Original WebGL 1 renderer shaders. Analytic HDR radiance, GGX/Schlick BRDF, shadow-map PCF, fog, FXAA and bloom.
   Atmospheric output is tone-mapped to SDR; not an HDR display mode. */
(() => {
const transforms=`attribute vec3 aPosition;uniform mat4 uVP;uniform vec3 uTranslation;uniform vec2 uYaw;uniform vec3 uScale;uniform vec3 uPivot;uniform vec2 uSpin;
vec3 rotated(vec3 p){return vec3(p.x,p.y*uSpin.x-p.z*uSpin.y,p.y*uSpin.y+p.z*uSpin.x);}
vec3 yaw(vec3 p){return vec3(p.x*uYaw.x+p.z*uYaw.y,p.y,-p.x*uYaw.y+p.z*uYaw.x);}
vec3 worldPosition(){return yaw((rotated(aPosition-uPivot)+uPivot)*uScale)+uTranslation;}`;
const vs=transforms+`attribute vec3 aNormal;attribute vec3 aColor;attribute vec2 aUV;uniform mat4 uLightVP;uniform vec3 uEye;uniform float uTime;varying vec3 vColor;varying vec3 vNormal;varying vec3 vWorld;varying vec2 vUV;varying vec4 vShadow;
void main(){vec3 w=worldPosition();float leaf=(1.-step(.0001,abs(aUV.x)+abs(aUV.y)))*step(.045,aColor.g-aColor.r)*step(.035,aColor.g-aColor.b)*smoothstep(1.8,5.5,w.y);w.x+=leaf*sin(uTime*1.65+w.z*.19+w.x*.07)*.12;w.z+=leaf*cos(uTime*1.12+w.x*.12)*.075;vNormal=normalize(yaw(rotated(aNormal)/max(uScale,vec3(.01))));vColor=aColor;vUV=aUV;vWorld=w;vShadow=uLightVP*vec4(w,1.);gl_Position=uVP*vec4(w,1.);}`;
const instancedVS=vs.replace('uniform vec3 uTranslation;uniform vec2 uYaw;uniform vec3 uScale;', 'attribute vec4 aInstance;attribute vec3 aInstanceScale;')
.replace('p.x*uYaw.x+p.z*uYaw.y,p.y,-p.x*uYaw.y+p.z*uYaw.x','p.x*cos(aInstance.w)+p.z*sin(aInstance.w),p.y,-p.x*sin(aInstance.w)+p.z*cos(aInstance.w)')
.replace('(rotated(aPosition-uPivot)+uPivot)*uScale)+uTranslation','(rotated(aPosition-uPivot)+uPivot)*aInstanceScale)+aInstance.xyz')
.replace('max(uScale,vec3(.01))','max(aInstanceScale,vec3(.01))');
const fs=(derivatives)=>`${derivatives?'#extension GL_OES_standard_derivatives : enable\n':''}precision highp float;
varying vec3 vColor,vNormal,vWorld;varying vec2 vUV;varying vec4 vShadow;
uniform vec3 uFog,uSun,uEye;uniform float uDay,uRain,uDetail,uView,uShadowTexel,uTime;
uniform sampler2D uBase,uNormal,uMR,uShadow;
uniform vec4 uMaterial,uBaseFactor;uniform float uEmissive,uAlphaCutoff;
const float PI=3.14159265;
float hash(vec2 p){return fract(sin(dot(mod(p,1024.),vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 env(vec3 d){float h=clamp(d.y*.5+.5,0.,1.);vec3 sky=mix(vec3(.46,.53,.65),vec3(.20,.43,.83),h);vec3 ground=vec3(.22,.18,.12);return mix(ground,sky,smoothstep(-.25,.12,d.y))*mix(.11,1.8,uDay)+vec3(4.2,2.75,1.55)*pow(max(dot(d,uSun),0.),64.)*uDay*(1.-uRain*.8);}
vec3 tonemap(vec3 x){x=max(x,vec3(0.));return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2));}
float shade(vec3 n){if(uShadowTexel<=0.||uDay<.12)return 1.;vec3 q=vShadow.xyz/vShadow.w*.5+.5;if(q.x<.015||q.x>.985||q.y<.015||q.y>.985||q.z<0.||q.z>1.)return 1.;float bias=max(.0017*(1.-max(dot(n,uSun),0.)),.00065);float sum=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 depthRGB=texture2D(uShadow,q.xy+vec2(float(i),float(j))*uShadowTexel*1.35).rgb;float z=dot(depthRGB,vec3(1.,1./255.,1./65025.));sum+=step(q.z-bias,z);}return mix(.26,1.,sum/9.);}
void main(){
 vec3 n=normalize(vNormal),v=normalize(uEye-vWorld),l=normalize(uSun),h=normalize(v+l);float d=distance(vWorld,uEye);
 vec4 tex=texture2D(uBase,vUV)*uBaseFactor;if(uAlphaCutoff>0.&&tex.a<uAlphaCutoff)discard;
 vec3 base=pow(max(vColor*tex.rgb,vec3(.001)),vec3(2.2));float rough=clamp(uMaterial.x*texture2D(uMR,vUV).g,.065,1.),metal=clamp(uMaterial.y*texture2D(uMR,vUV).b,0.,1.);
 float horizontal=step(.86,n.y),gray=1.-smoothstep(.04,.16,max(max(vColor.r,vColor.g),vColor.b)-min(min(vColor.r,vColor.g),vColor.b)),dark=1.-smoothstep(.35,.56,dot(vColor,vec3(.333)));float asphalt=horizontal*gray*dark*(1.-uMaterial.w);
 if(uMaterial.w<.5){vec2 tile=abs(n.y)>.6?vWorld.xz:(abs(n.x)>abs(n.z)?vWorld.zy:vWorld.xy);float fine=noise(tile*37.),coarse=noise(tile*.63),patch=noise(tile*2.2);base*=mix(.74,1.18,coarse)*mix(.83,1.13,fine);if(asphalt>.1){float hole=smoothstep(.77,.84,noise(tile*.88))*.8;float cracks=1.-smoothstep(.013,.047,abs(noise(tile*.76)-.53));base*=1.-asphalt*(hole*.25+cracks*.17);rough=mix(.88,.24,uRain*(.5+.5*patch));base*=1.-uRain*.24*asphalt;}else{rough=.82;float mortar=abs(fract(tile.y*2.4)-.5);base*=mix(.93,1.02,smoothstep(.015,.05,mortar));}
 ${derivatives?`if(uDetail>.5){vec3 dp1=dFdx(vWorld),dp2=dFdy(vWorld);float b=noise(tile*17.);vec3 g=cross(dp2,n)*dFdx(b)+cross(n,dp1)*dFdy(b);n=normalize(n-g*.030/(max(length(dp1),length(dp2))+.001));}`:''}
 }
 ${derivatives?`if(uMaterial.z>.0){vec3 p=dFdx(vWorld),q=dFdy(vWorld);vec2 s=dFdx(vUV),t=dFdy(vUV);vec3 tangent=p*t.y-q*s.y,bitangent=q*s.x-p*t.x;float len=max(dot(tangent,tangent),dot(bitangent,bitangent));if(len>1e-10){mat3 tbn=mat3(tangent*inversesqrt(len),bitangent*inversesqrt(len),n);vec3 nm=texture2D(uNormal,vUV).xyz*2.-1.;nm.xy*=uMaterial.z;n=normalize(tbn*nm);}}`:''}
 float nl=max(dot(n,l),0.),nv=max(dot(n,v),.001),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
 float a=rough*rough,a2=a*a,den=nh*nh*(a2-1.)+1.;float D=a2/(PI*den*den+.0001),k=(rough+1.)*(rough+1.)/8.;float G=(nl/(nl*(1.-k)+k))*(nv/(nv*(1.-k)+k));vec3 f0=mix(vec3(.04),base,metal),F=f0+(1.-f0)*pow(1.-vh,5.);vec3 diffuse=(1.-F)*(1.-metal)*base/PI;
 vec3 solar=mix(vec3(3.9,2.3,1.15),vec3(4.8,4.5,4.15),smoothstep(.03,.55,l.y))*uDay*(1.-uRain*.65);
 vec3 reflected=reflect(-v,n),specEnv=env(reflected);vec3 ambient=base*env(n)*(.55-.20*metal)+specEnv*(f0+(1.-f0)*pow(1.-nv,5.))*(1.-rough*.65)*.72;
 if(uMaterial.w>1.5){ambient*=mix(.62,1.,texture2D(uMR,vUV).r);float contact=1.-.19*exp(-max(vWorld.y-.18,0.)*2.8)*(1.-horizontal);ambient*=contact;}
 float sh=shade(n);float windowMask=(1.-step(.48,abs(n.y)))*step(.035,vColor.b-vColor.r)*step(.34,vColor.g)*(1.-uMaterial.w);vec3 lit=ambient+(diffuse+F*D*G/(4.*nl*nv+.001))*solar*nl*sh;
 windowMask=max(windowMask,step(1.5,uMaterial.w)*(1.-step(.48,abs(n.y)))*step(.07,tex.b-tex.r)*step(.25,tex.g));lit+=windowMask*(1.-uDay)*(.10+.28*step(.53,hash(floor(vWorld.xz*.35+vWorld.y))))*vec3(1.,.70,.37);lit+=uEmissive*pow(tex.rgb*max(vColor,vec3(.25)),vec3(1.5));float fog=1.-exp(-pow(d/max(uView,100.),1.55)*(1.65+uRain*.8));lit=mix(lit,pow(uFog,vec3(2.2))*.78,clamp(fog,0.,.97));
 vec3 color=tonemap(lit*.92);color=mix(color,color*vec3(1.045,1.01,.955),.55);gl_FragColor=vec4(color,1.);
}`;
const shadowVS=transforms+`void main(){gl_Position=uVP*vec4(worldPosition(),1.);}`;
const shadowFS=`precision highp float;void main(){vec3 v=fract(gl_FragCoord.z*vec3(1.,255.,65025.));v-=v.yzz*vec3(1./255.,1./255.,0.);gl_FragColor=vec4(v,1.);}`;
const screenVS=`attribute vec2 aPosition;varying vec2 uv;void main(){uv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;
const skyFS=`precision mediump float;varying vec2 uv;uniform vec3 uFog,uSun,uRight,uUp,uForward;uniform float uAspect,uFov,uDay,uRain,uTime;
float hash(vec2 p){return fract(sin(dot(mod(p,64.),vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 ray=normalize(uForward+uRight*(uv.x*2.-1.)*uAspect*uFov+uUp*(uv.y*2.-1.)*uFov);float elev=max(0.,ray.y),h=pow(elev,.5);vec3 zen=mix(vec3(.015,.025,.075),vec3(.15,.40,.71),uDay);vec3 col=mix(uFog,zen,h);float solar=max(dot(ray,uSun),0.);col+=vec3(1.,.66,.32)*pow(solar,32.)*.19*uDay*(1.-uRain);col+=vec3(1.,.88,.65)*smoothstep(.9992,.9997,solar)*uDay*(1.-uRain);if(ray.y>.025){vec2 p=ray.xz/(ray.y+.18)*3.+vec2(uTime*.008,uTime*.004);float cloud=noise(p)*.55+noise(p*2.)*.25+noise(p*4.)*.13+noise(p*8.)*.07;float mask=smoothstep(.56-uRain*.21,.76-uRain*.15,cloud)*smoothstep(.02,.16,ray.y);col=mix(col,mix(vec3(.12,.15,.21),vec3(.79,.82,.82),uDay)*(1.-uRain*.46),mask*.89);}gl_FragColor=vec4(clamp(col,0.,1.),1.);}`;
const postFS=`precision mediump float;varying vec2 uv;uniform sampler2D uScene;uniform vec2 uPixel;uniform float uDetail;float lum(vec3 a){return dot(a,vec3(.299,.587,.114));}void main(){vec3 c=texture2D(uScene,uv).rgb,a=texture2D(uScene,uv+vec2(uPixel.x,0.)).rgb,b=texture2D(uScene,uv-vec2(uPixel.x,0.)).rgb,d=texture2D(uScene,uv+vec2(0.,uPixel.y)).rgb,e=texture2D(uScene,uv-vec2(0.,uPixel.y)).rgb;float edge=max(max(abs(lum(a)-lum(c)),abs(lum(b)-lum(c))),max(abs(lum(d)-lum(c)),abs(lum(e)-lum(c))));c=mix(c,(a+b+d+e)*.25,smoothstep(.06,.22,edge)*.27);vec3 glow=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 s=texture2D(uScene,uv+vec2(float(i),float(j))*uPixel*3.5).rgb;glow+=max(s-vec3(.77),vec3(0.));}c+=glow*(uDetail>.5?.085:.045);gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
window.GKPLighting={vs,instancedVS,fs,shadowVS,shadowFS,screenVS,skyFS,postFS};
})();
