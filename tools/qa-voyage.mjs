// Production UI only. Each voyage gets a fresh temporary browser profile.
// No game object injections, frame skipping, coordinate edits or user's slots.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out='qa/sea-play';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
 args:['--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const report=[];
try{
 for(const lesson of [true,false]){
  const run=lesson?'lesson':'bearing';
  const size=lesson?[1440,900]:[1280,720];
  const p=await browser.newPage({viewport:{width:size[0],height:size[1]}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))errors.push(r.url())});
  const act=id=>p.locator('[data-act="'+id+'"]:visible').last();
  const click=async id=>act(id).click({timeout:id==='quick'?20000:6000});
  const keys=async (...ks)=>{for(const k of ks)await p.keyboard.press(k)};
  const c=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('brasswake.library.3.slot.0')).c);
  const snap=async name=>{await p.waitForTimeout(280);await p.screenshot({path:out+'/'+run+'-'+name+'.png'})};
  const wait=async (sel,timeout=28000)=>p.waitForSelector(sel,{timeout});
  const contact=async k=>wait('#actionAtSea [data-act="nav:contact:'+k+'"]',175000);
  const passage=async()=>keys('g','t','t','t','t','t');
  try{
   await p.addInitScript(()=>{Date.now=()=>42});
   await p.goto(pathToFileURL(resolve('index.html')).href);
   await click('quick');await wait('#voyage');
   assert.equal(await p.locator('.navFleetRows [data-wing]').count(),2);
   await snap('start');
   await keys('m');await wait('#navMap');
   assert.equal(await p.locator('.navPorts>button').count(),8);
   await snap('map');
   await keys('m','Tab');await wait('#navPanel button');await snap('fleet');await keys('Tab');
   await passage();await contact('c0');
   assert.match(await p.locator('#passageNote').innerText(),/拾潮.*侧锚绞盘.*秒/);
   await keys('f');
   await wait('#actionAtSea .operation');await snap('working');
   await wait('#actionAtSea [data-act="nav:plot:p1"]',35000);
   assert.equal((await c()).cargo.grain.q,12);
   await passage();await wait('.sightingCard',45000);await snap('lookout');
   assert.ok((await c()).cruise.report);await keys('Space');
   await wait('#actionAtSea [data-act="nav:bearing"]',140000);
   await wait('.approachPanel');await snap('choice');await keys(lesson?'f':'h');
   await wait('.bridgeView');
   const entry=await c(),spec=entry.battle.spec,pose=entry.cruise.fleet[0];
   assert.equal(spec.approach.lesson,lesson);
   assert.equal(spec.approach.heading,pose.h);
   assert.equal(spec.friends.length,2);assert.equal(spec.enemies.length,2);
   await snap('bridge');
   if(lesson){
    assert.ok(await p.locator('.banks .ready').count()>0);
    await keys('q');await p.waitForTimeout(540);await snap('salvo');
   }else{
    await p.keyboard.down('d');await p.waitForTimeout(1200);await p.keyboard.up('d');
    await p.waitForTimeout(180);
   }
   if(!(await p.locator('#bridgeGoal').innerText()).includes('暂停'))await keys('Space');
   await keys('Tab');await wait('.modal-signals');
   await click('pennant:group:2');await click('pennant:send:rear:0');
   await keys('Tab');await wait('.modal-signals .dutyRow strong');
   assert.match(await p.locator('.modal-signals .dutyRow strong').first().innerText(),/后卫/);
   await snap('orders');
   await keys('Tab');await wait('.bridgeView');await click('b:menu');
   const before=(await c()).battle.record;
   assert.ok(before.at>0&&before.commands.some(q=>q.key===(lesson?'fire':'helm')));
   assert.ok(before.commands.some(q=>q.key==='pennant'&&q.args.division===2&&q.args.tactic==='rear'));
   assert.equal(before.bridge,true);assert.deepEqual(before.selection,[1]);
   await p.reload();await click('load:0');await wait('.bridgeView');
   const saved=await c(),after=saved.battle.record;
   assert.deepEqual(saved.battle.spec.officers,spec.officers);
   assert.equal(after.at,before.at);assert.deepEqual(after.commands,before.commands);
   assert.deepEqual(after.selection,before.selection);
   await keys('Tab');await wait('.modal-signals .dutyRow strong');await keys('Tab');await wait('.bridgeView');
   if(lesson){
    await keys('e','4');await wait('[data-act="returnPort:sea"]',120000);
   }else{
    await click('b:menu');await click('retreat');await click('confirm');await keys('4');await wait('[data-act="returnPort:sea"]',120000);
   }
   const done=await c();assert.equal(done.battle,null);assert.equal(done.memories.length,1);
   const log=done.memories[0];
   assert.equal(log.battleId,spec.battleId);
   assert.equal(log.atSea,true);
   if(!lesson)assert.equal(log.won,false);
   assert.equal(done.cruise.fleet[0].x,pose.x);assert.equal(done.cruise.fleet[0].z,pose.z);
   assert.equal(log.debrief?.version,1);assert.deepEqual(log.debrief,done.reportBattle.debrief);
   await snap('report');await click('debrief');await wait('.modal-debrief .debriefPanel');
   await snap('debrief');await click('back');await wait('.modal-report');
   assert.deepEqual((await c()).memories,done.memories);
   await click('returnPort:sea');await wait('#voyage');await snap('resume');
   await passage();await contact('p1');await keys('f');
   await wait('#modal [data-act="go:market:spot"]');await snap('arrival');
   const port=await c();
   assert.equal(port.at,1);assert.equal(port.cruise.underway,false);assert.equal(port.memories.length,1);
   await click('go:market:spot');await click('trade');
   const sold=await c();assert.ok(!sold.cargo.grain&&sold.credits>port.credits);
   assert.deepEqual(errors,[]);
   const row={run,size,commands:after.commands.length,restoredTick:after.at,won:log.won,reason:log.reason,
    time:log.time,debrief:log.debrief.version,shots:log.log[0].shots,hits:log.log[0].hits,day:sold.day,credits:sold.credits,
    market:sold.credits-port.credits,errors};
   console.log('PASS',row);report.push(row);
  }catch(error){
   await snap('error');console.error('FAILED',run,errors,await p.evaluate(()=>document.body.innerText.slice(-335)));throw error;
  }finally{await p.close()}
 }
 await writeFile(out+'/results.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close()}
