import {raised,reload,pack} from './voyages.mjs';
import {Convoy,holdCourse,drive,toggleAnchor,targetOf,brake,sailTo,berths} from '../../../src/game/voyage.js';
import {dist,heading} from '../../../src/math.js';
import {moor,engagePatrol,settle} from '../../../src/game/campaign.js';
import {createBattle,step,order} from '../../../src/sim/battle.js';
function look(v){const {lead:l,n}=v;return [Math.round(n.time),Math.round(l.x),Math.round(l.z),heading(l.h),l.speed.toFixed(1),Math.round(dist(l,berths[0])),n.anchor,n.impacts,n.lastImpact?.kind].join(' ')}
export function returnTrip(c,trace=()=>{}){
 const v=new Convoy(c),{n,lead:l}=v;
 if(!sailTo(n,berths[0]))throw Error('route not found');
 trace(JSON.stringify(n.path.map(p=>[Math.round(p.x),Math.round(p.z),p.gate])));
 for(let i=0;i<2200;i++){
  v.step(.5);
  if(i%160===0)trace(look(v));
  if(n.report){trace('report '+n.report.id);n.report=null}
  if(v.forced!=null)return {forced:v.forced,n};
  if(!n.path.length&&Math.abs(l.speed)<.4&&n.anchor==='up'){brake(n);toggleAnchor(n)}
  if(n.anchor==='down'&&dist(l,berths[0])<=178){
   const out=moor(c,0);
   if(!out)return {c,n};
   trace('mooring: '+out);
  }
 }
 return {n,failed:look(v)};
}
export function meet(v,move=false){
 const {n,c,lead:l}=v;
 if(move)sailTo(n,berths[0]);
 for(let i=0;i<610;i++){
  v.step(.5);
  if(n.report)n.report=null;
  if(v.forced!=null){
   const reason=engagePatrol(c,v.forced,false);
   if(reason)throw Error(reason);
   const w=createBattle(c.battle.spec);return w;
  }
 }
}
if(process.argv[1]?.endsWith('back.mjs')){
 const v=raised(32),{n,c}=v;
 const method=process.argv[2]||'wait';
 if(method==='clear'){n.respite[0]=c.day+4}
 else{
  const w=meet(v,method==='sail');
  console.log('contact',look(v),w?.ships.map(u=>[u.name,u.h,u.speed]));
  if(w){
   if(method==='flee')console.log(order(w,[],'retreat'));
   while(!w.outcome&&w.time<450)step(w,4);
   const out=w.outcome;
   console.log('fight',out?.won,out?.reason,w.time,settle(c,out,w));
  }
 }
 const r=returnTrip(reload(c),console.log);
 console.log('moor',r.forced,r.failed,!!r.c?.tide.paid,r.c?.fleet.length,r.n.impacts,r.n.time,reload(r.c||c).tide.duel);
}
