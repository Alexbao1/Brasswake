import {clamp,smooth,angle,xy,dist,direction,lerp} from '../math.js';

export const DRAGON={arc:34,reach:257,fan:.196,nozzles:3,first:.83,interval:.614,bursts:4,pellets:12,end:4.283,speed:115};
export function throat(s){return [s.length*.355,s.deck+s.length*.138,0]}
export const pace=j=>DRAGON.first+DRAGON.interval*j;
export function firePlan(u,t,barrier=false){
 const [x]=throat(u.s),pivot=xy(u,x);
 const d=t?dist(t,pivot):193;
 const lead=t?xy(t,(t.speed||0)*clamp(d/113+.451,.1,2.37)):null;
 const aim=t?clamp(angle(direction(pivot,lead)-u.h),-.618,.618):0;
 const gap=clamp(d-.163*u.s.length,68,196);
 return {barrier,aim,gap,burst:0};
}
// Aim once, then sweep the manifold in the ship's local frame. Any helm
// change during the cast changes where the remaining oil will land.
export function jetPose(plan,age){
 if(!plan||age<0)return {yaw:0,spread:.081,tilt:0,open:0};
 const f=clamp((age-DRAGON.first)/(DRAGON.interval*3));
 const open=smooth(age/.641)*(1-smooth((age-2.837)/1.441));
 const sweep=plan.barrier?lerp(-.519,.519,f):0;
 return {yaw:(plan.aim+sweep)*open,spread:lerp(.081,plan.barrier?.112:DRAGON.fan,open),
  tilt:open*(plan.barrier?.031:lerp(.107,-.197,f)),open};
}
export function jetTip(s,plan,age,i){
 const [x,y]=throat(s),L=s.length;
 const {yaw,spread,tilt}=jetPose(plan,age);
 const h=yaw+(i-1)*spread,side=(i-1)*.026*L;
 const fwd=(i===1?.208:.186)*L;
 const forward=fwd*Math.cos(tilt);
 return {p:[x+forward*Math.cos(h)-side*Math.sin(yaw),y+fwd*Math.sin(tilt),forward*Math.sin(h)+side*Math.cos(yaw)],h};
}
export function jetOrder(s,plan,j,i){
 const tip=jetTip(s,plan,pace(j),i);
 const range=plan.barrier?plan.gap:198-52*j;
 const length=range/Math.cos(plan.barrier?tip.h-plan.aim:0);
 return {...tip,length,duration:length/DRAGON.speed,rise:plan.barrier?6.3:10.451-3.346*j};
}
export function oilAt(z,u){
 return {x:z.start.x+u*(z.dx+z.ax*u),z:z.start.z+u*(z.dz+z.az*u),y:lerp(z.start.y,.281,u)+4*u*(1-u)*z.rise};
}
