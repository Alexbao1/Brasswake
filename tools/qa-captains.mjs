// Exercise the released application using visible controls, keyboard and real
// navigation. The test only reads its own profile's autosave for assertions.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const args=process.argv.slice(2),arg=(key,d)=>args.find(t=>t.startsWith('--'+key+'='))?.slice(key.length+3)??d;
const scenarios=arg('scenario','book,first,orders').split(',');
assert.ok(scenarios.every(q=>['book','first','orders'].includes(q)),'Unknown scenario');
const sizes=arg('sizes','1280x720,1024x768,1920x1080,2560x1080').split(',').map(s=>{
 assert.match(s,/^\d{3,4}x\d{3,4}$/);
 return s.split('x').map(Number);
});
const label=arg('out','');
assert.match(label,/^[a-z0-9_-]*$/i);
const out='qa/captains'+(label?'/'+label:'');
await mkdir(out,{recursive:true});
const app=pathToFileURL(resolve('index.html')).href;
const base=pathToFileURL(resolve('.')).href+'/',files=new Map();
// --source substitutes only JS and CSS, keeping normal release semantics and assets.
// The bundled files never touch the build directory or another test's profile.
if(args.includes('--source')){
 const {build}=await import('esbuild');
 const bundle=await build({entryPoints:['src/main.js'],outfile:out+'/virtual.js',write:false,bundle:true,
  platform:'browser',format:'iife',target:'chrome110',minify:true,external:['../assets/brass-*.svg'],
  define:{__DEV__:'false'},charset:'utf8',loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
 for(const file of bundle.outputFiles)files.set(base+'game/brasswake.'+(file.path.endsWith('.css')?'css':'js'),Buffer.from(file.contents));
 assert.equal(files.size,2);
}
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:[
 '--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const results=[];
async function run([width,height],scenario){
 const viewport={width,height},p=await browser.newPage({viewport,serviceWorkers:'block',locale:'zh-CN'});
 await p.route('**/*',route=>{
  const url=route.request().url();
  if(files.has(url))return route.fulfill({status:200,contentType:url.endsWith('.css')?'text/css':'text/javascript',body:files.get(url)});
  if(url.startsWith(base)||/^(data:|blob:|about:blank)/.test(url))return route.continue();
  return route.abort();
 });
 const errors=[],log={viewport,scenario,source:!!files.size,errors,photos:[]},prefix=width+'x'+height+'-'+scenario;
 console.log('RUN',prefix,new Date().toISOString());
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
 p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))errors.push(r.url())});
 p.setDefaultTimeout(22000);
 const wait=(q,timeout=25000)=>p.waitForSelector(q,{timeout});
 const target=id=>p.locator('[data-act="'+id+'"]:visible').last();
 const click=id=>target(id).click();
 const keys=async(...ks)=>{for(const k of ks)await p.keyboard.press(k)};
 const speedUp=()=>keys('t','t','t','t','t');
 const watch=async()=>{
  await wait('.sightingCard',190000);
  const {id,ship,isolated}= (await save()).cruise.report;
  const note=await p.locator('.sightingCard').innerText();
  assert.match(note,/1×\s*·\s*暂停/);
  (log.reports??=[]).push({id,ship,isolated:!!isolated,note});
  await shot('sighting-'+id+'-'+log.reports.length);await keys('Space');
  await p.locator('.sightingCard').waitFor({state:'hidden'});
  return id;
 };
 // An observer can interrupt a plotted trip. Acknowledge a *visible* report
 // before reapplying time compression. Forced combat at sea must not time out.
 const contact=async id=>{
  const q='#actionAtSea [data-act="nav:contact:'+id+'"]';
  for(let i=0;i<6;i++){
   await wait(q+',.sightingCard,.bridgeView',180000);
   if(await p.locator('.sightingCard').isVisible()){await watch();await speedUp();continue}
   if(await p.locator('.bridgeView').isVisible()){
    assert.match(id,/^e/,'意外被迫接战，未抵达 '+id);return false;
   }
   return true;
  }
  assert.fail('连续六次遇敌，未抵达 '+id);
 };
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('brasswake.library.3.slot.0')).c);
 const shot=async name=>{
  const file=prefix+'-'+name+'.png';
  await p.mouse.move(20,20);await p.waitForTimeout(380);
  await p.screenshot({path:out+'/'+file});log.photos.push(file);
  if(args.includes('--verbose'))console.log('SHOT',file,new Date().toISOString().slice(11,19));
 };
 const top=async name=>wait('.modal-'+name);
 const checkPictures=async(selector,n,unique)=>{
  await p.waitForTimeout(260);
  const panels=await p.locator(selector).evaluateAll(nodes=>Promise.all(nodes.map(async box=>{
   const r=box.getBoundingClientRect(),css=getComputedStyle(box.querySelector('i'));
   const el=new Image();el.src=css.backgroundImage.split('"')[1];await el.decode();
   const w=r.width,h=r.height;
   const internal=document.elementFromPoint(r.left+w/2,r.top+h/2);
   const visible=r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&box.contains(internal);
   return {id:el.src.split('/').pop()+' '+css.backgroundPosition,width:w,height:h,visible,
    ratio:el.naturalWidth/parseFloat(css.backgroundSize)*100/el.naturalHeight};
  })));
  assert.equal(panels.length,n);
  assert.equal(new Set(panels.map(q=>q.id)).size,unique);
  for(const q of panels){
   assert.ok(q.visible,'画幅遮挡 '+JSON.stringify(q));
   assert.ok(Math.abs(q.width/q.height-.5)<.006&&Math.abs(q.ratio-.5)<.003,'画幅比例错误 '+JSON.stringify(q));
  }
  return {count:n,unique,width:+panels[0].width.toFixed(2),height:+panels[0].height.toFixed(2)};
 };
 try{
  // Seed 6 finds the derelict gyro. The first sale must remain reachable
  // while its location is recorded, even when the player bypasses battle.
  if(scenario==='first')await p.addInitScript(()=>{Date.now=()=>6});
  await p.goto(app);assert.equal(await p.evaluate(()=>typeof window.__brass),'undefined');
  if(scenario==='book'){
   await click('new');await click('start:port');await top('officers');await shot('fleet');
   const opening=await save();
   assert.deepEqual(opening.fleet,[1,4]);
   assert.deepEqual(opening.ships.map(q=>q.id),[1,4]);
   assert.equal(opening.ships.find(q=>q.id===4).type,'swift');
   assert.deepEqual(opening.watch.posts[4],{captain:'maeve',tactic:'guard'});
   assert.deepEqual(Object.keys(opening.watch.posts),['4']);
   // The first wing has one captain. Give the standby captain a seat, then
   // actually pay for a third ship before testing transfers and keyboard focus.
   await click('crew:ship:4');await click('crew:book:4');await click('crew:catalog:ordinary');
   await click('crew:profile:yan:4');await click('crew:assign:yan:guard');await top('officers');
   assert.deepEqual((await save()).watch.posts[4],{captain:'yan',tactic:'guard'});
   await shot('standby');await keys('Escape');
   await click('go:dock');await click('go:album:yard');await click('viewBerth:swift');
   await click('orderHull:swift');await click('confirm');await top('welcome');await shot('commission');
   const delivered=await save(),third=delivered.fleet.at(-1),thirdId=String(third);
   assert.deepEqual(delivered.fleet,[1,4,opening.nextShip]);
   assert.equal(delivered.ships.find(q=>q.id===third).type,'swift');
   assert.ok(delivered.credits<opening.credits);
   log.purchase={id:third,cost:opening.credits-delivered.credits,remaining:delivered.credits};
   await click('manage:'+third);await click('crew:open:'+third);await click('crew:ship:'+third);
   await click('crew:book:'+third);await click('crew:catalog:ordinary');await click('crew:profile:maeve:'+third);
   await click('crew:promise:strike');await click('crew:assign:maeve:strike');await top('officers');
   assert.deepEqual((await save()).watch.posts[third],{captain:'maeve',tactic:'strike'});
   await shot('third');await click('crew:ship:4');await click('crew:book:4');await top('captains');
   log.rare=await checkPictures('.marinerShelf .marinerPoster',12,12);
   await shot('rare');
   const before=await save();
   await click('crew:profile:lin:4');await top('profile');
   log.profile=await checkPictures('.profileRoom .marinerPoster',1,1);
   await shot('lin');await click('crew:portrait:lin');await top('portrait');
   assert.ok(await p.locator('#screen').evaluate(s=>s.inert));
   for(const key of ['Shift+Tab','Tab','Tab','Shift+Tab']){
    await keys(key);
    assert.ok(await p.evaluate(()=>document.activeElement.closest('.modal-portrait')!==null));
   }
   log.art=await checkPictures('.portraitGallery .marinerPoster',1,1);
   await shot('art');
   const sequence=[];
   for(let i=0;i<12;i++){
    sequence.push(await p.locator('.modal-portrait h2').innerText());
    if(i===7)await shot('indigo');
    await keys('ArrowRight');
   }
   assert.equal(new Set(sequence).size,12);
   await keys('ArrowLeft');assert.equal(await p.locator('.modal-portrait h2').innerText(),'潮婆');
   await click('crew:inspect');await top('profile');
   assert.match(await p.locator('.profileRoom').innerText(),/潮婆/);
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.act),'crew:portrait:tide');
   await keys('Escape');await click('crew:catalog:ordinary');
   log.common=await checkPictures('.marinerShelf .marinerPoster',8,8);
   await shot('ordinary');
   await click('crew:profile:wu:4');await click('crew:portrait:wu');
   const portCrew=[];
   for(let i=0;i<8;i++){
    portCrew.push(await p.locator('.modal-portrait h2').innerText());
    await keys('ArrowRight');
   }
   assert.equal(new Set(portCrew).size,8);
   await keys('ArrowRight');assert.equal(await p.locator('.modal-portrait h2').innerText(),'米拉');
   if(width===1280)await shot('mira');
   await keys('Escape','Escape');await top('captains');
   assert.deepEqual((await save()).watch,before.watch);
   await click('crew:profile:mira:4');await click('crew:meet:mira');
   const seats=p.locator('[data-change="crewBerth"]');
   assert.equal(await seats.inputValue(),'4');
   await seats.focus();
   for(const [key,id] of [['End',thirdId],['Home','4'],['ArrowDown',thirdId],['ArrowUp','4']]){
    await keys(key);
    assert.equal(await seats.inputValue(),id);
    const label=await seats.evaluate(el=>el.selectedOptions[0].textContent);
    assert.ok(label.startsWith(id+' 号'),label);
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.change),'crewBerth');
   }
   await keys('Escape');await top('profile');
   assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.change),'crewBerth');
   await seats.selectOption(thirdId);assert.ok(await target('crew:assign:mira:strike').isVisible());
   await seats.selectOption('4');assert.match(await p.locator('.profileRoom').innerText(),/换哨/);
   await click('crew:assign:mira:guard');
   await click('crew:bonds');await top('bonds');
   assert.match(await p.locator('.bondGrid .lit').allInnerTexts().then(a=>a.join(' ')),/换哨/);
   await shot('bonds');await keys('Escape');await click('crew:duty:4:rear');
   await click('crew:division:4:3');await click('crew:flag:4');
   const changed=await save();
   assert.equal(changed.fleet[0],4);assert.deepEqual(changed.watch.posts[1],{captain:'mira',tactic:'rear'});
   assert.ok(!changed.watch.posts[4]);assert.equal(changed.ships.find(s=>s.id===4).division,3);
   await keys('Escape');assert.ok(!await p.locator('#screen').evaluate(s=>s.inert));
   await p.reload();await click('load:0');await wait('.portIdentity');
   assert.deepEqual((await save()).watch,changed.watch);assert.deepEqual((await save()).fleet,changed.fleet);
   log.flagship={fleet:changed.fleet,posts:changed.watch.posts};
   await shot('flag');
   await click('crew:open:4');await click('crew:book:4');await click('crew:catalog:ordinary');
   await click('crew:profile:mira:4');
   await p.locator('[data-change="crewBerth"]').selectOption(thirdId);
   assert.match(await p.locator('.profileRoom').innerText(),/梅芙 将调往/);
   await shot('transfer');await keys('Escape','Escape');
   assert.deepEqual((await save()).watch,changed.watch);
   await click('crew:ship:1');await click('crew:book:1');
   await click('crew:profile:indigo:1');await shot('lead');await click('crew:trace:indigo');
   await wait('#voyage');
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('brasswake.library.3.slot.0')).c.cruise.route==='tip2');
   assert.equal((await save()).cruise.route,'tip2');
   log.lead=(await save()).cruise.route;
   await keys('m');await wait('#navMap');await shot('chart');
   await keys('m');
   if(width===1280||args.includes('--elite')){
    await speedUp();
    if(await contact('e2'))await keys('f');
    await wait('.bridgeView');
    assert.ok(log.reports?.some(q=>q.id===2),'应有目标海区瞭望报告');
    const spec=(await save()).battle.spec;
    assert.equal(spec.elite,'indigo');assert.equal(spec.friends[0].id,4);
    assert.equal(spec.officers.posts[0].captain,'mira');
    await wait('.eliteEncounter [aria-label="靛羽头像"]');
    await shot('elite');
   }
  }else if(scenario==='first'){
   await click('quick');await wait('#voyage');await shot('water');
   await keys('l');await top('journey');await shot('guide');await click('journey:toggle');
   assert.equal((await save()).cruise.guide,false);
   await keys('l');await click('journey:toggle');assert.equal((await save()).cruise.guide,true);
   await keys('g','f');assert.equal((await save()).cruise.going,'c0','F must not cancel a distant course');
   await speedUp();await contact('c0');
   // Give the tender time to settle after the flagship drops anchor.
   await p.waitForTimeout(2700);
   await shot('salvage');await keys('f');
   await wait('.operation');await shot('working');
   const active=await save(),job=active.cruise.job;
   assert.ok(job?.kind==='lift'&&job.total>0);assert.deepEqual(active.fleet,[1,4]);
   log.job={worker:active.fleet[job.worker],duration:job.total};
   assert.equal(log.job.worker,4);assert.ok(job.total<11);
   await wait('#actionAtSea [data-act="nav:plot:p1"]',42000);await shot('choice');
   await click('nav:plot:p1');await speedUp();await contact('p1');await keys('f');await top('arrival');await shot('arrival');
   const arrival=await save();assert.equal(arrival.cargo.grain.q,12);
   assert.equal(arrival.seen.gyro,true);assert.equal(arrival.encounter,null);
   assert.match(await p.locator('.arrivalLesson').innerText(),/陀螺/);
   await click('journey:quote');await top('firstSale');await shot('quote');
   assert.equal((await save()).credits,arrival.credits);
   await click('journey:sell');await top('receipt');await shot('receipt');
   const sold=await save();log.receipt=sold.cruise.receipt;
   assert.equal(sold.credits-arrival.credits,log.receipt.value);assert.equal(sold.cruise.guide,false);
   await click('journey:meet:ember');await top('profile');await shot('story');
   const stats=p.locator('.profileRoom .watchTraits');
   assert.ok(!(await stats.isVisible()));
   assert.match(await p.locator('.profileRoom [data-speaker]').innerText(),/粮船/);
   await p.locator('.profileRoom summary').click();assert.ok(await stats.isVisible());await shot('read-stats');
   await p.locator('.profileRoom summary').click();
   await click('crew:meet:ember:0');await shot('pledge');
   assert.match(await p.locator('.profileRoom [data-speaker]').innerText(),/退路/);
   await click('crew:assign:ember:rear');
   await top('officers');await shot('appointed');await click('crew:fit:4');
   for(const item of ['echo','lamp']){
    await click('relic:pick:'+item);await click('relic:apply:'+item);await click('confirm');
   }
   await shot('fit');await p.reload();await click('load:0');await wait('.portIdentity');
   const saved=await save();assert.deepEqual(saved.watch.posts[4],{captain:'ember',tactic:'rear'});
   assert.deepEqual(saved.ships.find(q=>q.id===4).relics,['echo','lamp']);
   assert.equal(saved.seen.gyro,true);assert.equal(saved.watch.meetings.ember.reply,0);await shot('port');
   await click('crew:open:1');await click('crew:ship:4');await click('crew:profile:ember:4');
   await top('profile');assert.match(await p.locator('.profileRoom .watchQuote:visible').innerText(),/多留/);
   assert.equal(await p.locator('.profileRoom .officerLeaf[open]').count(),0);
   await p.locator('.profileRoom summary').click();await shot('revisit');
   assert.match(await p.locator('.profileRoom .officerLeaf').innerText(),/退路/);
   await keys('Escape','Escape');await wait('.portIdentity');
   await click('loadCargo');await shot('reload-goods');
   assert.match(await p.locator('[data-act="trade"]:visible').innerText(),/买下装船/);
   await click('go:port');await wait('.portIdentity');
   await click('portServices');await shot('services');
  }else{
   await click('quick');await wait('#voyage');await keys('g');await speedUp();await contact('c0');
   const start=await save();assert.deepEqual(start.fleet,[1,4]);
   const division=start.ships.find(v=>v.id===4).division;
   assert.equal(division,2);
   await keys('f');await wait('#actionAtSea [data-act="nav:plot:p1"]',36000);await keys('g');await speedUp();await watch();await wait('#actionAtSea [data-act="nav:bearing"]',130000);await keys('f');
   await wait('.bridgeCompact');await shot('compact');await keys('o');await wait('#bridgeOrders');await shot('orders');
   await keys('o');await click('b:menu');await click('options');await click('toggle:fullHUD');
   await keys('Escape','Escape');await wait('.bridgeFull');await shot('full');
   await keys('Tab');await top('signals');
   await keys('ArrowDown','ArrowDown','ArrowDown');
   assert.ok(await p.evaluate(()=>document.activeElement.closest('.modal-signals')!==null));
   await click('pennant:group:'+division);await shot('pick');
   await click('pennant:send:rear:0');await keys('Tab');await wait('.modal-signals .dutyRow strong');
   await shot('pending');await keys('Tab','Space');
   await p.waitForFunction(()=>document.querySelector('#signalState')?.innerText.includes('后卫'));
   await keys('Space','Tab');await top('signals');await shot('received');await keys('Tab');
   await click('b:menu');await click('retreat');await click('confirm');await keys('4');await wait('.modal-report',120000);
   assert.match(await p.locator('.resultLine').allInnerTexts().then(a=>a.join(' ')),/梅芙 · 回旗 1/);await shot('report');
   const done=await save();assert.equal(done.ships.find(s=>s.id===4).shipmates.maeve.orders,1);
   await click('returnPort:home');await wait('#voyage');await speedUp();await contact('p0');await keys('f');
   await wait('.portIdentity');await click('crew:open:1');await click('crew:ship:4');
   await click('crew:profile:maeve:4');await wait('.serviceEntry');
   assert.match(await p.locator('.serviceEntry').innerText(),/回旗 1 次/);await shot('mates');
   await keys('Escape');await click('crew:ship:4');await click('crew:flag:4');
   const swapped=await save();
   assert.deepEqual(swapped.fleet,[4,1]);
   assert.equal(swapped.watch.posts[1].captain,'maeve');assert.equal(swapped.watch.posts[4],undefined);
   assert.equal(swapped.ships.find(q=>q.id===4).shipmates.maeve.orders,1);
   log.flagship={fleet:swapped.fleet,posts:swapped.watch.posts};
   await shot('duo-flag');
  }
  assert.deepEqual(errors,[]);log.passed=true;console.log('PASS',prefix,log.photos.length,log.art||log.receipt||'');
 }catch(e){
  process.exitCode=1;log.passed=false;log.failure=e.stack;
  await shot('failure').catch(()=>{});
  console.error('FAILED',prefix,e.stack,errors,await p.evaluate(()=>document.body.innerText.slice(-380)).catch(()=>''));
 }finally{
  results.push(log);
  await writeFile(out+'/results.json',JSON.stringify(results,null,2)+'\n');
  await p.close();
 }
}
try{
 for(const scenario of scenarios){
  const targets=scenario==='book'?sizes:[scenario==='orders'?(sizes[1]||sizes[0]):sizes[0]];
  for(const size of targets)await run(size,scenario);
 }
}finally{await browser.close()}
