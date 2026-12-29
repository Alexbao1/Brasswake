import {WOOD,LEAF,shade,blend,mix} from './forge.js';

// Folded leaf fans, opaque on the same material as the parent tree.
// The keel catches light across the fold. Gaps at the tips stay open.
export function fan(b,p,d,w,tint,fall){
 const x=d[0]-p[0],z=d[2]-p[2],scale=w/Math.max(.001,Math.hypot(x,z));
 const ridge=mix(p,d,.59);
 ridge[1]+=w*.47;
 const dark=shade(tint,.46),sun=shade(tint,1.23);
 for(const side of [-1,1]){
  const q=mix(p,d,side>0?.73:.51);
  q[0]+=side*z*scale;q[1]-=fall;q[2]-=side*x*scale;
  const c=side>0?shade(tint,.82):tint;
  if(side>0){
   b.tri(p,ridge,q,dark,LEAF,tint,c);
   b.tri(ridge,d,q,tint,LEAF,sun,c);
  }else{
   b.tri(p,q,ridge,dark,LEAF,c,tint);
   b.tri(ridge,q,d,tint,LEAF,c,sun);
  }
 }
}

export function bough(b,stem,knee,end,h){
 b.tube(stem,knee,h*.015,0x513627,WOOD,3,h*.008,false);
 b.tube(knee,end,h*.009,0x815838,WOOD,3,0,false);
}

// Older sea arenas have no dynamic LOD. Reserve full trees for the
// near reef edges and use a low, asymmetric crown on the outer hills.
export function scrub(b,x,y,z,h,c,R){
 const a=R(0,6.283),dx=h*R(.03,.12),base=[x,y,z];
 const tip=[x+dx,y+h*.89,z-.071*h],low=shade(c,.49),high=blend(c,0x94ad59,.26);
 const ring=[];
 for(let i=0;i<4;i++){
  const t=a+1.571*i,r=h*R(.13,.24);
  ring.push([x+r*Math.cos(t),y+h*R(.26,.55),z+r*Math.sin(t)]);
 }
 for(let i=0;i<4;i++){
  const p=ring[i],q=ring[(i+1)%4];
  b.tri(p,tip,q,c,LEAF,high,c);
  b.tri(p,q,base,c,LEAF,c,low);
 }
}
