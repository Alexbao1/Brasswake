// Run through tools/naval-bridge.mjs <unique-output> <size,...> intel.
// The drill is unfunded. A paused fixture changes range and cover without
// relying on a particular rendering speed or a lucky enemy manoeuvre.
import assert from 'node:assert/strict';
import {vessel} from '../src/game/hulls.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';

export async function lookoutTrial({p,r,width,height,press,wait,click,screenshot,hitTest}){
 const still={x:-250,z:0,h:0,vx:0,vz:0,hold:true,path:[],speed:0,throttle:0,holdHeading:0,
  auto:false,guide:0,fireAtWill:false,autoOrders:false};
 const spec=withOfficers=>({
  id:'training',name:'烽烟中的陌生帆影',wind:Math.PI/2,weather:'fair',goal:'flag',elite:'lin',
  tip:'精英 · 林澄　先看风，再靠近。',rules:BATTLE_RULES,seed:21932,ai:'cadet',reefs:[],
  friends:[{...vessel('swift',1,'白鹭'),drivetrain:'sail'},vessel('kite',4,'拾潮长风锚地海雁护航队第七号')],
  enemies:[vessel('manta',51,'密令<潜鲨>'),vessel('freight',52,'未见深海')],limit:360,
  ...(withOfficers?{officers:{v:1,posts:[{serial:4,captain:'maeve',tactic:'guard'}]}}:{}),
  deployment:[{...still},{...still,x:-389,z:-119},{...still,x:44,h:Math.PI,holdHeading:Math.PI},
   {...still,x:1070,z:901,released:true}]});
 const launch=async officers=>{
  await p.evaluate(spec=>window.__brass.launch(spec),spec(officers));
  await p.locator('.launchCurtain').waitFor({state:'hidden'});
  await wait(on=>{
   const d=window.__brass.d;
   return !!d?.leader&&d.paused&&d.w.tick===0&&!!d.w.officers===on&&d.hud.levels[3]==='identified';
  },officers);
  await p.locator('.navalRail').waitFor();
  await hitTest(officers?'bridge-controls':'manual-controls');
 };
 const scan=async (stage,level)=>{
  await wait(level=>{
   const a=window.__brass,d=a.d,item=d.view.ships.get(3);
   return d.hud.levels[3]===level&&item.level===level&&
    (!d.bridge||(level==='identified')===!!document.querySelector('.navBrand.eliteEncounter'));
  },level);
  const sample=await p.evaluate(()=>{
   const a=window.__brass,d=a.d,m=d.view.ships.get(3),x=s=>document.querySelector(s)?.innerText||'';
   const item=d.hud.contact.find(q=>q.u.id===3);
   return {clock:d.w.tick,bridge:d.bridge,level:d.hud.levels[3],model:m.model.visible,wake:m.trail.length,
    contacts:d.hud.contact.map(q=>q.u.id),distance:d.view.distance,
    name:x('.navBrand'),log:x('.warRadio'),plate:x('#fireSolution')||x('.targetBox'),locked:d.target?.id,
    labels:x('#bridgeNumbers')||x('.miniCount'),hud:document.querySelector(d.bridge?'.bridgeView':'.fightHud').innerText,
    q:item&&{x:item.q.x,y:item.q.y,r:item.r,kind:item.level},
    commandCount:d.w.commands.length,ghost:d.view.ships.get(4).model.visible};
  });
  const {hud,...rest}=sample;
  r.stages.push({stage,...rest});
  assert.equal(sample.clock,0);assert.equal(sample.ghost,false);assert.ok(!sample.contacts.includes(4));
  assert.equal(sample.model,['class','identified'].includes(level));
  assert.doesNotMatch(hud,/未见深海/);
  if(level!=='identified')assert.doesNotMatch(hud,/密令|潜鲨|林澄|浅水重炮舰/);
  if(level==='unknown'||level==='silhouette'){
   assert.doesNotMatch(hud,/蝠鲼|重炮舰|敌艏炮/);assert.equal(sample.wake,0);
  }
  assert.match(sample.labels,level==='unknown'?/目击\s*0/:/目击\s*1/);
  return sample;
 };
 const pose=async (range,cover='',distance=1440)=>{
  await p.evaluate(({range,cover,distance})=>{
   const d=window.__brass.d,w=d.w,[u,b,t]=w.ships;
   Object.assign(t,{x:u.x+range,z:0,mark:cover==='marked'?4:0,flash:cover==='flash'?2:0,hull:t.s.hp*.42317});
   w.weather=cover==='mist'?'mist':'fair';
   w.reefs=cover==='rock'?[{x:u.x+range*.55,z:0,r:97}]:[];
   w.zones=['smoke','marked','flash'].includes(cover)?
    [{id:900,owner:1,team:0,kind:'smoke',x:u.x+range*.55,z:0,r:95,life:9,total:9}]:[];
   d.opening=null;d.view.distance=d.distance=distance;
   if(d.bridge)d.trackLead(0,true);else d.view.center.set((u.x+t.x)/2,3,0);
  },{range,cover,distance});
  // One state sample on each side of paint, plus state-specific checks
  // by scan(). No sleeps or assumed number of simulation ticks.
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 };
 const hover=async (id,level,stage)=>{
  const point=await p.evaluate(id=>{
   const a=window.__brass,d=a.d,contact=d.hud.contact.find(v=>v.u.id===id);
   if(!contact)return null;
   for(const q of [contact.q,contact.label].filter(Boolean)){
    const x=q.x*a.scale,y=q.y*a.scale;
    const hit=document.elementFromPoint(x,y);
    if(hit===a.water&&d.hud.hit(q)?.id===id)return {x,y,origin:q===contact.q?'hull':'label'};
   }
   return {unreachable:true,x:contact.q.x,y:contact.q.y,label:contact.label,scale:a.scale};
  },id);
  assert.ok(point&&!point.unreachable,'pointer cannot reach '+stage+' '+JSON.stringify(point));
  await p.mouse.move(point.x,point.y);
  await wait(({id,level})=>{
   const d=window.__brass.d,el=document.querySelector('.navalLookout');
   return d.hover===id&&el?.dataset.level===level;
  },{id,level});
  const sample=await p.evaluate(()=>{
   const a=window.__brass,d=a.d,el=document.querySelector('.navalLookout');
   const rr=el.getBoundingClientRect(),list=d.bridge?
    '.bridgeView :is(.navBrand,#fireSolution,.bridgeClock,.watchButtons,.combatFleet,.watchMap,.battleStrip,.helmBar,.navalBearing,.navalStop,.woodwheel,#bridgeOrders)':
    '.fightHud :is(.warHeader,.battleWing,.targetBox,.infoBrief,.miniBox,.orderDeck,.starHelp,.pauseBanner,.warRadio)';
   const over=[...document.querySelectorAll(list)].filter(n=>{
    const q=n.getBoundingClientRect();
    return q.width&&q.height&&Math.min(rr.right,q.right)>Math.max(rr.left,q.left)+1&&Math.min(rr.bottom,q.bottom)>Math.max(rr.top,q.top)+1;
   }).map(n=>n.id||n.className);
   const clip=[...el.children].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className);
   const title=el.querySelector('.watch-title');
   return {text:el.innerText,title:title.textContent,titleRows:[...title.children].map(n=>n.getBoundingClientRect().top),
    side:el.dataset.side,level:el.dataset.level,pointer:getComputedStyle(el).pointerEvents,
    over,clip,rect:rr.toJSON(),tick:d.w.tick,paused:d.paused,count:d.w.commands.length};
  });
  r.stages.push({stage,point,...sample});
  assert.equal(sample.pointer,'none');assert.deepEqual(sample.over,[]);assert.deepEqual(sample.clip,[]);
  if(sample.titleRows.length>1)assert.equal(new Set(sample.titleRows).size,1,'name fragments must be on a single visual line');
  const b=sample.rect;assert.ok(b.left>=0&&b.top>=0&&b.right<=width&&b.bottom<=height);
  assert.ok(point.x<b.left||point.x>b.right||point.y<b.top||point.y>b.bottom);
  assert.equal(sample.paused,true);assert.equal(sample.tick,0);
  assert.doesNotMatch(sample.text,/未见深海/);
  if(id===3)assert.doesNotMatch(sample.text,/42%|42\.3|士气|乘员|水手/);
  if(id===3&&level!=='identified')assert.doesNotMatch(sample.text,/密令|林澄|浅水重炮舰/);
  await screenshot(stage);
  return {point,...sample};
 };
 const menu=async (stage,pattern)=>{
  await press('Tab');await p.locator('.modal-signals').waitFor();
  const seen=await p.locator('.targetSet').innerText(),tip=await p.locator('.navalLookout').count();
  r.stages.push({stage,seen,tip});
  assert.equal(tip,0);assert.match(seen,pattern);assert.doesNotMatch(seen,/未见深海|密令|林澄/);
  await screenshot(stage);await press('Tab');await wait(()=>!window.__brass.modal);
 };
 await launch(true);
 const me=await hover(1,'identified','flagship');
 assert.match(me.text,/白鹭/);assert.match(me.text,/雨燕型/);assert.match(me.text,/你/);
 const friend=await hover(2,'identified','escort');
 assert.match(friend.text,/拾潮/);assert.match(friend.text,/4 号/);assert.match(friend.text,/梅芙/);
 assert.equal(await p.locator('.navalLookout .watch-title>span:last-child').innerText(),'第七号');
 assert.match(friend.text,/护卫/);assert.match(friend.text,/舰体/);assert.equal(friend.count,0);
 const contact=await hover(3,'identified','close');
 assert.match(contact.text,/林澄/);assert.equal(contact.title,'林澄 · 密令<潜鲨>');assert.match(contact.text,/蝠鲼型/);
 await p.mouse.click(contact.point.x,contact.point.y);
 await wait(()=>window.__brass.d.target?.id===3);
 assert.equal((await scan('lock-close','identified')).commandCount,1);
 await pose(476);
 const mid=await scan('lock-class','class');
 assert.match(mid.plate,/蝠鲼型/);assert.match(mid.plate,/重创/);assert.doesNotMatch(mid.plate,/476 米/);
 const middle=await hover(3,'class','class');
 assert.match(middle.text,/蝠鲼型/);assert.match(middle.text,/船体重创/);
 await pose(747,'',1840);
 const far=await scan('lock-bearing','silhouette');
 assert.match(far.plate,/型舰影/);assert.doesNotMatch(far.plate,/747 米|重创|蝠鲼/);
 const ghost=await hover(3,'silhouette','bearing');
 assert.match(ghost.text,/型舰影/);assert.doesNotMatch(ghost.text,/米|重创|蝠鲼/);
 await pose(755,'',1840);
 const repeat=await scan('same-grid','silhouette');
 assert.ok(Math.abs(repeat.q.x-far.q.x)<.05&&Math.abs(repeat.q.y-far.q.y)<.05);
 await menu('fog-signals',/型舰影/);
 for(const [cover,level] of [['mist','unknown'],['marked','silhouette'],['flash','silhouette'],['rock','unknown'],['','identified'],['smoke','unknown']]){
  await pose(cover==='mist'?390:274,cover);
  const reading=await scan(cover||'recovered',level);
  assert.equal(reading.commandCount,1);
  assert.equal(reading.locked,level==='unknown'?undefined:3);
  if(level==='unknown'){
   assert.ok(!reading.contacts.includes(3));assert.match(reading.plate,/丢失|搜索/);
   assert.equal(await p.locator('.navalLookout[data-side="foe"]').count(),0);
  }else if(!cover)await hover(3,level,'recovered-visual');
 }
 await screenshot('lost');await menu('no-target',/暂无目击/);
 await launch(false);
 await pose(324);
 const near=await hover(3,'identified','free-control');
 await p.mouse.click(near.point.x,near.point.y);
 await press('Tab');await p.locator('.fightHud').waitFor();
 await wait(()=>document.querySelector('.targetBox [data-level="identified"]'));
 await hover(3,'identified','chart-contact');
 await pose(479);
 await wait(()=>document.querySelector('.targetBox [data-level="class"]'));
 await scan('chart-identify','class');await hover(3,'class','chart-class');
 await pose(789,'',1970);
 await wait(()=>document.querySelector('.targetBox [data-level="silhouette"]'));
 await scan('chart-bearing','silhouette');await hover(3,'silhouette','chart-ghost');
 await pose(312,'rock');
 await wait(()=>!document.querySelector('.targetBox [data-level]'));
 await scan('chart-lost','unknown');await screenshot('no-chart-target');
 await press('Escape');await click('practiceReport');await p.locator('.modal-oldReport').waitFor();
 const report=await p.locator('.modal-oldReport').innerText();
 assert.match(report,/演练中只列我方记录/);assert.doesNotMatch(report,/密令|林澄|未见深海/);
 await screenshot('own-report');await click('debrief');await p.locator('.debriefPanel').waitFor();
 const debrief=await p.locator('.debriefPanel').innerText();
 assert.match(debrief,/我方记录/);assert.doesNotMatch(debrief,/密令|林澄|未见深海/);
 await screenshot('own-recap');await click('back');await p.locator('.modal-oldReport').waitFor();
 assert.equal(await p.locator('.modal-oldReport').innerText(),report);
 r.stages.push({stage:'rehearsal',report,debrief});
 await press('Escape');await p.locator('.modal-menu').waitFor();
 await press('Escape');await wait(()=>!window.__brass.modal);
 await pose(327);await press('Tab');await p.locator('.bridgeView').waitFor();
 const lead=await hover(1,'identified','before-live');
 await press('Space');await wait(()=>window.__brass.d.w.tick>=7&&!!document.querySelector('.navalLookout'));
 await p.mouse.move(1,1);await wait(()=>!document.querySelector('.navalLookout'));
 const live=await p.evaluate(()=>({paused:window.__brass.d.paused,tick:window.__brass.d.w.tick,count:window.__brass.d.w.commands.length}));
 assert.equal(live.paused,false);assert.equal(live.count,lead.count);assert.ok(live.tick>0);
 r.stages.push({stage:'moving',...live});
}

// Timings are local JavaScript costs, not a claim about graphics hardware.
// Sample the game's own draw loop in a real 22-ship exercise at rest.
export async function crowdTrial({p,r,width,height,press,wait,screenshot,hitTest},spec){
 await p.evaluate(spec=>window.__brass.launch(spec),{...spec,rules:BATTLE_RULES});
 await p.locator('.launchCurtain').waitFor({state:'hidden'});
 await p.locator('.fightHud').waitFor();
 await wait(()=>window.__brass.d?.paused&&window.__brass.d.w.ships.length===22);
 const baseline=await p.evaluate(()=>{
  const a=window.__brass,d=a.d,h=d.hud;
  const stats=window.__lookoutTimings={collect:[],tooltip:[],draw:[]};
  const meter=(o,k,tag)=>{
   const run=o[k];
   o[k]=function(...q){
    const start=performance.now();
    try{return run.apply(this,q)}
    finally{stats[tag].push(performance.now()-start)}
   };
  };
  meter(h,'collect','collect');meter(h.watch,'update','tooltip');meter(h,'draw','draw');
  return {tick:d.w.tick,commands:d.w.commands.length,seen:h.levels.filter(Boolean),contacts:h.contact.length};
 });
 r.stages.push({stage:'baseline',...baseline});assert.equal(baseline.commands,0);
 await hitTest('fleet-controls','.fightHud');
 for(const side of ['own','foe']){
  const point=await p.evaluate(side=>{
   const a=window.__brass,d=a.d,h=d.hud;
   const center={x:a.W/2,y:a.H/2};
   const distance=({q})=>Math.hypot(q.x-center.x,q.y-center.y);
   for(const it of h.contact.slice().sort((a,b)=>distance(a)-distance(b))){
    if(!!it.u.team!==(side==='foe'))continue;
    const {x,y}=it.q;
    if(h.hit(it.q)!==it.u||document.elementFromPoint(x*a.scale,y*a.scale)!==a.water)continue;
    return {x:x*a.scale,y:y*a.scale,id:it.u.id,level:it.level};
   }
  },side);
  assert.ok(point,'No reachable '+side+' ship');
  r.stages.push({stage:'aim-'+side,...point});
  await p.mouse.move(point.x,point.y);
  const detail=await p.evaluate(async({id,side})=>{
   const d=window.__brass.d;
   const stop=performance.now()+5000;
   while(performance.now()<stop){
    if(d.hover===id&&document.querySelector('.navalLookout')?.dataset.side===side)return null;
    await new Promise(requestAnimationFrame);
   }
   const item=d.hud.contact.find(q=>q.u.id===id);
   return {hover:d.hover,water:!!d.pointerOnWater,pointer:d.pointer,arrival:d.hud.watch.arrival,ship:item?.q,arcs:d.hud.arcLabels};
  },{id:point.id,side});
  assert.equal(detail,null,JSON.stringify(detail));
  const snap=await p.evaluate(()=>{
   const el=document.querySelector('.navalLookout'),b=el.getBoundingClientRect();
   const over=[...document.querySelectorAll('.fightHud [data-act]')].filter(q=>{
    const r=q.getBoundingClientRect();
    return r.width&&r.height&&b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top;
   }).map(q=>q.dataset.act);
   return {box:b.toJSON(),over,content:el.innerText,level:el.dataset.level,at:window.__lookoutTimings.draw.length};
  });
  r.stages.push({stage:'hover-'+side,point,...snap});
  const b=snap.box;
  assert.ok(b.left>=0&&b.top>=0&&width>=b.right&&height>=b.bottom);
  assert.deepEqual(snap.over,[]);assert.equal(snap.level,point.level);
  await screenshot('squadron-'+side);
  await wait(at=>window.__lookoutTimings.draw.length>=at+18,snap.at);
  if(side==='foe'&&point.level==='silhouette')assert.match(snap.content,/舰影/);
 }
 const timings=await p.evaluate(()=>{
  const d=window.__brass.d,rows=window.__lookoutTimings;
  const report=values=>{
   const a=[...values].sort((a,b)=>a-b),n=a.length;
   const pick=p=>+a[Math.floor((n-1)*p)].toFixed(3);
   return {n,median:pick(.5),p95:pick(.95),max:pick(1),mean:+(a.reduce((s,v)=>s+v,0)/n).toFixed(3)};
  };
  return {tick:d.w.tick,commands:d.w.commands.length,collect:report(rows.collect),tooltip:report(rows.tooltip),hud:report(rows.draw)};
 });
 r.stages.push({stage:'timing-ms',...timings});assert.equal(timings.commands,0);assert.equal(timings.tick,0);
 await press('Tab');await p.locator('.bridgeView').waitFor();
 await wait(()=>!document.querySelector('.navalLookout'));
 await hitTest('bridge-controls');await screenshot('squadron-leader');
 await press('Tab');await p.locator('.fightHud').waitFor();
 await press('2');await wait(()=>window.__brass.d.selection.length===5);
 const selected=await p.evaluate(()=>window.__brass.d.selection);
 r.stages.push({stage:'second-column',selected});assert.deepEqual(selected,[6,7,8,9,10]);
}
