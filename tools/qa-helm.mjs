// Run against the built game. All changes use public menu controls and a
// temporary browser context. Ordinary launch timings are recorded separately.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root='qa/helm-layout';
await mkdir(root,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
 args:['--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const errors=[],report={};
const url=pathToFileURL(resolve('index.html')).href;
const p=await browser.newPage({viewport:{width:1280,height:720}});
p.setDefaultTimeout(20000);
const click=id=>p.locator('[data-act="'+id+'"]:visible').last().click();
const choose=(id,key)=>p.selectOption('[data-change="'+id+'"]',key);
const snap=async name=>{await p.mouse.move(0,0);await p.waitForTimeout(300);await p.screenshot({path:root+'/'+name+'.png'})};
p.on('pageerror',err=>errors.push(err.message));
p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,150))});
try{
 await p.goto(url);await p.waitForSelector('#load',{state:'hidden'});
 await p.waitForSelector('.menuLine.keyed');
 await p.waitForFunction(()=>document.getAnimations().filter(a=>a.effect?.target?.matches('.menuLine,.titleBrand')).every(a=>a.playState==='finished'));
 await snap('title');
 await click('scenario');
 await p.waitForSelector('.drillCard select');
 report.grid=await p.evaluate(()=>{
  const select=id=>document.querySelector('[data-change="'+id+'"]');
  const set=(id,key)=>{const node=select(id);node.value=key;node.dispatchEvent(new Event('change',{bubbles:true}))};
  const types=Array.from(select('drillFlag').options,o=>o.value);
  const angles=Array.from(select('drillAngle').options,o=>o.value);
  const clipped=[],values=[];let minGap=Infinity;
  const bounds=el=>el.getBoundingClientRect();
  const all=query=>Array.from(document.querySelectorAll(query));
  for(const [i,type] of types.entries()){
   set('drillFlag',type);set('drillEnemy',types.at(-1-i));
   for(const angle of angles){
    set('drillAngle',angle);
    const cards=all('.drillCard'),lines=all('.drillStats');
    if(cards.length!==2||select('drillFlag').value!==type||select('drillAngle').value!==angle)throw Error('选择没有保留');
    const box=bounds(document.querySelector('.scenarioPanel'));
    const first=bounds(document.querySelector('.trialStart'));
    const sets=all('.drillStats,.drillStats>*:not(.ico),.drillCard,.drillPick,.trialStart .btn,.trialStart select');
    const bad=sets.find(n=>{
     const q=bounds(n);
     return n.scrollWidth>n.clientWidth+2||q.left<box.left-1||q.right>box.right+1||q.bottom>box.bottom+1||q.height<10;
    });
    const gap=first.top-Math.max(...lines.map(n=>bounds(n).bottom));
    minGap=Math.min(minGap,gap);
    if(bad||gap<0)clipped.push({type,angle,which:bad?.className,text:bad?.textContent.slice(0,80),gap});
    values.push({type,angle,own:lines[0].innerText,enemy:lines[1].innerText});
   }
  }
  return {ships:types.length,directions:angles.length,total:values.length,minGap,clipped,values};
 });
 await writeFile(root+'/matrix.json',JSON.stringify(report.grid,null,2)+'\n');
 delete report.grid.values;
 console.log('Drill room',JSON.stringify(report.grid).slice(0,430));
 assert.equal(report.grid.total,192);assert.equal(report.grid.clipped.length,0);
 await choose('drillAngle','line');await choose('drillFlag','regent');await choose('drillEnemy','kite');
 await snap('regent');
 // Two events in the same task must start exactly one game.
 await p.evaluate(()=>{
  window.launchCount=0;
  const watch=new MutationObserver(list=>{
   for(const change of list)for(const n of change.addedNodes)if(n.classList?.contains('launchCurtain'))window.launchCount++;
  });
  watch.observe(document.getElementById('frame'),{childList:true});
  const btn=document.querySelector('[data-act="practice"]');btn.click();btn.click();
 });
 await p.waitForSelector('.bridgeView .banks .ready');assert.equal(await p.evaluate(()=>window.launchCount),1);
 assert.equal(await p.locator('.launchCurtain').count(),0);
 await p.keyboard.press('q');
 await p.waitForFunction(()=>document.getElementById('fireSolution')?.innerText.includes('另一层炮位'));
 await p.keyboard.press('Space');
 await snap('regent-reload');
 report.extra=await p.locator('#fireSolution').innerText();
 assert.match(report.extra,/G 用另一层炮位/);
 await click('b:menu');await click('leavePractice');
 await click('pickScenario:1');await click('practice');
 await p.waitForSelector('.fightHud .orderDeck .battleTools');
 await snap('column');
 report.formation=await p.locator('.unitRow').count();
 assert.ok(report.formation>=10);
 assert.equal(await p.evaluate(()=>localStorage.getItem('brasswake.library.3.slot.0')),null);
 assert.deepEqual(errors,[]);
 console.log('PASS',report.formation,'ships on the player side');
}catch(err){await snap('error');throw err}
finally{
 await writeFile(root+'/summary.json',JSON.stringify({...report,errors},null,2)+'\n');await browser.close();
}
