import {heading,dist} from '../math.js';
import {lookingForCrates,searchStatus,unknownFurnace,reading,noteLine} from '../game/openingPassage.js';
import {chartOrigin} from '../game/chartPosition.js';
import {helmKeys} from '../game/propulsion.js';
import {carried} from '../game/journey.js';

const say=(id,text,target,key,label,mood='warm')=>({id,text,mood,cue:{target,key,label}});
export const nearBayStory=c=>c?.story?.pack==='meridian-v1'&&c.tide?.v===1;

function bayWatch(v,goal,near){
 const {c,n,lead:l}=v,t=c.tide;
 if(!n.guide||!n.underway||t.paid||v.drill||v.review||v.teaching||v.foot||v.photo||
    v.panel||v.instrument||v.scope||v.waterWatch||v.a?.modal||n.job||n.path.length||
    n.approach||n.report||n.sight||n.signal||n.detail||l.warp||c.battle||c.encounter||
    v.convoy?.contact||v.convoy?.threat||v.convoy?.bank||v.convoy?.obstructed)return null;
 if(t.lifted){
  if(t.sight||t.duel||n.anchor!=='down'||near&&near.key!=='c0'||goal&&!['c0','p0'].includes(goal.key))return null;
  // Use the normal one-shot cue ledger, without a hotkey or helm lock.
  const id='bayPosts';
  if(n.seenCues?.includes(id)&&v.currentLesson!==id)return null;
  return {title:'日志找到了',detail:'',q:say(id,'爹画了两根断桥柱。从箱子这儿看，哪盏灯后面只看得见一根？','','','辨灯 · 可选','calm')};
 }
 if(!n.passage||c.firstRun?.lesson==='skip'||n.survey?.finds.includes(0)||
    near&&near.key!=='p0'||goal&&goal.key!=='c0')return null;
 const hint=q=>({title:'白鲸湾 · 白布箱',detail:'',q});
 if(n.anchor==='down'&&!n.legMiles){
  return n.hold==null?hint(say('start','许叔说，箱子在锚地东南偏东，约零点七海里。我去找那块白布。','lock','B','保持 114°')):
   hint(say('weighed','','anchor','Z','起锚'));
 }
 if(n.anchor==='up'&&!n.gear&&Math.abs(l.speed)<.5)
  return hint(say('setSail','','ahead','W',helmKeys(l.drive).more));
 return null;
}
// Guidance knows only the letter, the log, visible objects, and actions
// already taken. It never compares the bow to a hidden world coordinate.
export function firstWatch(v,goal,near,logTab=v.opensLog?.()??true){
 const {c,n,lead:l}=v;
 if(nearBayStory(c))return bayWatch(v,goal,near);
 if(!n.passage||n.job||n.path.length||n.approach||n.report||v.drill||n.sight||n.signal||l.warp||
   near&&near.key!=='p0'||goal?.kind&&goal.key!=='p0'||n.receipt)return null;
 const here=n.anchor==='down',wind=n.hold!=null;
 const {more}=helmKeys(l.drive);
 const inBay=lookingForCrates(c)&&!goal;
 const far=unknownFurnace(c)&&!inBay&&(!goal||goal.pencil);
 if(!inBay&&!far)return null;
 const headingTag=wind?'　·　保向 '+heading(n.hold):'';
 const tag=inBay?'渔船的口信':'航次日志 · 赤炉港';
 const note=reading(n);
 const message=q=>({q,title:tag+headingTag,detail:inBay?(n.passage.logged?noteLine+'　':'')+(here&&!n.legMiles?'':note==='白鲸湾外锚地'?note:'距白鲸湾 '+note):''});
 if(inBay&&!wind&&!n.passage.logged&&here)return message(say('start','打鱼的老许在湾外瞧见几只箱子。从锚地朝东南偏东走，约零点七海里。','lock','B','保持 114°'));
 if(far&&!n.passage.pin){
  return message(say('paper',carried(c)?'麦子没泡坏！去赤炉港卖吧。':'赤炉港的旧货单在这儿。',logTab?'map':'letter',logTab?'M':'','航次日志','happy'));
 }
 if(inBay&&!wind&&here)return message(say('compass','','lock','B','保持 114°'));
 if(here)return message(say('weighed',inBay?'打鱼的老许说，离这儿就零点七海里。我去船头看看。':'盐滩那头有人劫船。路上要是看见黑旗，咱们早点拿主意。','anchor','Z',n.lines?'解缆起锚':'起锚'));
 if(n.anchor==='weigh'&&n.gear)return message(say('weigh','','','','起锚中'));
 if(n.anchor==='drop')return null;
 if(!n.gear&&Math.abs(l.speed)<.5)return message(say('setSail','','ahead','W',more));
 if(inBay){
  const report=searchStatus(n);
  if(report.past)return message(say('past','过了老许说的零点七海里了。','map','M','海图','calm'));
  if(report.near)return message(say('search','','view','V','船首'));
  if(!wind)return message(say('estimate','','sight','R','测位'));
  return message(say('log','','rate','T','加速'));
 }
 const run=dist(chartOrigin(n),n.passage.pin);
 if(run<2100)return message(say('landfall','','sight','R','测位'));
 if(!wind)return message(say('retake','','sight','R','测位'));
 if(v.rate===1&&n.gear)return message(say('passage','','rate','T','加速'));
 return null;
}
