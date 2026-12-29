import * as T from 'three';

// The single-channel buffer contains obscurance, never scene colour. A
// depth reject on both passes keeps rope and spars out of a wall behind.
const silhouette=`
 // Only a foreground spike has farther neighbours on *both* sides.
 // Do not darken it as if it were a concave joint in the wall.
 float onSurface(vec2 lo,vec2 hi,float unitZ){
  vec2 gap=min(-lo,hi);
  return 1.-smoothstep(.018+2.*unitZ,.06+4.*unitZ,max(gap.x,gap.y));
 }
`;
const raw=`
 varying vec2 vUv;
 uniform sampler2D zMap;
 uniform vec2 px;
 uniform float nearZ,farZ,pixelSpan;
 ${silhouette}
 float linearZ(vec2 uv){
  float d=texture2D(zMap,uv).r;
  return nearZ*farZ/(farZ-d*(farZ-nearZ));
 }
 float dither(vec2 co){
  return fract(52.982*fract(dot(co,vec2(.06711056,.00583715))));
 }
 void main(){
  vec2 uv=vUv;
  float z=linearZ(uv);
  float stepZ=z*z*((1./nearZ-1./farZ)/16777215.);
  float usable=(1.-smoothstep(.045,.16,stepZ))*(1.-smoothstep(430.,570.,z));
  float ao=0.;
  if(usable>0.){
   float angle=fract(dither(gl_FragCoord.xy)*.62+dither(gl_FragCoord.yx+22.738)*.523)*6.2831853;
   float unitZ=z*pixelSpan;
   vec2 ux=vec2(px.x,0.),uy=vec2(0.,px.y);
   vec2 lo=z-vec2(linearZ(uv-ux),linearZ(uv-uy));
   vec2 hi=vec2(linearZ(uv+ux),linearZ(uv+uy))-z;
   vec2 slope=mix(lo,hi,lessThan(abs(hi),abs(lo)));
   // Both neighbours off the surface on one axis: a subpixel silhouette.
   float edge=max(abs(slope.x),abs(slope.y));
   usable*=onSurface(lo,hi,unitZ)*(1.-smoothstep(.045+7.*unitZ,.22+12.*unitZ,edge));
   vec3 face=normalize(vec3(clamp(slope,vec2(-7.*unitZ),vec2(7.*unitZ)),unitZ));
   float maxRadius=clamp(2.61/unitZ,6.,25.);
   float thickness=clamp(.92*unitZ,.015,.17);
   for(int d=0;d<8;d++){
    float p=angle+.785398163*float(d);
    vec2 ray=vec2(cos(p),sin(p));
    float best=0.;
    for(int j=0;j<3;j++){
     float k=float(j)+.5+.23*sin(p+angle);
     vec2 delta=round((1.73+maxRadius*k*k/7.9)*ray);
     float dz=z-linearZ(uv+delta*px);
     vec3 D=vec3(delta*unitZ,dz);
     float radius=length(D);
     float cutoff=1.-smoothstep(.68,4.65,radius);
     float hit=max(0.,(dot(D,face)-thickness)/max(.001,radius)-.084);
     best=max(best,hit*cutoff);
    }
    ao+=best;
   }
  }
  gl_FragColor=vec4(usable*clamp(ao/8.,0.,.57),0.,0.,1.);
 }
`;
export const contactSupport=silhouette;
export const filterContact=`
 if(z<570.&&depthStep<.16){
  vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
  vec2 aL=z-vec2(linearZ(uv-dx),linearZ(uv-dy));
  vec2 aR=vec2(linearZ(uv+dx),linearZ(uv+dy))-z;
  float small=max(.008,z*pixelSpan);
  vec2 grad=clamp(mix(aL,aR,lessThan(abs(aR),abs(aL))),vec2(-4.*small),vec2(4.*small));
  float amt=texture2D(contactMap,uv).r;
  float sum=1.,err=.026+1.57*small;
  const vec2 taps[16]=vec2[16](
   vec2(1,0),vec2(0,1),vec2(-1,0),vec2(0,-1),
   vec2(1,1),vec2(-1,1),vec2(-1,-1),vec2(1,-1),
   vec2(2,1),vec2(2,-1),vec2(-2,1),vec2(-2,-1),
   vec2(1,2),vec2(-1,2),vec2(1,-2),vec2(-1,-2));
  for(int i=0;i<16;i++){
   vec2 at=uv+px*taps[i];
   float stepZ=linearZ(at)-z-dot(grad,taps[i]);
   float keep=1.-smoothstep(.1,.97,abs(stepZ)/err);
   float w=keep*(i<4?.853:(i<8?.619:.314));
   sum+=w;amt+=texture2D(contactMap,at).r*w;
  }
  c*=exp(-bayWeight*onSurface(aL,aR,small)*amt/sum*vec3(1.89,1.78,1.58));
 }
`;

export function createBayContacts(end,weight){
 const {composite:{quad,u},hdr}=end;
 const target=new T.WebGLRenderTarget(hdr.width,hdr.height,{depthBuffer:false,stencilBuffer:false,
  format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
 const span={value:0};
 function screen(fragmentShader,uniforms,defines={}){
  const material=new T.ShaderMaterial({vertexShader:quad.material.vertexShader,fragmentShader,
   uniforms,defines,depthTest:false,depthWrite:false});
  const mesh=new T.Mesh(quad.geometry,material);
  mesh.frustumCulled=false;
  return mesh;
 }
 const sample=screen(raw,{nearZ:u.nearZ,farZ:u.farZ,px:u.px,zMap:u.zMap,pixelSpan:span});
 const resolve=screen(quad.material.fragmentShader,
  {...u,contactMap:{value:target.texture},pixelSpan:span,bayWeight:weight},{WHITE_BAY:1});
 return {target,sample,resolve,
  draw(renderer,camera){
   // Vertical metres covered by one pixel per metre of eye depth.
   span.value=2*u.px.value.y/Math.max(.001,camera.projectionMatrix.elements[5]);
   renderer.setRenderTarget(target);
   try{renderer.render(sample,end.cam)}
   finally{renderer.setRenderTarget(null)}
   renderer.render(resolve,end.cam);
  },
  dispose(){
   target.dispose();sample.material.dispose();resolve.material.dispose();
  }
 };
}
