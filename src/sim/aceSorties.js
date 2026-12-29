import {angle,dist,xy,pickBy,direction} from '../math.js';
import {AIR_SLOTS} from '../game/flightDeck.js';
import {flightDeckError} from '../game/airspace.js';
import {active,danger,diver,reefBetween,sideOf,signal} from './world.js';
import {enemy,self} from './aceCard.js';
import {flight} from './devices.js';

function launchError(w,u){
 if(w.flights.some(q=>q.owner===u.id))return '等艇队回舰后再派出';
 return AIR_SLOTS[u.device]?flightDeckError(w,u):'';
}
function blockade(w,u,t){
 const reason=launchError(w,u);
 if(reason)return reason;
 const plane=u.device==='osprey',fire=u.device==='raft',n=plane?3:2;
 const next=dist(u,t)/(plane?65:fire?25:37)+3;
 const estimate={x:t.x+t.vx*next,z:t.z+t.vz*next};
 const points=Array.from({length:n},(_,i)=>({
  ...xy(estimate,plane?47:0,(i-(n-1)*.5)*(plane?64:fire?51:24),t.h),
  h:t.h,vx:0,vz:0,speed:0
 }));
 if(points.every(p=>reefBetween(w,plane?p:u,p,2)))return '航路或布设点被岛礁挡住';
 return ()=>{
  const start=w.flights.length;
  flight(w,u,t,n);
  for(const q of w.flights.slice(start)){
   q.mission=true;q.waypoint=points[q.i];
  }
 };
}
function reinforcement(w,u){
 const reason=launchError(w,u);
 if(reason)return reason;
 const ark=u.device==='ark',gull=u.device==='gull';
 const friends=active(w,u.team).filter(v=>v!==u&&!diver(v)&&dist(u,v)<=(ark?310:gull?650:550));
 if(ark){
  if(!u.kits)return '没有可送的抢修件';
  const jobs=[-1,1].map(side=>pickBy(friends.filter(v=>sideOf(u,v)===side&&
   !reefBetween(w,u,v,2)),v=>v.kits+danger(v))).filter(Boolean);
  jobs.sort((a,b)=>a.kits-b.kits||danger(a)-danger(b));
  if(!jobs.length)return '310 米内没有航道通畅的友舰';
  return ()=>{
   // One real kit per davit. A boat lost on a reef loses its cargo too.
   for(const v of jobs.slice(0,u.kits)){
    flight(w,u,v,1);w.flights.at(-1).mission=true;u.kits--;
   }
  };
 }
 const atRisk=v=>gull?v.snare>0||v.fire>0||danger(v)<.94:
  v.surrender>0||v.crew<.91||v.spirit<.8;
 const dest=pickBy(friends.filter(atRisk),v=>gull?danger(v)-.08*(v.snare+v.fire):v.crew+v.spirit-v.surrender);
 if(!dest)return gull?'650 米内没有受损或被缠的友舰':'550 米内没有缺人、气馁或正被夺船的友舰';
 return ()=>{
  flight(w,u,dest,2);
  for(const q of w.flights.slice(-2))q.mission=true;
 };
}
function haul(w,u){
 // The moving winch cannot pull a ship through an island. A stern-on
 // approach is deliberate: the cable also pulls the floating dock.
 const t=pickBy(active(w,u.team).filter(v=>v!==u&&!diver(v)&&dist(u,v)<=335&&
  dist(u,v)>u.s.length*.5+v.s.length*.5+10&&Math.abs(angle(direction(u,v)-u.h))<.79&&
  !reefBetween(w,u,v,3)),v=>danger(v)-.06*v.snare);
 if(!t)return '船头左右 45°、335 米以内需要一艘留有拖距的友舰';
 return ()=>{
  w.cables.push({id:++w.entity,owner:u.id,team:u.team,target:t.id,tow:true,
   salvage:true,life:16,duration:16,speed:230,slack:dist(u,t),limit:390});
  signal(w,'launch',u,{owner:u.id,team:u.team,y:u.s.deck});
 };
}
export const sortieCards={
 osprey:enemy('空投雷栅','选 840 米内敌舰。三架滑翔机飞往预判航路布雷，落水两秒后生效。',840,blockade),
 skiff:enemy('交错雷扇','选 570 米内敌舰。双艇绕向预计航路，各发两枚直航鱼雷，留意友船。',570,blockade,145),
 raft:enemy('截港火坝','选 420 米内敌舰。两艘火船驶向它的前路铺油，友舰也会着火。',420,blockade,100),
 ark:self('分舷送件','左右两舷各派一艇，给 310 米内缺件的友船送一套本舰抢修件。',reinforcement),
 gull:self('白幕救生','两机赶去 650 米内的危船灭火解网，留下遮挡双方炮线的烟。',reinforcement),
 roost:self('空降增援','两艘飞艇向 550 米内人手不足的友船空降援兵，抵抗敌方登船。',reinforcement),
 dock:self('引船索','拉近船头左右 45°、335 米内最危急的友舰。本舰也会被带动。',haul)
};
