import test from 'node:test';
import assert from 'node:assert/strict';
import {D} from '../src/math.js';
import {berths} from '../src/game/archipelago.js';
import {planCourse,clear,caches,raiders,open,safePoint} from '../src/game/pilotage.js';
import {lights} from '../src/game/lights.js';
import {coasts,coastClearance,regions,regionAt,passageAt} from '../src/game/world/coasts.js';
import {recordCrossing,restoreCrossing,shoreReport} from '../src/game/world/story.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {clearanceAt,crossCurrent,keepOff} from '../src/game/shiphandling.js';
import {porcelain} from '../src/view/porcelain.js';
import {seaMap,mapHit} from '../src/ui/seaChart.js';
import {charted} from '../src/game/survey.js';

test('断瓷海 · 八港双向航路每段净空，既有信标和漂货留在水中',()=>{
 for(const p of [...berths,...lights.map(l=>l.where),...caches,...raiders])assert.ok(open(p,35),p.name);
 for(const p of berths){
  assert.equal(regionAt(p).id,p.id);
  for(const q of berths)if(q!==p){
   let at=p;
   for(const next of planCourse(p,q)){
    assert.ok(clear(at,next,40),p.name+' → '+q.name);
    at=next;
   }
   assert.equal(at.x,q.x);assert.equal(at.z,q.z);
  }
 }
 assert.ok(clear(berths[0],berths[1],45));
 assert.ok(!clear(berths[0],berths[4],45));
});
test('新陆地上的旧船队回水，船籍、任命、旧墨、推算误差保留，迁移幂等',()=>{
 const c=newCampaign(),v=new Convoy(c),n=v.n;
 const p={x:39000,z:-18000};
 assert.ok(coastClearance(p)<-500);
 assert.equal(clear(p,{x:p.x+20,z:p.z}),false);
 n.fleet.forEach((s,i)=>Object.assign(s,{x:p.x+i*200,z:p.z}));
 Object.assign(n.plot,{x:p.x+37,z:p.z-11});
 const ledger=()=>JSON.stringify([c.fleet,c.ships,c.watch,n.survey,n.fleet.map(s=>s.id)]);
 const old=ledger();
 assert.ok(restoreCrossing(c));
 assert.equal(ledger(),old);
 assert.equal(n.plot.x-n.fleet[0].x,37);
 assert.ok(n.fleet.every(s=>open(s,95)));
 assert.equal(restoreCrossing(c),false);
 validateState(c);
 const q=safePoint(p,100);
 assert.ok(Math.abs(clearanceAt(q)-coastClearance(q))<.01);
});
test('无未访港名、无自动落墨，救援按实际货箱和入港顺序触发',()=>{
 const n={time:0,underway:true,fleet:[berths[0]],collected:[],survey:{tiles:{}}},c={cruise:n,at:0};
 assert.equal(recordCrossing(c),'');
 for(const b of berths.slice(1))assert.ok(!shoreReport(c).includes(b.name));
 for(const r of regions.slice(1))assert.ok(!shoreReport(c).includes(r.name));
 n.collected.push(0);assert.match(recordCrossing(c),/袖口/);
 n.fleet[0]={x:21520,z:-12008,h:(162-90)*D};
 assert.match(recordCrossing(c),/白杠/);assert.match(recordCrossing(c),/黄旗.*升降梯/);
 assert.equal(recordCrossing(c),'');
 n.underway=false;c.at=1;assert.match(recordCrossing(c),/袖口.*钩/);
 c.at=2;assert.equal(recordCrossing(c),'');
 n.underway=true;n.collected.push(1,5);
 assert.match(recordCrossing(c),/困在盐阶/);assert.match(recordCrossing(c),/工牌/);
 n.underway=false;assert.match(recordCrossing(c),/接人/);assert.equal(recordCrossing(c),'');
 assert.ok(!charted(n.survey,berths[1]));assert.deepEqual(n.survey.tiles,{});
});
test('潮汐换向、天气缩短可视距离、远景和物理共用岸线',()=>{
 const p={x:20000,z:-12800};
 assert.ok(crossCurrent(p,(9-7.5)*375).x<-1);
 assert.ok(crossCurrent(p,(15-7.5)*375).x>1);
 const m=porcelain();
 m.userData.visibility(p,'mist');
 assert.ok(m.material.uniforms.reach.value<passageAt(p,0,'fair').visibility);
 for(const weather of ['mist','squall']){
  m.userData.visibility(berths[0],weather);
  assert.equal(m.visible,false);assert.equal(m.geometry.drawRange.count,0);
 }
 m.userData.visibility(berths[0],'fair');
 assert.ok(coastClearance(berths[0])>passageAt(berths[0],0,'fair').visibility+2200);
 assert.equal(m.visible,false);assert.equal(m.geometry.drawRange.count,0);
 // On this same route the western lip must still emerge in daylight.
 assert.ok(coastClearance(p)<passageAt(p,0,'fair').visibility);
 m.userData.visibility(p,'fair');
 assert.ok(m.visible&&m.geometry.drawRange.count>0);
 const xyz=m.geometry.attributes.position.array;
 assert.ok(xyz.every(Number.isFinite));
 const vertices=new Set();
 for(let i=0;i<xyz.length;i+=3)if(xyz[i+1]===0)vertices.add(xyz[i]+','+xyz[i+2]);
 for(const c of coasts)for(const q of c.capes)assert.ok(vertices.has(q.x+','+q.z));
 m.geometry.dispose();m.material.dispose();
});

test('新海图和灯塔簿不印陌生港名，点击留白只落铅笔点，已访港复现',()=>{
 const c=newCampaign();new Convoy(c);
 c.cruise.passage={};c.visited=[0];
 const map=seaMap(c),book=seaMap(c,'course',false,true);
 for(const p of berths.slice(1)){
  assert.ok(!map.includes(p.name),p.name);
  assert.ok(!book.includes(p.name),p.name);
 }
 const p=berths[5],canvas={width:1530,height:1200,_paper:{level:1,x:p.x,z:p.z},
  getBoundingClientRect:()=>({left:0,top:0,width:1530,height:1200})};
 assert.equal(mapHit(canvas,{clientX:765,clientY:600},c).key,undefined);
 c.visited.push(p.id);
 assert.ok(seaMap(c).includes(p.name));
 assert.equal(mapHit(canvas,{clientX:765,clientY:600},c).key,p.key);
});

test('船艏贴近断瓷崖时沿真实岸线退开',()=>{
 const c=newCampaign(),v=new Convoy(c),p=v.lead,s=v.info[0];
 const [a,b]=coasts[2].points,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 const q={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
 const sign=coastClearance({x:q.x+dz/len,z:q.z-dx/len})>0?1:-1;
 const nx=sign*dz/len,nz=-sign*dx/len;
 Object.assign(p,{x:q.x+nx*(s.length/2-1),z:q.z+nz*(s.length/2-1),h:Math.atan2(-nz,-nx),vx:-nx*2,vz:-nz*2});
 keepOff(v,0);
 assert.ok(coastClearance(p)>=s.length/2-.001);
 assert.equal(v.n.lastImpact.kind,'触礁');
});
