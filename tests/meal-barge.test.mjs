import test from 'node:test';
import assert from 'node:assert/strict';
import {islands,obstacleGroups} from '../src/game/archipelago.js';
import {newCampaign,moor} from '../src/game/campaign.js';
import {Convoy,berths,sailTo,nearby,checkCruise} from '../src/game/voyage.js';
import {keepOff} from '../src/game/shiphandling.js';
import {open,clear} from '../src/game/pilotage.js';
import {chartSightings} from '../src/game/sightings.js';
import {fixShip} from '../src/game/reckoning.js';
import {workDeck,setAnchor} from '../src/game/roadstead.js';
import {mealSite,mealTime,mealReach} from '../src/game/mealSite.js';
import {requestMeal,sightBarge,netReport,serviceable,watchNets,mailTime} from '../src/game/shoreMeal.js';
import {legInfo} from '../src/game/routes.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {dist,xy,direction} from '../src/math.js';

const copy=c=>parseArchive(serialized(c));
function range(time=1125,x=18700,z=-21600){
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 Object.assign(c,{at:1,visited:[0,1]});
 const v=new Convoy(c),{lead,n}=v;
 n.time=time;
 Object.assign(lead,{x,z,h:direction({x,z},mealSite)});
 Object.assign(n.fleet[1],xy(lead,-126,40),{h:lead.h});
 fixShip(n);return v;
}
function dockAt(v,id){
 const {c,n}=v;
 Object.assign(n.fleet[0],{x:berths[id].x,z:berths[id].z});
 Object.assign(n.fleet[1],v.station(1));
 fixShip(n);
 return moor(c,id);
}

function pack(v){
 assert.equal(requestMeal(v.c),'');
 assert.equal(workDeck(v.c,mealTime)?.kind,'barge');
}

test('饭驳有船体和瞭望范围，不是岛，也不在远方的已知目标里',()=>{
 const {n,c,lead}=range();
 assert(!islands.includes(mealSite)&&obstacleGroups.some(g=>g.includes(mealSite)));
 assert(!open(mealSite)&&open(lead,60));
 assert(!clear(lead,mealSite,0));
 assert(sightBarge(n,true));
 assert.equal(nearby(c,[mealSite]),mealSite);
 const p=xy(mealSite,800,0,mealSite.h+Math.PI/2);
 Object.assign(lead,p);assert(sightBarge(n,false));assert(!sightBarge(n,true));
 assert(!serviceable(c));assert.match(requestMeal(c),/太远/);
 Object.assign(lead,xy(mealSite,1560));
 assert(!sightBarge(n,false));
 assert(!chartSightings(c).visible.some(p=>p.key===mealSite.key));
});

test('仅在下锚停稳后接饭。中止、走锚和提锚均不提前结算',()=>{
 const {n,lead,c}=range(),money=c.credits,cargo=structuredClone(c.cargo);
 n.anchor='up';assert.match(requestMeal(c),/抛锚/);
 n.anchor='down';lead.speed=.25;assert(!serviceable(c));lead.speed=-.25;assert(!serviceable(c));lead.speed=0;
 n.report={id:0};assert(!serviceable(c));n.report=null;
 assert.equal(requestMeal(c),'');assert.match(requestMeal(c),/正?忙/);
 assert.equal(workDeck(c,mealTime-.1),null);assert(!n.mess);
 assert.equal(setAnchor(n,false),'');assert.equal(n.job,null);
 n.anchor='down';n.chain=0;
 assert.equal(requestMeal(c),'');
 Object.assign(lead,xy(mealSite,mealReach+1));
 assert.deepEqual(workDeck(c,1),{kind:'abort',barge:true});
 assert(!n.mess&&!n.job);assert.equal(c.credits,money);assert.deepEqual(c.cargo,cargo);
});

test('自动接近在饭驳外停船，接货用真实的海钟，读档继续且不重复扣款或赠银',()=>{
 const p=xy(mealSite,780,0,mealSite.h+Math.PI/2);
 const v=range(1125,p.x,p.z),{c,n,lead}=v;
 assert(sailTo(n,{...mealSite,inSight:true}));
 for(let t=0;t<6000&&(!serviceable(c)||n.path.length);t++)v.advance(.05,1);
 assert.equal(n.anchor,'down');assert(serviceable(c));
 assert(dist(lead,mealSite)>100&&dist(lead,mealSite)<=mealReach);
 assert.equal(n.impacts,0);
 const started=n.time,credits=c.credits,cargo=structuredClone(c.cargo);
 assert.equal(requestMeal(c),'');
 for(let t=0;t<60;t++)v.advance(.05,1);
 const again=new Convoy(copy(c));
 assert(Math.abs(again.n.job.elapsed-3)<.001);
 for(let t=0;t<100&&!again.action;t++)again.advance(.05,1);
 assert.equal(again.action.kind,'barge');
 assert(again.n.time-started>=mealTime-.001&&again.n.time-started<mealTime+.051);
 const after=copy(again.c);
 assert.equal(after.cruise.mess.visits,1);assert(after.cruise.mess.packed);
 assert.match(requestMeal(after),/领过/);assert.equal(workDeck(after,mealTime),null);
 assert.equal(after.credits,credits);assert.deepEqual(after.cargo,cargo);
});

test('下一港的半天伙食只抵本船队实付航费。商队、其他起点和下个航段仍按原价',()=>{
 const v=range(),{n,c}=v,ids=c.fleet,base=legInfo(c,1,0);
 const credits=c.credits;
 pack(v);
 const q=legInfo(c,1,0);
 assert.equal(q.provisions,Math.floor(base.wages/(base.days*2)));
 assert.equal(q.provisions,18);assert.equal(base.cost-q.cost,18);
 assert.equal(legInfo(c,1,0,ids,'normal',c.day,true).provisions,undefined);
 assert.equal(legInfo(c,0,1).provisions,undefined);
 assert.equal(legInfo(c,1,0,ids.slice(0,1)).provisions,undefined);
 assert.equal(c.credits,credits);
 c.credits=q.cost-1;
 assert.match(dockAt(v,0),/航费/);assert(n.mess.packed);
 c.credits=credits;
 assert.equal(dockAt(v,0),'');
 assert.equal(c.credits,credits-q.cost);
 assert(c.voyage.benefits.some(m=>m.includes('饭驳')&&m.includes('18')));
 const fresh=new Convoy(copy(c));
 assert(!fresh.n.mess.packed);assert.equal(fresh.n.mess.visits,1);
 assert.equal(legInfo(fresh.c,0,1).provisions,undefined);
});

test('折回原港免费，不能把饭钱变成现银或累积到下一次离港',()=>{
 const v=range(),{c}=v,credits=c.credits;
 pack(v);assert.equal(dockAt(v,1),'');
 assert.equal(c.credits,credits);
 const after=new Convoy(copy(c));
 assert.equal(after.n.mess.packed,false);
 assert.equal(legInfo(after.c,1,0).provisions,undefined);
});

test('网场旧信传递需要海上时间，传信期间敌人追击或离场不会改写口信',()=>{
 const v=range(360),{n,c}=v,reports=structuredClone(n.survey.reports);
 assert.equal(netReport(c),'unknown');watchNets(c);
 assert.deepEqual(n.netWatch,[{at:360,news:'active'}]);
 n.time=720;n.pursuit[0]={x:99000,z:0};watchNets(c);delete n.pursuit[0];
 assert.equal(n.netWatch[1].news,'quiet');
 const saved=new Convoy(copy(c));
 assert.deepEqual(saved.n.netWatch,n.netWatch);
 n.time=360+mailTime-.01;assert.equal(netReport(c),'unknown');
 n.time=360+mailTime;
 n.respite[0]=c.day+1;assert.equal(netReport(c),'active');
 pack(v);const msg=structuredClone(n.mess);assert.equal(msg.news,'active');
 n.time=720+mailTime;assert.equal(netReport(c),'quiet');
 n.time+=360;assert.equal(netReport(c),'unknown');
 assert.deepEqual(copy(c).cruise.mess,msg);assert.deepEqual(n.survey.reports,reports);
});

test('网场只保留一轮在途口信，旧存档不会现编消息，改日重新出海清空旧信',()=>{
 const v=range(360),{n,c}=v;
 for(let t=1;t<=130;t++){
  n.time=t*360;watchNets(c);watchNets(c);
 }
 assert.equal(n.netWatch.length,10);
 assert(checkCruise(c));
 const invalid=copy(c);invalid.cruise.netWatch[9].at++;
 assert(!checkCruise(invalid));
 const early=copy(c);early.cruise.netWatch[2].at--;
 assert(!checkCruise(early));
 assert.equal(dockAt(v,1),'');
 const sailing=new Convoy(copy(c));assert.equal(sailing.n.netWatch,undefined);
 watchNets(sailing.c);
 assert.equal(netReport(sailing.c),'unknown');
});

test('老航图上正好停在新饭驳中心线，静止船体也会分开，不白扣耐久',()=>{
 const v=range(),{lead,n}=v;
 Object.assign(lead,{x:mealSite.x,z:mealSite.z,h:0});
 keepOff(v,0);
 assert(dist(lead,mealSite)>=mealSite.r+v.info[0].beam/2);
 assert.equal(n.impacts,0);
});

test('擦碰饭驳推开船壳，有碰撞记录，可重新读档',()=>{
 const v=range(),{c,lead,n}=v;
 Object.assign(lead,{x:mealSite.x,z:mealSite.z+14,h:0,vz:-4,speed:2});
 keepOff(v,0);
 assert(dist(lead,mealSite)>=mealSite.r+v.info[0].beam/2);
 assert.equal(n.lastImpact.kind,'擦碰饭驳');
 assert.equal(copy(c).cruise.impacts,1);
});

test('旧航海记录不强制补字段，半路存档拒绝伪造进度、错误地点和未来口信',()=>{
 const v=range(),{c,n}=v;
 assert.equal(copy(c).cruise.mess,undefined);
 n.mess={tip:true};assert(checkCruise(c));
 n.mess={packed:true};assert(!checkCruise(c));delete n.mess;
 assert.equal(requestMeal(c),'');
 const job=n.job;
 for(const change of [{id:1},{total:.2},{total:9},{elapsed:-1},{elapsed:8}]){
  n.job={...job,...change};assert(!checkCruise(c));
 }
 n.job=job;assert(checkCruise(c));
 const away=copy(c);away.cruise.fleet[0].x+=600;assert(!checkCruise(away));
 workDeck(c,7);
 const report=n.mess;
 for(const change of [{day:200},{at:n.time+1},{visits:1.5},{packed:5},{seen:false},{news:'live'}]){
  n.mess={...report,...change};assert(!checkCruise(c));
 }
 n.mess=report;assert(checkCruise(c));
});
