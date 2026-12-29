import * as T from 'three';
// For a single static district only. Look at the actual overhangs and facades
// from stratified directions above the horizon. The texture stores depths,
// not shading, and stays independent of the player's camera and the sun.
export function* captureSky(v,objects,own){
 const r=v.renderer,n=4,unit=Math.min(v.quality===3?832:640,Math.floor(r.capabilities.maxTextureSize/n)),size=n*unit;

 const depth=new T.DepthTexture(size,size,T.UnsignedIntType);depth.minFilter=depth.magFilter=T.LinearFilter;depth.compareFunction=T.LessEqualCompare;
 const rt=new T.WebGLRenderTarget(size,size,{depthTexture:depth,depthBuffer:true,stencilBuffer:false,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
 own(rt);
 const scene=new T.Scene(),plain=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
 for(const mesh of objects){
  const proxy=new T.Mesh(mesh.geometry,plain);
  proxy.matrixAutoUpdate=false;proxy.matrix.copy(mesh.matrix);proxy.frustumCulled=false;
  scene.add(proxy)
 }
 const origin=new T.Vector3(0,23,168);
 const projections=[],directions=[];

 try{
  for(let i=0;i<n*n;i++){
   const a=.438+i*2.39996322973,up=(i+.5)/(n*n),f=Math.sqrt(1-up*up);
   const d=new T.Vector3(f*Math.cos(a),up,f*Math.sin(a));
   directions.push(d);
   const eye=new T.OrthographicCamera(-1,1,1,-1,.1,512.1);
   eye.position.copy(origin).addScaledVector(d,256.1);eye.lookAt(origin);
   eye.updateMatrixWorld(true);
   const e=eye.matrixWorld.elements;
   const bound=[136,51,89];
   const radius=(i)=>Math.ceil(Math.abs(e[i])*bound[0]+Math.abs(e[i+1])*bound[1]+Math.abs(e[i+2])*bound[2]+2);
   eye.right=radius(0);eye.top=radius(4);eye.left=-eye.right;eye.bottom=-eye.top;
   eye.updateProjectionMatrix();
   const slice=new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
   projections.push(slice);
   rt.viewport.set((i%n)*unit,Math.floor(i/n)*unit,unit,unit);
   // Never suspend with a private framebuffer or disabled shadows.
   const base=r.getRenderTarget(),enabled=r.shadowMap.enabled,auto=r.autoClear;
   try{
    r.shadowMap.enabled=false;r.autoClear=false;r.setRenderTarget(rt);
    if(i===0)r.clear();
    r.render(scene,eye);
   }finally{r.setRenderTarget(base);r.autoClear=auto;r.shadowMap.enabled=enabled}
   if(i%4===3)yield 'capture';
  }
 }finally{
  plain.dispose()
 }
 return {target:rt,depth,projections,directions}
}
function constantDirections(){
 // Fold constant array lookups and skip two equivalent tests when no
 // occluder is present. Keep the same 16 taps, same weights and tap order.
 let code='';
 for(let j=0;j<16;j++){
  code+=`
  {
   float ct=dot(n,cityDome[${j}]);
   if(ct>=.048){
    vec3 at0=(cityProj[${j}]*vec4(receiver,1.)).xyz*.5+.5;
    if(max(abs(at0.x-.5),abs(at0.y-.5))<=.499){
     vec2 sampleUV=at0.xy*.25+vec2(${((j%4)*.25).toFixed(2)},${(Math.floor(j/4)*.25).toFixed(2)});

     vec3 zs=at0.zzz-vec3(.181,4.37,17.28)/512.;

     float w=ct*(.72+.55*cityDome[${j}].y);
     seen+=w;
     float covered=1.-textureLod(cityDepth,vec3(sampleUV,zs.x),0.);
     if(covered>0.){
       float middle=1.-textureLod(cityDepth,vec3(sampleUV,zs.y),0.);
       float distant=1.-textureLod(cityDepth,vec3(sampleUV,zs.z),0.);
       warm+=max(0.,covered-middle)*w;
       hidden+=max(0.,covered-.184*middle-.567*distant)*w;
     }
    }
   }
  }
  `;
 }
 return code;
}
export const library=`
uniform highp sampler2DShadow cityDepth;
uniform mat4 cityProj[16];
uniform vec3 cityDome[16];
uniform vec3 citySun;
float bayHash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
vec2 townSky(vec3 pt,vec3 n){

 if(abs(pt.x)>137.||pt.z<79.||pt.z>257.||pt.y<.12||pt.y>73.)return vec2(1.,0.);

 float hidden=0.,seen=0.,warm=0.;

 vec3 receiver=pt+n*.238;

 ${constantDirections()}
 return vec2(1.-hidden/max(.623,seen),warm/max(.623,seen));
}
float bayLine(float x,float thickness){
 float w=max(.002,fwidth(x)*.65);
 float fr=.5-abs(fract(x)-.5);
 return (1.-smoothstep(thickness-w,thickness+w,fr))*(1.-smoothstep(.35,.86,w));
}
`;
