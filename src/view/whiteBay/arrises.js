import * as T from 'three';
// Geometric corner identification in object metres. Forge outputs triangle soup,
// even when foliage is excluded by a second visibility index. Only shared,
// non-planar edges qualify. The triangulation of a broad wall must stay invisible.
const rigid=new Set([0,1,2,5,6,9,12,13,16,18,21,27,28,32]);

export function* edgeDistances(geometry){

 const p=geometry.attributes.position.array,k=geometry.attributes.kind?.array,N=p.length/3;
 if(!Number.isInteger(N/3)||!k)throw Error('Requires Forge triangles with material labels');
 // Avoid string keys and Map growth during approach. Resolve collisions
 // against the exact quantized coordinates, including negative wharf axes.
 const mask=2**Math.ceil(Math.log2(N))-1;
 const heads=new Uint32Array(mask+1),next=new Uint32Array(N);
 const folds=new Uint32Array(mask+1),chain=new Uint32Array(N);
 const xyz=new Uint32Array(N),normal=new Float32Array(N);
 const dist=new Float32Array(N*3).fill(256);
 let faces=0,count=0,planar=0;
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
 const q=n=>Math.round(n*4000);
 const position=i=>{
  if(xyz[i])return xyz[i];
  const x=q(p[3*i]),y=q(p[3*i+1]),z=q(p[3*i+2]);
  const hash=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&mask;
  for(let id=heads[hash];id;id=next[id-1]){
   const j=3*(id-1);
   if(x===q(p[j])&&y===q(p[j+1])&&z===q(p[j+2]))return xyz[i]=id;
  }
  next[i]=heads[hash];
  return xyz[i]=heads[hash]=i+1;
 };
 const write=(opposite,other)=>{
  const lane=opposite%3,t=opposite-lane;
  const P=t+(lane+1)%3,Q=t+(lane+2)%3;
  b.fromArray(p,P*3); c.fromArray(p,Q*3).sub(b);
  const length=c.length();if(length<.021)return;
  d.fromArray(p,other*3).sub(b);
  const orientation=d.dot(a.fromArray(normal,t))>0?-1:1;
  const height=a.fromArray(p,opposite*3).sub(b).cross(c).length()/length;
  if(!(height>.003))return;
  for(let i=0;i<3;i++)dist[3*(t+i)+lane]=i===lane?height*orientation:0;
 };
 for(let t=0;t<N;t+=3){
  if(t%6144===0)yield;
  if(!rigid.has(k[t]))continue;
  a.fromArray(p,t*3);b.fromArray(p,t*3+3).sub(a);c.fromArray(p,t*3+6).sub(a);
  b.cross(c);if(b.lengthSq()<1e-14)continue;
  b.normalize().toArray(normal,t);faces++;
  for(let j=0;j<3;j++){
   const x=position(t+(j+1)%3),y=position(t+(j+2)%3);
   if(x===y)continue;
   const hash=(Math.imul(Math.min(x,y),73856093)^Math.imul(Math.max(x,y),19349663))&mask;
   let adjacent=-1;
   for(let id=folds[hash];id;id=chain[id-1]){
    const lane=(id-1)%3,start=id-1-lane;
    const l=xyz[start+(lane+1)%3],r=xyz[start+(lane+2)%3];
    if((x===l&&y===r)||(x===r&&y===l)){adjacent=id-1;break}
   }
   if(adjacent<0){chain[t+j]=folds[hash];folds[hash]=t+j+1;continue}
   const m=adjacent-adjacent%3;
   if(m===t)continue;
   const dp=normal[t]*normal[m]+normal[t+1]*normal[m+1]+normal[t+2]*normal[m+2];
   if(Math.abs(dp)>.935){planar++;continue}
   write(t+j,adjacent);write(adjacent,t+j);count++;
  }
 }
 geometry.setAttribute('bayMargin',new T.BufferAttribute(dist,3));
 const result={faces,count,planar,bytes:dist.byteLength};return result;
}
// Shading bevel. Convert signed edge distances to a edgeGrad in the tangent
// plane. Fade below resolution; never draw a uniform rim or change a silhouette.
export function shapeEdges(shader,radius){
 const vertex='#include <begin_vertex>',fragment='#include <lights_physical_fragment>';
 if(!shader.vertexShader.includes(vertex)||!shader.fragmentShader.includes(fragment))throw Error('Missing tangent anchors');
 const vary='varying vec3 vMargins;\n';
 shader.vertexShader='attribute vec3 bayMargin;\n'+vary+shader.vertexShader.replace(vertex,vertex+'\n vMargins=bayMargin;');
 const bend=`
  vec3 bayV=-vViewPosition,bayX=dFdx(bayV),bayY=dFdy(bayV);
  vec3 flatFace=normalize(cross(bayX,bayY));
  vec3 axisU=cross(bayY,flatFace),axisV=cross(flatFace,bayX);
  vec3 bayDx=dFdx(vMargins),bayDy=dFdy(vMargins);
  vec3 bayAbs=abs(vMargins);
  vec3 bayWidth=max(vec3(.00001),abs(bayDx)+abs(bayDy));
  float bevelSize=${radius};
  vec3 bayMask=(1.-smoothstep(vec3(.0),vec3(bevelSize)+.52*bayWidth,bayAbs))*min(vec3(1.),vec3(bevelSize*2.42)/bayWidth);
  vec3 edgeGrad=axisU*dot(bayDx,bayMask)+axisV*dot(bayDy,bayMask);
  float curve=clamp(length(bayMask),0.,1.);
  float orient=gl_FrontFacing?1.:-1.;
  vec3 directionBay=edgeGrad*inversesqrt(max(1.e-21,dot(edgeGrad,edgeGrad)));
  normal=normalize(normal-(orient*.926*curve)*directionBay);
 `;
 shader.fragmentShader=vary+shader.fragmentShader.replace(fragment,bend+fragment);
}
