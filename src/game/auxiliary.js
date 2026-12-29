import {ADMIRALTY,stations} from './stations.js';
import {loft} from './lofts.js';
import {clamp,lerp,PI,smooth,xy} from '../math.js';

// These two bolt circles are part of the foredeck. Each frame declares its
// clear strip ahead of the last gun. The deep mechanisms elsewhere stay in place.
const sockets={
 swift:.365,freight:.362,kite:.36,heron:.376,clipper:.361,crown:.371,regent:.38,vigil:.356,
 lantern:.35,bastion:.299,winch:.354,tug:.314,layer:.353,mortar:.372,fog:.376,garden:.332,
 organ:.367,raft:.379,weaver:.374,cyclone:.351,osprey:.371,dredge:.289,gyro:.356,prism:.358,
 clock:.367,roost:.357,forge:.365,mint:.367,ark:.354,mirror:.362,abbey:.349,citadel:.362
};
export const supports=s=>s.tenderSockets??Object.hasOwn(sockets,s.frame);
export const KEDGE={cast:.71,scope:24,reach:27,time:10,breakAt:42};
export const FUMA={cast:.52,flight:1.43,reach:118,life:19,radius:49};
export const SWEEP={cast:.67,run:1.26,time:13.6,spread:18,budget:3};
export const REELS=[
 {name:'封板',badge:'留空',cargo:0,cool:0,price:[0,0,0],summary:'收起甲板机件，把舱位留给货物。',notes:'舰型原有的核心与民用专长始终保留。'},
 {name:'海燕 · 侧锚绞盘',badge:'投侧锚',cargo:6,cool:24,price:[1320,3,1],summary:'在舰首一侧打锚，借航速转向。再按一次脱缆。',notes:'U 抛左锚，Shift + U 抛右锚。绳索吃紧前不会帮你转向。牵引力越大，失速越快，留意礁石。'},
 {name:'晚照 · 侧抛烟臼',badge:'抛烟幕',cargo:5,cool:31,price:[1430,3,1],summary:'向侧方投射漂移烟幕，隔开敌舰与友军的视线。',notes:'U 左投，Shift + U 右投。烟罐会带上舰船当时的速度，落水后随风漂移，遮断双方炮手。投距约 118 米。'},
 {name:'梭刀 · 双艇切索',badge:'放切索',cargo:9,cool:39,price:[1920,5,1],summary:'两艘小艇在前方拉开钢索，扫除沿途水雷与拦网。',notes:'U 放艇。切索只能拦下与索线接触的水雷或拦网，每次最多三处。过早转舵可能让船尾扫过漏网的水雷。'}
];
export function installReel(s,v){
 const index=supports(s)&&REELS[v.mount]?v.mount:0;
 s.mount=index||0;s.cargo-=REELS[s.mount].cargo;
 s.shortHold=(s.mount||s.work)?Math.max(0,6-Math.round(s.cargo)):0;
}
export function socketAt(s,f,offset=0){
 const us=(sockets[s.frame]??.352)+offset/s.length,A=clamp(s.length/68,.77,1.232);
 let rim;
 if(ADMIRALTY.includes(s.frame)){
  const spec=stations(s),stem=clamp((us-.305)/.195)**2.531;
  const rake=({swift:.142,heron:.116,clipper:.078,freight:.071,crown:.098,vigil:.174,regent:.087})[s.frame]||.10;
  rim=[s.length*(us+.479*stem*rake),spec.sheer(us)+.142,
   f*spec.beam(us)*(.936+.127*Math.sin(PI*.891)-.071+.142*stem)*.972];
 }else if(s.frame==='garden'){
  const t=(us+.473)/.954,off=Math.sin(PI*t)**.548;
  rim=[s.length*us,s.length*(.172+(.621-1.166*off)/65),s.beam*.773*off*f];
 }else rim=loft(s).rim(us,f,.043*A);
 if(s.frame==='citadel'){rim[2]+=f*.846*A;rim[1]+=.51*A}
 if(s.frame==='bastion'){rim[2]+=f*.436*A;rim[1]+=.344*A}
 const pivot=[rim[0],rim[1]+.231*A,rim[2]+f*A*.296];
 return {pivot,A,f,origin:[pivot[0],pivot[1]+A*.554,pivot[2]+f*A*1.49]};
}
export const fairlead=(u,side)=>{
 const {pivot:[x,y,z],A}=socketAt(u.s,side);
 return {...xy(u,x,z+A*side*(u.mount===2?1.445:1.493)),y:y+A*(u.mount===2?1.94:.64)};
};
export function anchorPoint(u,f){
 const post=fairlead(u,f);
 const step=xy(u,u.speed*KEDGE.cast+2.1,KEDGE.reach*f);
 return {x:post.x+step.x-u.x,z:post.z+step.z-u.z};
}
export function smokePoint(u,f){
 const p=fairlead(u,f),t=FUMA.flight;
 return {x:p.x-Math.sin(u.h)*FUMA.reach*f+(u.vx||0)*t,z:p.z+Math.cos(u.h)*FUMA.reach*f+(u.vz||0)*t};
}
export function payOut(age){
 return smooth((age-SWEEP.cast)/SWEEP.run)*smooth((SWEEP.time-age)/1.064);
}
export function runner(u,side,age){
 const start=fairlead(u,side),d=payOut(age);
 const reach=xy(u,u.s.length*.5+18,side*(u.s.beam*.5+SWEEP.spread));
 return {x:lerp(start.x,reach.x,d),z:lerp(start.z,reach.z,d),y:lerp(start.y,1.22,d)+Math.sin(d*PI)*2.38};
}
export function rehearsal(id,age){
 const loop=id===1?7.74:id===2?4.38:8.13;
 let t=age%loop;
 if(id===3&&t>5.4)t+=SWEEP.time-7.3;
 return {side:Math.floor(age/loop)%2?1:-1,age:t};
}
