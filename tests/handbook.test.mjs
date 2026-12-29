import test from 'node:test';
import assert from 'node:assert/strict';
import {handbook} from '../src/ui/handbook.js';
import {sheetOrigin,sheetSource,markOrigin,departureBuoy,gridOffset} from '../src/game/paperLog.js';
import {homeBuoy,mile,searchStatus} from '../src/game/openingPassage.js';
import {D,xy} from '../src/math.js';
import {noteLine} from '../src/game/openingPassage.js';
import {YARD,yardStage,auctionLimit} from '../src/game/yardAccess.js';

const link=(a,k)=>handbook(a,k);
test('五种场景各有滚动位置和唯一选择，首次打开匹配当前输入场景',()=>{
 const scenes=['helm','look','plot','land','fight'];
 for(const [app,key] of [[{nav:{instrument:{}}},'plot'],[{nav:{panel:'cross'}},'plot'],[{nav:{foot:{}}},'look'],[{page:'port'},'land'],[{d:{}},'fight'],[{nav:{}},'helm']]){
  assert.ok(link(app,'start').includes('data-scroll="manual-'+key+'"'));
 }
 for(const key of scenes){
  const body=link({},key);
  assert.deepEqual([...body.matchAll(/data-act="readGuide:(\w+)"/g)].map(m=>m[1]),scenes);
  assert.ok(body.includes('data-scroll="manual-'+key+'"'));
  assert.equal(body.match(/aria-pressed="true"/g)?.length,1);
  assert.equal(body.match(/class="manualKeys"/g)?.length,2);
  assert.doesNotMatch(body,/<p\b|data-tip=|[。！；]|请按|点击|如果/);
 }
});

test('船台与拍卖进度仍按实际资格判定，不在 F1 预告奖励与勘探点',()=>{
 const c={firstRun:{},visited:[0],trips:0,renown:0,collection:[]};
 for(const [trips,port,stage] of [[0,0,'local'],[1,1,'sail'],[2,0,'steam'],[3,0,'steam'],[3,2,'offshore']]){
  c.trips=trips;c.visited.push(port);
  assert.equal(yardStage(c),YARD[stage]);
  assert.equal(!auctionLimit(c,'hive'),stage==='offshore');
 }
 assert.doesNotMatch(handbook({c},'land'),/勘探费|外港|声望|典藏船/);
});

test('旧目录仍能查到对应操作，F1 不代替剧情和日志',()=>{
 for(const [k,scene] of Object.entries({battle:'fight',sail:'helm',sailing:'helm',routes:'land',economy:'land',collect:'land',start:'land'})){
  const page=link({},k);
  assert.equal(page,link({},scene));
  assert.doesNotMatch(page,/满仓|烬潮|赤炉港|白鲸湾|白布箱|老许|货单/);
 }
});

test('首航方位留在口信，按该数值实测能到达搜寻水域',()=>{
 const [,bearing,range]=noteLine.match(/(\d+)° · 约 ([\d.]+) 海里/);
 const point=xy(homeBuoy,+range*mile,0,(bearing-90)*D);
 assert.ok(searchStatus({fleet:[point]}).range<1);
 assert.equal(searchStatus({fleet:[homeBuoy]}).near,false);
 assert.doesNotMatch(handbook({},'start'),/114°|0\.7 海里/);
});

test('测位与取向各自有键，按键表不报天气、船位或答案',()=>{
 const lookup=link({},'plot');
 assert.match(lookup,/六分仪.*调角.*Shift \+ R.*代测.*标记船位.*确认/s);
 assert.doesNotMatch(lookup,/0\.05|114°|东 3 格|最高|晴天|自动校/);
});
test('保向、领航、代测按场景分开',()=>{
 const sail=link({},'sailing');
 assert.match(sail,/>B<.*保向.*Shift \+ G.*领航/s);
 assert.doesNotMatch(sail,/代测|实时定位|海流/);
 assert.match(link({},'plot'),/Shift \+ R.*代测/);
});

test('纸位仍按手标换算，按键表只保留动作',()=>{
 const cell=.05*1852,n={home:0,lastFix:{paper:{x:10*cell,z:10*cell}}};
 assert.equal(sheetSource(n),'上次实测');
 assert.deepEqual(sheetOrigin(n),n.lastFix.paper);
 n.plotByHand=true;
 assert.equal(sheetSource(n),'出发外锚地');
 const h=departureBuoy(n);
 markOrigin(n,{x:h.x+3*92.6,z:h.z+2*92.6});
 assert.deepEqual(gridOffset(n,sheetOrigin(n)),{east:3,north:-2});
 assert.match(handbook({nav:{n}},'plot'),/Shift \+ 左键.*标记船位/);
});

test('视角与战斗射界切换区分升降、转向、倍率',()=>{
 const look=link({},'look');
 assert.match(look,/Q \/ E.*左看.*↑ \/ ↓.*抬头.*滚轮.*倍率/s);
 assert.match(link({},'fight'),/V \/ Shift \+ V.*视角 \/ 射界/);
});

test('航行和海战各自的键保留舰技、领航、试射、取消与冲撞',()=>{
 const helm=link({},'helm'),fight=link({},'fight');
 assert.match(helm,/G<\/kbd>.*舰技.*Shift \+ G.*领航.*Shift \+ Q.*齐射瞄准/s);
 assert.match(fight,/齐射瞄准.*瞄准 · 左键.*开炮.*右键 \/ Esc.*取消瞄准.*绝技.*Shift \+ E.*冲撞/s);
 assert.doesNotMatch(fight,/Shift \+ Q|领航/);
 assert.doesNotMatch(link({d:{w:{rules:9}}},'fight'),/冲撞|绝技/);
});

test('艏拖、尾拖、调帆和旗令仍有独立入口',()=>{
 const h=link({},'helm');
 assert.match(h,/迎风换舷.*帆装与动力.*放艇.*Shift \+ U.*艏向拖离.*舰队指令 \/ 落旗/s);
 assert.doesNotMatch(h,/梅芙|回旗后|抛锚后|按住/);
});
