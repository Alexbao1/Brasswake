import {WOOD,PLANK,IRON,shade} from './forge.js';

const oak=0x71442b,edge=0xbc8953,iron=0x344143,rust=0x8b6745;
// Continuous edge profile along local Z. The two arrises are cut out
// of the board itself, so there is no overlay at tread or table height.
export function board(b,x,top,z,w,h,d,c,cut=.019){
 const a=x-w/2,e=x+w/2,lo=top-h;
 const section=[[a,lo],[a,top-cut],[a+cut,top],[e-cut,top],[e,top-cut],[e,lo]];
 const face=f=>section.map(([u,y])=>[u,y,z+f*d/2]);
 const l=face(-1),r=face(1);
 for(let i=0;i<6;i++){
  const j=(i+1)%6;
  b.quad(l[i],r[i],r[j],l[j],i===2?c:i===1||i===3?edge:shade(c,.73),PLANK);
 }
 for(let i=1;i<5;i++){
  b.tri(l[0],l[i],l[i+1],c,WOOD);
  b.tri(r[0],r[i+1],r[i],c,WOOD);
 }
}

// Iron sockets grip the post below the rail. No cap on the walking surface.
export function ferrule(b,x,y,z){
 b.cyl(x,y-.152,z,.041,.026,rust,IRON,8,.063,false);
 b.cyl(x,y-.093,z,.063,.092,iron,IRON,8,.059,false);
 b.cyl(x,y-.034,z,.059,.026,rust,IRON,8,.041,false);
}
export function cabinTrim(b,roof,sole){
 const mid=-22.5;
 for(const f of [-1,1]){
  const end=mid+5.5*f;
  for(const sign of [-1,1]){
   const v=-1.42+sign*.95;
   for(const h of [.15,2.14]){
    b.box(end,sole+h,v,.304,.115,.19,iron,IRON);
    b.tube([end-.167,sole+h,v],[end+.167,sole+h,v],.032,rust,IRON,8);
   }
   const u=end-.14*f;
   b.tube([u,sole+2.27,v],[u,sole+2.55,v+.32*sign],.055,oak,WOOD,7);
  }
  b.box(end+.014*f,sole+2.321,-1.42,.264,.068,2.17,edge,WOOD);
  const z=f*4.096;
  b.box(mid,sole+.112,z,10.85,.18,.092,oak,WOOD);
  b.box(mid,sole+.21,z,10.86,.032,.117,edge,WOOD);
  for(let i=1;i<=5;i++){
   const x=-28+i*11/6;
   b.tube([x,roof-.777,z],[x,roof-.286,z-.612*f],.078,oak,WOOD,8);
   b.box(x,roof-.345,z-.08*f,.192,.155,.269,iron,IRON);
  }
 }
 // Wide boards with staggered butt joints and narrow caulking.
 const seam=(x,z,w,d)=>{
  const y=sole+.002;
  b.quad([x,y,z],[x,y,z+d],[x+w,y,z+d],[x+w,y,z],0x392820,WOOD);
 };
 for(let j=-9;j<=9;j++){
  const z=j*.425;
  seam(mid-5.405,z,10.81,.009);
  seam(mid+(j%3)*1.37,z+.009,.009,.416);
 }
}
export function helmTrim(b,{front,end,lane,low,top,x,z,width,rear}){
 for(const side of [-1,1]){
  const v=lane+side*.605;
  for(let i=0;i<=4;i++)ferrule(b,front+(end-front)*i/4,top+(low-top)*i/4+.95,v);
  const wall=z+side*width/2;
  for(const u of [rear,front-.07,x+.79]){
   b.box(u,top+1.137,wall,.144,.131,.143,iron,IRON);
   b.tube([u,top+1.137,wall-.084],[u,top+1.137,wall+.084],.025,rust,IRON,8);
  }
  for(let j=1;j<5;j++){
   const u=rear+(front-.07-rear)*j/5;
   if(side===1)b.box(u,top+2.525,z,.098,.11,width-.11,oak,WOOD);
   b.tube([u,top+2.27,wall],[u,top+2.52,wall-side*.29],.041,oak,WOOD,6);
  }
 }
 // Raised field panels on the inside of the aft bulkhead.
 for(let j=-2;j<=2;j++){
  const v=z+j*.579;
  b.box(rear+.075,top+1.56,v,.037,1.83,.551,oak,PLANK);
  b.box(rear+.096,top+1.56,v,.017,1.71,.467,j%2?0x905a36:0x865336,PLANK);
 }
 const post=x+1.02;
 b.box(post,top+.079,z,.41,.156,.43,iron,IRON);
 for(const f of [-1,1]){
  b.box(post,top+.54,z+f*.135,.18,.81,.028,oak,WOOD);
  for(const h of [.24,.81])b.tube([post,top+h,z+.16],[post,top+h,z-.16],.037,rust,IRON,8);
 }
}
