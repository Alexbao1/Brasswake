import {entry,earn} from './company.js';
import {baySites} from './world/baySites.js';
import {meridianChapter} from './meridianChapter.js';

export const tideCareer=c=>c?.story?.pack===meridianChapter.id;
export const bayRun=c=>tideCareer(c)&&!!c.tide&&!c.tide.paid;
export const hasLog=c=>!!c?.tide?.lifted;
export const returnLog=c=>bayRun(c)&&hasLog(c);
export const bayHunt=n=>!!n?.passage?.bay&&Number.isFinite(n.passage.haul);
// The observation lens and the actual buoys always use the same chart.
export const lights=Object.freeze(Object.fromEntries(baySites
 .filter(({key})=>key==='white'||key==='yellow')
 .map(({key,x,z})=>[key,Object.freeze({x,z})])));
export const findLog='白鲸湾 · 寻回航海日志';
export const backWithLog='回白鲸湾 · 把日志交给小满';
export const historicalResult=bell=>!bell?'unseen':bell.saved?'saved':'lost';
export function startTide(c,bell){
 if(!tideCareer(c)||c.tide)return false;
 const outcome=historicalResult(bell),r=c.story;
 r.flags[outcome]=true;
 if(bell?.nets>0)r.flags.net=true;
 c.tide={v:1,outcome,lifted:false,paid:false,sites:[],solved:[],sight:'',duel:'',courier:false};
 entry(c,'西堤 · 断钟夜',({saved:'「满仓」载着幼鲸离开了西堤。',lost:'「满仓」没能回旗。',unseen:'钟声停在了退潮前。'})[outcome],'往事');
 return true;
}
// n.passage is a permanent part of the voyage. It also carries the pilot's
// notes and recognised coasts, so never replace it on a later departure.
export function startBayPassage(c){
 if(!tideCareer(c)||!c.tide||!c.cruise)return;
 const n=c.cruise,p=n.passage??={};
 n.plotByHand=true;
 p.bay=bayRun(c);
 if(!p.bay)delete p.haul;
}
export function liftLog(c,id,count){
 if(id!==0||!bayRun(c)||hasLog(c)||!Number.isInteger(count)||count<=0)return false;
 const n=c.cruise;if(!n?.passage?.bay)return false;
 // 1.9 also marked sightings on the outward leg. Only a pursuit with
 // the log aboard counts as an escape on landing.
 delete c.tide.sawChaser;
 c.tide.lifted=true;n.passage.haul=n.time;
 const r=c.story;
 if(!(r.clues??=[]).includes('bell'))r.clues.push('bell');
 entry(c,'箱盖下的油布包','小满父亲的航海日志找到了。夹页上画着两根重叠的桥柱。','航行');
 return true;
}
export function seeCalf(c){
 if(!tideCareer(c)||(c.story.clues??=[]).includes('skin'))return false;
 c.story.clues.push('skin');entry(c,'金边的白膜','海上落了一片蜕下来的鲸膜。贴着水面一抖，里面全是气泡。','见闻');return true;
}
// Aim at the light itself. Correcting a guess before filing is allowed.
export function compareLights(c,choice){
 if(!returnLog(c)||!Object.hasOwn(lights,choice))return false;
 const r=c.story,t=c.tide;
 if(t.sight===choice||t.sight==='white')return false;
 t.sight=choice;
 delete r.flags.verified;delete r.flags.wrong;
 r.flags[choice==='white'?'verified':'wrong']=true;
 if(choice==='white'&&!r.clues.includes('sight'))r.clues.push('sight');
 return true;
}
export function logSkirmish(c,duel){
 if(!returnLog(c)||!['beat','evaded','lost'].includes(duel))return;
 c.tide.duel=duel;
 delete c.story.flags.beat;delete c.story.flags.evaded;
 if(duel!=='lost')c.story.flags[duel]=true;
}
export function landTide(c,id){
 if(!tideCareer(c)||!c.tide||c.cruise?.underway||c.at!==id)return 0;
 const n=c.cruise,t=c.tide;
 if(id===0&&returnLog(c)){
  if(!t.duel&&t.sawChaser)logSkirmish(c,'evaded');
  t.paid=true;c.story.flags.box=true;
  if(n?.passage){n.passage.bay=false;delete n.passage.haul}
  if(n){n.guide=false;n.route='';if(n.pursuit)delete n.pursuit[0];if(n.patrolPhase)delete n.patrolPhase[0];
   if(n.survey?.reports)delete n.survey.reports[0]}
  const fee=t.sight==='white'?460:340;
  earn(c,fee,'白鲸湾 · 捞回日志'+(fee>340?'与复核引灯':''),'委托');
  entry(c,'白鲸湾 · 交还日志','饭棚结清 '+fee+' 银铢。小满从湿纸底下抽出了半张收据。','委托');
  return fee;
 }
 if(t.paid&&c.story.done&&!t.courier&&id===1&&n?.home===0){
  t.courier=true;
  earn(c,2400,'白鲸湾至赤炉港 · 送达水道公文','委托');
  entry(c,'赤炉港 · 跑完第一趟远洋','回执盖着铸工会的钢印。两千四百银铢，一枚没少。','委托');return 2400;
 }
 return 0;
}
export function validTide(c){
 if(!tideCareer(c))return c.tide==null;
 const t=c.tide,r=c.story,p=c.cruise?.passage;
 const keys=a=>Array.isArray(a)&&a.length<=baySites.length&&new Set(a).size===a.length&&a.every(x=>baySites.some(s=>s.key===x));
 return !!t&&t.v===1&&['saved','lost','unseen'].includes(t.outcome)&&r.flags?.[t.outcome]===true&&
  [t.lifted,t.paid,t.courier].every(x=>typeof x==='boolean')&&(!t.paid||t.lifted)&&!!r.flags.box===t.paid&&
  (!t.courier||t.paid)&&(!r.done||t.paid)&&['','white','yellow'].includes(t.sight)&&['','beat','lost','evaded'].includes(t.duel)&&
  (t.sawChaser===undefined||typeof t.sawChaser==='boolean')&&(t.bounty===undefined||typeof t.bounty==='boolean')&&
  (!t.sight||t.lifted)&&!!r.flags.verified===(t.sight==='white')&&!!r.flags.wrong===(t.sight==='yellow')&&
  keys(t.sites)&&keys(t.solved)&&t.solved.every(k=>t.sites.includes(k))&&
  (p?.bay==null||typeof p.bay==='boolean'&&p.bay===!t.paid)&&
  (p?.haul==null||p.bay&&t.lifted&&Number.isFinite(p.haul)&&p.haul>=0&&p.haul<=c.cruise.time+1e-5);
}
