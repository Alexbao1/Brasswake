import {angle,direction,dist,D} from '../math.js';
import {baySites} from './world/baySites.js';
import {clear} from './pilotage.js';
import {poorVisibility} from './weather.js';
import {sightRange} from './survey.js';
import {compareLights,returnLog,seeCalf} from './firstTide.js';
import {entry} from './company.js';
import {skyPosition} from './reckoning.js';

const chart=new Map(baySites.map(s=>[s.key,s]));
const pier=chart.get('white'),clock={x:9760,z:8384};
const lamps=['white','yellow'];
function visible(v,s){
 const reach=Math.min(s.reach,sightRange(poorVisibility(v.weather)));
 return Math.abs(v.lead.x-s.x)<=reach&&Math.abs(v.lead.z-s.z)<=reach&&dist(v.lead,s)<=reach&&clear(v.lead,s,1);
}
export function scanCoves(v){
 const {c,n}=v,t=c.tide;
 if(v.drill||!t?.sites||!n.underway||c.battle||n.time<(v.coveScan??0))return;
 v.coveScan=n.time+.38;
 for(const s of baySites){
  if(t.sites.includes(s.key)||!visible(v,s))continue;
  t.sites.push(s.key);
  // The bearings are not the answer. Both lights go in the notebook
  // without their names interrupting the final approach to the cargo.
  if(!lamps.includes(s.key))v.bayNotice=s.name+'　·　记入发现册';
 }
}
export function calfWitness(c,q){
 if(!c.tide||c.tide.paid||!q||q.distance>=225||!['breathe','glide'].includes(q.phase)||!seeCalf(c))return '';
 return '小满　「看它背上那道金边！上回修气囊，师傅用的就是它蜕的皮。」';
}
export function compareReady(v){
 const {n,c,lead}=v;
 return !!(returnLog(c)&&n.anchor==='down'&&!n.job&&!n.report&&!c.battle&&
   dist(lead,{x:1186,z:552})<=150&&lamps.every(k=>c.tide.sites.includes(k)&&visible(v,chart.get(k))));
}
export function fileLight(v,which){
 if(!compareReady(v)||!lamps.includes(which)||!compareLights(v.c,which))return false;
 const t=v.c.tide;
 if(which==='white'&&!t.solved.includes(which))t.solved.push(which);
 return true;
}
// Bearings are from the eye of the same vessel, including when it drifted
// away from the original anchor. The two silhouettes converge in transit.
export function pierBearings(p){
 return [65,135].map(d=>direction(p,{x:pier.x+Math.cos(pier.h)*d,z:pier.z+Math.sin(pier.h)*d}));
}
const stories={
 station:['收取水深单','图驿的木匣里有张潮刻表。纸背上有人写着，敲过半潮钟，盐船才肯开门。'],
 belfry:['鸣号应钟','第三声回音从水下传来。原来海底还有一口钟。'],
 arch:['对照桥眼','铁梁、石钟和水底的铜钉刚好在一条线上。往海心去的那截路，还在桥底下。'],
 dome:['校对星孔','北辰穿过屋脊的小孔，在铜盘上留了一个光点。旧钟没走，星星还会来对时。'],
 blow:['记下喷潮','潮水先吸进岩缝，八九秒又喷出来。红帆底下那行字是「听水，别追」。'],
 wreck:['下艇拓船名','铜字被蛎壳盖住了一半。小满拿炭末一拓，纸上现出「西堤校钟艇」。'],
 veil:['捡一片金膜','膜上密密麻麻都是空泡。补过的角上还压着风信台的印记。'],
 salt:['换盐票','盐工用两张旧盐票换了你的水深单抄本。票上印着鲸衣架的花纹。']
};
const ranges={station:115,belfry:275,arch:252,dome:180,blow:290,wreck:114,veil:115,salt:130};
export function coveOffer(v){
 const {c,n,lead}=v,t=c.tide;
 if(!t||!n.underway||v.drill||c.battle||n.job||n.report||n.path?.length||n.approach)return null;
 if(compareReady(v)&&t.sight!=='white')return {key:'lights',label:'比对两盏灯'};
 for(const key of t.sites){
  if(!Object.hasOwn(stories,key)||t.solved.includes(key))continue;
  const s=chart.get(key),range=dist(lead,s);
  if(range>ranges[key]||!visible(v,s))continue;
  let hint='';
  if(key==='arch'){
   const d=angle(direction(lead,clock)-direction(lead,s));
   if(Math.abs(d)>3.6*D||range<70)hint='从断桥西南面看过去，让钟架落在两截铁梁之间。';
  }else if(key==='dome'){
   const sky=skyPosition(n,lead,v.cloud);
   if(!sky.night||sky.star?.masked||poorVisibility(v.weather))hint='等天黑，屋顶那个孔正对着北辰。';
  }else if(key==='blow'){
   const age=n.time%8.4;
   if(age>3.3||age<.35)hint='还没冒水呢。等白水冲过礁顶再记。';
  }else if(key==='salt'&&!t.solved.includes('station'))hint='盐工要看红檐图驿的水深单。';
  else if(key!=='belfry'&&(n.anchor!=='down'||Math.abs(lead.speed)>.42))hint='把船停稳，抛下锚。';
  return {key,label:stories[key][0],hint};
 }
 return null;
}
export function coveAct(v,key){
 const q=coveOffer(v);
 if(q?.key!==key||key==='lights')return null;
 if(q.hint)return {hint:q.hint};
 const t=v.c.tide,s=chart.get(key),body=stories[key][1];
 t.solved.push(key);
 if(key==='veil')seeCalf(v.c);
 v.c.lore++;
 entry(v.c,s.name,body,'见闻');
 return {body};
}
