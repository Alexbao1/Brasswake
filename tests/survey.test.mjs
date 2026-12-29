import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dist} from '../src/math.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {Convoy,checkCruise,berths,sailTo} from '../src/game/voyage.js';
import {raiders,caches,chartObjects} from '../src/game/pilotage.js';
import {bounds,islets} from '../src/game/archipelago.js';
import {openLog,charted,markContact,updateSurvey,forEachCell,observer,cols,rows,cellSize,percentMapped,commitSurvey} from '../src/game/survey.js';
import {readContact,chartSightings,reportedMark,sailingTarget,captainTarget,visibleCargo} from '../src/game/sightings.js';
import {outlines,SailShadows} from '../src/view/sailShadow.js';
import {beginSight,traverse,fixShip,logSight} from '../src/game/reckoning.js';
import {observedLocally,rangeOrigin,recentBattle,dueSight,plotRadius} from '../src/game/chartPosition.js';
import {lights,knownLight,inSight} from '../src/game/lights.js';
import {Scene} from 'three';
import {seaMap,passageText} from '../src/ui/seaChart.js';

const start=()=>new Convoy(newCampaign({founder:{}}));
const here=(n,x,z)=>n.fleet.forEach((p,i)=>Object.assign(p,{x:x-i*40,z}));
const cloned=x=>JSON.parse(JSON.stringify(x));
const finds=(c,key)=>chartSightings(c).visible.some(p=>p.key===key);
test('初航 · 知道公用港口和近处货箱，未知目标不可点击或追踪',()=>{
 const {c,n}=start(),s=chartSightings(c);
 assert.deepEqual(s.visible.map(p=>p.key),[...berths.map(p=>p.key),'c0']);
 assert.equal(s.echoes.length,0);assert.ok(n.survey.count>0&&n.survey.count<400);
 assert.equal(sailingTarget(c,'e2'),null);assert.equal(sailingTarget(c,'c5'),undefined);
 const tip=sailingTarget(c,'e0');
 assert.equal(tip.kind,'trace');assert.equal(tip.types,undefined);
 n.time+=40;assert.deepEqual(sailingTarget(c,'e0'),tip);
 assert.ok(dist(tip,chartObjects(c).find(p=>p.key==='e0'))>30);
 n.guide=false;assert.equal(sailingTarget(c,'e0'),null);
});
test('航迹 · 一次落墨，返回、重载和旧档迁移不会重叠计算或揭开全图',()=>{
 const v=start(),{n,c}=v;
 const before=cloned(n.survey);
 here(n,74000,42700);n.time+=2;updateSurvey(v,2);
 const pending=cloned(n.plot.pencil);
 assert.equal(charted(n.survey,v.lead),false);
 assert.deepEqual(n.survey.tiles,before.tiles);
 assert.equal(n.survey.count,before.count);assert.equal(percentMapped(n.survey),percentMapped(before));
 for(let i=0;i<100;i++){n.time+=2;updateSurvey(v,2)}
 assert.deepEqual(n.plot.pencil,pending);validateState(cloned(c));
 const after=new Convoy(cloned(c));assert.deepEqual(after.n.plot.pencil,pending);
 assert.deepEqual(after.n.survey.tiles,before.tiles);
 logSight(after.n,after.lead);fixShip(n);
 const q=cloned(n.survey);
 assert.equal(n.plot.pencil,undefined);assert.ok(charted(q,v.lead));
 assert.ok(q.count>before.count);assert.notEqual(percentMapped(q),percentMapped(before));
 assert.deepEqual(after.n.survey,q);
 commitSurvey(n);updateSurvey({...v,sampled:[]});assert.deepEqual(n.survey,q);
 assert.equal(n.plot.pencil,undefined);
 delete n.survey;n.cacheRest={3:1};n.collected=[1];c.visited=[0,4];
 const log=openLog(c);assert.deepEqual(log.finds,[1,3]);
 assert.ok(charted(log,berths[4]));assert.equal(charted(log,berths[5]),false);
});
test('全图边缘、最高位和极限存档 · 逐格迭代与计数一致，存量有上界',()=>{
 const v=start(),{n,c}=v;
 for(const x of [bounds.left,bounds.right])for(const z of [bounds.top,bounds.bottom]){
  Object.assign(v.lead,{x,z});updateSurvey(v);
  assert.ok(!charted(n.survey,v.lead));assert.ok(checkCruise(c));
  fixShip(n);assert.ok(charted(n.survey,v.lead));
 }
 assert.ok(checkCruise(c));
 const q=n.survey,total=cols*rows;q.count=total;q.tiles={};
 for(let i=0;i<Math.ceil(total/32);i++)q.tiles[i]=2**Math.min(32,total-32*i)-1;
 assert.ok(checkCruise(c));let count=0;
 forEachCell(q,(x,z)=>{assert.ok(x>=0&&x<cols&&z>=0&&z<rows);count++});
 assert.equal(count,total);assert.ok(JSON.stringify(q).length<300000);
 assert.equal(charted(q,{x:bounds.right+cellSize,z:0}),false);
});
test('海图 · 拒绝错误位图、重复发现、越界航标、未来目击和非法的超越舵令',()=>{
 const {c,n}=start();assert.ok(checkCruise(c));
 for(const extra of [{v:2},{tiles:[]},{count:1},{finds:[0,0]},{finds:[-1]},{tiles:{'-1':1}},{tiles:{1:2**32}},
  {reports:{0:null}},{reports:{1:{x:0,z:0,at:1,day:1}}},{lights:{8:1}},{lights:{0:2}},{lights:[]} ]){
  const copy=cloned(c);Object.assign(copy.cruise.survey,extra);assert.equal(checkCruise(copy),false);
 }
 n.route='lamp0';assert.equal(checkCruise(c),false);
 n.route='lamp9';assert.equal(checkCruise(c),false);
 n.route='';n.navigation.orders[1]={pass:13,speed:0,helm:0,until:0,form:n.form};assert.equal(checkCruise(c),false);
 n.navigation.orders[1].pass=-2;assert.ok(checkCruise(c));
});
test('视线 · 岛后完全不可见，僚舰绕过岛后能报告。浓雾降低货箱与敌船发现距离',()=>{
 const {c,n}=start(),a=islets[0],p={...raiders[0],x:a.x+280,z:a.z};
 here(n,a.x-280,a.z);assert.equal(observer(n,p,1040).spotter,-1);
 assert.equal(readContact(c,p,false).tier,0);
 Object.assign(n.fleet[1],{x:p.x,z:p.z+706});
 assert.equal(observer(n,p,1040).spotter,1);assert.equal(readContact(c,p,false).tier,2);
 assert.equal(readContact(c,p,true).tier,0);assert.ok(visibleCargo(n,p,false));assert.equal(visibleCargo(n,p,true),false);
});
test('侦察 · 从帆影到辨认至少要过三档，主船视野不能绕过迷雾读取队形',()=>{
 const v=start(),{c,n}=v,p=raiders[2];
 for(const [d,tier] of [[1300,0],[965,1],[675,2],[361,3]]){
  here(n,p.x-d,p.z);const intel=readContact(c,p,false);
  assert.equal(intel.tier,tier);
  const text=passageText(c,{...p,intel});
  if(tier<3){assert.ok(!text.includes(p.name));assert.ok(!text.includes('靛羽'))}
  if(tier===1){assert.deepEqual(outlines(p,tier),[60]);assert.doesNotMatch(text,/\d+ 艘/)}
  if(tier===2){assert.equal(outlines(p,tier).length,p.types.length);assert.match(text,/型船/)}
  if(tier===3)assert.match(text,/型/);
 }
 const scene=new Scene(),stage=new SailShadows(scene);
 const ships=[stage.create(60,1),stage.create(46,2)];stage.locate(ships[0],p,1);
 assert.equal(scene.children.length,2);assert.equal(ships[0].v,undefined);
 stage.drop(ships[1]);assert.equal(scene.children.length,1);stage.dispose();assert.equal(scene.children.length,0);
});
test('旧目击 · 只记最后坐标，重新搜索、过期、换天、击退都会消除',()=>{
 const v=start(),{c,n}=v;const p=chartObjects(c).find(p=>p.key==='e3');
 n.time=80;markContact(n,p);n.time+=200;
 const mark=sailingTarget(c,'e3');assert.equal(mark.kind,'trace');
 assert.deepEqual([mark.x,mark.z],[p.x,p.z]);assert.notEqual(mark.x,chartObjects(c).find(q=>q.key==='e3').x);
 assert.equal(finds(c,'e3'),false);assert.equal(mark.types,undefined);
 assert.ok(reportedMark(c,3));c.day++;assert.equal(reportedMark(c,3),null);c.day--;
 n.respite[3]=4;assert.equal(reportedMark(c,3),null);delete n.respite[3];
 n.time=981;assert.equal(reportedMark(c,3),null);updateSurvey(v);assert.deepEqual(n.survey.reports,{});
 markContact(n,p);here(n,p.x,p.z);n.time+=6;updateSurvey(v);assert.equal(reportedMark(c,3),null);
});
test('寻人 · 传闻只指向固定海域，领航和读档都不泄露移动敌船或未发现的货箱',()=>{
 for(const id of ['e0','e2','e3','e4','e5','c1','c7']){
  const {c,n}=start(),p=captainTarget(c,id);
  assert.equal(p.kind,'trace');assert.equal(p.types,undefined);assert.equal(p.k,undefined);
  const q=chartObjects(c).find(q=>q.key===id);assert.ok(dist(q,p)>70);
  assert.ok(sailTo(n,p));n.route=p.key;n.time+=30;
  assert.ok(checkCruise(c));assert.deepEqual(sailingTarget(cloned(c),p.key),p);
 }
});
test('发现货物后留在纸图，离开视野不再画实物，取尽后删去',()=>{
 const v=start(),{c,n}=v,p=caches[2];
 assert.equal(finds(c,p.key),false);
 here(n,p.x-80,p.z);n.time=2;updateSurvey(v,.1);assert.equal(v.discovery,p);
 assert.ok(observedLocally(n,p));assert.equal(rangeOrigin(n,p),v.lead);
 assert.equal(charted(n.survey,p),false);assert.ok(n.plot.pencil);
 assert.ok(finds(c,p.key));here(n,0,0);n.time=4;
 traverse(v,.1);assert.ok(charted(n.survey,p));assert.equal(n.plot.pencil,undefined);
 updateSurvey(v,.1);
 assert.ok(finds(c,p.key));assert.equal(visibleCargo(n,p,false),false);
 n.collected.push(p.id);assert.equal(finds(c,p.key),false);
});
test('灯塔簿 · 不公开未发现塔名，僚舰能带回首见日期，读档后航标指向安全外海',()=>{
 const v=start(),{c,n}=v;
 assert.equal(lights.length,8);
 const empty=seaMap(c,'course',false,true);
 for(const t of lights){
  assert.ok(!empty.includes(t.name));assert.equal(knownLight(n,t.key),null);
  Object.assign(n.fleet[1],t.where);n.time+=2;updateSurvey(v,2);
  assert.equal(v.newLight,t);v.newLight=null;
  assert.equal(n.survey.lights[t.number],1);
  assert.ok(dist(sailingTarget(c,t.key),t)>t.r+300);
  c.day=3;n.day=3;updateSurvey(v);assert.equal(v.newLight,null);
  assert.equal(n.survey.lights[t.number],1);c.day=1;n.day=1;
 }
 assert.ok(checkCruise(c));
 const after=seaMap(cloned(c),'course',true,true);
 for(const t of lights)assert.ok(after.includes(t.name));
});

test('望塔校位 · 能续接测量中的读档，只在真实视距内完成，途中失去视野就放弃',()=>{
 const t=lights[0],v=start(),{n,c}=v;
 Object.assign(n.fleet[1],t.where);updateSurvey(v,2);
 assert.equal(inSight(n),null);
 v.weather='fog';assert.match(beginSight(v),/雾/);
 Object.assign(n.fleet[0],t.where);v.weather='';
 assert.equal(inSight(n),t);
 n.plot.x=t.where.x-120;n.plot.z=t.where.z+50;
 assert.match(beginSight(v),/手测 0 \/ 3/);n.sights={count:3,at:n.time};
 assert.equal(beginSight(v),'');assert.equal(n.sightingLight,0);
 traverse(v,.5);assert.equal(n.sight,2);assert.ok(checkCruise(c));
 const old=cloned(c),next=new Convoy(old);
 traverse(next,2);assert.equal(next.n.lastFix.light,0);
 assert.equal(next.n.lastFix.error,130);
 assert.equal(next.n.sightingLight,undefined);assert.ok(next.observed);assert.equal(next.n.plot.miles,0);
 Object.assign(n.fleet[0],berths[0]);traverse(v,2);
 assert.equal(n.sight,0);assert.equal(n.sightingLight,undefined);assert.equal(n.lastFix,null);
 assert.match(v.hail,/灯塔/);
 n.sightingLight=9;assert.equal(checkCruise(c),false);
 n.sightingLight=0;assert.equal(checkCruise(c),false);
});

test('推算航迹只保存真实扫过的新格，跨雾区、存读和僚舰重叠不会改动既有墨迹',()=>{
 const v=start(),{c,n}=v,original=cloned(n.survey);
 const reference=new Convoy(cloned(c));
 // With no estimated position, old logs record the same observations directly.
 delete reference.n.plot;
 Object.assign(n.plot,{x:-41560,z:5300});
 for(const b of [v,reference])for(let i=0;i<42;i++){
  here(b.n,65000+i*280,44000+i*74);b.n.time+=2;
  b.n.fleet[1].z+=i%3?125:710;
  b.weather=i%4?'':'fog';updateSurvey(b,2);
 }
 assert.deepEqual(n.survey.tiles,original.tiles);assert.equal(n.survey.count,original.count);
 assert.ok(checkCruise(c));assert.ok(JSON.stringify(n.plot.pencil).length<5000);
 const reloaded=cloned(c);validateState(reloaded);
 const copy=reloaded.cruise;
 logSight(copy,copy.fleet[0]);
 assert.deepEqual(copy.survey.tiles,reference.n.survey.tiles);
 assert.equal(copy.survey.count,reference.n.survey.count);
 assert.ok(!charted(copy.survey,n.plot));assert.ok(charted(copy.survey,copy.fleet[0]));
 assert.equal(copy.plot.pencil,undefined);assert.ok(checkCruise(reloaded));
});

test('待校航迹兼容无草稿旧档，拒绝越界、非整数、旧格重叠和尾字无效位',()=>{
 const {c,n}=start(),[slot,bits]=Object.entries(n.survey.tiles)[0];
 const last=Math.ceil(cols*rows/32)-1;
 assert.equal(n.plot.pencil,undefined);assert.ok(checkCruise(cloned(c)));
 const bad=[null,[],0,'',{'-1':1},{'03':2},{[last+1]:1},{0:0},{0:-1},{0:.5},{0:2**32},{[slot]:bits}];
 if(cols*rows%32)bad.push({[last]:2**(cols*rows%32)});
 for(const invalid of bad){
  const copy=cloned(c);copy.cruise.plot.pencil=invalid;assert.equal(checkCruise(copy),false,JSON.stringify(invalid));
 }
 const copy=cloned(c);
 copy.cruise.plot.pencil={0:2**31};assert.ok(checkCruise(copy));
 delete copy.cruise.survey;assert.equal(checkCruise(copy),false);
});

test('战后五分钟内提高校位提醒灵敏度，过期按正常误差提醒，航路和作业中不催测',()=>{
 const {n}=start();here(n,74000,42700);
 n.time=400;Object.assign(n.plot,{at:0,battleAt:100.1,miles:0,afloat:2});
 assert.ok(recentBattle(n));assert.ok(!dueSight(n));
 n.plot.afloat=82;assert.equal(plotRadius(n),35);assert.ok(dueSight(n));
 n.path=[{x:71000,z:43000}];assert.ok(!dueSight(n));n.path=[];
 n.job={kind:'lines'};assert.ok(!dueSight(n));n.job=null;
 n.time=400.1;assert.ok(!recentBattle(n));assert.ok(!dueSight(n));
 n.plot.afloat=540/.43;assert.ok(!dueSight(n));
 n.plot.afloat=541/.43;assert.ok(dueSight(n));
 here(n,0,0);assert.ok(!dueSight(n));
});
