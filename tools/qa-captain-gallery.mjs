import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url()));
 p.setDefaultTimeout(6500);await p.goto(pathToFileURL(resolve('qa/船长辨识对照.html')).href);
 const click=async k=>p.locator('#'+k).click();
 const snap=async name=>{await p.mouse.move(2,2);await p.waitForTimeout(170);await p.screenshot({path:'qa/nav-art-'+name+'.png'})};
 const info=()=>p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,...['.ink','#deck'].map(k=>{const r=document.querySelector(k).getBoundingClientRect();return [r.width,r.height,r.bottom]})]);
 await snap('board');console.log(await info());
 for(const [width,height] of [[1024,768],[1920,1080],[2560,1080],[390,844],[1280,720]]){
  await p.setViewportSize({width,height});
  const [scrollW,scrollH,art,deck]=await info();console.log({width,scrollW,scrollH,art,deck});
  assert.ok(scrollW<=width);
  if(width>=1024)assert.ok(deck[2]<=height+3);
 }
 await p.locator('.portrait').first().click();
 await p.keyboard.press('ArrowLeft');assert.equal(await p.locator('#fullName').innerText(),'潮婆');await snap('detail');
 await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.name),'潮婆');
 // Freeze just the two comparison screenshots to the original review's
 // shuffled layout. The quiz and the shipped gallery always randomize freely.
 await click('names');await click('mix');
 const reference=['潮婆','萨洛','布兰','琦岚','朱萤','林澄','靛羽','石砚','阿玛拉','阿齐兹','柯隼','伊瑟'];
 const layout=await p.addStyleTag({content:reference.map((name,i)=>'.portrait[data-name="'+name+'"]{order:'+i+'}').join('')});
 await p.selectOption('#size','32');await click('mono');await snap('mono');
 await click('mono');await p.selectOption('#size','96');await click('blur');await snap('blocks');await layout.evaluate(node=>node.remove());await click('blur');await p.selectOption('#size','56');
 for(const group of ['rare','common']){
  await click(group);if(group==='common'){await click('names');await p.selectOption('#size','96');await snap('port-watch')}await click('start');await snap('quiz-'+group);
  const n=group==='rare'?12:8;
  for(let i=0;i<n;i++){
   const nth=await p.evaluate(()=>{
    const src=document.querySelector('#prompt .marinerFace i').style.cssText;
    return [...document.querySelectorAll('.portrait')].findIndex(q=>q.querySelector('template').content.querySelector('i i').style.cssText===src);
   });
   assert.ok(nth>=0);await p.locator('.portrait').nth((nth+(i===1?1:0))%n).click();
   assert.equal(await p.locator('.found').count(),1);
   if(i===1){assert.equal(await p.locator('.miss').count(),1);if(group==='rare')await snap('quiz-miss')}
   await click('next');
  }
  const result=await p.locator('#prompt').innerText();console.log("scripted avatar choices checked");assert.ok(result.includes((n-1)+' / '+n));
  if(group==='common')await snap('common');
 }

 // All choices below come from element identities. This verifies scoring,
 // never visual recognition by a player. Do not publish answers as a user score.
 await p.selectOption('#size','56');
 await click('rare');await click('blur');await click('blink');await snap('glance');
 assert.equal(await p.locator('#glanceBody [aria-label]').count(),0);
 await click('reveal');
 const stimulus=p.locator('#glanceBody .ink');
 await stimulus.waitFor();
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await p.locator('#glanceBody .tooSlow').waitFor();
 assert.equal(await stimulus.count(),0);
 await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'blink');
 for(const group of ['rare','common']){
  await click(group);
  if(group==='common'){await p.selectOption('#size','32');await click('mono');await click('blur')}
  const n=group==='rare'?12:8,sourceNames=new Set();
  await click('blink');
  assert.equal(await p.locator('#exposure').inputValue(),'600');
  for(let i=0;i<n;i++){
   await click('reveal');await stimulus.waitFor();
   const picture=await p.evaluate(()=>{
    const card=document.querySelector('#glanceBody .marinerPoster');
    const draw=card.querySelector('i').style.cssText;
    const name=[...document.querySelectorAll('#deck .portrait')].find(a=>a.querySelector('.marinerPoster i').style.cssText===draw)?.dataset.name;
    return {name,width:card.parentNode.getBoundingClientRect().width,aria:card.getAttribute('aria-label'),text:document.querySelector('#glanceBody').textContent};
   });
   assert.ok(picture.name);assert.equal(picture.aria,'待辨认的全身像');assert.equal(picture.text,'');
   assert.equal(picture.width,group==='rare'?56:32);
   assert.ok(!sourceNames.has(picture.name));sourceNames.add(picture.name);
   await p.locator('#unknown').waitFor();
   assert.equal(await stimulus.count(),0);
   const buttons=p.locator('.answers button');
   assert.equal(await buttons.count(),n);
   const index=(await buttons.allInnerTexts()).indexOf(picture.name);
   assert.ok(index>=0);
   if(i===0&&group==='rare')await snap('glance-answers');
   if(i===2)await click('unknown');
   else await buttons.nth((index+(i===1?1:0))%n).click();
  }
  const results=await p.locator('#glanceBody .tally').innerText();
  assert.ok(results.includes((n-2)+' / '+n));
  assert.equal(await p.locator('#glanceBody tr.wrong').count(),2);
  const downloading=p.waitForEvent('download');await click('saveResults');
  const download=await downloading,stream=await download.createReadStream(),chunks=[];
  for await(const bytes of stream)chunks.push(bytes);
  const records=Buffer.concat(chunks).toString('utf8').trim().split(/\r?\n/).slice(1).map(r=>r.split(','));
  assert.equal(records.length,n);
  assert.deepEqual(records.map(r=>r[6]),[...sourceNames]);
  assert.ok(records.every(r=>r.length===10&&+r[5]>=600&&+r[5]<=720&&+r[8]>=0&&+r[9]===Number(r[6]===r[7])));
  assert.ok(records.every(r=>group==='rare'?(r[1]==='56'&&r[3]==='色块'):(r[1]==='32'&&r[2]==='灰度')));
  assert.equal(records[2][7],'没认出');
  await download.delete();await click('toDeck');
  assert.equal(await p.locator('#glanceBody').innerText(),'');
  console.log('PASS',group,n,'scripted choices, exposure, unknown, CSV, reset');
 }
 await click('blink');await p.selectOption('#exposure','1200');await click('reveal');await stimulus.waitFor();
 await p.keyboard.press('Escape');await p.waitForTimeout(1300);
 assert.equal(await p.locator('#glanceBody button').count(),0);
 await p.setViewportSize({width:390,height:844});
 await click('blink');await p.selectOption('#exposure','2000');await click('reveal');await stimulus.waitFor();
 await p.locator('#unknown').waitFor();
 assert.ok(await p.locator('#glance').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await p.keyboard.press('Escape');
 assert.ok(await p.evaluate(()=>Object.keys(localStorage).length===0));

 console.log('errors',errors);assert.deepEqual(errors,[]);
}finally{await b.close()}
