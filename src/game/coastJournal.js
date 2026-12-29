// A page belongs to the voyage that witnessed it. The journal keeps the
// original wording even if the corresponding company entry rolls off.
import {recordCrossing,shoreReport,visibleMark,coastalKey} from './world/story.js';
import {regionAt,regions} from './world/coasts.js';
import {entry} from './company.js';

export const titles={
 sack:'麦袋上的袖子',rim:'黑崖的三道白线',cut:'双黄旗下的旧梯',
 forge:'柳婶的吊钩',empty:'夜班的空饭桶',horn:'轧机歇了一声',south:'海洞那头的天光',
 east:'石头里的船环',copper:'铜管里的字条',medicine:'半张工牌',rescued:'盐阶来船',home:'没量过的深处',
 bargeTip:'西口的饭驳'
};
function writePage(c,key,text){
 const page={key,text,day:c.day};
 (c.cruise.coastNotes??=[]).push(page);
 entry(c,titles[key],text,'见闻');
 return page;
}
export function noticeCoast(c,view){
 const text=recordCrossing(c,view);
 return text?writePage(c,c.cruise.coastBook.last,text):null;
}
export function recordBargeTip(c){
 const n=c?.cruise;
 if(!n||n.exerciseFront||n.practiceShift!=null||n.coastBook?.bargeTip)return null;
 // A dockside rumour must leave the last story beat and the voyage's hail alone.
 const text='船家说，西口认三道白痕间的旧梯，天暗看一对黄灯。离梯一海里上下，见它在东南，再往北偏西约 8 度、近 5 海里那片找冒热气的青白棚。隔远了可不准，顶风别硬拐，看不清就等等。'+
  (n.survey?.lights?.[0]?'咱认得归帆灯。绕开灯岛，从塔往东北量，两海里左右。':'');
 (n.coastBook??={}).bargeTip=true;
 return writePage(c,'bargeTip',text);
}
export function validCoast(n){
 const b=n.coastBook,notes=n.coastNotes;
 if(b!=null&&(typeof b!=='object'||Array.isArray(b)||
    !Object.entries(b).every(([k,v])=>k==='last'?typeof v==='string'&&Object.hasOwn(titles,v)&&b[v]===true:
       Object.hasOwn(titles,k)&&v===true)))return false;
 // Early world saves kept the discovery bits but did not write dated pages.
 if(notes==null)return true;
 return Array.isArray(notes)&&notes.length<=Object.keys(titles).length&&
  notes.every(p=>p&&typeof p.key==='string'&&Object.hasOwn(titles,p.key)&&b?.[p.key]===true&&
  Number.isInteger(p.day)&&p.day>0&&typeof p.text==='string'&&p.text.trim().length>0&&p.text.length<200)&&
  new Set(notes.map(q=>q.key)).size===notes.length;
}
export function seaward(c,weather=''){
 const n=c.cruise;
 if(!n?.underway){
  const region=regions[c.at];
  return {region,detail:region.work+'。'+region.ship+'。'};
 }
 const region=regionAt(n.fleet[0]);
 const known=c.visited?.includes(region.id)||n.passage?.coasts?.includes(region.id)||region.id===c.at;
 return {region:known?region:{name:'未识'},detail:shoreReport(c,weather)};
}

// SeaView.screen uses the most recently drawn frame. A Q/E glance can
// reveal the mark off the beam without turning the ship or plotting a fix.
function lookout(v){
 const {view,convoy,n}=v,ship=n.fleet[0];
 const chart=v.mode==='chart';
 const bearing=chart&&Number.isFinite(view?.yaw)?view.yaw-Math.PI:ship.h+(v.gaze??v.look??0);
 const sight={weather:convoy?.weather,cloud:convoy?.cloud,bearing,tilt:v.elevation??v.tilt};
 if(view?.screen&&view.width>0&&view.height>0){
  sight.halfWidth=Math.PI*.5;
  sight.inFrame=(p,y)=>{
   if(view.cameraMoving)return false;
   const q=view.screen(p.x,y,p.z);
   return q.visible&&q.x>=0&&q.x<=view.width&&q.y>=0&&q.y<=view.height;
  };
 }
 return sight;
}

export function glimpse(v){
 const n=v.n;
 if(v.drill||!v.c||!n?.underway||v.c.cruise!==n||n.report||n.job||n.approach||v.panel||v.paused||v.photo||v.instrument)return;
 if(v.coastVoyage!==n){
  v.coastVoyage=n;v.snippets=[];v.listenAt=0;
 }
 if(n.time<v.listenAt)return;
 v.listenAt=n.time+1;
 const page=noticeCoast(v.c,lookout(v));
 if(page){
  v.snippets.push({...page});
  v.refresh=0;
 }
}
export function passingRemark(v,clear){
 const waiting=v.snippets;
 if(!waiting?.length||v.coastVoyage!==v.c?.cruise||v.coastVoyage!==v.n)return null;
 const item=waiting[0];
 if(!clear){
  // A warning can pre-empt a line already spoken. Do not start it over
  // when the bridge falls quiet, but keep an unheard line in the queue.
  if(item.until!=null)waiting.shift();
  return null;
 }
 if(item.until==null){
  // A hail may have kept the apprentice quiet until the mark was astern.
  // Leave the page in the book without calling attention to an empty sea.
  if(coastalKey(item.key)&&!visibleMark(v.c,item.key,lookout(v))){waiting.shift();return null}
  item.until=v.clock+7;
 }
 if(v.clock>=item.until){waiting.shift();return null}
 return {id:'shore-'+item.key,text:item.text,mood:'calm'};
}
