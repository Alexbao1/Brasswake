import * as T from 'three';
import {filterContact,contactSupport} from './bayAtmosphere/contacts.js';
import {edgeResolve} from './edgeResolve.js';
const sv=`varying vec2 vUv;void main(){ vUv=uv;gl_Position=vec4(position.xy,0.,1.); }`;
const blur=`
varying vec2 vUv;
uniform sampler2D inputMap;
uniform vec2 shift;
uniform float bright;
vec3 get(vec2 uv){
 vec3 c=texture2D(inputMap,uv).rgb;
 if(bright>0.){
  float v=max(c.r,max(c.g,c.b));
  c*=smoothstep(.69,2.33,v)+.018;
 }
 return min(vec3(6.5),c);
}
void main(){
 vec3 c=get(vUv)*.227027;
 c+=(get(vUv+shift*1.38462)+get(vUv-shift*1.38462))*.316216;
 c+=(get(vUv+shift*3.23077)+get(vUv-shift*3.23077))*.070270;
 gl_FragColor=vec4(c,1.);
}`;
const composite=fine=>`
 varying vec2 vUv;
 uniform sampler2D mainMap,zMap,bloomMap;
 uniform vec2 px;
 uniform float nearZ,farZ,focus,beauty,power,halo;
 uniform vec3 highAir,star;
 #ifdef WHITE_BAY
  uniform float bayWeight,pixelSpan;
  uniform sampler2D contactMap;
  ${contactSupport}
 #else
  const float bayWeight=0.;
 #endif
 float linearZ(vec2 uv){
  float d=texture2D(zMap,uv).r;
  return nearZ*farZ/(farZ-d*(farZ-nearZ));
 }
 ${fine?edgeResolve:''}
 float dither(vec2 co){
  return fract(52.982*fract(dot(co,vec2(.06711056,.00583715))));
 }
 void main(){
  vec2 uv=vUv;
  float z=linearZ(uv);
  vec3 c=texture2D(mainMap,uv).rgb;
  float bokeh=beauty*smoothstep(focus+39.,focus+198.,z)*(1.-bayWeight);
  float angle=dither(gl_FragCoord.xy)*6.28;
  // One D24 step in view metres, from the derivative of linearZ.
  // Fade around the 8 cm contact bias before quantized slopes draw bands.
  float depthStep=z*z*((1./nearZ-1./farZ)/16777215.);
  // At range even adjacent samples on a smooth slope can be metres apart.
  float contactWeight=(1.-smoothstep(.04,.16,depthStep))*(1.-smoothstep(105.,295.,z))*(1.-bayWeight);
  vec2 gradient=vec2(dFdx(z),dFdy(z));
  ${fine?'c=resolveEdges(c,uv,z);':''}
  float contact=0.;
  float r=clamp(362./z,.92,5.);
  float count=1.;
  for(int i=0;i<12;i++){
   float phase=angle+float(i)*2.39996;
   float t=sqrt(float(i+1)/12.);
   vec2 q=vec2(cos(phase),sin(phase))*t;
   vec2 off=px*q;
   if(bokeh>0.02){
    vec2 pos=uv+off*(bokeh*2.14+.1);
    float f=smoothstep(focus+14.,focus+38.,linearZ(pos));
    c+=texture2D(mainMap,pos).rgb*f;
    count+=f;
   }
   if(contactWeight>0.){
    float diff=z-linearZ(uv+off*r*2.42);
    // A smooth water plane, even at grazing incidence, casts no shadow on itself.
    float expected=max(0.,-dot(gradient,q)*r*2.42);
    float excess=diff-min(expected,3.7);
    contact+=smoothstep(.08,.41,excess)*(1.-smoothstep(.58,3.7,diff));
   }
  }
  c/=count;
  c*=1.-(contact/12.)*.73*contactWeight;
  #ifdef WHITE_BAY
  ${filterContact}
  #endif
  float haze=beauty*smoothstep(focus+32.,focus+411.,z);
  vec2 starDelta=(uv-star.xy)*vec2(px.y/px.x,1.);
  float hot=star.z*halo;
  float glow=exp(-dot(starDelta,starDelta)*6.)*hot;
  c=mix(c,vec3(.29,.301,.315)*highAir,haze*mix(.46,.131,bayWeight)*(1.-smoothstep(1500.,7000.,z)));
  c+=vec3(1.,.58,.21)*glow*(.037+.27*haze);
  vec3 bloom=texture2D(bloomMap,uv).rgb;
  c+=bloom*mix(.235,.171,bayWeight);
  vec2 vign=(uv-.5)*vec2(.92,1.);
  float vd=dot(vign,vign);
  c*=mix(1.045-.74*vd,1.056-.34*vd,bayWeight);
  c*=power;
  float light=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(light),c,mix(1.075,1.018,bayWeight));
  c=max(c-mix(vec3(.009,.004,.0025),vec3(.0025,.0018,.0012),bayWeight),vec3(.0001));
  c*=vec3(1.025,1.,.979);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  gl_FragColor.rgb=gl_FragColor.rgb*.973+vec3(.003,.007,.012);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(dither(gl_FragCoord.yx)-.5)*.012;
 }
`;
function pass(g,fragment,data){
 const uniforms=Object.fromEntries(Object.entries(data).map(([k,value])=>[k,{value}]));
 const mat=new T.ShaderMaterial({vertexShader:sv,fragmentShader:fragment,uniforms,depthTest:false,depthWrite:false});
 const quad=new T.Mesh(g,mat);quad.frustumCulled=false;
 return {quad,u:uniforms};
}
export class Finish{
 constructor(quality){
  this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const g=new T.PlaneGeometry(2,2),zMap=new T.DepthTexture(1,1,T.UnsignedIntType);
  const params={type:T.HalfFloatType};
  this.hdr=new T.WebGLRenderTarget(1,1,{...params,depthTexture:zMap,samples:quality>=2?4:0});
  this.low=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{...params,depthBuffer:false}));
  this.blur=pass(g,blur,{inputMap:null,shift:new T.Vector2(),bright:1});
  const fine=quality>=2;
  this.composite=pass(g,composite(fine),{mainMap:this.hdr.texture,zMap,bloomMap:this.low[1].texture,px:new T.Vector2(),focus:100,beauty:1,nearZ:.1,farZ:15000,highAir:new T.Vector3(),star:new T.Vector3(),power:1,halo:1,...(fine?{edgeEnabled:true}:{})});
 }
 // The bay resolve shares the same uniform object as the regular pass.
 get edgeEnabled(){return this.composite.u.edgeEnabled?.value??false}
 set edgeEnabled(enabled){
  const flag=this.composite.u.edgeEnabled;
  if(flag)flag.value=!!enabled;
 }
 dispose(){
  this.hdr.dispose();this.low.forEach(t=>t.dispose());
  this.blur.quad.geometry.dispose();
  this.blur.quad.material.dispose();this.composite.quad.material.dispose();
 }
 resize(w,h){
  w=Math.floor(w);h=Math.floor(h);
  this.hdr.setSize(w,h);for(const b of this.low)b.setSize(Math.floor(w/4),Math.floor(h/4));
  this.composite.u.px.value.set(1/w,1/h);
 }
 draw(view){
  const {renderer:r,scene,camera:cam}=view,{hdr,low,composite,blur}=this;
  r.setRenderTarget(hdr);r.render(scene,cam);
  for(let k=0;k<4;k++){
   const n=k%2;
   blur.u.inputMap.value=k===0?hdr.texture:low[1-n].texture;
   blur.u.bright.value=k?0:1;
   blur.u.shift.value.set(n?0:(1+k*.36)/low[0].width,n?(1+(k-1)*.36)/low[0].height:0);
   r.setRenderTarget(low[n]);r.render(blur.quad,this.cam);
  }
  const u=composite.u;
  u.nearZ.value=cam.near;u.farZ.value=cam.far;u.focus.value=view.distance;
  u.beauty.value=view.harbor?1:0;
  u.highAir.value.copy(view.ocean.u.tint.value);
  const p=cam.position.clone().addScaledVector(view.ocean.u.sunDir.value,6000).project(cam);
  u.star.value.set(p.x*.5+.5,p.y*.5+.5,p.z>1?0:1);
  u.halo.value=(1-view.ocean.u.cloud.value)*(view.ocean.u.directGain?.value??1);
  u.power.value=view.weather==='squall'?1.09:1;
  if(this.bayContacts)return this.bayContacts.draw(r,cam);
  r.setRenderTarget(null);r.render(composite.quad,this.cam);
 }
}
