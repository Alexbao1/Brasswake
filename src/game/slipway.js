import {PI,clamp,lerp,smooth} from '../math.js';
export const SLIPWAY={beam:.327,offset:.4815,stroke:.182,expand:1.478,run:1.841,length:.159,lag:.52};
export const seaSide=i=>i?1:-1;
export function slide(s,i,d,beam=1){
 const f=seaSide(i),L=s.length,B=s.beam;
 const t=clamp(d);
 const spine=h=>[
  L*(-.174+.333*h),
  L*(.149-.139*smooth((h-.32)/.798)),
  f*(B*(SLIPWAY.offset+beam*SLIPWAY.stroke)+L*(.014+.149*h*h))
 ];
 const a=spine(t-.002),b=spine(t+.002);
 const h=Math.atan2(b[2]-a[2],b[0]-a[0]);
 const y=Math.atan2(b[1]-a[1],Math.hypot(b[2]-a[2],b[0]-a[0]));
 return {p:spine(t),yaw:h,tilt:y,bank:f*.073*Math.sin(t*PI),l:L*SLIPWAY.length,tackle:[0,0]};
}
export function running(s,i,age,beam=clamp(age/SLIPWAY.expand)){
 const time=clamp((age-SLIPWAY.expand-i*SLIPWAY.lag)/SLIPWAY.run);
 const slot=slide(s,i,smooth(time),beam);
 return slot;
}
export function flightCheck(s,i,t){
 const cycle=13.616;
 const time=t%cycle,age=Math.min(time,cycle-time);
 const total=SLIPWAY.expand+i*SLIPWAY.lag+SLIPWAY.run;
 const slot=running(s,i,age);
 if(age<=total)return slot;
 const f=seaSide(i),angle=(time-total)/(cycle-2*total)*Math.PI*2;
 slot.p[0]+=Math.sin(angle)*s.length*.281;
 slot.p[2]+=f*(1-Math.cos(angle))*s.length*.168;
 slot.yaw=f*(angle+.736*Math.cos(angle));
 slot.tilt*=1-smooth((age-total)/.587);
 return slot;
}
