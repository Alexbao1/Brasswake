import {clamp,lerp} from '../math.js';
import {shade,WOOD,PLANK,IRON,GOLD,STONE,CORD} from './forge.js';
import {face} from './quayJoinery.js';

const tar=0x372a25,oak=0x945837,iron=0x29404a,bolt=0xd8aa60,wet=0x2f4740;
export const deckLevel=3.13,foot=-3.89,seaWall=-13.3,berthStart=31;
export const gangwayHeight=z=>deckLevel+6.4*clamp((foot-z)/(foot-seaWall));

// A level cart track down the middle, two flights of shallow stone
// steps alongside. All five meet the very same wall datum. Stone is
// built as a closed wedge rather than thirty-four floating boxes.
export function landingSteps(b,x,r,w){
 const high=gangwayHeight(seaWall),low=deckLevel,run=foot-seaWall;
 const p=(a,t,h=0)=>[x+a,lerp(high,low,t)+h,r+seaWall+run*t];
 const n=34,inner=2.06,outer=w/2;
 b.quad(p(-inner,0),p(-inner,1),p(inner,1),p(inner,0),0xb9a792,STONE);
 for(const s of [-1,1]){
  const a=s*inner,c=s*outer,rail=c-.32*s;
  for(let i=0;i<n;i++){
   const u=i/n,v=(i+1)/n,drop=6.4/n;
   const ledge=[p(a,u),p(a,v,drop),p(c,v,drop),p(c,u)];
   const face=[p(a,v,drop),p(a,v),p(c,v),p(c,v,drop)];
   b.quad(...(s>0?ledge:ledge.reverse()),i%4?0xdcbe92:0xc5ac86,STONE);
   b.quad(...(s>0?face:face.reverse()),0x82705e,STONE);
  }
  for(const t of [a,c]){
   const pts=[p(t,0),p(t,1),[x+t,low,r+seaWall]];
   b.tri(...(s>0?pts:pts.reverse()),0x857565,STONE);
   b.line(p(t,0,.079),p(t,1,.079),.157,0xdac39e,STONE);
  }
  for(const t of [0,.2,.4,.6,.8,1]){
   b.line(p(rail,t,-.084),p(rail,t,1.07),.093,iron,IRON);
  }
  b.line(p(rail,0,1.07),p(rail,1,1.07),.093,bolt,GOLD);
  b.line(p(rail,0,.59),p(rail,1,.59),.048,iron,IRON);
 }
}

// Saw cuts sit just above the continuous backing, not on a second
// coplanar deck. The exposed underside still catches the water light.
export function plankedDeck(b,x,y,z,w,d,along=false){
 b.box(x,y-.871,z,w,1.396,d,tar,WOOD);
 b.box(x,y-.104,z,w,.181,d,0x4f3424,WOOD);
 const n=Math.ceil((along?w:d)/.77);
 for(let j=0;j<n;j++){
  const a=(j+.018)/n-.5,f=(j+.982)/n-.5;
  const left=x+w*(along?a:-.5),right=x+w*(along?f:.5);
  const back=z+d*(along?-.5:a),front=z+d*(along?.5:f);
  const tone=shade(0xb27c48,.84+.23*Math.sin(j*43.1+x));
  b.quad([left,y,back],[left,y,front],[right,y,front],[right,y,back],tone,PLANK);
 }
}

export function pierPost(b,x,z,high){
 // Split the shaft at the splash zone. The wet portion tapers up to a
 // narrow mineral line instead of another full cylinder inside the pile.
 const seam=.64+.121*Math.sin(x*.203+z*.7);
 b.cyl(x,(seam-1.3)/2,z,.437,seam+1.3,wet,WOOD,6,.419,false);
 b.cyl(x,(high+seam)/2,z,.419,high-seam,tar,WOOD,6,.349,false);
 // A tarred, slightly crowned cap sheds water. The shaft already
 // seals the underside, so it doesn't need two hidden closing discs.
 b.cyl(x,high+.043,z,.376,.091,iron,IRON,6,0,false);
}

// Origin at the outboard face. Positive Z never exceeds the collision
// plane, even on a ladder or a chafing strip. Leave the rope fairleads
// below the cap with the same clearance at every one of the nine posts.
export function rubbingStrake(b,x,z,index){
 const dark=0x462e25,wear=0xcc9755;
 b.box(x,1.46,z-.509,.836,3.24,.97,dark,WOOD);
 const tide=.646+.12*Math.sin(index*1.89);
 face(b,x,tide*.5-.08,z-.017,.843,tide+.16,0x263737,WOOD,0x58614a);
 face(b,x,(2.98+tide)/2,z-.014,.734,2.974-tide,0x554133,WOOD,0xac7343);
 for(const y of [1.03,2.749]){
  face(b,x,y,z-.009,.843,.291,iron,IRON);
  for(const s of [-1,1])face(b,x+s*.264,y,z-.004,.119,.139,bolt,GOLD);
 }
 if(index===11)return;
 const f=x+3;
 b.box(f,1.898,z-1.102,5.67,1.22,.538,oak,WOOD);
 face(b,f,1.52,z-.812,5.5,.293,tar,WOOD,0x795034);
 face(b,f,2.467,z-.8,5.638,.186,wear,WOOD);
 if(index===-6||index===5){
  for(const side of [-1,1]){
   const k=f+side*.558;
   b.line([k,-.41,z-.51],[k,3.36,z-.51],.104,iron,IRON);
   b.line([k,3.36,z-.51],[k,3.09,z-1.73],.094,iron,IRON);
  }
  for(let j=0;j<8;j++)b.line([f-.574,.222+j*.4,z-.464],[f+.574,.222+j*.4,z-.464],.081,bolt,GOLD);
 }else{
  const h=index%2?.207:2.28;
  b.tube([x,h,z-.759],[x+6,2.487-h,z-.759],.231,0x734529,WOOD,4,.231,false);
  if(index%3===1||index%3===-2){
   for(const s of [-1,1])b.line([f+s*.684,3.12,z-1.361],[f+s*.424,1.435,z-.414],.079,0xd6b079,CORD);
   b.cyl(f,1.571,z-.411,.389,1.806,0x77533b,CORD,7);
   for(const y of [.93,1.171,2.002,2.219])b.cyl(f,y,z-.411,.405,.133,0xbc945c,CORD,7,.405,false);
  }
 }
}
