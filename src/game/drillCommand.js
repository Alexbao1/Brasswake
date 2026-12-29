import {practiceSpec} from './battleRules.js';

// Drill-only assignments use the serial that makeUnit will give a bare
// hull. They never enlist a captain, unlock a bond or edit a career.
const support=new Set(['gull','dock','lantern','tug','freight','garden']);
export function drillCommand(spec,manual=false){
 const battle=practiceSpec(spec);
 if(manual||battle.officers||battle.rules<11)return battle;
 const posts=battle.friends.slice(1).map((boat,i)=>{
  const kind=typeof boat==='string'?boat:boat.type;
  const tender=support.has(kind);
  const escort=i===0||i%3===0;
  const tactic=tender?'rear':escort?'guard':'strike';
  const captain=['yan','maeve','luis','sue'][i]||'';
  return {serial:typeof boat==='string'?i+2:boat.id,captain,tactic};
 });
 return {...battle,officers:{v:1,posts}};
}
