// Public UI, disposable local profile. No debug object or simulation shortcuts.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out='qa/weapon-ui';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
 args:['--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const p=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[],rows=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
const click=id=>p.locator('[data-act="'+id+'"]:visible').last().click({timeout:id==='practice'?20000:7500});
const select=(id,value)=>p.selectOption('[data-change="'+id+'"]',value);
const snap=async name=>{await p.waitForTimeout(240);await p.screenshot({path:out+'/'+name+'.png'})};
const wait=selector=>p.waitForSelector(selector,{timeout:15000});
const read=sel=>p.locator(sel).innerText();
try{
 await p.goto(pathToFileURL(resolve('index.html')).href);
 await click('scenario');
 assert.equal(await p.locator('[data-change="drillFlag"] option').count(),48);
 await select('drillFlag','manta');await select('drillEnemy','lance');
 await snap('compare');
 assert.equal(await p.locator('.drillCard .good').count(),2);
 await click('swapDrill');
 assert.equal(await p.locator('[data-change="drillFlag"]').inputValue(),'lance');
 await click('swapDrill');await click('practice');
 await wait('.mountState.good');await snap('bow');
 const start=await read('#fireSolution');
 assert.match(start,/艏炮双响/);assert.match(start,/贯穿巨铳/);assert.match(start,/±24°/);
 assert.equal(await p.locator('.banks .ready').count(),0);
 await p.keyboard.press('q');await p.waitForTimeout(330);
 assert.match(await read('#bridgeGoal'),/暂停/);
 await p.keyboard.press('g');
 await p.waitForFunction(()=>document.querySelector('#bridgeTime')?.textContent>='00:04',null,{timeout:25000});
 await p.keyboard.press('Space');await snap('bow-after');
 await click('b:menu');await click('practiceReport');await wait('.modal-oldReport');
 const report=await read('.modal-oldReport');
 assert.match(report,/演练中/);
 await click('debrief');await wait('.debriefPanel');await snap('bow-report');
 const title=await read('.debriefPanel');
 assert.match(title,/舰艏|舰首|艏炮/);
 const box=await p.locator('.debriefPanel').boundingBox();
 assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=1281&&box.y+box.height<=721);
 await click('back');assert.equal(await read('.modal-oldReport'),report);
 await click('back');await click('back');await wait('.bridgeView');
 assert.match(await read('#bridgeGoal'),/暂停/);
 await click('b:menu');await click('restart');await wait('.mountState.good');
 assert.match(await read('#fireSolution'),/艏炮双响/);
 await click('b:menu');await click('leavePractice');
 await select('drillFlag','kite');await select('drillEnemy','kite');
 for(const [angle,able,returnFire] of [['cross',true,false],['line',true,true],['exposed',false,true],['bow',false,false]]){
  await select('drillAngle',angle);
  await click('practice');await wait('#fireSolution .banks');await snap(angle+'-kite');
  const ready=!!(await p.locator('.banks .ready').count());
  const enemy=(await read('.returnFire')).includes('可还击');
  assert.equal(ready,able,angle);assert.equal(enemy,returnFire,angle);
  rows.push({angle,ready,enemy});
  if(able){await p.keyboard.press('q');await p.waitForFunction(()=>document.querySelector('.banks')?.textContent.includes('秒'))}
  await click('b:menu');await click('leavePractice');
 }
 assert.equal(await p.evaluate(()=>localStorage.getItem('brasswake.library.3.slot.0')),null);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/results.json',JSON.stringify({start,report,title,rows,errors},null,2)+'\n');
 console.log('PASS',rows);
}catch(e){await snap('error');console.error(errors);throw e}finally{await browser.close()}
