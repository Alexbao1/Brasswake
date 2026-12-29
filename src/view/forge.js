import {packStays} from './rigFilter.js';
import * as T from 'three';
import {saltAndWear} from './weathering.js';
import { inlay } from './inlay.js';
import { clamp, lerp, rng, smooth, TAU } from '../math.js';

export const FLESH=14,FIN=15,IVORY=16,IRIS=17,LACQUER=18,BIOLUM=19,VELLUM=20,CABIN=21,SMOKED=22,LANTERN=23,CRYSTAL=24,PEARL=25,HOTHOUSE=26,SILVER=27,BRUSHED=28,MERCURY=29,MOLTEN=30;
export const SKIN=0,GOLD=1,WOOD=2,SAIL=3,LAMP=4,GLASS=5,IRON=6,ROCK=7,LEAF=8,STONE=9,CORD=10,CLOTH=11,ROOF=12,PLANK=13;
const swatches=new Map();
export const rgb=c=>{
 if(typeof c!=='number')return c;
 if(!swatches.has(c))swatches.set(c,new T.Color(c).toArray());
 return swatches.get(c);
};
export const shade=(c,t)=>rgb(c).map(x=>x*t);
export const blend=(a,b,t)=>rgb(a).map((x,i)=>lerp(x,rgb(b)[i],t));
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const unit=([x,y,z])=>{const k=1/(Math.hypot(x,y,z)||1);return [x*k,y*k,z*k]};
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];

// Pack fittings by draw call rather than creating a scene graph node for every rivet.
// Curved patches carry shared normals within each seam. Individual plates retain hard edges.
export class Forge {
 // Only hull builders opt in. Shore meshes use their own distance budgets.
 constructor(seed=1,lod=0,hull=false){ this.hull=hull;this.lod=lod;this.p=[];this.c=[];this.k=[];this.R=rng(seed);this.patches=[];this.rounds=[] }
 tri(a,b,c,col,material=0,cb=col,cc=col){
  const u=rgb(col),v=rgb(cb),w=rgb(cc);
  this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
  this.c.push(u[0],u[1],u[2],v[0],v[1],v[2],w[0],w[1],w[2]);this.k.push(material,material,material);
 }
 quad(a,b,c,d,col,m=0,cb=col,cc=col,cd=col){
  this.tri(a,b,c,col,m,cb,cc);this.tri(a,c,d,col,m,cc,cd);
 }
 box(x,y,z,w,h,d,col,m=0,rot=0){
  const s=Math.sin(rot),c=Math.cos(rot),a=w*.5,b=h*.5,f=d*.5;
  const A=[x-a*c+f*s,y-b,z-a*s-f*c],B=[x+a*c+f*s,y-b,z+a*s-f*c],C=[x+a*c-f*s,y-b,z+a*s+f*c],D=[x-a*c-f*s,y-b,z-a*s+f*c];
  const H=[0,h,0],E=add(A,H),F=add(B,H),G=add(C,H),I=add(D,H);
  const low=shade(col,.77);
  // Dress only substantial raised fittings. Leave adjoining deck slabs,
  // wafer-thin inlays and the moving apparatus at their authored bounds.
  if(this.dressEdges&&y>1&&h>.14&&h<1.18&&Math.min(w,d)>.16&&Math.max(w,d)<4.2&&
    (m===WOOD||m===IRON||m===LACQUER||m===GOLD)){
   const cut=Math.min(.033,h*.105,w*.096,d*.096);
   const base=[A,B,C,D],edge=base.map(p=>add(p,[0,h-cut,0]));
   const top=[E,F,G,I].map((p,i)=>add(p,[
    cut*((i===0||i===3?1:-1)*c-(i<2?1:-1)*s),0,
    cut*((i===0||i===3?1:-1)*s+(i<2?1:-1)*c)]));
   const rubbed=blend(col,m===IRON?0xada999:0xe4b579,m===WOOD?.105:.055);
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    this.quad(base[i],edge[i],edge[j],base[j],low,m,col,col,low);
    this.quad(edge[i],top[i],top[j],edge[j],rubbed,m);
   }
   this.quad(top[0],top[3],top[2],top[1],col,m);
   this.quad(A,B,C,D,low,m);return;
  }
  this.quad(A,E,F,B,low,m,col,col,low);this.quad(B,F,G,C,low,m,col,col,low);
  this.quad(C,G,I,D,low,m,col,col,low);this.quad(D,I,E,A,low,m,col,col,low);
  this.quad(E,I,G,F,col,m);this.quad(A,B,C,D,low,m);
 }
 tube(a,b,r,col,m=0,n=8,r2=r,cap=true){
  if(this.lod>0){
   n=Math.min(n,this.lod===1?10:6);
   if(this.hull){
    const width=Math.max(r,r2);
    if(width<.318)n=Math.min(n,width<.093?3:width<.174?4:this.lod===2?4:6);
   }
  }
  if(this.filterStays&&m===CORD&&!cap&&r===r2&&r>0&&r<=.125){
   (this.stays??=[]).push({start:this.k.length,end:this.k.length+n*6,a,b});
  }
  const dir=unit(sub(b,a)),v=unit(cross(dir,Math.abs(dir[1])>.94?[0,0,1]:[0,1,0])),w=cross(dir,v);
  if(n>=10&&r*r2>0)this.rounds.push([this.k.length,n,cap?12:6]);
  let p=add(a,v,r),q=add(b,v,r2);
  for(let i=1;i<=n;i++){
   const t=i*TAU/n,ray=add([v[0]*Math.cos(t),v[1]*Math.cos(t),v[2]*Math.cos(t)],w,Math.sin(t));
   const u=add(a,ray,r),s=add(b,ray,r2);
   if(r>0)this.tri(p,u,s,col,m);if(r2>0)this.tri(s,q,p,col,m);
   if(cap&&r>0)this.tri(u,p,a,col,m);
   if(cap&&r2>0)this.tri(q,s,b,col,m);
   p=u;q=s;
  }
 }
 cyl(x,y,z,r,h,col,m=0,n=12,r2=r,cap=true){this.tube([x,y-h/2,z],[x,y+h/2,z],r,col,m,n,r2,cap)}
 line(a,b,r,c,k=CORD){this.tube(a,b,r,c,k,4,r,false)}
 pipe(points,r,c,k=0,n=5){
  let last=0;
  const step=this.lod===2?Math.ceil(points.length/(this.hull?7:10)):
     this.lod===1?Math.ceil(points.length/(this.hull?17:24)):1;
  for(let i=1;i<points.length;i++)if(i%step===0||i===points.length-1){
   this.tube(points[last],points[i],r,c,k,this.lod===2?3:n,r,false);last=i;
  }
 }
 arc(center,u,v,start,end,r,c,k=1,n=16,depth=5){
  const p=[];
  for(let i=0;i<=n;i++){
   const a=lerp(start,end,i/n);p.push(add(add(center,u,Math.cos(a)),v,Math.sin(a)));
  }
  this.pipe(p,r,c,k,depth);
 }
 oval(x,y,z,rx,ry,rz,col,m=0,n=10,layers=6){
  if(this.lod===2){n=Math.min(n,7);layers=Math.min(layers,4)}
  if(this.lod===1){n=Math.min(n,11);layers=Math.min(layers,7)}
  if(this.hull&&this.lod&&Math.max(rx,ry,rz)<.52){
   n=Math.min(n,this.lod===2?5:7);layers=Math.min(layers,this.lod===2?3:4);
  }
  // Oval uses reversed grid axes compared with a loft.
  if(n>=8)this.patches.push({start:this.k.length,n,m:layers,wrapU:true,reversed:true});
  const point=(u,v)=>[x+rx*Math.cos(u)*Math.sin(v),y+ry*Math.cos(v),z+rz*Math.sin(u)*Math.sin(v)];
  for(let i=0;i<n;i++)for(let j=0;j<layers;j++){
   const s=TAU*i/n,t=TAU*(i+1)/n,a=Math.PI*j/layers,b=Math.PI*(j+1)/layers;
   this.quad(point(s,a),point(t,a),point(t,b),point(s,b),col,m);
  }
 }
 sag(a,b,h,r,col,k=CORD,n=10){
  const path=[];
  for(let i=0;i<=n;i++){const t=i/n,p=mix(a,b,t);p[1]-=4*h*t*(1-t);path.push(p)}
  this.pipe(path,r,col,k,4);
 }
 // A stamp has an atlas cell id and optionally a function mapping (s,t) to local UV.
 patch(start,n,m,options={}){
  this.patches.push({start,n,m,...options});
 }
 geometry(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  geo.setAttribute('kind',new T.Uint8BufferAttribute(this.k,1));
  geo.computeVertexNormals();
  const xyz=geo.attributes.normal.array,uv=new Uint16Array(2*this.k.length);
  if(this.stays)geo.setAttribute('stayOffset',new T.BufferAttribute(packStays(this.p,this.stays),3));
  for(const [start,n,stride] of this.rounds){
   // Interpolate around a cylinder, never across its cap.
   const faces=new Float32Array(n*3);
   for(let j=0;j<n;j++)for(let c=0;c<3;c++)faces[3*j+c]=xyz[(start+j*stride)*3+c];
   for(let j=0;j<n;j++){
    const i=(start+j*stride)*3;
    for(let c=0;c<3;c++){
     const now=faces[j*3+c],left=faces[((j+n-1)%n)*3+c],right=faces[((j+1)%n)*3+c];
     xyz[i+c]=xyz[i+12+c]=xyz[i+15+c]=(now+left)*.5;
     xyz[i+3+c]=xyz[i+6+c]=xyz[i+9+c]=(now+right)*.5;
    }
   }
  }
  for(const {start,n,m,wrapU,wrapV,reversed,stamp,remap,flax} of this.patches){
   const sums=new Float32Array(3*(n+1)*(m+1)),du=reversed?[0,1,1,0,1,0]:[0,0,1,0,1,1],dv=reversed?[0,0,1,0,1,1]:[0,1,1,0,1,0];
   for(let pass=0;pass<2;pass++){
    let v=start;
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)for(let a=0;a<6;a++,v++){
     const s=i+du[a],t=j+dv[a];
     const q=((wrapU&&s===n?0:s)*(m+1)+(wrapV&&t===m?0:t))*3,h=v*3;
     if(pass===0){
      sums[q]+=xyz[h];sums[q+1]+=xyz[h+1];sums[q+2]+=xyz[h+2];
      if(flax){
       uv[2*v]=Math.round(s/n*65535);uv[2*v+1]=Math.round(t/m*65535);
      }else if(stamp){
       let u=s/n,w=t/m;
       if(remap)[u,w]=remap(u,w);
       uv[2*v]=Math.round(((stamp-1)%4+.014+.972*clamp(u))*.25*65535);
       uv[2*v+1]=Math.round((Math.floor((stamp-1)/4)+.014+.972*clamp(w))*.25*65535);
      }
     }else{
      xyz[h]=sums[q];xyz[h+1]=sums[q+1];xyz[h+2]=sums[q+2];
     }
    }
   }
  }
  geo.normalizeNormals();geo.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true));
  geo.computeBoundingSphere();
  return geo;
 }
 mesh(mat,shadow=true){
  const mesh=new T.Mesh(this.geometry(),mat);mesh.castShadow=shadow;mesh.receiveShadow=shadow;
  return mesh;
 }
}

// Shared tile with coherent noise at several scales. All texture work is local.
export function noiseTexture(n=512){
 const raw=new Uint8Array(n*n*4),R=rng(941),layers=[];
 for(let count=4;count<=n;count*=2){
  const src=Float32Array.from({length:count*count},()=>R());
  const grid=new Float32Array(n*n);
  for(let y=0;y<n;y++){
   const b=y/n*count,y0=b|0,y1=(y0+1)%count,dy=smooth(b-y0);
   for(let x=0;x<n;x++){
    const a=x/n*count,x0=a|0,x1=(x0+1)%count,dx=smooth(a-x0);
    grid[y*n+x]=lerp(lerp(src[x0+y0*count],src[x1+y0*count],dx),lerp(src[x0+y1*count],src[x1+y1*count],dx),dy);
   }
  }
  layers.push(grid);
 }
 const field=new Float32Array(n*n);
 for(let i=0;i<field.length;i++){
  let noisy=0,height=0;
  layers.forEach((l,j)=>{noisy+=(l[i]-.5)*Math.pow(.71,j);height+=(l[i]-.5)*Math.pow(.55,j)});
  field[i]=height;raw[4*i+2]=clamp(.5+noisy*.61)*255;
  raw[4*i+3]=clamp(.5+R(-.29,.29)+noisy*.22)*255;
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x;
  raw[4*i]=clamp(.5+7.4*(field[y*n+(x+1)%n]-field[y*n+(x+n-1)%n]))*255;
  raw[4*i+1]=clamp(.5+7.4*(field[(y+1)%n*n+x]-field[(y+n-1)%n*n+x]))*255;
 }
 const map=new T.DataTexture(raw,n,n,T.RGBAFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 return map;
}
// The membrane and its struts share a transform. Only the membrane participates
// in the translucent pass. The inset gold prints remain opaque even on a thin web.
const gauze=new WeakMap();
export function thinFilm(basis){
 if(!basis?.isMeshStandardMaterial)return basis;
 if(!gauze.has(basis)){
  const mat=basis.clone();
  mat.defaultAttributeValues=basis.defaultAttributeValues;
  mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true;
  mat.defines={...mat.defines, LIVING_TISSUE:1};
  mat.customProgramCacheKey=()=>basis.customProgramCacheKey()+'-film';
  mat.onBeforeCompile=basis.onBeforeCompile;mat.userData.sharedSkin=true;
  basis.addEventListener('dispose',()=>mat.dispose());
  gauze.set(basis,mat);
 }
 return gauze.get(basis);
}
export function craftMaterial(noise,pigments){
 const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.76,side:T.DoubleSide});
 mat.shadowSide=T.DoubleSide;
 mat.onBeforeCompile=s=>{
  s.uniforms.certificate={value:new T.Vector4(0,0,0,0)};
  s.uniforms.patina={value:noise};s.uniforms.goldLeaf={value:inlay()};s.uniforms.paints={value:pigments};
  s.vertexShader=`attribute float kind;varying float vKind; varying vec3 vLocal;varying vec2 vStamp;
  `+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vKind=kind; vLocal=position;vStamp=uv;
   if(kind==28.)vLocal=mat3(modelMatrix)*vec3(position.x,0.,position.z);
  `);
  s.fragmentShader=`uniform vec4 certificate;uniform sampler2D patina,goldLeaf,paints; varying float vKind;varying vec3 vLocal;varying vec2 vStamp;
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float k=floor(vKind+0.5);
   vec2 coord=vLocal.xz+vLocal.y*vec2(.23,1.);
   vec4 grime=texture2D(patina,coord*.153);
   float rain=texture2D(patina,vec2(vLocal.x+vLocal.z*.41, vLocal.y*.065)*.29).b;
   float tex=grime.b;
   float brass=1.-step(.1,abs(k-1.));
   float iron=1.-step(.1,abs(k-6.));
   float glass=1.-step(.1,abs(k-5.));
   float metal=brass*.73+iron*.53+glass*.48;
   float rough=.74-metal*.53;
   float lightMask=1.-step(.1,abs(k-4.));
   vec3 goldInk=texture2D(goldLeaf,vStamp).rgb;
   vec3 albedo=diffuseColor.rgb;
   float tattoo=smoothstep(.042,.872,goldInk.r)*(k==20.?.624:1.);
   float ivory=1.-step(.1,abs(k-16.));
   float wet=1.-step(.1,abs(k-14.));
   vec2 striae=vec2(vLocal.x+.41*vLocal.z,vLocal.y+.23*vLocal.z);
   vec4 grainLine=texture2D(patina,striae*vec2(.056,.277)+.039*tex);
   float tint=grainLine.b;
   float speck=0.;
   // Project paint in the body frame. Reflect the isolated cells with padding between
   // neighbouring surfaces. Gold, pearl, silk and living skin have different grain.
   vec2 flow=vec2(vLocal.x+.413*vLocal.z,-vLocal.y+.261*vLocal.z);
   vec2 proj=flow*(k==14.?vec2(.0242,.0367):k==1.?vec2(.186,.239):k==16.?vec2(.059,.083):vec2(.0335,.0426));
   proj+=vec2(.297,.177)+vec2(grime.b-.5,tint-.5)*.019;
   vec2 grainUV=abs(fract(proj*.5)*2.-1.)*.468+.016;
   vec2 prop=k==14.||k==18.?vec2(0.):k==16.||k==5.?vec2(.5,0.):k==1.||k==6.||k==0.?vec2(0.,.5):vec2(.5);
   vec3 pigment=texture2D(paints,grainUV+prop).rgb;
   float farFade=1.-smoothstep(.035,.18,max(fwidth(proj).x,fwidth(proj).y));
   vec3 spark=vec3(0.);
   if(k==0. || k==6. || k==1.){
    // Streaks, seams of armour plate and a restrained line of oxide near the boot top.
    diffuseColor.rgb*=.72+.36*tex+.2*grime.a;
    if(k==0.){
     vec2 q=vec2(vLocal.x/2.8+vLocal.z*.012+floor(vLocal.y/1.16)*.5,vLocal.y/1.16);
     vec2 dd=abs(fract(q)-.5);
     vec2 dx=fwidth(q);
     float width=max(dx.x,dx.y);
     float line=(1.-smoothstep(.002,.006+width,min(.5-dd.x,.5-dd.y)))*(1.-smoothstep(.012,.07,width));
     diffuseColor.rgb*=1.-line*.52;
     float rust=smoothstep(.65,.92,rain)*(1.-smoothstep(2.,7.,vLocal.y))*.54;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.175,.057,.021),rust);
     diffuseColor.rgb*=.86+.25*rain;
     rough=.54+.29*tex;
    }
   } else if(k==2. || k==13.){
    vec2 deckUV=vec2(vLocal.x*.034,(k==13.?vLocal.z:vLocal.y+vLocal.z*.37)*.77);
    float grain=texture2D(patina,deckUV).b;
    diffuseColor.rgb*=.57+grain*.67+tex*.17;
    if(k==13.){
     float d=vLocal.z*3.7,w=fwidth(d);
     diffuseColor.rgb*=1.-.6*(1.-smoothstep(0.,.035+w,abs(fract(d)-.5)))*(1.-smoothstep(.05,.9,w));
    }
   } else if(k==3. || k==11.){
    diffuseColor.rgb*=.81+tex*.16+grime.a*.16;
   } else if(k==14.||k==15.){
    rough=k==14.?.285+.16*tint:.46;
    float drift=texture2D(patina,striae*vec2(.013,.040)+.015*tint).b;
    float dust=texture2D(patina,striae*vec2(.25,.638)).b;
    diffuseColor.rgb*=.27+tex*.52+.29*grime.a+.74*tint;
    if(k==14.){
     diffuseColor.rgb*=mix(vec3(.48,.91,.99),vec3(1.29,.87,1.18),drift);
     float caustic=1.-smoothstep(.0,.088,abs(tint-.58));
     diffuseColor.rgb+=vec3(.018,.012,.035)*caustic*.62;
     speck=smoothstep(.75,.95,grime.a+.098*tint)*smoothstep(.56,.82,dust)*smoothstep(.36,.76,tex);
    }else{
     diffuseColor.rgb*=mix(vec3(.84,.61,.67),vec3(1.14,1.06,.88),drift);
     speck=smoothstep(.71,.882,grime.a+.069*tex)*smoothstep(.74,.961,dust+.21*tint);
    }
   }else if(k==16.||k==17.||k==18.||k==19.||k==20.){
    diffuseColor.rgb*=.57+.19*grime.a+.26*tint+.34*tex;
    if(k==16.){
     diffuseColor.rgb*=mix(vec3(1.06,.917,.781),vec3(.728,.81,1.12),smoothstep(.19,.812,grainLine.b));
     rough=.233+tex*.15;metal=.163;
    }
    if(k==17.){rough=.199;metal=.24;}
    if(k==18.){rough=.37;metal=.31;}
    if(k==19.){rough=.366;diffuseColor.rgb*=.47+tex*.49;}
    if(k==20.){
     vec2 uvWeave=fract(striae*vec2(7.,8.))-.5;
     diffuseColor.rgb*=.95+.16*grime.a-.16*(1.-smoothstep(.05,.13,length(uvWeave)));
     rough=.626;
    }
    } else if(k==24.||k==26.){
    metal=.113;rough=.146+tex*.091;
    float localHue=smoothstep(.257,.811,tint+.083*pigment.b);
    diffuseColor.rgb*=.317+.479*localHue;
    spark+=albedo*(.176+.233*localHue);
   } else if(k==25.){
    rough=.159+.062*tint;
    metal=.076;
    vec3 shell=mix(vec3(.996,.467,.619),vec3(.491,.831,1.143),smoothstep(.29,.729,grainLine.b));
    diffuseColor.rgb*=shell*(.878+.331*tex);
    spark+=diffuseColor.rgb*(.37+.384*smoothstep(.31,.74,pigment.g));
   } else if(k==23.){
    metal=.123;rough=.393+.154*tex;
    float light=(.348+.429*tint+.472*tex);
    float flicker=.723+.613*pigment.r+.483*pigment.g;
    diffuseColor.rgb*=.48+.3*tint;
    spark+=albedo*light*flicker*1.127;
   } else if(k==22.){
    rough=.241+.079*tex;metal=.267;
    diffuseColor.rgb*=.441+.31*tint;
    spark+=albedo*(.176+.244*tint);
   } else if(k==21.){
    metal=.187;rough=.329;
    float shape=texture2D(patina,striae*.118).b;
    diffuseColor.rgb*=.329+.317*shape;
    spark+=albedo*(.27+.651*tint);
   } else if(k>=7.){
    float rock=texture2D(patina,coord*.034).b;
    diffuseColor.rgb*=.54+.32*grime.a+.49*tex+rock*.16;
    if(k==7.)diffuseColor.rgb*=mix(.4,1.,smoothstep(.6,2.,vLocal.y));
    if(k==12.){
     float d=vLocal.x+vLocal.z+vLocal.y*2.;
     diffuseColor.rgb*=1.-.3*(1.-smoothstep(0.,.08+fwidth(d),abs(fract(d)-.5)))*(1.-smoothstep(.1,.6,fwidth(d)));
    }
   }
   if(k==14.||k==18.){
    vec3 oceanInk=pow(pigment,vec3(2.2));
    float dark=1.-smoothstep(.098,.32,max(albedo.r,albedo.g));
    float ink=farFade*dark*(k==18.?.129:.91);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.391+1.86*pigment.b)+oceanInk*.39,ink);
    vec3 gloss=oceanInk*smoothstep(.159,.64,max(pigment.r,pigment.g));
    spark=ink*(vec3(.65,1.16,1.31)*gloss);
   }
   if(k==16.){
    diffuseColor.rgb*=mix(vec3(1.),(.09+1.22*pow(pigment,vec3(2.032))),.989*farFade);
    rough+=.13*(.76-pigment.g);
   }
   if(k==1.||k==6.||k==0.){
    diffuseColor.rgb*=mix(1.,.384+1.105*pigment.g,(k==1.?.977:k==6.?.64:.524)*farFade);
    rough+=.121*farFade*(.549-pigment.g);
   }
   if(k==15.||k==3.||k==11.||k==20.){
    float silk=smoothstep(.236,.915,pigment.r)*.56+pigment.g*.6;
    diffuseColor.rgb*=mix(1.,.512+1.104*silk,(k==15.?.92:.588)*farFade);
    spark+=albedo*silk*.13*farFade;
   }
   // ship surface
   ${saltAndWear}
   vec3 laid=mix(vec3(.435,.144,.041),vec3(1.19,.762,.256),goldInk.g)*(.63+.68*tex);
   diffuseColor.rgb*=1.-goldInk.b*.48;
   diffuseColor.rgb=mix(diffuseColor.rgb,laid,tattoo);
   metal=mix(metal,.63,tattoo);
   rough=mix(rough,.267,tattoo);
   brass=max(brass,tattoo);
  `).replace('#include <roughnessmap_fragment>',`
   float roughnessFactor=rough;
  `).replace('#include <metalnessmap_fragment>',`
   float metalnessFactor=metal;
  `).replace('#include <emissivemap_fragment>',`
   float lum=lightMask*2.13+glass*.15+(k==3.? .128:0.)+(k==15.?.159:0.)+(k==14.?.07:0.)+(k==17.?.416:0.);
   if(k==19.)lum=.44+1.14*smoothstep(.34,.79,tint);
   totalEmissiveRadiance+=albedo*lum*(1.-tattoo)+diffuseColor.rgb*brass*.145;
   totalEmissiveRadiance+=speck*vec3(.94,.494,.239)+spark*(1.-tattoo);
  `).replace('#include <opaque_fragment>',`
   // Broad ribbons of reflected sky and sea keep burnished edging legible at small sizes.
   vec3 viewDir=normalize(vViewPosition);
   vec3 worldN=inverseTransformDirection(normal,viewMatrix);
   vec3 R=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
   float facing=1.-clamp(dot(viewDir,normal),0.,1.);
   float edge=facing*facing*facing;
   float hem=R.y+.107*(tex-.5)+.111*(tint-.5)+.089*(grime.a-.5);
   float high=smoothstep(.0,.28,hem);
   float stripe=1.-smoothstep(.022,.174,abs(hem-.47));
   float lip=1.-smoothstep(.018,.078,abs(hem-.111));
   float low=1.-smoothstep(.007,.26,abs(hem+.44));
   vec3 gleam=vec3(.06,.123,.174)*(.38+high*1.5)+vec3(.38,.21,.07)*(stripe+.51*lip)+vec3(.01,.095,.104)*low;
   float ocean=smoothstep(.765,1.,-worldN.y);
   float rim=clamp(.31+.74*worldN.y,0.,1.)*edge;
   vec3 protect=diffuseColor.rgb;
   outgoingLight+=brass*protect*(vec3(.236,.203,.162)*high+vec3(1.19,.87,.504)*(stripe*.68+.42*low+.29*lip));
   outgoingLight+=brass*(vec3(1.,.68,.31)*(.71*rim+lip*.143)+vec3(.19,.12,.05)*edge);
   outgoingLight+=iron*(.34*gleam+.073*edge);
   outgoingLight+=ivory*(gleam*.135+vec3(.317,.198,.097)*rim+protect*vec3(.278,.249,.23));
   if(k==22.)outgoingLight=outgoingLight*.878+gleam*vec3(.214,.061,.131)
     +edge*vec3(.144,.081,.097)+stripe*(albedo*1.192+vec3(.113,.039,.046));
   if(k==21.)outgoingLight+=.206*gleam+vec3(.15,.066,.031)*edge;
   outgoingLight+=glass*(gleam*(.83+.38*tex)+vec3(.317,.48,.59)*edge+vec3(.131,.224,.261)*stripe);
   if(k==14.||k==17.||k==18.){
    float bright=smoothstep(.206,.72,tex);
    vec3 pearl=vec3(.32,.488,.79)*rim+vec3(.039,.218,.242)*edge*(1.-rim);
    outgoingLight+=pearl*(.317+bright*.419)+gleam*(.09+bright*.16)*(k==17.?.534:k==18.?.58:.419);
    outgoingLight+=vec3(.053,.032,.017)*stripe*bright*bright;
   }
   if(k==17.)outgoingLight*=vec3(1.3,.914,.71);
   if(k==15.||k==20.||k==3.){
    outgoingLight+=vec3(.157,.095,.078)*edge+protect*rim*(.38+.216*tex);
   }
   if(k==28.){
    // Turned bronze. Concentric tool marks are fixed to the axle. The
    // pair of broad highlights follows the view, independent of wheel RPM.
    float radius=length(vLocal);
    vec3 direction=vLocal/max(.001,radius);
    float v=abs(dot(direction,normalize(R+vec3(.596,.118,-.628))));
    float ring=.46+.54*cos(radius*40.);
    float grain=1.+.18*(ring-.5)*(1.-smoothstep(.033,.192,fwidth(radius)));
    float shine=pow(v,8.)+.971*pow(v,39.);
    float jet=dot(direction,normalize(vec3(.38,.06,.69)));
    float bands=.31+.41*abs(jet)+.22*cos(.661*radius);
    outgoingLight=albedo*grain*(bands*.686+.54*shine)+vec3(1.,.612,.229)*shine*.936;
    outgoingLight+=vec3(.034,.193,.238)*(.18+v)*abs(jet)+edge*vec3(.091,.076,.053);
   }
   if(k==30.){
    float slag=smoothstep(.23,.73,tex+.28*grime.g-.096);
    float lines=sin(length(vLocal.xz)*3.77-1.6*tex+grime.g)*.28+.721;
    outgoingLight=vec3(1.34,.044,.003)*(1.+slag)+vec3(3.3,1.412,.209)*pow(slag*lines,4.1)+albedo*1.61+edge*vec3(.37,.041,.003);
   }
   if(k==29.){
    float v=R.y+.43*R.x-.26*R.z+.173*(tex-.5);
    float lamella=.52+.431*cos(facing*13.+tex*2.+R.y*4.33);
    vec3 sea=mix(vec3(.021,.069,.276),vec3(.046,.697,.978),lamella);
    vec3 sky=mix(vec3(.083,.019,.278),vec3(.546,.194,.876),lamella);
    vec3 glass=mix(sea,sky,smoothstep(-.29,.85,v));
    float glint=exp(-36.*(v-.08)*(v-.08))+exp(-144.*(v-.54)*(v-.54))*.4;
    outgoingLight=mix(.053*outgoingLight+.824*glass+.199*albedo+vec3(.226,.214,.379)*glint+gleam*.31+edge*vec3(.173,.266,.526),outgoingLight,tattoo);
   }
   if(k==27.){
    // The hand-polished silver holds warm sunlight, a horizon and the
    // coloured falloff of the mercury substrate at oblique angles.
    float col=R.y+.16*R.z+.006*(tex-.5);
    vec3 zenith=mix(vec3(.216,.363,.613),vec3(.953,.679,.541),smoothstep(.24,1.,col));
    vec3 water=mix(vec3(.118,.251,.346),vec3(.84,.392,.358),smoothstep(-.846,.04,col));
    vec3 sky=mix(water,zenith,smoothstep(-.117,.099,col));
    float band=1.-smoothstep(.011,.14,abs(col-.24));
    float hair=1.-smoothstep(.014,.062,abs(col+.04));
    float sun=pow(max(.0,dot(R,normalize(vec3(.331,.797,-.467)))),20.);
    vec3 rainbow=.211+.144*cos(vec3(1.,3.,5.)+col*14.+facing*21.);
    vec3 reflectance=sky*1.32+vec3(.92,.773,.431)*(.663*band+1.431*hair+sun*3.251)+rainbow;
    outgoingLight=outgoingLight*.227+albedo*reflectance+edge*vec3(.754,.353,.201);
   }
   if(k==25.){
    outgoingLight+=vec3(.383,.573,.989)*edge+vec3(.927,.688,.387)*(lip*.608+rim)+gleam*.366;
   }
   #ifdef LIVING_TISSUE
     float tissue=clamp(tex*.48+.43*tint+.181*(grime.a-.5),0.,1.);
     diffuseColor.a=mix(.617+.349*tissue,1.,clamp(.942*tattoo+edge,0.,1.));
     if(k==24.||k==26.){
      float lip2=1.-smoothstep(.017,.18,abs(hem+.281));
      float cloud=smoothstep(.48,.687,pigment.b)*.42+.139*tint;
      float glint=lip2*.33+stripe*.28+cloud*.28+.157*tissue;
      vec3 aqua=vec3(.006,.109,.234)+albedo*vec3(.041,.133,.271);
      vec3 ray=vec3(.052,.371,.509)*(glint+.183*edge)+gleam*.819;
      outgoingLight=mix(aqua+outgoingLight*.331+ray,outgoingLight,tattoo);
      diffuseColor.a=mix(.231+.764*glint+.277*edge,.97,tattoo);
      if(k==26.){
       outgoingLight=mix(vec3(.191,.403,.328)+gleam*.768+ray*.147,outgoingLight,tattoo);
       diffuseColor.a=mix(.057+.262*glint+.387*edge,.94,tattoo);
      }
     }
     outgoingLight=outgoingLight*mix(vec3(.73,.94,.978),vec3(1.),tattoo)+diffuseColor.rgb*(.084+.318*tissue)*(1.-tattoo)+(.079+.163*edge)*gleam;
   #endif
   #include <opaque_fragment>
  `);
 };
 mat.customProgramCacheKey=()=> 'brasswake-craft-5';
 return mat;
}
