import {angle,clamp,dist} from '../math.js';
import {KEDGE,FUMA,SWEEP,REELS,fairlead,anchorPoint,smokePoint,runner,payOut} from '../game/auxiliary.js';
import {journal,signal,zone,sweptCircle,reefBetween,locked,anchored} from './world.js';

const tell=(w,u,line)=>journal(w,'「'+u.name+'」'+line,u.team,u.id);
function cut(w,u,reason){
 if(u.aux?.at)signal(w,'splash',u.aux.at);
 tell(w,u,reason);u.aux=null;
}
export function operate(w,u,f=-1){
 if(!u.mount)return '这艘舰未安装甲板机件';
 if(u.aux&&u.mount===1){cut(w,u,'脱缆，收回侧锚');return ''}
 if(u.auxCool>.001)return '甲板机件正在整备';
 if(locked(u)||anchored(u)||u.disabled)return '当前无法使用甲板机件';
 const def=REELS[u.mount],q={side:f>0?1:-1,age:0};
 if(u.mount===1){
  q.at=anchorPoint(u,q.side);q.from=fairlead(u,q.side);
  if(reefBetween(w,q.from,q.at,1))return '礁石挡住了投锚方向';
  q.load=0;
 }
 if(u.mount===3)q.left=SWEEP.budget;
 u.aux=q;u.auxCool=def.cool;
 tell(w,u,(u.mount===3?'':q.side<0?'向左舷':'向右舷')+def.badge);
 return '';
}
function tension(w,u,q,dt){
 if(q.age<KEDGE.cast)return;
 const post=fairlead(u,q.side),d=dist(post,q.at);
 if(q.scope==null){
  // The boat first pays out enough chain to touch bottom. A ship lying
  // stationary must move before the cable can do work.
  q.scope=Math.max(d+.09,KEDGE.scope);signal(w,'splash',q.at);
 }
 if(q.age>=KEDGE.time)return cut(w,u,'收回侧锚');
 if(anchored(u)||reefBetween(w,post,q.at,.31))return cut(w,u,'锚索受阻，已紧急脱缆');
 if(d>KEDGE.breakAt)return cut(w,u,'锚链超载，抛开活扣');
 const ext=Math.max(0,d-q.scope),fx=(q.at.x-post.x)/(d||1),fz=(q.at.z-post.z)/(d||1);
 const strain=clamp(ext/5.28);
 q.load=strain;
 if(strain===0)return;
 const torque=((post.x-u.x)*fz-(post.z-u.z)*fx)/(.394*u.s.length);
 const pace=Math.abs(u.speed);
 const yaw=clamp(torque,-1.16,1.16)*strain*clamp(pace*.068,0,.735)*(72/u.s.length)**.76;
 u.h=angle(u.h+yaw*dt);
 const pull=strain*clamp(pace*.73,0,9.17),forward=fx*Math.cos(u.h)+fz*Math.sin(u.h);
 u.speed*=Math.exp(-dt*strain*(.185+.57*Math.max(0,-forward)));
 u.slideX+=(fx-forward*Math.cos(u.h))*pull*dt;
 u.slideZ+=(fz-forward*Math.sin(u.h))*pull*dt;
}
function mortar(w,u,q){
 if(q.age<FUMA.cast)return;
 if(!q.at){
  q.from=fairlead(u,q.side);q.at=smokePoint(u,q.side);
  signal(w,'splash',q.from,{y:q.from.y});
 }
 if(q.age<FUMA.cast+FUMA.flight)return;
 if(!reefBetween(w,q.at,q.at)){
  zone(w,'smoke',q.at,FUMA.radius,FUMA.life,u,{projected:true});
  signal(w,'splash',q.at);
 }else tell(w,u,'烟罐撞碎在礁石上');
 u.aux=null;
}
function cutters(w,u,q){
 if(q.age>=SWEEP.time){u.aux=null;return}
 if(payOut(q.age)<.981||!q.left)return;
 const a=runner(u,-1,q.age),b=runner(u,1,q.age);
 if(reefBetween(w,a,b,1.8)){
  tell(w,u,'切索碰礁，正在收艇');q.age=SWEEP.time-1.064;return;
 }
 for(const z of w.zones){
  if(z.life<=0||z.fuse>0||z.team===u.team||!['mine','net'].includes(z.kind))continue;
  if(sweptCircle(a,b,z,z.kind==='mine'?2.67:z.r)>1)continue;
  z.life=0;q.left--;
  signal(w,'splash',z);tell(w,u,'割断'+(z.kind==='mine'?'雷索':'拦网')+'，还可切割 '+q.left+' 次');
  if(!q.left){q.age=SWEEP.time-1.064;break}
 }
}
export function payAux(w,u,dt){
 u.auxCool=Math.max(0,u.auxCool-dt);
 const q=u.aux;if(!q)return;
 q.age+=dt;
 if(u.disabled&&!(u.mount===2&&q.at)){u.aux=null;return}
 if(u.mount===1)tension(w,u,q,dt);
 if(u.mount===2)mortar(w,u,q);
 if(u.mount===3)cutters(w,u,q);
}
