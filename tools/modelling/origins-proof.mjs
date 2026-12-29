// Offline orthographic check of vertex paint and silhouette. No WebGL or UI.
import {writeFileSync} from 'node:fs';
import utils from '../../node_modules/playwright-core/lib/utilsBundle.js';
import {Vector3,Color} from 'three';
import {vessel,HULLS} from '../../src/game/hulls.js';
import {ORIGIN_KEYS} from '../../src/game/shipOrigins.js';
import {makeShip} from '../../src/view/ships.js';
import {updateMachines} from '../../src/view/sculpt.js';
const {PNG}=utils,w=560,h=294;
const out=new PNG({width:w*2,height:h*3}),depth=new Float32Array(w*h);
const type=process.argv[2]||'swift',lod=Number(process.argv[3]??1);
for(const [i,faction] of ORIGIN_KEYS.slice(1).entries()){
 const v={...vessel(type,1),faction},model=makeShip(v,undefined,lod);
 updateMachines({model,v,lod,s:HULLS[type]},2,.1,1,8);
 model.updateMatrixWorld(true);
 let half=HULLS[type].length*.64,top=model.userData.highest;
 model.traverseVisible(o=>{
  if(!o.geometry||o.isInstancedMesh)return;
  const p=new Vector3(),a=o.geometry.attributes.position;
  for(let j=0;j<a.count;j++){
   p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
   half=Math.max(half,Math.abs(.971*p.x-.24*p.z));
   top=Math.max(top,p.y-.18*(.24*p.x+.971*p.z));
  }
 });
 const scale=Math.min(w/(half*2.08),h/(top*1.26));
 const pixel=(x,y)=>4*((y+Math.floor(i/2)*h)*out.width+x+i%2*w);
 depth.fill(-Infinity);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const j=pixel(x,y);
  out.data.set(y>h*.85?[95,147,162,255]:[188,208,214,255],j);
 }
 const col=new Color(),p=new Vector3();
 model.traverseVisible(o=>{
  if(!o.geometry||o.isInstancedMesh)return;
  const {position:a,color:c}=o.geometry.attributes;
  if(!c)return;
  function vertex(j){
   p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
   const z=.24*p.x+.971*p.z;
   return [w*.5+(.971*p.x-.24*p.z)*scale,h*.85-(p.y-.18*z)*scale,z,p.y];
  }
  for(let k=0;k<a.count;k+=3){
   const A=vertex(k),B=vertex(k+1),C=vertex(k+2);
   if(Math.max(A[3],B[3],C[3])<0)continue;
   const x1=B[0]-A[0],y1=B[1]-A[1],x2=C[0]-A[0],y2=C[1]-A[1],m=x1*y2-y1*x2;
   if(Math.abs(m)<.001)continue;
   const u0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0]))),u1=Math.min(w-1,Math.max(A[0],B[0],C[0]));
   const v0=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1]))),v1=Math.min(h-1,Math.max(A[1],B[1],C[1]));
   const light=.66+.61*Math.abs(o.geometry.attributes.normal.getY(k));
   for(let y=v0;y<=v1;y++)for(let x=u0;x<=u1;x++){
    const u=((x-A[0])*y2-(y-A[1])*x2)/m,t=((y-A[1])*x1-(x-A[0])*y1)/m,r=1-u-t;
    if(Math.min(u,t,r)<0||A[3]*r+B[3]*u+C[3]*t<0)continue;
    const z=A[2]*r+B[2]*u+C[2]*t;
    if(z<=depth[y*w+x])continue;
    depth[y*w+x]=z;
    const ch=j=>light*(c.array[k*3+j]*r+c.array[k*3+3+j]*u+c.array[k*3+6+j]*t);
    const color=col.setRGB(ch(0),ch(1),ch(2)).getHex();
    out.data.set([color>>16,(color>>8)&255,color&255,255],pixel(x,y));
   }
  }
 });
}
writeFileSync(new URL('../../qa/modelling/origins-'+type+'-'+lod+'.png',import.meta.url),PNG.sync.write(out));
