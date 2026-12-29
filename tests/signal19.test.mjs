import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {watchViews,pennantAction} from '../src/ui/officers.js';
import {boardAction} from '../src/ui/signalBoard.js';
import {boardState,plotBoard,friendlyPlan} from '../src/ui/signalPlans.js';

function setup(n=4){
 const ships=Array.from({length:n+1},(_,i)=>({id:i+1,x:i*16,z:i*3,h:0,vx:0,vz:0,team:i===n?1:0,
  name:i===n?'暗桅':'友'+i,type:'kite',device:'winch',s:{hp:100,length:70,trait:{action:'鲸钩'}},hull:100,
  path:[{x:60,z:21}],division:i%2+1,watch:i&&i<n?{tactic:'guard',standing:'guard',captain:'',target:0,station:'贴身护卫'}:null}));
 const w={ships,rules:12,tick:2,flag:1,officers:{flag:1,links:[]},reefs:[],zones:[],weather:'mist'};
 const a={modal:{kind:'signals'},d:{w,leader:ships[0]},storeScroll(){},renderModal(){},say(s){this.error=s}};
 const draw=()=>watchViews.signals(a,a.modal.arg);
 const click=(verb,id)=>pennantAction(a,verb,id);
 const send=(tactic,target)=>boardAction(a,'send',tactic,target,args=>args);
 return {a,w,ships,draw,click,send};
}
test('单击友舰后增减、保留目标，全选与分队，空选和失能不误发',()=>{
 const {a,draw,click,send,ships}=setup();
 click('pick',2);click('pick',4);click('aim',5);
 assert.deepEqual(send('device',5),{tactic:'device',ships:[2,4],target:5});
 assert.deepEqual(send('strike',0),{tactic:'strike',ships:[2,4],target:0});
 assert.match(draw(),/已选 2 \/ 3/);
 click('pick',2);assert.deepEqual(send('focus',5).ships,[4]);
 click('group',1);assert.deepEqual(send('guard',0).ships,[3]);
 click('group',0);assert.deepEqual(send('rear',0).ships,[2,3,4]);
 ships[2].disabled=true;assert.equal(send('focus',5),undefined);assert.match(a.error,/^收令舰已变$/);
 click('clear');assert.equal(send('strike',0),undefined);assert.match(a.error,/^未选僚舰$/);
});
test('目标失效不替换，舰影不泄露精确航向坐标，隐蔽不改变海图比例',()=>{
 const {a,w,ships,draw,click,send}=setup(2),enemy=ships[2];
 click('aim',3);assert.match(draw(),/暗桅/);
 enemy.x=970;assert.match(draw(),/目标已失效/);
 assert.doesNotMatch(draw(),/暗桅|pennant:aim:3/);
 assert.equal(send('device',3),undefined);assert.match(a.error,/失效/);
 const hidden=draw();enemy.x=1800;assert.equal(draw(),hidden);
 enemy.flash=2;const far=draw();assert.doesNotMatch(far,/暗桅/);
 enemy.h=2;enemy.x+=1;assert.equal(draw(),far);
 assert.equal(boardState(w).contacts[0].level,'silhouette');
 enemy.disabled=true;assert.equal(send('focus',3),undefined);
});
test('友舰支援目标、无目标装置与独立传令进度',()=>{
 const {ships,click,send,draw,w}=setup(2),u=ships[1];u.device='ark';
 click('aim',1);assert.deepEqual(send('device',1),{ships:[2],target:1,tactic:'device'});
 u.device='gyro';click('aim',0);assert.equal(send('device',0).target,0);
 Object.assign(u.watch,{pending:{tactic:'strike',due:40},pendingForm:{form:'wake',due:65},pendingDevice:{target:1,due:55}});
 assert.match(draw(),/待传达 截击 .*纵列 .*舰技→友0 /);
 assert.match(friendlyPlan(w,u),/贴身护卫.*航点.*待传达/);
 assert.equal(friendlyPlan(w,ships[2]),'');
});
test('海面单选定位、首战保留提示，清除目标后不重选原锁定',()=>{
 const {a,w,draw,click,send}=setup();
 a.modal.arg=4;a.d.targetId=5;
 assert.match(draw(),/data-reveal="ship4"/);
 click('pick',2);assert.deepEqual(send('focus',5).ships,[2,4]);
 assert.match(draw(),/pennant:send:focus:5/);
 click('aim',0);assert.doesNotMatch(draw(),/pennant:send:focus:5/);
 a.modal.arg=null;a.d.flagLesson=true;a.d.leader=w.ships[0];
 w.scenarioId='patrol';w.contact='lesson';
 assert.match(draw(),/data-reveal="lessonFlag" autofocus/);
});
test('12舰密排避让、2舰旧规则保留，1280设计宽度',()=>{
 const {w,draw}=setup(12);
 for(const u of w.ships)u.x=u.z=0;
 const {marks}=plotBoard(w,boardState(w));
 assert.equal(marks.length,13);
 for(const m of marks)for(const p of marks)if(m!==p)assert.ok(Math.hypot(m.a-p.a,m.b-p.b)>=41);
 assert.match(draw(),/signalChart/);assert.equal(draw().match(/class="boardShip"/g).length,11);
 const old=setup(2);old.w.rules=11;assert.match(old.draw(),/flagDesk/);assert.doesNotMatch(old.draw(),/signalChart/);
 const css=readFileSync(new URL('../src/ui/signalBoard.css',import.meta.url),'utf8');
 assert.match(css,/23% minmax\(0,1fr\) 22%/);
 const inner=1280*.96-46;assert.ok(inner*.22>245&&inner*.55-24>560);
});
