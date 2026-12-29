import test from 'node:test';
import assert from 'node:assert/strict';
import {baySites} from '../src/game/world/baySites.js';
import {drawBaySites} from '../src/ui/bayAtlas.js';
import {plotSpace} from '../src/ui/paperScale.js';
import {berths,islands,obstacleGroups} from '../src/game/archipelago.js';
import {clear,open,caches} from '../src/game/pilotage.js';
import {PATROL_ROUTES} from '../src/game/patrolRoutes.js';
import {HULLS} from '../src/game/hulls.js';
import {observer,sightRange} from '../src/game/survey.js';
import {coastClearance} from '../src/game/world/coasts.js';
import {afloatAt} from '../src/game/world/shoals.js';
import {sounding,shoalHeads} from '../src/game/world/shoalField.js';
import {causeways,onDyke,relayRock,zeroPoint} from '../src/game/world/meridian.js';
import {dist} from '../src/math.js';
import {box,eye,patrolWaters,footprints,gap,shortOf,runs,sweep} from '../qa/world/coves19/waters.mjs';

const site=key=>baySites.find(p=>p.key===key);
const home=berths[0],arch=site('arch'),white=site('white'),yellow=site('yellow');
const keys='white yellow vane belfry station veil dome arch wreck salt nets blow'.split(' ');
const rockGap=(p,rocks)=>Math.min(...rocks.map(o=>dist(p,o)-o.r));
const teeth=shoalHeads.flatMap(q=>q.teeth);
const largest=Object.values(HULLS).reduce((a,b)=>a.length>=b.length?a:b);
const contactGap=(a,b)=>Math.min(...footprints.map(p=>gap(a,b,p)));

test('12 个模型键各一处，近湾三景、出湾五景和外堤四景，口信不报精确坐标',()=>{
 assert.deepEqual(baySites.map(p=>p.key).sort(),[...keys].sort());
 assert.equal(new Set(baySites.map(s=>s.name)).size,12);
 const bands=[0,0,0];
 for(const p of baySites){
  assert.equal(p.key,p.kind);
  assert.ok([p.x,p.z,p.h,p.reach].every(Number.isFinite));
  assert.ok(p.reach>=400&&p.reach<=700);
  assert.ok(p.name&&p.rumor&&p.find&&p.rumor!==p.find);
  assert.doesNotMatch(p.rumor+p.find,/\d|°|坐标|自动导航|零点城|击沉奖励/);
  assert.ok(!baySites.some(q=>p.rumor.includes(q.name)));
  const d=dist(home,p);
  assert.ok(d>p.reach+180&&d<13000);
  bands[d<2000?0:d<7100?1:2]++;
  for(const other of baySites)if(p!==other){
   const pair=[white,yellow].includes(p)&&[white,yellow].includes(other);
   assert.ok(dist(p,other)>=(pair?350:900),p.key+' '+other.key);
  }
 }
 assert.deepEqual(bands,[3,5,4]);
});

test('箱边的白灯与两根真柱同线，黄灯错开，横移后可以辨开两柱',()=>{
 assert.deepEqual([box.x,box.z],[1186,552]);
 assert.deepEqual([white.x,white.z,yellow.x,yellow.z],[1418,326,1500,690]);
 assert.equal(white.h,Math.atan2(326-552,1418-1186));
 const [lamp,near,far]=footprints.filter(p=>p.key==='white');
 const off=(p,a,b)=>gap(a,b,{x:p.x,z:p.z});
 assert.ok(Math.abs(dist(lamp,near)-65)<1e-6&&Math.abs(dist(lamp,far)-135)<1e-6);
 assert.ok(off(lamp,box,far)<1e-6&&off(near,box,far)<1e-6);
 assert.ok(off(yellow,box,far)>290);
 const side={x:box.x-95*Math.sin(white.h),z:box.z+95*Math.cos(white.h)};
 assert.ok(off(lamp,side,far)>20&&off(near,side,far)>10);
 assert.ok(contactGap(box,side)>150);
 for(const p of [white,yellow]){
  assert.ok(dist(box,p)+84<p.reach);
  assert.ok(dist(box,p)<sightRange(true));
 }
 assert.ok(contactGap(home,box)>300);
});

test('从铁桥西南看钟礁，旧堤、断桥、钟架与中央位于同一轴上，礁后看不到桥',()=>{
 const d=causeways.find(p=>p.id==='sail'),a=eye(arch);
 assert.deepEqual(onDyke(d,d.length*2.5-650),{x:arch.x,z:arch.z});
 assert.ok(gap(d.head,zeroPoint,relayRock)+relayRock.r<1);
 assert.ok(gap(d.head,zeroPoint,arch)<1);
 assert.ok(gap(a,relayRock,arch)<.5);
 assert.ok(Math.abs(Math.cos(a.h-arch.h))<.002);
 const back=onDyke(d,d.length*2.5+280),face=shortOf(back,arch,16);
 assert.ok(open(back,75)&&dist(back,arch)<sightRange(false));
 assert.equal(observer({fleet:[back]},face,sightRange(false)).spotter,-1);
 assert.ok(!clear(back,face,2));
 assert.ok(clear(a,shortOf(a,arch,16),2));
});

test('每个观察位可由外锚地或箱旁直抵，检查满载龙骨、视线和两条探索支路',t=>{
 let min=Infinity;
 function check(a,b){
  min=Math.min(min,contactGap(a,b));
  assert.ok(clear(a,b,75)&&contactGap(a,b)>80);
  const n=Math.ceil(dist(a,b)/65),h=Math.atan2(b.z-a.z,b.x-a.x);
  for(let i=0;i<=n;i++){
   const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n,h};
   assert.ok(afloatAt(p,HULLS.freight)&&afloatAt(p,largest));
  }
 }
 for(const p of baySites){
  const a=eye(p),face=shortOf(a,p,16);
  assert.ok(coastClearance(p,500)>=500&&rockGap(p,islands)>500&&rockGap(p,teeth)>500,p.key);
  assert.ok(open(a,85)&&dist(a,p)<p.reach);
  assert.equal(observer({fleet:[a]},face,p.reach-16).spotter,0);
  assert.equal(observer({fleet:[a]},face,dist(a,p)-17).spotter,-1);
  assert.ok(afloatAt(a,largest)&&afloatAt(a,HULLS.freight));
  check(home,a);if(dist(a,box)>0)check(box,a);
 }
 for(const legs of Object.values(runs))for(let i=1;i<legs.length;i++)check(legs[i-1],legs[i]);
 t.diagnostic('各段中心线离地标保守外包最近 '+min.toFixed(1)+' m');
});

test('晴天直达能看见景物，完整收录需要绕航。雾中看不见首段风车，出港不自动收录',t=>{
 const trip=(key,r=sightRange(false),claim=false)=>sweep(runs[key],r,claim);
 const near=trip('box'),fog=trip('box',sightRange(true)),local=trip('box',710);
 assert.deepEqual(near.seen.sort(),['vane','white','yellow']);
 assert.deepEqual(fog.seen.sort(),['white','yellow']);
 assert.ok(fog.pct<local.pct&&local.pct<=near.pct);
 assert.ok(baySites.every(p=>dist(p,home)>p.reach));
 const bridge=trip('bridge'),read=trip('bridge',1040,true);
 assert.ok(bridge.pct>=85&&bridge.peak<=4&&bridge.maxGap<=600);
 assert.ok(read.seen.includes('arch')&&!read.seen.includes('salt')&&!read.seen.includes('belfry'));
 const streams=['box','post','salt'].map(key=>trip(key,1040,true).seen);
 assert.deepEqual([...new Set(streams.flat())].sort(),[...keys].sort());
 assert.ok(streams[1].includes('belfry')&&!streams[1].includes('salt'));
 assert.ok(streams[2].includes('nets')&&!streams[2].includes('belfry'));
 t.diagnostic('外锚地至铁桥前 230 m，每 25 m 取样，晴天范围覆盖 '+bridge.pct+'%，落入收录距离 '+read.seen.length+' 处');
});

test('盐场护运、旧堤听钟的巡区与旧防区、主航线和岸外礁牙分开',()=>{
 const [salt,bell]=patrolWaters;
 assert.ok(dist(salt,bell)>salt.r+bell.r+840);
 assert.ok(salt.z>site('salt').z&&dist(salt,site('salt'))<1500);
 assert.ok(gap(relayRock,zeroPoint,bell)+bell.r<1);
 for(const p of patrolWaters){
  assert.ok(open(p,p.r+420));
  assert.ok(rockGap(p,teeth)>p.r+420);
  assert.ok(rockGap(p,footprints)>p.r+500);
  for(const q of [...caches,...berths,box])assert.ok(dist(p,q)>p.r+2500);
  for(const route of PATROL_ROUTES.slice(0,6)){
   const dx=Math.max(0,route.left-p.x,p.x-route.right),dz=Math.max(0,route.top-p.z,p.z-route.bottom);
   assert.ok(Math.hypot(dx,dz)-p.r-route.pad-route.leash>4000);
  }
  for(const legs of Object.values(runs))for(let i=1;i<legs.length;i++)assert.ok(gap(legs[i-1],legs[i],p)>420);
  for(const r of [0,p.r,p.r+420])for(let i=0;i<36;i++){
   const h=i*Math.PI/18,q={x:p.x+Math.cos(h)*r,z:p.z+Math.sin(h)*r,h:h+Math.PI/2};
   assert.ok(!sounding(q)&&afloatAt(q,largest));
  }
 }
});

// Minimal Canvas2D recorder. No ship transform, contact list, quest state or
// unexplored point can be read to choose a name, adjust an offset or zoom.
function paper(tide,level=1.5,x=4660,z=4310){
 const drawn=[],text=[],projections=[],commands=[];
 const canvas={width:1530,height:1200,_paper:{x,z,level},_points:[],_labels:[]};
 const ctx=new Proxy({canvas,
  measureText:name=>({width:name.length*23}),
  translate:(x,y)=>drawn.push([x,y]),
  fillText:(name,x,y)=>text.push([name,x,y])
 },{get:(o,k)=>k in o?o[k]:(...args)=>commands.push([k,...args])});
 const {at,k}=plotSpace(canvas);
 const game={tide,get cruise(){throw Error('read true position')}};
 drawBaySites(ctx,p=>{projections.push(p.key);return at(p)},game,k);
 assert.deepEqual(canvas._points,[]);assert.deepEqual(canvas._labels,[]);
 assert.equal(commands.filter(([k])=>k==='save').length,commands.filter(([k])=>k==='restore').length);
 return {drawn,text,projections,commands};
}
test('未知、坏键、旧档、只有 solved 都不投影。重复发现只绘一次，不开导航入口',()=>{
 for(const tide of [undefined,null,{}, {sites:'arch'},{sites:[],solved:keys},{sites:['p0','constructor','unknown'],solved:keys}]){
  const p=paper(tide);assert.deepEqual(p.projections,[]);assert.deepEqual(p.drawn,[]);assert.deepEqual(p.text,[]);
 }
 const only=paper({sites:['white','white','missing'],solved:['arch']});
 assert.deepEqual(only.projections,['white']);
 assert.deepEqual(only.text.map(t=>t[0]),[white.name]);
 assert.deepEqual(only,paper({sites:['white']}));
 assert.notDeepEqual(only.commands,paper({sites:['white'],solved:['white']}).commands);
 assert.deepEqual(paper({sites:['arch']},3,0,0).drawn,[]);
 assert.deepEqual(paper({sites:[]}).drawn,[]);
});

test('全图到港图的 13 个尺度共用米制投影，收录顺序不改变纸标，不改玩家数据',()=>{
 const tide=Object.freeze({sites:Object.freeze([...keys]),solved:Object.freeze(['salt','arch'])});
 for(let i=0;i<=12;i++){
  const level=i/4,x=1130,z=520,canvas={width:1530,height:1200,_paper:{x,z,level}};
  const {at,k}=plotSpace(canvas);
  const result=paper(tide,level,x,z);
  const expected=baySites.map(at).filter(([u,v])=>u>=0&&u<=1530&&v>=0&&v<=1200);
  assert.deepEqual(result.drawn,expected);
  assert.deepEqual(result,paper({sites:[...keys].reverse(),solved:['arch','salt']},level,x,z));
  if(k<.072)assert.deepEqual(result.text,[]);
 }
 const summary=paper(tide);
 assert.equal(summary.text.length,12);
 for(const [name,x,y] of summary.text)for(const [other,u,v] of summary.text){
  if(name!==other)assert.ok(Math.abs(x-u)>(name.length+other.length)*11.5||Math.abs(y-v)>26,name+'/'+other);
 }
});

test('不把景物写进原海岸，不使用已印港名代替发现',()=>{
 assert.ok(berths.every(p=>!keys.includes(p.key)));
 assert.ok(islands.every(p=>!keys.includes(p.key)));
 assert.ok(obstacleGroups.includes(islands));
 assert.equal(paper({sites:berths.map(b=>b.key)}).text.length,0);
});
