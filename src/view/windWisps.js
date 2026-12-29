import {clamp,smooth} from '../math.js';

const tint=[.69,.87,.91];
const fract=x=>x-Math.floor(x);
// Sparse gusts born in world cells. A cell never follows the flagship.
export function windWisps(fx,view,t,wx,wz){
 const {camera,center,ocean}=view,m=camera?.matrixWorldInverse?.elements;
 if(!m||!center||!ocean?.surface||ocean.bank?.reducedMotion)return;
 const rain=ocean.bank?.shape,wet=clamp((rain?.x||0)*(rain?.y||0));
 const size=clamp(view.distance,95,460),step=size/(view.quality===0?3:4);
 const speed=Math.hypot(wx,wz),blur=1-.64*(ocean.travel?.blur||0);
 if(speed<=1)return;
 const ox=ocean.surface.offsetX||0,oz=ocean.surface.offsetZ||0;
 const ix=Math.floor((center.x-ox)/step),iz=Math.floor((center.z-oz)/step);
 for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++){
  const seed=fract(Math.sin(i*31.17+j*74.59)*43758.545);
  const period=2.6+seed*2.3,cycle=t/period+seed*19,age=fract(cycle)*period;
  const life=1.53+.84*fract(seed*77);
  if(age>=life)continue;
  const f=age/life,u=fract(seed*43+Math.floor(cycle)*.618),lift=(1.8+u*3)*(1-wet)-wet*7;
  const x=ox+(i+.12+.76*u)*step+wx*(age-life*.5),z=oz+(j+.12+.76*fract(u*43))*step+wz*(age-life*.5);
  const reach=Math.hypot(x-center.x,z-center.z)/size;
  let fade=smooth((.57-reach)/.21);
  if(!fade)continue;
  const rise=lift/life+.8*Math.cos(f*3.14);
  const right=m[0]*wx+m[8]*wz+m[4]*rise,up=m[1]*wx+m[9]*wz+m[5]*rise;
  const w=size*(.029+.048*u)*clamp(Math.hypot(right,up)/speed);
  for(const ship of view.ships.values()){
   if(ship.model?.visible===false)continue;
   const dx=x-ship.x,dz=z-ship.z,c=Math.cos(ship.h),a=Math.sin(ship.h);
   const gap=Math.max(Math.abs(dx*c+dz*a)-ship.length*.57,Math.abs(dz*c-dx*a)-ship.beam*.85);
   fade*=smooth((gap-w*.55-2)/6);
   if(!fade)break;
  }
  if(!fade||w<.4)continue;
  const y=ocean.surface.height(x,z)+1.6+seed*7+7*wet+lift*f+.25*Math.sin(f*3.14);
  fx.mist.put(x,y,z,w,size*(.004+.003*seed),-Math.atan2(up,right),4.5,tint,
   (.17+.11*u)*blur*fade*4*f*(1-f)*clamp(speed/5));
 }
}
