import test from 'node:test';
import assert from 'node:assert/strict';
import {dist} from '../src/math.js';
import {newCampaign,startCareer,validateState} from '../src/game/campaign.js';
import {Convoy,drive,toggleAnchor,targetOf,brake,holdCourse,startSalvage} from '../src/game/voyage.js';
import {firstBearing,watchLesson} from '../src/game/sailLesson.js';
import {FOUNDERS} from '../src/game/founder.js';
import {hoist,lowerFlag,stationAt} from '../src/game/seaOrders.js';
import {hailSalvors,takeOnPartner,postPartner,placePartner} from '../src/game/firstRun.js';
import {cacheAt,caches,chartObjects} from '../src/game/pilotage.js';
import {dispatch,detailTarget,lowerDetail,withdrawDetail} from '../src/game/seaDetail.js';
import {dropSpoils,bumpCargo} from '../src/game/flotsam.js';
import {seaDevice} from '../src/game/watchDeck.js';
import {setLever,requestedFraction} from '../src/game/cruisePace.js';
import {anchorName} from '../src/game/roadstead.js';
import {orderLaunch} from '../src/game/pilot.js';
import {powerLever} from '../src/ui/workingHelm.js';
import {addShip,deposit,free} from '../src/game/company.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {flagOrders} from '../src/ui/flagBox.js';
import {Voyage} from '../src/ui/voyage.js';

const reload=c=>new Convoy(parseArchive(serialized(c)));

test('拖动给出细分的帆令或车令，松手不跳档，负数仅动力船可用',()=>{
 for(const sail of [true,false]){
  const v=new Convoy(sail?startCareer({lead:'kite',seed:32}):newCampaign({lead:'kite'}));
  const {n,lead:o}=v;
  assert.equal(setLever(n,8.2),false);
  assert.equal(toggleAnchor(n),'');v.step(4);
  assert.equal(setLever(n,-.1),!sail);
  for(const q of [...sail?[]:[-30,-15.9,-.1],0,.1,34.9,35,67.9,68,69.1,100]){
   const offset=sail?q/100:q<0?q/120+.25:.25+q*.0075;
   const a=(offset*144-72)*Math.PI/180;
   const input=powerLever(o.drive,Math.sin(a),-Math.cos(a));
   assert.equal(input,q);assert.ok(setLever(n,input));
   assert.equal(requestedFraction(reload(v.c).n),q/100);
   assert.equal(o.speed,0);
  }
  assert.equal(setLever(n,100.1),false);
  assert.equal(setLever(n,22.21),false);
 }
});

test('帆船无航速时打满舵不自转，帮拖需单独放艇，给帆后收艇',()=>{
 const v=new Convoy(startCareer({lead:'kite',seed:32})),{n,lead:o}=v;
 assert.ok(orderLaunch(v));toggleAnchor(n);v.step(4);
 const h=o.h;v.step(3,.98);assert.ok(Math.abs(o.h-h)<.001);assert.ok(!n.launch);
 assert.equal(orderLaunch(v),'');assert.ok(reload(v.c).n.launch);
 v.step(2);assert.ok(o.speed>0);
 drive(n,1);assert.ok(!n.launch);assert.equal(n.gear,1);
});

test('开侧帆超过二十秒仍有帆力，读档后能主动收起，收主帆也会自动收',()=>{
 const v=new Convoy(startCareer({lead:'kite',seed:32})),{n,lead:o}=v;
 toggleAnchor(n);v.step(4);o.h=v.wind+Math.PI/2;drive(n,2);
 assert.equal(seaDevice(v).name,'张侧帆');v.step(23);
 assert.ok(n.studding&&n.deck.active>0);
 const other=reload(v.c);assert.equal(seaDevice(other).name,'收侧帆');
 assert.ok(!other.n.studding);brake(n);v.step(.1);assert.ok(!n.studding);
});

test('白昼以鳍稳身，驻留与起游不同于普通锚机',()=>{
 const c=newCampaign({lead:'swift',founder:{}});
 addShip(c,'dawn','试航',{join:false});c.fleet[0]=c.ships.at(-1).id;
 const v=new Convoy(c),{n}=v;assert.equal(v.lead.drive,'living');
 assert.equal(anchorName(n),'原地待命');assert.equal(toggleAnchor(n),'');
 assert.equal(n.chain,.85);v.step(.9);assert.equal(anchorName(n),'自由游动');
 assert.equal(toggleAnchor(n),'');assert.equal(n.chain,1.45);
 v.step(1.5);assert.equal(anchorName(reload(c).n),'原地待命');
});
function invite(lead){
 const c=startCareer({lead,seed:32,name:'拾潮'}),v=new Convoy(c),{n,lead:o}=v;
 assert.equal(hailSalvors(c,true),false);
 const p=targetOf(c,'c0');holdCourse(n,firstBearing);toggleAnchor(n);v.step(4);drive(n,2);
 for(let sec=0;sec<350;sec++){
  v.step(1);
  if(n.survey.finds.includes(0)&&dist(o,p)<105&&n.gear)brake(n);
  if(!n.gear&&Math.abs(o.speed)<1)break;
 }
 assert.equal(toggleAnchor(n),'');v.step(5);
 assert.equal(detailTarget(c)?.id,0);assert.equal(hailSalvors(c,true),false);
 c.firstRun.v=1; // Replay a 1.6 invitation to exercise the old rescue crew.
 assert.equal(hailSalvors(c,true),true);
 assert.equal(n.collected.length,0);assert.ok(takeOnPartner(c));assert.equal(takeOnPartner(c),null);
 assert.equal(postPartner(c,'guard'),true);assert.equal(placePartner(c,39),true);
 const pair=new Convoy(c);assert.equal(hoist(c,'custom'),'');watchLesson(pair);
 assert.ok(dispatch(c,'lift',1));pair.step(8);assert.equal(lowerFlag(n),'');watchLesson(pair);
 assert.equal(c.firstRun.crew,'done');assert.equal(c.cargo.grain?.q||0,0);
 assert.match(flagOrders(c).body,/nav:dispatch:lift:1/);
 return pair;
}
for(const lead of FOUNDERS)test('海上点名／'+lead+' 落旗才靠过去，接缆和起货中续档都不多领',()=>{
 let v=invite(lead);
 const old=structuredClone(v.n.fleet[1]),p=cacheAt(v.n,0);
 assert.equal(dispatch(v.c,'lift',1),'');assert.ok(lowerDetail(v.n));assert.ok(startSalvage(v.c,0));
 v.step(v.n.detail.delay+.1);assert.ok(dist(old,v.n.fleet[1])<1);
 assert.equal(v.n.job,null);v=reload(v.c);assert.equal(lowerDetail(v.n),'');
 v.step(6);assert.ok(dist(old,v.n.fleet[1])>1);assert.ok(Math.hypot(v.n.fleet[1].vx,v.n.fleet[1].vz)<2.5);
 v=reload(v.c);
 for(let t=0;t<130&&!v.n.job;t++)v.step(.8);
 assert.equal(v.n.job?.worker,1);assert.ok(dist(p,v.n.fleet[1])<=72);assert.ok(v.n.fleet[1].anchored);
 const alt=reload(v.c);withdrawDetail(alt.n);alt.step(16);
 assert.equal(alt.n.job,null);assert.equal(alt.c.cargo.grain,undefined);assert.equal(alt.n.collected.length,0);
 v=reload(v.c);v.step(18);v=reload(v.c);
 assert.equal(v.c.cargo.grain.q,12);assert.deepEqual(v.n.collected,[0]);assert.equal(v.n.detail,undefined);
 assert.equal(v.n.impacts,0);assert.ok(dispatch(v.c,'lift',1));assert.equal(hailSalvors(v.c,true),false);
});
test('领回护航需要回旗，90 秒恢复原队形，未落旗可撤销',()=>{
 const v=invite('kite'),{c,n}=v;
 assert.ok(dispatch(c,'press'));toggleAnchor(n);v.step(5);
 assert.equal(dispatch(c,'press'),'');withdrawDetail(n);assert.equal(lowerDetail(n).length>0,true);
 assert.equal(dispatch(c,'retire'),'');const mark=stationAt(n,1);
 v.step(n.detail.delay+.1);assert.equal(lowerDetail(n),'');assert.ok(dist(mark,stationAt(n,1))>15);
 v.step(93);assert.equal(n.form,'custom');assert.equal(n.detail,undefined);validateState(c);
});
test('战后浮货／俘船不掉货，禁重复，部分起货、满舱、读档和最后一箱',()=>{
 const v=new Convoy(startCareer({lead:'kite',seed:32})),{c,n}=v;
 const result={log:[{team:0,status:'sunk'},{team:1,status:'prize'},{team:1,status:'safe'}]};
 const id=caches.length+5;
 n.won.push(5);assert.equal(dropSpoils(c,5,result),false);result.log.push({team:1,status:'sunk'});
 assert.equal(dropSpoils(c,5,result),true);assert.equal(dropSpoils(c,5,result),false);
 assert.equal(chartObjects(c).find(q=>q.key==='c13')?.n,2);
 deposit(c.cargo,'grain',free(c)-1);assert.equal(startSalvage(c,id,0),'');v.step(25);
 assert.equal(c.cargo.cloth.q,1);assert.equal(n.floats[id].left,1);assert.ok(startSalvage(c,id));
 const bad=structuredClone(c);bad.cruise.floats[id].left=250;assert.throws(()=>validateState(bad));
 const a=reload(c);delete a.c.cargo.grain;a.n.route='c13';assert.equal(startSalvage(a.c,id,0),'');
 const b=reload(a.c);b.step(25);assert.equal(b.c.cargo.cloth.q,2);
 assert.equal(cacheAt(b.n,id),undefined);assert.equal(b.n.route,'');assert.ok(startSalvage(b.c,id));reload(b.c);
});
test('舰艏遇到散货只把货推开，存档不复位，也不代为起货',()=>{
 const v=new Convoy(startCareer({lead:'freight',seed:25})),{n,c}=v;
 const p=cacheAt(n,0);Object.assign(v.lead,{x:p.x,z:p.z});bumpCargo(v);
 const after=cacheAt(n,0);assert.ok(dist(after,p)>=v.info[0].beam*.5+4.9);
 assert.equal(c.cargo.grain,undefined);assert.deepEqual(cacheAt(reload(c).n,0),after);
});
test('瞭望报告 O 举镜后回到同一份报告，冻结海钟和指令',()=>{
 const v=new Convoy(startCareer({lead:'kite',seed:32})),{n,c}=v;
 const old=globalThis.document;globalThis.document={getElementById:()=>null};
 try{
  n.report={id:0};const before=structuredClone(n);
  const nav=Object.assign(Object.create(Voyage.prototype),{c,n,lead:v.lead,objects:chartObjects(c),
   mode:'chart',look:.35,tilt:.26,rate:1,a:{audio:{play(){}}},resetInput(){},releaseMark(){},
   changeView(k){this.mode=k},renderPanel(){this.shown=!this.scope}});
  nav.action('spy');assert.equal(nav.scope.report,true);assert.equal(nav.shown,false);
  nav.action('ahead');nav.action('spy');assert.equal(nav.mode,'chart');assert.equal(nav.look,.35);
  assert.equal(nav.shown,true);assert.deepEqual(n,before);
 }finally{globalThis.document=old}
});
