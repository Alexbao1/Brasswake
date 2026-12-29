// Reproduce an incident in a normal patrol. The fixture chooses an approach,
// never ship health, officer reactions, targets or an outcome. All writes are
// confined to the named report directory and disposable browser contexts.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {newCampaign,validateState,engagePatrol} from '../src/game/campaign.js';
import {launchFleet,targetOf} from '../src/game/voyage.js';
import {assignCaptain,recruit} from '../src/game/captains.js';
import {createBattle,replay,step,tick} from '../src/sim/battle.js';
import {dist,xy,angle} from '../src/math.js';
import assert from 'node:assert/strict';
function trip(seed,id,turn=0,range=228,speed=16){
 const c=newCampaign({company:'白湾救护试航',lead:'garden',seed});
 assert.equal(recruit(c,'sue'),"");
 assert.equal(assignCaptain(c,4,'sue','strike',2),'');
 const n=launchFleet(c),p=targetOf(c,'e'+id),h=angle(p.h+Math.PI+turn),at=xy(p,-range,0,h),dx=at.x-n.fleet[0].x,dz=at.z-n.fleet[0].z;
 for(const u of n.fleet){u.x+=dx;u.z+=dz;u.h=h;u.speed=speed}
 assert.equal(engagePatrol(c,id,false),'');assert.ok(validateState(c));return c;
}

const out=process.argv[2]||'patrol-rescue';
assert.match(out,/^[a-zA-Z0-9_-]+$/);
const dir=resolve('qa',out);
await mkdir(dir);
const base=trip(725681,1,1.2),battle=base.battle.spec;
assert.equal(battle.rules,5);
const sameWatch=w=>w.ships.slice(0,3).map(u=>[u.serial,u.hull,u.x,u.z,u.h]);
const original=createBattle({...battle,rules:4}),now=createBattle(battle);
const count=w=>w.officers.links.find(x=>x.key==='shelter')?.count||0;
while(!now.outcome&&!original.outcome&&now.tick<1800&&count(original)===count(now)){
 tick(original);tick(now);
 assert.deepEqual(sameWatch(now),sameWatch(original));
}
assert.equal(original.tick,1131);assert.equal(count(original),1);assert.equal(count(now),0);
assert.ok(now.ships[0].hull/now.ships[0].s.hp<.32);
const at=now.tick;
const summary={seed:725681,at,atSeconds:now.time,mission:battle.name,
  health:now.ships.slice(0,3).map(u=>[u.name,u.hull/u.s.hp]),distance:dist(...now.ships.slice(0,2)),evidence:[]};
const app=pathToFileURL(resolve('index.html')).href;
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:[
 '--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
try{
 for(const w of [original,now]){
  const c=structuredClone(base),v=w.rules;
  c.battle.spec.rules=v;
  c.battle.record={at,commands:[],selection:[1],target:0,bridge:true,rate:1};
  const raw=serialized(c),reread=parseArchive(raw);
  const restored=replay(reread.battle.spec,reread.battle.record.commands,at);
  assert.deepEqual(sameWatch(w),sameWatch(restored));
  assert.deepEqual(restored.officers.links,w.officers.links);
  const follow=replay(reread.battle.spec,[],at+120);
  step(w,120);assert.deepEqual(sameWatch(w),sameWatch(follow));
  const ctx=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(35000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))errors.push(r.url())});
  const shot=async name=>{
   await p.mouse.move(5,5);await p.waitForTimeout(130);
   await p.screenshot({path:dir+'/rule-'+v+'-'+name+'.png'});
  };
  const click=async a=>p.locator('[data-act="'+a+'"]:visible').last().click();
  const key='brasswake.library.3.slot.0';
  try{
   await p.goto(app);
   assert.equal(await p.evaluate(()=>typeof window.__brass),'undefined');
   assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
   await p.evaluate(([k,data])=>localStorage.setItem(k,data),[key,raw]);
   await p.reload();await click('load:0');await p.waitForSelector('.bridgeCompact');
   await p.keyboard.press('Tab');await p.waitForSelector('.modal-signals');
   const station=await p.locator('[data-act="pennant:ship:2"] small').innerText();
   assert.ok(station.includes(restored.ships[1].watch.station),station);
   const status=await p.locator('[data-act="crew:bonds"]').innerText();
   assert.ok(status.includes(String(count(restored))),status);
   await shot('orders');
   const before=await p.evaluate(k=>localStorage.getItem(k),key);
   await click('crew:bonds');
   const item=p.locator('[data-bond="shelter"]');
   await item.locator('summary').click();
   const detail=await item.locator('.bondNow').innerText();
   assert.ok(detail.includes('追风'),detail);
   assert.ok(detail.includes(v===4?'靠近救护船':'撤回避险'),detail);
   assert.equal(await item.locator('.bondLast').count(),v===4?1:0);
   await item.scrollIntoViewIfNeeded();await shot('care');
   await p.keyboard.press('Escape');await p.waitForSelector('.modal-signals');
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.act),'crew:bonds');
   assert.equal(await p.locator('[data-act="crew:bonds"]').innerText(),status);
   const after=await p.evaluate(k=>localStorage.getItem(k),key);
   assert.ok(after===before,'reading the cooperation panel rewrote the checkpoint');
   if(v===5)assert.match(detail,/常青.*16\.0%.*32%/);
   await p.keyboard.press('Tab');await click('b:menu');await click('retreat');await click('confirm');
   await p.waitForSelector('.modal-report');await shot('record');
   const saved=parseArchive(await p.evaluate(k=>localStorage.getItem(k),key));
   assert.ok(!saved.battle);
   const log=saved.ships.find(s=>s.id===2).shipmates.yan;
   assert.equal(log.trips,1);assert.equal(log.links.includes('shelter'),v===4);
   assert.deepEqual(errors,[]);
   summary.evidence.push({rules:v,station,detail,checkpointIdentical:after===before,links:restored.officers.links,log,errors});
   console.log('PASS',v,battle.name,at,station,status,log.links);
  }catch(e){await shot('failure');throw e}
  finally{await ctx.close()}
 }
 await writeFile(dir+'/results.json',JSON.stringify(summary,null,2)+'\n');
}finally{await browser.close()}
