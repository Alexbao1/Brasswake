import test from 'node:test';
import assert from 'node:assert/strict';
import {D,direction,dist} from '../src/math.js';
import {PerspectiveCamera,Vector3} from 'three';
import {newCampaign,validateState,moor} from '../src/game/campaign.js';
import {paperPoint,markSlip,unknownFurnace,enteredRoads} from '../src/game/openingPassage.js';
import {firstOffer,sellFirst} from '../src/game/journey.js';
import {Convoy} from '../src/game/voyage.js';
import {open,clear,caches,cacheAt} from '../src/game/pilotage.js';
import {startSalvage,workDeck} from '../src/game/roadstead.js';
import {islands,berths} from '../src/game/archipelago.js';
import {waterWeather} from '../src/game/weather.js';
import {headmarks,shorePoint} from '../src/game/world/cliffRelief.js';
import {restoreCrossing,shoreReport,visibleMark} from '../src/game/world/story.js';
import {noticeCoast,validCoast,glimpse,passingRemark,seaward} from '../src/game/coastJournal.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

// The bearings are the helm settings in the independent Windows captures.
// Heading and the exact direction of each sightline differ by up to 8°.
const west=[21520,-12008,162],east=[96650,-6170,248],south=[51556,25162,7];
function sail(at=west){
 const c=newCampaign();
 new Convoy(c);
 move(c,at);
 return c;
}
function move(c,[x,z,h]){
 Object.assign(c.cruise.fleet[0],{x,z,h:(h-90)*D});
}
function pages(n){return n.coastNotes?.map(p=>p.key)||[]}
function berth(c,id){
 c.at=id;c.cruise.underway=false;
 return noticeCoast(c);
}

test('实机水侧视线 · 西断口分两层，向东、向南的次序不限，回望只认得白杠',()=>{
 for(const [at,keys] of [
  [west,['rim','cut']],[[21440,-12459,162],['rim','cut']],[[23620,-14900,210],['rim']],
  [east,['east']],[[97107,-6280,248],['east']],[south,['south']],[[51550,27200,2],['south']]
 ]){
  const c=sail(at),n=c.cruise;
  n.time=750;
  const ink=structuredClone(n.survey),plot=structuredClone(n.plot);
  for(const key of keys)assert.equal(noticeCoast(c)?.key,key);
  assert.equal(noticeCoast(c),null);
  assert.deepEqual(pages(n),keys);
  assert.deepEqual(n.survey,ink);assert.deepEqual(n.plot,plot);
  assert.equal(c.log.filter(l=>l.category==='见闻').length,keys.length);
  assert.ok(validCoast(n));
 }
 const c=sail(south);
 const freeVisit=noticeCoast(c);
 assert.match(freeVisit.text,/海洞.*白杠/);
 assert.doesNotMatch(freeVisit.text,/栈桥|柳婶/);
 const afterPort=sail(south);
 afterPort.cruise.collected.push(0);berth(afterPort,1);afterPort.cruise.underway=true;
 assert.match(noticeCoast(afterPort).text,/海洞.*栈桥/);
 move(c,east);assert.match(noticeCoast(c).text,/船环.*链/);
 move(c,west);assert.match(noticeCoast(c).text,/我爹/);
 assert.match(noticeCoast(c).text,/黄旗.*升降梯/);
 assert.equal(berth(c,0),null);
 c.cruise.collected.push(0);assert.equal(berth(c,1).key,'forge');
 assert.equal(berth(c,0).key,'home');assert.equal(berth(c,0),null);
});

test('背航、仰望、低光、黑夜、雾雨和旧矩形都不会隔空写一页',()=>{
 for(const [at,key] of [[west,'rim'],[west,'cut'],[east,'east'],[south,'south']]){
  const c=sail(at),n=c.cruise,p=n.fleet[0];
  assert.ok(visibleMark(c,key));
  for(const weather of ['fog','mist','wind','squall']){
   assert.equal(noticeCoast(c,{weather}),null);
   assert.doesNotMatch(seaward(c,weather).detail,/白杠|船环|黄旗|海洞/);
   assert.doesNotMatch(shoreReport(c,weather),/白杠|船环|黄旗|海洞/);
  }
  for(const time of [5100,8440]){
   n.time=time;assert.equal(noticeCoast(c),null);
  }
  n.time=0;p.h+=Math.PI;
  assert.equal(noticeCoast(c),null);
  p.h-=Math.PI;
  assert.equal(noticeCoast(c,{tilt:1.06}),null);
  assert.equal(noticeCoast(c,{inFrame:()=>false}),null);
  assert.ok(!n.coastBook&&!n.coastNotes);
 }
 assert.equal(noticeCoast(sail([51556,35162,7])),null);
 const c=sail([20980,-11329,0]),p=c.cruise.fleet[0];
 p.h=direction(p,headmarks[0]);
 assert.ok(open(p,30));
 assert.equal(noticeCoast(c),null,'绕到临崖面的背后');
});

test('陌生海域只记所见，折返或起雾不能从当前描述读出背后的地标',()=>{
 const c=sail(south),n=c.cruise,p=n.fleet[0];n.passage={};
 const initial=seaward(c);
 assert.deepEqual(initial.region,{name:'未识'});
 assert.doesNotMatch(initial.detail,/沙洲|海洞|鳐床|鳐背集市/);
 assert.equal(noticeCoast(c).key,'south');
 assert.match(seaward(c).detail,/海洞/);
 assert.doesNotMatch(seaward(c,'fog').detail,/海洞/);
 p.h+=Math.PI;
 assert.doesNotMatch(seaward(c).detail,/海洞|沙洲/);
 assert.deepEqual(n.passage,{});
 assert.deepEqual(c.visited,[0]);
 n.passage.coasts=[6];
 assert.equal(seaward(c).region.id,6);
 assert.equal(noticeCoast(c),null);
 const reef=sail([16092,-18824,19]);
 reef.cruise.time=750;assert.equal(noticeCoast(reef),null);
});

test('透视投影要求两面旗和梯台都在画面里，单独一截旗杆或一块白痕不算见闻',()=>{
 const c=sail(west),n=c.cruise,p=n.fleet[0];
 const camera=new PerspectiveCamera(60,1440/900,.1,15000);
 const aim=tilt=>{
  camera.position.set(p.x,13,p.z);
  camera.lookAt(p.x+Math.cos(p.h),13+Math.tan(tilt),p.z+Math.sin(p.h));
  camera.updateMatrixWorld();
 };
 const view={width:1440,height:900,screen(x,y,z){
  const v=new Vector3(x,y,z).project(camera);
  return {x:(v.x+1)*720,y:(1-v.y)*450,visible:Math.abs(v.z)<=1};
 }};
 const v={c,n,clock:1,mode:'bow',view};
 aim(.65);
 const top=shorePoint(headmarks[0],-37,-11),base=shorePoint(headmarks[0],0,-10);
 assert.ok(view.screen(top.x,132,top.z).y<900);
 assert.ok(view.screen(base.x,47,base.z).y>900);
 glimpse(v);assert.deepEqual(pages(n),[]);
 assert.ok(!visibleMark(c,'cut',{inFrame:(_,y)=>y!==126}));
 assert.ok(!visibleMark(c,'rim',{inFrame:(_,y)=>y<140}));
 for(const [at,key] of [[west,'rim'],[west,'cut'],[east,'east'],[south,'south']]){
  move(c,at);aim(-.092);n.time++;glimpse(v);
  assert.equal(n.coastNotes.at(-1).key,key);
 }
 assert.deepEqual(pages(n),['rim','cut','east','south']);
});

test('晴处隔着移动雨墙看不到白杠，移走以后原地原向可以看到',()=>{
 const c=sail([18830,-12705,0]),n=c.cruise,p=n.fleet[0];
 p.h=direction(p,headmarks[0]);
 assert.ok(clear(p,shorePoint(headmarks[0],0,3),1));
 const field=waterWeather(p,n.time,c.day,null,true);
 assert.equal(field.zone,null);assert.equal(field.bank.kind,'wind');
 assert.ok(field.bank.range>0);
 assert.equal(noticeCoast(c),null);
 n.time=1350;
 assert.equal(noticeCoast(c).key,'rim');
});

test('近处遮挡物、视线外的雾和船头前方的雾分开计算',()=>{
 const c=sail(east),s=headmarks[1],p=c.cruise.fleet[0];
 const bearing=direction(p,s);
 const cloud={kind:'fog',range:50,r:120,bearing,spread:1};
 assert.equal(noticeCoast(c,{cloud}),null);
 assert.ok(visibleMark(c,'east',{cloud:{...cloud,bearing:bearing+Math.PI}}));
 assert.ok(visibleMark(c,'east',{cloud:{...cloud,range:1300}}));
 // Temporary rock in the test process exercises the same island lookup
 // as a real shoal. The stock approach from this camera is clear.
 const rock=shorePoint(s,0,230);
 islands.push({...rock,r:55});
 try{assert.equal(noticeCoast(c),null)}finally{islands.pop()}
 assert.equal(noticeCoast(c)?.key,'east');
});

test('两船首航 · 货单航程上侧看双旗，认错码头不会揭开目的港，直航也能交麦',()=>{
 for(const glance of [false,true]){
  const c=newCampaign({founder:{},openingLetter:true,lead:'kite',seed:42});
  const {n}=new Convoy(c),p=n.fleet[0],cache=cacheAt(n,0);
  assert.equal(n.fleet.length,2);
  assert.equal(noticeCoast(c),null);
  Object.assign(p,{x:cache.x,z:cache.z});
  assert.equal(startSalvage(c,0),'');
  assert.equal(workDeck(c,40).count,cache.n);
  assert.equal(noticeCoast(c).key,'sack');
  const pin=markSlip(n,paperPoint(29.5,19)).pin;
  assert.ok(clear(p,pin,45));
  const h=direction(p,pin);
  Object.assign(p,{x:20500,z:cache.z+(20500-cache.x)*Math.tan(h),h});
  n.time=1250;
  const before=JSON.stringify([n.plot,n.passage,n.survey,n.path,n.hold,p.h]);
  assert.equal(noticeCoast(c),null);
  if(glance){
   const v={n,c,clock:0,mode:'bow',gaze:direction(p,headmarks[0])-p.h};
   glimpse(v);n.time++;glimpse(v);
   assert.deepEqual(pages(n),['sack','rim','cut']);
   assert.match(n.coastNotes.at(-1).text,/黄旗.*还当到了.*升降梯/);
  }
  assert.ok(unknownFurnace(c));
  assert.equal(JSON.stringify([n.plot,n.passage,n.survey,n.path,n.hold,p.h]),before);
  // The hand-measured mark leaves a short approach to the anchorage.
  Object.assign(p,pin);
  enteredRoads({c,n,lead:p,weather:''});
  assert.ok(!unknownFurnace(c)&&clear(pin,berths[1],5));
  Object.assign(p,{x:berths[1].x,z:berths[1].z});
  assert.equal(moor(c,1),'');
  assert.match(noticeCoast(c).text,/袖口.*钩.*黄旗.*栈桥/);
  assert.equal(sellFirst(c,firstOffer(c)),'');
  assert.equal(n.receipt.n,cache.n);
  if(!glance)assert.deepEqual(pages(n),['sack','forge']);
  validateState(c);
 }
});

test('赤炉初见先认饭棚再叫柳婶，空舱先到和带粮先到都能独立读懂',()=>{
 for(const emptyFirst of [false,true]){
  const c=sail(),n=c.cruise;
  delete c.cargo.grain;
  if(emptyFirst){
   const empty=berth(c,1);
   assert.equal(empty.key,'empty');assert.match(empty.text,/夜班饭棚.*柳婶.*空桶/);
   assert.equal(berth(c,1),null);
  }
  c.cargo.grain={q:3,cost:12};
  const forge=berth(c,1);
  assert.equal(forge.key,'forge');
  assert.match(forge.text,/饭棚.*柳婶.*袖口.*钩.*黄旗.*旧栈桥/);
  assert.equal(forge.text.includes('这回有麦子了'),emptyFirst);
  assert.match(berth(c,1).text,/饭棚.*柳婶.*铜管/);
  assert.equal(berth(c,1),null);
  assert.deepEqual(pages(n),emptyFirst?['empty','forge','horn']:['forge','horn']);
  assert.ok(validCoast(n));
 }
 const old=sail();
 old.cruise.coastBook={forge:true,last:'forge'};
 assert.match(berth(old,1).text,/饭棚.*柳婶.*铜管/);
 assert.deepEqual(pages(old.cruise),['horn']);
});

test('船上见闻只在小艇交货后触发，雾里收货不带出沿岸细节',()=>{
 const c=sail(),n=c.cruise;
 n.passage={};
 const cache=cacheAt(n,0);
 move(c,[cache.x,cache.z,90]);
 assert.equal(startSalvage(c,0),'');
 assert.equal(workDeck(c,n.job.total-.1),null);
 assert.equal(noticeCoast(c,'fog'),null);
 const loaded=parseArchive(serialized(c));
 assert.equal(noticeCoast(loaded,'fog'),null);
 assert.deepEqual(workDeck(loaded,.2),{kind:'lift',id:0,count:cache.n});
 assert.equal(noticeCoast(loaded,'fog').key,'sack');
 assert.equal(noticeCoast(loaded,'fog'),null);
 assert.deepEqual(pages(n),[]);assert.deepEqual(pages(loaded.cruise),['sack']);
});

test('实际捞货和靠港不受视线限制，零货不触发，工牌与铜管可以反序',()=>{
 for(const order of [[1,5],[5,1]]){
  const c=sail(east),n=c.cruise;
  n.time=5100;
  assert.equal(noticeCoast(c,'fog'),null);
  n.cacheRest={0:caches[0].n-1};
  assert.match(noticeCoast(c,'fog').text,/袖口/);
  assert.equal(noticeCoast(c,'fog'),null);
  delete n.cacheRest[0];n.collected.push(0);
  assert.equal(berth(c,1).key,'forge');
  assert.equal(berth(c,1).key,'horn');
  for(const [i,id]of order.entries()){
   n.underway=true;n.collected.push(id);
   const page=noticeCoast(c,'wind');
   assert.equal(page.key,id===5?'copper':'medicine');
   if(i)assert.match(page.text,/工牌.*(名字|对上)/);
   assert.equal(berth(c,2)?.key,i?'rescued':undefined);
  }
  assert.equal(berth(c,2),null);
  assert.equal(n.coastBook.east,undefined);
  assert.equal(n.coastBook.south,undefined);
  assert.equal(berth(c,0),null);
  assert.ok(validCoast(n));
 }
});

test('船上转头能看见，画面裁切、切镜、练习和暂停不写入，过期提醒只留在册中',()=>{
 const c=sail(east),n=c.cruise,ship=n.fleet[0];
 ship.h-=Math.PI/2;
 let frame={x:180,y:110,visible:true};
 const v={c,n,clock:0,look:0,convoy:{weather:''},mode:'bow',
  view:{screen:()=>frame,width:400,height:220}};
 // Test real frame boundaries independently of the fallback angular cone.
 v.gaze=Math.PI/2;
 for(const option of ['drill','paused','panel','instrument','photo']){
  v[option]=true;glimpse(v);delete v[option];
 }
 for(const option of ['job','report','approach']){
  n[option]={};glimpse(v);delete n[option];
 }
 for(const option of ['practiceShift','exerciseFront']){
  n[option]=option==='practiceShift'?0:{};glimpse(v);delete n[option];n.time++;
 }
 v.view.cameraMoving=true;glimpse(v);n.time++;v.view.cameraMoving=false;
 for(const q of [{x:420,y:120,visible:true},{x:0,y:-3,visible:true},{x:52,y:83,visible:false}]){
  frame=q;glimpse(v);n.time++;
 }
 frame={x:180,y:110,visible:true};
 v.convoy.weather='fog';glimpse(v);n.time++;
 v.convoy.weather='';v.gaze=0;glimpse(v);n.time++;
 assert.deepEqual(pages(n),[]);
 v.gaze=Math.PI/2;glimpse(v);
 assert.deepEqual(pages(n),['east']);
 assert.equal(passingRemark(v,false),null);
 v.gaze=0;assert.equal(passingRemark(v,true),null);
 assert.equal(v.snippets.length,0);
 assert.equal(n.coastNotes.length,1);
});

test('见闻日期与原话独立于滚动日志，重读旧档及复用船台均不串档',()=>{
 const a=sail(west),b=sail(south);
 const v={c:a,n:a.cruise,clock:3};
 glimpse(v);
 const page=structuredClone(a.cruise.coastNotes[0]);
 assert.equal(passingRemark(v,true).text,page.text);
 v.clock=10.2;assert.equal(passingRemark(v,true),null);
 a.cruise.time++;glimpse(v);
 assert.equal(v.snippets.length,1);
 v.c=b;assert.equal(passingRemark(v,true),null);
 v.n=b.cruise;glimpse(v);
 assert.equal(passingRemark(v,true).id,'shore-south');
 assert.equal(passingRemark(v,false),null);
 assert.equal(passingRemark(v,true),null);
 assert.deepEqual(pages(b.cruise),['south']);assert.deepEqual(pages(a.cruise),['rim','cut']);
 a.log.length=0;
 const saved=parseArchive(serialized(a));
 assert.deepEqual(saved.cruise.coastNotes[0],page);
 assert.equal(noticeCoast(saved),null);
 assert.ok(validCoast({coastBook:{rim:true,last:'rim'}}));
 assert.ok(!validCoast({coastBook:{last:'rim'}}));
 assert.ok(!validCoast({coastBook:{rim:true},coastNotes:[page,page]}));
 assert.ok(!validCoast({coastBook:{rim:true},coastNotes:[{...page,key:'eye'}]}));
 assert.ok(!validCoast({coastBook:{rim:true},coastNotes:[{...page,day:0}]}));
 assert.ok(!validCoast({coastBook:{rim:true},coastNotes:[{...page,text:' '}]}));
 assert.ok(!validCoast({coastBook:{rim:true},coastNotes:[{...page,text:'字'.repeat(200)}]}));
});

// Unnumbered charts put the fleet at the old centre. Edition 1 still
// had open water at the gunnery station off the southern river mouth.
for(const [edition,x,z] of [[undefined,39000,-18000],[1,-41000,54445]])
test('旧图误入陆地 · 档案内全队安全回水，保留领航误差、任命、船员、货物、旧墨与见闻 · '+(edition??'无版号'),()=>{
 const c=sail(south),n=c.cruise;
 noticeCoast(c);
 if(edition===undefined)delete n.coastEdition;
 else n.coastEdition=edition;
 for(const [i,p]of n.fleet.entries())Object.assign(p,{x:x+i*220,z,speed:4,shaft:4,vx:4});
 assert.ok(n.fleet.every(p=>!open(p,1)));
 Object.assign(n.fleet[0],{portShaft:6,starboardShaft:2,wheel:.4,rudder:.3,warp:2,warpSpeed:.6});
 Object.assign(n.fleet[1],{backUntil:n.time+9,giveWay:n.time+5,leeway:.8});
 Object.assign(n.plot,{x:x+37.5,z:z-11.25,miles:812,afloat:93,unlogged:14});
 n.anchor='up';n.path=[{x:47000,z:-17000}];n.hold=.63;
 const roster=t=>({watch:t.watch,fleet:t.fleet,ships:t.ships,cargo:t.cargo,survey:t.cruise.survey,
  book:t.cruise.coastBook,notes:t.cruise.coastNotes,hulls:t.cruise.fleet.map(s=>s.id)});
 const original=JSON.stringify(roster(c));
 assert.ok(Object.keys(c.watch.posts).length>0);
 const recovered=parseArchive(serialized(c)),q=recovered.cruise;
 assert.equal(JSON.stringify(roster(recovered)),original);
 assert.equal(q.coastEdition,2);
 for(const p of q.fleet)for(const k of ['speed','shaft','wheel','rudder','portShaft','starboardShaft',
  'warp','warpSpeed','backUntil','giveWay','leeway','vx','vz'])assert.equal(p[k]??0,0);
 assert.ok(q.fleet.slice(1).every(p=>p.portShaft==null&&p.starboardShaft==null));
 assert.equal(q.coastRecovered,true);assert.equal(q.anchor,'down');
 assert.equal(q.plot.x-q.fleet[0].x,37.5);assert.equal(q.plot.z-q.fleet[0].z,-11.25);
 assert.equal(q.plot.miles,812);assert.equal(q.plot.afloat,93);assert.equal(q.plot.unlogged,14);
 assert.ok(q.fleet.every((p,i)=>open(p,100)&&!p.speed&&p.anchored&&q.fleet.slice(i+1).every(o=>dist(o,p)>210)));
 assert.deepEqual(q.path,[]);assert.equal(q.hold,null);
 assert.equal(restoreCrossing(recovered),false);
 validateState(recovered);
 assert.deepEqual(parseArchive(serialized(recovered)).cruise,q);
 assert.ok(!open(c.cruise.fleet[0],1));
 const coords=()=>q.fleet.map(p=>[p.x,p.z,p.speed,p.anchored]);
 const atRest=coords(),v=new Convoy(recovered);
 for(let i=0;i<8;i++)v.advance(.125,1,0);
 assert.deepEqual(coords(),atRest);
 assert.equal(q.plot.x-q.fleet[0].x,37.5);assert.equal(q.plot.z-q.fleet[0].z,-11.25);
});

test('现版档近岸停船重读时维持原位，旧在港档也不触发回水',()=>{
 const c=sail(east),n=c.cruise;
 const p=shorePoint(headmarks[1],0,71);
 assert.ok(open(p,60)&&!open(p,75));
 Object.assign(n.fleet[0],p);
 assert.equal(n.coastEdition,2);
 const again=parseArchive(serialized(c)).cruise;
 assert.equal(again.coastEdition,2);
 assert.deepEqual(again.fleet,n.fleet);assert.deepEqual(again.plot,n.plot);
 assert.equal(again.coastRecovered,undefined);
 n.underway=false;delete n.coastEdition;
 const port=parseArchive(serialized(c)).cruise;
 assert.equal(port.coastEdition,2);
 assert.deepEqual(port.fleet,n.fleet);assert.equal(port.coastRecovered,undefined);
});

test('原船队安全时只撤穿陆旧航段，不移动船或改动推算与任命',()=>{
 const c=newCampaign(),n=new Convoy(c).n;
 n.path=[{x:berths[4].x,z:berths[4].z}];
 const before=JSON.stringify([n.fleet,n.plot,c.watch]);
 assert.ok(restoreCrossing(c));
 assert.deepEqual(n.path,[]);assert.equal(JSON.stringify([n.fleet,n.plot,c.watch]),before);
 assert.equal(restoreCrossing(c),false);
});
