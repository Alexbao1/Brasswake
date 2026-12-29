// Explain the actual crew and the fitted fleet. Do not grant links here.
// A live combat roster already excludes casualties and starts with the new flag.
import {BONDS,availableBonds,chorus,beacon,observer,grapple,hospital,covering,smokeTender} from '../game/bonds.js';
import {captainOf} from '../game/captains.js';
import {group} from '../game/company.js';
import {STEP,danger} from '../sim/world.js';
import {channel} from '../sim/officers.js';

const labels=(ships,count=2)=>ships.slice(0,count).map(v=>v.name).join('、')+
 (ships.length>count?' 等 '+ships.length+' 艘':'');
const countLine=(list,need)=>list.length?labels(list)+' · '+need:need;

// Plain text. The view is responsible for escaping names at the HTML boundary.
export function crewFor(key,fleet,post){
 if(fleet.length<2)return '还需一艘在队的僚舰';
 switch(key){
  case 'echo':{
   const pair=fleet.filter(chorus);
   return pair.length>1?labels(pair)+' 可共鸣':countLine(pair,pair.length?'还缺一艘共鸣船':'需要两艘共鸣船');
  }
  case 'light':{
   const lit=fleet.find(beacon),eyes=fleet.filter(observer);
   if(!lit)return countLine(eyes,'还需一盏引航灯'+(eyes.length?'':'和观测舰'));
   if(!eyes.length)return lit.name+' 掌灯 · 还缺观测舰';
   if(observer(lit))return lit.name+' 兼任掌灯与观测';
   return lit.name+' 掌灯 · '+labels(eyes,1)+' 观测';
  }
  case 'prize':case 'shelter':{
   const ships=fleet.filter(key==='prize'?grapple:hospital);
   if(!ships.length)return BONDS[key].pair;
   const afloat=!!fleet[1]?.watch;
   if(afloat)return labels(ships)+(key==='prize'?' · 接舷搭档':' · 救护船');
   return labels(ships)+(key==='prize'?' · 等待旗舰下令接舷':' · 接应受创同伴');
  }
  case 'cover':case 'smoke':{
   const match=key==='cover'?covering:smokeTender;
   const wing=fleet.slice(1).filter(v=>match(v,post(v).captain));
   if(!wing.length){
    const candidates=fleet.slice(1).filter(v=>match(v,key==='cover'?'mira':'remy'));
    return candidates.length?labels(candidates,1)+(key==='cover'?' 可请林澄或米拉护卫':' 可请朱萤或雷米护卫'):BONDS[key].pair;
   }
   const ready=wing.filter(v=>post(v).tactic==='guard');
   const v=ready.find(v=>key!=='smoke'||v.smokes!==0)||ready[0]||wing[0];
   const who=captainOf(post(v).captain).name+' · '+v.name;
   const note=ready.length?(key==='smoke'&&v.smokes===0?'烟幕已用尽':'护卫中'):'改为护卫可用';
   return who+' · '+note+(wing.length>1?'（另有 '+(wing.length-1)+' 艘）':'');
  }
 }
 return '';
}

// Preview both vessels in the current main fleet, including a pure removal,
// a swap and moves to or from a reserve ship. A native resonator can retain a
// link even if a fitted rib goes to another ship.
export function fittingLinks(c,quote){
 if(!quote?.preview)return [];
 const before=group(c),after=before.map(v=>v.id===quote.v.id?quote.preview:
  v.id===quote.donor?.id?quote.other:v);
 const first=availableBonds(before),last=availableBonds(after);
 const touched=[quote.key,quote.replace];
 return ['echo','light'].flatMap(key=>{
  if(!touched.includes(key==='echo'?'echo':'lamp'))return [];
  const from=first.includes(key),to=last.includes(key);
  const status=from?(to?'保留':'失去'):(to?'可用':'尚缺搭档');
  return [{key,from,to,status,pair:crewFor(key,after)}];
 });
}

// Use only player watches, delivery records and the friendly formation.
// In particular, never look up where a lost contact has gone in the meantime.
// Orders and positions can change between the 5-step officer assessments.
export function battleLink(key,w,fleet){
 if(!w?.officers||!fleet?.length)return null;
 const [flag,...wing]=fleet;
 const log=w.officers.links.find(l=>l.key===key);
 const when=log?log.tick*STEP:0;
 const last=log?'上次 · '+Math.floor(when/60)+':'+(when%60).toFixed(2).padStart(5,'0')+'　'+log.by:'';
 const now=()=>{
  if(!wing.length)return '仅旗舰仍在航，已无接令的僚舰。';
  const eligible=wing.filter(u=>u.watch);
  switch(key){
   case 'echo':{
    const sent=eligible.filter(u=>u.watch.pending?.via);
    if(sent.length)return labels(sent)+' 正在等候回声传令。';
    const ready=eligible.filter(u=>chorus(u)&&channel(w,u,'guard').via);
    if(ready.length)return '按目前位置发令，'+labels(ready)+' 可以走声路。';
    return fleet.filter(chorus).length<2?'在航的共鸣船不足两艘。':'此刻走旗语更合适。可让共鸣船靠近，避开礁石。';
   }
   case 'light':{
    const searching=eligible.find(u=>u.watch.search);
    if(searching){
     const a=searching.watch;
     const left=(Math.ceil(Math.max(0,a.search.until-w.tick)*STEP*10-1e-8)/10).toFixed(1);
     return searching.name+' · '+a.station+'，灯号还剩 '+left+' 秒。';
    }
    if(!fleet.some(beacon)||!fleet.some(observer))return '缺少引航灯或观测舰，目击中断后无法寻迹。';
    return eligible.some(u=>u.watch.tactic==='focus')?'集火目标仍在视野内。':'暂无僚舰执行集火令。';
   }
   case 'prize':{
    const spare=eligible.filter(u=>u.watch.spare);
    if(spare.length)return labels(spare)+' 已避开接舷目标。';
    if(!fleet.some(grapple))return '在航舰船中没有鲸钩或负山。';
    return flag.board?'尚无僚舰避射。核对目击、敌舰损伤、距离和集火令。':'旗舰还没有指定接舷目标。';
   }
   case 'shelter':{
    const wounded=eligible.filter(u=>u.watch.falling);
    if(!wounded.length)return '暂无僚舰处于受创避险状态。';
    const aided=wounded.find(u=>u.watch.rescuedBy);
    if(aided){
     const guide=fleet.find(v=>v.id===aided.watch.rescuedBy);
     if(guide)return aided.name+' 正靠近救护船「'+guide.name+'」。'+(w.rules<5?'本场沿用旧版接应规则。':'');
    }
    const message=labels(wounded)+' 撤回避险。';
    const helpers=fleet.filter(hospital);
    if(!helpers.length)return message+'队中已无救护船。';
    if(helpers.length===1){
     const ship=helpers[0];
     if(ship===wounded[0]&&wounded.length===1)return message+'没有其他救护船能接应本舰。';
     if(danger(ship)<=.32)return message+ship.name+' 的舰体剩 '+(danger(ship)*100).toFixed(1)+'%，接应需超过 32%。';
     if(ship.watch?.falling)return message+ship.name+' 自身正在避险。';
    }
    if(!fleet.some(v=>hospital(v)&&danger(v)>.32&&!v.watch?.falling))return message+'救护船受创或正在避险。';
    return message+'暂未接应，检查距离、礁石和救护船状态。';
   }
   case 'cover':{
    const defenders=eligible.filter(u=>covering(u,u.watch.captain)&&u.watch.tactic==='guard');
    const acting=defenders.filter(u=>u.watch.relief);
    if(acting.length)return labels(acting)+' 正接防伤船附近的敌舰。';
    if(!defenders.length)return '换哨需要合适的船长和快船执行护卫。';
    if(!eligible.some(u=>u.watch.falling))return '僚舰尚未受创撤回。';
    return '暂未接防。检查三船间距、目击与护卫自身状态。';
   }
   case 'smoke':{
    if(!flag.repair)return '旗舰没有抢修。';
    if(w.officers.screened)return '本轮抢修已经投烟，不会重复消耗。';
    const tenders=eligible.filter(u=>smokeTender(u,u.watch.captain)&&u.watch.tactic==='guard');
    if(!tenders.length)return '还没有符合条件的烟幕船执行护卫。';
    return tenders.some(u=>u.smokes>0)?'护卫尚未投烟。检查距离、礁石、护卫状态和烟幕朝向。':'护卫的烟幕已用尽。';
   }
   default:return '';
  }
 };
 return {now:now(),last};
}
