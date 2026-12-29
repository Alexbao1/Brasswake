import {xy,heading,dist,direction,pickBy,D} from '../math.js';
import {islets,berths} from './archipelago.js';
import {clear,safePoint} from './pilotage.js';

// These are the eight actual towers built by headlands.smallIsland. They
// are navigational aids. Setting a course never aims at the rock itself.
const tales=['渔人的归途','一百个绳结','炉火映着海','白鸟的旧巢','月亮缺了一角','迟到的邮船','玻璃匠的信','鳐群回游'];
const titles=['归帆灯','百结灯','望炉灯','白羽灯','弦月灯','南邮灯','琉璃灯','引鳐灯'];
export const lights=islets.filter(p=>p.beacon).map((b,i)=>{
 const origin=pickBy(berths,p=>dist(p,b)),h=direction(origin,b);
 const bearing=Math.round(h/D/5)*5*D,course=heading(bearing),km=Math.round(dist(origin,b)/5000)*5;
 const where=safePoint(xy(b,b.r+390,0,direction(b,origin)),140);
 return {...b,key:'lamp'+i,number:i,name:titles[i],tale:tales[i],origin:origin.id,where,bearing,km,
  clue:origin.name+' · 约 '+course+'，'+km+' 千米左右'};
});
export function knownLight(n,key){
 if(!/^lamp[0-9]$/.test(key))return null;
 const i=Number(key.at(-1)),tower=lights[i],day=n.survey?.lights?.[i];
 if(!day||!tower)return null;
 return {...tower.where,name:tower.name+'外海',kind:'trace',key,beacon:i,
  note:'第 '+day+' 天望见'+tower.name+'。领航可抵灯下外海，留意礁岸。'};
}
function canSee(ship,t,range){
 if(Math.abs(t.x-ship.x)>range||Math.abs(t.z-ship.z)>range||dist(ship,t)>range)return false;
 // Check to the near edge. The centre would be blocked by its own shore.
 return clear(ship,xy(t,t.r+1,0,direction(t,ship)),0);
}
// A bearing and range fix needs a tower previously identified by the fleet,
// in the flagship's own view. An escort can log a tower but cannot measure
// its range from the flagship. Keep some margin for travel during a sight.
export function inSight(n,fog=false,tracking=null){
 const reach=(fog?675:1700)-(tracking==null?80:0);
 for(const t of lights){
  if(tracking!=null&&t.number!==tracking)continue;
  if(n.survey?.lights?.[t.number]&&canSee(n.fleet[0],t,reach))return t;
 }
 return null;
}
export function fileLights(v,fog){
 const {n,c}=v,seen=n.survey.lights??={};
 const range=fog?675:1700;
 for(const t of lights){
  if(seen[t.number])continue;
  for(const ship of n.fleet){
   if(!canSee(ship,t,range))continue;
   seen[t.number]=c.day;
   v.newLight=t;break;
  }
 }
}
