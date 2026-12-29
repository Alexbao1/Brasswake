// A position report is relative to a ship's assigned berth, not just
// distance to the flagship. All observations die with the live convoy.
import {angle,coords,dist} from '../math.js';
import {berths} from './archipelago.js';
import {cacheAt,caches} from './pilotage.js';
import {CLOSE_HAUL,NO_GO,windAngle} from './propulsion.js';
import {reach,rigLimit} from './sailing.js';

function inRoads(n,lead){
 for(const port of berths)if(Math.abs(lead.x-port.x)<520&&dist(lead,port)<520)return true;
 for(const {id} of caches){
  const site=cacheAt(n,id);
  if(Math.abs(lead.x-site.x)<240&&!n.collected.includes(id)&&dist(lead,site)<240)return true;
 }
 return false;
}

// Compare what the escort can actually make on the guide's course with
// the speed she is making. No orders, estimates or hull names alone prove
// that a vessel is too slow. The local wind can differ across a rain band.
function evidence(v,i,mark,prev,dt){
 const {lead,n,info}=v,p=n.fleet[i],s=info[i],order=v.orders[i];
 const wind=order?.wind??v.wind,a=Math.abs(windAngle(lead.h,wind));
 const sail=s.drive==='sail',cap=rigLimit(v,i);
 const top=reach({wind,info,n,vessels:v.vessels},i,lead.h);
 const pressed=order?.speed>=(sail?cap:top)*.92;
 const windward=sail&&(a<CLOSE_HAUL||a<CLOSE_HAUL+.15&&pressed&&lead.speed>top+.5&&lead.speed<=cap);
 if(windward)return 'wind';
 if(!prev||!dt)return;
 const turn=angle(lead.h-prev.h);
 // A positive turn swings the port wing along the longer arc. A trailing
 // column follows the actual wake, so this geometry does not apply to it.
 const side=coords(lead,mark).r;
 if(n.form!=='wake'&&-side*turn>dt*2&&coords(lead,p).r*side>0&&
    Math.sign(turn)===Math.sign(lead.rudder))return 'turn';
 if(!pressed||Math.abs(turn)>.025*dt||Math.abs(angle(lead.h-p.h))>.21)return;
 if(lead.speed>top+.35&&p.speed>=top*.89&&p.shaft>=top*.91)return 'pace';
 if(!sail&&n.time-prev.departed<24&&lead.speed<=top&&p.speed-prev.speed>.18*dt&&
    p.speed<top*.83&&p.shaft>p.speed+1)return 'start';
}

function observe(v,i,prev){
 const {lead,n}=v,p=n.fleet[i],mark=v.station(i),rel=coords(mark,p);
 if(prev&&(prev.id!==p.id||n.time-prev.at>4.5))prev=null;
 const lag=-rel.f,gap=dist(mark,p),dt=prev?n.time-prev.at:0;
 const cause=evidence(v,i,mark,prev,dt);
 const growing=dt>0&&lag>prev.lag+.08*dt&&gap>prev.gap+.06*dt;
 const settled=gap<Math.min(25,n.pitch*.2)&&p.speed>1.2&&Math.abs(p.speed-lead.speed)<.85&&
  Math.hypot(p.vx-lead.vx,p.vz-lead.vz)<1.35&&Math.abs(angle(lead.h-p.h))<.15&&
  (p.drive!=='sail'||p.canvas>.08&&Math.abs(windAngle(p.h,v.orders[i]?.wind??v.wind))>NO_GO);
 return {at:n.time,id:p.id,h:lead.h,speed:p.speed,lag,gap,offset:Math.abs(rel.r),cause,
  departed:p.speed<.8?n.time:prev?.departed??-Infinity,
  falling:growing?prev.falling+dt:0,
  certain:growing&&prev.cause===cause?prev.certain+dt:0,
  together:settled?prev?.together??n.time:null};
}

function request(v,i,q,first){
 const {lead,n,info}=v,p=n.fleet[i],relative=coords(lead,p);
 if(lead.speed<2||v.lastOrder?.speed<=0||n.time-(v.late[i]??-Infinity)<140)return;
 // A forward screen can miss its station while still alongside. Telling
 // the flagship to slow then would close off the captain's escape lane.
 if(-relative.f<Math.max((info[i].length+info[0].length)*.5,Math.abs(relative.r)*.35)||
    q.lag<q.offset*.8)return;
 // A favourable current can close the gap with no change in shaft
 // speed. During an outside turn the moving berth is the reference.
 const closing=(p.vx-lead.vx)*Math.cos(lead.h)+(p.vz-lead.vz)*Math.sin(lead.h);
 if(q.cause!=='turn'&&(closing>.75||p.speed*Math.cos(lead.h-p.h)>lead.speed+.25||
    v.lastOrder?.speed<lead.speed-.8))return;
 // Keep the immediate large-gap warning for a voyage resumed already
 // scattered. Routine calls require several observations of a growing gap.
 const scattered=first&&q.lag>=310;
 if(!scattered&&q.falling<6)return;
 const cause=(q.cause==='wind'&&scattered)||q.certain>=3.9?q.cause:undefined;
 const threshold=cause==='start'?60:cause?105:190;
 if(q.lag<threshold)return;
 return {i,move:cause==='wind'?'upwind':'astern',gap:Math.round(q.lag),...(cause?{cause}:{})};
}

export function checkStragglers(v){
 const {n,lead}=v,now=n.time;
 if(!n.underway||n.fleet.length<2||n.path.length||n.anchor!=='up'||n.job||n.lines||n.approach||n.signal||
    n.report||v.c.battle||lead.warp>0){
  v.stationWatch=null;return;
 }
 if(now<(v.nextRoll||0))return;
 v.nextRoll=now+2;
 if(inRoads(n,lead)){v.stationWatch=null;return}
 const old=v.stationWatch;
 const watch=old?.form===n.form?old:(v.stationWatch={form:n.form,slots:[]});
 const blocked=now<v.closeUntil||v.call&&now-v.call.at<18||v.threat||v.slow||v.contact?.cap===1||v.forced!=null||
  v.avoid.some(a=>a?.until>now)||n.lastImpact?.at>now-8;
 let best;
 for(let i=1;i<n.fleet.length;i++){
  const order=v.orders[i],p=n.fleet[i];
  if(order?.pass||order?.lock||order?.quaySide||p.giveWay>now||v.avoid[i]?.until>now){
   watch.slots[i]=null;continue;
  }
  const prev=watch.slots[i],q=watch.slots[i]=observe(v,i,prev);
  if(blocked)continue;
  const ask=watch.ask;
  if(ask){
   // Only a captain who asked for help can report back. Passing through
   // a mark, falling into another formation or meeting at speed won't do.
   if(ask.i===i&&ask.id===p.id&&q.together!=null&&now-q.together>=6){
    v.call={i,at:now,until:now+7,move:'caught',ask:false,gap:Math.round(q.gap),
     ...(ask.cause?{cause:ask.cause}:{})};
    watch.ask=null;v.alert=true;return;
   }
   continue;
  }
  if(now<v.lateUntil)continue;
  const candidate=request(v,i,q,old===undefined);
  if(candidate&&(!best||candidate.gap>best.gap))best=candidate;
 }
 if(!best)return;
 v.call={...best,at:now,until:now+9,ask:true};
 watch.ask={i:best.i,id:n.fleet[best.i].id,cause:best.cause};
 v.late[best.i]=now;v.lateUntil=now+93;v.alert=true;
}
