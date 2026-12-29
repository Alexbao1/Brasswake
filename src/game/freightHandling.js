import {GOODS} from './atlas.js';
import {qty} from './company.js';
import {clamp} from '../math.js';

// One visible pallet represents a batch. A mixed delivery takes local
// warehouse lots first, just like company.supply and market.deliver.
export function supplyLots(c,bag,to){
 const hold=c.ports[c.at].hold,lots=[];
 for(const [key,n] of Object.entries(bag)){
  const ashore=Math.min(n,qty(hold,key));
  if(ashore)lots.push({key,n:ashore,from:'vault',to});
  if(n>ashore)lots.push({key,n:n-ashore,from:'ship',to});
 }
 return lots;
}

export const locations={market:'市集',ship:'主队货舱',vault:'私仓',shop:'船坞'};
const side={market:0,shop:1,vault:2,ship:3};
export function freightPlan(lots){
 const batches=[];
 let total=0,seconds=0;
 for(const {key,n,from,to} of lots){
  if(!Object.hasOwn(GOODS,key)||!Number.isSafeInteger(n)||n<1||from===to||
    !Object.hasOwn(locations,from)||!Object.hasOwn(locations,to))return null;
  let batch=batches.find(b=>b.from===from&&b.to===to&&b.lots.length<3);
  if(!batch){
   // Keep the hold on the right of the water, and the market on the
   // left of the warehouse. A return trip reverses the physical load.
   const forward=side[from]<side[to];
   batch={left:forward?from:to,right:forward?to:from,forward,from,to,lots:[],n:0};
   batches.push(batch);
  }
  batch.lots.push({key,n});batch.n+=n;total+=n;
 }
 if(!total)return null;
 for(const b of batches){
  b.start=seconds;
  b.seconds=1.13+Math.min(batches.length>1?.51:1.78,.146*Math.sqrt(b.n));
  b.end=seconds+=b.seconds;
 }
 return {batches,total,seconds};
}

export function freightFrame(plan,elapsed){
 const index=plan.batches.findIndex(b=>elapsed<b.end);
 const batch=plan.batches[index<0?plan.batches.length-1:index];
 const u=clamp((elapsed-batch.start)/batch.seconds);
 return {batch,index:index<0?plan.batches.length-1:index,u,progress:clamp(elapsed/plan.seconds),
  remaining:Math.max(0,plan.seconds-elapsed)};
}
