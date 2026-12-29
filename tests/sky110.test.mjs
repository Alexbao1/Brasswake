import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {D,angle} from '../src/math.js';
import {solarDay,watchSky} from '../src/game/almanac.js';
import {openGlass,closeGlass,pointGlass,glassAim,shootGlass} from '../src/ui/skyGlass.js';
import {catalogue,starMenu,starLine,skyRule,reading,doublePrint} from '../src/game/skyLines.js';
import {expose,freshLens,lensOK} from '../src/game/emberLens.js';

const watch=(time=0,x=-15000,z=-80000)=>({time,day:1,fleet:[{x,z,h:.2}],ember:freshLens()});
const choose=(n,err=0)=>{
 const a=starMenu(n,'fair',null)[0],b=a&&starMenu(n,'fair',null,a)[0];
 if(!b)return null;
 return doublePrint(n,reading(a,a.altitude/D+err),reading(b,b.altitude/D-err));
};
test('星表本体、日月和烬镜共享赤经赤纬，晨昏四区无预填船位',()=>{
 const {stars}=JSON.parse(readFileSync(new URL('../assets/night-sky.json',import.meta.url)));
 for(const [i,star] of Object.entries(catalogue))assert.deepEqual(stars[i].slice(0,2),star.slice(0,2));
 const bodies=new Set();let got=0,night=0;
 for(const [x,z] of [[-57000,-77555],[119000,-76555],[-41000,55745],[131000,51445]]){
  for(let i=0;i<48;i++){
   const n=watch(i*solarDay/48,x,z),p=choose(n);
   if(!p)continue;
   got++;night+=+watchSky(n.time,n.fleet[0]).night;
   assert.deepEqual(Object.keys(p),['at','t','pair']);
   for(let j=0;j<2;j++){
    const a=p.pair[j];bodies.add(a.body);
    assert.deepEqual(Object.keys(a),['body','name','alt']);
    assert.ok(Math.abs(skyRule.altitude(p,j,{x,z})-a.alt)<=.50001/3600);
    const l=skyRule.line(p,j,a.alt);
    assert.equal(l.length,81);
    assert.ok(l.every(pt=>Math.abs(skyRule.altitude(p,j,pt)-a.alt)<1e-7));
   }
  }
 }
 console.log({got,night,bodies:bodies.size});
 assert.ok(got>=150&&night>=60&&got-night>=60);
 for(let k of ['sun','moon','s47'])assert.ok(bodies.has(k));
 assert.equal(skyRule.read(7+59.9999/60),'8°00′00″');
});
test('云雾挡星，星光与太阳不叠，窄交角和失准不能印片',()=>{
 const n=watch(),a=starMenu(n,'fair',null)[0];
 assert.ok(a);assert.equal(starLine(n,'wind',null,a.kind),null);
 assert.deepEqual(starMenu(n,'fog',null),[]);
 assert.deepEqual(starMenu(n,'wind',null),[]);
 assert.equal(starLine(n,'fair',null,'s77777'),null);
 const r=reading(a,a.altitude/D);assert.equal(reading(a,a.altitude/D+.281),null);
 assert.equal(doublePrint(n,r,r),null);
 const rough=choose(n,.27),fine=choose(n);
 for(let i=0;i<2;i++){
  const actual=skyRule.altitude(fine,i,n.fleet[0]);
  assert.ok(Math.abs(fine.pair[i].alt-actual)<Math.abs(rough.pair[i].alt-actual));
 }
});
test('同时曝光一片，三片限额，重复或损坏的读数拒绝，重读不刷新',()=>{
 const n=watch(),p=choose(n);
 assert.equal(expose(n.ember,{...p,pair:[p.pair[0],p.pair[0]]}),false);
 assert.equal(expose(n.ember,p,true),true);assert.equal(n.ember.prints[0].combat,true);
 assert.equal(expose(n.ember,p),false);
 for(let i=1;i<=3;i++){n.time+=10;assert.equal(expose(n.ember,choose(n)),i<3)}
 const e=JSON.parse(JSON.stringify(n.ember));
 assert.equal(e.left,0);assert.ok(lensOK(e));
 for(let left of [1.1,4,-1])assert.ok(!lensOK({...e,left}));
 e.prints[0].pair[0].alt=Infinity;assert.ok(!lensOK(e));
});
test('镜口两读，取消第一角不扣片，第二角才落下读数，不更改推算或纸位',t=>{
 const doc=globalThis.document,desk={classList:{remove(){}},dataset:{}},root={classList:{toggle(){}}};
 t.after(()=>{globalThis.document=doc});
 globalThis.document={getElementById:k=>k==='glassDesk'?desk:k==='voyage'?root:null};
 let persisted=0,filtered=false;
 const n=watch(),v={n,a:{audio:{play(){}},persist(){persisted++},say(){}},view:{ocean:{useEmberLens(b){filtered=b}}},
  mode:'bow',convoy:{weather:'fair',cloud:null},lead:n.fleet[0],resetInput(){},releaseMark(){}};
 const measure=()=>{
  const q=v.instrument;
  pointGlass(v,angle(q.line.bearing-q.yaw)/.0035,(q.pitch-q.line.altitude)/.0035,false);
  glassAim(v);q.ready=true;shootGlass(v);assert.equal(q.inspect,false);
  q.ready=true;shootGlass(v);
 };
 openGlass(v);assert.match(desk.innerHTML,/烬镜 1\/2/);
 measure();assert.equal(n.ember.left,3);assert.equal(v.instrument.first.angle.name,'太阳');
 assert.ok(filtered);closeGlass(v);assert.ok(!filtered);assert.equal(persisted,0);
 openGlass(v);measure();openGlass(v,true);measure();
 assert.equal(v.instrument.fix,true);assert.equal(n.ember.left,2);assert.equal(persisted,1);
 assert.match(desk.innerHTML,/海图交会/);assert.doesNotMatch(desk.innerHTML,/格|修正|船位|舵手/);
 assert.ok(!n.lastFix&&!n.plot&&!n.sights&&!n.mark);assert.ok(!filtered);
});
