import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,newCampaign,moor} from '../src/game/campaign.js';
import {Convoy,checkCruise,brake,raiders,warpOff,sailTo} from '../src/game/voyage.js';
import {shores,islets,globalPoint} from '../src/game/archipelago.js';
import {addShip,capacity,deposit,roster} from '../src/game/company.js';
import {FOUNDERS} from '../src/game/founder.js';
import {afloatAt,shipDraft,bottomWatch,feelBottom,keelSounding,escortRelease} from '../src/game/world/shoals.js';
import {sounding,shoalHeads,headDepth,isobath,bottomKind,reefSight} from '../src/game/world/shoalField.js';
import {coasts} from '../src/game/world/coasts.js';
import {inland} from '../src/game/world/geometry.js';
import {clear,within} from '../src/game/pilotage.js';
import {steerShip,keepOff} from '../src/game/shiphandling.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {dist,angle} from '../src/math.js';

const grow=c=>{
 for(const type of ['freight','regent','dawn','skiff','osprey','dock','ark','roost','leviathan','citadel']){
  c.nextShip+=7;
  addShip(c,type,'阵位练习',{name:'试航艇'+c.nextShip});
 }
 roster(c,c.fleet.at(-1),'flag');
};
const place=(lead,id,full=false,form='screen',dock=false,cells=null)=>{
 const c=newCampaign({lead,founder:{},seed:1731});
 c.at=id;new Convoy(c);moor(c,id);
 if(full)grow(c);
 c.cruise.form=form;
 if(dock)c.cruise.tiedAt=id;
 if(cells)c.cruise.custom=Object.fromEntries(c.fleet.slice(1).map((id,i)=>[id,cells[i]]));
 deposit(c.cargo,'grain',capacity(c));
 return new Convoy(c);
};
const tip=shoalHeads.find(b=>b.source.port===0),sand={h:Math.PI/2,x:islets[0].x,z:islets[0].z+islets[0].r};
function approach(b,theta,lead='kite',d=null,speed=0){
 const c=startCareer({seed:42,lead}),v=new Convoy(c);
 const {n,info,lead:p}=v,s=info[0],ux=Math.cos(b.h),uz=Math.sin(b.h),bow=Math.abs(Math.cos(theta))*(s.length-s.beam)*.5+s.beam*.5;
 const resting=b.teeth?b.teeth[1].r+isobath(b.teeth[1],shipDraft(s)):isobath(islets[0],shipDraft(s));
 const off=bow+(d??(resting-.5));
 Object.assign(p,{x:b.x+ux*off,z:b.z+uz*off,h:angle(b.h+theta),speed,shaft:speed,vx:speed?-ux*speed:0,vz:speed?-uz*speed:0,anchored:false});
 n.anchor='up'; n.gear=speed?3:0;
 for(const r of raiders)n.respite[r.id]=c.day+100;
 return v;
}


const cells=Array.from({length:81},(_,i)=>i).filter(i=>i!==40);
const allGrids=Array.from({length:8},(_,k)=>cells.concat(cells).slice(k*11,k*11+11));
const base=['wedge','wake','abreast','screen'];
function* cases(){
 for(const [large,leads] of [[false,FOUNDERS],[true,['kite']]])for(const lead of leads)
 for(const id of shores.map(q=>q.port))for(const dock of [false,true])
 for(const form of (large?[...base,...allGrids]:base)){
  const grid=Array.isArray(form)?form:null;
  yield place(lead,id,large,grid?'custom':form,dock,grid);
 }
}

test('八港外锚地、带缆复航，四阵和自选的全部 80 格能安放满载船队',()=>{
 let count=0,ships=0;
 for(const v of cases()){
  count++;
  const {n,info}=v;
  assert.equal(n.impacts,0);
  if(n.form==='custom')assert.equal(n.fleet.length,12);
  for(const [i,p] of n.fleet.entries()){
   const s=info[i];ships++;
   assert.equal(s.lading,1);
   assert.ok(afloatAt(p,s),[v.c.at,n.form,i].join('/'));
   assert.equal(bottomWatch(v,i),null);
   for(let j=0;j<i;j++)assert.ok(dist(n.fleet[j],p)>(s.length+info[j].length)/2+4);
  }
 }
 assert.equal(count,448);assert.equal(ships,2816);
});

test('疏浚引道不把栈桥背后的岸当作前方暗礁，外岬仍然示警',()=>{
 const v=place('kite',0,true);
 for(const s of v.info)for(const land of shores){
  for(const x of [-45,0,45])for(const d of [200,290,470,650]){
   const h=angle(land.yaw-Math.PI/2);
   const p={...globalPoint(land,x,land.r+d),h,speed:11,vx:11*Math.cos(h),vz:11*Math.sin(h)};
   assert.equal(bottomWatch({n:{fleet:[p]},info:[s]}),null);
  }
 }
 assert.equal(shoalHeads.length,44);
 for(const b of shoalHeads){
  assert.equal(sounding(b).depth,headDepth);
  const p={x:b.x+420*b.nx,z:b.z+420*b.nz,h:angle(b.h+Math.PI),speed:15,vx:-b.nx*15,vz:-b.nz*15};
  const warning=bottomWatch({n:{fleet:[p]},info:v.info});
  assert.equal(warning.stage,'ahead');assert.equal(warning.kind,'reef');
  assert.equal(warning.hint.includes('双球标'),b.source.port!=null||!!b.source.beacon);
  assert.equal(warning.depth,null);
  for(const key of ['x','z','h','bearing','id','target'])assert.ok(!(key in warning));
  // At the planner's closest 53 m straight leg, even the loaded citadel
  // can run abeam of this ledge without the keel touching the rock.
  const q={x:b.x+35*b.nx,z:b.z+35*b.nz,h:b.h+Math.PI/2};
  assert.ok((keelSounding(q,v.info[0])?.depth??9)>shipDraft(v.info[0]));
 }
});

test('同一处沙底，空舱过得去，满载坐滩，后退瞭望随实际航迹',()=>{
 const v=approach(sand,Math.PI);
 const {lead:p}=v,s=v.info[0];
 const empty={...s,lading:0},full={...s,lading:1};
 p.z=sand.z+s.length/2+(shipDraft(empty)+shipDraft(full))/.32;
 assert.ok(keelSounding(p,s).depth>shipDraft(empty));
 assert.equal(bottomWatch({...v,info:[empty]}).stage,'shoal');
 assert.equal(bottomWatch({...v,info:[full]}).stage,'aground');
 const w=approach(tip,0,'kite',110,5);w.lead.speed=-5;
 assert.match(bottomWatch(w).title,/船尾.*暗礁/);
 w.lead.h+=Math.PI/2;
 assert.match(bottomWatch(w).title,/右舷.*暗礁/);
 w.lead.h-=Math.PI/2;
 w.lead.vx*=-1;w.lead.vz*=-1;
 assert.equal(bottomWatch(w),null);
});

function outward(c,j){
 const a=c.points[j],b=c.points[(j+1)%c.points.length],l=dist(a,b),p={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
 const ux=(a.z-b.z)/l,uz=(b.x-a.x)/l;
 const sign=inland({x:p.x+ux*2,z:p.z+uz*2})?-1:1;
 const nx=ux*sign,nz=uz*sign;
 return {...p,nx,nz,h:Math.atan2(nz,nx)};
}
function approachRay(c,j,phi){
 const d=400;
 const b=outward(c,j);
 const xx=b.nx,zz=b.nz;
 b.nx=xx*Math.cos(phi)-zz*Math.sin(phi);b.nz=zz*Math.cos(phi)+xx*Math.sin(phi);b.h+=phi;
 const p={x:b.x+b.nx*d,z:b.z+b.nz*d,h:angle(b.h+Math.PI),speed:15,vx:-b.nx*15,vz:-b.nz*15};
 const entry={x:b.x+80*b.nx,z:b.z+80*b.nz};
 if(within(p)&&within(b)&&clear(p,entry,45))return p;
}

test('斜向横过长崖段中部也应预警，不能等抵达端点才报',()=>{
 const s={length:64,beam:11.5,lading:1};
 for(const c of coasts){
  // A headland can cut across just one bearing. Select by geography
  // alone, keeping the longest unobstructed face for each bearing.
  const edges=c.points.map((a,j)=>({j,l:dist(a,c.points[(j+1)%c.points.length])})).sort((a,b)=>b.l-a.l);
  for(const phi of [-.53,0,.53]){
   let p;
   for(const {j} of edges){
    p=approachRay(c,j,phi);
    if(p)break;
   }
   const label=c.name+' / '+phi;
   assert.ok(p,'无可直达岸段 '+label);
   assert.ok(afloatAt(p,s),label);
   const m=bottomWatch({n:{fleet:[p]},info:[s]});
   assert.equal(m?.stage,'ahead',label);
   assert.equal(m.kind,bottomKind(c),label);
  }
 }
});

function runout(s,weather,delay=0,b=tip,fraction=1){
 const p={x:0,z:0,h:angle(b.h+Math.PI),speed:s.speed*fraction,shaft:s.speed*fraction,canvas:fraction,gear:3,anchored:false,vx:-b.nx*s.speed*fraction,vz:-b.nz*s.speed*fraction,rudder:0,wheel:0};
 const v={n:{fleet:[p],path:[],time:0,impacts:0,anchor:'up'},vessels:[{health:1}],bumps:{},info:[s],weather};
 const n=v.n,dt=.05;
 let d=875;
 for(;d>0;d-=2){
  p.x=b.x+b.nx*(d+s.length*.5);p.z=b.z+b.nz*(d+s.length*.5);
  if(bottomWatch(v))break;
 }
 const start={...p};
 assert.ok(d>0&&dist(p,b)<=reefSight(weather));
 for(let i=0;i<5000&&p.speed>.42;i++){
  n.time+=dt;const on=n.time<delay;
  steerShip(p,s,{wind:p.h,helm:0,speed:on?s.speed*fraction:0},dt,{x:0,z:0},n.time);
  feelBottom(v,0,dt);keepOff(v,0);
 }
 assert.ok(p.speed<=.42);
 assert.equal(n.impacts,0);
 assert.ok(dist(start,p)<d-18);
}

test('满载新惯性，见礁三秒后才收速，晴天全速、浓雾预先降到 65% 留有余水',()=>{
 for(const s of place('kite',0,true).info){
  runout(s,'',3);runout(s,'fog',3,tip,.65);
 }
});

const waitTicks=(v,count)=>{
 for(let i=0;i<count;i++)v.tick(.05,0);
};
const resume=v=>{
 const w=new Convoy(parseArchive(serialized(v.c)));
 assert.deepEqual(w.n.plot,v.n.plot);
 assert.deepEqual(w.n.fleet,v.n.fleet);
 assert.deepEqual(w.c.watch,v.c.watch);
 assert.equal(w.n.impacts,v.n.impacts);
 return w;
};

test('真航行进浅、持续顶住、收帆放艇和中途读档，硬礁只伤一次，沙滩无损',()=>{
 for(const b of [tip,sand]){
  const v=approach(b,Math.PI,'kite',55,12.3);
  v.lead.canvas=1;
  const phases=[];
  for(let i=0;i<500;i++){
   const report=bottomWatch(v);
   assert.equal(report?.kind,b===tip?'reef':'sand');
   if(phases.at(-1)!==report.stage)phases.push(report.stage);
   v.tick(.05,0);
  }
  assert.deepEqual(phases,['ahead','shoal','aground']);
  assert.equal(v.n.impacts,b===tip?1:0);
  assert.equal(v.vessels[0].health<1,b===tip);
  if(b===tip)assert.equal(v.n.lastImpact.kind,'触礁');
  const w=resume(v);
  waitTicks(w,200);
  assert.equal(w.vessels[0].health,v.vessels[0].health);
  assert.match(warpOff(w.n,w.info[0]),/X/);
  brake(w.n);waitTicks(w,50);
  assert.equal(warpOff(w.n,w.info[0]),'');
  waitTicks(w,250);
  const u=resume(w);
  waitTicks(u,460);
  assert.equal(u.n.impacts,v.n.impacts);
  assert.equal(u.vessels[0].health,v.vessels[0].health);
  assert.equal(bottomWatch(u),null);
  assert.equal(u.bumps['tow:0'],undefined);
  assert.equal(u.bumps['bottom:0'],undefined);
  assert.ok(checkCruise(u.c));
 }
});

test('旧档正压在新测浅底，静止不补伤，不改推算误差，四个方向都能拉出',()=>{
 for(const b of [tip,sand])for(const theta of [0,Math.PI,Math.PI/2,-Math.PI/2]){
  const v=approach(b,theta);
  // This is a passage in progress. A zero-length leg is sampled again
  // at launch, which legitimately adds pencil marks to an empty log.
  v.n.legMiles=v.n.sailed=dist(v.lead,v.n.plot);
  delete v.n.navigation;
  Object.assign(v.n.plot,{x:v.lead.x+37,z:v.lead.z-13});
  const w=resume(v),origin={...w.lead};
  assert.equal(bottomWatch(w).stage,'aground');
  w.tick(.05,0);
  assert.ok(dist(w.lead,origin)<.1);
  assert.equal(warpOff(w.n,w.info[0]),'');
  waitTicks(w,638);
  assert.ok(dist(w.lead,origin)>28&&dist(w.lead,origin)<34);
  assert.equal(bottomWatch(w),null);assert.equal(w.n.impacts,0);
  assert.ok(checkCruise(w.c));
 }
});

function pinnedEscort(b,theta,auto=true){
 const c=newCampaign({lead:'kite',founder:{},seed:1731}),v=new Convoy(c);
 const {n,info,lead:o}=v,p=n.fleet[1],s=info[1],nx=Math.cos(b.h),nz=Math.sin(b.h);
 const origin=d=>({x:b.x+nx*d,z:b.z+nz*d});
 const bow=Math.abs(Math.cos(theta))*(s.length-s.beam)*.5+s.beam*.5;
 const off=bow+(b.teeth?b.teeth[1].r+isobath(b.teeth[1],shipDraft(s)):isobath(islets[0],shipDraft(s)))-.5;
 Object.assign(p,origin(off),{h:angle(b.h+theta),speed:0,shaft:0,vx:0,vz:0,anchored:false});
 Object.assign(o,origin(off+310),{h:b.h,speed:3,shaft:3,vx:nx*3,vz:nz*3,anchored:false});
 Object.assign(n.plot,{x:o.x+28,z:o.z-20});
 n.anchor='up';n.gear=2;n.legMiles=740;
 for(const r of raiders)n.respite[r.id]=c.day+100;
 if(auto)assert.ok(sailTo(n,origin(3100)));
 return v;
}

test('旧档僚舰持续触底才放艇，实拉 32 秒，读档后接着跟队',()=>{
 let rescues=0;
 for(const b of [tip,sand])for(const theta of [0,Math.PI,Math.PI/2,-Math.PI/2]){
  const v=pinnedEscort(b,theta),p=v.n.fleet[1];
  let copy,start,pulls=0,active=false;
  for(let i=0;i<1800;i++){
   v.tick(.1,0);
   if(p.warp>0&&!active){start=v.n.time;assert.ok(start>=6);pulls++}
   if(!p.warp&&active)assert.ok(Math.abs(v.n.time-start-32)<.2);
   active=p.warp>0;
   if(copy){
    copy.tick(.1,0);
    const other=copy.n.fleet[1];
    assert.ok(dist(other,p)<1e-6&&Math.abs(other.h-p.h)<1e-6);
   }else if(active&&p.warp<=24){
    copy=resume(v);rescues++;
   }
  }
  assert.ok(pulls<=1);assert.equal(v.n.impacts,0);
  assert.equal(bottomWatch(v,1),null);
  assert.ok(dist(p,v.station(1))<90);
  assert.ok(checkCruise(v.c));
 }
 assert.ok(rescues>0&&rescues<8);
});

test('僚舰牵离不得劫持旗舰，停航、下锚、甲板忙或身边有船即让位',()=>{
 const order={speed:4,helm:.5};
 for(const mode of ['none','anchored','busy','avoid','blocked','free']){
  const v=pinnedEscort(sand,Math.PI,mode!=='none'),{n}=v,p=n.fleet[1];
  n.time=10;v.bumps['bottom:1']=v.bumps['stuck:1']=1;
  if(mode==='anchored')n.anchor='down';
  if(mode==='busy')n.job={kind:'lift'};
  if(mode==='avoid')v.avoid[1]={side:1};
  if(mode==='blocked')Object.assign(v.lead,{x:p.x,z:p.z+71});
  assert.equal(escortRelease(v,0,order),order);
  const result=escortRelease(v,1,order);
  if(mode!=='free'){
   assert.equal(result,order);assert.ok(!p.warp);
  }else{
   assert.equal(result.lock,true);assert.equal(p.warp,32);
   assert.deepEqual(order,{speed:4,helm:.5});
   brake(n);assert.equal(escortRelease(v,1,order),order);assert.ok(!p.warp);
  }
 }
});

