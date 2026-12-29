import {hash} from '../math.js';

// Builder or refit tradition follows a hull. Ownership, current colours,
// tactical team and reputation are deliberately separate from its origin.
export const ORIGINS=Object.freeze(Object.fromEntries([
 ['common','通用船型',0,'按原图建造',{}],
 ['court','王庭海军',4,'耐久 +3% · 转向 −2%',{hp:1.03,turn:.98}],
 ['league','自由贸易联盟',6,'货舱 +4% · 耐久 −2%',{cargo:1.04,hp:.98}],
 ['forge','赤炉工业联合体',1,'航速 +2% · 工钱 +4%',{speed:1.02,wage:1.04}],
 ['blackflag','黑旗同盟',2,'转向 +3% · 货舱 −3%',{turn:1.03,cargo:.97}],
 ['survey','海洋探索协会',5,'主炮射程 +3% · 航速 −1.5%',{range:1.03,speed:.985}],
 ['harbor','独立港邦',3,'耐久 +2% · 航速 −1%',{hp:1.02,speed:.99}]
].map(([id,name,port,trade,tuning])=>[id,Object.freeze({id,name,port,trade,tuning:Object.freeze(tuning)})])));
export const ORIGIN_KEYS=Object.freeze(Object.keys(ORIGINS));
export const hasOrigin=key=>typeof key==='string'&&Object.hasOwn(ORIGINS,key);
export const originOf=v=>hasOrigin(v?.faction)?ORIGINS[v.faction]:ORIGINS.common;
export const localOrigin=port=>ORIGIN_KEYS.find(k=>ORIGINS[k].port===port)||'common';
// The four raider and mail squadrons use privateer hulls. The cordon
// and the clock escort carry the navy's fittings. Never infer from team.
const patrols=['blackflag','blackflag','blackflag','blackflag','court','court','blackflag','survey'];
export const patrolOrigin=id=>Number.isInteger(id)?patrols[id]??'common':'common';

// Called on a fresh class copy before keel, batteries and personal refits.
// Integer ratings are rounded with the rest of the ship's statistics.
export function applyOrigin(s,faction){
 if(faction&&faction!=='common'&&hasOrigin(faction)){
  s.faction=faction;
  const tuning=ORIGINS[faction].tuning;
  for(const key in tuning)s[key]*=tuning[key];
 }
 return s;
}
export function signedBy(paper,faction){
 // A quote sealed at one yard must not authorize a different build.
 return !faction||faction==='common'?paper:{...paper,faction,stamp:hash(paper.stamp+'.'+faction)};
}
