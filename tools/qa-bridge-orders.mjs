// Private esbuild bundle, served only inside temporary Chrome contexts.
// No root output files, web server, persistent profile or production hooks.
// node tools/qa-bridge-orders.mjs --out=NAME
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const local=pathToFileURL(root).href+'/';
const opts={sizes:['1280x720','1024x768']};
for(const arg of process.argv.slice(2)){
 if(arg==='--help'){console.log('node tools/qa-bridge-orders.mjs [--out=NEW_DIR] [--sizes=1280x720,1024x768,1920x1080,2560x1080] [--smoke]');process.exit(0)}
 if(arg==='--smoke'){opts.smoke=true;continue}
 const pair=/^--(out|sizes)=([a-zA-Z0-9_,-]+)$/.exec(arg);assert.ok(pair,'Unknown option '+arg);
 const [,key,value]=pair;
 if(key==='out'){assert.match(value,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/);opts.out=value}
 if(key==='sizes'){opts.sizes=[...new Set(value.split(','))];assert.ok(opts.sizes.every(s=>['1280x720','1024x768','1920x1080','2560x1080'].includes(s)))}
}
const dir=opts.out?join(root,'qa','bridge-orders',opts.out):null;
if(dir){mkdirSync(dirname(dir),{recursive:true});mkdirSync(dir)}
const save=(file,body)=>{
 if(!dir)return;
 assert.match(file,/^[a-z0-9-]+\.(jpg|json|html)$/);
 writeFileSync(join(dir,file),body,{flag:'wx'});
};
const json=(file,data)=>save(file+'.json',JSON.stringify(data,null,1)+'\n');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const inputs=()=>Object.fromEntries(['src/ui/bridge.js','src/ui/bridge.css','src/ui/command.js','src/ui/bridgeOrders.js'].map(n=>[n,hash(readFileSync(join(root,n)))]));
const report={started:new Date().toISOString(),opts,inputs:inputs(),bundle:{},runs:[]};
const bundle=await build({
 absWorkingDir:root,entryPoints:['src/main.js'],outfile:'qa/bridge-orders/private.js',write:false,
 bundle:true,format:'iife',platform:'browser',target:'chrome110',minify:true,
 external:['../assets/brass-*.svg'],define:{__DEV__:'true'},legalComments:'inline',charset:'utf8',
 loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}
});
const testBuild=new Map();
for(const file of bundle.outputFiles){
 const ext=file.path.endsWith('.css')?'css':'js';
 report.bundle[ext]={hash:hash(file.contents),bytes:file.contents.byteLength};
 testBuild.set(local+'game/brasswake.'+ext,{ext,body:Buffer.from(file.contents)});
}
assert.equal(testBuild.size,2);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
report.chrome=browser.version();
const action=key=>'[data-act="'+key+'"]';
async function run(size){
 const [width,height]=size.split('x').map(Number);
 const r={size,stages:[],actions:[],log:[],private:[],errors:[],external:[],issues:[]};
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:false,serviceWorkers:'block',locale:'zh-CN'});
 await ctx.route('**/*',route=>{
  const u=route.request().url(),file=testBuild.get(u);
  if(file){
   r.private.push(file.ext);
   return route.fulfill({status:200,contentType:file.ext==='js'?'text/javascript':'text/css',body:file.body});
  }
  if(u.startsWith(local)||/^(?:data:|blob:|about:blank)/.test(u))return route.continue();
  r.external.push(u.slice(0,150));return route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(30000);
 p.on('pageerror',e=>r.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')r.errors.push(m.text().slice(0,300))});
 p.on('websocket',ws=>r.external.push(ws.url()));
 let phase='menu';
 const check=(ok,what,data)=>{if(!ok)r.issues.push({phase,what,data})};
 const eq=(a,b,what)=>check(JSON.stringify(a)===JSON.stringify(b),what,{actual:a,expected:b});
 const sel=s=>p.locator(s+':visible').last();
 const wait=s=>sel(s).waitFor({state:'visible'});
 const gone=s=>p.locator(s).first().waitFor({state:'hidden'});
 const press=async key=>{r.actions.push(key);await p.keyboard.press(key)};
 const click=async id=>{
  const item=sel(action(id));await item.waitFor({state:'visible'});
  await item.scrollIntoViewIfNeeded();
  const hit=await item.evaluate(e=>{
   const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
   return {ok:e.contains(document.elementFromPoint(x,y))&&!e.disabled,x,y};
  });
  check(hit.ok,'点击中心被挡或按钮不可用',{id,hit});
  r.actions.push(id);await item.click();
 };
 const shot=async name=>{
  if(!dir)return;
  const file=size+'-'+name+'.jpg';
  save(file,await p.screenshot({type:'jpeg',quality:93}));return file;
 };
 const stage=async(name,selector='.bridgeView #bridgeGoal')=>{
  phase=name;await wait(selector);await gone('.launchCurtain');
  await p.mouse.move(2,2);
  await p.evaluate(async()=>{
   await document.fonts.ready;
   const finite=document.getAnimations().filter(a=>{
    const t=a.effect?.getComputedTiming();
    return t?.endTime<=1000&&a.playState==='running'&&!a.effect.target?.closest?.('#notices');
   });
   await Promise.all(finite.map(a=>a.finished.catch(()=>{})));
  });
  const scene=await p.evaluate(()=>{
   const d=window.__brass.d;
   const root=document.querySelector('.modalBg,.bridgeView,.fightHud');
   const q=s=>root.querySelector(s),visible=e=>!!e&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!!e.offsetWidth;
   const box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(n=>+n.toFixed(1))};
   const buttons=Array.from(root.querySelectorAll('button')).filter(visible).map(e=>{
    const b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return {id:e.dataset.act,box:box(e),disabled:e.disabled,blocked:!e.contains(hit),text:e.innerText.trim().slice(0,64)};
   });
   const areas=['.bridgeClock','.watchTop','.navFleet','.watchMap','.battleStrip','.helmBar','.bridgeOrders'];
   const panels=areas.map(s=>[s,q(s)]).filter(([,e])=>visible(e)).map(([id,e])=>({id,box:box(e)}));
   const overlap=[];
   for(const [i,m] of panels.entries())for(const n of panels.slice(i+1)){
    const [x,y,w,h]=m.box,[a,b,c,f]=n.box;
    if(Math.min(x+w,a+c)-Math.max(x,a)>2&&Math.min(y+h,b+f)-Math.max(y,b)>2)overlap.push([m.id,n.id]);
   }
   const flag=d?.hud.contact.find(v=>v.u===d.leader),scale=d?.a.scale||1;
   const ship=flag?[flag.a,flag.q,flag.b].map(pt=>{
    const x=pt.x*scale,y=pt.y*scale;
    return {x,y,water:document.elementFromPoint(x,y)?.id==='water',
     covered:panels.filter(({box:[a,b,w,h]})=>x>=a&&x<=a+w&&y>=b&&y<=b+h).map(t=>t.id)};
   }):[];
   const info=s=>q(s)?.innerText||'';
   return {buttons,panels,ship,overlap,open:q('.bridgeFold')?.getAttribute('aria-expanded'),
    full:!!q('.bridgeView.bridgeFull')||root.classList.contains('bridgeFull'),tick:d.w.tick,paused:d.paused,
    orders:d.w.commands.length,flag:d.leader?.id,selection:d.selection,goal:info('#bridgeGoal'),
    cue:info('.bridgeCue'),solution:info('#fireSolution'),numbers:info('#bridgeNumbers'),fleet:info('.combatFleet'),
    primary:buttons.filter(b=>q('[data-act="'+b.id+'"]')?.classList.contains('primary')).map(b=>b.id),
    status:info('#combatMode'),warning:q('.mountState')?.classList.contains('bad')||false,
    banks:Array.from(root.querySelectorAll('.banks div')).map(e=>[e.innerText,e.classList.contains('ready')])};
  });
  const shotData={name,...scene};r.stages.push(shotData);
  const blocked=scene.buttons.filter(b=>b.blocked&&!b.disabled);
  check(!blocked.length,'按钮被挡',blocked);
  if(scene.goal){
   const out=scene.panels.filter(({box:[x,y,w,h]})=>x< -1||y< -1||x+w>width+1||y+h>height+1);
   check(!out.length,'面板超出视口',out);
   check(!scene.overlap.length,'桥楼面板重叠',scene.overlap);
   check(scene.ship.length===3&&scene.ship.every(v=>v.water&&!v.covered.length),'舰首、舰心或舰尾受遮挡',scene.ship);
   for(const id of ['b:fire','b:skill','b:play','b:menu','b:bridge'])eq(scene.buttons.filter(b=>b.id===id).length,1,'入口应只出现一次 '+id);
   eq(scene.banks.length,2,'左右舷必须可读');
   check(!/undefined|NaN|\[object Object\]/.test(scene.solution+scene.fleet),'出现未解析文字',scene);
  }
  shotData.file=await shot(name);return scene;
 };
 const state=()=>p.evaluate(()=>{
  const d=window.__brass.d,u=d.leader;
  return {paused:d.paused,orders:d.w.commands.length,tick:d.w.tick,id:u.id,auto:u.auto,fire:u.fireAtWill,
   kits:u.kits,repair:u.repair,rate:d.rate,attack:u.attack,board:u.board,selection:d.selection,bridge:d.bridge};
 });
 const drill=async(type='manta',enemy='lance',bearing='bow')=>{
  phase='drill';await wait('[data-change="drillFlag"]');
  for(const [id,v] of [['drillFlag',type],['drillEnemy',enemy],['drillAngle',bearing]]){
   await p.selectOption('[data-change="'+id+'"]',v);
  }
  await click('practice');await wait('.bridgeView #bridgeGoal');await gone('.launchCurtain');
  await p.waitForFunction(()=>window.__brass.d?.leader&&window.__brass.d.hud.contact.length>=2);
 };
 const leave=async()=>{await click('b:menu');await wait('.modal-menu');await click('leavePractice');await wait('.fleetScenarios')};
 const shown=(s,id)=>s.buttons.some(b=>b.id==='b:'+id);
 try{
  await p.goto(local+'index.html');await wait(action('scenario'));await gone('#load');
  assert.equal(await p.evaluate(()=>!!window.__brass),true,'Missing isolated esbuild output');
  await click('scenario');await drill();
  const initial=await state();
  const compact=await stage('compact');
  check(!compact.full&&compact.open==='false','默认应处于紧凑模式');
  check(!['attack','repair','board','toggle','rate:2'].some(k=>shown(compact,k)),'折叠后仍有二级命令');
  check(compact.solution.includes('贯穿巨铳')&&compact.solution.includes('艏炮双响')&&compact.solution.includes('±24°'),'缺少武器或敌方返击信息');
  eq(compact.primary,['b:skill'],'艏炮开局仅高亮 G');
  await press('o');await wait('#bridgeOrders');
  const expanded=await stage('expanded');
  check(['attack','toggle','repair','board','rate:2'].every(k=>shown(expanded,k)),'展开后舰令不完整');
  eq(await state(),initial,'展开舰令改变了战斗');
  await click('b:orders');await gone('#bridgeOrders');
  eq(await state(),initial,'收起舰令改变了战斗');

  if(!opts.smoke){
   const pause=async()=>{
    if(!(await state()).paused)await press('Space');
    await p.waitForFunction(()=>window.__brass.d.paused);
   };
   const progress=async(n=3)=>p.waitForFunction(n=>window.__brass.d?.w.tick>=n,n);
   const restart=async()=>{
    await click('b:menu');await wait('.modal-menu');await click('restart');await gone('.modalBg');
    await wait('.bridgeView #bridgeGoal');
    await p.waitForFunction(()=>window.__brass.d?.paused&&window.__brass.d.w.tick===0);
   };
   const setFull=async value=>{
    // Prefer the integrated setting. During parallel development exercise
    // the same flag and view refresh explicitly when the switch is absent.
    await click('b:menu');await wait('.modal-menu');await click('options');await wait('.modal-options');
    if(await p.locator(action('toggle:fullHUD')).count()){
     if(await p.evaluate(()=>!!window.__brass.options.fullHUD)!==value)await click('toggle:fullHUD');
     r.log.push('使用全局设置 '+value);
    }else{
     await p.evaluate(value=>{
      const a=window.__brass;a.options.fullHUD=value;a.d.layout();a.d.updatePanel();
     },value);
     r.log.push('设置页尚未提供开关，测试注入 fullHUD '+value);
    }
    await press('Escape');await wait('.modal-menu');await press('Escape');await gone('.modalBg');
    await wait(value?'.bridgeFull':'.bridgeCompact');
   };
   const form=async()=>{
    await wait('.fightHud .orderDeck');
    await click('b:all');await click('b:forms');await wait('.formFloater');
    await click('b:form:twins');await gone('.formFloater');
    check((await sel('.orderDeck').innerText()).includes('双纵列'),'阵型未更新');
    eq((await state()).selection,[1,2],'全舰选择丢失');
   };
   const disappear=()=>p.locator('#notices>*').first().waitFor({state:'hidden',timeout:7000});
   phase='orders-and-keys';
   await click('b:orders');await click('b:toggle');
   eq((await state()).fire,!initial.fire,'C 按钮未切换炮击方式');
   check((await state()).paused,'切换炮击方式不应开始战斗');
   await press('o');await gone('#bridgeOrders');await press('c');
   eq((await state()).fire,initial.fire,'折叠时 C 快捷键失效');
   await press('o');await wait('#bridgeOrders');
   await press('Tab');await form();await disappear();await stage('tactical','.fightHud .orderDeck');
   await click('b:bridge');await wait('.bridgeCompact');await gone('#bridgeOrders');
   await click('b:bridge');await wait('.fightHud');
   eq((await state()).selection,[1,2],'Tab/按钮返回未保留战术选择');
   await press('Tab');await wait('.bridgeCompact');
   await press('o');await wait('#bridgeOrders');await press('F9');await gone('.bridgeView');
   await press('F9');await wait('.bridgeView');await gone('#bridgeOrders');
   await press('q');await p.waitForFunction(()=>document.querySelector('#notices').innerText.includes('射界'));
   check((await state()).paused,'射界外按 Q 误开战');
   await click('b:skill');await progress(80);await pause();await disappear();
   check((await state()).tick>=80,'点击 G 未启动战斗');
   const launched=await stage('bow-fired');
   check(launched.solution.includes('冷却')||launched.solution.includes('瞄准'),'发射后未显示装置状态',launched.solution);
   const atReport=await state();
   await press('Escape');await wait('.modal-menu');await click('practiceReport');await wait('.modal-oldReport');
   await click('debrief');await wait('.debriefPanel');
   check(/艏炮|舰艏|舰首/.test(await sel('.debriefPanel').innerText()),'实际复盘未见舰艏炮');
   await click('back');await wait('.modal-oldReport');await press('Escape');await wait('.modal-menu');
   await press('Escape');await gone('.modalBg');
   eq(await state(),atReport,'菜单与战报意外推进');
   phase='secondary-actions';
   await restart();await click('b:orders');await click('b:attack');await progress();
   check((await state()).auto&&(await state()).attack>0,'追击入口失效');
   await press('w');await pause();
   check(!(await state()).auto,'W 未恢复掌舵');
   await press('o');await gone('#bridgeOrders');
   await press('e');check((await state()).attack>0,'E 折叠快捷键失效');
   await press('s');await pause();
   await press('o');await click('b:rate:2');eq((await state()).rate,2,'二级倍速未生效');
   await press('1');await pause();eq((await state()).rate,1,'键盘倍速未生效');
   await click('b:play');await p.waitForFunction(()=>!window.__brass.d.paused);
   await click('b:play');check((await state()).paused,'单一暂停按钮失效');
   await restart();await press('o');
   const beforeOptions=await state();
   await setFull(true);eq(await state(),beforeOptions,'切换界面层级改动了战场');
   const full=await stage('full');
   check(['attack','repair','toggle','rate:1','rate:2','rate:4'].every(k=>shown(full,k))&&!shown(full,'orders'),'完整模式未保留直接命令');
   check(compact.buttons.length<full.buttons.length&&compact.buttons.length<expanded.buttons.length,'紧凑模式未减少常驻操作');
   await click('b:toggle');eq((await state()).fire,!beforeOptions.fire,'完整模式炮击管理失效');
   await press('Tab');await form();await press('Tab');await wait('.bridgeFull');
   await press('o');await gone('#bridgeOrders');
   await setFull(false);await gone('#bridgeOrders');await press('Tab');await form();await press('Tab');
   await wait('.bridgeCompact');
   await leave();await drill('kite','kite','line');
   const line=await stage('guns-ready');
   eq(line.primary,['b:fire'],'并行舷炮窗口未突出 Q');
   check(line.banks.some(b=>b[1])&&line.solution.includes('可还击'),'我方与敌方舷炮状态缺失');
   await click('b:fire');await progress();await pause();
   const reload=await stage('reload');
   check(reload.banks.some(b=>b[0].includes('秒')),'舷炮开火后装填状态丢失');
   await leave();await drill();
   phase='damage-fixtures';
   // Only this isolated practice context receives deterministic hazard
   // fixtures. Every warning and accepted order still uses the real kernel.
   const beforeHazard=await state();
   const riskName=await p.evaluate(()=>{
    const d=window.__brass.d,[u,f,t,other]=d.w.ships;
    for(const [v,x] of [[u,0],[f,145],[t,320]])Object.assign(v,{x,z:0,h:0,vx:0,vz:0,speed:0,fireAtWill:false});
    Object.assign(other,{x:440,z:99});
    d.showTip=false;
    d.setBridgeCamera();d.view.setCamera();d.hud.collect();d.updatePanel();return f.name;
   });
   await wait('.mountState.bad');
   const risk=await stage('risk');
   check(risk.warning&&risk.cue.includes(riskName)&&risk.cue.includes('误伤')&&!risk.primary.includes('b:skill'),'关闭普通提示后友伤警告丢失',risk.cue);
   check(await p.locator(action('b:skill')+'.danger').count()===1,'危险舰艏炮按钮未标记');
   eq((await state()).orders,beforeHazard.orders,'预警改变了命令记录');
   await p.evaluate(()=>{
    const d=window.__brass.d,u=d.leader;
    u.hull=u.s.hp*.43;u.fire=10;u.kits=1;
    d.updatePanel();
   });
   await wait('#bridgeRescue '+action('b:repair'));
   const combo=await stage('fire-and-risk');
   check(combo.fleet.includes('起火')&&combo.cue.includes('误伤')&&combo.open==='false','舰体和炮线警告应同时可见');
   await press('o');await wait('#bridgeOrders');
   const urgent=await stage('urgent-orders');
   eq(urgent.buttons.filter(b=>b.id==='b:repair').length,1,'同一条抢修令重复出现');
   await press('o');await gone('#bridgeOrders');
   await p.evaluate(()=>{
    const d=window.__brass.d;d.w.ships[1].z=120;d.updatePanel();
   });
   await gone('.mountState.bad');
   const emergency=await stage('repair');
   check(emergency.cue.includes('抢修')&&emergency.primary.length===0,'抢修建议被武器抢占',emergency.cue);
   await click('b:repair');await progress();await pause();
   const repaired=await state();
   check(repaired.kits===0&&repaired.repair>0,'抢修未生效',repaired);
   const repairing=await stage('repairing');
   check(repairing.fleet.includes('抢修中')&&!shown(repairing,'repair'),'未正确返回折叠状态');
   await restart();
   await p.evaluate(()=>{
    const d=window.__brass.d,u=d.leader;
    u.parts[0]=.1;u.kits=1;
    d.updatePanel();
   });
   await wait('#bridgeRescue '+action('b:repair'));
   await press('t');await progress();await pause();
   check((await state()).kits===0,'折叠时 T 快捷键失效');
   await restart();
   await p.evaluate(()=>{
    const d=window.__brass.d,u=d.leader;
    u.fire=4;u.kits=0;d.updatePanel();
   });
   const exhausted=await stage('no-kits');
   check(exhausted.buttons.some(b=>b.id==='b:repair'&&b.disabled)&&exhausted.fleet.includes('用尽'),'无抢修组时状态不可读');
   await leave();await press('Escape');await wait(action('quick'));
   phase='career';
   await click('quick');await wait('#voyage #navHeading');await gone('.launchCurtain');
   const approach=cmd=>p.locator('#actionAtSea '+action('nav:'+cmd)).waitFor({state:'visible',timeout:95000});
   await press('x');await press('x');await press('g');await approach('contact:c0');
   await press('f');await gone('#actionAtSea '+action('nav:contact:c0'));
   await press('g');await approach('bearing');await press('h');await wait('.bridgeView');
   const career=await stage('career');
   if(await p.evaluate(()=>!!window.__brass.d.w.officers)){
    r.log.push('实际生涯开启委任');
    await press('Tab');await wait('.modal-signals');
    await press('Tab');await gone('.modal-signals');
    check((await state()).paused===career.paused,'实际旗令改变暂停状态');
   }else{
    r.log.push('实际生涯普通战斗');
    await press('Tab');await wait('.fightHud');await press('Tab');await wait('.bridgeView');
   }
   await press('o');await wait('#bridgeOrders');await press('Escape');await wait('.modal-menu');
   await click('retreat');await wait('.modal-confirm');await click('confirm');
   await wait(action('returnPort:sea'));await click('returnPort:sea');await wait('#voyage #navHeading');
   check(!await p.locator('.bridgeView,.fightHud,.modalBg').count(),'撤离回海面后有残留界面');
   await shot('back-at-sea');r.returned=true;

   // Isolate the signal-board dispatch contract even before the host modal
   // or a suitable crew has been added to the player's campaign. Run only
   // while paused, never tick an artificial officers object.
   phase='commissioned-bridge';
   await press('Escape');await wait('.modal-menu');await click('mainMenu');await wait('.splashPage');
   await click('scenario');await drill();
   const fixture=await p.evaluate(()=>{
    const a=window.__brass,d=a.d;
    const record=[];
    const show=a.show.bind(a);
    a.show=(kind,id)=>{
     if(kind!=='signals')return show(kind,id);
     record.push({kind,id:id??null,paused:d.paused,selection:[...d.selection]});
    };
    a.signalLine=()=>'<b>2 队护航中</b>';
    d.w.officers={flag:1};d.bridge=false;d.layout();d.updatePanel();
    window.__signalCalls=record;
    return {paused:d.paused,tick:d.w.tick,orders:d.w.commands.length};
   });
   const helm=await stage('signal-contract');
   check(helm.fleet.includes('<b>2 队护航中</b>')&&await p.locator('#signalState b').count()===0,'旗令状态必须使用纯文本',helm.fleet);
   check(helm.buttons.some(b=>b.id==='b:bridge'&&b.text.includes('分队旗令')),'委任战未显示分队旗令入口');
   for(const k of ['Control+a','Control+2','Backquote','Tab'])await press(k);
   await click('b:bridge');
   const point=await p.evaluate(()=>{
    const d=window.__brass.d,s=d.a.scale,q=d.hud.contact.find(item=>item.u.id===2).q;
    return {x:q.x*s,y:q.y*s};
   });
   await p.mouse.click(point.x,point.y);
   await p.mouse.move(point.x-15,point.y-15);await p.mouse.down();
   await p.mouse.move(point.x+24,point.y+22,{steps:4});await p.mouse.up();
   await press('F9');await gone('.bridgeView');
   for(const k of ['Control+a','2','Backquote','Tab'])await press(k);
   await wait('.bridgeView');
   const calls=r.signals=await p.evaluate(()=>window.__signalCalls);
   eq(calls.map(s=>s.id),[null,null,2,null],'Tab、旗令、友舰点击与摄影模式转发不符');
   check(calls.every(s=>s.paused===fixture.paused&&s.selection.join()==='1'),'旗令转发改变操纵或暂停',calls);
   const guard=await state();
   eq(guard.selection,[1],'委任战发生选舰绕过');
   check(guard.tick===fixture.tick&&guard.orders===fixture.orders&&guard.bridge,'委任战输入改变时钟、视角或命令记录',guard);
   await p.evaluate(()=>{
    const d=window.__brass.d;d.w.ships[0].disabled=true;d.w.officers.flag=2;
    window.__brass.signalLine=()=>'待传达 2.4 秒';
   });
   await p.waitForFunction(()=>window.__brass.d.leader?.id===2&&document.querySelector('#signalState')?.textContent==='待传达 2.4 秒');
   await disappear();
   const moved=await stage('transfer');
   eq(moved.selection,[2],'旗舰失能后未切到接管舰');
   eq(moved.orders,fixture.orders,'接替额外写入命令');
   r.log.push('委任接口模拟只验证信号转发、选舰保护、纯文本与接管。传令系统由主线另验。');
  }
 }catch(e){
  r.issues.push({phase,what:'流程中断',message:e.message.slice(0,520),stack:e.stack?.split('\n').slice(-4)});
  r.tail=await p.evaluate(()=>document.body.innerText.slice(-400)).catch(()=>null);
  r.failure=await shot('failure').catch(()=>null);
 }finally{
  check(!r.external.length,'外部请求',r.external);check(!r.errors.length,'页面错误',r.errors);
  check(r.private.includes('js')&&r.private.includes('css'),'未完整拦截独立脚本与样式',r.private);
  await ctx.close();r.ok=!r.issues.length;
 }
 return r;
}
try{
 for(const s of opts.sizes){
  const result=await run(s);report.runs.push(result);json(s,result);
  console.log(JSON.stringify({size:s,ok:result.ok,stages:result.stages.length,actions:result.actions.length,issues:result.issues.slice(0,4),tail:result.tail}));
 }
}finally{
 await browser.close();
 report.stable=JSON.stringify(report.inputs)===JSON.stringify(inputs());
 report.ok=report.stable&&report.runs.length===opts.sizes.length&&report.runs.every(r=>r.ok);
 report.finished=new Date().toISOString();
 json('results',report);
 console.log('Bridge QA',report.ok?'PASS':'REVIEW','stable='+report.stable,dir||'(read only)');
 if(!report.ok)process.exitCode=1;
}
