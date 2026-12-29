import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,validateState,moor} from '../src/game/campaign.js';
import {launchFleet} from '../src/game/voyage.js';
import {addShip,roster,equip,group} from '../src/game/company.js';
import {stats} from '../src/game/hulls.js';
import {board,validCell,SPACING,stationPitch,CENTER,GRID,offset,formations,hoist,lowerFlag,flagState} from '../src/game/seaOrders.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {showStations,stationAction} from '../src/ui/stationBoard.js';

function inHarbour(count=3){
 const c=newCampaign({seed:157300,lead:'freight',founder:{},name:'浮标舰'});
 // The live opening has only #1 and #4. Swap exercises need a third
 // participant, so commission a second ordinary skiff in those tests.
 if(count>=3){
  const scout=addShip(c,'swift','阵位测试',{name:'追风'});
  scout.drivetrain='sail';
 }
 for(let i=3;i<count;i++){
  c.nextShip+=13;
  addShip(c,i%2?'regent':'crown','阵位测试',{name:'巡航僚舰'+c.nextShip});
 }
 for(const id of c.fleet.slice(count))assert.equal(roster(c,id,'reserve'),'');
 launchFleet(c);
 assert.equal(moor(c,0),'');
 assert.equal(validateState(c,null),true);
 return c;
}
function rig(c){
 const a={c,writes:0,redraws:0,modal:null,
  show(kind,arg){this.modal={kind,arg}},
  back(){this.modal=null},
  say(text){this.last=text},
  persist(){this.writes++;this.copy=JSON.parse(JSON.stringify(c))},
  renderModal(){this.redraws++}
 };
 a.run=(action,value)=>stationAction(a,action,value);
 a.html=()=>showStations(a,a.modal?.arg);
 return a;
}
function allPresent(c,map){
 assert.equal(Object.keys(map).length,c.fleet.length-1);
 assert.equal(new Set(Object.values(map)).size,c.fleet.length-1);
 assert.ok(c.fleet.slice(1).every(id=>validCell(map[id])));
 assert.ok(!(c.fleet[0] in map));
}

test('harbour chart uses one tab stop, 81 cells, a fixed flagship and the selected vessel serial',()=>{
 const c=inHarbour(),a=rig(c);
 c.ships[1].name='盐雾<&>';
 assert.ok(a.run('open',4));
 const html=a.html();
 assert.equal((html.match(/role="gridcell"/g)||[]).length,81);
 assert.equal((html.match(/tabindex="0"/g)||[]).length,1);
 assert.match(html,/data-station-cell="40"[^>]+aria-disabled="true"/);
 assert.match(html,/盐雾&lt;&amp;&gt;/);
 assert.doesNotMatch(html,/盐雾<&>/);
 assert.equal(a.modal.arg.id,4);
 for(const k of [CENTER,-1,GRID*GRID,6.1,NaN,Infinity])assert.equal(a.run('cell',k),false);
 for(const k of [c.fleet[0],2,3])assert.equal(a.run('pick',k),false);
 assert.equal(a.run('preset','toString'),false);
 assert.equal(a.run('drop',{id:1,cell:0}),false);
 assert.equal(a.writes,0);
});

test('纯帆和混编阵位提示随实舰装机状态切换，不改变阵图',()=>{
 const c=inHarbour(),a=rig(c);
 a.run('open',4);
 const shape=board(c);
 assert.doesNotMatch(a.html(),/迎风转弯|按 C 选阵升旗|先选船，再点空位/);
 assert.match(a.html(),/海上换阵　C[\s\S]+全队回旗约 [\d.]+ 秒.*雾中 [\d.]+ 秒/);
 assert.match(a.html(),/纯帆/);
 a.back();assert.equal(equip(c,c.ships[0],1,1),'');a.run('open',4);
 assert.match(a.html(),/机帆混编/);assert.doesNotMatch(a.html(),/开轮机的船要等等帆船/);
 assert.deepEqual(board(c),shape);
});

test('the preview swaps occupants, supports undo and cancel, and never rewrites live vessel positions',()=>{
 const c=inHarbour(),a=rig(c),before=structuredClone(c);
 a.run('open',1);
 assert.equal(a.modal.arg.id,4);
 a.run('preset','screen');
 assert.ok(a.run('cell',50));
 assert.deepEqual(a.modal.arg.custom,{4:50,5:30});
 assert.equal(a.modal.arg.form,'custom');
 assert.ok(a.run('drop',{id:5,cell:79}));
 assert.deepEqual(a.modal.arg.custom,{4:50,5:79});
 assert.ok(a.run('undo'));
 assert.deepEqual(a.modal.arg.custom,{4:50,5:30});
 assert.ok(a.run('undo'));
 assert.equal(a.modal.arg.form,'screen');
 assert.deepEqual(c,before);
 a.run('cell',0);a.back();
 assert.deepEqual(c,before);
 assert.equal(a.writes,0);
 assert.equal(a.run('apply'),false);
});

test('custom stations survive preset changes, saving, loading and a real departure',()=>{
 const c=inHarbour(),a=rig(c);
 a.run('open',4);a.run('cell',0);a.run('pick',5);a.run('cell',80);
 assert.equal(a.writes,0);
 assert.ok(a.run('preset','wedge'));
 assert.ok(a.run('apply'));
 assert.equal(a.writes,1);
 assert.equal(c.cruise.form,'wedge');
 assert.deepEqual(c.cruise.custom,{4:0,5:80});
 const d=rig(a.copy);
 d.run('open');d.run('preset','custom');d.run('apply');
 const loaded=parseArchive(serialized(d.copy),null);
 assert.equal(validateState(loaded,null),true);
 assert.equal(loaded.cruise.form,'custom');
 const n=launchFleet(loaded);
 assert.equal(n.underway,true);
 assert.deepEqual(n.fleet.map(s=>s.id),loaded.fleet);
 assert.deepEqual(offset(n,1),[4*SPACING,-4*SPACING]);
 assert.deepEqual(offset(n,2),[-4*SPACING,4*SPACING]);
 assert.ok(n.fleet.every(f=>[f.x,f.z,f.h].every(Number.isFinite)));
 assert.equal(validateState(loaded,null),true);
});

test('at sea the harbour draft cannot bypass the flag and response sequence',()=>{
 const c=inHarbour(),a=rig(c);
 a.run('open');a.run('cell',7);
 const n=launchFleet(c),before=structuredClone(n);
 assert.equal(a.run('apply'),false);
 assert.equal(a.run('cell',9),false);
 assert.equal(a.run('open'),false);
 assert.deepEqual(n,before);
 assert.equal(a.writes,0);
 assert.equal(hoist(c,'custom'),'');
 assert.equal(flagState(n).execute,false);
 assert.notEqual(lowerFlag(n),'');
 assert.equal(n.form,before.form);
 n.time+=Math.max(...n.signal.replies)+.01;
 assert.equal(lowerFlag(n),'');
 assert.equal(n.form,'custom');
 assert.deepEqual(n.fleet,before.fleet);
});

test('a long wake stays a longitudinal line until folded, including ships outside the chart',()=>{
 const c=inHarbour(12),a=rig(c);
 const last=c.fleet.at(-1);
 assert.equal(last,131);
 a.run('open',last);a.run('preset','wake');
 const html=a.html();
 assert.equal((html.match(/class="stationCell[^"]*occupied/g)||[]).length,5);
 assert.match(html,/其余 7 艘/);
 const pitch=stationPitch(group(c).map(stats));
 assert.equal(pitch,146);
 assert.match(html,new RegExp('后方 '+pitch*11+' 米'));
 assert.equal(a.run('cell',5),false);
 assert.ok(a.run('fold'));
 assert.equal(a.modal.arg.form,'custom');
 allPresent(c,a.modal.arg.custom);
 assert.equal((a.html().match(/class="stationCell[^"]*occupied/g)||[]).length,12);
 a.run('undo');a.run('apply');
 const n=launchFleet(c);
 assert.equal(n.pitch,pitch);
 assert.deepEqual(offset(n,11),[-11*pitch,0]);
 assert.equal(validateState(c,null),true);
});

test('reassigning the flagship or changing the roster keeps valid sparse serials and clears old stations',()=>{
 const c=inHarbour(12),a=rig(c);
 const last=c.fleet.at(-1);
 a.run('open',last);a.run('cell',6);a.run('apply');
 assert.equal(roster(c,4,'flag'),'');
 assert.equal(roster(c,5,'reserve'),'');
 assert.equal(c.fleet[0],4);
 a.run('open',4);
 assert.notEqual(a.modal.arg.id,4);
 allPresent(c,a.modal.arg.custom);
 assert.equal(a.modal.arg.custom[last],6);
 a.run('apply');
 assert.ok(!Object.hasOwn(c.cruise.custom,5));
 assert.equal(validateState(a.copy,null),true);
 launchFleet(a.copy);
 assert.equal(validateState(a.copy,null),true);
});

test('every target cell and preset remains resolvable for the maximum fleet, including custom after wake',()=>{
 const c=inHarbour(12),a=rig(c);
 a.run('open');
 for(const form of Object.keys(formations)){
  a.run('preset',form);
  if(form==='wake')a.run('fold');
  for(let cell=0;cell<GRID*GRID;cell++){
   if(!validCell(cell))continue;
   const id=c.fleet[1+cell%11];
   a.run('pick',id);a.run('cell',cell);
   const d=a.modal.arg;
   const map=board({fleet:c.fleet,cruise:d},d.form);
   assert.equal(map[id],cell);
   allPresent(c,map);
  }
 }
 assert.ok(a.modal.arg.history.length<=24);
 a.run('apply');
 assert.equal(validateState(a.copy,null),true);
});

test('格距按当前主队重算，格号、舰首净距、回旗预报和实航阵位使用同一把尺',()=>{
 const c=inHarbour(),a=rig(c);
 assert.equal(stationPitch([]),116);
 assert.equal(stationPitch([{length:112}]),116);
 assert.equal(stationPitch([{length:108},{length:111}]),152);
 const big=addShip(c,'citadel','阵位测试'),large=addShip(c,'leviathan','阵位测试');
 assert.equal(roster(c,big.id,'flag'),'');
 const previous=structuredClone(c);
 a.run('open',large.id);a.run('cell',49);
 const html=a.html();
 assert.match(html,/每格 152 米/);
 assert.match(html,/首尾净距约 42 米/);
 assert.match(html,/data-station-cell="0"[^>]+aria-label="前方 608 米 · 左舷 608 米/);
 assert.match(html,/class="stationPosition"[^>]*>后方 152 米/);
 assert.deepEqual(c,previous);
 a.run('pick',5);a.run('cell',80);
 const [,sun,fog]=a.html().match(/全队回旗约 ([\d.]+) 秒，雾中 ([\d.]+) 秒/);
 a.run('apply');
 const n=launchFleet(c);assert.equal(n.pitch,152);
 n.fleet.forEach((u,i)=>{const [front,right]=offset(n,i);u.x=right;u.z=-front});
 assert.deepEqual(offset(n,c.fleet.indexOf(large.id)),[-152,0]);
 for(const [mist,time] of [[false,sun],[true,fog]]){
  assert.equal(hoist(c,'screen',mist),'');
  assert.equal(flagState(n).left.toFixed(1),time);
 }
});

test('工作艇相距两格时，加入大船拉开间距会影响能否打捞。撤下大船后仍用原格号',()=>{
 const c=inHarbour(),a=rig(c);
 a.run('open',4);a.run('cell',58);a.run('apply');
 assert.equal(c.cruise.custom[4],58);
 a.run('open',4);assert.match(a.html(),/后方 232 米/);
 assert.match(a.html(),/打捞预演 · 侧锚绞盘/);a.back();
 const heavy=['citadel','leviathan'].map(type=>addShip(c,type,'阵位测试'));
 a.run('open',4);assert.match(a.html(),/后方 304 米/);
 assert.match(a.html(),/打捞预演 · 人力划艇/);a.back();
 for(const ship of heavy)assert.equal(roster(c,ship.id,'reserve'),'');
 a.run('open',4);assert.match(a.html(),/后方 232 米/);
 assert.match(a.html(),/打捞预演 · 侧锚绞盘/);
 assert.equal(c.cruise.custom[4],58);
});

test('the flag forecast is calculated from draft spacing and captain response without raising a live signal',()=>{
 const c=inHarbour(),a=rig(c),before=structuredClone(c.cruise);
 a.run('open',4);a.run('preset','screen');
 const times=()=>a.html().match(/全队回旗约 ([\d.]+) 秒，雾中 ([\d.]+) 秒/).slice(1).map(Number);
 const [clear,fog]=times();
 assert.ok(clear>2);
 assert.ok(Math.abs(fog-clear-1.8)<.01);
 a.run('cell',0);
 assert.ok(times()[0]>clear+4);
 assert.deepEqual(c.cruise,before);
});

test('the projected workboat must be close enough to lend the winch, and the preview never transfers cargo',()=>{
 const c=inHarbour(),a=rig(c),before=structuredClone(c);
 a.run('open',4);a.run('preset','screen');
 assert.match(a.html(),/打捞预演 · 侧锚绞盘/);
 a.run('cell',80);
 assert.match(a.html(),/打捞预演 · 人力划艇/);
 a.run('cell',49);
 assert.match(a.html(),/打捞预演 · 侧锚绞盘/);
 assert.deepEqual(c,before);
});

test('初始双船可布置唯一的打捞艇，切旗舰后自动换成原船，重读不补回旧僚舰',()=>{
 const c=inHarbour(2),a=rig(c);
 assert.deepEqual(c.fleet,[1,4]);
 a.run('open');assert.equal(a.modal.arg.id,4);
 assert.ok(a.run('cell',49));a.run('apply');
 assert.deepEqual(c.cruise.custom,{4:49});
 assert.equal(roster(c,4,'flag'),'');
 a.run('open');assert.equal(a.modal.arg.id,1);
 a.run('cell',39);a.run('apply');
 const loaded=parseArchive(serialized(a.copy),null);
 assert.deepEqual(loaded.cruise.custom,{1:39});
 assert.deepEqual(launchFleet(loaded).fleet.map(v=>v.id),[4,1]);
 assert.equal(validateState(loaded,null),true);
});

test('a lone flagship has no phantom escort or editable station',()=>{
 const c=inHarbour(1),a=rig(c);
 a.run('open');
 assert.match(a.html(),/单舰出港/);
 assert.equal(a.run('cell',0),false);
 a.run('apply');
 assert.deepEqual(c.cruise.custom,{});
 assert.equal(validateState(c,null),true);
});
