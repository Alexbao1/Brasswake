import {dist,xy,direction} from '../math.js';
import {mealSite,mealTime,mealReach,mealNews} from './mealSite.js';
import {clear,raiders,patrolAt} from './pilotage.js';
import {sightRange} from './survey.js';
import {poorVisibility,waterWeather} from './weather.js';

export function sightBarge(n,fog){
 const lead=n.fleet[0],reach=fog?500:1550;
 if(Math.abs(lead.x-mealSite.x)>reach||Math.abs(lead.z-mealSite.z)>reach||dist(lead,mealSite)>reach)return false;
 // The barge itself is solid, so look at its near face.
 return clear(lead,xy(mealSite,mealSite.r+2,0,direction(mealSite,lead)),0);
}
export function serviceable(c){
 const n=c.cruise;
 return !!(n?.underway&&!c.encounter&&!c.battle&&!n.report&&!n.mess?.packed&&n.anchor==='down'&&
  Math.abs(n.fleet[0].speed)<.25&&dist(n.fleet[0],mealSite)<=mealReach&&sightBarge(n,false));
}
export function requestMeal(c){
 const n=c.cruise;
 if(n?.mess?.packed)return '水桶都满了，饭也领过了。';
 if(!n?.underway||dist(n.fleet[0],mealSite)>mealReach)return '离得太远，小艇还够不着。';
 if(n.job)return '甲板上还忙着呢。';
 if(!serviceable(c))return '先抛锚，等船停稳。';
 delete n.patch;
 n.job={kind:'barge',id:0,elapsed:0,total:mealTime};
 return '';
}

// There are 26.96 km of open water between the nets and the anchorage.
// Model the mail boat's travel time (~9 m/s), not another visible ship.
// Capture a real observation every six sea minutes. An old save or skipped
// battle interval can't reconstruct a message from today's patrol orders.
const interval=360;
export const mailTime=3000;
const retention=Math.ceil(mailTime/interval)+1;
export function watchNets(c){
 const n=c.cruise,log=n.netWatch;
 if(n.time<(log?.at(-1)?.at??0)+interval||n.exerciseFront||n.practiceShift!=null)return;
 const net=raiders[0];
 let news='unknown';
 if(!poorVisibility(waterWeather(net,n.time,c.day).zone?.kind)){
  const ship=patrolAt(n,net);
  news=!(n.respite[0]>c.day)&&dist(net,ship)<=sightRange(false)&&clear(net,ship,2)?'active':'quiet';
 }
 const book=n.netWatch??=[];
 book.push({at:n.time,news});
 if(book.length>retention)book.shift();
}
export function netReport(c){
 const n=c.cruise,book=n.netWatch;
 if(book)for(let i=book.length-1;i>=0;i--){
  const age=n.time-book[i].at;
  if(age>=mailTime)return age<mailTime+interval?book[i].news:'unknown';
 }
 return 'unknown';
}
export function acceptMeal(c){
 const n=c.cruise,job=n.job;
 if(job?.kind!=='barge'||job.elapsed<mealTime||!serviceable(c))return false;
 const book=n.mess??={};
 book.packed=true;book.visits=(book.visits||0)+1;
 book.news=netReport(c);
 book.day=c.day;book.at=n.time;book.seen=true;
 if(n.route===mealSite.key)n.route='';
 return true;
}
export function checkMeals(c){
 const n=c.cruise,m=n.mess,j=n.job,book=n.netWatch;
 if(book!==undefined&&(n.v!==2||!Array.isArray(book)||book.length>retention||
  !book.every((q,i)=>q&&Number.isFinite(q.at)&&q.at>=interval+(i?book[i-1].at:0)&&
   q.at<=n.time&&mealNews.includes(q.news))))return false;
 if(j?.kind==='barge'&&(!n.underway||j.id!==0||j.total!==mealTime||m?.packed||
  dist(n.fleet?.[0]||{},mealSite)>mealReach||Math.abs(n.fleet?.[0]?.speed)>=.25))return false;
 if(m===undefined)return true;
 if(!m||typeof m!=='object'||Array.isArray(m)||n.v!==2)return false;
 if(['seen','tip','packed','hailed'].some(k=>m[k]!==undefined&&typeof m[k]!=='boolean'))return false;
 if(m.visits===undefined)return !m.packed&&m.news===undefined&&m.at===undefined&&m.day===undefined;
 return Number.isSafeInteger(m.visits)&&m.visits>=1&&Number.isSafeInteger(m.day)&&m.day>=1&&m.day<=c.day&&
  Number.isFinite(m.at)&&m.at>=0&&m.at<=n.time&&m.seen===true&&mealNews.includes(m.news)&&
  (!m.packed||n.underway&&n.home===c.at);
}
