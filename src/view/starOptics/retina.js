import * as T from 'three';

// A plate is a bundle of vascular fibres, not a picture of the sky. Store the
// two transparent tissues (R/G) and the two kinds of silver deposit (B/A) in
// independent channels. Reproject the latter in the star frame, never in the
// orientation of the movable index. No game random stream or wall clock.
const tau=2*Math.PI;
export const longRadius=.818, shortRadius=.184;
export function tissue(resolution=1024){
 const n=resolution,half=n*.5,data=new Uint8Array(n*n*4);
 let state=492135;
 const dice=()=>(((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296);
 const bell=()=>dice()+dice()+dice()-1.5;
 function dot(x,y,a,c){
  const u=(x+1)*half-.5,v=(y+1)*half-.5;
  if(u<0||u>=n-1||v<0||v>=n-1)return;
  const i=u|0,j=v|0,t=u-i,f=v-j,h=(j*n+i)*4+c,k=h+4*n;
  const l=a*(1-t),r=a*t;
  data[h]=Math.min(255,data[h]+l*(1-f)+.5);
  data[h+4]=Math.min(255,data[h+4]+r*(1-f)+.5);
  data[k]=Math.min(255,data[k]+l*f+.5);
  data[k+4]=Math.min(255,data[k+4]+r*f+.5);
 }
 // Feed vessels run just inside the clamping ring. Carry small, irregular
 // forks inwards, tapering as they separate. No polar UV seam.
 function fork(x,y,h,steps,energy,depth,channel){
  let bend=0;
  const turn=(dice()-.5)*.018;
  for(let i=0;i<steps;i++){
   const t=i/steps;
   bend=bend*.85+bell()*.064;
   h+=channel?(turn*.36+bend*.13+bell()*.029):(turn+bend*.41+bell()*.066);
   x+=Math.cos(h)/half;y+=Math.sin(h)/half;
   if(x*x+y*y>1.03)break;
   const weight=energy*(1-t)*(.71+dice()*.56);
   dot(x,y,weight,channel);
   if(depth>0&&t<.8&&dice()<.037)fork(x,y,h+(dice()<.5?-1:1)*(.19+dice()*.5),steps*(.17+.43*dice()),weight*.84,depth-1,channel);
  }
 }
 for(let i=0;i<42;i++){
  const a=tau*(i+dice())/42,hand=dice()<.5?-1:1;
  const len=(.2+.63*dice())*half,swirl=.71+1.63*dice(),thickness=58+138*dice();
  const start=.965+.04*dice();
  for(let j=0;j<7;j++){
   const phase=dice()*tau,base=start+.019*bell(),sweep=hand/half*(.94+.09*dice());
   const amount=thickness*(j<2?1.18:.45);
   for(let k=0;k<len;k++){
    const t=k/len,b=a+k*sweep;
    const r=base-.132*t+.019*Math.sin(swirl*5*t+a*8)+.011*Math.sin(8*t+phase)+.0027*Math.sin(56*t+phase)+.00085*bell();
    const x=r*Math.cos(b),y=r*Math.sin(b);
    dot(x,y,amount*(1-t)*Math.min(1,11*t)*(.66+.65*dice()),0);
    if(j<2&&dice()<.008)fork(x,y,b+Math.PI-hand*(.41+.92*dice()),half*(.05+.18*dice()),amount*.81,2,0);
   }
  }
 }
 // Hair-fine radial strains, visible through the amber stock in oblique light.
 for(let i=0;i<356;i++){
  const a=dice()*tau,r=.04+.95*dice();
  fork(Math.cos(a)*r,Math.sin(a)*r,a+(r>.56?Math.PI:0)+.37*bell(),half*(.11+.46*dice()),22+49*dice(),0,1);
 }
 // Dust carried round an inclined orbit. Keep the two cusps symmetric in
 // position, but the two arms differ in density and apparent thickness.
 for(let j=0;j<384;j++){
  const a=tau*dice(),seed=tau*dice(),span=.025+.86*dice(),len=Math.ceil(half*span*.87);
  const off=.021*bell(),ripple=.003+.012*dice(),intensity=29+92*dice()**3;
  for(let i=0;i<len;i++){
   const t=i/len,b=a+t*span,c=Math.cos(b),s=Math.sin(b);
   const depth=1.03-.57*s+.2*Math.cos(13*b),w=Math.sin(Math.PI*t);
   const offset=off+ripple*Math.sin(5*t+seed)+.004*Math.sin(13*t+3*seed)+.001*bell();
   const x=(longRadius+offset)*c,y=(shortRadius+offset)*s;
   dot(x,y,intensity*w*depth*.49,2);
   if(dice()<.22)dot(x+.018*bell(),y+.025*bell(),(17+184*dice()**3)*depth*w,3);
  }
 }
 for(let i=0;i<18400;i++){
  const a=(i%2)*Math.PI+bell()*(i%3?.35:2.6);
  const r=bell()*(i%5?.038:.104);
  const x=Math.cos(a)*(longRadius+r),y=Math.sin(a)*(shortRadius+r);
  dot(x,y,(9+193*dice()**4)*(.8-.45*Math.sin(a)),3);
 }
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
