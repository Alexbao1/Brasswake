// Private esbuild bundle, served only inside temporary Chrome contexts.
// No root output files, web server, persistent profile or production hooks.
// node tools/qa-crew-review.mjs --out=NAME
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {newCampaign,validateState,engagePatrol,moor} from '../src/game/campaign.js';
import {TYPES} from '../src/game/hulls.js';
import {PORTS} from '../src/game/atlas.js';
import {launchFleet,targetOf} from '../src/game/voyage.js';
import {addShip,roster,group} from '../src/game/company.js';
import {CAPTAINS,TACTICS,recruit,assignCaptain,checkWatch,checkWatchSnapshot} from '../src/game/captains.js';
import {createBattle,replay,order,tick} from '../src/sim/battle.js';
import {angle,xy} from '../src/math.js';
// Produce test-only legal hull papers and captain assignments. The last
// serial is deliberately unrelated to its position or transient battle id.
const assertOk=err=>assert.equal(err,'');
function createCrew(){
 const c=newCampaign({seed:725681,lead:'kite',company:'北境海图社'});
 Object.assign(c,{credits:80000,renown:38,steel:320,cores:72,ordersDone:3,batches:5,visited:PORTS.map(p=>p.id),victories:3});
 const line=['leviathan','regent','heron','clock','choir','vigil','garden','mortar','gyro'];
 for(const type of [...TYPES.filter(k=>!line.includes(k)),...line]){
  if(!c.ships.some(s=>s.type===type))addShip(c,type,'委任复核专用',{join:false});
 }
 for(const type of line)assertOk(roster(c,c.ships.find(q=>q.type===type).id,'join'));
 assert.equal(c.fleet.length,12);assert.ok(c.fleet.at(-1)>12);
 const crew=['yan','maeve','luis','sue','wu','mira','remy','fan','ember','aziz','zhu'];
 for(const key of [...crew,'kestrel'])if(!c.watch.names.includes(key))assertOk(recruit(c,key,1));
 for(const [i,v] of group(c).entries()){
  v.name='北境潮汐观测舰队第三支队'+String(v.id).padStart(2,'0');
  assert.equal(v.name.length,14);
  if(i)assertOk(assignCaptain(c,v.id,crew[i-1],i%2?'strike':'guard',Math.floor(i/3)+1));
 }
 launchFleet(c);assertOk(moor(c,0));
 validateState(structuredClone(c));assert.ok(checkWatch(c));
 return c;
}
function patrol(base){
 const c=structuredClone(base),id=5,n=launchFleet(c);
 n.time=28.75;n.form='wedge';
 const p=targetOf(c,'e'+id),bearing=angle(p.h+Math.PI);
 const pos=xy(p,-210,0,bearing),dx=pos.x-n.fleet[0].x,dz=pos.z-n.fleet[0].z;
 for(const v of n.fleet){v.x+=dx;v.z+=dz;v.h=bearing;v.speed=32}
 assertOk(engagePatrol(c,id,false));
 assert.ok(c.battle.spec.officers);assert.equal(c.battle.spec.friends.length,12);
 assert.ok(checkWatchSnapshot(c.battle.spec,c));validateState(structuredClone(c));
 return c;
}
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const local=pathToFileURL(root).href+'/';
const opts={sizes:['1280x720','1024x768','1920x1080','2560x1080']};
for(const arg of process.argv.slice(2)){
 if(arg==='--help'){console.log('node tools/qa-crew-review.mjs [--out=NEW_DIR] [--sizes=1280x720,1024x768,1920x1080,2560x1080] [--port|--sea|--art|--ops]');process.exit(0)}
 if(arg==='--port'){opts.port=true;continue}
 if(arg==='--ops'){opts.ops=true;continue}
 if(arg==='--sea'){opts.sea=true;continue}
 if(arg==='--art'){opts.artOnly=true;continue}
 const pair=/^--(out|sizes)=([a-zA-Z0-9_,-]+)$/.exec(arg);assert.ok(pair,'Unknown option '+arg);
 const [,key,value]=pair;
 if(key==='out'){assert.match(value,/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/);opts.out=value}
 if(key==='sizes'){opts.sizes=[...new Set(value.split(','))];assert.ok(opts.sizes.every(s=>['1280x720','1024x768','1920x1080','2560x1080'].includes(s)))}
}
const dir=opts.out?join(root,'qa','crew-review',opts.out):null;
if(dir){mkdirSync(dirname(dir),{recursive:true});mkdirSync(dir)}
const save=(file,body)=>{
 if(!dir)return;
 assert.match(file,/^[a-z0-9-]+\.(jpg|json|html|png)$/);
 writeFileSync(join(dir,file),body,{flag:'wx'});
};
const json=(file,data)=>save(file+'.json',JSON.stringify(data,null,1)+'\n');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const watchFiles=['src/main.js','src/ui/officers.js','src/ui/signalPreview.js','src/ui/dialogFocus.js','src/ui/commandCabin.css','src/ui/marinerArt.js','src/ui/command.js','src/ui/bridge.js','src/ui/journey.css','src/game/captains.js','src/sim/officers.js','src/game/bonds.js','src/sim/battle.js','src/ui/modal.js','src/game/campaign.js','index.html','assets/captains.png','assets/deckhands.png',...Array.from({length:6},(_,i)=>'assets/officers-'+(i+1)+'.png')];
const inputs=()=>Object.fromEntries(watchFiles.map(n=>[n,hash(readFileSync(join(root,n)))]));

function secondWatch(){
 const c=createCrew();
 c.cruise.collected=[0];c.cruise.won=[2,4,5];c.autoTrips=c.freightTrips=4;
 for(const key of Object.keys(CAPTAINS))if(!c.watch.names.includes(key))assertOk(recruit(c,key,1));
 const latest=Object.values(CAPTAINS).filter(q=>q.rare&&!['ember','aziz','zhu'].includes(q.key));
 for(const [i,p] of latest.entries())assertOk(assignCaptain(c,c.fleet[i+1],p.key,'guard',1+Math.floor(i/3)));
 validateState(structuredClone(c));assert.ok(checkWatch(c));assert.equal(c.watch.names.length,20);
 return c;
}

function fleetState(w){
 return w.ships.filter(u=>!u.team).map(u=>({
  id:u.id,serial:u.serial,name:u.name,group:u.division,disabled:!!u.disabled,captain:u.watch?.captain||'',
  standing:u.watch?.standing||'',tactic:u.watch?.tactic||'',target:u.watch?.target||0,
  due:u.watch?.pending?.due??null,next:u.watch?.pending?.tactic||'',enemy:u.watch?.pending?.target||0,
  via:u.watch?.pending?.via||0,orders:u.officerLog?.orders||0
 }));
}
const initial=createCrew(),serial=initial.fleet.at(-1),second=initial.fleet.at(-2);
const crewNames=Object.values(CAPTAINS).map(({key,name,trait,rare,model,portrait})=>({key,name,trait,rare,model,portrait}));
const report={started:new Date().toISOString(),opts,inputs:inputs(),crewNames,fleet:group(initial).map(v=>[v.id,v.type,v.name]),bundle:{},runs:[]};
const bundle=await build({
 absWorkingDir:root,entryPoints:['src/main.js'],outfile:'qa/crew-review/private.js',write:false,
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
 const r={size,stages:[],actions:[],log:[],private:[],errors:[],external:[],issues:[],hits:[],frames:[],focus:[],changes:[],pictures:[],photos:[],requests:[]};
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:false,serviceWorkers:'block',locale:'zh-CN'});
 await ctx.route('**/*',route=>{
  const u=route.request().url(),file=testBuild.get(u);
  if(file){
   r.private.push(file.ext);
   return route.fulfill({status:200,contentType:file.ext==='js'?'text/javascript':'text/css',body:file.body});
  }
  if(u.startsWith(local))r.requests.push(u.slice(local.length));
  if(u.startsWith(local+'game/')&&!/^game\/ships\/[a-z0-9-]+\.webp$/.test(u.slice(local.length))){r.errors.push('Unexpected packaged resource '+u);return route.abort()}
  if(u.startsWith(local)||/^(?:data:|blob:|about:blank)/.test(u))return route.continue();
  r.external.push(u.slice(0,150));return route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(15500);
 p.on('pageerror',e=>r.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')r.errors.push(m.text().slice(0,300))});
 p.on('websocket',ws=>r.external.push(ws.url()));
 let phase='menu';
 const check=(ok,what,data)=>{if(!ok)r.issues.push({phase,what,data})};
 const eq=(a,b,what)=>check(JSON.stringify(a)===JSON.stringify(b),what,{actual:a,expected:b});
 const sel=s=>p.locator(s+':visible').last();
 const wait=s=>sel(s).waitFor({state:'visible'});
 const gone=s=>p.locator(s).first().waitFor({state:'hidden'});
 const press=async key=>{r.actions.push(key);await p.keyboard.press(key)};


 const settle=async()=>{
  await p.evaluate(async()=>{
   const modal=document.querySelector('#modal .modalCard');
   if(modal)await Promise.allSettled(modal.getAnimations({subtree:false}).filter(a=>{
    const t=a.effect?.getComputedTiming().endTime;return t>=0&&t<1200;
   }).map(a=>a.finished));
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  });
 };
 const top=async kind=>{await wait('.modal-'+kind);await settle()};
 const target=id=>p.locator('#modal '+action(id)+':visible').first();
 const setPhase=s=>{phase=s;r.stages.push(s);console.log(size,s)};
 const snap=async(name,full=false)=>{
  if(!dir||r.photos.includes(name))return;
  await p.mouse.move(4,6);await settle();
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#modal .marinerFace i,#modal .marinerPoster i')].map(async e=>{
   const url=getComputedStyle(e).backgroundImage.split('"')[1];if(!url)return;
   const img=new Image();img.src=url;await img.decode();
  }))});
  const file=size+'-'+name+(full?'.png':'.jpg');
  save(file,await p.screenshot(full?{type:'png'}:{type:'jpeg',quality:93}));r.photos.push(name);return file;
 };
 const click=async(id,where=null)=>{
  const b=where?p.locator(where+' '+action(id)+':visible').first():target(id);
  await b.waitFor({state:'visible'});
  await b.scrollIntoViewIfNeeded();
  const point=await b.evaluate(e=>{
   const q=e.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2;
   const at=document.elementFromPoint(x,y);
   return {x,y,w:q.width,h:q.height,cover:at?.closest('[data-act]')?.dataset.act,hit:e.contains(at),enabled:!e.disabled};
  });
  if(!point.hit||!point.enabled){
   const m='控件中心不可用 '+id+' '+JSON.stringify(point);check(false,m);throw Error(m);
  }
  r.actions.push(id);r.hits.push({phase,id,...point});
  await b.click({position:undefined});
 };
 const state=()=>p.evaluate(()=>structuredClone(window.__brass.c));
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('brasswake.library.3.slot.0'))?.c);
 const load=async(c,ready)=>{
  await p.evaluate(c=>{window.__brass.load(c)},c);
  await sel(ready).waitFor({state:'visible',timeout:48000});
  await gone('.launchCurtain');await settle();
 };
 const modalName=()=>p.evaluate(()=>window.__brass.modal?.kind||'');
 const focus=async label=>{
  const data=await p.evaluate(()=>{
   const active=document.activeElement,root=document.querySelector('#modal .modalCard');
   const q=active.getBoundingClientRect(),point=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
   return {modal:window.__brass.modal?.kind||'',focus:active.tagName,act:active.dataset.act||active.dataset.change||active.id,
    text:active.innerText?.slice(0,42),inside:root?.contains(active)||false,hit:!!point&&active.contains(point),
    behind:!!root&&active!==document.body&&!root.contains(active)};
  });r.focus.push({label,...data});return data;
 };
 // Scroll each control to its nearest accessible edge and restore the
 // original scroll positions. Inspect the active modal only. Never reflow
 // the page by changing CSS or bypass a covered button with forced clicks.
 const audit=async(label,scope='#modal .modalCard')=>{
  await settle();
  const rec=await p.evaluate(({scope,label})=>{
   const host=document.querySelector(scope);
   if(!host)throw new Error('未找到当前界面 '+label);
   const rect=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(n=>+n.toFixed(1))};
   const box=host.getBoundingClientRect();
   const clipped=[...host.querySelectorAll('b,strong,h2,h3,small,.watchStrip span,select,.watchTitle p,button,.ribbon,.marinerNote')]
    .filter(e=>e.clientWidth>3&&e.scrollWidth>e.clientWidth+2)
    .map(e=>({which:e.closest('[data-act]')?.dataset.act||e.className||e.tagName,txt:e.tagName==='SELECT'?e.selectedOptions[0]?.text:e.textContent.trim().slice(0,60),sw:e.scrollWidth,w:e.clientWidth,hidden:getComputedStyle(e).overflowX}));
   const scrolls=[...host.querySelectorAll('.scroll')].map(e=>[e,e.scrollLeft,e.scrollTop]);
   const items=[];
   for(const b of host.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled)')){
    if(!b.offsetWidth||!b.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
    const q=b.closest('.scroll'),initial=b.getBoundingClientRect(),bounds=q?.getBoundingClientRect();
    if(q){
     q.scrollTop+=((initial.y+initial.height/2)-(bounds.y+bounds.height/2))/window.__brass.scale;
    }
    const t=b.getBoundingClientRect(),x=t.x+t.width/2,y=t.y+t.height/2;
    const probes=[[0,0],[-.29,0],[.29,0],[0,-.27],[0,.27]].map(([dx,dy])=>{
     const at=document.elementFromPoint(x+dx*t.width,y+dy*t.height);
     return b.contains(at)?true:at?.closest('[data-act]')?.dataset.act||at?.className?.toString().slice(0,45)||false;
    });
    items.push({id:b.dataset.act||b.dataset.change||b.dataset.input||b.getAttribute('aria-label'),rect:rect(b),hits:probes});
    if(q){const [,x0,y0]=scrolls.find(([e])=>e===q)||[q,0,0];q.scrollLeft=x0;q.scrollTop=y0}
   }
   const names=[...host.querySelectorAll('.dutyRow b')].map(e=>e.textContent);
   const detail=[...host.querySelectorAll('.dutyRow')].map(e=>[e.dataset.act,e.title]);
   const endNames=[...host.querySelectorAll('.dutyRow .dutyName')].map(e=>{
    const nodes=[...e.querySelectorAll('.nameEnd')],bounds=e.getBoundingClientRect();
    return {name:e.textContent,suffix:nodes[0]?.textContent,extra:nodes[1]?.textContent,
     visible:nodes.length>0&&nodes.every(n=>n.getBoundingClientRect().right<=bounds.right+1&&n.getBoundingClientRect().left>=bounds.left-1),
     stem:e.querySelector('.nameStem')?.clientWidth||0};
   });
   const icon=[...host.querySelectorAll('button svg')].map(e=>[e.closest('button').dataset.act,...rect(e)]);
   const scroll=scrolls.map(([e])=>[e.dataset.scroll||e.className,e.scrollTop,e.clientHeight,e.scrollHeight,e.clientWidth,e.scrollWidth]);
   return {label,box:rect(host),names,detail,endNames,icon,scroll,clipped,items,overflow:box.left < -1||box.right>innerWidth+1||box.top < -1||box.bottom>innerHeight+1,inner:[host.clientWidth,host.scrollWidth,host.clientHeight,host.scrollHeight],
    poster:[...host.querySelectorAll('.marinerPoster,.marinerFace')].map(e=>[e.getAttribute('aria-label'),...rect(e)])};
  },{scope,label});
  r.frames.push(rec);
  check(!rec.overflow,'模态框超出可用区域 '+label,rec.box);
  if(['all-berths','promote-flag','four-groups','all-queued','running-panel'].includes(label)){
   eq(rec.endNames.length,rec.names.length,'未显示同前缀舰名的区别 '+label);
   const tails=rec.endNames.map(q=>q.suffix);
   check(rec.endNames.every(q=>q.visible&&q.stem>28)&&new Set(tails).size===tails.length,'可见后缀不唯一或被遮挡 '+label,rec.endNames);
   check(rec.detail.every(([,title],i)=>title.startsWith(rec.endNames[i]?.name.slice(0,14))),'长舰名悬停标题缺失 '+label);
  }
  const blocked=rec.items.filter(m=>m.hits[0]!==true);check(!blocked.length,'滚动后仍无法点到控件中心 '+label,blocked);
  return rec;
 };


 async function port(){
  setPhase('port');
  await load(initial,'.portIdentity');
  await click('crew:open:1','#screen');await top('officers');
  const rec=await audit('all-berths');eq(rec.names,group(initial).map(v=>v.name),'任职舰顺序和实际主队不一致');
  await snap('crew');
  await click('crew:ship:'+serial);await top('officers');
  eq(await p.locator('.watchColumns section .watchStrip h3').first().innerText(),group(initial).at(-1).name,'第十二个席位未打开末位舰');
  await snap('last');await click('crew:book:'+serial);await top('captains');
  await audit('legendary');
  const ids=async()=>p.locator('.marinerCard').evaluateAll(a=>a.map(b=>b.dataset.act.split(':')[2]));
  const unchanged=JSON.stringify((await state()).watch);
  for(const rare of [true,false]){
   const kind=rare?'legend':'ordinary',people=crewNames.filter(v=>v.rare===rare);
   setPhase('turn-'+kind);
   if(!rare){await click('crew:catalog:ordinary');await top('captains');await audit('ordinary')}
   eq(await ids(),people.map(v=>v.key),'名册缺员或串页');
   const first=people[0],last=people.at(-1);
   await click('crew:profile:'+first.key+':'+serial);await top('profile');
   await click('crew:portrait:'+first.key);await top('portrait');
   const current=()=>p.locator('.modal-portrait h2').innerText();
   await audit('portrait-'+kind);
   eq(await current(),first.name,'全幅首图不匹配');
   await click('crew:leaf:-1');eq(await current(),last.name,'向前翻页未回绕');
   await press('ArrowRight');eq(await current(),first.name,'向后翻页未回绕');
   await click('crew:leaf:1');eq(await current(),people[1].name,'全幅鼠标翻页失败');
   await press('ArrowLeft');eq(await current(),first.name,'全幅键盘翻页失败');
   await press('ArrowLeft');await press('Escape');await top('profile');
   eq(await p.locator('.modal-profile h2').innerText(),first.name,'Esc 返回后擅自替换原档案');
   const escFocus=await focus(kind+'-escape');
   eq(escFocus.act,'crew:portrait:'+first.key,'Esc 后焦点应恢复到原全幅入口');
   await press('Tab');
   const next=await focus(kind+'-escape-tab');
   if(next.behind){
    await snap(kind+'-focus');
    r.log.push({label:'tab-outside',...next});
   }
   await click('crew:portrait:'+first.key);await top('portrait');await press('ArrowLeft');await click('crew:inspect');await top('profile');
   eq(await p.locator('.modal-profile h2').innerText(),last.name,'直接查看最后一人的档案串人');
   const inspected=await focus(kind+'-inspect');
   eq(inspected.act,'crew:portrait:'+last.key,'查看档案后焦点应在当前船长的全幅入口');
   await press('Tab');await focus(kind+'-inspect-tab');
   await press('Shift+Tab');
   const back=await focus(kind+'-reverse');
   if(back.behind){
    r.log.push({label:'reverse-outside',...back});
    await snap(kind+'-reverse');
   }
   await press('Tab');
   const n=await p.locator('#modal button:enabled:visible,#modal select:enabled:visible').count();
   for(let i=0;i<n+2;i++){
    await press('Tab');const f=await focus(kind+'-forward-'+i);
    if(f.behind){
     await snap(kind+'-behind');
     if(['guide','portServices','crew:open:1','portInfo','photo','options'].includes(f.act)){
      await press('Enter');await settle();
      const changed=await modalName();r.log.push({label:'activated-behind',f,changed});
      if(changed&&changed!=='profile'){await snap(kind+'-escaped');await press('Escape');await top('profile')}
     }
     break;
    }
   }
   const escaped=r.focus.filter(x=>x.label.startsWith(kind+'-')&&!x.inside);
   check(!escaped.length,'键盘焦点离开打开的船长弹窗',escaped);
   await click('back');await top('captains');
   eq(await ids(),people.map(v=>v.key),'离开档案丢失名册分类');
  }
  eq(JSON.stringify((await state()).watch),unchanged,'仅浏览立绘改变了委任关系');
  setPhase('berth');
  await click('crew:profile:mira:'+serial);await top('profile');
  const picker=p.locator('[data-change="crewBerth"]');
  const options=()=>picker.evaluate(e=>[...e.options].map(o=>[+o.value,o.textContent]));
  const choices=await options();r.log.push({label:'all-choices',choices});
  eq(choices.map(q=>q[0]),initial.fleet.slice(1),'任职舰选项未列全');
  eq(await picker.inputValue(),String(serial),'从末位进档案后任职舰不是末位');
  for(const [serialId,label] of choices){
   const real=initial.ships.find(v=>v.id===serialId);
   check(label.startsWith(serialId+' 号　'+real.name),'任职项与舷号或舰籍名称不同',{serialId,label});
  }
  await picker.focus();
  const sequence=[];
  for(const [key,expected] of [['Home',2],['ArrowDown',4],['ArrowDown',40],['ArrowUp',4],['End',serial]]){
   await press(key);const mark=await focus('picker-'+key+'-'+sequence.length);
   sequence.push({key,number:+await picker.inputValue(),focus:mark.act,expected});
  }
  r.log.push({label:'native-arrows',sequence});
  check(sequence.every(q=>q.number===q.expected&&q.focus==='crewBerth'),'连续键盘选舰未留在任职舰',sequence);
  await settle();
  const selected=await picker.inputValue();r.log.push({label:'end-choice',selected});
  eq(selected,String(serial),'End 未选中末位舰');
  await focus('picker-end');
  await press('Escape');
  eq(await modalName(),'profile','焦点在选舰框时按一次 Esc 不应离开档案');
  await focus('picker-defocus');await press('Escape');await top('captains');
  await click('crew:profile:mira:'+serial);await top('profile');
  await picker.selectOption(String(second));await top('profile');await picker.selectOption(String(serial));
  if(selected!==String(serial))await picker.selectOption(String(serial));
  await top('profile');
  const profile=await p.locator('.profileRoom').innerText();
  check(profile.includes('朱萤 将调往「'+initial.ships.find(v=>v.id===43).name+'」'),'末位指派未说明原船长去向',profile.slice(-180));
  await audit('transfer');await snap('transfer');
  await click('crew:promise:guard');await click('crew:assign:mira:guard');await top('officers');
  const changed=await state();validateState(changed);
  eq(changed.watch.posts[serial],{captain:'mira',tactic:'guard'},'末位舰未收到指定船长');
  eq(changed.watch.posts[43],{captain:'zhu',tactic:'guard'},'原船长调动或本舰常令不符');
  eq((await saved()).watch,changed.watch,'任职变化没有记入测试档案');
  await click('crew:ship:1');await click('crew:book:1');await top('captains');
  await click('crew:profile:kestrel:1');await top('profile');
  eq((await options()).map(q=>q[0]),initial.fleet,'从旗舰打开时应有占位和全部僚舰');
  await picker.selectOption(String(second));await top('profile');
  await click('crew:promise:rear');await top('profile');
  await snap('legend-transfer');await click('crew:assign:kestrel:rear');await top('officers');
  const ch=await state();validateState(ch);
  eq(ch.watch.posts[second],{captain:'kestrel',tactic:'rear'},'传奇未上任倒数第二舰');
  await click('crew:ship:'+serial);await click('crew:division:'+serial+':4');await click('crew:duty:'+serial+':strike');await top('officers');
  await click('crew:flag:'+serial);await top('officers');
  const flag=await state();validateState(flag);
  eq(flag.fleet,[serial,...initial.fleet.slice(0,-1)],'末位升旗后顺序错误');
  eq(flag.watch.posts[1],{captain:'mira',tactic:'strike'},'升旗未把原船长及常令移交给旧旗舰');
  check(!flag.watch.posts[serial],'玩家旗舰残留船长',flag.watch.posts[serial]);
  eq(flag.ships.find(v=>v.id===serial).division,4,'晋升旗舰时错误更改舰队分组');
  r.changes.push({after:'promote',posts:flag.watch.posts,fleet:flag.fleet});
  await snap('flagship');await audit('promote-flag');
  await click('crew:bonds');await top('bonds');await audit('crew-bonds');await snap('links');
  await press('Escape');await press('Escape');await wait('.portIdentity');
  await p.reload({waitUntil:'domcontentloaded'});await click('load:0','#screen');
  await sel('.portIdentity').waitFor({state:'visible',timeout:48000});await gone('.launchCurtain');
  const resumed=await state();validateState(resumed);
  eq(resumed.watch,flag.watch,'港口读回时改变了委任');eq(resumed.fleet,flag.fleet,'港口读回时旗舰改变');
  check(checkWatch(resumed),'测试商会船长唯一性损坏');
  return resumed;
 }


 async function battle(c){
  setPhase('bridge');
  const input=patrol(c),{spec}=input.battle;
  await load(input,'.bridgeView');
  r.timeline=[];r.previews=[];r.queue={};
  const now=()=>p.evaluate(()=>{
   const a=window.__brass,d=a.d,w=d.w;
   return {tick:w.tick,flags:w.officers.flag,selection:d.selection.slice(),paused:d.paused,bridge:d.bridge,
    line:document.querySelector('#signalState')?.textContent||'',actions:structuredClone(w.commands),
    crew:w.ships.filter(u=>!u.team).map(u=>({
     id:u.id,serial:u.serial,name:u.name,group:u.division,disabled:!!u.disabled,captain:u.watch?.captain||'',
     standing:u.watch?.standing||'',tactic:u.watch?.tactic||'',target:u.watch?.target||0,
     due:u.watch?.pending?.due??null,next:u.watch?.pending?.tactic||'',enemy:u.watch?.pending?.target||0,
     via:u.watch?.pending?.via||0,orders:u.officerLog?.orders||0
    }))};
  });
  const stamp=async name=>{
   const s=await now(),ref=replay(spec,s.actions,s.tick);
   eq(s.crew,fleetState(ref),'独立重放的委任或在途状态不一致 '+name);
   eq(s.selection,[ref.officers.flag],'旗舰选择被替换 '+name);
   check(s.bridge,'委任意外离开桥楼 '+name);
   r.timeline.push({name,...s});return s;
  };
  const waitTab=async()=>{await press('Tab');await top('signals')};
  const closeTab=async()=>{await press('Tab');await gone('.modal-signals')};
  // The reference runs each possible order on a fresh copy in Node. No
  // import of the game's UI preview or approximation by nominal distance.
  const preview=async(label,scope={})=>{
   const s=await now(),old=replay(spec,s.actions,s.tick);
   const ids=s.crew.filter(t=>!t.disabled&&t.id!==s.flags&&(!scope.ship||scope.ship===t.id)&&(!scope.division||scope.division===t.group)).map(v=>v.id);
   const ui=await p.locator('.modal-signals').evaluate(e=>({
    chosen:[...e.querySelectorAll('.dutyRow.on')].map(b=>+b.dataset.act.split(':')[2]),
    choices:[...e.querySelectorAll('.signalChoice')].map(b=>({act:b.dataset.act,enabled:!b.disabled,label:b.querySelector('strong').textContent.trim()})),
    rows:[...e.querySelectorAll('.dutyRow')].map(b=>[+b.dataset.act.split(':')[2],b.title,b.querySelector('strong')?.innerText||'']),
    lead:e.querySelector('.signalGroups .push')?.textContent.trim(),foot:e.querySelector('.watchFoot').innerText
   }));
   eq(ui.chosen,ids,'旗令收件人和实际选中范围不同 '+label);
   eq(ui.choices.length,5,'缺少一种旗令 '+label);
   // Opening with a direct hull click must show the same recipient as the
   // command will use, even when the last hull serial is not its battle id.
   const detail=await p.locator('.modal-signals').evaluate(e=>{
    const row=e.querySelector('.dutyRow[aria-current="true"]'),tag=e.querySelector('.signalRecipient');
    const list=e.querySelector('[data-scroll=flagList]').getBoundingClientRect(),b=row?.getBoundingClientRect();
    const header=e.querySelector('.signalOrders .ribbon'),rect=header.getBoundingClientRect();
    const first=e.querySelector('[data-scroll=pennants]').getBoundingClientRect();
    return {id:row?+row.dataset.act.split(':')[2]:0,to:tag?.innerText||'',hull:e.querySelector('.signalVessel')?.title,
     count:e.querySelector('.signalRecipientCount')?.innerText||'',
     visible:!!b&&b.top>=list.top-1&&b.bottom<=list.bottom+1&&row.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)),
     fits:header.scrollWidth<=header.clientWidth+1&&rect.bottom<=first.top+.5&&rect.top>=0&&rect.right<=innerWidth+1};
   });
   check(detail.fits,'收令标题溢出或盖住按钮 '+label,detail);
   eq(detail.count,scope.ship?'':ids.length+' 艘','标题应包括滚动区外所有选中僚舰 '+label);
   if(!scope.ship)(r.groupCounts??=[]).push({label,selected:ids,caption:detail.count});
   if(scope.ship&&ids.length){
    const man=s.crew.find(q=>q.id===scope.ship);
    eq(detail.id,scope.ship,'单舰标记与收令舰不同 '+label);
    eq(detail.hull,man.name,'收令标题指向另一舰 '+label);
    eq(detail.to,man.serial+' 号 · '+(CAPTAINS[man.captain]?.name||'随船大副'),'收令舰的舷号或船长不符 '+label);
    check(detail.visible,'收令行被裁切或位于滚动区外 '+label,detail);
    (r.recipients??=[]).push({label,...detail});
   }else check(!detail.id&&!detail.to,'群发沿用了上次的单舰称呼 '+label,detail);
   check(ui.lead.includes(s.crew[s.flags-1].name),'旗令台标错旗舰 '+label,ui.lead);
   for(const [id,name,text] of ui.rows){
    const u=s.crew[id-1];
    if(name)check(name.includes(u.name),'行标题与船籍不符 '+label,[name,u.name]);
    if(u.due!=null){
     const left=(Math.ceil((u.due-s.tick)/2)/10).toFixed(1);
     check(text.includes(TACTICS[u.next].short)&&text.includes(left+' 秒'),'行内旗令或倒计时不符 '+label,{id,text,expect:u.next,left});
    }else check(!text,'无在途旗令仍显示倒计时 '+label,{id,text});
   }
   for(const item of ui.choices){
    const [, ,tactic,to]=item.act.split(':'),target=+to;
    const probe=structuredClone(old);
    const err=order(probe,[s.flags],'pennant',{...scope,tactic,target});
    const due=ids.map(id=>probe.ships[id-1]?.watch?.pending).filter(Boolean);
    const last=due.length?Math.max(...due.map(o=>o.due)):0;
    const time=(Math.ceil((last-s.tick)/2)/10).toFixed(1)+' 秒';
    const disabled=!ids.length||tactic==='focus'&&!target;
    const expected=disabled?'—':err?last?'在途 · '+time:'已执行':(due.some(o=>o.via)?'回声 · ':'')+time;
    const proof={...item,expected,err,last,count:ids.length,scope,labelId:label};
    r.previews.push(proof);
    check(item.enabled===!err&&item.label===expected,'旗令按钮、预计收令或重复状态不符',proof);
   }
   return ui;
  };
  const opened=await stamp('start');
  eq(opened.crew.map(v=>v.serial),c.fleet,'舰籍映射错误');
  eq(opened.crew.slice(1).map(v=>[v.captain,v.standing]),c.fleet.slice(1).map(id=>[c.watch.posts[id].captain,c.watch.posts[id].tactic]),'实战任命与港内不同');
  check(opened.paused,'委任进场未暂停');
  await snap('bridge');
  const findContact=()=>p.evaluate(()=>{
   const a=window.__brass,d=a.d;
   const rows=[];
   for(const {u,q,label} of d.hud.contact){
    if(u.team||u.id===d.w.officers.flag)continue;
    for(const [kind,point] of [['hull',q],['tag',label]])if(point){
     const x=point.x*a.scale,y=point.y*a.scale,at=document.elementFromPoint(x,y);
     const hit=d.hud.hit({x:point.x,y:point.y});
     rows.push({id:u.id,name:u.name,serial:u.serial,kind,x,y,hit:hit?.id||0,water:at===a.water});
    }
   }
   return rows;
  });
  let actual,contacts=await findContact();
  const choose=rows=>rows.filter(m=>m.hit===m.id&&m.water).sort((a,b)=>+(a.kind!=='hull')-+(b.kind!=='hull')||b.id-a.id)[0];
  actual=choose(contacts);
  if(!actual){
   await p.mouse.move(width/2,height/2);await p.mouse.wheel(0,630);
   await p.waitForFunction(()=>window.__brass.d.hud.contact.filter(v=>!v.u.team).length>=3,null,{timeout:4000}).catch(()=>{});
   contacts=await findContact();actual=choose(contacts);
  }
  r.contacts={actual,contacts};
  assert.ok(actual,'当前镜头没有可点击僚舰');
  await p.mouse.click(actual.x,actual.y);await top('signals');
  await preview('from-hull',{ship:actual.id});
  await snap('single');await closeTab();
  const afterPick=await stamp('hull-return');
  eq(afterPick.actions,opened.actions,'单击僚舰时额外发令');
  eq(afterPick.paused,opened.paused,'单击僚舰改变暂停状态');
  await waitTab();await audit('four-groups');await preview('all');
  await snap('orders');
  await press('ArrowDown');await focus('signals-start');
  const tryArrow=async(key,id)=>{
   for(let i=0;i<42;i++){
    const at=await focus('signals-'+key+'-'+i);
    if(at.act===id)return at;
    await press(key);
   }
   throw Error('旗令键盘无法到达 '+id);
  };
  const selected=await tryArrow('ArrowDown','pennant:ship:12');
  check(selected.inside&&selected.hit,'键盘游标未滚到末位舰',selected);
  await press('Enter');await top('signals');await preview('key-ship',{ship:12});
  const dest=await tryArrow('ArrowUp','pennant:group:0');
  check(dest.inside&&dest.hit,'键盘反向无法回到全部',dest);
  await press('Enter');await top('signals');await preview('key-group');
  for(const division of [1,2,3,4]){
   await click('pennant:group:'+division);await preview('group-'+division,{division});
  }
  await click('pennant:group:0');await preview('all-again');
  await click('pennant:send:rear:0');await gone('.modal-signals');
  const one=await stamp('all-rear');
  const recipients=one.crew.filter(u=>u.due!==null).map(v=>v.id);
  const expected=opened.crew.slice(1).filter(v=>v.tactic!=='rear').map(v=>v.id);
  eq(recipients,expected,'没有排除已执行后卫的船');
  eq(one.tick,0,'暂停期间发生了时钟变化');
  eq(one.actions.length,1,'应只产生一条全队命令');
  await waitTab();await preview('repeat-rear');
  const repeat=target('pennant:send:rear:0');
  check(await repeat.isDisabled(),'正在传达的相同旗令仍可发送');
  await audit('all-queued');await snap('queued');
  const selectedDivision=4;
  await click('pennant:group:'+selectedDivision);
  await preview('replace-division',{division:selectedDivision});
  await click('pennant:send:guard:0');await gone('.modal-signals');
  const two=await stamp('fourth-guard');
  for(const member of two.crew.slice(1)){
   if(member.group===4)eq(member.next,'guard','第四队没有改为护卫');
   else eq(member,one.crew[member.id-1],'第四队指令影响无关舰');
  }
  await waitTab();await click('pennant:ship:12');
  const enemies=p.locator('.targetSet button:visible'),count=await enemies.count();
  if(count)await click(await enemies.last().getAttribute('data-act'));
  const ui=await preview('change-ship-12',{ship:12});
  const dispatch=ui.choices.find(v=>v.enabled&&v.act.includes(':focus:'))||ui.choices.find(v=>v.enabled&&v.act.includes(':strike:'));
  assert.ok(dispatch,'末位舰缺少可用替代指令');
  await snap('high-serial');await click(dispatch.act);await gone('.modal-signals');
  const three=await stamp('last-override');
  eq(three.crew.slice(0,-1),two.crew.slice(0,-1),'末位单舰覆盖误及其他收件人');
  eq(three.actions.length,3,'三次有效下令应记录三次');
  eq(three.crew.at(-1).next,dispatch.act.split(':')[2],'末位单舰指令未替代分队指令');
  eq(three.crew.at(-1).serial,c.fleet.at(-1),'舷号和战场编号串位');
  eq(three.crew.at(-1).enemy,+dispatch.act.split(':')[3],'集火对象不符');
  await waitTab();await click('pennant:ship:12');await preview('last-duplicate',{ship:12});
  await click('crew:bonds');await top('bonds');await audit('war-links');await snap('war-links');await press('Escape');await top('signals');
  await closeTab();await gone('.modal-signals');
  const disk=await saved();validateState(disk);
  eq(disk.battle?.record?.commands,three.actions,'出令后的测试自动档记录不同');

  setPhase('dispatch-reload');
  await p.reload({waitUntil:'domcontentloaded'});await click('load:0','#screen');
  await sel('.bridgeView').waitFor({state:'visible',timeout:48000});await gone('.launchCurtain');
  const beforeGo=await stamp('pending-restored');
  eq(beforeGo.crew,three.crew,'重载令在途旗令重置、错发或提前收到');
  eq(beforeGo.actions,three.actions,'重载改变命令簿');
  check(beforeGo.paused,'读取战斗没有保持暂停');
  r.queue={enemies:count,receivers:recipients,active:three.crew.filter(v=>v.due!==null).length,finalShip:three.crew.at(-1)};
  await press('Space');
  await p.waitForFunction(()=>window.__brass.d.w.tick>2&&!window.__brass.d.paused);
  await waitTab();
  const first=await stamp('running-open');await preview('countdown');
  check(!first.paused,'打开旗令板改变了玩家暂停模式');
  await audit('running-panel');await snap('moving');
  const frozen=await stamp('running-panel-held');
  eq(frozen.tick,first.tick,'旗令弹层没有冻结游戏进行中的时钟');
  await closeTab();
  await p.waitForFunction(t=>window.__brass.d.w.tick>t,first.tick,{timeout:15000});
  await p.waitForFunction(()=>window.__brass.d.w.ships.every(u=>!u.watch?.pending),null,{timeout:60000});
  await press('Space');
  const received=await stamp('all-received');
  check(received.paused,'空格暂停未生效');
  const messages=received.crew.map(v=>v.orders);
  eq(messages,three.crew.map(v=>+(v.due!=null)),'被覆盖的旧指令或相同指令重复回旗');
  r.queue.receipts=messages.reduce((x,y)=>x+y,0);
  await waitTab();await preview('received');await snap('received');
  await click('pennant:ship:12');await preview('already-done',{ship:12});await closeTab();
  await press('Control+a');await press('Control+4');
  const held=await stamp('no-takeover');
  eq(held.paused,received.paused,'指挥快捷键改变原暂停状态');eq(held.actions,received.actions,'委任下键盘组合绕开旗舰发令');
  await click('b:menu','#screen');await click('retreat');await click('confirm');await top('report');
  const result=await state();validateState(result);
  eq(result.watch,c.watch,'战后常令、岗位或船长名册变化');
  for(const man of three.crew.slice(1)){
   const record=result.ships.find(q=>q.id===man.serial).shipmates?.[man.captain];
   eq(record?.orders,+(man.due!==null),'舰历的回旗数与战斗不一致 '+man.serial);
  }
  await audit('report');await snap('after-action');
  r.log.push({label:'battle-report',ships:result.ships.filter(v=>v.shipmates).map(q=>[q.id,q.shipmates])});
  // Advance a fresh copy by the actual patrol rules until the original
  // flagship is disabled. Only replay time is supplied, never ship health.
  setPhase('replacement');
  const proof=patrol(c),lab=createBattle(proof.battle.spec);
  const firstFlag=lab.officers.flag;
  while(!lab.outcome&&lab.officers.flag===firstFlag&&lab.tick<4800)tick(lab);
  if(lab.outcome||lab.officers.flag===firstFlag){
   r.handover={skipped:true,reason:'No natural handoff in first 240 s'};return;
  }
  const transferAt=lab.tick,successor=lab.officers.flag;
  proof.battle.record={at:transferAt-1,commands:[],selection:[firstFlag],target:0,bridge:true,rate:1};
  validateState(proof);await load(proof,'.bridgeView');
  const justBefore=await stamp('one-before');
  eq(justBefore.flags,firstFlag,'回放提前接管旗舰');
  await press('Space');
  await p.waitForFunction(id=>{
   const d=window.__brass.d;return d.w.officers.flag!==id&&d.selection.length===1&&d.selection[0]===d.w.officers.flag;
  },firstFlag,{timeout:20000});
  if(!(await now()).paused)await press('Space');
  const took=await stamp('replacement-ready');
  const fresh=took.crew[took.flags-1];
  check(took.crew[firstFlag-1].disabled&&took.flags!==firstFlag,'接替后原旗舰仍在航');
  r.handover={transferAt,successor,liveAt:took.tick,selected:took.flags,serial:fresh.serial,prior:fresh.name,
   unavailable:took.crew.filter(u=>u.disabled).map(u=>u.id)};
  await snap('relief');await waitTab();
  await audit('relief-panel');const next=await preview('relief');
  check(!next.chosen.includes(took.flags),'接替旗舰还在本次收件名单');
  await snap('relief-panel');
  const action=next.choices.find(q=>q.enabled&&q.act.includes(':rear:'))||next.choices.find(q=>q.enabled);
  assert.ok(action,'接替后没有可发旗令');await click(action.act);await gone('.modal-signals');
  const sent=await stamp('relief-ordered');
  eq(sent.actions.at(-1)?.ids,[took.flags],'接管后的命令仍以旧旗舰发出');
  eq(sent.actions.at(-1)?.key,'pennant','接管后未记录旗令');
  const record=await saved();validateState(record);
  eq(record.battle.record.selection,[took.flags],'接管后存档仍指向旧旗舰');
  eq(record.battle.spec.friends[0].id,c.fleet[0],'战中接替改写海战初始旗舰');
  r.handover.message=sent.actions.at(-1);

 }


 async function art(){
  const pool=new Map(crewNames.map(q=>[q.key,q]));
  // Only real mounted elements. Geometry is measured using the decoded
  // background, with a separate record for the visible clipped outer frame.
  const photograph=async(kind,key,locator,keep=false)=>{
   const person=pool.get(key),full=kind!=='face';
   await locator.scrollIntoViewIfNeeded();
   const rec=await locator.evaluate(async box=>{
    const node=box.querySelector('i'),style=getComputedStyle(node);
    const picture=new Image();picture.src=style.backgroundImage.split('"')[1];await picture.decode();
    const sheet=picture.src.split('/').at(-1);
    const [sx,sy]=style.backgroundSize.split(' ').map(k=>parseFloat(k)/100);
    const [px,py]=[style.backgroundPositionX,style.backgroundPositionY].map(k=>parseFloat(k)/100);
    const width=picture.naturalWidth,height=picture.naturalHeight;
    const sw=width/sx,sh=height/sy,left=(width-sw)*px,top=(height-sh)*py;
    const b=box.getBoundingClientRect(),area=box.closest('.scroll');
    const clip=area?.getBoundingClientRect()||{top:0,left:0,right:innerWidth,bottom:innerHeight};
    const middle=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    const rect=[b.x,b.y,b.width,b.height].map(x=>+x.toFixed(2));
    const visible=b.x>=clip.left-1&&b.y>=clip.top-1&&b.right<=clip.right+1&&b.bottom<=clip.bottom+1&&
     b.left>=-1&&b.top>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1;
    return {sheet,label:box.getAttribute('aria-label'),rect,source:[width,height],
     crop:[left,top,sw,sh].map(v=>+v.toFixed(2)),visible,canHit:box.contains(middle),
     open:box.closest('button')?.dataset.act||'',size:[sx,sy],pos:[px,py]};
   });
   const [ix,iy,w,h]=rec.crop,[nx,ny]=rec.source;
   const idx=person.portrait,cols=person.rare?3:4,number=(person.rare?1:5)+Math.floor(idx/cols);
   const expected='officers-'+number+'.png';
   const id=kind+'-'+key;
   eq(rec.sheet,expected,'图集选择错误 '+id);
   eq(rec.label,person.name+(full?'全身像':'头像'),'立绘名与船长不符 '+id);
   check(rec.visible&&rec.canHit,'画幅越界或中心被遮挡 '+id,rec);
   check(ix>=-.1&&iy>=-.1&&ix+w<=nx+.1&&iy+h<=ny+.1,'图集采样超界 '+id,rec.crop);
   check(Math.abs(rec.rect[2]/rec.rect[3]-(full?.5:1))<.01&&Math.abs(w/h-(full?.5:1))<.01,'画幅长宽不符 '+id,rec);
   if(full)check(Math.abs(ix/nx-(idx%cols)/cols)<.001&&Math.abs(w/nx-1/cols)<.001&&Math.abs(ny-h)<.1,'全幅错列 '+id,rec);
   else{
    check(ix>=nx*(idx%cols)/cols-.1&&ix+w<=nx*(idx%cols+1)/cols+.1,'头像跨入他人画幅 '+id,rec);
    check(iy+h<=ny*.53&&w*cols/nx>=.38&&w*cols/nx<=.8,'在岗头像偏离全身像的头肩范围 '+id,rec);
   }
   if(keep&&dir){
    const shot=await locator.screenshot({type:'png'});rec.file=size+'-'+id+'.png';
    rec.hash=hash(shot);save(rec.file,shot);
   }
   r.pictures.push({kind,key,...rec});return rec;
  };
  const first=size==='1280x720';
  setPhase('officer-portraits');
  const shown=new Set();
  for(const source of [initial,secondWatch()]){
   const other=source!==initial;
   await load(source,'.portIdentity');await click('crew:open:1','#screen');await top('officers');
   const rows=p.locator('.watchList .dutyRow');
   eq(await rows.count(),12,'舰列不足 12 行');
   for(const [i,shipId] of source.fleet.entries()){
    if(!i)continue;
    const key=source.watch.posts[shipId].captain;
    if(shown.has(key))continue;
    const box=rows.nth(i).locator('.marinerFace');
    const rec=await photograph('face',key,box,true);
    eq(rec.open,'crew:ship:'+shipId,'头像与舷号不符');
    shown.add(key);
   }
   await snap(other?'face-legends':'face-port');
   await press('Escape');await gone('.modal-officers');
  }
  eq(shown.size,20,'两轮共计头像不足');
  await load(initial,'.portIdentity');await click('crew:open:1','#screen');await click('crew:book:1');await top('captains');
  for(const rare of [true,false]){
   const group=rare?'legend':'common',people=crewNames.filter(q=>q.rare===rare);
   setPhase('art-'+group);
   if(!rare){await click('crew:catalog:ordinary');await top('captains')}
   await snap('book-'+group);
   for(const person of people){
    const card=target('crew:profile:'+person.key+':1');
    const rec=await photograph('shelf',person.key,card.locator('.marinerPoster'),false);
    eq(rec.open,'crew:profile:'+person.key+':1','名册点击目标不符');
    eq(await card.locator('b').innerText(),person.name,'名册图题与全幅人物不符');
    check((await card.locator('small').innerText()).includes(person.trait),'名册性格标记错误 '+person.key);
   }
   const who=people[0].key;
   await click('crew:profile:'+who+':1');await top('profile');
   await photograph('file',who,p.locator('.modal-profile .marinerPoster'));
   await click('crew:portrait:'+who);await top('portrait');
   for(const [i,person] of people.entries()){
    const title=await p.locator('.modal-portrait h2').innerText();
    eq(title,person.name,'连续向右翻页出现重复或缺页');
    const label=await p.locator('.modal-portrait .watchFoot .sub').innerText();
    check(label.includes((i+1)+' / '+people.length),'画集序号不符',label);
    const rec=await photograph('full',person.key,p.locator('.portraitGallery .marinerPoster'),first);
    const tile=r.pictures.find(q=>q.key===person.key&&q.kind==='shelf');
    eq([rec.sheet,...rec.crop],[tile.sheet,...tile.crop],'名册与全幅采样不一致 '+person.key);
    if(['indigo','tide','wu','mira','remy','fan'].includes(person.key)&&(first||['mira','indigo'].includes(person.key)))await snap('scene-'+person.key);
    await press('ArrowRight');
   }
   eq(await p.locator('.modal-portrait h2').innerText(),people[0].name,'末页没有回到首页');
   for(const person of people.slice().reverse()){
    await press('ArrowLeft');eq(await p.locator('.modal-portrait h2').innerText(),person.name,'向左翻页顺序出错');
   }
   await press('Escape');await top('profile');await press('Escape');await top('captains');
  }
  for(const kind of ['face','shelf','full']){
   const a=r.pictures.filter(q=>q.kind===kind);
   eq(a.length,20,'图像数量 '+kind);
   eq(new Set(a.map(q=>q.sheet+'-'+q.crop.join(','))).size,20,'图像取样有重复 '+kind);
   if(a.every(q=>q.hash))eq(new Set(a.map(q=>q.hash)).size,20,'实际截图完全重复 '+kind);
  }
  eq((await state()).watch,initial.watch,'查看画集改变了测试商会的船长状态');
 }


 try{
  await p.goto(local+'index.html',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!window.__brass);
  assert.equal(await p.evaluate(()=>localStorage.getItem('brasswake.library.3.slot.0')),null);
  const c=opts.sea||opts.artOnly?initial:await port();
  if(!opts.port&&!opts.artOnly)await battle(c);
  if(!opts.port&&!opts.sea&&!opts.ops)await art();
  check(r.private.includes('js')&&r.private.includes('css'),'未同时使用独立脚本和样式');
  check(!r.external.length,'出现非本地请求',r.external);
  check(!r.errors.length,'脚本或资源加载异常',r.errors);
 }catch(e){
  r.failure={phase,message:e.message,stack:e.stack,body:await p.evaluate(()=>document.body.innerText.slice(-740)).catch(()=>null)};
  await snap('failed').catch(()=>{});console.log('BLOCK',size,r.failure.message.slice(0,200),r.failure.body?.slice(-160),r.errors.slice(0,3));
 }finally{
  r.requests=[...new Set(r.requests)];json(size,r);report.runs.push(r);
  console.log('RESULT',size,'clicks',r.hits.length,'issues',r.issues.length,'photos',r.photos.length,'focus leaks',r.focus.filter(v=>v.behind).length,'portraits',r.pictures.length);
  if(r.issues.length)console.log(JSON.stringify(r.issues.slice(0,2)).slice(0,440));
  await ctx.close();
 }
}
try{
 for(const size of opts.sizes){
  await run(size);if(report.runs.at(-1).failure)break;
 }
}finally{await browser.close()}
report.finished=new Date().toISOString();const after=inputs();
report.changed=watchFiles.filter(k=>report.inputs[k]!==after[k]);
json('results',report);
console.log('build',report.bundle.js.hash.slice(0,12),report.bundle.css.hash.slice(0,12),'changed',report.changed);
if(report.changed.length||report.runs.some(x=>x.failure||x.issues.length))process.exitCode=1;
