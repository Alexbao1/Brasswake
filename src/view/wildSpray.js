import * as T from 'three';
import {TAU,rng,smooth,mod} from '../math.js';

// A single reusable pool for each encounter. Positive tint is fine mist,
// -1 to -2 are ballistic drops, and -3 is a glint at the waterline.
const count=256;
const vertexShader=`
 attribute vec3 mist;
 uniform float height,seaFog;
 varying float opacity,tint;
 void main(){
  tint=mist.z;
  vec4 v=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*v;
  float diameter=mist.x*projectionMatrix[1][1]*height/max(.5,-v.z);
  gl_PointSize=clamp(diameter,1.,64.);
  opacity=exp(-seaFog*seaFog*v.z*v.z)*mist.y*min(1.,diameter*diameter);
 }`;
const fragmentShader=`
 uniform float light;
 varying float opacity,tint;
 void main(){
  vec2 point=gl_PointCoord-.5;
  if(tint<-.5&&tint>-2.5)point.x*=.77-.55*tint;
  float radius=length(point);
  float a=opacity*(1.-smoothstep(.06,.5,radius));
  // Bright droplets in front of the darker underside of the mist.
  // The soft lower edge also reads against a bright hazy horizon.
  vec3 colour=vec3(.84,.965,1.);
  if(tint>0.){
   float scatter=smoothstep(.17,.88,tint+.26*(.5-gl_PointCoord.y));
   colour=mix(vec3(.137,.234,.286),vec3(1.47,1.63,1.72),scatter);
  }
  if(tint<-.5)colour*=tint<-2.5?1.14:1.51;
  gl_FragColor=vec4(colour*light,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

export class WildSpray{
 constructor(scene){
  const g=new T.BufferGeometry();
  this.xyz=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  this.data=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',this.xyz);g.setAttribute('mist',this.data);
  const uniforms={seaFog:{value:0},height:{value:900},light:{value:1}};
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false});
  const cloud=this.cloud=new T.Points(g,mat);
  cloud.visible=false;cloud.frustumCulled=false;cloud.raycast=()=>{};
  const viewport=new T.Vector4();
  cloud.onBeforeRender=renderer=>{uniforms.seaFog.value=scene.fog?.density||0;uniforms.height.value=renderer.getCurrentViewport(viewport).w};
  scene.add(cloud);
  const r=rng('diving-mist');
  this.seeds=Array.from({length:count},()=>{
   const a=r(0,TAU);
   return {x:Math.cos(a),z:Math.sin(a),radius:r(.18,1),birth:r(),rise:r(),size:r()};
  });
 }
 reset(site,night){
  this.n=0;this.cloud.position.set(site.x,0,site.z);
  this.cloud.material.uniforms.light.value=1.28-night*.96;
 }
 add(x,y,z,radius,opacity,tint=0){
  const i=this.n++;
  this.xyz.setXYZ(i,x-this.cloud.position.x,y,z-this.cloud.position.z);
  this.data.setXYZ(i,radius,opacity,tint);
 }
 flukes(p,surface,strength){
  if(p.tail<.07||strength<=0)return;
  const c=Math.cos(p.h),s=Math.sin(p.h),cr=Math.cos(p.roll),sr=Math.sin(p.roll);
  const cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),L=p.length;
  const water=surface.height(p.x-.405*L*c,p.z-.405*L*s);
  // Sample the two receding edges of the same pitched and flexed fluke
  // as the body shader. A strand of drops peels off each edge as it lifts.
  for(let i=0;i<112;i++){
   const r=this.seeds[i],age=mod(p.age+r.birth,.98);
   const u=.18+.76*r.rise,d=i%2?-1:1;
   const x=-.40-.101*u,y=.033*u*u,z=d*.214*u;
   const wag=(p.bend+Math.sin(p.beat+x*5.5)*p.swing)*smooth((-.02-x)/.445);
   const ax=Math.cos(wag)*(x+.07)-Math.sin(wag)*y-.07;
   const ay=Math.sin(wag)*(x+.07)+Math.cos(wag)*y;
   const aft=L*(cp*ax-sp*ay)-2.38*age;
   const up=L*(sp*ax+cp*ay);
   const across=cr*L*z+sr*up+r.x*.5*age;
   const high=p.level+cr*up-sr*L*z-4.91*age*age;
   if(high<water)continue;
   this.add(p.x+c*aft-s*across,high,p.z+s*aft+c*across,
    .047+.058*r.size,.82*strength*smooth(p.tail*1.4)*smooth((.98-age)*4));
  }
 }
 leap(p,kind,i,strength){
  const a=p.impact;
  if(a<0||a>1||strength<=0)return;
  const fish=kind==='fish',calf=kind==='whale',n=fish?11:calf?126:54;
  for(let j=0;j<n;j++){
   const r=this.seeds[i*n+j];
   const t=a-r.birth*(fish?.046:.146);
   if(t<0)continue;
   const up=(.42+r.rise*.58)*(fish?2.31:calf?6.72:4.7)*(p.entering?1:.84);
   const y=t*up-4.91*t*t;
   if(y<=0)continue;
   const spread=(fish?.09:calf?1.16:.24)+t*r.radius*(fish?1.8:calf?5.8:3.2);
   this.add(p.wx+r.x*spread,p.wy+y,p.wz+r.z*spread,
    (fish?.069:calf?.34:.131)*(.57+.71*r.size),.96*strength*smooth(y*11));
  }
 }
 publish(){
  const cloud=this.cloud;
  cloud.visible=this.n>0;
  cloud.geometry.setDrawRange(0,this.n);
  if(this.n)this.xyz.needsUpdate=this.data.needsUpdate=true;
 }
}
