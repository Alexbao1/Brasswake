import {clamp,PI,lerp,smooth,D} from '../math.js';
import {loft} from './lofts.js';

// Measured in the ship's frame. The gunners and the modeller share the
// following pivots and the same timing without importing each other.
export const ROCKET_STEP=.107,MORTAR_TRAVEL=.934,MORTAR_ARC=79;
export function pipes(s,i){
 const {length:L,beam:B}=s,H=loft(s).H;
 const bank=i%2?1:-1;
 const n=Math.floor(i/2),t=n/5;
 const x=(.071+.0391*n)*bank-.049;
 const foot=[L*x,H+.071*L,.177*B*bank];
 const mouth=[L*(x+bank*(.002+.025*t)),H+L*(.237+.143*t**1.58),.224*B*bank];
 const radius=L*(.0149+.0024*t);
 return {bank,t,n,x,foot,mouth,radius};
}
export const STOW=.193;
export const saddleRise=(s,tilt)=>s.length*.047*smooth((tilt-STOW)/.541);
export const trunnion=(s,tilt=STOW)=>[.108*s.length,loft(s).H+.084*s.length+saddleRise(s,tilt),0];
export const mortarBarrel=s=>.183*s.length;
export const mortarTilt=d=>lerp(1.309,.817,smooth((d-57)/695));
export const recoverAim=age=>1-smooth((age-MORTAR_TRAVEL-.789)/1.423);
export const trialAim=age=>smooth(age/MORTAR_TRAVEL)*recoverAim(age);
export function mortarTip(s,bearing,tilt){
 const l=mortarBarrel(s),[x,y,z]=trunnion(s,tilt);
 const r=l*Math.cos(tilt);
 return [x+r*Math.cos(bearing),y+l*Math.sin(tilt),z+r*Math.sin(bearing)];
}


// The side cradles fan out. The centre rail clears the counter and pitches
// its float into the wake. Only after the towlines have paid out do they arm.
export const CHIMES={delay:.119,aboard:1.08,fall:.744,wet:1.356,interval:.23};
export const seaburrSize=s=>s.length*.0226;
export function chainway(s,f,u){
 const {length:L,beam:B}=s,H=s.deck+1.041;
 const x=L*(-.158-.351*u);
 const rise=f?.036+.017*Math.sin(PI*u):.054+.023*Math.sin(PI*u);
 return [x,H+L*rise,f*B*.336];
}
export const mineSeat=(s,f)=>f?.403:.681;
export function railPose(s,f,age){
 const deployed=smooth(age/.812)*(1-smooth((age-1.804)/1.571));
 const p=chainway(s,f,0);
 p[0]-=s.length*.047*deployed;
 return {p,pitch:f?0:-.311*deployed,yaw:.343*deployed*f};
}
export function railPoint(s,f,age,point){
 const {p,pitch,yaw}=railPose(s,f,age);
 const a=chainway(s,f,0),x=point[0]-a[0],y=point[1]-a[1],z=point[2]-a[2];
 const h=x*Math.cos(pitch)-y*Math.sin(pitch);
 return [p[0]+h*Math.cos(yaw)+z*Math.sin(yaw),
  p[1]+x*Math.sin(pitch)+y*Math.cos(pitch),
  p[2]-h*Math.sin(yaw)+z*Math.cos(yaw)];
}
export function mineRoll(s,f,t){
 const u=lerp(mineSeat(s,f),1,clamp(t)**1.62);
 const [x,y,z]=chainway(s,f,u);
 const a=chainway(s,f,u-.001);
 const lean=Math.atan2(y-a[1],a[0]-x);
 const r=seaburrSize(s);
 return [x+.853*r*Math.sin(lean),y+.887*r*Math.cos(lean),z];
}
export const wetDelay=f=>CHIMES.delay+(f===0?2:f>0?1:0)*CHIMES.interval;
export function overboard(s,f,age){
 const {length:L,beam:B}=s;
 const {aboard,fall,wet}=CHIMES;
 const v=age-wetDelay(f);
 const attached=v<=aboard;
 const p=railPoint(s,f,clamp(age,0,wetDelay(f)+aboard),mineRoll(s,f,clamp(v/aboard)));
 const t=clamp((v-aboard)/fall),u=smooth((v-aboard-fall)/wet);
 const end=[-.764*L,.833,f*B*1.413];
 const path=p.map((val,j)=>lerp(val,end[j],j===1?t*t:t));
 path[1]+=(f===0?1.171:.461)*Math.sin(t*PI);
 const final=path.map((q,j)=>lerp(q,[-.829*L,.717,f*61][j],u));
 return {p:final,attached,wet:t===1,armed:u===1,angle:clamp(v/(aboard+fall))**2*PI*5.62};
}


export const FIREBOAT={slip:1.416,safe:1.947,cut:9.6};
export function fireSeat(s,side,clock=0){
 const {length:L,deck:H,beam:B}=s;
 const t=clamp(clock/FIREBOAT.slip);
 const a=smooth(t/.716),d=smooth((t-.33)/.67);
 const p=[L*(-.138+.156*t**2),lerp(H+.067*L,.632,d)+L*.019*Math.sin(a*PI),B*side*(.751+.512*a)];
 return {l:L*.221,p,yaw:side*.43*d,bank:-side*.13*Math.sin(a*PI),tilt:-.074*Math.sin(PI*t)};
}
export function bargeTime(w,u){
 if(!u||u.disabled||(u.device??u.type)!=='raft'||u.cool<=0)return 0;
 const age=u.lastCast===undefined?u.s.trait.cool-u.cool:w.time-u.lastCast;
 if(age<FIREBOAT.safe)return 0;
 return w.flights.some(q=>q.owner===u.id&&!q.home)?Math.max(0,FIREBOAT.cut-age):0;
}
