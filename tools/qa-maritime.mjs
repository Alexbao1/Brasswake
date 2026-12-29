// QA for the actual static release, with no server, build or app internals.
// node tools/qa-maritime.mjs --out=NAME
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {inspectScene,settle,readDials,watchCurtain,hitAtCenter} from '../qa/maritime-review/dom.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const evidence=join(root,'qa','maritime-review');
const url=pathToFileURL(join(root,'index.html')).href;
const local=pathToFileURL(root).href+'/';
const sizes=['1280x720','1024x768','1920x1080','2560x1080'];
const defaults={sizes,flows:['voyage','battle','patrol','cache'],shots:'key',out:null,timeout:35000};
function parse(args){
 const opts={...defaults,flows:['voyage','battle']};
 for(const arg of args){
  if(arg==='--help'){
   console.log('node tools/qa-maritime.mjs [--out=NEW_NAME] [--sizes=1280x720,1024x768,1920x1080,2560x1080] [--flows=voyage,battle,patrol,cache] [--shots=key|all|none] [--timeout=35000]');
   console.log('No --out means no QA files written. Browser contexts are always temporary.');
   process.exit(0);
  }
  const pair=/^--(out|sizes|flows|shots|timeout)=([\w,-]+)$/.exec(arg);
  assert.ok(pair,'Unknown option '+arg);
  const [,k,v]=pair;
  if(k==='out'){assert.match(v,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/);opts.out=v}
  if(k==='shots'){assert.ok(['key','all','none'].includes(v));opts.shots=v}
  if(k==='sizes'||k==='flows'){
   const list=Array.from(new Set(v.split(',')));
   assert.ok(list.length>0&&list.every(n=>defaults[k].includes(n)));
   opts[k]=list;
  }
  if(k==='timeout'){
   assert.ok(Number.isInteger(+v)&&+v>=20000&&+v<=180000);opts.timeout=+v;
  }
 }
 return opts;
}
const opts=parse(process.argv.slice(2));
const dir=opts.out?join(evidence,opts.out):null;
if(dir)mkdirSync(dir); // fail on an existing directory, never overwrite another run
const save=(name,data)=>{
 if(!dir)return;
 assert.match(name,/^[a-z0-9-]+\.(?:jpg|json|html)$/);
 writeFileSync(join(dir,name),data,{flag:'wx'});
};
const json=(name,data)=>save(name+'.json',JSON.stringify(data,null,1)+'\n');
const brass=['astrolabe','corner','frame','knot','wave','wheel'].map(s=>'brass-'+s+'.svg');
const batchFiles=['index.html','game/brasswake.js','game/brasswake.css',...brass.map(s=>'assets/'+s)];
const manifest=()=>Object.fromEntries(batchFiles.map(file=>{
 const body=readFileSync(join(root,file));
 return [file,{bytes:body.length,hash:createHash('sha256').update(body).digest('hex')}];
}));
const same=(a,b)=>Object.keys(a).every(k=>a[k]?.hash===b[k]?.hash);
const action=a=>'[data-act="'+a+'"]';
const delta=(a,b)=>Math.abs(((a-b+540)%360+360)%360-180);
const round=n=>+n.toFixed(2);
const title='北辰与苍蓝海峡的星光领航者号';
const stageShots=new Set(['home','sail','sea-map','chart','manifest','port','services','dock-name','wind','drill','bridge','tactical','orders','report','debrief','armada','squad','approach','sea-return','fired','battle-menu','salvage','withdraw','medicine']);
const channel=process.env.BROWSER||'chrome';
const browser=await chromium.launch({channel,headless:true,args:[
 '--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'
]});
const report={started:new Date().toISOString(),browser:browser.version(),channel,options:opts,start:manifest(),runs:[]};

async function trial(size,flow){
 const [width,height]=size.split('x').map(Number),tag=size+'-'+flow;
 const result={size,flow,tag,started:new Date().toISOString(),stages:[],buttons:[],dials:[],issues:[],notes:[],
  external:[],failed:[],errors:[],requests:[],svg:{},ready:false,stable:false,steps:[]};
 const started=performance.now(),snapshot=manifest();
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:false,
  serviceWorkers:'block',locale:'zh-CN'});
 const page=await ctx.newPage();
 page.setDefaultTimeout(opts.timeout);
 const inside=href=>href.startsWith(local)||href.startsWith('data:')||href==='about:blank'||href.startsWith('blob:');
 await ctx.route('**/*',route=>{
  const r=route.request().url();
  if(inside(r))return route.continue();
  result.external.push(r.slice(0,200));return route.abort();
 });
 ctx.on('request',req=>{
  const href=req.url();
  if(!inside(href))result.external.push(href.slice(0,200));
  if(href.startsWith(local))result.requests.push(href.slice(local.length));
 });
 page.on('pageerror',e=>result.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,350))});
 page.on('requestfailed',r=>{
  const err=r.failure()?.errorText;
  if(!err?.includes('ABORTED'))result.failed.push([r.url().slice(0,160),err]);
 });
 page.on('websocket',s=>result.external.push(s.url().slice(0,200)));
 page.on('dialog',async d=>{result.errors.push(d.message());await d.dismiss()});
 let where='open';
 const issue=(what,data)=>result.issues.push({where,what,data});
 const expect=(condition,what,data)=>{if(!condition)issue(what,data)};
 const note=(what,data)=>result.notes.push({where,what,data});
 const mark=name=>{where=name;result.steps.push([name,round(performance.now()-started)])};
 const wait=selector=>page.locator(selector).first().waitFor({state:'visible'});
 const gone=selector=>page.locator(selector).first().waitFor({state:'hidden'});
 const key=s=>page.keyboard.press(s);
 const locator=(id,scope='')=>page.locator(scope+' '+action(id)+':visible').last();
 const shot=async(name,force=false)=>{
  if(!dir||opts.shots==='none'||!(force||opts.shots==='all'||stageShots.has(name)))return null;
  const file=tag+'-'+name+'.jpg';
  save(file,await page.screenshot({type:'jpeg',quality:88,timeout:opts.timeout}));
  return file;
 };
 const checkTarget=async l=>{
  await l.waitFor({state:'visible'});
  await l.scrollIntoViewIfNeeded();
  const hit=await l.evaluate(hitAtCenter);
  result.buttons.push({where,...hit});
  expect(hit.ok&&hit.enabled,'点击落点异常',hit);
  return hit;
 };
 const click=async(id,scope='')=>{
  const l=locator(id,scope);
  await checkTarget(l);
  await l.click();
 };
 const choose=async(k,v)=>{
  const el=page.locator('[data-change="'+k+'"]');
  await checkTarget(el);
  await el.selectOption(v);
  await page.waitForFunction(([k,v])=>document.querySelector('[data-change="'+k+'"]')?.value===v,[k,v]);
 };
 const stage=async(name,selector,{sea=false,graphics=true}={})=>{
  mark(name);
  await wait(selector);
  await gone('.launchCurtain');
  await page.mouse.move(1,1);
  // Wait for a toast only where the game is stopped or paused. A timed
  // notice can otherwise hide the label which the screenshot documents.
  if(['dock-name','manifest-name','sail','port','approach','salvage','tactical','fired','report','sea-return'].includes(name)){
   await page.locator('#notices>*').first().waitFor({state:'hidden',timeout:6500}).catch(()=>note('提示仍在显示'));
  }
  await page.evaluate(settle);
  const sc=await page.evaluate(inspectScene,{graphics});
  const rec={name,...sc};
  result.stages.push(rec);
  if(sc.problems.length)issue('可见控件中心被挡',sc.problems);
  const inaccessible=sc.deferred.filter(b=>b.blocked);
  if(inaccessible.length)issue('滚动到控件后仍被挡',inaccessible);
  const clashes=sc.overlaps.filter(b=>b.covered>=10);
  if(clashes.length)issue('海面标签压住界面',clashes);
  if(sc.overlaps.length>clashes.length)note('海面标签碰到面板边缘',sc.overlaps.filter(b=>b.covered<10));
  if(name==='sail')expect(sc.markers.some(m=>m.id==='nav:contact:c0'&&m.chosen),
   '首航目标未在可见标签中',sc.markers);
  if(sc.leaks.length)issue('弹层未拦住下层控件',sc.leaks);
  if(sc.overlays.length)issue('关键区域超出视口',sc.overlays);
  if(sc.invalidText)issue('数值或名称未解析');
  if(sc.overflow.some(x=>x>1))issue('页面整体越界',sc.overflow);
  if(sc.broken.length)issue('图像解码异常',sc.broken);
  if(sc.clipped.length)note('可能裁字',sc.clipped);
  if(sc.slivers.length)note('按钮非中心区域受遮挡',sc.slivers);
  if(sea)expect(sc.sea,'海面中心无法接收鼠标',sc.center);
  rec.file=await shot(name);
  return rec;
 };
 const modal=async(name,kind)=>stage(name,'#modal .modal-'+kind);
 const back=async()=>{await key('Escape');await gone('.modalBg')};
 const firstLaunch=async(id,selector)=>{
  mark(id);
  const handle=await page.evaluateHandle(watchCurtain,id);
  await click(id);await wait(selector);await gone('.launchCurtain');
  const curtain=result.curtain=await handle.evaluate(f=>f());
  await handle.dispose();
  expect(curtain.seen.length&&curtain.gone>0&&curtain.blocked&&
   curtain.seen.every(x=>x.center&&x.role==='status'&&x.rose&&x.live==='polite'),
   '首次启航遮罩缺失或漏点',curtain);
  result.ready=true;
 };

 const dial=async(name,wind)=>{
  const v=await page.evaluate(readDials);
  result.dials.push({name,...v});
  const numeric=['speed','needle','wheel','bow','wind','trace'].every(k=>Number.isFinite(v[k]));
  expect(numeric,'仪表缺失',v);
  if(numeric){
   const head=Number(v.heading.match(/(\d+)°/)?.[1]);
   const fill=Math.max(0,Math.min(1,v.speed/30));
   expect(delta(v.wheel,v.bow)<.12&&delta(v.bow,head)<.56,'艏向读数、舵轮和金针不同步',v);
   expect(delta(v.wind,wind)<.15,'青针与预期风向不符',{wind,...v});
   expect(delta(v.needle,fill*240-120)<.56&&Math.abs(v.trace-fill*100)<.32,'航速指针与数字不同步',v);
  }
  return v;
 };
 const photo=async root=>{
  mark('photo-'+flow);await key('F9');await gone(root);
  const still=await page.evaluate(sel=>{
   const left=Array.from(document.querySelectorAll(sel+' button')).filter(e=>e.checkVisibility({checkOpacity:true})&&e.offsetWidth);
   return {controls:left.length,clear:document.elementFromPoint(innerWidth/2,innerHeight/2)?.id==='water'};
  },root);
  expect(still.controls===0&&still.clear,'镜头模式有残留控件',still);
  await key('F9');await wait(root);
 };
 const body=sel=>page.locator(sel).first().innerText();
 const named=async sel=>expect((await body(sel)).includes(title),'舰名在界面切换后丢失',sel);
 const sail=async()=>{
  await stage('home','.splashPage');
  await click('options');await modal('options','options');await back();
  await click('new');await stage('captain','#captainName');await key('Escape');await wait('.splashPage');
  await firstLaunch('quick','#voyage');
  await stage('sail','#voyage #navHeading',{sea:true});
  const first=await dial('first',45);
  expect(first.windWord.includes('东北')&&first.speed===0,'第一天风向或初始航速异常',first);
  expect(await page.locator('.navFleetRows>div').count()===3,'直接掌舵的初始随舰数不符');
  await photo('#voyage');
  await click('nav:map');
  await stage('sea-map','#navMap');
  expect(await page.locator('.navPorts button').count()===8,'海图上的港口数量不符');
  await click('nav:close','.mapPanel footer');await gone('#navMap');
  await key('m');await wait('#navMap');await key('Escape');await gone('#navMap');
  await key('Tab');await stage('manifest','.seaRoster');
  await click('nav:form:wake');await wait('.fleetForms .primary'+action('nav:form:wake'));
  await key('Tab');await gone('.seaRoster');
  await page.waitForFunction(()=>document.querySelector('#navForm')?.textContent.includes('纵'));
  await click('nav:cycle');await wait('#actionAtSea '+action('nav:contact:p0'));
  await key('f');await stage('port','.page-port .barLower',{sea:true});
  await click('portInfo');await modal('port-info','portInfo');await back();
  const go=async id=>{
   if(['port','market','chart','dock'].includes(id))await click('go:'+id,'.barLower');
   else{
    await click('portServices');await wait('.modal-portServices');
    if(id==='works')await modal('services','portServices');
    await click('go:'+id,'.extraServices');
   }
   await gone('.modalBg');await wait('.page-'+id+' .barLower .current');
   return stage(id,'.page-'+id,{graphics:true});
  };
  for(const id of ['market','chart','works','routes','album','operations','log','dock'])await go(id);
  await click('rename');await modal('rename','rename');
  const field=page.locator('input[data-input="rename"]');
  await checkTarget(field);
  expect(await field.getAttribute('maxlength')==='14'&&title.length===14,'未达到预定舰名边界');
  await field.fill(title);await click('named','.modal-rename');await gone('.modalBg');
  await stage('dock-name','.page-dock .dockTitle');await named('.dockTitle');
  for(const tab of ['fit','looks','record','status']){
   await click('dockTab:'+tab,'.wharfDetails .tabs');
   await stage('fit-'+tab,'.wharfDetails .tabs .current'+action('dockTab:'+tab));
  }
  await click('go:port','.barLower');await stage('port-name','.page-port');
  await named('.page-port');
  // Change the day via the actual harbour interface. No clock manipulation.
  await click('wait','.captainBar');await modal('layover','wait');
  await click('rest:3');await wait('.modal-wait .active'+action('rest:3'));
  await click('layover');await gone('.modalBg');
  await page.waitForFunction(()=>document.querySelector('.companyBrand')?.innerText.includes('第 4 天'));
  await click('castOff');
  await stage('wind','#voyage #navWind',{sea:true});
  const changed=await dial('day4',180);
  expect(changed.windWord.includes('南')&&delta(changed.wind,first.wind)>120,'停泊三天后罗盘与文字未同步转风',changed);
  expect((await page.locator('.navFleetRows').getAttribute('aria-label')).includes(title),'舰况按钮缺少改名后的船名');
  await click('nav:fleet','.navFleet');
  await stage('manifest-name','.seaRoster');await named('.seaRoster');
  await click('nav:close','.deckPanel footer');await gone('.seaRoster');
  mark('drive');
  await key('w');
  await page.waitForFunction(()=>Number(document.querySelector('#knots')?.innerText)>1);
  const moving=await dial('W',180);
  expect(moving.speed>changed.speed&&moving.needle>changed.needle,'W 后航速指针未上升',moving);
  await page.keyboard.down('d');
  try{
   await page.waitForFunction(start=>{
    const t=getComputedStyle(document.querySelector('.woodwheel')).transform;
    const m=new DOMMatrixReadOnly(t);
    return Math.atan2(m.b,m.a)*180/Math.PI-start>4;
   },moving.wheel);
  }finally{await page.keyboard.up('d')}
  const turned=await dial('D',180);
  expect(delta(turned.bow,moving.bow)>3&&delta(turned.wheel,moving.wheel)>3&&
   delta(turned.wind,moving.wind)<.1,'D 后舵轮或航向未改变，或风向跟随转舵',turned);
  await key('s');
  await page.waitForFunction(()=>/减速|停船/.test(document.querySelector('#driveMode')?.innerText||''));
  await stage('hand-helm','#voyage',{sea:true});
  // Directly exercise the modal fallback at sea as well as the menu exit.
  await key('Escape');await modal('nav-menu','menu');
  await click('back','.modal-menu');await gone('.modalBg');
  await key('Escape');await wait('.modal-menu');await click('mainMenu');
  await stage('resume','.splashPage '+action('load:0'));
  expect(!await locator('quick').count(),'继续航程和首次掌舵同时出现');
 };

 const fight=async()=>{
  await stage('home','.splashPage');
  await click('scenario');await wait('[data-change="drillFlag"]');
  const count=await page.locator('[data-change="drillFlag"] option').count();
  expect(count>=48,'演练舰型数量不足',count);
  await choose('drillFlag','manta');await choose('drillEnemy','lance');await choose('drillAngle','bow');
  await click('swapDrill');
  expect(await page.locator('[data-change="drillFlag"]').inputValue()==='lance','未交换演练双方');
  await click('swapDrill');
  await stage('drill','.drillCard');
  expect(await page.locator('.drillCard .good').count()===2,'迎头双艏炮预测未显示为可用');
  await firstLaunch('practice','.bridgeView');
  await wait('#fireSolution .mountState.good');
  await stage('bridge','.bridgeView #bridgeGoal',{sea:true});
  const bridgeText=await body('#fireSolution');
  result.preview=bridgeText;
  expect(['艏炮双响','贯穿巨铳','±24°','320 米'].every(s=>bridgeText.includes(s)),
   '桥楼未展示本舰与敌舰的实际主炮',bridgeText);
  expect(!await page.locator('.banks .ready').count(),'迎头误报舷炮可用');
  const drillWind=90+1.08*180/Math.PI;
  await dial('bridge',drillWind);
  await photo('.bridgeView');
  await key('Tab');await stage('tactical','.fightHud .orderDeck',{sea:true});
  await click('b:select:2');await wait('#unit-2.on');
  await click('b:all');await wait('#unit-1.on');
  await click('b:forms');await stage('orders','.formFloater');
  await click('b:form:twins');await gone('.formFloater');
  expect((await body('.orderDeck')).includes('双纵列'),'阵型选择未生效');
  await key('Tab');await wait('.bridgeView #bridgeGoal');await gone('.fightHud');
  mark('fire');
  await key('q');
  await page.waitForFunction(()=>document.querySelector('#notices')?.textContent.includes('射界'));
  expect((await body('#bridgeGoal')).includes('暂停'),'无舷炮射位按 Q 后误开战');
  await key('g');
  await page.waitForFunction(()=>document.querySelector('#bridgeGoal')?.textContent.includes('战斗中'));
  await page.waitForFunction(()=>{
   const s=document.querySelector('#bridgeTime')?.textContent.split(':').map(Number);
   return s?.length===2&&s[0]*60+s[1]>=4;
  },null,{timeout:Math.max(45000,opts.timeout)});
  await key('Space');
  await page.waitForFunction(()=>document.querySelector('#bridgeGoal')?.textContent.includes('暂停'));
  const time=await body('#bridgeTime');
  await stage('fired','#fireSolution',{sea:true});
  await dial('after-G',drillWind);
  await key('Escape');await modal('battle-menu','menu');
  await click('practiceReport','.modal-menu');
  await modal('report','oldReport');
  const first=await body('.modal-oldReport');
  expect(first.includes('演练中')&&first.includes(time),'当前战报与暂停时点不同',{time,first:first.slice(0,80)});
  await click('debrief','.modal-oldReport');
  await modal('debrief','debrief');
  const debrief=await body('.debriefPanel');
  expect(/艏炮|舰艏|舰首/.test(debrief),'复盘中未见舰艏炮记录',debrief.slice(0,180));
  await click('back','.debriefPanel');await wait('.modal-oldReport');
  expect(await body('.modal-oldReport')===first,'复盘返回后战报发生变化');
  await key('Escape');await wait('.modal-menu');
  await back();await wait('.bridgeView');
  expect((await body('#bridgeGoal')).includes('暂停')&&(await body('#bridgeTime'))===time,'菜单或战报期间仍在计时');
  await click('b:menu');await wait('.modal-menu');await click('restart');
  await wait('.bridgeView .mountState.good');
  await page.waitForFunction(()=>document.querySelector('#bridgeTime')?.textContent==='00:00');
  await click('b:menu');await wait('.modal-menu');await click('leavePractice');
  await wait('.fleetScenarios');
  await click('pickScenario:1');await wait(action('pickScenario:1')+'.active');
  await click('practice');await wait('.fightHud .unitRow');
  const many=await stage('armada','.fightHud .miniCount',{sea:true});
  const label=await body('.miniCount');
  expect(label.includes('我方 10')&&label.includes('敌方 12'),'碎日海峡舰数不符',label);
  const total=await page.locator('.battleList .unitRow').count();
  expect(total===10,'无法找到全部友方舰船',total);
  // A real wheel movement must reveal the end of the list. No scrollTop
  // edits or blind clicks on the canvas underneath clipped rows.
  const list=page.locator('.battleList');
  const state=await list.evaluate(el=>({h:el.clientHeight,all:el.scrollHeight,top:el.scrollTop}));
  if(state.all>state.h+1){
   const b=await list.boundingBox();
   await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
   await page.mouse.wheel(0,state.all*2);
   await page.waitForFunction(()=>{const el=document.querySelector('.battleList');
    return el&&el.scrollTop+el.clientHeight>=el.scrollHeight-2});
  }
  const last=await page.locator('#unit-'+total).evaluate(hitAtCenter);
  expect(last.ok,'滚动后仍无法选到末舰',last);
  for(let i=total;i>=1;i--){
   await click('b:select:'+i,'.battleList');
   await wait('#unit-'+i+'.on.lead');
   expect(await page.locator('.battleList .unitRow.on').count()===1,'点选后未单选',i);
  }
  result.roll={before:state,offscreen:many.deferred.filter(e=>e.id.startsWith('b:select:')).length,last,clicked:total};
  await click('b:group:2');await wait('#unit-10.on');
  expect(await page.locator('.unitRow.on').count()===5,'第二分队未选中五舰');
  await stage('squad','.selectedBadge');
  await key('Tab');await wait('.bridgeView');await gone('.fightHud');
  await stage('armada-bridge','.bridgeView #bridgeNumbers',{sea:true});
  await key('Tab');await wait('.fightHud');await gone('.bridgeView');
  expect(await page.locator('.unitRow.on').count()===5,'Tab 切换后分队丢失');
  await key('Escape');await wait('.modal-menu');await click('leavePractice');await wait('.fleetScenarios');
  await key('Escape');await wait('.splashPage '+action('quick'));
  expect(!await locator('load:0').count(),'纯演练新增生涯入口');
 };

 // Real career progression in a disposable context, with a genuine zero-shot
 // withdrawal. Wait for action availability, even on a slow first render.
 const patrol=async()=>{
  await stage('home','.splashPage');
  await firstLaunch('quick','#voyage');
  await stage('sail','#voyage #navHeading',{sea:true});
  await dial('first',45);
  const near=id=>page.locator('#actionAtSea '+action('nav:'+id)).waitFor({
   state:'visible',timeout:Math.max(opts.timeout,90000)});
  mark('pilot');
  await key('x');await key('x');
  await page.waitForFunction(()=>document.querySelector('#navRate')?.innerText==='4×');
  await key('g');await near('contact:c0');await key('Space');await wait('#navPaused button');
  await stage('salvage','#actionAtSea '+action('nav:contact:c0'),{sea:true});
  expect((await body('#passageNote')).includes('漂流货箱'),'首次领航未到达漂流货箱');
  await key('f');await gone('#actionAtSea '+action('nav:contact:c0'));
  await page.waitForFunction(()=>document.querySelector('#passageNote')?.innerText.includes('盐滩私掠者'));
  await key('g');await near('bearing');await key('Space');await wait('#navPaused button');
  await stage('approach','.approachPanel',{sea:true});
  const forecast=await body('.approachPanel');
  const available=await body('#actionAtSea');
  expect(['带指引开战','按航向接战','绕行'].every(t=>available.includes(t)),'接战、绕行选项缺失',available);
  expect(/旗舰相距.*米/.test(forecast)&&forecast.includes('我 ·')&&forecast.includes('敌 ·'),
   '接战卡缺少双方武器或距离',forecast);
  const seaHeading=await dial('approach',45);
  await key('h');await wait('.bridgeView');await gone('#voyage');
  await stage('bridge','.bridgeView #bridgeGoal',{sea:true});
  const battleHeading=await dial('contact',45);
  result.contact={forecast,available,bridge:await body('#fireSolution'),courseDelta:round(delta(seaHeading.bow,battleHeading.bow))};
  expect(result.contact.courseDelta<1,'按航向接战后朝向突变',result.contact);
  expect((await body('#bridgeGoal')).includes('暂停'),'按航向进入时未处于暂停状态');
  await key('Tab');await modal('signals','signals');
  await click('pennant:group:2','.modal-signals');await click('pennant:send:rear:0','.modal-signals');
  await gone('.modalBg');await wait('#signalState');await wait('.bridgeView');
  await key('Escape');await modal('battle-menu','menu');
  await click('retreat','.modal-menu');await modal('withdraw','confirm');
  await click('confirm','.modal-confirm');await wait(action('returnPort:sea'));
  await modal('report','report');
  const original=await body('.modal-report');
  expect(['主动撤离','00:00','继续航行'].every(s=>original.includes(s)),'无开炮撤退战报缺少时刻或继续航行入口',original.slice(0,300));
  await click('debrief','.modal-report');await modal('debrief','debrief');
  expect((await body('.debriefPanel')).includes('双方均未发射侧舷炮'),'未开炮时复盘提示不符');
  await click('back','.debriefPanel');await wait('.modal-report');
  expect(original===await body('.modal-report'),'从复盘返回后撤退战报发生变化');
  await click('returnPort:sea','.modal-report');
  await gone('.modalBg');await stage('sea-return','#voyage #navHeading',{sea:true});
  expect(!await page.locator('.fightHud,.bridgeView,.modalBg').count(),'回到海面后仍存在战斗或弹层');
 };
 // After wide-screen label avoidance, prove that the folded contact itself
 // is still reachable from the chart. Locate the actual ochre square near
 // its chart position. Never invoke the game mapHit or mutate a save.
 const cache=async()=>{
  await stage('home','.splashPage');
  await firstLaunch('quick','#voyage');
  const initial=await stage('sail','#voyage #navHeading',{sea:true});
  await click('nav:map');
  await stage('sea-map','#navMap');
  const point=await page.locator('#navMap').evaluate(canvas=>{
   // "搁浅的药箱" is about 26% east and 53% south on the full chart.
   // Require a visible gold square, then use its measured centre.
   const w=canvas.width,h=canvas.height,g=canvas.getContext('2d');
   const x0=Math.round(w*.26)-28,y0=Math.round(h*.53)-28;
   const pixels=g.getImageData(x0,y0,56,56).data;
   let n=0,X=0,Y=0;
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i]===255&&pixels[i+1]===220&&pixels[i+2]===141&&pixels[i+3]===255){
     n++;X+=x0+(i/4)%56+.5;Y+=y0+Math.floor(i/224)+.5;
    }
   }
   if(!n)return {n};
   const r=canvas.getBoundingClientRect(),x=r.left+X/n/w*r.width,y=r.top+Y/n/h*r.height;
   return {n,x,y,hit:document.elementFromPoint(x,y)===canvas};
  });
  result.chart={point,foldedAtStart:initial.folded.some(s=>s.id==='nav:contact:c1')};
  if(!point.hit||point.n<100)throw Error('海图上未找到可点的金色药箱方块 '+JSON.stringify(point));
  await page.mouse.click(point.x,point.y);
  await gone('#navMap');
  await page.waitForFunction(()=>document.querySelector('#passageNote')?.innerText.includes('搁浅的药箱'));
  result.chart.order=await body('#passageNote');
  await key('x');await key('x');
  await page.locator('#actionAtSea '+action('nav:contact:c1')).waitFor({state:'visible',timeout:Math.max(opts.timeout,90000)});
  await key('Space');await wait('#navPaused button');
  const near=await stage('medicine','#actionAtSea '+action('nav:contact:c1'),{sea:true});
  result.chart.returned=near.markers.some(s=>s.id==='nav:contact:c1'&&s.chosen);
  result.chart.available=await body('#actionAtSea');
  expect(result.chart.returned&&result.chart.available.includes('打捞'),'靠近药箱后标签或打捞入口未恢复',result.chart);
  await key('f');
  await page.waitForFunction(()=>document.querySelector('#notices')?.innerText.includes('打捞成功'));
  result.chart.salvage=await body('#notices');
  await gone('#actionAtSea '+action('nav:contact:c1'));
  await key('Escape');await modal('nav-menu','menu');
 };
 const checkAssets=async()=>{
  const files=brass.map(file=>({file,xml:readFileSync(join(root,'assets',file),'utf8')}));
  const parsed=await page.evaluate(files=>files.map(({file,xml})=>{
   const d=new DOMParser().parseFromString(xml,'image/svg+xml'),v=d.documentElement;
   const edge=Array.from(d.querySelectorAll('*')).some(e=>Array.from(e.attributes).some(a=>
    a.localName==='href'&&/^(?:https?:)?\/\//i.test(a.value)));
   return {file,vector:v.localName==='svg'&&!d.querySelector('parsererror')&&!!v.querySelector('path,circle,rect,ellipse,use'),
    box:v.getAttribute('viewBox'),linked:edge};
  }),files);
  const stagesFor=flow==='cache'?{
   corner:['home'],astrolabe:['home','nav-menu'],wave:['home','sail'],knot:['home','sail'],wheel:['sail','medicine'],frame:['sail','sea-map']
  }:flow==='voyage'?{
   corner:['home'],astrolabe:['home','nav-menu'],wave:['home','sail'],knot:['home','sail'],wheel:['sail','wind'],frame:['sail','chart','port']
  }:{
   corner:['home'],astrolabe:['home','battle-menu'],wave:['home','bridge'],knot:['home','bridge'],wheel:['bridge'],frame:['bridge','report']
  };
  for(const meta of parsed){
   const {file}=meta;
   const required=stagesFor[file.slice(6,-4)];
   const stages=result.stages.filter(s=>s.usage[file]?.length).map(s=>s.name);
   const requested=result.requests.some(name=>name.split('?')[0]==='assets/'+file);
   const missing=required.filter(n=>!stages.includes(n));
   const record=result.svg[file]={...meta,requested,stages,missing};
   expect(meta.vector&&!!meta.box&&!meta.linked&&requested&&!missing.length,'黄铜资源未在预期场景载入',record);
  }
 };
 try{
  await page.goto(url,{waitUntil:'load'});
  await wait('.splashPage '+action('quick'));await gone('#load');
  if(flow==='voyage')await sail();
  else if(flow==='battle')await fight();
  else if(flow==='cache')await cache();
  else await patrol();
  mark('assets');await checkAssets();
  expect(!result.errors.length,'页面异常',result.errors);
  expect(!result.failed.length,'本地文件载入失败',result.failed);
  expect(!result.external.length,'有外部网络请求',result.external);
 }catch(error){
  issue('流程中断',{message:error.message.slice(0,1200),stack:error.stack?.split('\n').filter(s=>s.includes('qa-maritime')).slice(-3)});
  result.tail=await page.evaluate(()=>document.body?.innerText.slice(-420)).catch(()=>null);
  result.failure=await shot('failure',true).catch(()=>null);
 }finally{
  await ctx.close();
  result.ms=round(performance.now()-started);
  result.requests=[...new Set(result.requests)];
  result.stable=same(snapshot,manifest());
  result.hash=snapshot['game/brasswake.js'].hash;
  result.css=snapshot['game/brasswake.css'].hash;
  if(!result.stable)issue('运行时生产文件变化，需重新验证');
  result.ok=!result.issues.length;
 }
 return result;
}
try{
 for(const size of opts.sizes)for(const flow of opts.flows){
  const run=await trial(size,flow);
  report.runs.push(run);json(run.tag,run);
  console.log(JSON.stringify({tag:run.tag,ok:run.ok,ms:run.ms,stages:run.stages.length,calls:run.buttons.length,
   centers:run.stages.reduce((n,s)=>n+s.controls.length,0),notes:run.notes.length,issues:run.issues.slice(0,4),tail:run.tail}));
 }
}finally{
 await browser.close();
 report.end=manifest();
 report.stable=same(report.start,report.end)&&report.runs.every(r=>r.stable);
 report.ok=report.stable&&report.runs.length===opts.sizes.length*opts.flows.length&&report.runs.every(r=>r.ok);
 report.finished=new Date().toISOString();
 json('results',report);
 console.log('Maritime QA',report.ok?'PASS':'REVIEW','stable='+report.stable,dir||'(read only)');
 if(!report.ok)process.exitCode=1;
}
