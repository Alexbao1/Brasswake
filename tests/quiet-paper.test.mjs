import test from 'node:test';
import assert from 'node:assert/strict';
import {cruise,openDesk} from '../qa/world/plot19/desk.mjs';
import {bench} from '../qa/world/star110/bench.mjs';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {legInfo} from '../src/game/routes.js';
import {fisher,trader,daylightLine,mile} from '../src/game/openingPassage.js';
import {skyRule} from '../src/game/skyLines.js';
import {lights,knownLight} from '../src/game/lights.js';
import {seaMap,contactReading,passageText} from '../src/ui/seaChart.js';
import {chart,chartAction,voyagePlan} from '../src/ui/chart.js';
import {coursePlate} from '../src/ui/instruments.js';
import {logDial,keyReading,plotForm,mountPencil,movePencil} from '../src/ui/glassPaper.js';
import {openGlass,drawGlass,glassAim,pointGlass,adjustGlass,shootGlass,glassKeys} from '../src/ui/skyGlass.js';
import {angle} from '../src/math.js';

const copy=/点击|点图落笔|先调右侧|按格数|按住|鼠标|拖动|再按|请留足|可以量图|自行避|战后可|战后再|试量不改变|不改动已绘|按 Enter|往下调|往上调|到港补|翻片与重画|看海图|出发锚地定向|看测位读数|从纸位量向|在全图圈出|找小熊座|按「全图」|落到横线上/;
function quiet(html){
 assert.doesNotMatch(html,copy);
 for(const [,attrs,body] of html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)){
  const name=attrs.match(/aria-label="([^"]+)"/)?.[1]||body.replace(/<[^>]*>/g,'').trim();
  assert.ok(name,attrs);
 }
}
const plate=()=>({at:150,t:150,pair:[
 {body:'sun',name:'太阳',alt:23+11/60+56/3600},
 {body:'s47',name:'北辰',alt:35+1/60+43/3600}
]});
const voyageLog=(c,readonly=false)=>seaMap(c,'course',false,false,null,true,null,false,readonly);

test('港图保留费用明细、缺款、空舱确认和调货入口，未识港不开放领航',()=>{
 const pack={id:'quiet',start:'one',nodes:{one:{lines:[],choices:[],where:[1],goal:'送信到赤炉港'}}};
 const a={pack,to:1,sailStyle:'normal',c:newCampaign({pack,seed:23,founder:{}})};
 const c=a.c,route=legInfo(c,0,1,c.fleet,a.sailStyle);
 c.credits=route.cost-1;
 const budget=voyagePlan(a,route);
 quiet(budget);
 assert.match(budget,/靠港全额航费.*结算航时.*预计抵达/s);
 assert.match(budget,/航费还差 1 银铢/);
 assert.doesNotMatch(budget,/海上航速看风|请留足|先卖货|现货市场确认/);
 c.credits=5000;
 const port=chart(a);
 quiet(port);
 for(const op of ['sail','loadCargo','portMap:home','portMap:clear','portMap:target','portMap:region','portMap:local','portMap:all'])
  assert.ok(port.includes('data-act="'+op+'"'),op);
 assert.match(port,/data-act="buyBag:/);
 let dialog;
 a.confirm=(_,body)=>dialog=body;
 chartAction(a,'sail');
 quiet(dialog);assert.match(dialog,/主队空舱.*loadCargo.*赤炉港/s);
 a.c=newCampaign({pack,seed:23,founder:{},openingLetter:true});
 const fog=chart(a);quiet(fog);
 assert.match(fog,/目的港未测绘.*送信到双黄旗卸货口/s);
 assert.ok(fog.includes(fisher)&&fog.includes(trader));
 assert.doesNotMatch(fog,/赤炉港|data-act="sail"|portMap:target/);
});

test('海图与灯塔簿只给已知航段、传闻和测量键，辨认后才有灯下外海目标',t=>{
 const c=cruise(),n=c.cruise;
 const lightPage=()=>seaMap(c,'course',true,true,0);
 const before=lightPage();quiet(before);
 assert.ok(before.includes(lights[0].clue));
 assert.equal(before.match(/海岸未测绘/g)?.length,1);
 assert.doesNotMatch(before,/nav:bearingTo:lamp0|先走|看看四周|驶出白鲸湾|收起海图/);
 n.survey.lights={0:2};
 const known=lightPage();quiet(known);
 assert.match(known,/nav:bearingTo:lamp0/);
 assert.doesNotMatch(known,/nav:lightHint:0/);
 assert.equal(contactReading(knownLight(n,'lamp0')),'第 2 天望见归帆灯');
 const desk=openDesk(c);t.after(()=>desk.close());
 const {page,ids}=desk.open(false);
 assert.equal(ids.scaleReading.textContent,'');
 const labels=page.ink.filter(([key])=>key==='fillText').map(([,text])=>text);
 assert.ok(labels.some(s=>s.includes('白鲸湾')));
 assert.doesNotMatch(labels.join(' '),copy);
 const plate=coursePlate();quiet(plate);
 assert.match(plate,/nav:lock.*保向 B.*nav:water.*尾迹 P/s);
});

test('旧货单、手标日志、烬膜和战时试量互不串页',()=>{
 const old=cruise(0,false);
 const note=voyageLog(old);quiet(note);
 assert.ok(note.includes(fisher)&&note.includes(trader));
 assert.doesNotMatch(note,/赤炉港|nav:ink:invoice/);
 old.cruise.collected.push(0);
 const addressed=voyageLog(old);quiet(addressed);
 assert.match(addressed,/赤炉港.*旧货单背面.*nav:ink:invoice/s);
 const c=cruise();
 c.cruise.ember={prints:[plate()],left:2};c.cruise.time=150;
 for(const readonly of [false,true]){
  const html=voyageLog(c,readonly);
  quiet(html);
  assert.match(html,/烬膜　2 \/ 3.*nav:cross.*23°11′56″.*35°01′43″/s);
  assert.doesNotMatch(html,/29\.5|旧货单|赤炉港|海战结束/);
  assert.match(html,/nav:nudge:e-.*nav:nudge:n\+/s);
  if(readonly){
   assert.match(html,/战时只读/);
   assert.doesNotMatch(html,/nav:ink|data-place-origin|data-clear-origin|nav:remeasure/);
  }else{
   assert.match(html,/data-place-origin.*标纸位.*data-clear-origin/s);
   assert.doesNotMatch(html,/Shift＋左键/);
   assert.match(html,/nav:ink.*Enter.*保向/s);
  }
 }
});

test('接敌提示不夹战术指导，保留目视层级、风险与情报时效',()=>{
 const describe=(tier,detail,signal)=>passageText(null,{kind:'enemy',intel:{tier,detail,signal}});
 assert.equal(describe(0),'失去目视');
 assert.equal(describe(1,'看不清','想绕开就趁早转向'),'数量不明');
 assert.equal(describe(2,'小型船 · 约 2 艘','别急着追'),'小型船 · 约 2 艘');
 assert.equal(describe(3,'快船 ×2','凶险 · 保持距离'),'快船 ×2 · 凶险');
 assert.match(contactReading({kind:'trace',lastId:0,note:'3 分钟前看见的帆影'}),/3 分钟前.*非实时/);
 assert.equal(contactReading({kind:'trace',key:'tip1',note:'再决定怎么走。'}),'巡航传闻');
 assert.equal(contactReading({kind:'trace',key:'shoal1',note:'留意水面上的货箱。'}),'漂流物线索');
});

function terminal(t){
 const prior=Object.getOwnPropertyDescriptor(globalThis,'document'),nodes=new Map();
 const get=id=>{
  if(id==='northCard')return null;
  if(!nodes.has(id))nodes.set(id,{classList:{toggle(){},remove(){}},dataset:{},innerHTML:'',textContent:''});
  return nodes.get(id);
 };
 globalThis.document={getElementById:get};
 t.after(()=>{if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document});
 return get;
}
const gradient=()=>({addColorStop(){}});
const ink=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,measureText:()=>({width:10})},
 {get:(o,k)=>o[k]??(()=>{})});

test('六分仪旧读盘与老许口信保留独立度分、太阳线和手调距离',t=>{
 const get=terminal(t),q={shot:{read:23.2},line:{name:'太阳',clock:7.5},digits:''};
 const dial=logDial(q);quiet(dial);
 assert.match(dial,/弧尺 · 度.*鼓轮 · 分.*nav:glassPen:erase.*Enter/s);
 for(const k of '2312')keyReading(q,k);
 assert.equal(get('glassDigits').textContent,'23°　12′');
 assert.equal(get('glassAdvice').textContent,'');
 q.sheet={fisher:true,zero:daylightLine,h:daylightLine,tick:mile/10,r:0};
 const paper=plotForm(q);quiet(paper);
 assert.match(paper,/老许的口信.*白鲸湾外锚地.*07:30.*103°.*向右 11°.*0\.7 海里/s);
 Object.assign(get('sightSheet'),{getContext:()=>ink,width:976,height:976});
 mountPencil(q.sheet);assert.equal(get('sightPencil').textContent,'未落笔');
 movePencil(q,'right');movePencil(q,'up',true);
 assert.match(get('sightPencil').textContent,/104°.*右1°.*0\.5 海里/);
 assert.equal(get('glassAdvice').textContent,'');
 q.sheet.fisher=false;q.sheet.range=0;
 const zero=plotForm(q);quiet(zero);
 assert.match(zero,/同格　0 米/);assert.doesNotMatch(zero,/老许|点圆心/);
});

test('烬镜从入环到两次量角，失准有方向，落片前显示耗量，合印一次只扣一张',t=>{
 const get=terminal(t);
 const c=startCareer({seed:47,lead:'kite',emberKit:true}),convoy=new Convoy(c),{n,lead}=convoy;
 const v={a:{c,W:1440,H:900,audio:{play(){}},persist(){},say(msg){this.msg=msg}},n,c,convoy,lead,
  view:{camera:{position:{x:lead.x,y:12,z:lead.z},fov:54}},mode:'pilot',look:0,tilt:0,
  ctx:ink,releaseMark(){},resetInput(){},project(){return {visible:true,y:450}}};
 const redraw=()=>{const aim=glassAim(v);v.gaze=aim.angle;v.elevation=aim.tilt;drawGlass(v)};
 const html=()=>get('glassDesk').innerHTML;
 openGlass(v);
 for(let i=1;i<=2;i++){
  const q=v.instrument,{bearing,altitude}=q.line;
  quiet(html());assert.ok(html().includes('烬镜 '+i+'/2'));
  assert.match(html(),/<small>3°.*Shift.*0\.5°<\/small>/);
  assert.match(html(),/glassPen:left.*glassPen:right.*glassPen:up.*glassPen:down/s);
  glassKeys(v,{code:'KeyT',preventDefault(){}});
  assert.equal(v.a.msg,'观测中 · 加速锁定');
  pointGlass(v,angle(bearing-q.yaw)/.0035,(q.pitch-altitude)/.0035);
  redraw();assert.equal(get('glassAdvice').textContent,'✓ 入环');
  shootGlass(v);quiet(html());assert.match(html(),/0\.5°.*Shift.*0\.1°/);
  if(i===2)assert.match(html(),/印片 · 1 张/);
  adjustGlass(v,2);redraw();shootGlass(v);
  assert.match(get('glassAdvice').textContent,/^[↑↓] 偏[高低]$/);
  assert.equal(n.ember.left,3);
  adjustGlass(v,-2);redraw();assert.equal(get('glassAdvice').textContent,'✓ 对齐');shootGlass(v);
 }
 quiet(html());assert.match(html(),/余 2 张.*nav:cross/s);
 assert.ok(n.ember.prints.length===1);
});

test('双角画布与无障碍状态同步，输入保持空白、错标不吸附、只读不落笔',()=>{
 for(const readonly of [false,true]){
  const b=bench({ember:{left:2,prints:[plate()]}},skyRule,{readOnly:readonly});
  try{
   const face=()=>b.face.labels.map(([s])=>s);
   quiet(b.html);
   assert.equal(b.controls.digit00.value,'');
   assert.match(b.speech(),/布线\s*0 \/ 2/);
   b.type(0,['23','11','56']);assert.match(b.speech(),/布线\s*1 \/ 2/);
   b.type(1,['35','01','60']);assert.match(b.speech(),/0–59/);
   b.face.labels.length=0;b.enter('digit12','43');
   assert.match(b.speech(),/布线\s*2 \/ 2/);
   const labels=face();
   assert.equal(labels.filter(t=>t==='23°11′56″').length,1);
   assert.doesNotMatch(labels.join(' ')+b.speech(),copy);
   assert.equal(labels.includes('左键　落笔'),!readonly);
   assert.equal(labels.includes('只读'),readonly);
   b.tap(b.sheet,.42,.51);
   assert.equal(b.marks.length,readonly?0:1);
  }finally{b.dispose()}
 }
 const b=bench({},skyRule);
 try{
  assert.match(b.speech(),/无双角印片/);
  assert.doesNotMatch(b.face.labels.map(([s])=>s).join(' '),/待印入|再来交会|重新布线|左键/);
 }finally{b.dispose()}
});
