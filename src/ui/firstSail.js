import {esc} from '../math.js';
import {btn,keycap as key,ico} from './kit.js';
import {mirrorDiagram,bearingDiagram,tackDiagram} from './lessonFigures.js';
import {sightError,inTolerance} from '../game/sextant.js';
import {likenessOf} from './marinerArt.js';
import {TACTICS,STANDING,captainOf} from '../game/captains.js';
import {flagState} from '../game/seaOrders.js';
import {searchStatus} from '../game/openingPassage.js';
import {learnPhase,anchorLesson,tackTrial,watchLesson,offsetError,safeToTeach,closeWind,suggestReentry,salvageStep,passByCrates} from '../game/sailLesson.js';
import {postPartner,placePartner,bypassLesson,takeOnPartner,hailSalvors} from '../game/firstRun.js';
import {nearBayStory} from './firstWatch.js';

const button=(cmd,label,kind='')=>btn('nav:mentor:'+cmd,label,kind+' sml');
// A highlighted key in the watch card doubles as a mouse control. Keep
// the real deck controls and their spotlight selectors unambiguous.
const press=(code,label,cmd)=>button('do-'+cmd,key(code)+' '+label,'aqua');
const active=(v,p)=>p&&!v.drill&&!v.n.report&&!v.foot&&safeToTeach(v);
const returned=c=>nearBayStory(c)&&(c.tide.lifted||c.tide.paid);
export const guidingToCrates=v=>!!(!returned(v.c)&&v.c.firstRun&&v.c.firstRun.crew==='away'&&v.n.guide&&
 ['cruise','lift'].includes(v.c.firstRun.lesson)&&v.n.route==='c0'&&!v.n.path.length&&safeToTeach(v));
function phase(v){
 if(v.review)return 'wind';
 if(!v.c?.firstRun)return '';
 const p=learnPhase(v.c);
 if(nearBayStory(v.c)&&(p==='hail'||returned(v.c)&&v.c.firstRun.crew==='away'))return '';
 return p;
}
const tag=(title,action='',body='',target='')=>({title,body,action,target});
const dialogue=(title,speaker,words,action,target='')=>({...tag(title,action,'',target),speaker,words});
const practice=(v)=>{
 const t=v.practice??=tackTrial();
 const choices=button('left',key('A')+'左转')+button('right',key('D')+'右转');
 if(t.done)return tag('换舷完成',button('continue',v.review?'收起练习':'收起纸船','primary'),tackDiagram(t));
 if(t.first)return tag('纸船',button('tack',key('K')+'换舷','primary'),tackDiagram(t));
 return tag('纸船',choices,tackDiagram(t));
};

function sightCard(v){
 const q=v.instrument;
 if(!q){
  const action=press('B','保持 114°','lock')+press('R','试测船位','sight');
  return nearBayStory(v.c)?
   dialogue('白布箱','小满','我爹的日志裹着白布。许叔说，箱子在锚地东南偏东，约零点七海里。',action,'[data-act="nav:lock"]'):
   dialogue('白鲸湾','方小满 · 记账学徒','老许瞧见木箱了。锚地东南偏东，约零点七海里。',action,'[data-act="nav:lock"]');
 }
 if(q.fix){
  if(!q.slip?.fisher)return tag('船位已记',q.slip?press('Enter','保向','adoptGlass'):press('R','收起','foldGlass'));
  const diff=offsetError(q);
  if(diff===0)return tag('方位吻合',press('Enter','保向','adoptGlass'),'','[data-act="nav:adoptGlass"]');
  return tag('校向',press(diff>0?'↑':'↓',diff>0?'右调':'左调',diff>0?'trimGlass/up':'trimGlass/down'),bearingDiagram(q),'#glassCourse');
 }

 const target=q.kind==='sun'?'太阳':q.kind==='star'?'北辰':q.kind==='moon'?'月亮':'灯火';
 if(q.inspect)return q.ready?tag(target,press('R','对齐','sight'),'','#readGlass'):
  tag(target,key('拖动')+'　'+key('方向键'));
 const delta=sightError(q.line,q.index),ok=inTolerance(delta);
 if(ok&&q.ready)return tag('已对齐',press('R','记数','sight'),mirrorDiagram(q),'#readGlass');
 return tag('海平线',q.ready?press(delta>0?'↓':'↑',delta>0?'下调':'上调',delta>0?'trimGlass/down':'trimGlass/up'):'稳定中',mirrorDiagram(q),'#glassIndex');
}

function atSea(v,p){
 const {c,n,lead:l}=v;
 if(p==='letter'||p==='sight')return sightCard(v);
 if(p==='wind')return practice(v);
 const anchor=()=>tag('离港',press('Z','起锚','anchor'),'','[data-act="nav:anchor"]');
 const sail=()=>tag('起航',press('W','展帆一挡','ahead'),'','[data-act="nav:ahead"]');
 if(p==='weigh')return anchor();
 if(p==='sail')return n.anchor==='weigh'?tag('起锚中'):sail();
 if(p==='cruise'){
  if(n.path.length||v.instrument)return null;
  if(n.anchor==='weigh'||n.anchor==='drop')return tag(n.anchor==='weigh'?'起锚中':'抛锚中');
  if(n.anchor==='down')return anchor();
  if(!n.gear)return sail();
  if(closeWind(v))return tag('顶风',press('K','换舷','tack'));
  const where=searchStatus(n),crate=nearBayStory(c)?'白布箱':'木箱';
  if(where.past)return tag('已过搜索区',press('M','海图','map'));
  if(where.near)return tag(crate,press('O','望远镜','spy'));
  if(n.hold==null)return tag(crate,key('A')+key('D')+' 转舵　'+key('B')+' 保向');
  if(n.gear===1)return tag(crate,press('W','再展一挡','ahead'),'','[data-act="nav:ahead"]');
  return tag('寻找'+crate);
 }
 if(p!=='lift'||n.path.length||v.instrument)return null;
 switch(salvageStep(n,v.goal())){
  case 'working':return tag(n.job.label,Math.ceil(n.job.total-n.job.elapsed)+' 秒');
  case 'chain':return tag('锚机作业');
  case 'lift':return tag('靠妥',press('F','打捞','use'),'','#actionAtSea [data-act^="nav:contact:"]');
  case 'weigh':return tag('距离过远',press('Z','起锚','anchor'));
  case 'anchor':return tag('打捞',press('Z','抛锚','anchor'),'','[data-act="nav:anchor"]');
  case 'stop':return tag('打捞',press('X','全收帆','stop'),'','[data-act="nav:stop"]');
  case 'coast':return tag('滑行中',(Math.abs(l.speed)*1.944).toFixed(1)+' 节');
  case 'ahead':return tag('靠近木箱',press('W','展帆','ahead'));
  case 'reef':return {...tag('木箱在望',press('S','收一挡','astern'),'','[data-act="nav:astern"]'),askReef:n.gear===2};
  case 'watch':{
   const side=passByCrates(n,v.goal(),v.sightings?.fog);
   const look=press('H','观察','bearing');
   if(side==='alongside')return {...tag('接近木箱',
     v.reefReceipt&&n.gear===1?'<strong class="reefCheck" role="status">✓　一档帆</strong>':''),watchingReef:true};
   if(side==='past')return tag('木箱在船尾',look+'　'+key('A')+key('D')+' 转舵');
   if(side==='left'||side==='right'){
    const right=side==='right',hand=right?'右':'左';
    return tag('木箱在'+hand+'舷',press(right?'D':'A',hand+'舵',right?'starboard':'port')+look);
   }
   return tag('搜索木箱',press('O','望远镜','spy'));
  }
  default:return null;
 }
}

const adjacent=[[30,'左前'],[31,'正前'],[32,'右前'],[39,'左舷'],[40,'你'],[41,'右舷'],[48,'左后'],[49,'正后'],[50,'右后']];
function crewCard(v,p){
 const {c,n}=v;
 if(p==='hail'){
  const first=c.ships.find(b=>b.id===1);
  const line=!n.collected.includes(0)&&!n.cacheRest?.[0]?'我是梅芙。等你们捞完，这一船粮都快发芽啦！让我来？我有绞盘。':first.type==='winch'?'你那吊臂稳！往后搭个伙？大件你吊，散货我捞。':'船长，搭个伙？我船上有绞盘。下回绳子扔过来，我帮你拉。';
  return dialogue('打捞队来船','梅芙',line,button('join','入队','primary'));
 }
 if(p==='post')return tag('梅芙 · 遇敌分工',STANDING.map(k=>btn('nav:mentor:'+k,TACTICS[k].short,'sml')).join(''));
 if(p==='place'){
  const squares=adjacent.map(([cell,name])=>cell===40?'<strong>▲<br>你</strong>':button('cell'+cell,name)).join('');
  return tag('梅芙 · 船位','','<div class="practiceGrid">'+squares+'</div>');
 }
 const slot=adjacent.find(([cell])=>cell===n.custom?.[c.firstRun.ship])?.[1];
 if(p==='hoist')return tag('梅芙 · '+(slot||'船位'),btn('nav:form:custom',ico('flag',17)+' 升旗','primary sml'),'','#navForm');
 if(p==='reply'){
  const flag=flagState(n);
  return flag?.execute?tag('梅芙已回旗',press('C','落旗执行','lower'),'','#seaSignal [data-act="nav:lower"]'):
   tag('梅芙 · '+(slot||'船位'),'回旗　'+Math.ceil(flag?.left||0)+' 秒');
 }
 return null;
}

export function teachNow(v){
 if(!v.c.firstRun||v.drill)return;
 watchLesson(v);
 const host=document.getElementById('firstSail'),root=document.getElementById('voyage');
 if(!host||!root)return;
 const p=phase(v),visible=active(v,p);
 const q=visible&&(crewCard(v,p)||atSea(v,p));
 v.reefPrompt=!!q?.askReef;
 if(!q?.watchingReef||v.n.gear!==1)v.reefReceipt=false;
 const last=v.lessonTarget;
 if(last&&(!q||q.target!==v.targetSelector||!last.isConnected)){last.classList.remove('firstTarget');v.lessonTarget=null}
 v.teaching=!!q;root.classList.toggle('beingTaught',v.teaching);
  const activeStep=q?p:'';
  if(root.dataset.lesson!==activeStep)root.dataset.lesson=activeStep;
 root.classList.toggle('oneHull',v.n.fleet.length===1);
 if(!q){host.hidden=true;return}
 host.hidden=false;
 host.dataset.step=p;
 if(q.target){
  const focus=root.querySelector(q.target);
  if(focus&&focus!==v.lessonTarget){
   v.lessonTarget?.classList.remove('firstTarget');focus.classList.add('firstTarget');
   v.lessonTarget=focus;v.targetSelector=q.target;
  }
 }
 const face=q.speaker==='梅芙'?likenessOf(captainOf('maeve')):'<i class="mateFace face-warm" aria-hidden="true"></i>';
 const end=v.review?'退出':p==='hail'?'入队并跳过':['post','place','hoist','reply'].includes(p)?'跳过编队':'跳过';
 const html=`<header><b>${esc(q.title)}</b><button data-act="nav:mentor:skip">${end}</button></header>
  ${q.words?`<div class="mateTalk">${face}<div><b>${q.speaker}</b><p>${esc(q.words)}</p></div></div>`:''}
  ${q.body}${q.action?'<footer>'+q.action+'</footer>':''}`;
 if(host._shown!==html){host.innerHTML=html;host._shown=html}
}

function join(v){
 const ship=takeOnPartner(v.c);
 if(!ship)return false;
 v.joinShip(ship);v.a.audio.play('ship',.86);
 return true;
}

export function meetCrew(v,before=false){
 if(v.drill||nearBayStory(v.c)||!hailSalvors(v.c,before))return false;
 v.resetInput();v.rate=1;v.paused=false;v.a.audio.play('hail',.73);
 if(v.instrument)v.action('foldGlass');
 if(v.scope)v.action('spy');
 v.refresh=0;v.a.persist();
 return true;
}

export function runLesson(v,cmd){
 if(!v.c.firstRun||v.drill||v.n.report)return;
 const {c,a,n}=v,p=phase(v),f=c.firstRun;
 if(cmd?.startsWith('do-')){
  if(!active(v,p))return;
  const cue=crewCard(v,p)||atSea(v,p);
  if(!cue?.action?.includes('data-act="nav:mentor:'+cmd+'"'))return;
  const [action,param]=cmd.slice(3).split('/');
  v.action(action,param);return;
 }
 if(cmd==='again'){
  if(v.panel)v.toggle('');
  if(v.instrument)v.action('foldGlass');
  if(v.scope)v.action('spy');
  const next=suggestReentry(c);
  if(!next||!safeToTeach(v)||v.review||!['done','away'].includes(f.crew)){a.say('暂不可用');return}
  v.resetInput();v.practice=null;
  if(next==='review'){
   // Tabletop practice is local to the view. Preserve the voyage's
   // guidance preference, time multiplier, crew and orders on exit.
   v.review=true;v.beforeReview=v.paused;v.paused=true;
  }else{
   v.rate=1;n.guide=true;f.lesson=next;
  }
 }else if(cmd==='skip'){
  v.practice=null;
  if(v.review){v.review=false;v.paused=v.beforeReview}
  else{
   if(p==='hail')join(v);
   if(v.instrument)v.action('foldGlass');
   if(p==='reply'&&n.signal?.form==='custom')v.action('recall');
   bypassLesson(c);n.guide=false;

  }
 }else if(p==='wind'){
  if(cmd==='continue'){
   if(!v.practice?.done)return;
   v.practice=null;v.resetInput();
   if(v.review){v.review=false;v.paused=v.beforeReview}
   else f.lesson='weigh';
  }else if(['left','right','tack'].includes(cmd)){
   v.practice=tackTrial(v.practice,cmd);
   a.audio.play(v.practice.done?'seal':'order',.53);
   v.refresh=0;teachNow(v);return;
  }
 }else if(cmd==='join'&&p==='hail')join(v);
 else if(p==='post'&&postPartner(c,cmd))a.audio.play('seal');
 else if(p==='place'&&cmd?.startsWith('cell')&&placePartner(c,Number(cmd.slice(4))))a.audio.play('order');
 v.refresh=0;a.persist();teachNow(v);
}

export function lessonKeys(v,e){
 const p=phase(v);
 if(!active(v,p)||!anchorLesson(p))return false;
 const k=e.code;
 let cmd;
 if(p==='wind')cmd=({KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',KeyK:'tack'})[k];
 if(k==='Enter'||k==='NumpadEnter')cmd=p==='wind'&&v.practice?.done?'continue':p==='hail'?'join':'';
 if(cmd){
  e.preventDefault();if(!e.repeat||cmd==='left'||cmd==='right')runLesson(v,cmd);return true;
 }
 if(['KeyA','KeyD','ArrowLeft','ArrowRight','Period','Comma'].includes(k)){
  e.preventDefault();return true;
 }
 return false;
}

// Only the short, safe part at anchor takes over movement keys. Pausing,
// reading, looking around, leaving the lesson and closing the glass always work.
export function blockedDuringLesson(v,action,param){
 const p=phase(v);
 if(!active(v,p)||!anchorLesson(p))return false;
 if(v.review&&action==='pause'){
  runLesson(v,'skip');return true;
 }
 if(['rate','mentor','pause','view','bearing','horn','foldGlass','book','spy','photo','console','light','map','fleet','close'].includes(action))return false;
 if(v.instrument&&p==='sight'||v.instrument&&p==='letter'){
  if(action==='adoptGlass'&&offsetError(v.instrument)!==0){
   const wrong=document.getElementById('glassCourse');
   wrong?.animate?.([{color:'#ffbc83',transform:'translateY(-2px)'},{color:'#fff0c5',transform:'translateY(0px)'}],{duration:290});
   teachNow(v);return true;
  }
  if(['sight','lookGlass','nextGlass','trimGlass','glassPen','adoptGlass'].includes(action))return false;
 }
 if(['letter','sight'].includes(p)&&(action==='sight'||action==='lock'&&!v.instrument&&v.n.anchor==='down'))return false;
 if(p==='wind'&&['port','starboard','tack'].includes(action)){
  runLesson(v,action==='port'?'left':action==='starboard'?'right':'tack');return true;
 }
 if(p==='weigh'&&action==='anchor')return false;
 if(p==='sail'&&v.n.anchor==='up'&&(action==='ahead'||(action==='telegraph'||action==='lever')&&Number(param)>0))return false;
 if(p==='hoist'&&action==='form'&&param==='custom')return false;
 if(p==='hoist'&&action==='cycle'){v.action('form','custom');return true}
 if(p==='reply'&&['lower','cycle','recall'].includes(action))return false;
 const card=document.getElementById('firstSail');
 if(card&&!v.a.options.reduced)card.animate?.([{transform:'translateX(-4px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:210});
 return true;
}

export function lessonLocksHelm(v){
 const p=phase(v);
 return active(v,p)&&anchorLesson(p);
}
