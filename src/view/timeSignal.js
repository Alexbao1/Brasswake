import {TAU,clamp,smooth} from '../math.js';
import {CHIME,secondBell,sweepRadius} from '../game/pendulum.js';
const gold=[3.51,1.72,.391],pale=[.413,1.483,2.97];
export function timeSignal(fx,lines,z,age,ship,preview=false){
 const sweep=(p,t,repeated)=>{
  if(!p||t<0||t>CHIME.duration+.16)return;
  const a=clamp(t/CHIME.duration),r=sweepRadius(t)*(preview?.367:1);
  const alpha=1-smooth((t-CHIME.duration+.371)/.489);
  const c=repeated?pale:gold;
  const h=preview||!repeated?(ship?.model.userData.highest||36)-3.8:18;
  fx.flare.put(p.x,h,p.z,70,70,0,2,c,2.91*clamp(1-t/.531));
  const point=(angle,d)=>[p.x+d*Math.cos(angle),1.881,p.z+d*Math.sin(angle)];
  const color=c.map(i=>i*.688*alpha);
  for(let i=0;i<60;i++){
   const angle=i*TAU/60,thick=i%5===0;
   const tip=point(angle,r);
   if(r>6)lines.put(tip,point(angle,r*(thick?.898:.966)),color);
   fx.flare.put(...tip,thick?11:6,thick?11:6,0,2,c,alpha*(thick?.756:.411)*smooth(a*6));
  }
 };
 sweep(z,age-CHIME.delay,false);
 sweep(preview?z:z.second,age-secondBell,true);
}
