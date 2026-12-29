// Private browser QA. JS and CSS exist only in memory. Chrome starts with
// a disposable profile and each flow gets its own empty storage partition.
// Usage: node tools/naval-bridge.mjs out_name [1280x720,1024x768] [force,manual,practice]
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SCENARIOS,replay} from '../src/sim/battle.js';
import {practiceSpec,BATTLE_RULES} from '../src/game/battleRules.js';
import {vessel} from '../src/game/hulls.js';
import {crossingSpec} from './naval-traffic.mjs';
import {ratios} from '../src/game/reckoning.js';
import {approach} from './naval-trials.mjs';
import {lookoutTrial,crowdTrial} from './battle-lookout.mjs';
import {tutorTrial} from './naval-tutor.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const [name,sizeList='1280x720,1024x768',modes='force,manual,practice']=process.argv.slice(2);
assert.match(name,/^[a-z0-9_-]+$/i);
const sizes=sizeList.split(','),flows=modes.split(',');
for(const size of sizes)assert.match(size,/^(?:1280x720|1024x768|1920x1080|2560x1080)$/);
for(const mode of flows)assert.ok(['force','manual','practice','lesson','legacy','pressure','sailing','intel','crowd','tutor'].includes(mode));
const dir=join(root,'qa','b15',name),base=pathToFileURL(root).href+'/';
mkdirSync(dir);
const save=(file,data)=>writeFileSync(join(dir,file),data,{flag:'wx'});
const json=(file,data)=>save(file+'.json',JSON.stringify(data,null,1)+'\n');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const result={start:new Date().toISOString(),sizes,flows,js:null,css:null,runs:[]};
const bundle=await build({absWorkingDir:root,entryPoints:['src/main.js'],outfile:'qa/b15/private.js',write:false,
 bundle:true,format:'iife',platform:'browser',target:'chrome110',minify:true,external:['../assets/brass-*.svg'],
 define:{__DEV__:'true'},legalComments:'inline',charset:'utf8',
 loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
const assets=new Map();
for(const item of bundle.outputFiles){
 const ext=item.path.endsWith('.css')?'css':'js';
 result[ext]=digest(item.contents);
 assets.set(base+'game/brasswake.'+ext,{body:Buffer.from(item.contents),ext});
}
assert.equal(assets.size,2);
const chrome=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
result.chrome=chrome.version();

const selector=k=>'[data-act="'+k+'"]';
async function probe(size,mode){
 const [width,height]=size.split('x').map(Number);
 const id=size+'-'+mode,r={id,stages:[],inputs:[],errors:[],network:[],private:[],files:[]};
 result.runs.push(r);
 const ctx=await chrome.newContext({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:false,serviceWorkers:'block',locale:'zh-CN'});
 await ctx.route('**/*',route=>{
  const url=route.request().url(),f=assets.get(url);
  if(f){
   r.private.push(f.ext);
   return route.fulfill({status:200,contentType:f.ext==='js'?'text/javascript':'text/css',body:f.body});
  }
  if(url.startsWith(base)||/^(?:data:|blob:|about:blank)/.test(url))return route.continue();
  r.network.push(url);return route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(24000);
 p.on('pageerror',e=>r.errors.push(e.stack||e.message));
 p.on('console',m=>{if(m.type()==='error')r.errors.push(m.text().slice(0,400))});
 p.on('websocket',ws=>r.network.push(ws.url()));
 const screenshot=async stage=>{
  const file=id+'-'+stage+'.jpg';
  await p.evaluate(()=>Promise.all(['#wash','#modal'].flatMap(selector=>
   document.querySelector(selector)?.getAnimations({subtree:true})||[])
   .filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime))
   .map(a=>a.finished.catch(()=>{}))));
  save(file,await p.screenshot({type:'jpeg',quality:92}));
  r.files.push(file);
 };
 const press=async key=>{r.inputs.push(key);await p.keyboard.press(key)};
 const click=async key=>{r.inputs.push('click '+key);await p.locator(selector(key)+':visible').first().click()};
 const wait=(fn,data)=>p.waitForFunction(fn,data);
 const state=async stage=>{
  const s=await p.evaluate(()=>{
   const a=window.__brass;
   if(!a)return {ready:false};
   const d=a.d,w=d?.w,u=d?.leader,v=a.nav,n=v?.n;
   const $=key=>document.querySelector(key)?.innerText?.trim();
   return {page:a.page,modal:a.modal?.kind,full:a.options.fullHUD,day:a.c?.day,memories:a.c?.memories?.length,cargo:a.c?.cargo,
    ...(v?{voyage:{time:n.time,paused:v.paused,mode:v.mode,panel:v.panel,gear:n.gear,anchor:n.anchor,
     course:n.route,speed:v.lead.speed,heading:v.lead.h,path:n.path.length,rate:v.rate,report:n.report,
     job:n.job,objective:v.goal()?.key,near:v.closest()?.key,positions:n.fleet.map(({id,x,z,h,speed})=>({id,x,z,h,speed}))}}:{}),
    ...(d?{battle:{rules:w.rules,id:w.battleId,paused:d.paused,bridge:d.bridge,marine:w.marine,contact:w.contact,officers:!!w.officers,
     rate:d.rate,tick:w.tick,withdrawal:w.withdrawal,flag:w.officers?.flag,selection:d.selection,positions:w.ships.map(({serial,type,x,z,h,speed})=>({serial,type,x,z,h,speed})),
     gear:$('#combatMode'),rudder:$('#navalRudder'),pilot:$('#bridgeGoal'),g:$('.mountState'),signal:$('#signalState'),wheel:u?.wheel,
     banks:$('.banks'),cue:$('.bridgeCue'),groups:w.ships.map(q=>({id:q.id,gear:q.throttle,banks:q.unlash})),
     drive:u?.s?.drive,pivot:u?.pivot,canvas:u?.canvas,leeway:u?.leeway,trim:u?.trim,wind:w.wind,voice:d.hud.voice,
     speed:u?.speed,helm:u?.helm,throttle:u?.throttle,h:u?.h,auto:u?.auto,commands:w.commands,outcome:w.outcome?.reason}}:{}),
    notices:$('#notices')};
  });
  r.stages.push({stage,...s});
  return s;
 };
 const hitTest=async (stage,selectorText='.bridgeView')=>{
  const areas=await p.evaluate(selectorText=>[...document.querySelectorAll(selectorText+' [data-act]')].flatMap(el=>{
   // In a 22-ship action the roster scrolls. Require every button to be
   // reachable at its actual center after scrolling it within the roster.
   if(el.closest('.battleList'))el.scrollIntoView({block:'nearest',behavior:'instant'});
   const box=el.getBoundingClientRect();
   if(!box.width||!box.height||el.disabled||getComputedStyle(el).visibility==='hidden')return [];
   const x=box.x+box.width/2,y=box.y+box.height/2;
   const got=document.elementFromPoint(x,y);
   return [{name:el.dataset.act,x,y,width:box.width,height:box.height,hit:el.contains(got),over:got?.closest('[data-act]')?.dataset.act,
    inside:box.x>=-.5&&box.y>=-.5&&box.right<=innerWidth+.5&&box.bottom<=innerHeight+.5}];
  }),selectorText);
  await p.evaluate(()=>document.querySelector('.battleList')?.scrollTo({top:0,behavior:'instant'}));
  const bad=areas.filter(q=>!q.hit||!q.inside);
  r.stages.push({stage,areas});
  assert.ok(areas.length>=4,'Too few controls '+stage);
  assert.deepEqual(bad,[],stage+' '+JSON.stringify(bad));
 };
 // Only accelerate simulation clocks. Navigation and battle transitions,
 // crew orders, key release, and report settlement still use the game UI.
 const sail=async gate=>{
  r.inputs.push('simulate sailing to '+gate);
  const x=await p.evaluate(gate=>{
   const v=window.__brass.nav,n=v.n,q=v.convoy;
   const done=()=>gate==='anchor'?n.anchor==='down'&&!n.path.length:gate==='cargo'?q.action||n.collected.includes(0):
    gate==='report'?n.report:gate==='engage'?n.pursuit[0]&&Math.hypot(n.pursuit[0].x-v.lead.x,n.pursuit[0].z-v.lead.z)<340:q.forced!=null;
   const start=n.time;
   for(let i=0;i<1600&&!done()&&!n.report&&q.forced==null;i++)q.advance(.25,v.rate,0);
   return {success:!!done(),before:start,after:n.time,report:n.report,action:q.action?.kind,forced:q.forced,anchor:n.anchor,rate:v.rate};
  },gate);
  r.stages.push({gate,...x});assert.ok(x.success,gate+' '+JSON.stringify(x));
 };
 const advance=async seconds=>{
  r.inputs.push('simulate '+seconds+' s of battle');
  await p.evaluate(seconds=>{
   const d=window.__brass.d;
   if(!d||d.paused||d.a.modal)throw Error('No active battle');
   d.frame(seconds/d.rate);
  },seconds);
 };
 const logCheck=async(stage,chart=false)=>{
  // Read the same DOM, including CSS variables, that drives the dial. No
  // internal speed-formatter imports. Require a stationary, paused sample.
  const sample=await p.evaluate(chart=>{
   const d=window.__brass.d,el=document.querySelector('.logSpeed');
   const txt=sel=>document.querySelector(sel)?.textContent.trim();
   return {rules:d.w.rules,speed:d.leader.speed,tick:d.w.tick,paused:d.paused,
    plate:txt(chart?'#batteryDetail .rollUnit':'.logSpeed .logNumber'),
    pointer:el?.style.getPropertyValue('--pointer'),trace:el?.style.getPropertyValue('--trace')};
  },chart);
  r.stages.push({stage,log:sample});
  assert.equal(sample.paused,true);
  const knots=sample.speed*(sample.rules>=6?1.943844:1),f=Math.min(1,Math.abs(knots)/30);
  const value=(Math.abs(knots)<.05?0:knots).toFixed(1)+' 节';
  if(chart)assert.ok(sample.plate.includes(value),sample.plate+' should contain '+value);
  else{
   assert.equal(sample.plate,value);
   assert.equal(sample.pointer,(f*240-120).toFixed(1)+'deg');
   assert.equal(sample.trace,(f*100).toFixed(1)+' 100');
  }
  return sample;
 };
 const opening=async()=>{
  await p.locator('.bridgeView .navalRail').waitFor();
  await wait(()=>window.__brass.d?.leader&&!window.__brass.modal&&window.__brass.d.paused);
  const s=await state('opening');
  assert.equal(s.battle.rules,BATTLE_RULES);
  assert.equal(s.battle.tick,0);assert.equal(s.battle.rate,.5);
  await logCheck('entry-log');
  await screenshot('opening');await hitTest('opening-controls');
  return s.battle;
 };
 const toggleRetreat=async cancel=>{
  await press('Escape');await click('retreat');
  const title=await p.locator('#modal h2').last().innerText();
  assert.equal(title,cancel?'取消撤离':'下令撤离');
  await click('confirm');
  await wait(cancel=>{const a=window.__brass;return !a.modal&&a.d&&!a.d.w.outcome&&!!a.d.w.withdrawal!==cancel},cancel);
 };
 try{
  await p.goto(base+'index.html');
  await p.locator(selector('quick')).waitFor();
  await p.locator('#load').waitFor({state:'hidden'});
  assert.deepEqual(new Set(r.private),new Set(['js','css']));
  if(mode==='tutor'){
   await tutorTrial({p,r,click,press,wait,screenshot,hitTest});
  }else if(mode==='intel'){
   await lookoutTrial({p,r,width,height,press,wait,click,screenshot,hitTest});
  }else if(mode==='crowd'){
   await crowdTrial({p,r,width,height,press,wait,screenshot,hitTest},SCENARIOS.find(v=>v.id==='strait'));
  }else if(mode==='sailing'){
   // Three legal fittings and a separate damage fixture. These launch as
   // unfunded drills. The state is driven by normal keys and pointer events.
   const boat=(type,id,motor=0)=>({...vessel(type,id),drivetrain:'sail',fit:[0,motor,0,0]});
   const still={x:0,z:0,h:0,vx:0,vz:0,hold:true,path:[],speed:0,throttle:0,holdHeading:0,
    auto:false,guide:0,fireAtWill:false,autoOrders:false};
   const drill=(type,fit,wind,injured=false)=>({
    name:'压舵演练',wind,rules:BATTLE_RULES,seed:913,ai:'cadet',reefs:[],
    friends:[boat(type,1,fit),boat('kite',2,1)],enemies:['freight'],limit:360,
    deployment:[{...still,...(injured?{fire:4,hull:.3,kits:0}:{})},{...still,x:-160},{...still,x:1050,z:990,released:true}]
   });
   const launch=async spec=>{
    await p.evaluate(spec=>window.__brass.launch(spec),{...spec,id:'training'});
    await p.locator('.launchCurtain').waitFor({state:'hidden'});
    await wait(()=>!!window.__brass.d?.leader&&window.__brass.d.w.tick===0&&window.__brass.d.paused);
    await p.locator('.navalRail').waitFor();
   };
   const controls=async (stage,drive)=>{
    const check=await p.evaluate(()=>{
     const txt=k=>document.querySelector('[data-act="b:'+k+'"]').innerText;
     const limit=document.querySelector('.windRose .windLimit');
     const clipping=[...document.querySelectorAll('#navalRudder,#combatMode,.navalBearing,.navalStop,.mountState>div')].filter(q=>
      q.scrollWidth>q.clientWidth+1&&q.clientWidth>0).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]);
     return {drive:window.__brass.d.leader.s.drive,more:txt('gear:1'),less:txt('gear:-1'),stop:txt('stop'),limit:getComputedStyle(limit).display!=='none',clipping};
    });
    r.stages.push({stage,check});
    assert.equal(check.drive,drive);assert.equal(check.limit,drive==='sail');assert.deepEqual(check.clipping,[]);
    const labels={sail:['展帆','收帆','全收帆'],paddle:['加轮速','减轮速','停轮'],
     living:['加力','收力','停游'],vector:['加推力','减推力','停推']}[drive]||['进一挡','退一挡','停车'];
    for(const [i,key] of ['more','less','stop'].entries())assert.ok(check[key].includes(labels[i]),JSON.stringify(check));
    await hitTest(stage+'-areas');await screenshot(stage);
   };
   await launch(drill('swift',0,Math.PI));await opening();
   await controls('bare','sail');
   await press('s');await click('b:gear:-1');await press('x');
   assert.equal((await state('no-astern')).battle.throttle,0);
   await p.keyboard.down('d');await advance(5);await p.keyboard.up('d');
   assert.equal((await state('no-flow')).battle.h,0);
   await press('w');await click('b:gear:1');await press('w');
   await wait(()=>window.__brass.d.leader.throttle===1);
   await press('g');await wait(()=>window.__brass.d.leader.effect>0);
   await p.keyboard.down('d');await advance(6);await p.keyboard.up('d');
   const jibe=await state('back-jib');
   assert.match(jibe.battle.g,/调帆过风/);assert.ok(jibe.battle.h>.3&&jibe.battle.canvas>.7);
   await controls('pay-off','sail');
   await p.keyboard.down('d');await advance(8);await p.keyboard.up('d');
   await wait(()=>window.__brass.d.leader.speed>3);
   await press('Space');await logCheck('sail-log');
   await press('Tab');await p.locator('.fightHud').waitFor();
   await hitTest('chart-controls','.fightHud');await logCheck('sail-chart-log',true);
   assert.match(await p.locator('.orderDeck').innerText(),/满帆/);await screenshot('chart');
   await press('Tab');await p.locator('.navalRail').waitFor();await click('b:stop');
   const coast=await state('coast');
   assert.equal(coast.battle.throttle,0);assert.ok(coast.battle.speed>0);
   await launch(drill('kite',3,Math.PI/2));
   await press('w');await press('w');await press('w');await press('g');
   await p.keyboard.down('d');await advance(5);await p.keyboard.up('d');
   await wait(()=>window.__brass.d.leader.h>0);
   assert.match((await state('studding-sails')).battle.g,/张侧帆/);
   await controls('reach','sail');
   await launch(drill('swift',3,Math.PI,true));
   await wait(()=>document.querySelector('.navalStop').innerText.includes('全收帆'));
   await press('Space');await advance(.75);
   await wait(()=>window.__brass.d.leader.type==='kite'&&document.querySelector('.navalStop').innerText.includes('停车'));
   await press('x');await advance(6);await p.keyboard.down('d');await advance(4);
   const pivot=await state('helm-transferred');
   assert.equal(pivot.battle.drive,'twin');assert.ok(pivot.battle.pivot>.6&&pivot.battle.h>.03);
   await controls('pivot','twin');await p.keyboard.up('d');
   await press('s');await advance(6);
   assert.ok((await state('astern')).battle.speed<-.3);
   await launch(drill('winch',1,Math.PI));
   await p.keyboard.down('a');await advance(6);await p.keyboard.up('a');
   assert.equal((await state('single-screw')).battle.h,0);
   await controls('single','screw');
   await launch(drill('swift',1,Math.PI));
   await press('x');await p.keyboard.down('d');await advance(4);
   const paddle=await state('paddle-turn');
   assert.ok(paddle.battle.pivot>.6&&paddle.battle.h>.03);
   await p.keyboard.up('d');await controls('paddle','paddle');
   await press('s');await advance(6);
   assert.ok((await state('reverse-paddle')).battle.speed<-.3);
   await press('w');await press('w');await press('x');
   assert.deepEqual((await state('paddle-stop')).battle.commands.slice(-3).map(q=>q.args.value),[0,1,0]);
   for(const [type,drive] of [['dawn','living'],['gyro','vector']]){
    const spec=drill('kite',1,Math.PI);spec.friends[0]=vessel(type,1);
    await launch(spec);await controls(drive,drive);
   }
   // Interpose only on the three public audio inputs. Keep Web Audio
   // playback and its real-time voice budget intact, including dropped
   // transients in a broadside. This measures dispatch, not listening.
   await p.evaluate(()=>{
    const audio=window.__brass.audio;
    const speak=audio.speak.bind(audio),event=audio.battleEvent.bind(audio),motor=audio.machinery.bind(audio);
    const seen=window.__navalSound={voices:[],effects:[],engine:[]};
    audio.machinery=(u,s,bridge,paused,options)=>{
     const sample=[s?.drive||'',!!bridge,!!paused,options?.weather||'',!u||s===u.s];
     if(String(seen.engine.at(-1))!==String(sample))seen.engine.push(sample);
     return motor(u,s,bridge,paused,options);
    };
    audio.speak=(text,opts)=>{
     const ok=speak(text,opts);
     if(opts?.key?.startsWith?.('battle:'))seen.voices.push({text,...opts,ok});
     return ok;
    };
    audio.battleEvent=(e,...extra)=>{
     const cue=event(e,...extra);
     seen.effects.push({id:e.id,t:e.t,kind:e.kind,owner:e.owner,cue});
     return cue;
    };
   });
   await launch(crossingSpec({seconds:8}));
   const bubble=async kind=>{
    await wait(kind=>{const v=window.__brass.d?.hud.voice;return v?.kind===kind&&!!v.box},kind);
    const sample=await p.evaluate(()=>{
     const {hud,paused}=window.__brass.d,box=hud.voice.box;
     const collides=q=>Math.abs(q.x-box.x)<(q.w+box.w)/2&&Math.abs(q.y-box.y)<(q.h+box.h)/2;
     return {box,voice:hud.voice,reserved:hud.reserved.filter(collides),paused,shadow:document.querySelector('.bridgeCue')?.innerText};
    });
    r.stages.push({stage:kind+'-bubble',...sample});
    assert.deepEqual(sample.reserved,[]);
    assert.ok(!sample.shadow?.includes(sample.voice.text));return sample;
   };
   await bubble('crossing');
   await controls('traffic','sail');
   await press('Space');await advance(21);
   await wait(()=>!window.__brass.d.hud.voice);
   const safe=await state('traffic-cleared');
   assert.equal(safe.battle.commands.length,0);assert.equal(safe.battle.paused,false);
   for(const offshore of [false,true]){
    const request=drill('kite',0,Math.PI/2);
    request.battleId='sailing-'+(offshore?'far':'near');
    request.officers={v:1,posts:[{serial:2,captain:'yan',tactic:'guard'}]};
    if(offshore)request.deployment[1].x=-1180;
    await launch(request);
    const due=await p.evaluate(()=>{
     const d=window.__brass.d;
     if(!d.send('pennant',{tactic:'rear',ship:2}))throw Error('Flag not accepted');
     if(d.hud.voice||!d.paused)throw Error('Premature reply');
     return d.w.ships[1].watch.pending.due;
    });
    await press('Space');await advance(due/20+.05);
    if(offshore){
     await wait(()=>{
      const voice=window.__brass.d.hud.voice;
      return voice?.kind==='signal'&&voice.brief?.text&&document.querySelector('#signalState')?.innerText===voice.brief.text;
     });
     const summary=await state('outside');
     assert.ok(summary.battle.signal.includes(summary.battle.voice.text));
     assert.ok(!summary.battle.voice.box);assert.equal(summary.battle.paused,false);
    }else{
     const reply=await bubble('signal');
     assert.equal(reply.paused,false);assert.ok(reply.voice.text?.trim());
     await wait(()=>document.querySelector('#signalState')?.innerText==='后卫 1');
     const inView=await state('within-sight');
     assert.ok(!inView.battle.signal.includes(reply.voice.text));
    }
    await screenshot(offshore?'brief':'reply');
    await advance(2);
    const gone=await state(offshore?'brief-ended':'reply-ended');
    assert.equal(gone.battle.paused,false);assert.equal(gone.battle.voice,null);
    assert.equal(gone.battle.signal,'后卫 1');
    assert.equal(gone.battle.commands.length,1);
   }
   const voices=await p.evaluate(()=>window.__navalSound.voices);
   r.stages.push({stage:'new-voices',voices});
   assert.deepEqual(voices.map(v=>v.speaker),['wing','yan','yan']);
   assert.ok(voices.every(v=>v.ok&&v.mood==='urgent'));
   assert.equal(new Set(voices.map(v=>v.key)).size,3);
   await press('Escape');await p.locator('.modal-menu').waitFor();
   await wait(()=>window.__navalSound.engine.at(-1)?.[0]==='');
   const engine=await p.evaluate(()=>window.__navalSound.engine);
   r.stages.push({stage:'machinery-input',engine});
   assert.ok(engine.some(([drive,on,pause,condition])=>drive==='sail'&&on&&!pause&&condition));
   assert.ok(engine.some(([drive,on,pause])=>drive==='sail'&&on&&pause));
   assert.ok(engine.every(row=>row[4]));assert.deepEqual(engine.at(-1),['',false,true,'',true]);
   await press('Escape');await wait(()=>!window.__brass.modal&&!!window.__navalSound.engine.at(-1)?.[0]);
   for(const bow of [true,false]){
    const gun=drill('kite',0,Math.PI/2);
    gun.friends[0]=vessel(bow?'manta':'kite',1);
    Object.assign(gun.deployment[2],{x:bow?285:0,z:bow?0:-285});
    await launch(gun);
    await p.evaluate(()=>{
     window.__navalSound.effects.length=0;
     window.__brass.d.aim(3);
    });
    await press(bow?'g':'q');
    await wait(()=>window.__brass.d.w.time>2.5);
    await press('Space');
    const sample=await p.evaluate(()=>{
     const d=window.__brass.d;
     d.events();d.events();
     return {effects:window.__navalSound.effects,context:d.a.audio.ctx?.state,
      salvo:d.w.events.filter(e=>e.kind==='gun'&&e.owner===1).map(e=>e.id)};
    });
    r.stages.push({stage:bow?'bow-sounds':'broadside-sounds',...sample});
    assert.equal(sample.context,'running');
    assert.ok(sample.salvo.length>0);
    assert.deepEqual(sample.effects.filter(e=>e.kind==='gun'&&e.owner===1).map(e=>e.id),sample.salvo);
    assert.ok(sample.effects.some(e=>e.kind==='gun'&&e.owner===1&&e.cue==='shot'));
    assert.ok(sample.effects.every(e=>e.cue!=='shot'||e.kind==='gun'));
    assert.equal(sample.effects.some(e=>e.kind==='volley'),!bow);
   }
  }else if(mode==='pressure'){
   const c=approach({seed:84230,mission:4,azimuth:3*Math.PI/4,h:Math.PI/2,range:205,form:'custom',time:24});
   await p.evaluate(c=>window.__brass.load(c),c);
   await opening();
   await toggleRetreat(false);
   await wait(()=>document.querySelector('.bridgeCue')?.innerText.includes('N 放烟'));
   await press('Space');
   const danger=await state('opening-pressure');
   assert.equal(danger.battle.paused,true);
   assert.match(danger.battle.cue,/N 放烟/);
   await press('o');await p.locator('#bridgeOrders').waitFor();
   await hitTest('smoke-available');
   await screenshot('smoke-window');
   await click('b:smoke');
   await wait(()=>window.__brass.d.w.zones.some(z=>z.kind==='smoke'));
   await wait(()=>!document.querySelector('.bridgeCue')?.innerText.includes('N 放烟'));
   const smoke=await state('smoke-out');
   assert.equal(smoke.battle.commands.at(-1).key,'smoke');
   assert.equal(smoke.battle.withdrawal.auto,true);
   await screenshot('smoke-out');
  }else if(mode==='force'||mode==='manual'||mode==='lesson'){
   await click('quick');
   await p.locator('#voyage').waitFor();
   await p.locator('.launchCurtain').waitFor({state:'hidden'});
   await wait(()=>!!window.__brass.nav?.goal());
   const first=await state('at-anchor');
   assert.equal(first.voyage.objective,'c0');
   await press('g');
   for(let i=1;i<ratios.length;i++)await press('t');
   await wait(()=>window.__brass.nav?.n?.route==='c0');
   await sail('anchor');await state('anchored');
   await press('f');await wait(()=>window.__brass.nav?.n?.job?.kind==='lift');
   await state('salvage');await sail('cargo');
   await wait(()=>window.__brass.nav?.goal()?.key==='e0');
   assert.equal((await state('cargo')).cargo.grain?.q,12);
   await press('g');await wait(()=>window.__brass.nav?.n?.route==='e0');
   await sail('report');
   await p.locator(selector('nav:report:resume')).waitFor();
   const before=await state('sighting');
   assert.equal(before.voyage.report.id,0);
   await press('Space');
   await wait(()=>window.__brass.nav?.n?.report==null);
   await sail(mode==='force'?'forced':'engage');
   if(mode!=='force'){
    await wait(()=>window.__brass.nav?.closest()?.kind==='enemy');
    await press(mode==='lesson'?'f':'h');
   }
   const entry=await opening();
   assert.equal(entry.contact,mode==='lesson'?'lesson':'approach');
   assert.equal(entry.officers,true);
   const spec=await p.evaluate(()=>window.__brass.d.spec),a=spec.approach;
   assert.equal(a.marine,true);
   if(mode!=='lesson'){
    assert.equal(entry.marine,true);
    const [flag]=entry.positions;
    for(const [i,q] of a.stations.entries()){
     const s=entry.positions[i];
     assert.equal(s.serial,q.serial);assert.equal(s.speed,q.speed);
     assert.ok(Math.abs(s.h-q.h)<1e-7);
     assert.ok(Math.hypot((s.x-flag.x)-q.dx,(s.z-flag.z)-q.dz)<1e-6);
    }
   }
   r.request=spec;
   await press('Tab');await wait(()=>window.__brass.modal?.kind==='signals');
   await press('Tab');await wait(()=>!window.__brass.modal);
   const returned=await state('back-from-signals');
   assert.equal(returned.battle.tick,0);assert.equal(returned.battle.commands.length,0);
   await toggleRetreat(false);
   const firstOrder=await state('withdrawing');
   assert.ok(firstOrder.battle.withdrawal.recalled.length>0);
   assert.equal(firstOrder.battle.paused,false);assert.equal(firstOrder.battle.outcome,undefined);
   await screenshot('withdraw');
   if(mode==='manual'){
    await toggleRetreat(true);
    await state('cancelled');
    await press('x');
    await wait(()=>window.__brass.d?.leader?.throttle===0);
    await toggleRetreat(false);
   }
   await advance(3);
   await press('Tab');await wait(()=>window.__brass.modal?.kind==='signals');
   const signalling=await state('pending-or-delivered');
   assert.equal(signalling.battle.paused,false);
   if(mode==='manual'){
    // Discard the renderer and all in-memory state while the actual signal board
    // holds the clock. Only the new Chrome context's automatic save survives.
    const frozen=async()=>p.evaluate(()=>{
     const {c,d}=window.__brass,w=d.w,q=c.battle.record;
     return {at:q.at,commands:q.commands,simTick:w.tick,seed:w.seed,withdrawal:w.withdrawal,officers:w.officers,
      ships:w.ships.map(({id,x,z,h,speed,hp,gear,throttle,wheel,shaft,unlash,helm,spin})=>({id,x,z,h,speed,hp,gear,throttle,wheel,shaft,unlash,helm,spin}))};
    });
    const prior=await frozen();
    assert.equal(prior.at,prior.simTick);assert.ok(prior.withdrawal);
    await p.reload();
    await click('load:0');
    await wait(()=>!!window.__brass.d?.leader&&!window.__brass.modal&&window.__brass.d.paused);
    const resumed=await frozen();
    assert.deepEqual(resumed,prior);
    r.restored={tick:prior.at,ships:prior.ships.length,commands:prior.commands.length,hash:digest(JSON.stringify(prior))};
    const after=await state('auto-save-restored');
    assert.equal(after.battle.rate,signalling.battle.rate);assert.equal(after.battle.rules,BATTLE_RULES);
    await screenshot('resume');
    await press('Space');await wait(()=>!window.__brass.d.paused);
   }else{
    await press('Tab');await wait(()=>!window.__brass.modal);
   }
   await press('4');
   await advance(6);await state('still-under-way');
   const saved=await p.evaluate(()=>{
    const a=window.__brass;
    a.checkpoint();
    return a.c.battle?.record;
   });
   const reconstructed=replay(spec,saved.commands,saved.at);
   assert.equal(reconstructed.tick,saved.at);
   assert.deepEqual(reconstructed.commands,saved.commands);
   r.replay={tick:saved.at,commands:saved.commands.length,reason:reconstructed.withdrawal?.reason};
   await advance(430);
   await p.locator(selector('returnPort:sea')).waitFor();
   const end=await state('report');
   assert.equal(end.memories,1);assert.ok(end.battle.outcome);
   const finished=replay(spec,end.battle.commands,end.battle.tick);
   assert.equal(finished.outcome?.reason,end.battle.outcome);
   assert.equal(finished.tick,end.battle.tick);
   assert.equal(end.battle.withdrawal?.flag,finished.withdrawal?.flag);
   // Wait for both the actual hull render and browser decode. A stock
   // class portrait or the in-flight sail engraving must not pass.
   const crew=spec.friends.filter(v=>v.drivetrain==='sail');
   assert.deepEqual(crew.map(v=>v.id),[1,4]);
   await wait(n=>{
    const images=[...document.querySelectorAll('.resultLine:not(.isEnemy) img.shipPic')];
    return images.length===n&&images.every(el=>!el.dataset.print&&el.complete&&el.naturalWidth&&el.src.startsWith('data:image/webp'));
   },crew.length);
   const portraits=await p.evaluate(()=>[...document.querySelectorAll('.resultLine')].map(row=>{
    const image=row.querySelector('img.shipPic');
    return {ally:!row.classList.contains('isEnemy'),name:row.querySelector('strong').textContent,alt:image.alt,
     printed:image.src.startsWith('data:image/webp'),source:image.getAttribute('src').split(',')[0],
     width:image.naturalWidth,height:image.naturalHeight,ready:image.complete&&!image.dataset.print};
   }));
   r.stages.push({stage:'report-portraits',portraits});
   assert.deepEqual(portraits.filter(p=>p.ally).map(p=>p.name),crew.map(v=>v.name));
   for(const row of portraits){
    assert.equal(row.printed,row.ally);assert.ok(row.ready);
    if(!row.ally)assert.match(row.source,/^game\/ships\/.*\.webp$/);
   }
   await screenshot('report');
   await click('returnPort:sea');
   await wait(()=>!!window.__brass.nav&&!window.__brass.d);
   const sea=await state('returned-sea');
   assert.equal(sea.memories,1);
   assert.deepEqual(sea.voyage.positions.map(q=>q.id),a.stations.map(q=>q.serial));
   if(sea.voyage.anchor==='down'){await press('z');await p.evaluate(()=>window.__brass.nav.convoy.advance(.25,16))}
   await wait(()=>window.__brass.nav.n.anchor==='up');
   await press('w');
   await wait(()=>window.__brass.nav?.n?.gear>=1);
   await p.keyboard.down('d');
   await wait(()=>window.__brass.nav.lead.wheel>0);
   await p.keyboard.up('d');
   await state('helm-restored');await screenshot('restored');
  }else{
   const practice=async(type,other,bearing,rules=BATTLE_RULES)=>{
    const spec=practiceSpec({...SCENARIOS[0],rules,bearing,friends:[type,'kite'],enemies:[other,'freight'],seed:325792});
    await p.evaluate(spec=>window.__brass.launch(spec),spec);
    await wait(type=>window.__brass.d?.leader?.type===type&&window.__brass.d.w.tick===0,type);
    await p.locator('.launchCurtain').waitFor({state:'hidden'});
   };
   if(mode==='legacy'){
    await practice('winch','regent','bow',5);
    assert.equal(await p.locator('.navalRail').count(),0);
    await logCheck('original-log');
    await press('w');await press('x');
    assert.deepEqual((await state('legacy')).battle.commands.map(c=>c.key),['sail','smoke']);
    await screenshot('original-controls');
   }else{
    await practice('winch','regent','line');
    await opening();
    await press('o');await p.locator('#bridgeOrders').waitFor();
    await hitTest('orders-controls');await screenshot('orders');await press('o');
    await press('g');
    await wait(()=>window.__brass.d.w.cables.some(c=>c.phase==='aim'));
    await advance(.45);await press('Space');
    const turret=await state('training');
    assert.equal(turret.battle.paused,true);assert.match(turret.battle.g,/转架/);
    await logCheck('moving-log');
    await screenshot('aim');
    await press('Tab');await p.locator('.fightHud').waitFor();
    assert.equal((await state('tactical-chart')).battle.paused,true);
    await logCheck('chart-log',true);
    await press('z');assert.equal((await state('z-no-automation')).battle.auto,false);
    await hitTest('chart-controls','.fightHud');await screenshot('chart');
    await press('Tab');await p.locator('.navalRail').waitFor();
    await press('Escape');await click('options');await click('toggle:fullHUD');
    await click('back');await click('back');await wait(()=>window.__brass.options.fullHUD&&!window.__brass.modal);
    await hitTest('full-controls');await screenshot('full');
    await press('x');
    const stopped=await state('x');
    assert.equal(stopped.battle.throttle,0);assert.ok(stopped.battle.speed>0);
    await press('s');
    const reverse=await state('s');
    assert.equal(reverse.battle.throttle,-.3);assert.ok(reverse.battle.speed>0);
    await press('w');await press('w');await press('w');
    assert.equal((await state('w')).battle.throttle,.68);
    await p.keyboard.down('d');await wait(()=>window.__brass.d.leader.helm===1);
    await advance(1.75);await p.keyboard.up('d');
    await wait(()=>window.__brass.d.leader.helm===0);
    const right=await state('starboard');
    assert.ok(right.battle.h>.01&&right.battle.wheel>0);
    await advance(1.8);
    assert.ok(Math.abs((await state('centred')).battle.wheel)<.01);
    const el=p.locator(selector('b:rudder:-1')),q=await el.boundingBox();
    await p.mouse.move(q.x+q.width/2,q.y+q.height/2);await p.mouse.down();
    await wait(()=>window.__brass.d.leader.helm===-1);
    await advance(1.6);await p.mouse.move(width/2,height/2);await p.mouse.up();
    await wait(()=>window.__brass.d.leader.helm===0);
    const left=await state('port');
    assert.ok(left.battle.wheel<0);
    await click('b:gear:1');await click('b:gear:-1');await click('b:stop');
    assert.deepEqual((await state('mouse-telegraph')).battle.commands.slice(-3).map(c=>c.args.value),[3,2,0]);
    await press('y');assert.ok((await state('auto')).battle.auto);
    await press('n');assert.equal((await state('smoke')).battle.commands.at(-1).key,'smoke');
    await press('w');assert.equal((await state('regained')).battle.auto,false);
    await practice('mortar','lance','cross');
    await state('mortar-limits');await screenshot('mortar');
    await press('x');await press('s');
    await advance(8);
    await wait(()=>window.__brass.d.leader.speed<-.2);
    await press('Space');
    assert.ok((await logCheck('astern-log')).speed<0);await screenshot('astern');
    await press('Tab');await p.locator('.fightHud').waitFor();await logCheck('astern-chart',true);
    await press('0');await wait(()=>!window.__brass.d.paused&&window.__brass.d.rate===.5);
   }
  }
  assert.deepEqual(r.errors,[]);assert.deepEqual(r.network,[]);r.passed=true;
 }catch(e){
  r.passed=false;r.failure=e.stack;
  await state('failed').catch(()=>{});
  await screenshot('failure').catch(()=>{});
  await p.locator('body').innerText({timeout:2000}).then(s=>save(id+'-failure.txt',s)).catch(()=>{});
  throw e;
 }finally{
  json(id,r);await ctx.close();
 }
}
try{
 for(const size of sizes)for(const mode of flows){
  console.log('start',size,mode);await probe(size,mode);console.log('pass',size,mode);
 }
}finally{
 await chrome.close();result.end=new Date().toISOString();json('run',result);
}
