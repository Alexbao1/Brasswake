// Speech belongs to the crew. Only a separate prompt names a key or a menu.
// The lookout reads the real voyage. No "next" click can clear a task.
import {lookingForCrates,unknownFurnace,fisher,trader} from './openingPassage.js';
import {learnPhase} from './sailLesson.js';
import {firstLesson} from './battleRules.js';
import {activeGuide,gathered,carried,emptyArrival,firstRoute,bayRun} from './journey.js';
import {lights} from './lights.js';
import {nameOf} from './atlas.js';
import {HULLS} from './hulls.js';
import {typeName} from './shipNames.js';
import {helmKeys,driveOf} from './propulsion.js';

const line=(id,text,mood='warm',cue)=>({id,text,mood,cue});
const point=(target,key,label)=>({target,key,label});
const notice=label=>point('','',label);
export const openingMemory=c=>c.story?.at==='burial'&&!c.story.done&&!c.story.index;
const flag=c=>c.ships.find(q=>q.id===c.fleet[0]);
export const sailingWing=c=>c.fleet.slice(1).some(id=>{
 const v=c.ships.find(s=>s.id===id);
 return v&&driveOf(v)==='sail';
});

function arrive(n,key,stopped,stop,tie,lift){
 const cargo=key==='c0',port=key==='p1',speed=Math.abs(n.fleet[0].speed);
 if(!cargo&&!port)return null;
 if(stopped)return cargo?
  line('lift','','happy',point('contact:c0','F',lift||'放艇打捞')):
  line('dock','','happy',point('contact:p1','F',tie?'带缆靠泊':'接驳进港'));
 if(n.anchor==='drop'||n.anchor==='down')return line('settle','','calm',notice('待停稳'));
 if(n.anchor!=='up')return null;
 if(n.gear)return line('slow','','urgent',point('stop','X',stop));
 if(speed>1.65)return line('coast','','urgent',notice('抛锚 ≤ 3.2 节'));
 return line('drop','','warm',point('anchor','Z','抛锚'));
}
export function mateAtSea(c,{target,near,auto,still,anchor,headwind,range,coast=0,urgent,turn=0,tie=false,rate=1,lift}){
 const n=c.cruise;
 if(!activeGuide(c)||c.trips||urgent||n.report||n.approach||n.home!==0)return null;
 const p=n.fleet[0],drive=p.drive||driveOf(flag(c)),sail=drive==='sail';
 const {more,stop}=helmKeys(drive);
 if(p.warp||Math.abs(p.warpSpeed||0)>.02)return null;
 if(bayRun(c)){
  if(n.job||auto)return null;
  if(near==='e0')return c.tide.lifted?line('bayChase','那艘快船又靠近了！我把日志藏进舱里去。','urgent'):null;
  if(c.tide.lifted)return near==='p0'?line('bayHome','我去拿缆绳。咱们把日志带回来了！','happy'):null;
  if(near==='c0')return arrive(n,near,still,stop,tie,lift);
  return null;
 }
 if(n.job){
  if(n.job.kind==='lift'&&n.job.id===0)return line('lifting','我去搭把手。你先别开船啊！','happy',notice(n.job.label==='人力划艇'?'等小艇回来':'等货上船'));
  return null;
 }
 if(near==='e0')return line('rival','黑旗 · 实战','urgent',
  notice(firstLesson(c,0)?'F 带指引开战 · H 按航向接战':'F 接战'));
 if(!auto&&anchor!=='weigh'&&(near==='c0'||near==='p1'))return arrive(n,near,still,stop,tie,lift);
 if(!['c0','e0','p1'].includes(target))return null;
 if(auto)return null;
 const moreCue=point('ahead','W',more);
 if(anchor==='weigh')return n.gear?
  line('weigh','','warm',notice('起锚中')):
  line('ready','','warm',moreCue);
 if(anchor==='drop')return null;
 if(anchor==='down'){
  if(target==='c0'&&n.sailed<15)return line('start','船长，起锚吧！港口外头漂着几只箱子，咱们去瞧瞧？','warm',point('anchor','Z',n.lines?'解缆起锚':'起锚'));
  if(target==='e0'&&gathered(c))return line('aboard',carried(c)?'是麦子！还好，袋子里头没湿。':'都搬上来了。咱们走吧？','happy',point('anchor','Z','起锚'));
  if(target==='p1'&&n.won.includes(0))return line('won','他们走了。你呢？没伤着吧？','calm',point('anchor','Z','起锚'));
  return line('away','这边都收拾好了。随时能走。','warm',point('anchor','Z','起锚'));
 }
 if(!n.gear&&Math.abs(p.speed)<.23){
  if(headwind&&sail)return line('irons','顶风。','calm',point('ahead','W','展帆 · K 换舷'));
  if(headwind)return line('waitWing','后面的帆船落下了。','calm',point('ahead','W',more+' · K 换舷'));
  return line('ready','','warm',moreCue);
 }
 if(headwind||p.towing||n.gear<0)return null;
 if(target==='c0'){
  // Stop *inside* the launch radius (84 m). Short coasts used to leave
  // small vessels stuck just out of reach while we kept telling them to furl.
  const inside=range<=68+coast;
  if(n.gear&&inside&&Math.abs(turn)<45)return line('furl','就是那几只！别冲过头了。','urgent',point('stop','X',stop));
  if(!n.gear&&inside)return line('coast','','urgent',notice('抛锚 ≤ 3.2 节'));
  if(!n.gear&&Math.abs(p.speed)<1)return line('short','','warm',moreCue);
  if(Math.abs(turn)>7&&n.hold==null)return turn<0?
   line('left','左边，看见了吗？','warm',point('port','A','左舵')):
   line('right','右边，看见了吗？','warm',point('starboard','D','右舵'));
  if(n.gear===1&&range>265&&n.sailed>20)return line('speed','','warm',moreCue);
  return line('turn','','happy',notice('A / D 转舵'));
 }
 if(target==='e0'&&n.passage)return line('black','有黑旗。','calm');
 if(target==='e0')return line('choice','盐滩那边有海盗。要绕开吗？','calm');
 if(target==='p1'&&range>2100&&n.hold==null&&Math.abs(turn)<8)return line('course','','warm',point('lock','B','保向'));
 return null;
}

export const justPaid=c=>!bayRun(c)&&c.at===1&&!c.cruise?.underway&&c.cruise?.receipt?.day===c.day?c.cruise.receipt:null;
// A two-turn exchange on the same spread. Read the current manifest, log
// and discovery dates, not a random joke, a quest reward or a new save flag.
function ledgerChat(c,r,peek){
 const n=c.cruise;
 if(r)return peek?
  line('again','你也数数？……别在这儿！桌子底下那条缝，刚好能掉进去一枚。','happy'):
  line('paid','我数了两遍。那枚蹦到桌子底下的也找回来了。','happy');
 if(n?.job?.kind==='lift')return peek?
  line('ink','先空着呢。货没上船，我哪知道捞着多少呀。'):
  line('tally','我先把格子画好。等会儿你报数，我来记。');
 const grain=carried(c);
 if(grain)return peek?
  line('grain','麦子一共 '+grain+' 箱。你再对一遍？我刚才数到一半打了个喷嚏。','happy'):
  line('counting','我在数麦子。你先别说话啊……哎呀。','happy');
 const tower=lights.find(t=>n?.survey?.lights?.[t.number]===c.day);
 if(tower)return peek?
  line('sketch','这是「'+tower.name+'」。旁边那一小撇是你。你往前站点儿，我给你补两条腿。','happy'):
  line('pencil','没写，在画呢。你可别笑。','happy');
 if(c.memories?.[0]?.day===c.day)return peek?
  line('roll','喏，最后一行是我。刚才点了两遍，每回都少一个，吓死我了。','calm'):
  line('names','把名字抄一遍。刚才那么乱，我得挨个儿问问。','calm');
 const goods=Object.keys(c.cargo).find(k=>c.cargo[k].q>0);
 if(goods)return peek?
  line('manifest',nameOf(goods)+'，'+c.cargo[goods].q+' 箱。旁边那团黑的你别管，我跟这支笔有点过节。','happy'):
  line('list','在抄货单呢。手借我一下，替我按住这页。');
 if(c.trips||n?.receipt)return peek?
  line('patch','这趟又添了一页。再厚点儿，我那条线就不够长啦。','happy'):
  line('seam','在补书脊。你看，线还是上回补衣服剩的。');
 return peek?
  line('peek','喏。这里本来写的是你的名字。刚想起来，得添上「船长」两个字。','happy'):
  line('chat','记账呀。哎，先别翻，墨还没干！','happy');
}
export function mateOnPaper(c,topic=''){
 const n=c.cruise,r=justPaid(c),v=flag(c),s=HULLS[v.type];
 if(bayRun(c)&&!['ship','wind'].includes(topic)&&!(topic==='fleet'&&c.fleet.length>1)){
  const t=c.tide;
  if(topic==='chat'||topic==='peek')return topic==='peek'?
   line('bayInk','你看，这两个歪歪扭扭的小方块，就是断桥剩下的柱子。','happy'):
   line('baySketch','我在画断桥。爹以前跑这条水道，闭着眼都能把它画出来。');
  if(t.paid)return c.story.done?line('bayRest','今天不赶路了吧？我还想看看湾里那些老地方。','happy'):
   line('bayBill','我在爹的日志里翻出半张收据。陪我去栈桥问问许叔，好吗？');
  if(t.lifted)return t.sight?line('baySeen','灯的位置我画下来了。走吧，回白鲸湾。','calm'):
   line('bayPosts','爹画的两根桥柱几乎叠在一起。咱们从箱边望过去，哪盏灯后面是这样？');
  return line('bayFather','爹上个月运粮碰了礁。他说灯挪过地方。要是找回日志，就能拿他画的灯位对一对了。');
 }
 if(topic==='chat'||topic==='peek')return ledgerChat(c,r,topic==='peek');
 if(topic==='ship')return line('belong','「'+v.name+'」……咱们的'+typeName(s)+'。');
 if(topic==='wind'){
  const drive=driveOf(v);
  if(drive==='sail')return line('wind',n?.underway?'我把账页压住了。上回一阵风就吹走了两页。':'港里的旗子倒没怎么动。');
  const reply={paddle:'刚把账簿晾干，那轮子又溅了我一身！',screw:'底下那阵嗡嗡声，听久了还挺催人睡的。',twin:'两边的声音不一样。我闭着眼也分得出来。',living:'它一摆尾，我这笔就歪。你看。',vector:'上回靠岸，桌上的墨瓶差点滚进我怀里。'};
  return line('engine',reply[drive]||'还在习惯呢。');
 }
 if(topic==='memory'&&openingMemory(c))return line('memory','……嗯。你说吧，我在听。','calm');
 if(topic==='fleet'&&c.fleet.length>1)return line('fleet','我点过名了，咱们这一队共 '+c.fleet.length+' 艘。');
 if(r)return line('receipt',r.source==='contract'?'这 '+r.n+' 箱的钱收到了。你看，我记在这儿了。':'钱数好了。来，收好！我把这笔记在这儿。','happy');
 if(!n?.underway&&c.at===1){
  const lost=emptyArrival(c);
  if(lost==='recover')return line('missed','白鲸湾外还漂着几只箱子。咱们回去捞吗？');
  if(lost)return line('empty','船舱空着呢。要不要带点本地的货去下一站？');
  if(!n?.receipt)return line('arrival',carried(c)?'有人来问麦子怎么卖。先听听他肯出多少？':'我去市集转转，你来吗？');
 }
 if(learnPhase(c)==='wind')return line('paperWind','这只纸船是我爹教我折的。');
 if(n?.underway&&n.hold!=null&&!n.job&&!n.report&&!n.approach&&!n.receipt&&
    (lookingForCrates(c)||n.passage?.pin&&unknownFurnace(c))){
  if(n.anchor==='down'&&!n.gear)return line('held','方向记好了，锚还在水里。');
  if(n.anchor==='up'&&n.gear>0)return line('heldSea','我去船头望着。','calm');
 }
 if(lookingForCrates(c)&&!n.job&&!n.report)return line('fisher','打鱼的老许说，湾外往东南偏东漂着几只货箱。方向我记下了。','warm',notice(fisher));
 if(n?.passage&&!n.job&&!n.report&&!n.passage.pin&&firstRoute(c)==='c0')
  return line('crates','要捞那几只箱子吗？我去拿绳子。','happy');
 if(unknownFurnace(c)&&!n.job&&!n.report&&!n.receipt)return line('invoice','得过海峡才能到赤炉港。快到时找两面黄旗，货单我夹进航次日志了。','warm',notice(trader));
 if(!n?.underway)return line('port','你去看船吧，我在这儿等你。走的时候叫我一声。');
 if(n.report)return line('report','嘘，听听上头喊什么。','calm');
 if(n.job?.kind==='lift')return line('boat','我先把这页空着，等货上来再数。');
 if(n.job?.kind==='lines')return line('lines','他们还在系缆。等会儿再下船吧。');
 if(c.trips||n?.receipt)return line('later',n?.anchor==='down'?'你趁这会儿歇歇吧。要是又想起什么，我就在这儿。':'我在看咱们走过的地方。你要不要也瞧瞧？');
 if(n?.respite?.[0]&&!n.won.includes(0))return line('return','吓死我了。你看看船怎么样，还能开吗？','calm');

 if(gathered(c))return line('loaded',carried(c)?'这几袋麦子送到赤炉港，应该能卖个好价钱。':'我把甲板腾出来了。咱们往哪儿走？');
 return line('friends','怎么了，船长？……哎，你还真应啊。','happy');
}
