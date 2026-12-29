import {caches,raidersFor,cacheAt,within,open,clear} from './pilotage.js';
import {xy,dist,clamp,coords} from '../math.js';

// One persistent raft per encounter. Unloaded remains cannot be cloned by
// respawning a patrol, and captured hulls keep their own supplies aboard.
export function dropSpoils(c,patrol,result){
 const n=c.cruise,id=caches.length+patrol,lead=n.fleet[0];
 const lost=result.log.filter(o=>o.team===1&&o.status&&o.status!=='safe'&&o.status!=='prize').length;
 if(!lost||!raidersFor(n)[patrol]||n.floats?.[id])return false;
 for(const radius of [63,78,100,145])for(let k=0;k<16;k++){
  const p=xy(lead,radius,0,lead.h+Math.PI*(.5+k*5/8));
  if(!within(p)||n.fleet.some(o=>dist(o,p)<45)||!open(p,13)||!clear(lead,p,5))continue;
  (n.floats??={})[id]={...p,left:Math.min(5,1+lost)};
  return true;
 }
 return false;
}
export function validFloats(n){
 if(n.floats===undefined)return true;
 if(!n.floats||typeof n.floats!=='object'||Array.isArray(n.floats))return false;
 return Object.entries(n.floats).every(([key,p])=>{
  const i=Number(key);
  if(!Number.isInteger(i)||String(i)!==key||i<0||i>=caches.length+raidersFor(n).length||!within(p))return false;
  if(i>=caches.length)return n.won.includes(i-caches.length)&&Number.isInteger(p.left)&&p.left>=1&&p.left<=5;
  return p.left===undefined&&!n.collected.includes(i);
 });
}
export function bumpCargo(v){
 const {n}=v;
 for(let id=0;id<caches.length+raidersFor(n).length;id++){
  if(id<caches.length?n.collected.includes(id):!n.floats?.[id])continue;
  let p=cacheAt(n,id);
  for(let i=0;i<n.fleet.length;i++){
   const o=n.fleet[i],s=v.info[i];
   if(Math.abs(o.x-p.x)>s.length+8||Math.abs(o.z-p.z)>s.length+8)continue;
   const {f,r}=coords(o,p),half=(s.length-s.beam)*.5,b=clamp(f,-half,half),pad=s.beam*.5+5;
   const h=Math.hypot(f-b,r);
   if(h>=pad)continue;
   const q=xy(o,b+(h?(f-b)/h*pad:0),h?r/h*pad:pad);
   if(!within(q)||!open(q,3))continue;
   const raft=(n.floats??={})[id]??={};
   Object.assign(raft,q);p=raft;
  }
 }
}
