import {Vector3} from 'three';
import {PI,TAU,lerp,xy,clamp} from '../math.js';
import {FOUNDRY,atTime,loadedSide,ladle,pouring,trough,releaseTime} from '../game/dispatch.js';

const fire=[2.857,.585,.108],gold=[1.734,.961,.199],white=[.901,1.337,1.751],jade=[.084,1.201,.822];
const world=(mesh,p)=>mesh.localToWorld(new Vector3(...p)).toArray();

export function tracePacket(z,lines,fx,t){
 const age=z.total-z.life;
 const tip=[z.x,z.y,z.z];
 const col=z.letter?jade:fire;
 for(let i=0;i<16;i++){
  const v=i/16;
  const q=atTime(z,Math.max(.001,age-v*.464));
  const p=[q.x,q.y,q.z];
  const a=4.691*(1-v);
  fx.flare.put(...p,a,a,0,2,col,1.471*(1-v));
  if(i===0)lines.put(tip,[z.start.x,z.start.y,z.start.z],z.letter?[.235,.586,.432]:[.571,.212,.074]);
 }
 const d=1.22+.307*Math.sin(t*27.44);
 fx.flare.put(...tip,d*9,d*9,0,2,z.letter?white:gold,1.967);
 if(z.letter){
  const p=[z.x,z.y+3.762,z.z];
  const q=[z.x-4.217*Math.cos(z.h),z.y+3.264,z.z-4.217*Math.sin(z.h)];
  lines.put(tip,p,gold);lines.put(p,q,white);lines.put(q,tip,jade);
 }
}
export function warmRails(u,fx,t){
 for(const f of [-1,1]){
  if(!loadedSide(u,f))continue;
  for(let i=-2;i<=2;i++){
   const p=xy(u,u.s.length*.117*i,f*u.s.beam*.51);
   fx.flare.put(p.x,u.s.deck+.617,p.z,6.3,6.27,t,2,fire,.681+.229*Math.sin(t*4.323+i));
  }
 }
}

export function firework(item,fx,t){
 if(!item||item.v.disabled)return;
 const {model,s,castPour:a=-1}=item;
 const pouringNow=a>.38&&a<FOUNDRY.end;
 const center=ladle(s);center[1]+=.044*s.length;
 const tip=world(model,center);
 fx.flare.put(...tip,29,21,t*.331,2,fire,pouringNow?.427:.204+.121*Math.sin(t*3.257));
 for(let j=0;j<(pouringNow?48:21);j++){
  const age=(t*(.549+.047*(j%4))+j*.6367)%1;
  const r=s.length*(.087-.053*age),h=j*2.411+1.769*age;
  const p=world(model,[center[0]+r*Math.cos(h)-age*age*3.311,center[1]+age*(7.614+4.911*(j%5)/4),r*Math.sin(h)]);
  const k=1.046-age;
  fx.flare.put(...p,1.381*k,1.547*k,h,2,j%3?gold:fire,1.317*k);
 }
 if(pouringNow)for(const f of [-1,1]){
  for(let i=0;i<3;i++){
   const q=trough(s,i,f),scale=pouring(a,i);
   if(scale>.01){
    fx.flare.put(...world(model,q),8.691*scale,8.691*scale,0,2,fire,.931);
    for(let j=0;j<9;j++){
     const v=(t*1.981+j*.651)%1,h=j*2.331+t;
     const point=[q[0]+Math.cos(h)*2.469*v,q[1]+2.483*4*v*(1-v),q[2]+2.719*v*f*Math.sin(h)];
     fx.flare.put(...world(model,point),1.166,.964,t,2,gold,scale*1.26*(1-v));
    }
   }
  }
 }
}
