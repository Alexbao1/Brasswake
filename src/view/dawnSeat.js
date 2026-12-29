import {Forge,GOLD,GLASS,IVORY,LACQUER,WOOD,CLOTH,blend,mix} from './forge.js';

// The forward watch sits above the ceramic spine. All dimensions are hull-local
// metres, including the eye. Keep the window openings free of opaque glass.
export function dawnSeat({L,B,group,lod,gold,ivory,harness,fin},deck,material){
 const b=new Forge('dawn-watch',lod),x=L*2/15;
 const station=X=>(X/L+.237)/.616;
 const y=deck(station(x),0)[1]+2.94,eye=[x,y,0];
 const dark=blend(harness,0x102636,.55),rim=blend(gold,ivory,.38);
 const point=(a,h,r=1)=>{
  const c=Math.cos(a);
  return [x+(c>0?2.42:3.86)*c*r,y+h,2.68*Math.sin(a)*r];
 };
 // Project the flared foot back onto the original saddle, burying the seam
 // slightly so the coarse saddle tessellation can't leave a daylight gap.
 const foot=a=>{
  const [X,,z]=point(a,0,1.27),t=station(X);
  const w=B*.389*Math.sin(Math.PI*t)**.73;
  const p=deck(t,Math.asin(z/w)/1.683);
  p[1]-=.24;
  return p;
 };
 const n=[36,24,12][lod]??12;
 const skirt=[
  foot,a=>point(a,-1.72,1.04),a=>point(a,-1.19,.98),
  a=>point(a,-1.12,1.03),a=>point(a,-1.04,1.03),a=>point(a,-1.04,.91)
 ];
 const cap=[
  a=>point(a,1.07,.92),a=>point(a,1.07,1.11),a=>point(a,1.16,1.11),
  a=>point(a,1.29,1.03),a=>point(a,1.57,.73),a=>point(a,1.74,.32)
 ];
 const band=(a,d,lo,hi,c,m)=>b.quad(lo(a),hi(a),hi(d),lo(d),c,m);
 const rail=(h,r)=>a=>point(a,h,r);
 const floor=rail(-1.72,.91),ceiling=cap[0];
 // Drop the forward brow into view under the pitched helm camera. Blend
 // back to the tall beam windows at the existing pair of roof posts.
 const brow=a=>Math.max(0,Math.min(1,(Math.cos(a)-.5)*4));
 const bottomGlass=rail(-.99,.975),topGlass=a=>point(a,1.01-.28*brow(a),1.005);
 const lower=rail(-1.04,.97),upper=a=>point(a,1.07-.28*brow(a),1.01);
 const bevel=a=>point(a,1.07-.24*brow(a),1.01-.047*brow(a));
 const lip=rail(-1.094,.908),head=rail(1.115,.86);
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n,d=(i+1)*2*Math.PI/n;
  for(const rows of [skirt,cap]){
   for(let j=0;j<5;j++){
    const trim=rows===cap?j===1:j===3;
    band(a,d,rows[j],rows[j+1],trim?gold:j===0?dark:ivory,trim?GOLD:j===0?LACQUER:IVORY);
   }
  }
  b.tri([x,y+1.79,0],cap[5](d),cap[5](a),ivory,IVORY);
  b.tri([x,y-1.72,0],floor(d),floor(a),0x614335,WOOD);
  b.tri([x,y+1.15,0],head(a),head(d),dark,LACQUER);
  band(d,a,ceiling,head,rim,GOLD);
  band(d,a,floor,lip,harness,LACQUER);
  band(d,a,lip,skirt[5],gold,GOLD);
  if(Math.cos((a+d)/2)<-.5)band(a,d,skirt[4],cap[0],harness,LACQUER);
  else{
   band(a,d,lower,bottomGlass,0x5199af,GLASS);
   band(a,d,topGlass,upper,0x8aced4,GLASS);
   if(Math.cos((a+d)/2)>.5){
    band(d,a,upper,bevel,gold,GOLD);
    band(d,a,bevel,ceiling,dark,LACQUER);
   }
  }
 }
 for(const side of [-1,1]){
  // Short scarf at the outer corner; the sight line below it stays open.
  const joint=a=>{
   const u=a*n/(2*Math.PI),j=Math.floor(u);
   return mix(topGlass(side*j*2*Math.PI/n),topGlass(side*(j+1)*2*Math.PI/n),u-j);
  };
  const tip=point(side*.662,.37,.998),heel=point(side*.742,.49,1);
  b.quad(joint(.664),tip,heel,joint(.846),rim,GOLD,gold,gold,rim);
  b.tri(joint(.655),joint(.664),tip,0x8aced4,GLASS,0xbde3da,0x295474);
  for(const angle of [60,120,150]){
   const a=side*angle*Math.PI/180;
   const low=point(a,-1.12,.961),high=point(a,1.16,1.013);
   b.tube(low,high,.084,gold,GOLD,8,.067);
   if(lod<2){
    b.tube(low,point(a,-.77,.97),.128,rim,GOLD,8,.081);
    b.tube(point(a,.72,1),high,.067,rim,GOLD,8,.144);
    if(angle!==150){
     // Narrow cyan returns at the pane corners catch light above the horizon.
     for(const edge of angle===60?[-1,1]:[-1]){
      b.tri(topGlass(a),topGlass(a+edge*side*.14),point(a,.59,1),0x70b4cb,GLASS,0xb6e3e2,0x275a72);
     }
    }
   }
  }
  const ridge=[point(side*2.62,1.31,1),point(side*2.6,1.6,.72),
   point(side*2.3,1.76,.32),point(side*.84,1.76,.32),point(side*.83,1.59,.73),point(side*.82,1.29,1.04)];
  b.pipe(ridge,.047,gold,GOLD,6);
 }
 if(lod<2){
  // Low backrest stays below the eye when panning astern.
  b.tube([x-.12,y-1.75,0],[x-.12,y-.71,0],.15,gold,GOLD,10,.085);
  b.box(x-.12,y-.72,0,.65,.12,.72,fin,CLOTH);
  b.box(x-.42,y-.48,0,.11,.53,.73,fin,CLOTH);
  for(const f of [-1,1]){
   b.tube([x-.41,y-.71,f*.35],[x-.41,y-.19,f*.35],.038,gold,GOLD,6);
   b.tube([x-.41,y-.46,f*.35],[x+.18,y-.46,f*.35],.044,gold,GOLD,6);
  }
 }
 const shell=b.mesh(material);
 shell.name='白昼领航舱';
 group.add(shell);
 return {eye,forward:[1,0,0],up:[0,1,0],shell};
}
