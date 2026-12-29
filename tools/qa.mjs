import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile,readFile,access} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {capacity,weight,hullQuote} from '../src/game/company.js';
import {legInfo} from '../src/game/routes.js';
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const W=+(process.env.W||1536),H=+(process.env.H||864),issues=[],missing=new Set(),start=Date.now();
const loose=process.argv.includes('--unfinished-art');
const where=process.env.PLAY||'index.html';
const page=await browser.newPage({viewport:{width:W,height:H},acceptDownloads:true});
// --private bundles current sources into a temporary browser context. Keep
// the original production entry path for npm run qa and desktop packaging.
const isolated=process.argv.includes('--private');
const folder=isolated?'qa/stations/integration':'qa/reports';
await mkdir(folder,{recursive:true});
if(isolated){
 const local=pathToFileURL(resolve('.')).href+'/';
 const files=new Map();
 const result=await build({entryPoints:['src/main.js'],outfile:folder+'/private.js',write:false,
  bundle:true,format:'iife',platform:'browser',target:'chrome110',minify:true,charset:'utf8',
  external:['../assets/brass-*.svg'],define:{__DEV__:'true'},legalComments:'inline',
  loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
 for(const f of result.outputFiles){
  const kind=f.path.endsWith('.css')?'css':'js';
  files.set(local+'game/brasswake.'+kind,{body:Buffer.from(f.contents),contentType:kind==='css'?'text/css':'text/javascript'});
 }
 assert.equal(files.size,2);
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(files.has(url))return route.fulfill(files.get(url));
  if(url.startsWith(local)||/^(?:blob|data|about):/.test(url))return route.continue();
  issues.push('Unexpected external resource '+url.slice(0,160));return route.abort();
 });
}
const act=id=>page.locator('[data-act="'+id+'"]:visible').last();
const click=async (...actions)=>{
 for(const cmd of actions){
  if(isolated&&process.argv.includes('--verbose'))console.log('›',cmd);
  if(cmd.startsWith('#'))await page.keyboard.press(cmd.slice(1));
  else {
   if(/^go:(routes|log|operations|album|works)$/.test(cmd)&&!await act(cmd).isVisible())await act('portServices').click({timeout:4600});
   await act(cmd).click({timeout:['start','practice','load:0'].includes(cmd)?20000:5700});
  }
 }
};
const choose=(k,v)=>page.locator('[data-change="'+k+'"]:visible').last().selectOption(String(v),{timeout:4700});
const visible=id=>act(id).isVisible();
const snap=async(name,timeout=460)=>{await page.mouse.move(15,9);await page.waitForTimeout(timeout);await page.screenshot({path:folder+'/'+name+'.png'})};
const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('brasswake.library.3.slot.0'))?.c);
const checks=[];
const check=(label)=>{
 const elapsed=Date.now()-start;
 checks.push({label,elapsed});
 console.log('✓',label,'·',(elapsed/1000).toFixed(2));
};
const arriveByPilot=async id=>{
 const stop=Date.now()+200000;
 let report=0,last='',logAt=0;
 while(Date.now()<stop){
  const status=await page.evaluate(id=>{
   const has=selector=>document.querySelector(selector)?.getClientRects().length;
   const landing=[...document.querySelectorAll('[data-act="nav:contact:p'+id+'"]')].some(b=>b.innerText.includes('F')&&b.getClientRects().length);
   const ready=has('[data-act="nav:report:resume"]');
   const speeds=document.querySelector('#navRate')?.textContent?.match(/\d+(?=×)/g);
   return {landing,ready,ratio:Number(speeds?.at(-1)),help:document.querySelector('#voyage')?.innerText.replace(/\s+/g,' ').slice(0,125)};
  },id);
  if(status.landing){
   await snap('arrive',100);
   await click('#f');return;
  }
  if(status.ready){
   await snap('report-at-sea-'+(++report),60);
   await click('nav:report:resume');
  }else if(status.ratio&&status.ratio!==256){
   const steps=[1,4,16,64,128,256].indexOf(status.ratio);
   if(steps>=0)for(let i=steps;i<5;i++)await click('#t');
  }
  last=status.help;
  if(Date.now()>logAt){console.log('航行',last);logAt=Date.now()+15500}
  await page.waitForTimeout(760);
 }
 throw Error('未见抵港操作 · '+last);
};
const combat=async()=>page.evaluate(()=>{
 const d=window.__brass.d,w=d.w;
 return {tick:w.tick,seed:w.seed,selection:d.selection,weather:w.weather,goal:w.goal,
  friends:w.ships.filter(u=>u.team===0).map(u=>({serial:u.serial,type:u.type,division:u.division,drive:u.s.drive})),
  ships:w.ships.map(u=>[u.x,u.z,u.h,u.hull,u.speed,u.parts,u.rig,u.focus,u.kits,u.effect,u.cool,u.path,u.score]),shots:w.shots,journal:w.journal};
});
const exportFile=async(name)=>{
 const download=page.waitForEvent('download',{timeout:5600});
 await click('export:current');
 await (await download).saveAs(folder+'/'+name+'.json');
};
const expectState=async(label,expectation)=>{
 const c=await data();
 assert.ok(expectation(c),label+' · D'+c.day+' at '+c.at);
 check(label);
};
try{
 page.on('pageerror',e=>{issues.push(e.stack||String(e));console.error('PAGE ERROR',e)});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource:')){issues.push(m.text());console.error(m.text().slice(0,1200))}});
 page.on('requestfailed',req=>{const url=req.url().split('/').at(-1);if(req.failure()?.errorText!=='net::ERR_ABORTED')missing.add(url)});
 await page.addInitScript(()=>{Date.now=()=>42});
 await page.goto(pathToFileURL(resolve(where)).href);
 await page.waitForSelector('#load',{state:'hidden',timeout:6000});
 const dev=await page.evaluate(()=>!!window.__brass);
 console.log('Brasswake offline integration',W,H,dev?'dev':'production');
 await click('options','toggle:reduced','back','guide','readGuide:battle','back','new');
 await page.fill('[data-input=company]','试航 & 流沙');
 await page.fill('[data-input=name]','东风<一号>');
 await click('lead:freight','lead:kite','start');
 await page.waitForSelector('#voyage');
 await click('#f','story');
 await expectState('首航只有中型旗舰和一艘配绞盘的雨燕，两艘都用纯帆',c=>c.ships.length===2&&
  c.fleet.join(',')==='1,4'&&c.ships.map(v=>v.type).join(',')==='kite,swift'&&
  c.ships.every(s=>s.drivetrain==='sail'&&s.fit[1]===0)&&c.ships[1].mount===1&&c.watch.posts[4].captain==='maeve'&&
  c.credits===6500&&c.steel===8&&c.cores===1&&c.ships[0].keel.firstName==='东风<一号>');
 await snap('opening');
 await click('#Space','#Space');
 await snap('face');
 for(let i=0;i<3;i++)await click('read:999','answer:0');
 await expectState('主线序章，保留信件和物证，舰名含特殊字符',c=>c.story.at==='dock'&&c.story.clues.length===2&&c.story.letters[0]==='one'&&c.ships[0].name==='东风<一号>');
 await click('go:market','go:market:requests','sign:2','stockOrder:2');
 await snap('trade');
 await click('trade');
 await expectState('按锁价合同备货',c=>c.cargo.grain.q===34&&c.contracts.length===1);
 // Fill the remaining space with a real second consignment. No extra
 // cargo racks, borrowed hulls or changes to the opening campaign.
 const stocked=await data(),slots=capacity(stocked),cloth=slots-weight(stocked.cargo);
 assert.equal(slots,71);assert.equal(cloth,37);
 await click('ware:cloth');
 await page.fill('[data-input="amount"]',String(cloth));
 await click('trade','go:chart');
 const loaded=await data();
 assert.equal(loaded.cargo.cloth.q,cloth);assert.equal(weight(loaded.cargo),slots);
 const passage=legInfo(loaded,loaded.at,1,loaded.fleet,'normal');
 assert.ok(loaded.credits>=loaded.reserve+passage.cost);
 check('用首航空舱顺带捎货，保留航费与周转金');
 await snap('map');
 await click('sail');
 await page.waitForSelector('#voyage');
 await arriveByPilot(1);
 await expectState('赤炉港抵达，开销与在途天数',c=>c.at===1&&c.day===loaded.day+passage.days&&c.credits===loaded.credits-passage.cost);
 const landed=await data(),pilot=landed.voyage.pilotage,order=loaded.contracts[0];
 assert.ok(pilot.clean&&pilot.impacts===0&&pilot.cargo===slots&&pilot.metres>0);
 check('满载领航全程无碰撞');
 const settlement=order.n*order.unit+order.premium;
 await click('go:market:requests','deliver:'+order.id);
 await expectState('按合同价收款和领取奖金，释放粮食舱位',c=>!c.cargo.grain&&c.ordersDone===1&&c.cargo.cloth.q===cloth&&
  !c.contracts.length&&c.credits===landed.credits+settlement&&c.cruise.receipt?.value===settlement&&c.cruise.receipt.source==='contract');
 const onArrival=await data();
 await click('go:market:inventory','sellBag:cloth:0','trade');
 await expectState('售出首航布料，回收成本并获利',c=>!c.cargo.cloth&&c.credits>onArrival.credits+loaded.cargo.cloth.cost);
 const sales=(await data()).credits-onArrival.credits;
 await click('go:works','source:make','make','wait','rest:2','layover');
 await expectState('补料并制造钢材',c=>c.steel===11&&c.batches===1&&c.day===5);
 await click('go:works:project','source:invest','invest','go:album','go:album:museum','claim:forge');
 await expectState('投资港建并领取许可',c=>c.permits.includes('forge'));
 // The opening duo has no reserve. Commission a third ship, then assign
 // only that paid-for hull to freight. The winch stays with the flagship.
 const beforeYard=await data(),boat=beforeYard.nextShip,price=hullQuote(beforeYard,'swift');
 await click('go:dock','go:album:yard','viewBerth:swift','orderHull:swift','confirm');
 await expectState('用经营收入买第三艘船，船台照价收银与钢材',c=>c.credits===beforeYard.credits-price.credits&&c.steel===beforeYard.steel-price.steel&&
  c.ships.length===3&&c.collection.length===2&&c.fleet.includes(boat)&&c.ships.find(v=>v.id===boat)?.type==='swift');
 await click('manage:'+boat,'dockTab:status','roster:'+boat+':reserve');
 const ferry=(await data()).ships.find(v=>v.id===boat);
 await expectState('新买的雨燕暂离主队，打捞艇仍随旗舰',c=>c.fleet.join(',')==='1,4'&&c.watch.posts[4]?.captain==='maeve'&&!!ferry.name);
 await click('go:routes','go:routes:new');
 await choose('route:boat',boat);
 await choose('route:to',0);
 await choose('route:out.mode','supply');await choose('route:out.k','ore');
 await page.fill('[data-change="route:out.limit"]','11');await page.locator('[data-change="route:out.limit"]').blur();
 await choose('route:back.mode','empty');
 await click('routeConfirm');
 const route=(await data()).routes[0];
 assert.deepEqual([route.boat,route.run.mode,route.run.k,route.run.n,route.run.from,route.run.to],[boat,'supply','ore',11,1,0]);
 await snap('supply');
 await click('wait','rest:5','layover');
 await expectState('商船采购、私仓交割及空返',c=>c.autoTrips>=1&&c.ports[0].hold.ore.q>=11);
 const sent=(await data()).routes[0];
 assert.ok(sent.history.some(v=>v.store&&v.delivered===11)&&sent.history.some(v=>!v.store&&v.delivered===0));
 assert.equal(sent.run.mode,'supply');
 await click('editRoute:'+route.id);
 await choose('route:out.mode','auto');await choose('route:back.mode','auto');
 await page.fill('[data-change="route:out.limit"]','0');await page.locator('[data-change="route:out.limit"]').blur();
 await click('routeConfirm');
 const edited=(await data()).routes[0];
 assert.deepEqual(edited.run,sent.run);
 assert.deepEqual([edited.out.mode,edited.out.limit,edited.back.mode],['auto',0,'auto']);
 await click('wait','rest:14','layover');
 const underway=await data(),trading=underway.routes[0];
 assert.equal(trading.run.mode,'auto');
 assert.ok(trading.run.n>11&&trading.total>0&&trading.completed>sent.completed);
 check('改派保留在途货单，后续双向贸易有净收益');
 await snap('trading');
 await click('recall:'+route.id);
 const pending=(await data()).routes[0];
 assert.ok(pending.recall&&pending.run.due>underway.day);
 assert.deepEqual(pending.run,trading.run);
 await click('wait','rest:7','layover');
 await expectState('商船送完最后一批货再归队待命',c=>!c.routes.length&&!c.fleet.includes(boat)&&c.ships.some(v=>v.id===boat&&v.name===ferry.name)&&
  c.autoTrips===underway.autoTrips+1&&c.freightTrips===underway.freightTrips+1);
 const recalled=await data(),present=recalled.nextShip;
 await click('go:port','story','read:999','answer:0','read:999','answer:0');
 await expectState('剧情赠船及解锁进度',c=>c.story.at==='bell'&&c.collection.length===3&&c.ships.some(v=>v.id===present&&v.type==='dawn'&&v.keel.source==='story'));
 await snap('gift');
 await click('manage:'+present,'dockTab:looks','trySkin:1');
 assert.ok(await act('applyPaint').isDisabled(),'三种不同船型尚不能解锁极昼');
 const prior=await data(),used=hullQuote(prior,'freight',2);
 await click('go:album:yard','viewBerth:freight','slip:2','orderHull:freight','confirm');
 await expectState('用货款接收寄售驮鲸，解锁第四种舰型涂装',c=>c.collection.length===4&&c.credits===prior.credits-used.credits&&
  c.steel===prior.steel-used.steel&&c.ships.some(v=>v.type==='freight'&&v.keel.source==='used'&&v.id===prior.nextShip));
 await click('manage:'+prior.nextShip,'manage:'+present,'dockTab:looks','tryPaint:4','trySkin:1','applyPaint','dockTab:fit','fitOption:2','equip','dockTab:record');
 await snap('record');
 await expectState('换装与永久持有',c=>c.ships.some(v=>v.id===present&&v.fit[0]===2&&v.paint===4&&v.skin===1&&!!(v.owned[0]&(1<<2))));
 await click('dockTab:status','roster:'+present+':flag','archive','save:1');
 const deployed=await data();
 assert.deepEqual(deployed.fleet,[present,1,4,prior.nextShip]);
 await exportFile('voyage');
 await click('back','go:operations','sortie:patrol:0');
 await snap('battle');
 if(dev){
  const {friends}=await combat();
  assert.deepEqual(friends.map(u=>u.serial),deployed.fleet);
  assert.equal(friends.filter(u=>u.drive==='sail').length,2);
 }
 await click('b:all','b:forms','b:form:twins','#Control+2','#2');
 await page.mouse.move(W*.62,H*.394);await page.mouse.down({button:'right'});await page.mouse.move(W*.63,H*.463,{steps:8});await page.mouse.up({button:'right'});
 if(dev){
  const line=await combat();
  assert.ok(line.friends.every(u=>u.division===2));
  assert.ok(line.ships[0][11][0].h>1);
 }
 check('更换旗舰后混编出击，四舰重编二队并接受航向命令');
 await click('b:auto','b:rate:4');
 await page.waitForTimeout(3400);
 await click('#Space');
 await snap('volley');
 const before=dev&&await combat();
 await click('b:menu','archive','save:2','load:2','confirm');
 await page.waitForTimeout(420);
 if(dev)assert.deepEqual(await combat(),before);
 check('海战暂停、航向拖动、阵型与读档后状态');
 const engagement=await data();
 await click('b:menu','retreat','confirm');
 // Retreat sets a course. A victory while withdrawing is still a victory.
 if(dev)await page.waitForFunction(()=>!!window.__brass.d.w.withdrawal?.destination,null,{timeout:5500});
 await snap('withdrawal',150);
 check('撤离令生效后继续航行并交战');
 if(await visible('b:rate:4')&&!await visible('debrief'))await click('b:rate:4');
 await act('debrief').waitFor({state:'visible',timeout:120000});
 await snap('report');
 await click('debrief');await snap('debrief');await click('back','returnPort');
 check('复盘往返不触发重复结算');
 await expectState('撤离令后按实际胜负结算，五艘船齐全且只有一份战报',c=>!c.battle&&c.memories.length===1&&c.collection.length===4&&c.ships.length===5&&
  c.memories[0].battleId===engagement.battle.spec.battleId&&c.memories[0].kind==='patrol'&&c.day===engagement.day+(c.memories[0].won?1:2));
 const result=(await data()).memories[0];
 console.log('战报',result.reason,'·',Math.round(result.time),'秒');
 await click('archive');
 await page.locator('#restore').setInputFiles(folder+'/voyage.json');
 await click('confirm');
 const backup=JSON.parse(await readFile(folder+'/voyage.json','utf8')).c;
 assert.deepEqual(await data(),backup);
 check('导出、恢复及跨存档校验');
 await click('menu','mainMenu','scenario','pickScenario:1','practice');
 await snap('fleet');
 if(dev){
  const battle=await combat();
  assert.equal(battle.ships.length,22);assert.equal(battle.friends.length,10);
 }
 await click('b:group:1','b:auto','b:group:2','b:auto','b:rate:4');
 await page.waitForTimeout(3660);await click('b:menu','leavePractice');
 await click('pickScenario:5','customize','emptyTeam:friends','squad:ray','squad:leviathan');
 await choose('exercise-weather','mist');await choose('exercise-goal','survive');
 await click('practice');await snap('custom');
 if(dev){
  const custom=await combat();
  assert.deepEqual([custom.weather,custom.goal,custom.friends.map(u=>u.type)],['mist','survive',['ray','leviathan']]);
 }
 await click('b:menu','leavePractice','back','back','load:0');
 assert.deepEqual(await data(),backup);
 check('自由演练、22 舰交战与生涯隔离');
 await click('go:album','viewType:dawn','trial','b:menu','leavePractice','back','go:album:auction');
 if(await visible('inquire'))await click('inquire');
 await click('go:log','go:log:letters');await snap('letters');
 await click('go:log:story','mem:0');await snap('journal');
 await click('go:log:ledger');await snap('ledger');
 if(dev)assert.equal(await page.evaluate(()=>!!window.__brass.graphicsError),false);
 check('实舰试航、书信与剧情回顾、账本');
 console.log('Missing',JSON.stringify([...missing]));
 if(!loose)assert.equal(missing.size,0);
 assert.deepEqual(issues,[]);
 if(isolated)await writeFile(folder+'/run.json',JSON.stringify({W,H,dev,checks,missing:[...missing],issues,
  trade:{slots,cloth,grain:order.n,settlement,sales,passage:passage.cost,days:passage.days},pilot,
  route:{boat,price,completed:recalled.autoTrips,deliveries:recalled.freightTrips,creditsAfterRecall:recalled.credits},
  trial:{fleet:deployed.fleet,credits:backup.credits,ships:backup.ships.map(v=>[v.id,v.type]),log:backup.ledger},
  battle:{kind:result.kind,won:result.won,reason:result.reason,time:result.time}},null,2)+'\n');
 console.log('PASS');
}catch(e){
 console.error('Missing',JSON.stringify([...missing]));await snap('failure',40);
 console.error('State',await page.evaluate(()=>[window.__brass?.page,window.__brass?.modal?.kind,document.querySelector('#notices')?.textContent,document.body.innerText.slice(-400)]));
 const c=await data().catch(()=>null);
 if(c)console.error('Career',c.day,c.at,c.credits,c.steel,c.cores,c.fleet,c.ships.map(v=>[v.id,v.type]),c.story?.at);
 throw e;
}finally{
 await browser.close();
}
