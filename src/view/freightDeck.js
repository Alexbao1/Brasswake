import {board,cabinTrim,ferrule} from './joinery.js';
import {WOOD,PLANK,IRON} from './forge.js';
import {freightProps} from './freightProps.js';
const oak=0x73442c,plank=0xac7449,tar=0x342d27;
const sole=9.54,door=-1.42;

// Only barge uses this copy of the deck sampler. Bring the two tarps and
// their lashings inboard together. Stays terminate at the rail or roof.
export function freightRig(k){
 const {deck,L,b,paint,trim,lod}=k;
 const roof=deck(-.359)[1]+.054*L*1.24;
 if(!lod)cabinTrim(b,roof,sole);
 const freightRoof=[-23.7,roof,0];
 const box=(x,y,z,w,h,d,c=oak,m=WOOD)=>b.box(x,y,z,w,h,d,c,m);
 const rear=-28,front=-17,mid=(front+rear)/2,span=front-rear;
 const wall=(x,z,w,d,y0,y1,c)=>box(x,(y0+y1)/2,z,w,y1-y0,d,c);
 box(mid,sole-.11,0,span+.28,.22,8.64,plank,PLANK);
 box(mid,roof-.11,0,span+.6,.22,8.95,trim,PLANK);
 for(const f of [-1,1]){
  const z=f*4.23;
  wall(mid,z,span,.16,6.72,sole+.99,paint);
  wall(mid,z,span,.19,sole+2.02,roof,trim);
  box(mid,sole+1,z,span,.094,.34,oak);
  for(let i=0;i<=6;i++){
   const x=rear+i*span/6;
   wall(x,z,.18,.22,sole+.96,sole+2.08,oak);
   if(f===1&&i>0&&i<6)box(x,roof-.27,0,.135,.135,8.39,oak);
   if(lod<2)wall(x,z-f*.132,.067,.06,sole+.07,roof-.2,trim);
  }
  const end=f===1?front:rear;
  for(const side of [-1,1]){
   const a=door+side*.95,d=side*4.32;
   wall(end,(a+d)/2,.18,Math.abs(d-a),6.7,roof,paint);
   wall(end,door+side*.95,.28,.16,sole,sole+2.32,oak);
   if(!lod)box(end+.12*f,sole+1.25,a+side*.23,.091,.24,.29,trim);
  }
  wall(end,door,.21,1.94,sole+2.29,roof,oak);
  wall(end,door,.17,1.94,6.7,sole-.04,paint);
 }
 return {...k,freightRoof,deck(u,t=0,off=0){
  if(u===-.407&&!t)return [-26.85,roof,0];
  // Belaying rack goes between the two holds, not across the stair.
  if(u===-.18)return deck(.123,t,off);
  if(u>=-.16){
   if(Math.abs(t)>=.9||Math.abs(t)===.802||Math.abs(t)===.82)t=Math.sign(t)*.981;
   else t*=.64;
  }
  return deck(u,t,off);
 }};
}

export function freightDeck(b,k,helm){
 const {low,start,lane}=helm,zones=[],tools=[];
 const zone=(x0,x1,z0,z1,y0,y1=y0)=>zones.push({x0,x1,z0,z1,y0,y1,axis:'x'});
 const stepway=(a,d,z,w,h0,h1)=>{
  const n=Math.ceil(Math.abs(h1-h0)/.18),dx=(d-a)/n;
  for(let i=0;i<n;i++){
   const x=a+dx*(i+.5),y=h0+(h1-h0)*(i+.5)/n;
   if(!k.lod)board(b,x,y,z,dx+.009,.208,w,i%2?oak:plank);
   else b.box(x,y-.104,z,dx+.009,.208,w,i%2?oak:plank,PLANK);
  }
  for(const f of [-1,1]){
   const v=z+f*(w/2-.07);
   b.tube([a,h0-.19,v],[d,h1-.19,v],.114,oak,WOOD,5);
   if(n>5||a===-30.5){
    const seat=t=>[a+(d-a)*t,h0+(h1-h0)*t+.92,v];
    const lip=.052/(d-a);
    b.tube(seat(.035-lip),seat(.965+lip),.052,oak,WOOD,k.lod?6:12);
    for(let i=0;i<=4;i++){
     const [x,h]=seat(.035+i*.2325);
     b.tube([x,h-1.11,v],[x,h,v],.044,tar,IRON,k.lod?5:8,.044,false);
     if(!k.lod)ferrule(b,x,h,v);
    }
   }
  }
  zone(a,d,z-w/2+.47,z+w/2-.47,h0,h1);
 };
 // Leave the original ladder landing toward the bow, then turn inboard.
 zone(start,start+.42,lane-.34,lane+.34,low);
 stepway(start+.42,-7.84,lane,1.28,low,6.77);
 zone(-8.63,-7.48,-5.05,3.68,6.85);
 zone(-7.84,-7.47,3.64,5.05,6.77);
 zone(-10.32,-8.47,-5.12,3.51,6.86);
 stepway(-16.94,-10.32,door,1.94,sole,6.86);
 zone(-17.65,-16.94,door-.61,door+.61,sole);
 zone(-27.53,-17.53,-2.78,.18,sole);
 zone(-27.52,-21.11,.1,2.94,sole);
 zone(-28.14,-27.41,door-.61,door+.61,sole);
 // Curved counter and forecastle: use short strips on the original deck.
 const height=x=>{
  let u=x/k.L;
  for(let i=0;i<6;i++)u+=(x-k.deck(u)[0])/(1.46*k.L);
  return k.deck(u,.65)[1];
 };
 stepway(-30.5,-28.14,door,1.72,height(-30.5),sole);
 for(let x=-32;x< -30;x++){
  const a=x,d=Math.min(x+1,-30.5);
  zone(a,d,-3.17,3.18,height(a),height(d));
 }
 // Two paths beside the hatch covers and a crossover behind the capstan.
 const spans=[[-7.55,3.87,4.91],[0,4.23,4.71],[7,4.21,4.71],[12,3.78,4.82],
  [17,3.59,4.45],[20,3.37,4.07],[22,3.03,3.84],[23,2.83,3.59],
  [24,1.57,3.41],[25,1.35,3.13],[26,1.2,2.84]];
 for(let i=1;i<spans.length;i++){
  const [a,l,h]=spans[i-1],d=spans[i][0];
  for(const f of [-1,1])zone(a,d,f>0?l:-h,f>0?h:-l,height(a),height(d));
 }
 for(const a of [25,26,27,28,29]){
  const d=a+1;
  zone(a,d,a===25?-2.81:a<28?-2.14:-1.47,a===25?2.52:a===26?.19:a<28?-.74:-.79,height(a)+.044,height(d)+.044);
 }
 freightProps(b,k,helm,sole,tools);
 return {zones,tools};
}
