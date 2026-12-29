// Fire-control observations are attached only to actual launches. The book
// is rebuilt by replay and never enters a command, save format or RNG stream.
import {clamp,dist,sqdist,angle,direction,coords} from '../math.js';
import {unit,AMMO,sight,canSee,width} from './world.js';
import {located,intelLevel} from './battleIntel.js';

export const drillFactor=(w,u)=>w.rules>=10?1-.30*clamp(u.training?.gunnery||0):1;
export function spread(w,u,ammo=AMMO[u.ammo]){
 return (.0136+.0081*(w.weather==='squall')+.0077*(1-u.crew)+Math.abs(u.rudder)*.062)*ammo.scatter*drillFactor(w,u);
}

// Match the waterline sight test used by the renderer. Seeing a marked
// ship or a distant muzzle flash does not reveal an impact behind smoke.
export function observedPoint(w,p){
 for(const u of w.ships){
  if(u.team||u.disabled)continue;
  const r=Math.min(635,sight(w,u)*.86);
  if(sqdist(u,p)<=r*r&&canSee(w,u,p))return true;
 }
 return false;
}

// Each queued group keeps a number. Lost or jammed guns never count as
// launched. Only the four latest groups are needed even on a dual volley.
export function queueVolley(w,u,t,start,slot){
 if(w.rules<10||u.team||start>=w.pending.length)return;
 const book=u.fireControl??={serial:0,groups:[]};
 const id=++book.serial;
 const group={id,slot,aim:t?.s?t.id:0,rounds:[]};
 book.groups.push(group);
 if(book.groups.length>4)book.groups.shift();
 for(let i=start;i<w.pending.length;i++)w.pending[i].volley=id;
}
export function launched(w,u,gun,shot){
 if(!gun.volley||!shot)return;
 const group=u.fireControl?.groups.find(g=>g.id===gun.volley);
 if(!group)return;
 group.rounds.push({id:shot.id,fired:w.time});
 shot.volley=group.id;
}

// Compare a *visible* splash with the observed hull at that instant. Use
// the projected breadth, not a tiny centre point, to call a side miss.
function splash(w,s,p,group){
 const t=unit(w,group.aim);
 if(!t||t.disabled||!located(intelLevel(w,t)))return 'water';
 const {f,r}=coords(t,p,s.h),a=angle(t.h-s.h);
 const broad=Math.abs(Math.sin(a)),nose=Math.abs(Math.cos(a));
 if(Math.abs(r)>.5*(width(t)*nose+t.s.length*broad))return r>0?'right':'left';
 const half=.5*(t.s.length*nose+width(t)*broad);
 return f< -half?'short':f>half?'long':'water';
}

// A piercing shell counts once, even if it later crosses a second hull.
// A ricochet changes ownership, so close the original shot before reflection.
export function fall(w,s,p,kind,t=null,owner=s.owner){
 if(!s.volley)return;
 const group=unit(w,owner)?.fireControl?.groups.find(g=>g.id===s.volley);
 const round=group?.rounds.find(r=>r.id===s.id);
 if(!round||round.result)return;
 const known=t?located(intelLevel(w,t)):observedPoint(w,p);
 if(s.waterPoint&&known&&kind==='hit'&&t?.team)round.struck=t.id;
 round.result=!known?'unseen':kind==='water'?splash(w,s,p,group):
  kind==='hit'?(t.team===0?'ally':group.aim&&t.id!==group.aim?'other':'hit'):kind;
 round.at=w.time;
 delete s.volley;
}

// Aim information is for observation, not an extra shot or a hit chance.
export function sightPicture(w,u,t,lead,speed){
 if(!t||intelLevel(w,t)!=='identified'||!canSee(w,u,t,true))return null;
 const distance=dist(u,lead);
 return {lead,flight:distance/speed,advance:dist(t,lead),range:distance,
  // Variance of two independent uniform draws plus a shared sight error.
  deviation:Math.tan(spread(w,u)*Math.sqrt((2+.681**2)/3))*distance,
  bearing:direction(u,lead),turn:Math.abs(u.rudder)>.042,weather:w.weather==='squall'};
}
