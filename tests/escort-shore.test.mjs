import test from 'node:test';
import assert from 'node:assert/strict';
import {escortCampaign} from './escort-fixture.mjs';
import {Convoy,berths,caches,raiders,sailTo,stopCourse,checkCruise,startSalvage} from '../src/game/voyage.js';
import {capacity,deposit} from '../src/game/company.js';
import {shores,globalPoint,QUAY_EDGE,localPoint} from '../src/game/archipelago.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {freeBow} from '../src/game/escortShore.js';
import {D,dist,xy} from '../src/math.js';

const shore=shores[7],marker=globalPoint(shore,3640,shore.r+1580);
function voyage(lead,count,{port=7,day=12,load=true,tied=false}={}){
 const c=escortCampaign(lead,count);
 c.at=port;c.day=day;
 if(load)deposit(c.cargo,'grain',capacity(c));
 let v=new Convoy(c);
 if(tied){v.n.underway=false;v.n.tiedAt=port;v=new Convoy(c)}
 for(const enemy of raiders)v.n.respite[enemy.id]=day+100;
 assert.deepEqual(v.n.fleet.map(p=>p.id),count===3?[1,2,4]:[1,4]);
 assert.equal(v.vessels.at(-1).mount,1);
 assert.ok(v.info.every(s=>s.drive==='sail'&&s.lading===Number(load)));
 return v;
}

test('系缆离开折光岬 · 新双舰和旧三舰同样遵守转向惯性，满载离港无需牵离',()=>{
 for(const [lead,count,fps,ratio] of [
  ['winch',3,30,256],['winch',3,60,256],['winch',3,30,1],
  ['freight',3,30,256],['kite',2,30,256],['winch',2,30,256],['swift',2,60,256]
 ]){
  const v=voyage(lead,count,{tied:true}),{n}=v;
  assert.ok(n.lines&&sailTo(n,marker));
  let worst=0;
  const tick=v.tick.bind(v),rear=n.fleet.at(-1);
  v.tick=(dt,helm)=>{
   const x=rear.x,z=rear.z;
   const stop=tick(dt,helm);
   assert.ok(Math.hypot(rear.x-x,rear.z-z)<dt*26);
   for(let j=1;j<n.fleet.length;j++)assert.ok(!n.fleet[j].warp&&!n.fleet[j].warpSpeed);
   return stop;
  };
  let frame=0;
  for(;frame<1250*fps&&n.anchor!=='down';frame++){
   v.advance(1/fps,ratio);
   worst=Math.max(worst,v.formation.worst);
  }
  assert.equal(n.anchor,'down');assert.equal(n.impacts,0);
  assert.ok(worst<530&&dist(v.lead,marker)<36,[lead,count,fps,ratio,worst]);
  if(ratio>1)assert.ok(frame/fps<160);
 }
});

test('白鲸湾 · 三舰从货箱回港避开码头端头，锚泊后也不冲上岸',()=>{
 for(const [lead,day,load,dt] of [
  ['kite',3,false,.15],['kite',12,false,.15],['freight',18,true,.15],
  ['winch',3,false,.15],['kite',3,true,.05],['winch',3,false,.05]
 ]){
  const v=voyage(lead,3,{port:0,day,load}),{n,c}=v;
  for(const dest of [caches[0],berths[0]]){
   assert.ok(sailTo(n,dest));
   const limit=n.time+850;
   while(n.time<limit&&(n.anchor!=='down'||Math.abs(v.lead.speed)>=.25))v.tick(dt,0);
   assert.equal(n.anchor,'down');
   if(!load&&dest===caches[0]){
    assert.equal(startSalvage(c,0),'');
    for(let i=0;n.job&&i<1100;i++)v.tick(.05,0);
    assert.ok(n.collected.includes(0));
   }
  }
  for(let i=0;i<24/dt;i++)v.tick(dt,0);
  assert.equal(n.impacts,0,[lead,day,dt]);
 }
});

function pinned(count=3){
 const v=voyage('winch',count),{lead,n}=v,p=n.fleet.at(-1);
 Object.assign(lead,globalPoint(shore,760,shore.r+612));
 if(count===3)Object.assign(n.fleet[1],v.station(1));
 Object.assign(p,globalPoint(shore,23,shore.r+QUAY_EDGE+23.1),{h:shore.yaw-78*D});
 assert.ok(sailTo(n,marker));
 return v;
}
test('旧档中已顶住码头的僚舰 · 先收帆，确认艉后安全，再仅牵离一次且可中途读档',()=>{
 for(const count of [2,3]){
  const v=pinned(count),p=v.n.fleet.at(-1);
  let pulls=0,active=false,start=0,other;
  for(let i=1;i<=2400;i++){
   v.tick(.05,0);
   if(p.warp&&!active){pulls++;start=v.n.time;assert.ok(start>=9)}
   if(!p.warp&&active)assert.ok(Math.abs(v.n.time-start-32)<.55);
   active=!!p.warp;
   assert.ok(p.speed>=0&&(p.warpSpeed||0)<=1.1);
   if(active)assert.equal(v.orders.at(-1).speed,0);
   if(i===440){
    assert.ok(active&&checkCruise(v.c));
    other=new Convoy(parseArchive(serialized(v.c)));
   }else if(other){
    other.tick(.05,0);
    const b=other.n.fleet.at(-1);
    assert.ok(dist(p,b)<1e-6&&Math.abs(p.h-b.h)<1e-6);
   }
  }
  assert.ok(localPoint(shore,p).z>shore.r+QUAY_EDGE+90);
  assert.equal(v.n.impacts,0);assert.equal(pulls,1);
 }
});

test('手操、候锚、船尾受阻或没有触岸时，僚舰不获得自动倒车',()=>{
 const v=pinned(),p=v.n.fleet[2];
 v.n.anchor='up';v.n.time=10;
 const order=()=>freeBow(v,2,{speed:7,helm:.7},{pinned:1});
 Object.assign(v.n.fleet[1],xy(p,-67,0));assert.ok(!order().warp);
 Object.assign(v.n.fleet[1],v.station(1));
 v.n.anchor='drop';assert.ok(!order().warp);
 v.n.anchor='up';assert.ok(order().lock);
 stopCourse(v.n);assert.ok(!order().lock);assert.equal(p.warp,0);
 Object.assign(p,globalPoint(shore,23,shore.r+220));
 assert.ok(sailTo(v.n,marker));assert.ok(!order().lock);
});
