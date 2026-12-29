// Private esbuild bundle, served only inside temporary Chrome contexts.
// No root output files, web server, persistent profile or production hooks.
// node tools/qa-heirlooms.mjs --out=NAME
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {addShip,capacity,deposit} from '../src/game/company.js';
import {validateState} from '../src/game/campaign.js';
import {scheduleRoute} from '../src/game/routes.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const local=pathToFileURL(root).href+'/';
const opts={sizes:['1280x720','1024x768']};
for(const arg of process.argv.slice(2)){
 if(arg==='--help'){console.log('node tools/qa-heirlooms.mjs [--out=NEW_DIR] [--sizes=1280x720,1024x768,1920x1080,2560x1080] [--smoke]');process.exit(0)}
 if(arg==='--smoke'){opts.smoke=true;continue}
 const pair=/^--(out|sizes)=([a-zA-Z0-9_,-]+)$/.exec(arg);assert.ok(pair,'Unknown option '+arg);
 const [,key,value]=pair;
 if(key==='out'){assert.match(value,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/);opts.out=value}
 if(key==='sizes'){opts.sizes=[...new Set(value.split(','))];assert.ok(opts.sizes.every(s=>['1280x720','1024x768','1920x1080','2560x1080'].includes(s)))}
}
const dir=opts.out?join(root,'qa','heirlooms',opts.out):null;
if(dir){mkdirSync(dirname(dir),{recursive:true});mkdirSync(dir)}
const save=(file,body)=>{
 if(!dir)return;
 assert.match(file,/^[a-z0-9-]+\.(jpg|json|html)$/);
 writeFileSync(join(dir,file),body,{flag:'wx'});
};
const json=(file,data)=>save(file+'.json',JSON.stringify(data,null,1)+'\n');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const inputs=()=>Object.fromEntries(['src/ui/heirlooms.js','src/ui/heirlooms.css','src/game/heirlooms.js','src/game/hulls.js','src/view/heirlooms.js','src/view/ships.js','src/sim/world.js'].map(n=>[n,hash(readFileSync(join(root,n)))]));
const report={started:new Date().toISOString(),opts,inputs:inputs(),bundle:{},runs:[]};
const bundle=await build({
 absWorkingDir:root,entryPoints:['src/main.js'],outfile:'qa/heirlooms/private.js',write:false,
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
  await item.evaluate(e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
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
 const settle=async()=>{
  await gone('.launchCurtain');await p.mouse.move(3,3);
  await p.evaluate(async()=>{
   await document.fonts.ready;
   await Promise.all(document.getAnimations().filter(a=>{
    const t=a.effect?.getComputedTiming();
    return t?.endTime<=1100&&a.playState==='running'&&!a.effect.target?.closest?.('#notices');
   }).map(a=>a.finished.catch(()=>{})));
   const frame=window.__brass.view?.renderer.info.render.frame;
   if(frame!==undefined)await new Promise(resolve=>{
    const submit=()=>window.__brass.view.renderer.info.render.frame!==frame?resolve():requestAnimationFrame(submit);submit();
   });
  });
 };
 const stage=async(name,selector='.relicRoom',record=true)=>{
  phase=name;await wait(selector);await settle();
  const st=await p.evaluate(selector=>{
   const a=window.__brass,v=a.c.ships.find(z=>z.id===a.focus),item=a.page==='dock'?a.anchor.item:a.view.ships.get(1);
   const root=document.querySelector(selector),box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(n=>+n.toFixed(1))};
   // The modal has a decorative brass edge outside the card. Its content
   // scrolls inside the card, so measure that actual region for overflow.
   const scroller=root.closest('.scroll')||root.querySelector('.relicConfirm')?.closest('.scroll')||root;
   const buttons=Array.from(root.querySelectorAll('button,summary')).filter(e=>e.offsetWidth>0).map(e=>{
    const b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    const outer=(scroller.contains(e)?scroller:root).getBoundingClientRect(),off=b.top<outer.top-1||b.bottom>outer.bottom+1;
    return {id:e.dataset.act||e.tagName,box:box(e),disabled:e.disabled,off,blocked:!e.contains(hit),text:e.innerText.trim().slice(0,64)};
   });
   const data=item?.model?.userData;
   const meshes=[];
   item?.model?.traverse(m=>{
    if(m.name==='珍藏舷装'||m.name==='逆潮副轮')meshes.push({name:m.name,count:m.geometry.attributes.position.count/3,visible:m.visible});
   });
   return {vessel:v?.name,keys:v?.relics||[],type:v?.type,focus:a.focus,shipId:item?.v?.id,level:item?.lod,model:data?.relics||[],meshes,
    seats:Object.entries(data?.relicSeats||{}).map(([k,o])=>[k,o.point,o.size]),
    height:[scroller.clientHeight,scroller.scrollHeight,scroller.scrollTop],width:[scroller.clientWidth,scroller.scrollWidth],
    buttons,box:box(root),text:root.innerText,frame:a.view.renderer.info.render.frame,distance:a.view.distance};
  },selector);
  st.name=name;
  if(selector==='.relicRoom'||selector==='.modal-confirm'){
   check(st.width[1]<=st.width[0]+2,'横向溢出',st.width);
   if(selector==='.relicRoom'&&st.name.endsWith('-close'))check(!st.buttons.some(b=>b.off),'特写下要滚动才看得见说明入口',st.height);
   const blocked=st.buttons.filter(b=>!b.off&&b.blocked&&!b.disabled);
   check(!blocked.length,'可见控件中心不可点击',blocked);
   const small=st.buttons.filter(b=>Math.min(...b.box.slice(2))<20);
   check(!small.length,'控件短边小于 20 像素',small);
   check(!/undefined|NaN|\[object Object\]/.test(st.text),'未解析的说明',st.text);
  }
  if(st.model.length){
   check(st.meshes.some(m=>m.visible&&m.count>100),'缺少实体舷装',st.meshes);
   eq(st.seats.map(v=>v[0]).sort(),st.model.slice().sort(),'试装与模型不一致');
  }
  if(record)st.file=await shot(name);
  r.stages.push(st);return st;
 };
 const pick=key=>click('relic:pick:'+key);
 const apply=async(key,swap='')=>{
  await click('relic:apply:'+key+(swap?':'+swap:''));
  await wait('.modal-confirm');
 };
 const confirm=async()=>{await click('confirm');await gone('.modal-confirm')};
 try{
  await p.goto(local+'index.html');await wait(action('quick'));await gone('#load');
  assert.equal(await p.evaluate(()=>!!window.__brass),true,'Missing isolated esbuild output');
  phase='dock';await click('quick');await wait('#voyage #navHeading');await gone('.launchCurtain');
  await press('f');await wait('.page-port');
  await click('go:dock');await wait('.dockRoom');await click('dockTab:relics');
  const initial=await stage('unfitted');
  eq(initial.keys,[],'首日不应强装珍藏');eq(initial.model,[],'空舰不应出现舷装');
  const early=await p.evaluate(()=>JSON.stringify(window.__brass.c));
  await pick('echo');
  const first=await stage('echo');eq(first.keys,[],'试装改写在册舰');eq(first.model,['echo'],'试装未同步模型');
  await click('relic:zoom');const close=await stage('echo-close');
  check(close.distance<first.distance*.5,'特写未拉近镜头',close.distance);
  if(!opts.smoke)for(const k of ['lamp','wheel','locker','launch','still','scale','dial']){
   await pick(k);const view=await stage(k+'-close');eq(view.model,[k],'图鉴未出现对应配件');
   if(k!=='lamp')check(!view.buttons.some(b=>b.id.startsWith('relic:apply:')),'锁定图鉴出现提交入口');
  }
  eq(await p.evaluate(()=>JSON.stringify(window.__brass.c)),early,'试装或特写改变存档');
  await click('relic:reset');await pick('echo');await apply('echo');
  await stage('confirm','.modal-confirm');await confirm();
  await pick('lamp');const combo=await stage('combo-preview');eq(combo.keys,['echo'],'第二件预览写入舰籍');
  await apply('lamp');await confirm();
  const done=await stage('combo');eq(done.keys,['echo','lamp'],'两件未同步到舰籍');eq(done.model,done.keys,'两件未同步到模型');
  if(!opts.smoke){
   phase='transfer';
   await click('manage:2');await pick('lamp');await apply('lamp');
   const move=await stage('transfer','.modal-confirm');
   check(move.text.includes('青鸟')&&move.text.includes('追风')&&move.text.includes('移交舰'),'未写明双方',move.text);
   await click('back');await gone('.modal-confirm');
   const ownership=()=>p.evaluate(()=>window.__brass.c.ships.map(v=>v.relics||[]));
   eq(await ownership(),[['echo','lamp'],[],[],[]],'取消移交后配件归属变化');
   await apply('lamp');await confirm();
   eq(await ownership(),[['echo'],['lamp'],[],[]],'移交丢件或产生副本');
   await click('manage:1');await pick('lamp');await apply('lamp');await confirm();
   await pick('echo');await click('relic:explain');
   await p.waitForFunction(()=>{
    const info=document.querySelector('.relicInfo'),b=info?.getBoundingClientRect();
    return !!info?.querySelector('details[open]')&&b.bottom<=info.closest('.scroll').getBoundingClientRect().bottom+1;
   });
   const explained=await stage('bonds');
   check(['360','礁石','潮声接力'].every(s=>explained.text.includes(s)),'回声帆骨协作条件或限制缺失',explained.text);
   await click('relic:explain');await apply('echo');await confirm();
   eq(await ownership(),[['lamp'],[],[],[]],'拆回未生效');
   await pick('echo');await apply('echo');await confirm();
   await pick('lamp');await click('relic:explain');
   const lamp=await stage('tracking','.relicRoom',false);
   check(['7 秒','观测舰','失灯寻迹'].every(s=>lamp.text.includes(s)),'引航灯协作条件或限制缺失',lamp.text);
   const order=['lamp','echo'];
   eq(await ownership(),[order,[],[],[]],'重新安装位置不一致');
   phase='reload';
   await p.reload();await wait(action('load:0'));await gone('#load');await click('load:0');
   await wait('.page-port');await gone('.launchCurtain');
   eq(await ownership(),[order,[],[],[]],'继续航程未恢复珍藏');
   const saved=await p.evaluate(()=>window.__brass.c);
   await click('go:dock');await click('dockTab:relics');const restored=await stage('restored');
   eq(restored.model,order,'读档模型未恢复两件配件');
   await click('castOff');await wait('#voyage #navHeading');await gone('.launchCurtain');
   const sea=await stage('underway','#voyage');eq(sea.model,order,'大世界未携带本舰的珍藏');eq(sea.level,1,'海上旗舰细节等级异常');
   const zoomOnShip=async(where,name,minimum)=>{
    const point=await p.evaluate(()=>{
     const canvas=window.__brass.water;
     for(const y of [.51,.41,.61,.34])for(const x of [.5,.42,.58,.33,.67]){
      const px=Math.floor(innerWidth*x),py=Math.floor(innerHeight*y);
      if(document.elementFromPoint(px,py)===canvas)return [px,py];
     }
    });
    assert.ok(point,'No clear wheel target');
    await p.mouse.move(...point);
    for(let i=0;i<3;i++){r.actions.push('wheel:-400');await p.mouse.wheel(0,-400)}
    await p.waitForFunction(min=>window.__brass.view.distance<=min+1,minimum);
    const close=await stage(name,where);
    eq(close.model,order,'镜头拉近后模型配件不同步');
    check(close.distance>=minimum-.5&&close.distance<minimum+2,'镜头距离异常',close.distance);
   };
   await zoomOnShip('#voyage','underway-zoom',268);
   // Return to the normal cruising view before seeking the contact.
   await p.mouse.move(width*.5,height*.51);
   for(const amount of [400,400,23]){r.actions.push('wheel:'+amount);await p.mouse.wheel(0,amount)}
   await p.waitForFunction(()=>window.__brass.view.distance>740);
   const approach=cmd=>p.locator('#actionAtSea '+action('nav:'+cmd)).waitFor({state:'visible',timeout:95000});
   phase='patrol';
   await press('x');await press('x');await press('g');await approach('contact:c0');
   await press('f');await gone('#actionAtSea '+action('nav:contact:c0'));
   await press('g');await approach('bearing');await press('h');await wait('.bridgeView');
   const battle=await stage('battle','.bridgeView');eq(battle.model,order,'实战模型未携带珍藏');
   await zoomOnShip('.bridgeView','battle-zoom',355);
   const record=await p.evaluate(()=>{
    const a=window.__brass,u=a.d.w.ships[0],f=a.c.battle.spec.friends[0],v=a.c.ships[0];
    return {id:u.serial,model:a.view.ships.get(u.id).model.userData.relics,spec:f.relics,unit:u.relics,independent:f.relics!==v.relics&&u.relics!==f.relics,commissioned:!!a.d.w.officers};
   });
   r.log.push(record);eq(record.spec,order,'生涯出战快照不同步');eq(record.unit,order,'战场舰船不同步');check(record.independent,'战斗与生涯意外共享了可写数组',record);
   await press('Escape');await wait('.modal-menu');await click('retreat');await wait('.modal-confirm');await confirm();
   await wait(action('returnPort:sea'));await click('returnPort:sea');await wait('#voyage #navHeading');
   eq(await ownership(),[order,[],[],[]],'撤离导致配件丢失');
   const returned=await stage('returned','#voyage',false);eq(returned.model,order,'战后返航模型丢失配件');
   // A second, isolated fixture exercises the museum, long names, paused
   // trade routes and late-game unlocks. No source injections or file imports.
   phase='fixture';
   const sample=structuredClone(saved);
   sample.story=null;
   Object.assign(sample,{victories:1,ordersDone:1,bidsWon:1,batches:4,autoTrips:3,visited:[0,5]});
   const roster={};
   for(const t of ['crab','lance','hive','garden','leviathan','dock','skiff','gyro','ray','nautilus','citadel','raft','heron']){
    const ship=addShip(sample,t,'隔离船模样本',{join:false});roster[t]=ship.id;
   }
   sample.ships[0].name='青鸟·白鲸湾与望月台的最后一封回信<试航>';
   assert.ok(validateState(sample));
   const openFixture=async c=>{
    await p.evaluate(c=>window.__brass.load(c),c);
    await wait('.page-port');
    await click('go:dock');await click('dockTab:relics');
   };
   await openFixture(sample);await click('manage:1');await pick('locker');
   const auto=await stage('default-swap','.relicRoom',false);eq(auto.model,['locker','echo'],'初始替换位置不明');
   await click('relic:swap:locker:echo');
   const swap=await stage('swap');eq(swap.model,['lamp','locker'],'未换到指定位置');eq(swap.keys,order,'选择换位就提交了');
   await apply('locker','echo');const invoice=await stage('swap-confirm','.modal-confirm');
   check(invoice.text.includes('回声帆骨')&&invoice.text.includes('潮箱浮舱')&&invoice.text.includes('<试航>'),'更换未说明原配件、名称未正确转义',invoice.text);
   await confirm();eq((await ownership())[0],['lamp','locker'],'选中更换未生效');
   const full=await p.evaluate(()=>window.__brass.c);
   deposit(full.cargo,'grain',capacity(full));assert.ok(validateState(full));
   await openFixture(full);await click('manage:3');await pick('locker');
   const overloaded=await stage('overload');
   check(overloaded.text.includes('卸下 10 箱')&&!overloaded.buttons.some(b=>b.id.startsWith('relic:apply:')),'错误地允许浮舱离开满载主队',overloaded.text);
   const busy=structuredClone(sample);busy.ships[2].relics=['still'];
   assert.equal(scheduleRoute(busy,{boat:3,to:1,out:{mode:'auto'},back:{mode:'auto'}}),'');
   assert.ok(validateState(busy));await openFixture(busy);await click('manage:1');await pick('still');
   const locked=await stage('route','.relicRoom',false);check(locked.text.includes('召回')&&!locked.buttons.some(b=>b.id.startsWith('relic:apply:')),'在役商路允许换装');
   await click('manage:'+roster.lance);await click('relic:core');
   const heritage=await stage('heritage');
   check(heritage.text.includes('贯穿巨铳')&&heritage.text.includes('不可拆卸')&&!heritage.buttons.some(b=>b.id.startsWith('relic:apply:')),'缺少典藏原装能力或错误允许拆回');
   await pick('wheel');await apply('wheel');await confirm();
   await pick('dial');const heritageSwap=await stage('heritage-preview');
   eq(heritageSwap.keys,['wheel'],'典藏原装占位异常');eq(heritageSwap.model,['dial'],'典藏预览应以一换一');
   await apply('dial','wheel');await confirm();
   eq((await ownership())[roster.lance-1],['dial'],'典藏仅可拆一件');
   for(const [type,key] of [['swift','echo'],['hive','lamp'],['garden','echo'],['crab','launch'],['leviathan','scale'],['gyro','wheel'],['ray','echo'],['nautilus','dial'],['citadel','still'],['raft','wheel'],['dock','locker'],['skiff','lamp']]){
    const id=type==='swift'?2:roster[type];
    await click('manage:'+id);await pick(key);
    const preview=await stage(type);eq(preview.model,[key],type+' 试装未同步');
    if(type==='dock'||type==='skiff'){
     const seat=()=>p.evaluate(()=>{
      const u=window.__brass.anchor.item.model.userData;
      return Object.values(u.relicSeats)[0].parent.position.z;
     });
     const initial=await seat();
     await click('actionPreview');
     await p.waitForFunction(z=>Math.abs(Object.values(window.__brass.anchor.item.model.userData.relicSeats)[0].parent.position.z-z)>1.7,initial);
     r.log.push({moving:type,initial,expanded:await seat()});
    }
    await click('relic:zoom');
    const view=await stage(type+'-detail');
    check(view.distance<preview.distance*.58,'旗舰细部未放大 '+type,view.distance);
    if(type==='dock'||type==='skiff')await click('actionPreview');
    await click('relic:reset');
   }
   r.fixture=true;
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
function gallery(){
 const lookup={'underway-zoom':'出海 · 近景','battle-zoom':'委任巡逻 · 近景',echo:'回声帆骨试装',unfitted:'原船',combo:'两件同装','combo-preview':'灯与帆骨试装',confirm:'确认装上',transfer:'跨舰移交',bonds:'隔烟传令',restored:'读档还原',underway:'出海',battle:'委任巡逻',swap:'选择要替换的配件','swap-confirm':'替换前核对',overload:'满载保护',heritage:'典藏舰原装','heritage-preview':'更换典藏副件'};
 const titles={echo:'回声帆骨',lamp:'引航灯',wheel:'逆潮副轮',locker:'潮箱浮舱',launch:'白湾抢修艇',still:'雨燕冷凝器',scale:'折光鳞甲',dial:'银弧瞄准仪'};
 const vessels={swift:'雨燕',hive:'蜂房',garden:'春分',crab:'招潮',leviathan:'负山',gyro:'陀螺',ray:'飞鳐',nautilus:'旋壳',citadel:'海上城',raft:'烛龙',dock:'砗磲',skiff:'百舸'};
 const label=n=>lookup[n]||titles[n.replace('-close','')]||((vessels[n.replace('-detail','')]||n)+(n.endsWith('-detail')?' · 近景':''));
 const title='烬潮 · 船坞珍藏实测';
 const pages=report.runs.map((r,i)=>{
  const cards=(select,large=false)=>r.stages.filter(s=>s.file&&select(s.name)).map(s=>`<figure class="${large?'large':''}"><a href="${s.file}"><img loading="lazy" src="${s.file}" alt="${label(s.name)}"></a><figcaption>${label(s.name)}<span>${s.model.map(k=>titles[k]).join(' ＋ ')}</span></figcaption></figure>`).join('');
  const details=cards(n=>n.endsWith('-close')),models=cards(n=>vessels[n.replace('-detail','')]);
  return `<section id="r${i}"><h2>${r.size.replace('x',' × ')}　<small>${r.ok?'通过':'待复核'}　·　${r.actions.length} 次输入　·　${r.stages.length} 次记录</small></h2>
  <div>${cards(n=>n==='combo',true)}</div>
  <h3>八件舷装</h3><div>${details}</div>
  <h3>配装、归属与实战</h3><div>${cards(n=>n!=='combo'&&!n.endsWith('-close')&&!vessels[n.replace('-detail','')])}</div>
  ${models?'<h3>特殊船体与活动船坞</h3><div>'+models+'</div>':''}</section>`;
 }).join('');
 save('index.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
 <style>*{box-sizing:border-box}body{margin:0 auto;max-width:1450px;padding:4vw;background:#091c28;color:#e8ddc7;font:16px/1.75 "Microsoft YaHei",sans-serif}
 h1,h2,h3{color:#efcd8c;font-family:serif}h1{font-size:clamp(26px,4.4vw,52px);font-weight:500}h2{margin-top:5rem;border-bottom:1px solid #87795b;padding-bottom:1rem}h3{font-size:22px;margin:44px 0 16px}
 small,span{color:#9ecac5;font:14px/1.6 sans-serif}a{color:#89e2d9;text-underline-offset:5px;margin-right:24px}
 div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:24px}figure{margin:0;background:#102c37;border:1px solid #30515c;transition:border-color .2s}figure:hover{border-color:#e2bd74}figure a{display:block;margin:0}img{display:block;width:100%;height:auto}
 figcaption{padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}p{color:#becdd2;max-width:800px;margin:0 0 20px}</style>
 <header><small>BRASSWAKE　/　白鲸湾船坞</small><h1>${title}</h1><p>点击画面查看原图。首航、靠港、移交、继续航程与委任巡逻通过游戏界面完成。典藏舰、已解锁的后期配件和超载场景取自独立测试舰籍，未读写玩家存档。</p>${report.runs.map((r,i)=>'<a href="#r'+i+'">'+r.size.replace('x',' × ')+'</a>').join('')}<a href="results.json">查看原始数据</a></header>${pages}</html>`);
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
 json('results',report);if(dir)gallery();
 console.log('Heirlooms QA',report.ok?'PASS':'REVIEW','stable='+report.stable,dir||'(read only)');
 if(!report.ok)process.exitCode=1;
}
