// Speech belongs to the crew. Only a separate prompt names a key or a menu.
// The lookout reads the real voyage. No "next" click can clear a task.
import {lookingForCrates,unknownFurnace,fisher,trader} from './openingPassage.js';
import {learnPhase} from './sailLesson.js';
import {firstLesson} from './battleRules.js';
import {activeGuide,gathered,carried,emptyArrival,firstRoute,bayRun} from './journey.js';
import {lights} from './lights.js';
import {nameOf} from './atlas.js';
import {shipSize} from './shipSize.js';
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
const underway=drive=>({
 sail:'先少挂点帆，出了港再说。',paddle:'先慢点转，别溅我一身水！',twin:'先慢点开。这两根桨轴劲儿可大了。',
 screw:'先慢点开。等水从舵上过，船头才转得动。',living:'轻点儿。它甩一下尾巴就能游出去好远。',vector:'轻轻推一下就够了。'
}[drive]||'先慢点开，出了港再提速。');
const aboutToLift={
 '绞盘打捞':'船稳了。你看，绞盘上的绳子都备好了。',
 '吊臂起货':'好，船稳了。让他们把吊钩放下去吧！',
 '抛钩打捞':'船稳了。瞧，钩子都对准了！'
};
function arrive(n,key,stopped,stop,tie,lift){
 const cargo=key==='c0',port=key==='p1',speed=Math.abs(n.fleet[0].speed);
 if(!cargo&&!port)return null;
 if(stopped)return cargo?
  line('lift',aboutToLift[lift]||'好，船稳了。让他们放小艇吧！','happy',point('contact:c0','F',lift||'放艇打捞')):
  line('dock',tie?'缆桩就在手边，快把绳子递过去！':'接咱们的小船到了。走吧！','happy',point('contact:p1','F',tie?'带缆靠泊':'接驳进港'));
 if(n.anchor==='drop'||n.anchor==='down')return line('settle','再等一下，船还在晃。','calm',notice('等船停稳'));
 if(n.anchor!=='up')return null;
 if(n.gear)return line('slow',cargo?'够近了，就停这儿吧。':'到港了，咱们就在这儿等接驳船吧。','urgent',point('stop','X',stop));
 if(speed>1.65)return line('coast','先别抛锚，还太快了！','urgent',notice('等航速降到 3.2 节'));
 return line('drop','行了，现在就能下锚。','warm',point('anchor','Z','抛锚'));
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
 if(near==='e0')return line('rival','黑旗！要绕就趁现在。挨上一炮，修船可得花钱呢！','urgent',
  notice(firstLesson(c,0)?'F 带指引开战 · H 按航向接战':'转舵避开，或按 F 接战'));
 if(!auto&&anchor!=='weigh'&&(near==='c0'||near==='p1'))return arrive(n,near,still,stop,tie,lift);
 if(!['c0','e0','p1'].includes(target))return null;
 if(auto){
  if(target==='p1'&&range>2100&&rate===1)return line('travel','我替你盯着海面。有船靠近，我就叫你。','warm',notice('留意风向'));
  if(target==='c0'&&range>100)return line('pilot','让领航员带咱们过去吧。快到了我喊你。','warm',notice('随时按 A 或 D 接手'));
  return null;
 }
 const moreCue=point('ahead','W',more);
 if(anchor==='weigh')return n.gear?
  line('weigh','等锚上来。','warm',notice('正在起锚')):
  line('ready',underway(drive),'warm',moreCue);
 if(anchor==='drop')return null;
 if(anchor==='down'){
  if(target==='c0'&&n.sailed<15)return line('start','船长，起锚吧！港口外头漂着几只箱子，咱们去瞧瞧？','warm',point('anchor','Z',n.lines?'解缆起锚':'起锚'));
  if(target==='e0'&&gathered(c))return line('aboard',carried(c)?'是麦子！还好，袋子里头没湿。':'都搬上来了。咱们走吧？','happy',point('anchor','Z','起锚，或绕行赤炉港'));
  if(target==='p1'&&n.won.includes(0))return line('won','他们走了。你呢？没伤着吧？','calm',point('anchor','Z','起锚，去赤炉港'));
  return line('away','这边都收拾好了。随时能走。','warm',point('anchor','Z','起锚'));
 }
 if(!n.gear&&Math.abs(p.speed)<.23){
  if(headwind&&sail)return line('irons','风冲着船头来呢。咱们得斜着走。','calm',point('ahead','W','先展一档帆，再按 K 换舷'));
  if(headwind)return line('waitWing','后面还有帆船呢。咱们斜着走，等他们跟上。','calm',point('ahead','W',more+'，再按 K 换舷'));
  return line('ready',n.sailed<15?underway(drive):sail?'风来了，把帆挂上吧。':'慢慢往前开吧。','warm',moreCue);
 }
 if(headwind||p.towing||n.gear<0)return null;
 if(target==='c0'){
  // Stop *inside* the launch radius (84 m). Short coasts used to leave
  // small vessels stuck just out of reach while we kept telling them to furl.
  const inside=range<=68+coast;
  if(n.gear&&inside&&Math.abs(turn)<45)return line('furl','就是那几只！别冲过头了。','urgent',point('stop','X',stop));
  if(!n.gear&&inside)return line('coast','先别抛锚，还太快了！','urgent',notice('等船靠近，慢到 3.2 节'));
  if(!n.gear&&Math.abs(p.speed)<1)return line('short','还差一点。再往前挪挪。','warm',moreCue);
  if(Math.abs(turn)>7&&n.hold==null)return turn<0?
   line('left','左边，看见了吗？','warm',point('port','A','向左转，松手回舵')):
   line('right','右边，看见了吗？','warm',point('starboard','D','向右转，松手回舵'));
  if(n.gear===1&&range>265&&n.sailed>20)return line('speed',sail?'这会儿风不错，还能多放点帆。':'这段水面宽，能再快点。','warm',moreCue);
  return line('turn','对，就朝这儿开。偏了我告诉你。','happy',notice('用 A 和 D 微调方向'));
 }
 if(target==='e0'&&n.passage)return line('black','左看右看都像是黑旗。再近些，他们也该看见咱们了。','calm',notice('留意帆影，提早决定是否转舵'));
 if(target==='e0')return line('choice','听说盐滩那边有海盗。咱们要绕开吗？','calm',notice('靠近侦察，或选「绕行赤炉港」'));
 if(target==='p1'&&range>2100&&n.hold==null&&Math.abs(turn)<8)return line('course','船头对准了。还得看着点，海流会把咱们带偏。','warm',notice('按 B 保持现在的航向'));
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
 if(topic==='ship'){
  const title='船厂管这一种叫「'+typeName(s)+'」。咱们这艘叫「'+v.name+'」。';
  return line('belong',title+(shipSize(s)==='小型'?'小船灵，别一下把舵打满了。':shipSize(s)==='大型'?'这么大的船，要停可得趁早。':'松开舵还要转一会儿，记得早点松手。'));
 }
 if(topic==='wind'){
  const drive=driveOf(v);
  if(drive!=='sail'){
   const k=helmKeys(drive);
   const tips={paddle:'两边轮子分开转。你把船停稳，试试一边往前转，一边往后转。',screw:'就这一根桨。想掉头，得先让船动起来。',twin:'两根桨轴各转各的。停稳了再转舵，船头也能转过去。',living:'看它的尾巴。游得再慢，它也能拐弯。停下可就不行啦。',vector:'这船能横着走。下回靠岸，你慢慢往旁边挪就行。'};
   const mixed=sailingWing(c);
   return line('engine',tips[drive]+(mixed?'可别把帆船落下了。':''),'warm',
    notice('W '+k.more+'　S '+k.less+'　X '+k.stop+(drive==='vector'?'　Shift + A 或 D 横移':drive==='paddle'||drive==='twin'?'　停稳后 A 或 D 原地转向':'')+(mixed?'　队里有帆船时，逆风按 K 换舷':'')));
  }
  return line('wind','瞧，风正冲着船头，帆都瘪了。咱们斜着走，等目标到了另一边，再拐回去。','warm',notice('P 看帆形　W 展帆　K 换舷'));
 }
 if(topic==='memory'&&openingMemory(c))return line('memory','……嗯。你说吧，我在听。','calm');
 if(topic==='fleet'&&c.fleet.length>1)return line('fleet','旗子升起来，等他们也升了旗，咱们再落旗。你可别抢着拐弯，给人家留点地方。','warm',
  notice(n?.underway?'C 选旗号　等全队回旗，再按 C 落旗':'港里选「航行阵位」摆船，出海后按 C 发旗号'));
 if(r)return line('receipt',r.source==='contract'?'这 '+r.n+' 箱的钱收到了。你看，我记在这儿了。':'钱数好了。来，收好！我把这笔记在这儿。','happy');
 if(!n?.underway&&c.at===1){
  const lost=emptyArrival(c);
  if(lost==='recover')return line('missed','白鲸湾外还漂着几只箱子。咱们回去捞吗？');
  if(lost)return line('empty','船舱空着呢。要不要带点本地的货去下一站？');
  if(!n?.receipt)return line('arrival',carried(c)?'有人来问麦子怎么卖。先听听他肯出多少？':'我去市集转转，你来吗？');
 }
 if(learnPhase(c)==='wind')return line('paperWind','先让纸船吃到风。咱们的船还锚着呢。','warm',notice('A / D 转纸船，K 换舷'));
 if(n?.underway&&n.hold!=null&&!n.job&&!n.report&&!n.approach&&!n.receipt&&
    (lookingForCrates(c)||n.passage?.pin&&unknownFurnace(c))){
  if(n.anchor==='down'&&!n.gear)return line('held','方向记好了。锚还在水里呢，等船走起来，船头才会转。','warm',notice('Z 起锚，收好后按 W '+helmKeys(driveOf(v)).more));
  if(n.anchor==='up'&&n.gear>0)return line('heldSea','舵手只管船头朝哪儿。海流会把咱们带偏，别忘了核对船位。','calm',notice('M 海图 · 航次日志'));
 }
 if(lookingForCrates(c)&&!n.job&&!n.report)return line('fisher','打鱼的老许说，湾外往东南偏东漂着几只货箱。方向我记下了。','warm',notice(fisher));
 if(n?.passage&&!n.job&&!n.report&&!n.passage.pin&&firstRoute(c)==='c0')
  return line('crates','要捞那几只箱子吗？我去拿绳子。','happy');
 if(unknownFurnace(c)&&!n.job&&!n.report&&!n.receipt)return line('invoice','得过海峡才能到赤炉港。快到时找两面黄旗，货单我夹进航次日志了。','warm',notice(trader));
 if(!n?.underway)return line('port','你去看船吧，我在这儿等你。走的时候叫我一声。');
 if(n.report)return line('report','嘘，听听上头喊什么。','calm');
 if(n.job?.kind==='lift')return line('boat','我先把这页空着，等货上来再数。');
 if(n.job?.kind==='lines')return line('lines','他们还在系缆。等会儿再下船吧。');
 if(c.trips||n?.receipt)return line('later',n?.anchor==='down'?'你趁这会儿歇歇吧。要是又想起什么，我就在这儿。':'我在看咱们走过的地方。你要不要也瞧瞧？','warm',notice('M 打开海图　已探过的海面会留在图上'));
 if(n?.respite?.[0]&&!n.won.includes(0))return line('return','吓死我了。你看看船怎么样，还能开吗？','calm');

 if(gathered(c))return line('loaded',carried(c)?'这几袋麦子送到赤炉港，应该能卖个好价钱。':'我把甲板腾出来了。咱们往哪儿走？');
 return line('friends','怎么了，船长？……哎，你还真应啊。','happy');
}
