import {angle,clamp,coords,dist,direction,xy,PI} from '../math.js';
import {wound} from '../game/flywheel.js';
import {shellDown} from '../game/biometry.js';
import {anchored,diver,live,loose,reefBetween,sideOf,signal,spotted,zone} from './world.js';
import {enemy,self} from './aceCard.js';

export function cutLoose(w,t){
 t.snare=0;
 w.cables=w.cables.filter(c=>{
  if(c.target!==t.id)return true;
  const owner=live(w,c.owner);
  if(owner&&!c.salvage&&!c.broadside)owner.effect=0;
  signal(w,'splash',t,{owner:c.owner});
  return false;
 });
}
function manoeuvre(w,u,duration,side=0){
 return ()=>{
  u.manoeuvre={age:0,duration,side,next:0,hit:[]};
  signal(w,'splash',xy(u,-u.s.length*.42),{owner:u.id});
 };
}
function jettison(w,u){
 if(u.speed<4)return '先让船向前跑起来，免得引火上身';
 if(u.valve)return '先等喷管停火';
 return manoeuvre(w,u,6);
}
function mask(w,u){
 if(!u.smokes)return '需要留一份烟幕';
 if(u.speed<3)return '先带速，再掩护退路';
 const start=manoeuvre(w,u,7);
 return ()=>{u.smokes--;start()};
}
function mirrors(w,u){
 const boats=w.zones.filter(z=>z.owner===u.id&&z.type==='ghost'&&z.unfurled&&z.life>0);
 if(!boats.length)return '先让镜帆艇出水、展帆';
 return ()=>{
  for(const z of boats){
   z.life=0;zone(w,'smoke',z,54,19,u);signal(w,'smoke',z,{team:u.team});
  }
 };
}
function safe(w,u){
 if(!u.surrender&&!u.snare&&!u.coiled&&!w.cables.some(z=>z.target===u.id))
  return '正被登舰、绞缠或钻破时才能弃货';
 return ()=>{
  cutLoose(w,u);u.coiled=0;u.surrender=0;
  for(const f of [-1,1])zone(w,'decoy',xy(u,-u.s.length*.25,f*u.s.beam),9,20,u,{type:'barrel'});
  u.mark=Math.max(u.mark,8);
 };
}
function emergency(w,u){
 if(!shellDown(u)||u.effect<=0)return '等外壳闭合再泄压';
 return ()=>{
  u.effect=0;cutLoose(w,u);
  for(const f of [-1,1])zone(w,'smoke',xy(u,0,f*u.s.beam),52,9,u);
  signal(w,'steam',u,{owner:u.id,team:u.team,h:u.h,l:u.s.length,y:u.s.deck+2});
 };
}
function scull(w,u,t){
 if(Math.abs(Math.sin(direction(u,t)-u.h))<.71)return '让敌船靠近左舷或右舷';
 if(reefBetween(w,u,t))return '岛礁隔断了缆绳';
 const side=sideOf(u,t);
 return ()=>{
  w.cables.push({id:++w.entity,owner:u.id,team:u.team,target:t.id,life:11,
   broadside:side,duration:11,speed:225,slack:dist(u,t),limit:220});
  signal(w,'launch',u,{team:u.team,owner:u.id,y:u.s.deck});
 };
}
function sidestep(w,u,t){
 if(wound(u)<1||u.effect>0)return '先直航，让飞轮蓄满力';
 if(u.speed<3)return '先带速，给飞轮留出水流';
 const start=manoeuvre(w,u,2.5,-sideOf(u,t));
 return ()=>{
  u.flywheel={...u.flywheel,energy:0,fore:u.flywheel?.fore||0,aft:u.flywheel?.aft||0,age:-1};
  start();
 };
}
function skim(w,u){
 if(u.effect<4||u.deployment<.83||u.speed<7)return '先展开水翼加速，至少留四秒翼程';
 return manoeuvre(w,u,4);
}
function channel(w,u){
 if(u.speed<4)return '需要带速破障';
 return manoeuvre(w,u,7);
}
function suction(w,u){
 if(u.effect>0)return '等风筒停稳';
 if(!w.ships.some(v=>v!==u&&!v.disabled&&!anchored(v)&&!diver(v)&&dist(u,v)<=202&&spotted(w,v,u.team)&&!reefBetween(w,u,v))&&
    !w.zones.some(z=>z.kind==='smoke'&&dist(u,z)<=202&&!reefBetween(w,u,z)))return '202 米内没有能卷动的船或烟';
 return manoeuvre(w,u,5);
}
function stir(w,u,m,dt){
 const radius=202;
 for(const t of w.ships){
  if(t===u||t.disabled||anchored(t)||diver(t))continue;
  const d=dist(t,u);
  if(d>radius||d<12||reefBetween(w,u,t))continue;
  const force=(1-d/radius)*clamp(760/t.s.hp,.63,1.3);
  loose(w,t,direction(t,u),force*dt*17);
 }
 for(const z of w.zones)if(z.kind==='smoke'&&dist(z,u)<radius&&!reefBetween(w,u,z)){
  const h=direction(z,u),pull=Math.min(28*dt,dist(z,u));
  Object.assign(z,xy(z,pull,0,h));
 }
 if(m.age>=m.next){zone(w,'pulse',u,radius,1.12,u);m.next+=1.125}
}
function sweep(w,u,m){
 const ray=u.device==='ray';
 const front=xy(u,u.s.length*.43);
 for(const z of w.zones){
  if(z.kind!=='net'&&(ray||z.kind!=='mine'))continue;
  if(z.life<=0||dist(front,z)>z.r+(ray?28:17)||reefBetween(w,front,z))continue;
  z.life=0;signal(w,'splash',z,{owner:u.id});
 }
 if(ray)for(const v of w.ships){
  if(v===u||v.disabled||diver(v)||anchored(v)||m.hit.includes(v.id))continue;
  const c=coords(u,v);
  if(Math.abs(c.f)>29||Math.abs(c.r)>54||reefBetween(w,u,v))continue;
  m.hit.push(v.id);loose(w,v,u.h+Math.sign(c.r)*PI/2,19*clamp(u.speed/21));
  signal(w,'splash',v,{owner:u.id});
 }
 if(m.age>=m.next){signal(w,'splash',front,{owner:u.id});m.next+=.55}
}
// These actions stay attached to the moving hull. Steering actually lays
// the trail or sweeps the obstruction. Never move a vessel to a free slot.
export function advanceManoeuvre(w,u,dt){
 const m=u.manoeuvre;
 if(u.disabled){delete u.manoeuvre;return}
 switch(u.device){
  case 'cyclone':stir(w,u,m,dt);break;
  case 'gyro':
   loose(w,u,u.h+m.side*PI/2,dt*32*Math.sin(PI*m.age/m.duration));
   if(m.age>=m.next){
    signal(w,'splash',xy(u,0,-m.side*u.s.beam*.62),{owner:u.id});m.next+=.32;
   }
   break;
  case 'ray':case 'auger':
   if(u.device==='ray'&&!u.effect||u.speed<2)m.age=m.duration;
   else sweep(w,u,m);
   break;
  case 'vigil':case 'furnace':
   if(m.age>=m.next){
    const point=xy(u,-u.s.length*.59);
    if(!reefBetween(w,u,point)){
     if(u.device==='vigil'){
      zone(w,'smoke',point,37,14,u);zone(w,'decoy',point,7,21,u,{type:'barrel'});
     }else zone(w,'oil',point,17,w.weather==='squall'?7:15,u,{poured:true,y:.24});
     signal(w,'splash',point,{owner:u.id,team:u.team});
    }
    m.next+=u.device==='vigil'?3:1.4;
   }
 }
 m.age+=dt;
 if(m.age+1e-8>=m.duration){
  if(u.device==='auger')u.stagger=Math.max(u.stagger,4);
  delete u.manoeuvre;
 }
}
export const helmCards={
 vigil:self('遮灯留影','耗一份烟幕。沿船尾分三次留下烟和诱饵，转向能藏住新航迹。',mask),
 mirror:self('碎镜障眼','消耗海上已展开的镜帆艇，在各艇当前位置放烟。',mirrors),
 mint:self('弃匣脱围','被登舰、裹缠或钻破时弃货脱困，八秒内会暴露。',safe),
 nautilus:self('泄压脱壳','提前开壳挣脱拖缆和拦网，两侧蒸汽会短暂遮住炮线。',emergency),
 crab:enemy('横桨抱索','选舷侧 160 米内的敌舰。横挂索把两船拉近，留意碰撞。',160,scull),
 gyro:enemy('横抛飞轮','消耗满轮，向远离目标的一舷横滑。先看清退路。',650,sidestep),
 ray:self('掠水切网','展翼加速后掠水四秒，切开拦网，把近旁敌我船只推向两侧。',skim),
 auger:self('破冰航道','带速让钻尖沿航路扫雷切网七秒，随后轮机降速四秒。',channel),
 cyclone:self('卷风入眼','持续五秒把 202 米内的船只和烟拉向自己，小心相撞。',suction),
 furnace:self('泄油封尾','带速从舰尾沿途泄油六秒，停船也会把自己点着。',jettison)
};
