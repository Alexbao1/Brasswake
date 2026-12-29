import {dist} from '../math.js';
import {still,livingHold} from './roadstead.js';
import {films} from './emberLens.js';
import {roadsteads,roadsteadVisible} from './world/roadsteads.js';

// Never turn a lamp into a live waypoint. The circle is a working
// anchorage, separate from the light itself and from the eight markets.
export const supplyAt=(n,margin=0)=>n?.ember&&n.underway&&n.fleet?.[0]?
 roadsteads.find(s=>Math.abs(n.fleet[0].x-s.x)<=s.reach+margin&&dist(n.fleet[0],s)<=s.reach+margin):null;
export function leaveSupply(n){
 const key=n.ember?.call;
 if(key&&supplyAt(n,340)?.id!==key)delete n.ember.call;
}
export function dockingState(v,station){
 const {n,c,lead}=v;
 if(!station||!n?.ember||v.drill||supplyAt(n)!==station)return '尚未进锚圈';
 if(c?.battle||c?.encounter||n.report||v.contact||v.threat||v.forced!=null)return '先脱离险情';
 if(n.job||n.detail||n.launch||n.patch||n.signal||n.lines||n.sight>0||lead.warp)return '等甲板腾空';
 if(n.path?.length||n.anchor!=='down')return n.anchor==='up'?
  Math.abs(lead.speed)>1.65?'X 减速':livingHold(n)?'Z 原地待命':'Z 抛锚':'等锚链停稳';
 if(!still(n))return '等船停稳';
 if(n.ember.call===station.id)return '已靠泊';
 if(n.ember.left===films)return '烬膜已满';
 return '';
}
export function takeFilms(v,id){
 const s=roadsteads.find(p=>p.id===id),error=dockingState(v,s);
 if(error)return {error};
 const e=v.n.ember,count=films-e.left;
 e.left=films;e.call=id;
 return {count,name:s.name};
}
export function sightSupply(v){
 if(!v.n?.ember||v.drill)return null;
 return roadsteads.find(s=>roadsteadVisible(s,v.lead,v.weather));
}
