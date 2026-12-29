import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,engagePatrol,moor,settle,validateState} from '../src/game/campaign.js';
import {berths,caches,raiders,brake,drive,toggleAnchor,startSalvage,takeCache,sailTo,Convoy,targetOf,islands,patrolPoint,planCourse} from '../src/game/voyage.js';
import {qty,roster} from '../src/game/company.js';
import {dist} from '../src/math.js';
import {legInfo} from '../src/game/routes.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {createBattle,order,tick} from '../src/sim/battle.js';
const seconds=(v,s,k=0)=>{for(let i=0;i<60*s;i++)v.step(1/60,k)};
const arrive=(v,p)=>{
 assert(sailTo(v.n,p));
 for(let i=0;i<27000;i++){
  v.step(1);
  if(p.kind==='enemy'){
   if(v.n.report)v.n.report=null;
   if(v.forced!=null||dist(v.lead,targetOf(v.c,p.key))<=325)return;
  }else if(v.n.anchor==='down')break;
 }
 assert.equal(v.n.anchor,'down');
 assert.equal(v.n.gear,0);assert(v.lead.speed<.1);
};

test('八个港口、货箱和巡逻点在海上，56 条航道均有可行解',()=>{
 for(const o of [...berths,...caches,...raiders.flatMap(p=>Array.from({length:40},(_,i)=>patrolPoint(p,i*1.2)))])
  assert(islands.every(r=>dist(r,o)>r.r+35),o.key);
 for(const p of berths)for(const q of berths)if(p!==q){
  const course=planCourse(p,q);
  assert.ok(course.length&&dist(course.at(-1),q)<.01);
 }
});

test('旗舰加速、左右舵、刹车与手动打断领航都作用于实舰',()=>{
 const c=newCampaign(),v=new Convoy(c),n=v.n,initial=v.lead.h;
 assert.match(drive(n),/起锚/);seconds(v,3,1);assert.equal(v.lead.h,initial);
 assert.equal(toggleAnchor(n),'');seconds(v,4);assert.equal(n.anchor,'up');
 drive(n,3);seconds(v,4);
 assert(v.lead.speed>3&&v.lead.speed<7&&v.lead.x<20);
 seconds(v,9);assert(v.lead.speed>12&&v.lead.x>105);
 seconds(v,4,-1);assert(v.lead.h<initial-.17);
 const port=v.lead.h;
 seconds(v,1,1);assert(v.lead.h<port-.035,'反舵后先消掉原有转势');
 seconds(v,7,1);assert(v.lead.h>initial+.07);
 assert(sailTo(n,berths[5]));seconds(v,.1,1);
 assert.equal(n.path.length,0);assert.equal(n.going,'');
 brake(n);seconds(v,2);assert(v.lead.speed>3);seconds(v,12);assert(v.lead.speed>3);
 seconds(v,36);assert.equal(v.lead.speed,0);
 const still=v.lead.h;seconds(v,1,1);
 assert.equal(v.lead.drive,'twin');assert(v.lead.h>still&&v.lead.h<still+.04);
 assert(v.lead.pivot>0);toggleAnchor(n);seconds(v,3);
 const before=structuredClone(v.lead);seconds(v,1);
 assert.deepEqual(v.lead,before);
 assert.equal(c.day,1);assert.equal(c.credits,10800);
});

test('四种队形在固定步长下可以绕岬角，保存后舰队位置、航向、航点和剩余航程保留',()=>{
 for(const form of ['wedge','wake','abreast','screen']){
  const c=newCampaign(),v=new Convoy(c);
  v.n.form=form;assert(sailTo(v.n,berths[1]));seconds(v,7);
  const restored=parseArchive(serialized(c)),other=new Convoy(restored);
  assert.deepEqual(other.n,v.n);
  for(const z of [v,other]){
   for(let i=0;i<18000&&z.n.anchor!=='down';i++)z.step(1);
   assert(dist(z.lead,berths[1])<38);
   assert.equal(z.n.anchor,'down');
   assert(z.n.fleet.slice(1).every((o,i)=>dist(o,z.station(i+1))<90));
  }
  assert.deepEqual(v.lead,other.lead);
 }
});

test('货箱只能近距离领取一次，离岸和驶过泊位不结账，靠港只结算一次',()=>{
 const c=newCampaign(),v=new Convoy(c);
 assert.equal(takeCache(c,0),0);
 assert(moor(c,1));assert(engagePatrol(c,0));
 arrive(v,caches[0]);
 assert(dist(caches[0],v.lead)>32);assert.equal(takeCache(c,0),0);
 assert.equal(startSalvage(c,0),'');v.step(1);assert.equal(qty(c.cargo,'grain'),0);
 v.step(24);assert.equal(v.action.count,12);assert.equal(takeCache(c,0),0);
 assert.equal(qty(c.cargo,'grain'),12);assert(!targetOf(c,'c0'));
 const r=legInfo(c,0,1);arrive(v,berths[1]);assert.equal(c.at,0);assert.equal(c.day,1);
 assert.equal(moor(c,1),'');assert.equal(c.day,1+r.days);assert.equal(c.credits,10800-r.cost);
 const old=JSON.stringify(c);assert(moor(c,1));assert.equal(JSON.stringify(c),old);
});

test('返航不收费，换旗舰后海面真实编成对应船坞顺序，旧版无位置的生涯可进海面',()=>{
 const c=parseArchive(serialized(newCampaign()));assert(!c.cruise);
 const first=new Convoy(c);assert.equal(moor(c,0),'');assert.equal(c.credits,10800);assert.equal(c.day,1);
 assert.equal(roster(c,c.fleet[1],'flag'),'');
 const next=new Convoy(c);assert.notEqual(first.lead.id,next.lead.id);
 assert.deepEqual(next.n.fleet.map(q=>q.id),c.fleet);
 next.n.gear=77;assert.throws(()=>validateState(c),/位置/);
});

test('巡逻接战沿用生涯实舰，战报写回原海域，不重复领赏',()=>{
 const c=newCampaign(),v=new Convoy(c);
 arrive(v,targetOf(c,'e0'));const {time,plot,fleet}=structuredClone(v.n);
 assert.equal(engagePatrol(c,0),'');assert.deepEqual(c.battle.spec.friends.map(q=>q.id),c.fleet);
 const w=createBattle(c.battle.spec);
 order(w,[w.flag],'attack',{target:c.fleet.length+1});
 while(!w.outcome)tick(w);
 assert.equal(settle(c,w.outcome),'');assert(c.reportBattle.atSea);
 const saved=parseArchive(serialized(c));
 const after=new Convoy(saved);
 const elapsed=Math.min(w.outcome.time,w.limit),dx=after.lead.x-fleet[0].x,dz=after.lead.z-fleet[0].z;
 assert.equal(after.n.time,time+elapsed);
 const track=w.outcome.atSea,{unlogged,...paper}=after.n.plot;
 assert(track.run>=Math.hypot(track.x,track.z)-1e-6&&track.run>0);
 assert.equal(track.h,w.ships[0].h);
 assert(unlogged>(plot.unlogged||0)&&Number.isFinite(unlogged));
 assert.deepEqual(paper,{...plot,battleAt:time+elapsed,afloat:plot.afloat+elapsed});
 // The battle moved the flagship. Only the residual is a tidal set.
 const set=Math.hypot(dx-track.x,dz-track.z);
 assert(set>0&&set<=2.7*elapsed+1e-6);
 assert.equal(after.n.fleet.length,fleet.length);
 for(const [i,u] of after.n.fleet.entries()){
  assert.equal(u.id,fleet[i].id);assert.equal(u.h,i?fleet[i].h:track.h);assert.equal(u.speed,0);
  assert(Math.hypot(u.x-fleet[i].x-dx,u.z-fleet[i].z-dz)<1e-6);
 }
 assert(!targetOf(saved,'e0'));
 const before=saved.credits;assert(settle(saved,w.outcome));assert.equal(saved.credits,before);
 assert.equal(saved.memories.length,1);
});
