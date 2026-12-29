import {group} from './company.js';
import {HULLS,stats} from './hulls.js';
import {typeName} from './shipNames.js';
import {PATROLS} from './patrols.js';

// A lookout can compare protection and sustained broadside fire. This is
// deliberately a coarse estimate: no secret orders, roll of the dice, money,
// rarity, tactical bonus or simulated win probability enters the briefing.
function strength(s,health=1){
 const hull=Math.max(.15,Math.min(1,health));
 const protection=s.hp*hull*(1+s.armor/100);
 // Same damaged gun-deck loading fraction as a fresh battle. Use both
 // fitted banks: neither a captain nor the lookout knows the first bearing.
 const effort=.57+.43*Math.min(1,hull+.28);
 const battery=b=>b.bore/b.reload;
 const fire=s.guns*effort*(battery(s)+battery(s.starboard||s))/2;
 return Math.sqrt(protection*fire);
}

function manifest(types){
 const counts=new Map();
 for(const type of types)counts.set(type,(counts.get(type)||0)+1);
 const list=compact=>Array.from(counts,([type,n])=>
  n>1?typeName(type)+'×'+n:compact?HULLS[type].name:typeName(type)).join('、');
 const fleet=list(false);
 // On the royal patrol keep every class and the duplicate count visible.
 return fleet.length>38?list(true):fleet;
}

function warning(ships,mission){
 const has=device=>ships.some(s=>s.trait.device===device);
 if(mission?.goal==='survive'){
  const avoid=has('regent')?'避开重舰舷炮，':has('layer')?'绕开雷区，':'';
  return avoid+'护住旗舰 '+mission.limit+' 秒可等来援军。';
 }
 if(has('lance'))return '贯星艏炮能贯穿多舰，错开航线，别排成一线迎头逼近。';
 if(mission?.goal==='flag'){
  const lead=typeName(ships[0]);
  const danger=has('manta')?'绕开蝠鲼艏炮，':has('weaver')?'避开舰尾拦网，':'';
  return danger+'先瘫痪'+lead+'领舰。';
 }
 if(has('manta'))return '蝠鲼舰艏有双炮，观察它的朝向，从侧后方接近。';
 if(has('layer'))return '盐刺从舰尾布雷，避开它刚驶过的水道。';
 if(has('regent'))return '执政官可分层齐射，别在它的舷炮射界内等第二轮。';
 if(has('freight'))return has('swift')?'留意雨燕突然右转，别把齐射浪费在驮鲸的诱饵上。':'驮鲸可从舰尾抛出诱饵，留意炮手的目标。';
 if(has('mortar')||has('organ'))return '高抛火力可以越礁，看到来弹就改向，别靠停船躲避。';
 return '先观察敌舰航向，给转弯和收拢僚舰留足海面。';
}

export function scoutBrief(c,p){
 const types=p?.types;
 if(!Array.isArray(types)||!types.length||!types.every(t=>Object.hasOwn(HULLS,t))){
  return {level:'敌情未明',fleet:'舰型待辨',tip:'保持距离，待瞭望手辨清舰影再决定是否接战。'};
 }
 // Patrol ids identify contacts, not objectives. Several contacts can
 // share a mission. Only the ships actually sailing will join the battle.
 const mission=PATROLS[p.mission],enemy=types.map(k=>HULLS[k]),own=group(c);
 const blue=own.reduce((sum,v)=>sum+strength(stats(v),v.health),0);
 const red=enemy.reduce((sum,s)=>sum+strength(s),0);
 const ratio=red/Math.max(1,blue);
 const hurt=own[0]?.health<.45;
 const light=enemy.length<=2&&enemy.every(s=>s.guns<=5&&s.hp<500);
 // Wide comparison bands, not a chance to win. Losing a protected flagship
 // can end the battle with every escort still afloat.
 const risk=ratio>=1.7?'险战':ratio>=1.12||hurt&&mission?.goal==='survive'?'强敌':
  ratio>=.75?'可周旋':light?'小股私掠船':'我方占优';
 const prefix=hurt?'旗舰重创，宜先修整。':own.filter(v=>v.health<.65).length>=2?'多舰受损，宜先修整。':
  risk==='险战'?'建议绕行。':'';
 return {level:risk,fleet:manifest(types),tip:prefix+warning(enemy,mission)};
}
