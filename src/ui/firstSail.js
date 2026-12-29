import {esc,heading} from '../math.js';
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
const tag=(title,words,action,body='',target='',speaker='小满',mood='warm')=>({title,words,body,action,target,speaker,mood});
const practice=(v)=>{
 const t=v.practice??=tackTrial();
 const choices=button('left',key('A')+'左转')+button('right',key('D')+'右转');
 if(t.done)return tag('迎风走之字','瞧，风从正前方吹来，咱们照样能绕着往前走。',button('continue',v.review?'收起练习':'收起纸船','primary'),tackDiagram(t),'','小满','happy');
 if(t.first)return tag('换舷','趁船还有劲儿，让船头迎着风转过去。等帆在另一边鼓起来，咱们就换好舷了。',button('tack',key('K')+'换舷','primary'),tackDiagram(t));
 return tag('先拿纸船试试',t.drive?'帆刚鼓起来。再朝这边转一点，试试看！':'船还没起锚。你转转我这只纸船，看帆什么时候鼓起来。',choices,tackDiagram(t));
};

function sightCard(v){
 const q=v.instrument;
 if(!q&&nearBayStory(v.c))return tag('找白布箱','咱们找的是装着我爹日志的箱子。许叔说，往东南偏东走约零点七海里，找那块白布。',press('B','保持 114°','lock')+press('R','试测船位','sight'),'','[data-act="nav:lock"]');
 if(!q)return tag('白鲸湾外的木箱','我叫小满，跟船记账的。打鱼的老许瞧见几只木箱，往东南偏东漂了。离锚地约零点七海里。',press('B','让舵手保持 114°','lock')+press('R','试测船位','sight'),'','[data-act="nav:lock"]','方小满 · 记账学徒');
 if(q.fix){
  if(!q.slip?.fisher)return tag('记下船位','我把角度和时间记在一块儿，回头好核对船位。',q.slip?press('Enter','保持这个方向','adoptGlass'):press('R','收起','foldGlass'));
  const diff=offsetError(q);
  const note=diff===0?'起锚以后，舵手会让船头朝 '+heading(q.slip.course+q.trim)+'。风和水流都能把船推偏，记得抬头看看。':'青针是交给舵手的方向。照咱们刚才算的方向调回来吧。';
  return tag('把方向交给舵手',note,diff===0?press('Enter','设定航向','adoptGlass'):press(diff>0?'↑':'↓',diff>0?'往右拨':'往左拨',diff>0?'trimGlass/up':'trimGlass/down'),bearingDiagram(q),diff===0?'[data-act="nav:adoptGlass"]':'#glassCourse');
 }

 const target=q.kind==='sun'?'太阳':q.kind==='star'?'北辰':q.kind==='moon'?'月亮':'灯火';
 if(q.inspect)return q.ready?tag('套住了','别怕跟丢，右边的镜片里还能看见它。',press('R','带到海平线','sight'),'','#readGlass'):
  tag('找'+target,'金箭头指的那边就是'+target+'。瞧见了就用圆圈套住它。',key('左键拖动')+'　或用方向键');
 const delta=sightError(q.line,q.index),ok=inTolerance(delta);
 if(ok&&q.ready)return tag('对准了','就这儿！角度和时间我一起记。',press('R','记下船位','sight'),mirrorDiagram(q),'#readGlass','小满','happy');
 return tag('对准海平线','等光点贴住那条横线，我就能记下'+target+'的高度了。',q.ready?press(delta>0?'↓':'↑',delta>0?'把光点往下移':'把光点往上移',delta>0?'trimGlass/down':'trimGlass/up'):'等镜子稳下来',mirrorDiagram(q),'#glassIndex');
}

function atSea(v,p){
 const {c,n,lead:l}=v;
 if(p==='letter'||p==='sight')return sightCard(v);
 if(p==='wind')return practice(v);
 if(p==='weigh')return tag('起锚','纸船我收好了。你来起锚吧。',press('Z','起锚','anchor'),'','[data-act="nav:anchor"]');
 if(p==='sail'){
  if(n.anchor==='weigh')return tag('收锚链','锚还在水里，帆先别放。','等锚收好');
  return tag('展帆','先放一点帆。等船动起来，舵就管用了。',press('W','展帆一挡','ahead'),'','[data-act="nav:ahead"]');
 }
 if(p==='cruise'){
  if(n.path.length||v.instrument)return null;
  if(n.anchor==='weigh'||n.anchor==='drop')return tag('收放锚链','等锚机停下来。','稍等片刻');
  if(n.anchor==='down')return tag('再出发','锚还没收呢。',press('Z','起锚','anchor'),'','[data-act="nav:anchor"]');
  if(!n.gear)return tag('帆还收着','先放一挡帆，看看风从哪边来。',press('W','展帆','ahead'),'','[data-act="nav:ahead"]');
  if(closeWind(v))return tag('帆在抖','帆布在抖，船也越来越慢。风正对着船头，得斜着走。',press('K','换舷','tack'));
  const where=searchStatus(n);
  if(nearBayStory(c)){
   if(where.past)return tag('回头找找','从锚地算才零点七海里。咱们是不是开过头了？',press('M','看海图','map'));
   if(where.near)return tag('找白布','我看左边。你帮我瞧瞧右边有没有白布？',press('O','望远镜　拖动环视','spy'));
  }
  if(where.past)return tag('回头找找','老许说离锚地才零点七海里。咱们怕是开过头了。',press('M','看海图','map'));
  if(where.near)return tag('找木箱','我盯着左边。你用望远镜找找右边？',press('O','望远镜　拖动环视','spy'));
  if(n.hold==null)return tag('掌舵','你来掌舵吧。对准了就交给舵手。想自己开，动一下舵就行。',key('A')+key('D')+' 转舵　'+key('B')+' 保向');
  if(n.gear===1)return tag('再展一挡','前面还远，帆再放开些吧。我看着箱子。',press('W','再展一挡','ahead'),'','[data-act="nav:ahead"]');
  if(v.rate===1&&n.legMiles<250)return tag('朝 '+heading(n.hold)+' 走','舵手只管方向。海流能把咱们推偏，看见木箱就喊我。',press('Space',v.paused?'继续':'暂停','pause'));
  return tag('找木箱','从锚地算起，零点七海里。我去船头盯着。',press('V','或滚轮换视角','view')+press('N','纸笔','book'));
 }
 if(p!=='lift'||n.path.length||v.instrument)return null;
 switch(salvageStep(n,v.goal())){
  case 'working':return tag('打捞中',nearBayStory(c)?'绳子绷紧了……我来搭把手！':'你歇会儿，我来数箱子。',n.job.label+'　'+Math.ceil(n.job.total-n.job.elapsed)+' 秒');
  case 'chain':return tag('稳住','等锚链停了再动。','等船停稳');
  case 'lift':return tag('木箱靠过来了',v.c.ships.find(b=>b.id===v.c.fleet[0])?.type==='winch'?'把吊钩放下去，我来扶绳。':'我去放小艇。等我把绳拴上，咱们一块儿拉！',press('F','捞货','use'),'','#actionAtSea [data-act^="nav:contact:"]','小满','happy');
  case 'weigh':return tag('还差一小段','还够不着。收了锚再往前挪一点。',press('Z','起锚','anchor'));
  case 'anchor':return tag('抛锚','够近了，抛锚吧。',press('Z','抛锚','anchor'),'','[data-act="nav:anchor"]');
  case 'stop':return tag('收帆','够得着了！快收帆，咱们还要往前滑一截。',press('X','全收帆','stop'),'','[data-act="nav:stop"]','小满','urgent');
  case 'coast':return tag('等船慢下来','先让船滑一段。靠近了，慢到三节左右再抛锚。','看航速　'+(Math.abs(l.speed)*1.944).toFixed(1)+' 节');
  case 'ahead':return tag('还得靠近','还差一点。放一挡帆，慢慢靠过去。',press('W','展一点帆','ahead'));
  case 'reef':{
   const onCourse=n.hold!=null&&passByCrates(n,v.goal(),v.sightings?.fog)==='alongside';
   const tip=onCourse?'咱们正对着箱子。先收一挡，舵别动。':'先收一挡，慢点靠过去。';
   return {...tag('看到木箱了',n.gear===2?tip:'太快了！先收一挡，别冲过头。',press('S','收一挡','astern'),'','[data-act="nav:astern"]'),askReef:n.gear===2};
  }
  case 'watch':{
   const side=passByCrates(n,v.goal(),v.sightings?.fog);
   const look=press('H','观察','bearing');
   if(side==='alongside')return {...tag('慢慢靠近',n.hold!=null?'照这个方向走就行。我去拿绳子，等我喊你收帆。':'先稳住船头。等我喊你再收帆。',
     v.reefReceipt&&n.gear===1?'<strong class="reefCheck" role="status">✓　一档帆</strong>':''),watchingReef:true};
   if(side==='past')return tag('开过头了','木箱落在船尾了。咱们绕回来，慢点儿。',look+'　'+key('A')+key('D')+' 转舵');
   if(side==='left'||side==='right'){
    const right=side==='right',hand=right?'右':'左';
    return tag('快错过了','木箱在'+hand+'边。往'+hand+'打一点舵就松手，看看船头。',press(right?'D':'A',hand+'舵',right?'starboard':'port')+look);
   }
   return tag('找找木箱','我这儿看不清了。你拿镜子瞧瞧？',press('O','望远镜','spy'));
  }
  default:return null;
 }
}

const adjacent=[[30,'左前'],[31,'正前'],[32,'右前'],[39,'左舷'],[40,'你'],[41,'右舷'],[48,'左后'],[49,'正后'],[50,'右后']];
function crewCard(v,p){
 const {c,n}=v,ship=c.ships.find(b=>b.id===c.firstRun.ship);
 if(p==='hail'){
  const first=c.ships.find(b=>b.id===1);
  const line=!n.collected.includes(0)&&!n.cacheRest?.[0]?'我是梅芙。等你们捞完，这一船粮都快发芽啦！让我来？我有绞盘。':first.type==='winch'?'你那吊臂稳！往后搭个伙？大件你吊，散货我捞。':'船长，搭个伙？我船上有绞盘。下回绳子扔过来，我帮你拉。';
  return tag('打捞队来船',line,button('join','好，来排船位','primary'),'','','梅芙 · 湾岸打捞队');
 }
 if(p==='post')return tag('遇敌分工','「'+ship.name+'」我来开。碰上劫船的，我护着你、冲上去拦，还是守在后头？',
  STANDING.map(k=>btn('nav:mentor:'+k,TACTICS[k].short,'sml',TACTICS[k].desc)).join(''),'','','梅芙 · 小船船长');
 if(p==='place'){
  const squares=adjacent.map(([cell,name])=>cell===40?'<strong>▲<br>你</strong>':button('cell'+cell,name)).join('');
  return tag('给梅芙选船位','你在正中间。我这条小船，跟你哪边？','点一个空位','<div class="practiceGrid">'+squares+'</div>','','梅芙');
 }
 const slot=adjacent.find(([cell])=>cell===n.custom?.[c.firstRun.ship])?.[1];
 if(p==='hoist')return tag('升旗传令','隔着水她听不见。咱们升旗，请她去'+(slot||'选的船位')+'。',btn('nav:form:custom',ico('flag',17)+' 升旗 · 自定阵形','primary sml'),'','#navForm');
 if(p==='reply'){
  const flag=flagState(n);
  return flag?.execute?tag('梅芙回旗了','她回旗了！咱们一落旗，她就知道该去'+(slot||'新船位')+'了。',press('C','落旗执行','lower'),'','#seaSignal [data-act="nav:lower"]','小满','happy'):
   tag('等梅芙回旗','船位传过去了。等她答应再落旗。',(slot||'新船位')+'　·　等回旗　'+Math.ceil(flag?.left||0)+' 秒');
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
 const face=q.speaker.startsWith('梅芙')?likenessOf(captainOf('maeve')):'<i class="mateFace face-'+q.mood+'" aria-hidden="true"></i>';
 const end=v.review?'收起练习':p==='hail'?'入队并跳过教学':p==='post'||p==='place'||p==='hoist'||p==='reply'?'跳过编队':'跳过教学';
 const html=`<header><b>${q.title}</b><button data-act="nav:mentor:skip">${end}</button></header>
  <div class="mateTalk">${face}<div><b>${q.speaker}</b><p>${esc(q.words)}</p></div></div>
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
  if(!next||!safeToTeach(v)||v.review||!['done','away'].includes(f.crew)){a.say('现在腾不开手，等会儿再试。');return}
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
   bypassLesson(c);n.guide=false;v.helmGreeting=null;
   a.say('想再练，按 L 翻首航手记。');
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
