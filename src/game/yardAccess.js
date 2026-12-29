import {HULLS} from './hulls.js';
import {edition} from './keel.js';
import {canRigSails} from './propulsion.js';

// Only a real change of port counts. Time in harbour, side jobs, reputation
// and autonomous freight cannot turn a new skipper into a seasoned one.
// The founder's original rig survives refitting and changing the flagship.
// Older steam starts and the independent battle presets keep their access.
export const YARD={local:0,sail:1,steam:2,offshore:3};
const sailCareer=c=>!!c.firstRun||c.ships.some(v=>v.keel?.source==='founder'&&v.drivetrain==='sail');
export function yardStage(c){
 if(!sailCareer(c))return YARD.offshore;
 const ports=new Set(c.visited).size;
 if(!c.trips||ports<2)return YARD.local;
 if(c.trips<2)return YARD.sail;
 if(c.trips<3||ports<3)return YARD.steam;
 return YARD.offshore;
}

export function yardGoal(c,stage){
 if(yardStage(c)>=stage)return '';
 if(stage===YARD.sail)return '先把船开到另一座港口。';
 if(stage===YARD.steam)return c.trips?'再跑一趟，回白鲸湾也行。':'先跑两趟，一个来回就够。';
 const missing=Math.max(0,3-c.trips),ports=Math.max(0,3-new Set(c.visited).size);
 if(!ports)return '再跑一趟，去哪座港口都行。';
 if(!missing)return '再去一座没靠过的港口。';
 if(missing===1)return '下一趟去个没靠过的港口。';
 return '跑满三趟，靠过三座不同的港口。';
}

// On the first delivery, the regular new-build slip offers a bare sailboat.
// Later the same economical rig remains a choice beside the powered hull.
export const SAIL_SLIP=3;
export function sailOrder(c,type,slot=0){
 return canRigSails(type)&&(slot===SAIL_SLIP||slot===0&&yardStage(c)===YARD.sail);
}
export function yardLimit(c,type,slot=0){
 if(!Object.hasOwn(HULLS,type))return '未登记的船型';
 if(!Number.isInteger(slot)||slot<0||slot>SAIL_SLIP)return '没有这座船台';
 if(slot===SAIL_SLIP&&(!canRigSails(type)||yardStage(c)<YARD.steam))return '这座船台没有这款帆船';
 if(edition(HULLS[type])!=='line')return slot?'这款船只能新造。':yardGoal(c,YARD.offshore);
 return yardGoal(c,canRigSails(type)&&!slot?YARD.sail:YARD.steam);
}
export function auctionLimit(c,type){
 const s=HULLS[type],line=edition(s)==='line';
 const goal=yardGoal(c,line?YARD.steam:YARD.offshore);
 if(goal)return goal;
 if(line&&sailCareer(c)&&c.renown<s.rank&&!c.collection.includes(type))return '声望达到 '+s.rank+' 才能出价。';
 return '';
}
