import {angle,direction,dist,xy} from '../math.js';
import {bowSeat} from '../game/bow.js';
import {AMMO,active,diver,locked,reefBetween,smokeBetween,sideOf,sideKey,
 reload,signal,traceHull,clearOfWater,zone} from './world.js';
import {bankOpening} from './navalBattery.js';
import {aimForward} from './chasers.js';
import {gunWindow,intercept,salvo,layeredPlan} from './guns.js';
import {enemy,self} from './aceCard.js';

function bow(w,u,t){
 if(u.chase)return '等艏炮复位';
 const twin=u.device==='manta';
 for(let i=0;i<(twin?2:1);i++){
  const seat=bowSeat(u.s,i);
  const [x,,z]=seat.pivot,pivot=xy(u,x,z),tip=xy(u,x+seat.length,z);
  const forecast=intercept(tip,{...t,x:t.x+t.vx*seat.delay,z:t.z+t.vz*seat.delay},seat.speed);
  if(Math.abs(angle(direction(pivot,forecast)-u.h))>seat.arc)return twin?'双炮转不过去，调正船头至 ±24°':'让目标航路落在船头 ±12° 内';
  if(reefBetween(w,pivot,forecast))return '岛礁挡住炮线';
  if(w.ships.some(v=>v!==u&&v!==t&&(v.team===u.team||v.disabled)&&!diver(v)&&
    !clearOfWater(w,v,true)&&traceHull(tip,forecast,v,2)))return '友舰或残骸挡住艏炮';
 }
 return ()=>{
  aimForward(w,u,t,intercept,true);
  u.mark=Math.max(u.mark,5);
 };
}
function bearing(w,u,t){
 const side=sideOf(u,t);
 return bankOpening(w,u,side)>0?'炮门准备中':gunWindow(w,u,t,side).error;
}
function gallery(w,u,t){
 const side=sideOf(u,t),opposite=sideKey(-side);
 const blocked=bearing(w,u,t);
 if(blocked)return blocked;
 const crown=u.device==='crown';
 if(crown){
  if(u[opposite]>.016||bankOpening(w,u,-side))return '给两舷都装好弹再借炮班';
  if(layeredPlan(w,u,t).error)return '没有第二轮能对准的炮位';
 }
 return ()=>{
  const first=w.pending.length;
  salvo(w,u,side,t);
  if(crown){
   // The far battery gives up its loaded charges and crew. The second
   // wave is already trained. Turning early carries it past the target.
   u[opposite]=reload(u,-side);u.loadingSpan[opposite]=u[opposite];
   const start=w.pending.length;
   salvo(w,u,side,t,true);
   for(let j=start;j<w.pending.length;j++)w.pending[j].due+=2.5;
  }else{
   // One physical firing per mounted gun. Three powder trains burn at
   // different rates. A graded charge cuts rigging before the hot row.
   for(let j=first;j<w.pending.length;j++){
    const shot=w.pending[j],row=shot.index%3;
    const load=['chain','solid','hot'][row],a=AMMO[load],b=AMMO[shot.ammo];
    shot.ammo=load;shot.energy*=a.power/b.power;shot.speed*=a.speed/b.speed;
    shot.due+=row*1.15;
    u.galleries[sideKey(side)][shot.index].due=shot.due;
   }
  }
 };
}
function coordinate(w,u,t){
 const ships=active(w,u.team).filter(v=>v!==u&&dist(v,u)<=360&&
  !reefBetween(w,u,v)&&!smokeBetween(w,u,v)&&!diver(v)&&!locked(v)&&!bearing(w,v,t));
 if(!ships.length)return '360 米内没有看得到灯号、又能开火的友舰';
 return ()=>{
  u.mark=Math.max(u.mark,7);
  signal(w,'bell',u,{owner:u.id,team:u.team,i:0});
  for(const v of ships){
   const k=w.pending.length,side=sideOf(v,t);
   salvo(w,v,side,t);
   const delay=.55+dist(u,v)/270;
   for(let i=k;i<w.pending.length;i++){
    const gun=w.pending[i];gun.due+=delay;
    v.galleries[sideKey(side)][gun.index].due=gun.due;
   }
   zone(w,'flash',v,24,.85,u);
  }
 };
}
function weigh(w,u){
 if(!u.seated||!u.redoubts||u.effect<1.65)return '先放桩，等外堡坐稳';
 return ()=>{
  // Use each pile's real foot. The last 1.5 seconds still retract it.
  for(const {pivot:p} of u.redoubts){
   const q=xy(u,p.x,p.z);
   zone(w,'mine',q,20,70,u,{wet:true,fuse:3});
   signal(w,'splash',q,{owner:u.id,team:u.team});
  }
  u.effect=1.5;
 };
}
export const batteryCards={
 lance:enemy('断帆排链','船头 ±12°，100–730 米。巨铳打出五束链弹，能伤到友船。',730,bow,100),
 manta:enemy('清舷双霰','船头 ±24°，65–285 米。两炮轮射霰弹，留船夺人。',285,bow,65),
 crown:enemy('移班连射','选一舷敌舰。借走另一舷的装药，隔两秒半追射半轮。',800,gallery),
 regent:enemy('三廊截击','对准一舷，依次发链弹、实心弹、火弹。两秒内别急转。',800,gallery),
 clock:enemy('整点会射','点选敌舰。360 米内能看见灯号的友舰实弹齐射，本舰暴露。',900,coordinate),
 citadel:self('弃桩雷阵','浮堡坐稳后提早拔桩，在四个桩位留雷，三秒后触发。',weigh)
};
