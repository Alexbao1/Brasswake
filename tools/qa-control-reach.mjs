// Browser-only acceptance checks against the installed game. Never attach to
// an existing profile. All UI, game and preference changes stay in new contexts.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),url=pathToFileURL(join(root,'index.html')).href;
const sizes=['1024x768','1280x720','1920x1080'];
const supported=[...sizes,'2560x1080'];
const opts={sizes};
for(const arg of process.argv.slice(2)){
 if(arg==='--help'){console.log('node tools/qa-control-reach.mjs [--out=NEW_DIR] [--sizes=1024x768,1280x720,1920x1080,2560x1080] [--expect=JS_HASH_PREFIX] [--min=20] [--paint=1]');process.exit(0)}
 const m=/^--(out|sizes|expect|min|paint)=([a-zA-Z0-9_,-]+)$/.exec(arg);assert.ok(m,'Invalid argument '+arg);
 const [,key,val]=m;
 if(key==='out'){assert.match(val,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/);opts.out=val}
 if(key==='expect'){assert.match(val,/^[0-9a-f]{8,64}$/);opts.expect=val}
 if(key==='sizes'){opts.sizes=[...new Set(val.split(','))];assert.ok(opts.sizes.every(s=>supported.includes(s)))}
 if(key==='paint'){assert.equal(val,'1');opts.paint=true}
 if(key==='min'){assert.ok(+val>=1&&+val<=64);opts.min=+val}
}
const manifest=()=>Object.fromEntries(['index.html','game/brasswake.js','game/brasswake.css'].map(name=>
 [name,createHash('sha256').update(readFileSync(join(root,name))).digest('hex')]));
const start=manifest();
if(opts.expect)assert.ok(start['game/brasswake.js'].startsWith(opts.expect),'Unexpected JS version');
// Only the optional brass track reference check depends on Playwright's
// bundled PNG reader. The core reach and behavioural checks need no images.
const png=opts.paint?createRequire(import.meta.url)('playwright-core/lib/utilsBundle').PNG:null;
const target=opts.out?join(root,'qa','control-reach',opts.out):null;
if(target){mkdirSync(dirname(target),{recursive:true});mkdirSync(target)}
function save(name,body){
 if(!target)return;
 assert.match(name,/^[a-z0-9-]+\.(png|json)$/);
 writeFileSync(join(target,name),body,{flag:'wx'});
}
const json=(name,body)=>save(name+'.json',JSON.stringify(body,null,1)+'\n');
const names=['sensitivity','music','sfx'],defaults=[100,39,45];
const headers=['list','stock','ask','bid','own','vault','away','delta'];
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const report={started:new Date().toISOString(),chrome:browser.version(),opts,start,runs:[]};
const act=id=>'[data-act="'+id+'"]';
const input=k=>'input[data-input="opts:'+k+'"]';

async function trial(size){
 const [width,height]=size.split('x').map(Number);
 const r={size,issues:[],network:[],errors:[],boxes:{},screens:[],sliders:{},market:[],actions:[],paint:[],accessibility:[],loaded:manifest()};
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',serviceWorkers:'block',acceptDownloads:false});
 const page=await context.newPage();page.setDefaultTimeout(35000);
 const local=pathToFileURL(root).href+'/';
 await context.route('**/*',route=>{
  const u=route.request().url();
  if(u.startsWith(local)||/^(?:blob:|data:|about:blank)/.test(u))return route.continue();
  r.network.push(u.slice(0,200));return route.abort();
 });
 page.on('pageerror',e=>r.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')r.errors.push(m.text().slice(0,220))});
 page.on('websocket',w=>r.network.push(w.url()));
 const sel=s=>page.locator(s+':visible').last();
 const wait=s=>sel(s).waitFor({state:'visible'});
 const gone=s=>page.locator(s).first().waitFor({state:'hidden'});
 const click=id=>sel(act(id)).click(),key=k=>page.keyboard.press(k);
 let step='open';
 const check=(ok,label,data)=>{if(!ok)r.issues.push({step,label,data})};
 const eq=(a,b,label)=>check(JSON.stringify(a)===JSON.stringify(b),label,{read:a,expected:b});
 const shot=async name=>{
  const visual=opts.paint&&['settings','changed','reset'].includes(name);
  if(!target&&!visual)return;
  await page.mouse.move(2,2);
  const file=size+'-'+name+'.png',picture=await page.screenshot({type:'png'});
  if(target){save(file,picture);r.screens.push(file)}
  if(!visual)return;
  // Sample rendered colours rather than assuming a CSS variable was painted.
  // The brass skin uses a 24-unit thumb inside a 36-unit input.
  const im=png.sync.read(picture),displayed=await values();
  for(const [i,id] of names.entries()){
   const b=await sel(input(id)).boundingBox();
   const ratio=i?displayed[i]/100:(displayed[i]-35)/165;
   const radius=b.height/3;
   const x=b.x+radius+(b.width-2*radius)*ratio;
   const y=b.y+b.height/2;
   const sample=dx=>{
    const n=(Math.floor(y)*im.width+Math.floor(dx))*4;
    return [...im.data.subarray(n,n+3)];
   };
   const left=sample((x+b.x)/2),thumb=sample(x),right=sample((x+b.x+b.width)/2);
   const stamp={name,id,value:displayed[i],x,y,left,thumb,right};
   r.paint.push(stamp);
   check(left[1]>140&&left[1]>left[0]+56&&left[2]>115&&right[1]<60&&right[2]<80&&
    thumb[0]<60&&thumb[1]>=48&&thumb[1]<130&&thumb[2]>55,'轨道或滑块绘制位置不符',stamp);
  }
 };
 const accessible=async(k,operation)=>{
  if(!opts.paint)return;
  const rec=await sel(input(k)).evaluate(e=>{
   const prop=field=>getComputedStyle(e).getPropertyValue(field).trim();
   return {aria:e.getAttribute('aria-label'),spoken:e.getAttribute('aria-valuetext'),
    amount:e.value,setting:prop('--setting'),lo:prop('--low'),hi:prop('--high'),
    min:e.min,max:e.max,focused:document.activeElement===e};
  });
  r.accessibility.push({k,operation,...rec});
  check(rec.aria===['镜头灵敏度','背景音乐','环境与音效'][names.indexOf(k)]&&
   rec.spoken===Math.round(+rec.amount*100)+'%'&&rec.setting!==''&&+rec.setting===+rec.amount&&
   rec.lo!==''&&+rec.lo===+rec.min&&rec.hi!==''&&+rec.hi===+rec.max&&rec.focused,'控制焦点、无障碍文字或刻度与值不符',rec);
 };
 // Observe real events without changing application state. Discard listeners
 // before a reload or the next phase, and do not record free-text input.
 const capture=()=>page.evaluateHandle(()=>{
  const output=[];
  const record=e=>{
   const target=e.target.closest('[data-input^="opts:"],[data-act="nav:skip"],.tradeHead [data-act]');
   if(target)output.push({id:target.dataset.input||target.dataset.act,event:e.type,trusted:e.isTrusted,
    code:e.type==='keydown'?e.code:undefined,x:e.clientX,y:e.clientY});
  };
  const types=['pointerdown','keydown','click'];
  for(const type of types)document.addEventListener(type,record,true);
  return ()=>{for(const type of types)document.removeEventListener(type,record,true);return output};
 });
 const release=async handle=>{
  const rec=await handle.evaluate(f=>f());await handle.dispose();
  r.actions.push(...rec);check(rec.every(e=>e.trusted),'出现非真实输入',rec.filter(e=>!e.trusted));
  return rec;
 };
 const measure=async(selector,id)=>{
  const item=sel(selector);await item.scrollIntoViewIfNeeded();
  const b=await item.evaluate(e=>{
   const box=e.getBoundingClientRect();
   const [x,y,w,h]=[box.x,box.y,box.width,box.height];
   const misses=[];
   for(const [a,c] of [[.5,.5],[.5,.12],[.5,.88],[.08,.5],[.92,.5]]){
    const t=document.elementFromPoint(x+w*a,y+h*c);
    if(!t||!e.contains(t))misses.push([a,c,t?.closest('[data-act]')?.dataset.act||t?.tagName||'outside']);
   }
   return {x,y,w,h,misses};
  });
  r.boxes[id]=b;
  check(!b.misses.length,'点击区被遮挡',{id,b});
  if(opts.min)check(Math.min(b.w,b.h)>=opts.min-.01,'点击区不足 '+opts.min+' px',{id,b});
  return b;
 };
 const values=()=>page.evaluate(keys=>keys.map(k=>Math.round(Number(document.querySelector('[data-input="opts:'+k+'"]').value)*100)),names);
 const open=async()=>{await click('options');await wait('.modal-options');await wait(input('sfx'))};
 const close=async()=>{await sel('.modal-options .actions '+act('back')).click();await gone('.modal-options')};
 try{
  await page.goto(url);await wait(act('quick'));await gone('#load');
  const initialSlots=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.slot.')));
  assert.equal(initialSlots.length,0,'Expected a blank context');
  await open();step='settings';r.defaults=await values();eq(r.defaults,defaults,'首次设置不同');
  const settingsWatch=await capture();await shot('settings');

  for(const [i,k] of names.entries()){
   step='slider-'+k;
   const bounds=i?[0,100]:[35,200],b=await measure(input(k),k);
   const rec=r.sliders[k]={keys:[],moves:[]},before=await values();
   const x=t=>b.x+b.w*t,y=t=>b.y+b.h*t;
   await page.mouse.click(x(.5),y(.5));
   for(const [code,want] of [['Home',bounds[0]],['ArrowLeft',bounds[0]],['ArrowRight',bounds[0]+1],['ArrowUp',bounds[0]+2],['ArrowDown',bounds[0]+1],['End',bounds[1]],['ArrowRight',bounds[1]],['ArrowLeft',bounds[1]-1]]){
    await key(code);
    const after=await values(),shown=await sel('#num-'+k).innerText();
    rec.keys.push([code,after[i],shown]);await accessible(k,code);
    const expected=before.slice();expected[i]=want;
    eq(after,expected,'键盘 '+code+' 不符');eq(shown,want+'%','数字不同步');
   }
   // Drag in opposite directions. Keep the press and release inside the top
   // and bottom bands rather than always targeting the visual track centre.
   for(const [a,z,t] of [[.20,.80,.14],[.80,.27+.06*i,.86]]){
    await page.mouse.move(x(a),y(t));await page.mouse.down();
    let from;
    try{from=await values();await page.mouse.move(x(z),y(t),{steps:5})}finally{await page.mouse.up()}
    const to=await values(),shown=await sel('#num-'+k).innerText();
    rec.moves.push({a,z,t,from:from[i],to:to[i],shown});await accessible(k,'drag');
    const span=bounds[1]-bounds[0];
    check(Math.abs((from[i]-bounds[0])/span-a)<.10&&Math.abs((to[i]-bounds[0])/span-z)<.10,
     '拖动不生效或方向异常',rec.moves.at(-1));
    const want=before.slice();want[i]=to[i];eq(to,want,'拖动误触其他滑杆');eq(shown,to[i]+'%','拖后数值不同步');
   }
  }
  const inputEvents=await release(settingsWatch);
  for(const k of names){
   const events=inputEvents.filter(e=>e.id==='opts:'+k);
   eq(events.filter(e=>e.event==='keydown').length,8,'范围键盘事件未送达 '+k);
   eq(events.filter(e=>e.event==='pointerdown').length,3,'范围指针事件未送达 '+k);
  }
  step='reopen';
  r.changed=await values();await shot('changed');
  await close();await open();r.reopened=await values();eq(r.reopened,r.changed,'关闭设置后丢失');
  await close();
  await page.reload();await wait(act('quick'));await open();
  r.reloaded=await values();eq(r.reloaded,r.changed,'重载后丢失');await close();
  step='first-voyage';await click('quick');await wait('#voyage #navHeading');await gone('.launchCurtain');
  await key('Escape');await wait('.modal-menu');await open();
  r.atSea=await values();eq(r.atSea,r.changed,'海上设置不符');
  await click('defaultOptions');r.reset=await values();eq(r.reset,defaults,'恢复默认无效');await shot('reset');
  await close();await wait('.modal-menu');await open();eq(await values(),defaults,'默认值未保留');await close();
  await key('Escape');await gone('.modalBg');
  step='skip';
  const state=()=>page.evaluate(()=>{
   const slots=Object.keys(localStorage).filter(k=>k.includes('.slot.')).sort();
   return {slots,brand:document.querySelector('.navBrand').innerText,fleet:document.querySelector('.navFleetRows').innerText};
  });
  await wait(act('nav:skip'));const before=await state();
  const skipWatch=await capture();
  const skip=await measure(act('nav:skip'),'skip');await shot('first');
  await page.mouse.click(skip.x+skip.w*.5,skip.y+skip.h*.14);
  await gone(act('nav:skip'));await page.waitForFunction(()=>document.querySelector('#passageNote')?.innerText.includes('自由航行'));
  const skipEvents=await release(skipWatch);eq(skipEvents.filter(e=>e.event==='click').map(e=>e.id),['nav:skip'],'关闭操作未触发一次');
  const after=await state();eq(before.slots,['brasswake.library.3.slot.0'],'启航档案槽异常');eq(after,before,'关闭指引改变档案或资源');
  r.skip={before,after,note:await sel('#passageNote').innerText()};
  const number=()=>page.evaluate(()=>parseFloat(document.querySelector('#knots').innerText));
  const heading=()=>page.evaluate(()=>parseInt(document.querySelector('#navHeading').innerText.match(/\d+/)[0]));
  const startHead=await heading();
  await key('w');await page.waitForFunction(()=>parseFloat(document.querySelector('#knots').innerText)>1);
  r.skip.speed=await number();await page.keyboard.down('d');
  try{await page.waitForFunction(h=>parseInt(document.querySelector('#navHeading').innerText.match(/\d+/)[0])>h+3,startHead)}
  finally{await page.keyboard.up('d')}
  await key('s');r.skip.heading=[startHead,await heading()];
  await wait('#actionAtSea '+act('nav:contact:p0'));await key('f');await wait('.page-port');
  await click('go:market');await wait('.tradeHead');

  step='market';
  const readRows=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.tradeList .priceLine'),b=>
   [b.dataset.act.slice(5),...Array.from(b.children).slice(1,8).map(c=>Number(c.innerText.replaceAll(',','').replace('—','0')))]));
  // The opening cargo/warehouse columns are all ties. Buy different
  // commodities through the actual trade panel, inside this context only.
  const buy=async(id,vault,count)=>{
   await click('ware:'+id);await click('storage:'+Number(vault));
   await sel('input[data-input="amount"]').fill(String(count));
   await click('trade');
   await page.waitForFunction(([item,i,n])=>document.querySelector('[data-act="ware:'+item+'"]')?.children[i]?.innerText===String(n),[id,vault?5:4,count]);
  };
  await buy('coal',false,3);await buy('cloth',true,2);
  const initial=await readRows();r.initial=initial;
  check(initial.some(q=>q[0]==='coal'&&q[4]===3)&&initial.some(q=>q[0]==='cloth'&&q[5]===2),'在船和私仓需要非零样本');
  check(initial.length>=10&&initial.every(row=>row.slice(1).every(Number.isFinite)),'商品数据缺失',initial);
  await shot('market');
  for(const id of headers)await measure(act('sortBy:'+id),id);
  const tableWatch=await capture();
  const sort=async(id,t)=>{
   step='sort-'+id;
   const b=r.boxes[id];await page.mouse.click(b.x+b.w*.5,b.y+b.h*t);
   const selected=await page.locator('.tradeHead .good').getAttribute('data-act');
   const j=headers.indexOf(id),list=await readRows();
   const expected=j?initial.slice().sort((a,b)=>b[j]-a[j]):initial;
   r.market.push({id,t,selected,order:list.map(row=>row[0])});
   eq(selected,'sortBy:'+id,'表头误触');eq(list,expected,'列表顺序或商品值错误');
  };
  for(const t of [.14,.86,.5])for(const k of [...headers.slice(1),'list'])await sort(k,t);
  const tableEvents=await release(tableWatch);
  eq(tableEvents.filter(e=>e.event==='click').map(e=>e.id),r.market.map(item=>'sortBy:'+item.id),'表头有漏点或误触');
  eq(await readRows(),initial,'未回原始顺序');
  r.restored=JSON.stringify(await readRows())===JSON.stringify(initial);
 }catch(e){
  check(false,'执行中断',{message:e.message.slice(0,580),stack:e.stack?.split('\n').slice(-3)});
  r.tail=await page.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>null);
  await shot('failure').catch(()=>{});
 }finally{
  await context.close();check(!r.network.length,'外部请求',r.network);check(!r.errors.length,'页面错误',r.errors);
  r.end=manifest();eq(r.loaded,r.end,'运行期间版本发生变化');r.ok=!r.issues.length;
 }
 return r;
}
try{
 for(const r of await Promise.all(opts.sizes.map(trial))){
  report.runs.push(r);json(r.size,r);
  console.log(JSON.stringify({size:r.size,ok:r.ok,heights:Object.values(r.boxes).map(b=>+b.h.toFixed(2)),issues:r.issues.slice(0,3),tail:r.tail}));
 }
}finally{
 await browser.close();report.end=manifest();report.stable=JSON.stringify(start)===JSON.stringify(report.end);
 report.ok=report.stable&&report.runs.length===opts.sizes.length&&report.runs.every(r=>r.ok);
 report.finished=new Date().toISOString();json('results',report);
 console.log('Control reach',report.ok?'PASS':'REVIEW',start['game/brasswake.js'].slice(0,12),start['game/brasswake.css'].slice(0,12),target||'read-only');
 if(!report.ok)process.exitCode=1;
}
