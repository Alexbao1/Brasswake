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
  return {title:'日志找到了',detail:'',q:say(id,'爹画了两根断桥柱。从箱子这儿看，哪盏灯后面只看得见一根？','','','也可直接返航','calm')};
 }
 if(!n.passage||c.firstRun?.lesson==='skip'||n.survey?.finds.includes(0)||
    near&&near.key!=='p0'||goal&&goal.key!=='c0')return null;
 const hint=q=>({title:'白鲸湾 · 白布箱',detail:'',q});
 if(n.anchor==='down'&&!n.legMiles){
  return n.hold==null?hint(say('start','许叔说，箱子在锚地东南偏东，约零点七海里。我去找那块白布。','lock','B','保持 114°')):
   hint(say('weighed','船头对准了。咱们起锚吧。','anchor','Z','起锚'));
 }
 if(n.anchor==='up'&&!n.gear&&Math.abs(l.speed)<.5)
  return hint(say('setSail','先让船动起来，舵才管用。','ahead','W',helmKeys(l.drive).more));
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
  return message(say('paper',carried(c)?(here&&n.legMiles>650&&(!n.lastFix||n.lastFix.at<n.time-100)?'麦子能去赤炉港卖。旧货单从白鲸湾算起，咱们已经离了锚地，先按 R 测位会准些。':'麦子没泡坏！运去赤炉港卖吧。货单在日志里。'):'去赤炉港看看吗？货单夹在日志里，翻到背面。',logTab?'map':'letter',logTab?'M':'','航次日志','happy'));
 }
 if(inBay&&!wind&&here)return message(say('compass','航向我记下了。让舵手稳住船头，咱们找箱子。','lock','B','保持 114°'));
 if(here)return message(say('weighed',inBay?'打鱼的老许说，离这儿就零点七海里。我去船头看看。':'盐滩那头有人劫船。路上要是看见黑旗，咱们早点拿主意。','anchor','Z',n.lines?'解缆起锚':'起锚'));
 if(n.anchor==='weigh'&&n.gear)return message(say('weigh','听见没？锚链还在响。','','','起锚中'));
 if(n.anchor==='drop')return null;
 if(!n.gear&&Math.abs(l.speed)<.5)return message(say('setSail','先让船动起来，舵才管用。','ahead','W',more));
 if(inBay){
  const report=searchStatus(n);
  if(report.past)return message(say('past','走过头了吧？打鱼的老许是在白鲸湾外零点七海里看见的。','map','M','海图','calm'));
  if(report.near)return message(say('search','差不多就是这片水了。我去看左边，你看右边。','view','V','船首'));
  if(!wind)return message(say('estimate','渔船捎来的口信我还留着。要再量一回吗？','sight','R','测位'));
  return message(say('log','白鲸湾的浮标已经在后头了。走到零点七海里，咱们就四下瞧瞧。','rate','T','加速'));
 }
 const run=dist(chartOrigin(n),n.passage.pin);
 if(run<2100)return message(say('landfall','按图已经快到了。没见着港灯的话，咱们再量一回。','sight','R','测位'));
 if(!wind)return message(say('retake','你掌舵，我把货单压在这儿。等你空出手，咱们再对一遍。','sight','R','测位'));
 if(v.rate===1&&n.gear)return message(say('passage','要走好一阵子呢。看见帆影或是天气变了，我叫你。','rate','T','加速'));
 return null;
}
