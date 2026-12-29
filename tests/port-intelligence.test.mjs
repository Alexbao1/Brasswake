import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,newCampaign,moor,validateState} from '../src/game/campaign.js';
import {Convoy,berths} from '../src/game/voyage.js';
import {evade} from '../src/game/calendar.js';
import {vessel} from '../src/game/hulls.js';
import {WORKS,PORTS} from '../src/game/atlas.js';
import {sign} from '../src/game/market.js';
import {bulkPrice} from '../src/game/company.js';
import {NESTS,PRIZE_PORTS,PERMITS,adopt} from '../src/game/collection.js';
import {album,operations} from '../src/ui/album.js';
import {harbor,storyPin,permitRumour} from '../src/ui/harbor.js';
import {dockAction,materialsCard,showroom,showcaseAction} from '../src/ui/dock.js';
import {works,workshopAction} from '../src/ui/foundry.js';
import {portPaper} from '../src/ui/portChart.js';

function desk(c=startCareer({lead:'kite',seed:42})){
 return {c,to:6,page:'port',focus:1,options:{fullHUD:true},anchor:{},patrol:0,showTab:'overview',
  tab:{operations:'survey',album:'museum',works:'make'},work:0,batch:1,
  exhibit(k){this.demo=vessel(k,0)},run(fn){assert.equal(fn(),'')}};
}
function onlySeen(html,ids){
 const known=new Set(ids);
 for(const p of PORTS)if(!known.has(p.id)){
  assert.ok(!html.includes(p.name),'陌生港 '+p.name);
  assert.ok(!html.includes(p.project),'外地工程 '+p.project);
  assert.ok(!html.includes('data-act="dest:'+p.id+'"'),'隐藏目的地 '+p.id);
 }
 assert.ok(!/undefined|NaN/.test(html));
}
function quietHome(){
 const a=desk();new Convoy(a.c);assert.equal(moor(a.c,0),'');return a;
}
function industry(a){
 const panels=[];
 for(const tab of ['project','sites','make']){
  a.tab.works=tab;
  if(tab==='make')for(const w of WORKS){a.work=w.id;panels.push(works(a))}
  else panels.push(works(a));
 }
 return panels.join('');
}

test('追加舰型沿用对应港的产业传闻，预留港有通用线索',()=>{
 for(const p of PORTS)onlySeen(permitRumour(p.id),[]);
 for(const [k,id] of Object.entries(PERMITS)){
  if(id!==0)assert.ok(album(desk()).includes(permitRumour(id)),k);
 }
 assert.match(permitRumour(3),/种植园/);
 assert.match(permitRumour(PORTS.length),/当地工坊/);
});

test('进港前的名录和只靠回白鲸湾的名录都保留九种公开配方、船型传闻与本港许可',()=>{
 for(const a of [desk(),quietHome()]){
  const c=a.c,before=structuredClone(c);
  assert.deepEqual(portPaper(c).ports.map(p=>p.id),[0]);
  const gallery=album(a);
  assert.match(gallery,/投资白鲸湾 · 潮汐船坞/);
  assert.match(gallery,/轧钢厂在找出资人/);
  assert.equal((gallery.match(/外港传闻/g)||[]).length,Object.values(PERMITS).filter(id=>id!==c.at).length);
  const recipes=works(a);
  assert.equal((recipes.match(/data-act="recipe:/g)||[]).length,WORKS.length);
  assert.match(recipes,/外聘技师/);assert.match(recipes,/data-act="make"/);
  const paper=[gallery,materialsCard(a),industry(a),harbor(a)];
  for(const kind of ['survey','hunt']){
   a.tab.operations=kind;
   const panel=operations(a);paper.push(panel);
   assert.match(panel,/外港传闻/);assert.doesNotMatch(panel,/data-act="dest:/);
   const key=kind==='survey'?'cyclone':'vigil';
   assert.ok(panel.includes('data-act="viewType:'+key+'"'));
   assert.ok(dockAction(a,'viewType',key));assert.equal(a.demo.type,key);
   const preview=showroom(a);paper.push(preview);
   assert.match(preview,/shipSilhouette/);assert.doesNotMatch(preview,/data-act="trial"|showOrigin:|data-print=/);assert.match(preview,/data-act="track:/);
  }
  onlySeen(paper.join(''),[0]);assert.deepEqual(c,before);
 }
});

test('八港逐一核对本港工程、船材、勘探和猎旗，单个外港到访不揭开相邻片区',()=>{
 for(const p of PORTS){
  const a=quietHome(),c=a.c;
  c.at=p.id;c.cruise.guide=false;
  if(c.at){c.visited.push(c.at);c.trips=1}
  const known=c.visited.slice(),before=structuredClone(c);
  assert.deepEqual(portPaper(c).ports.map(b=>b.id),known);
  const desks=[industry(a),materialsCard(a),album(a),harbor(a)];
  for(const tab of ['survey','hunt']){a.tab.operations=tab;desks.push(operations(a))}
  onlySeen(desks.join(''),known);
  assert.ok(desks[0].includes(p.project));
  assert.deepEqual(c,before);
 }
});

test('追踪、展厅和产业投资采用同一份港名。已认未到可以查图，货单与追踪本身不算认港',()=>{
 const a=quietHome(),c=a.c;
 const signed=c.requests.find(o=>o.at===PRIZE_PORTS.mirror);assert.equal(sign(c,signed.id),'');
 for(const k of ['gyro','cyclone','prism','mirror','lance','forge','gull','skiff']){
  a.exhibit(k);c.track=k;
  const before=structuredClone(c),summary=harbor(a);
  assert.match(summary,/追踪中/);
  if(NESTS[k])assert.ok(summary.includes(NESTS[k].title));
  onlySeen(summary+showroom(a)+album(a),[0]);
  assert.doesNotMatch(showcaseAction(c,k),/dest:|nav:|go:chart/);
  assert.deepEqual(c,before);
 }
 c.cruise.passage.coasts=[2,5];c.track='cyclone';a.exhibit('cyclone');
 assert.match(harbor(a),/雾灯角外海.*风眼里静止的船/);
 assert.match(showroom(a),/data-act="dest:2"/);
 assert.match(album(a),/投资雾灯角 · 雾灯塔群/);
 for(const kind of ['survey','hunt']){
  a.tab.operations=kind;
  const html=operations(a);
  assert.match(html,/data-act="dest:2"/);assert.match(html,/data-act="dest:5"/);
  onlySeen(html,[0,2,5]);
 }
 onlySeen(album(a)+harbor(a)+industry(a)+materialsCard(a),[0,2,5]);
 assert.deepEqual(c.visited,[0]);assert.equal(c.contracts[0].unit,signed.unit);
 assert.equal(operations(a).includes('data-act="dest:'+signed.at+'"'),false);
});

test('拿到旧货单后保留小满讲出的地名，口信本身不提供目的地按钮或测绘记录',()=>{
 const a=quietHome();
 a.c.cruise.collected.push(0);
 const before=structuredClone(a.c),html=harbor(a);
 assert.match(html,/小满[^]*去赤炉港的货单，我夹进航次日志了。/);
 assert.match(html,/data-act="journey:open"/);
 assert.doesNotMatch(html,/data-act="(?:dest:1|nav:)/);
 assert.deepEqual(portPaper(a.c).ports.map(p=>p.id),[0]);
 assert.deepEqual(a.c,before);
});

test('商会不给只有后台编号的目标添上真名。剧本明说的事保留在原任务中',()=>{
 const goal='跟送信人去找那位修钟的师傅。';
 const pack={id:'probe',title:'来信',start:'start',nodes:{start:{lines:['港边'],choices:[],where:[2],goal}}};
 const a=desk(startCareer({pack,seed:42}));a.pack=pack;
 assert.match(storyPin(a),/尚未上图/);assert.ok(storyPin(a).includes(goal));
 onlySeen(storyPin(a),[0]);
 pack.nodes.start.goal='听送信人说，修钟师傅去了雾灯角。';
 assert.match(storyPin(a),/尚未上图[^]*修钟师傅去了雾灯角/);
 assert.doesNotMatch(storyPin(a),/dest:|nav:/);
 assert.deepEqual(portPaper(a.c).ports.map(p=>p.id),[0]);
});

test('船材按柜台实价购买，只拿海图上的港来比价。旧港名录保留全部低价和交易',()=>{
 const a=quietHome(),c=a.c;
 const old=materialsCard(a);
 assert.doesNotMatch(old,/最低价|同价|357 银铢/);
 for(const k of ['steel','cores']){
  const money=c.credits,stock=c[k],price=bulkPrice(c,k);
  assert.match(old,new RegExp('data-act="matBuy:'+k+':1"'));
  assert.ok(dockAction(a,'matBuy',k,'1'));
  assert.equal(c.credits,money-price);assert.equal(c[k],stock+1);
 }
 c.cruise.passage.coasts=[5];assert.doesNotMatch(materialsCard(a),/最低价/);
 c.cruise.passage.port=true;
 assert.match(materialsCard(a),/赤炉港 · 357 银铢/);
 assert.match(materialsCard(a),/白鲸湾、望月台/);
 assert.doesNotMatch(materialsCard(a),/折光岬/);
 const legacy=desk(newCampaign({seed:42}));
 assert.match(materialsCard(legacy),/白鲸湾、望月台、折光岬/);
 const shops=industry(legacy);
 for(const p of PORTS)assert.ok(shops.includes(p.name));
 for(const i of Object.values(PERMITS))assert.ok(album(legacy).includes(PORTS[i].project));
 assert.match(showcaseAction(legacy.c,'lance'),/dest:7/);
});

test('首港能买材料、投资和外聘轧钢。三趟到过三港后可领原许可，去掉陌生港名不影响成长',()=>{
 const a=desk(),c=a.c;
 a.tab.works='project';
 assert.match(works(a),/data-act="source:invest"/);
 workshopAction(a,'source','invest');workshopAction(a,'invest');
 assert.equal(c.ports[0].built,true);
 assert.doesNotMatch(album(a),/data-act="claim:ark"/);
 a.tab.works='make';a.work=WORKS.find(w=>w.output.steel).id;
 assert.match(works(a),/外聘技师/);
 workshopAction(a,'source','make');workshopAction(a,'make');
 assert.equal(c.ports[0].jobs[0].local,false);
 const steel=c.steel;
 for(const id of [1,2,0]){
  new Convoy(c);
  Object.assign(c.cruise.fleet[0],{x:berths[id].x,z:berths[id].z});
  assert.equal(moor(c,id),'');
  if(c.encounter?.kind==='wild')assert.equal(adopt(c,'wait'),'');
  else if(c.encounter)assert.equal(evade(c,c.encounter.kind==='intercept'?'dodge':'ignore'),'');
  if(c.trips<3)assert.doesNotMatch(album(a),/data-act="claim:ark"/);
 }
 assert.ok(c.steel>steel);
 assert.match(album(a),/data-act="claim:ark"/);
 assert.ok(dockAction(a,'claim','ark'));assert.ok(c.permits.includes('ark'));
 assert.match(showcaseAction(c,'ark'),/viewBerth:ark/);
 validateState(structuredClone(c));
});

test('工坊只报已认出的师傅和捷径两端，旧有外港排班可暂停，不能据此领航',()=>{
 const a=quietHome(),c=a.c;
 c.at=2;c.visited.push(2);a.tab.works='project';
 onlySeen(works(a),[0,2]);assert.doesNotMatch(works(a),/雾中栈桥/);
 c.cruise.passage.coasts=[6];
 assert.match(works(a),/雾灯角 ↔ 鳐背集市 · 雾中栈桥/);
 assert.match(works(a),/data-act="dest:6"/);
 const rec=c.ports[5];
 Object.assign(rec,{built:true,level:1,automation:7,batch:1});
 a.tab.works='sites';const html=works(a);
 assert.match(html,/望月台[^]*stopAuto:5/);assert.match(html,/商会旧账/);
 assert.doesNotMatch(html,/dest:5/);
 assert.ok(workshopAction(a,'stopAuto','5'));assert.equal(rec.automation,-1);
 assert.deepEqual(portPaper(c).ports.map(p=>p.id),[0,2,6]);
});
