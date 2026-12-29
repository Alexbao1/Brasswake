// Run under the PORTS freeze110 hook while the 1.10 teams are integrating.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {D,dist,xy} from '../src/math.js';
import {berths,islets} from '../src/game/archipelago.js';
import {beaconCode,beaconGlass,beaconPulse,beaconStation} from '../src/game/beaconGeometry.js';
import {HULLS} from '../src/game/hulls.js';
import {open,clear,planCourse,within} from '../src/game/pilotage.js';
import {patrolFrame,tracksFor} from '../src/game/patrolRoutes.js';
import {baySites} from '../src/game/world/baySites.js';
import {afloatAt,bottomWatch} from '../src/game/world/shoals.js';
import {openWaterScale} from '../src/game/world/bluewater.js';
import {roadsteads,roadsteadRange,roadsteadVisible} from '../src/game/world/roadsteads.js';
import {roadsteadHuts} from '../src/view/roadsteadHuts.js';
import {roadsteadPulse,RoadsteadView} from '../src/view/roadsteadView.js';
import {smallIsland} from '../src/view/headlands.js';
import {GLASS,LAMP} from '../src/view/forge.js';
import {drawRoadsteads} from '../src/ui/roadsteadChart.js';
import {plotSpace} from '../src/ui/paperScale.js';

const flagship={...HULLS.citadel,lading:1};
const at=id=>roadsteads.find(s=>s.islet===id);
const ring=s=>[s,...Array.from({length:24},(_,i)=>xy(s,s.reach,0,i*15*D))];
const material=()=>new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const state=p=>({n:{fleet:[p],anchor:'up',underway:true,day:1,time:0},info:[flagship],weather:'fair'});

test('12 座公开小港只用原礁岛，八大港及八座原测灯编号维持独立',()=>{
 assert(Object.isFrozen(roadsteads));
 assert.equal(roadsteads.length,12);
 assert.deepEqual(berths.map(b=>b.id),[0,1,2,3,4,5,6,7]);
 assert.deepEqual(islets.filter(p=>p.beacon).map(p=>p.id),[3,9,15,21,27,33,39,45]);
 for(const k of ['name','id','islet','signal'])assert.equal(new Set(roadsteads.map(s=>s[k])).size,12);
 assert.deepEqual(roadsteads.filter(s=>islets[s.islet].beacon),[at(33)]);
 for(const s of roadsteads){
  const rock=islets[s.islet],station=beaconStation(rock);
  assert(Object.isFrozen(s)&&Object.isFrozen(s.lamp));
  assert.equal(s.id,'r'+rock.id);assert(!('port' in s||'key' in s));
  assert(s.work&&s.trade&&s.signal.endsWith(s.flashes));
  assert(dist(rock,s.lamp)<rock.r&&s.lamp.y>station.high);
  close(rock.x+station.x,s.lamp.x);close(rock.z+station.z,s.lamp.z);
  close(dist(rock,s),rock.r+490);
  close(dist(s,xy(rock,rock.r+490,0,s.h)),0);
  assert(!open(s.lamp)&&within(s));
 }
 const post=at(33);
 assert.deepEqual(post.lamp,beaconGlass(islets[33]));
 assert.equal(post.flashes,beaconCode(islets[33]));
 for(let i=0;i<120;i++)close(roadsteadPulse(post,.075*i),beaconPulse(islets[33],.075*i));
});

test('外锚地在湾内剧情和九条巡区外，保留一整圈和大船余量',()=>{
 const patrols=[...tracksFor({plotByHand:true}),tracksFor({passage:{bay:true}})[0]];
 assert.equal(patrols.length,9);
 for(const t of patrols){
  for(let i=0;i<360;i++){
   const p=patrolFrame(t,t.period*i/360);
   for(const s of roadsteads){
    assert(dist(p,s)-s.reach-t.leash-t.pad-t.length/360-flagship.length*.5>6800,s.name);
   }
  }
 }
 for(const s of roadsteads){
  assert(dist(s,berths[0])>20000);
  for(const p of baySites)assert(dist(s,p)>p.reach+s.reach+11000,s.name);
  assert(open(s,480)&&clear(s,xy(s,1750,0,s.h),300),s.name);
  assert(s.reach===165||s.islet===33&&s.reach===110);
  for(const p of ring(s)){
   assert(open(p,320),s.name);
   assert.equal(openWaterScale(state(p)),1);
   assert(roadsteadVisible(s,p,'fog'),s.name);
   for(let i=0;i<8;i++){
    const h=i*Math.PI/4;
    assert(afloatAt(p,flagship,h),s.name);
    assert.equal(bottomWatch(state({...p,h,anchored:true})),null);
   }
  }
 }
});

test('从最近大港进出都能接上原航路，末段满载龙骨不搁浅',()=>{
 for(const s of roadsteads){
  const port=berths.slice().sort((a,b)=>dist(s,a)-dist(s,b))[0];
  for(const [from,to] of [[port,s],[s,port]]){
   const line=planCourse(from,to,65);
   assert(line.length&&dist(line.at(-1),to)<.01,s.name);
   for(const [i,b] of line.entries())assert(clear(i?line[i-1]:from,b,65),s.name);
  }
  for(const offset of [-115,0,115]){
   for(let m=0;m<=1750;m+=25)assert(afloatAt(xy(s,m,offset,s.h),flagship,s.h+Math.PI),s.name);
  }
 }
});

test('能见限以灯室为圆心，实岸会挡住近灯，横偏也要看天气',()=>{
 for(const s of roadsteads){
  const fair=roadsteadRange(s,'fair'),fog=roadsteadRange(s,'fog'),wind=roadsteadRange(s,'wind');
  assert(fog<=wind&&wind<fair&&fog<=850);
  assert.equal(roadsteadRange(s,'set'),fair);
  assert.equal(roadsteadRange(s,'mist'),fog);
  assert.equal(roadsteadRange(s,{kind:'squall'}),wind);
  assert(!roadsteadVisible(s,null,'fair'));
  assert(!roadsteadVisible(s,s.lamp,'fair'));
  for(const weather of ['fair','wind','mist']){
   const d=roadsteadRange(s,weather),h=s.h+(s.islet===6?60*D:0);
   const just=xy(s.lamp,d-.2,0,h);
   assert(open(just,60)&&roadsteadVisible(s,just,weather),s.name);
   assert(!roadsteadVisible(s,xy(s.lamp,d+.2,0,h),weather));
  }
  for(const side of [-1000,1000]){
   const displaced=xy(s.lamp,1150,side,s.h);
   assert(open(displaced,60)&&roadsteadVisible(s,displaced,'fair'));
   assert(!roadsteadVisible(s,displaced,'fog'));
  }
 }
 for(const [s,p] of [[at(11),{x:14178,z:-51165}],[at(13),{x:66911,z:-63792}]]){
  assert(open(p,100)&&dist(p,s.lamp)<roadsteadRange(s,'fair'));
  assert(!roadsteadVisible(s,p,'fair'));
 }
});

test('高低两种真实岛体从锚圈看见灯玻璃，岸上工棚不伸出碰撞边界',()=>{
 const skin=material();
 for(const s of roadsteads){
  const rock=islets[s.islet],works=roadsteadHuts(s,skin);
  works.updateMatrixWorld(true);
  const pos=works.geometry.attributes.position;
  assert(pos.count/3<5000&&pos.count/3>1500);
  for(let i=0;i<pos.count;i++){
   assert(Number.isFinite(pos.getY(i))&&Math.hypot(pos.getX(i),pos.getZ(i))<rock.r,s.name);
  }
  const glass=new T.Vector3(s.lamp.x,s.lamp.y,s.lamp.z);
  for(const far of [false,true]){
   const ground=smallIsland(skin,rock,far);ground.updateMatrixWorld(true);
   for(const p of ring(s)){
    const eye=new T.Vector3(p.x,4,p.z),d=eye.distanceTo(glass);
    const ray=new T.Raycaster(eye,glass.clone().sub(eye).normalize(),0,d);
    const hits=ray.intersectObjects([ground,works]);
    const kind=v=>v.object.geometry.attributes.kind.getX(v.faceIndex*3);
    assert(hits.length,s.name);
    if(rock.beacon){
     assert(hits[0].object===ground&&d-hits[0].distance<2.32);
     assert(hits.some(v=>kind(v)===LAMP));
    }else{
     assert(hits[0].object===works&&kind(hits[0])===GLASS,s.name);
     assert(d-hits[0].distance<1.39);
    }
   }
   ground.geometry.dispose();
  }
  works.geometry.dispose();
 }
 skin.dispose();
});

test('灯号按秒重复，长短组与印刷灯号一致',()=>{
 for(const s of roadsteads){
  let last=false,n=0,seen='';
  for(let i=0;i<900;i++){
   const power=roadsteadPulse(s,i*.01);
   assert(power>=0&&power<=1);
   if(power>.5)n++;
   else if(last){
    seen+=n>=90?'长':'短';n=0;
    if(seen.length===s.flashes.length)break;
   }
   last=power>.5;
  }
  assert.equal(seen,s.flashes,s.name);
 }
});

test('远灯先于岛景，船位判距与镜头分离，等到宿主上屏才建岸，移远后释放',()=>{
 const scene=new T.Scene(),islands=new T.Group(),skin=material(),s=at(2);
 islands.userData.stream=()=>{};
 const v=new RoadsteadView({scene,material:skin,islands,camera:{position:s}});
 const i=roadsteads.indexOf(s),energy=()=>v.lights.geometry.attributes.power.getX(i);
 let disposed=0,shared=0;
 skin.addEventListener('dispose',()=>shared++);
 const visit=(p,weather='fair',t=.25)=>v.update({fleet:[p],plot:{x:s.x,z:s.z}},t,.05,weather);
 visit(berths[0]);assert(!v.lights.visible&&v.works.size===0);
 visit(xy(s.lamp,4200,0,s.h));
 assert(energy()>.9&&v.lights.visible&&v.works.size===0);
 visit(xy(s.lamp,4200,0,s.h),'fog');assert.equal(energy(),0);
 visit(s);assert.equal(v.works.size,0);
 const land=new T.Group();land.name='Reef '+s.islet;islands.add(land);
 visit(s,'mist');assert.equal(v.works.size,1);
 const body=v.works.get(s.id);
 assert(body.visible&&body.material!==skin&&body.material.opacity>.95);
 const points=v.lights;
 assert(points.material.depthTest&&!points.material.depthWrite);
 for(const obj of [body.geometry,body.material,points.geometry,points.material])
  obj.addEventListener('dispose',()=>disposed++);
 visit(s,'fair',1.5);assert.equal(energy(),0);
 visit(xy(islets[s.islet],islets[s.islet].r+2080,0,s.h));
 assert(!body.visible&&v.works.size===1);
 visit(s);assert.equal(v.works.get(s.id),body);
 visit(berths[0]);assert.equal(disposed,2);assert.equal(v.works.size,0);
 v.dispose();v.dispose();assert.equal(disposed,4);assert.equal(shared,0);
 assert.equal(scene.children.length,0);skin.dispose();
});

function paper(level,point){
 const canvas={width:1530,height:1200,_paper:{level,x:point.x,z:point.z}};
 const {at,k}=plotSpace(canvas),words=[],icons=[],arcs=[];
 const g=new Proxy({canvas,fillText:(word,x,y)=>words.push([word,x,y]),
  translate:(...p)=>icons.push(p),arc:(...p)=>arcs.push(p)},
  {get:(obj,k)=>obj[k]??(()=>{})});
 const room=drawRoadsteads(g,at,k);
 assert.deepEqual(Object.keys(canvas),['width','height','_paper']);
 return {at,k,words,icons,arcs,room};
}
test('全图 12 处锚名含南邮栈，十三档缩放印号、灯室和锚圈按同一投影，无己方热区',()=>{
 const full=paper(0,berths[0]);
 assert.deepEqual(full.words.map(a=>a[0]).sort(),roadsteads.map(s=>s.name).sort());
 assert.deepEqual(full.words,paper(0,berths[6]).words);
 for(const s of roadsteads)for(let i=0;i<=12;i++){
  const {at,k,words,icons,room,arcs}=paper(i/4,s);
  assert(words.some(row=>row[0]===s.name),s.name);
  assert(words.every(row=>roadsteads.some(q=>q.name===row[0]||q.signal===row[0])));
  assert(room.every(row=>row.length===4&&row.every(Number.isFinite)));
  if(k<.072)continue;
  assert(words.some(row=>row[0]===s.signal),s.name);
  if(i>=8){
   const [x,y]=at(s),[u,v]=at(s.lamp);
   assert(icons.some(([a,b])=>a===x&&b===y));
   assert(arcs.some(([a,b,r])=>a===x&&b===y&&r===s.reach*k));
   const light=arcs.some(([a,b,r])=>a===u&&b===v&&r===3.4);
   assert.equal(light,!islets[s.islet].beacon);
  }
 }
});
