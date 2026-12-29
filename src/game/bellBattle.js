import {BATTLE_RULES} from './battleRules.js';
import {vessel} from './hulls.js';

// A historical drill, independent of the player's ships and career clock.
// The gate is the ferry channel, not the fate of the west embankment.
export function bellSpec(){
 return {
  id:'bell',setup:'bell',rules:BATTLE_RULES,name:'断钟夜 · 西堤外',weather:'moon',wind:.24,limit:72,
  goal:'guard',ai:'intercept',bound:1180,map:1,reefs:[],
  tip:'让满仓驶过东边的出口。六月雪的旋翼机能在拦截舰前方投网。',
  friends:[vessel('hive',1,'六月雪'),vessel('freight',2,'满仓'),vessel('swift',3,'剪灯')],
  enemies:[vessel('bastion',4,'破堤'),vessel('kite',5,'海隼'),vessel('swift',6,'哨笛')],
  officers:{v:1,posts:[{serial:2,tactic:'rear',captain:''},{serial:3,tactic:'guard',captain:''}]}
 };
}

export function bellStatus(w){
 if(!w?.bell)return null;
 const {cargo,nets}=w.bell,u=w.ships[cargo-1],g=w.gate;
 return {cargo,hull:Math.max(0,u.hull),nets,saved:!u.disabled&&u.x>=g.x&&Math.abs(u.z-g.z)<=g.r};
}
