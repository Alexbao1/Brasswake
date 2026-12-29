import {freightTrips} from './freight.js';
import {hash} from '../math.js';
import {sailOrder,yardLimit} from './yardAccess.js';
import {localOrigin,signedBy} from './shipOrigins.js';
import {HULLS,vessel,stats} from './hulls.js';
import {certificate,batchAt,edition,issue,paperWear,single} from './keel.js';

// The shipwright has new keels on tap. A sea-trial or exchange vessel is
// a physical stock item for this period and disappears only when bought.
const slips=['yard','trial','used'];
export const activity=c=>c.trips+c.victories+c.ordersDone+Math.floor(freightTrips(c)/3);
export function sister(c,type){
 const list=c.ships.filter(v=>v.type===type);
 if(!list.length||edition(HULLS[type])!=='capital')return null;
 const last=list.at(-1),need=7+3*(list.length-1);
 const day=last.commission+36+12*(list.length-1);
 return {count:list.length,day,days:Math.max(0,day-c.day),operations:Math.max(0,(last.launches??0)+need-activity(c)),need};
}
export function paperwork(c,type,slot=0){
 if(yardLimit(c,type,slot))return null;
 const s=HULLS[type],limited=edition(s)!=='line';
 const sail=sailOrder(c,type,slot);
 if(limited&&slot)return null;
 const batch=batchAt(c.day);
 const source=sail?'yard':s.trait.source==='works'?'works':slips[slot];
 const fleet=c.ships.filter(v=>v.type===type);
 const group=fleet.filter(v=>v.keel?.batch===batch&&v.keel.source===source);
 const oneOff=source==='trial'||source==='used';
 if(oneOff&&group.length)return null;
 const paper=certificate(c.birthSeed,s,source,oneOff?0:group.length,batch);
 // A sail order and a powered build share the yard's serial sequence, but
 // not the seal. A stale quote must never buy a different propulsion system.
 if(sail)return signedBy({...paper,drivetrain:'sail',tune:0,stamp:hash([paper.stamp,'sail',c.at].join('.'))},localOrigin(c.at));
 // The local yards build and test to local specifications. A second-hand
 // hull keeps its old builder's kit wherever it is resold.
 return signedBy(paper,localOrigin(source==='used'?paper.yard:c.at));
}
export function premium(c,type,q){
 const count=sister(c,type)?.count||0;
 if(q?.drivetrain==='sail')return {silver:.85,iron:.78,core:-HULLS[type].core};
 switch(q?.source){
  case 'trial':return {silver:1.18,iron:1.06,core:1};
  case 'used':return {silver:.95-.312*paperWear(q),iron:.53,core:0};
  default:return {silver:1+.29*count,iron:1+.184*count,core:2*count};
 }
}
export function inspect(type,q,name){
 if(!q)return null;
 const v=issue(vessel(type,0,name),q);
 if(q.drivetrain==='sail')v.drivetrain='sail';
 return v;
}
export function berth(c,type,slot=0){
 const paper=paperwork(c,type,slot);
 if(!paper)return null;
 const count=c.ships.filter(v=>v.type===type).length;
 return inspect(type,paper,HULLS[type].first+(count?' · '+(count+1):''));
}
export function original(v){
 const k=v.keel;
 if(!k)return v;
 const draft={...v,fit:k.fit.slice(),paint:k.paint,skin:0,mount:k.mount||0,work:k.work||''};
 if(draft.fit[0]===k.star)delete draft.starFit;else draft.starFit=k.star;
 return draft;
}
export function migrateKeel(c,v){
 if(v.keel)return;
 const s=HULLS[v.type];
 const paper=certificate(c.birthSeed,s,'legacy',v.id);
 Object.assign(paper,{fit:v.fit.slice(),star:v.starFit??v.fit[0],paint:v.paint});
 issue(v,paper,false);
}
