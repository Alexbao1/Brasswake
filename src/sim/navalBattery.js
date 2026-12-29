// Cruising with guns lashed for sea is different from a prepared exercise.
// Use the actual carriage stroke and the current loading crew of each bank.
// A pre-order is an instruction to try at that time, never a guaranteed hit.
import {batteryAt,cycleOf} from '../game/battery.js';
import {STEP,reload,sideKey} from './world.js';

export function clearForAction(w,u){
 if(w.rules<6||!w.marine)return;
 const prepare=side=>{
  const cycle=cycleOf(batteryAt(u.s,side).barrel);
  const seconds=cycle.returnTime+cycle.train+reload(u,side)*.20;
  return {at:w.tick+Math.ceil(seconds/STEP),target:0};
 };
 u.unlash={port:prepare(-1),star:prepare(1)};
}
export function bankOpening(w,u,side){
 const q=u.unlash?.[sideKey(side)];
 return !q||q.at<=w.tick?0:(q.at-w.tick)*STEP;
}
export function preOrder(w,u,side,target,trim=0){
 if(!bankOpening(w,u,side))return false;
 const bank=u.unlash[sideKey(side)];
 if(w.rules>=13)delete bank.point;
 bank.target=target.id;
 if(w.rules>=12)bank.trim=trim;
 return true;
}
export function cancelPreOrder(u){
 if(!u.unlash)return;
 for(const q of [u.unlash.port,u.unlash.star]){
  q.target=0;
  if(q.point)delete q.point;
 }
}
