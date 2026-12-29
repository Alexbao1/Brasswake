// A port shares the existing sun with the ships. Move the light-space
// crop only. The light, its target, the spectator and the helm keep
// their original positions. Either side of the quay can be the approach.
import * as T from 'three';
import {clamp,smooth} from '../math.js';
import {shoreMaterial} from './shoreMaterial.js';

const snap=(origin,delta,span,keep,texel)=>{
 const limit=Math.max(0,span-keep);
 return Math.round((origin+clamp(delta,-limit,limit))/texel)*texel-origin;
};
export function fitShoreSun(view,site,center,distance){
 const {sun,sunDir:s,camera,quality}=view;
 const light=sun.shadow,cam=light.camera;
 const base=clamp(distance*.55,54,690);
 let span=base,ox=0,oy=0;
 const rim=site?Math.hypot(site.x-center.x,site.z-center.z)-site.r:Infinity;
 if(quality>0&&rim<655&&base<370){
  const at=site.quay||site;
  // Aim through the sea wall to include the square, rather than
  // stopping at the outer pilings or centring on an unseen summit.
  const x=at.x+(site.quay?(site.x-at.x)*.23:0),z=at.z+(site.quay?(site.z-at.z)*.23:0);
  const eye=camera.position,e=camera.matrixWorld.elements;
  const u=x-eye.x,v=z-eye.z,h=26-eye.y;
  const facing=-(u*e[8]+v*e[10]+h*e[9])/Math.max(1,Math.hypot(u,h,v));
  const seen=smooth((facing+.06)/.61);
  const weight=(1-smooth((rim-265)/390))*Math.max(seen,1-smooth((rim-31)/110));
  const k=Math.hypot(s.x,s.z),a=k>.0001?s.z/k:1,b=k>.0001?-s.x/k:0;
  const X=x-center.x,Z=z-center.z,Y=26-center.y;
  const dx=X*a+Z*b,dy=(X*b-Z*a)*s.y+Y*k;
  const reach=site.quay?211:site.r+27;
  const keep=clamp(base,54,92);
  const far=Math.max(Math.abs(dx),Math.abs(dy));
  const frame=Math.max(reach,.5*(far+reach+keep));
  span+=weight*Math.max(0,Math.min(370,frame)-base);
  const pan=weight*(1-smooth((base-196)/174));
  if(pan>0){
   const pitch=2*span/light.mapSize.x;
   const u0=center.x*a+center.z*b,v0=(center.x*b-center.z*a)*s.y+center.y*k;
   ox=snap(u0,dx*pan,span,keep,pitch);
   oy=snap(v0,dy*pan,span,keep,pitch);
  }
 }
 cam.left=ox-span;cam.right=ox+span;cam.bottom=oy-span;cam.top=oy+span;
 cam.updateProjectionMatrix();
 const extra=(span-base)/light.mapSize.x;
 light.normalBias=.016+span*.00034+extra*.21;
 light.bias=-.000036-span*.00000014-extra*.00014;
}

// A coarse top-down height print, built only for the active town and
// its landing. This restores short-range ambient occlusion in overcast
// light and on machines with shadow maps disabled. It never projects
// in the direction of the sun. There is no second shadow render.
const W=512,H=384,ppm=1.6;
function* printRoofs(out,mesh,r){
 const a=mesh.geometry.attributes,p=a.position.array,kind=a.kind.array;
 for(let i=0;i<p.length;i+=9){
  if(i&&i%3456===0)yield;
  const key=kind[i/3];
  if(key===10||key===4||key===5||key===7||key===8)continue;
  const x=p[i]*ppm+W/2-.5,z=(p[i+2]-r+185)*ppm-.5;
  const A=(p[i+3]-p[i])*ppm,B=(p[i+5]-p[i+2])*ppm;
  const C=(p[i+6]-p[i])*ppm,D=(p[i+8]-p[i+2])*ppm;
  const det=A*D-B*C;
  if(Math.abs(det)<.17)continue;
  const left=Math.max(0,Math.ceil(x+Math.min(0,A,C))),right=Math.min(W-1,Math.floor(x+Math.max(0,A,C)));
  const top=Math.max(0,Math.ceil(z+Math.min(0,B,D))),bottom=Math.min(H-1,Math.floor(z+Math.max(0,B,D)));
  const y=p[i+1],m=p[i+4]-y,n=p[i+7]-y;
  for(let j=top;j<=bottom;j++)for(let u=left;u<=right;u++){
   const s=((u-x)*D-(j-z)*C)/det,t=((j-z)*A-(u-x)*B)/det;
   if(s>=0&&t>=0&&s+t<=1){
    const index=j*W+u;
    out[index]=Math.min(255,Math.max(out[index],Math.round(4*(y+s*m+t*n))));
   }
  }
 }
}

export class ShoreLighting{
 constructor(noise){
  this.bytes=new Uint8Array(W*H);
  this.print=new T.DataTexture(this.bytes,W,H,T.RedFormat);
  this.print.generateMipmaps=true;this.print.magFilter=T.LinearFilter;
  this.print.minFilter=T.LinearMipmapLinearFilter;
  this.window=new T.Vector4(ppm/W,ppm/H,0,0);
  this.material=shoreMaterial(noise,this.print,this.window);
 }
 // Only static coast batches use this material. The player, fleet,
 // harbour boats, moving cranes, pennants and crowds keep their skins.
 update(group,site){
  if(this.site!==site||this.group!==group||this.root&&!this.root.parent){
   this.site=site;this.group=group;
   this.root=this.town=this.pier=this.job=null;
   this.stage=0;this.window.w=0;
  }
  if(!site||!group||this.stage===2)return;
  if(!this.root){
   const label=site.quay?'Harbour '+site.port:'Reef '+site.id;
   this.root=group.children.find(m=>m.name===label);
   if(!this.root)return;
   if(site.quay){
    this.town=this.root.children.find(m=>m.name==='Town');
    this.pier=this.root.children.find(m=>m.name==='Inner basin');
    this.window.z=185-site.r;
    this.bytes.fill(0);
   }
  }
  if(!site.quay){
   const detail=this.root.children[1];
   if(detail?.isMesh){detail.material=this.material;this.stage=2}
   return;
  }
  if(!this.job){
   const g=this.stage?this.pier:this.town;
   if(!g?.visible)return;
   const mesh=g.children[this.stage?0:1];
   if(!mesh?.geometry?.attributes.kind)return;
   if(!this.stage)g.children[0].material=this.material;
   mesh.material=this.material;
   this.job=printRoofs(this.bytes,mesh,site.r);
  }
  const end=performance.now()+.56;
  do{
   if(this.job.next().done){
    this.job=null;this.stage++;this.window.w=1;
    this.print.needsUpdate=true;
    break;
   }
  }while(performance.now()<end);
 }
}
