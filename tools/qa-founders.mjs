// Private smoke test. Bundles to memory and opens only a new, disposable Chrome
// context. The game build, desktop save and browser profile remain untouched.
// node tools/qa-founders.mjs [--sizes=1280x720,1920x1080] [--out=NAME]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {founderPreview} from '../src/game/founder.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const local=pathToFileURL(root).href+'/';
const param=(key,def)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]||def;
const sizes=param('sizes','1280x720,1024x768,1920x1080,2560x1080').split(',');
const out=param('out','latest');
assert.match(out,/^[a-z0-9_-]+$/i);
const dest=join(root,'qa','founders',out);
mkdirSync(dest,{recursive:true});
const hash=buf=>createHash('sha256').update(buf).digest('hex').slice(0,16);
const result=await build({absWorkingDir:root,entryPoints:['src/main.js'],outfile:'qa/founders/private.js',write:false,
 bundle:true,format:'iife',platform:'browser',target:'chrome110',minify:true,charset:'utf8',
 external:['../assets/brass-*.svg'],define:{__DEV__:'true'},legalComments:'inline',
 loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
const privateFiles=new Map();
const report={date:new Date().toISOString(),build:{},runs:[]};
for(const f of result.outputFiles){
 const key=f.path.endsWith('.css')?'css':'js';
 report.build[key]=hash(f.contents);
 privateFiles.set(local+'game/brasswake.'+key,{body:Buffer.from(f.contents),contentType:key==='css'?'text/css':'text/javascript'});
}
assert.equal(privateFiles.size,2);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
report.chrome=browser.version();
async function run(size,quick=false){
 assert.match(size,/^[0-9]+x[0-9]+$/);
 const [width,height]=size.split('x').map(Number);
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',acceptDownloads:false,serviceWorkers:'block'});
 const r={size,quick,errors:[],shots:[],checks:[],portrait:{}};
 report.runs.push(r);
 await ctx.route('**/*',route=>{
  const url=route.request().url(),priv=privateFiles.get(url);
  if(priv)return route.fulfill(priv);
  if(url.startsWith(local)||/^(?:blob|data|about):/.test(url))return route.continue();
  r.errors.push('Network '+url.slice(0,120));
  return route.abort();
 });
 const p=await ctx.newPage();
 p.setDefaultTimeout(30000);
 p.on('pageerror',e=>r.errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('实舰肖像绘制失败'))r.errors.push(m.text().slice(0,300))});
 const click=id=>p.locator('[data-act="'+id+'"]').click();
 const portrait=async label=>{
  await p.waitForFunction(()=>!document.querySelector('.creation img[data-print]')&&document.querySelector('.starterHero img')?.src.startsWith('data:image/'));
  const src=await p.locator('.starterHero img').getAttribute('src');
  return r.portrait[label]=hash(src);
 };
 const shot=async label=>{
  await portrait(label);
  await p.evaluate(()=>document.fonts.ready);
  const filename=size+'-'+label+'.png';
  await p.screenshot({path:join(dest,filename),animations:'disabled'});
  r.shots.push(filename);
  const check=await p.evaluate(()=>{
   const root=document.querySelector('.creation');
   const clipped=[],blocked=[];
   const buttons=[...root.querySelectorAll('input,button')];
   for(const el of buttons){
    const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
    if(b.left<-.1||b.top<-.1||b.right>innerWidth+.1||b.bottom>innerHeight+.1||!el.contains(document.elementFromPoint(x,y)))blocked.push(el.dataset.act||el.id);
   }
   const nodes=[...root.querySelectorAll('.charterHeading,.startStory,.charterActions,.charterBody,.charterSheet,.starterChoice,.startBench,button,small,b,strong,label,.founderName,.candidateName,.partner,.charterTip,.candidateStats,.newField')];
   for(const el of nodes){
    if(!el.clientWidth)continue;
    if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)clipped.push([el.dataset.act||el.className||el.tagName,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
   }
   const area=document.querySelector('.starterHero').getBoundingClientRect();
   const subtitle=document.querySelector('.candidateName small');
   if(!subtitle.textContent.includes('型 · ')||subtitle.textContent.includes('级'))clipped.push(['type',subtitle.textContent]);
   // The portrait has transparent sky and is centred with object-fit:contain.
   // Check actual occupied pixels beneath the subtitle at every UI scale.
   const img=document.querySelector('.starterHero img'),b=subtitle.getBoundingClientRect();
   const z=Math.min(area.width/img.naturalWidth,area.height/img.naturalHeight);
   const x=area.left+(area.width-img.naturalWidth*z)*.5;
   const y=area.top+(area.height-img.naturalHeight*z)*.5;
   const w=Math.ceil((b.right-x)/z),h=Math.ceil((b.bottom-y)/z);
   if(w>0&&h>0){
    const layer=document.createElement('canvas');
    layer.width=w;layer.height=h;
    const ctx=layer.getContext('2d');
    ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,w,h).data;
    let overlap=0;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]>128)overlap++;
    if(overlap)clipped.push(['title on sail',overlap]);
   }
   return {screen:buttons.length,blocked,clipped,pictureHeight:Math.round(area.height),title:root.querySelector('.founderName').textContent,purse:root.querySelector('.departurePurse').textContent};
  });
  r.checks.push({label,...check});
  console.log(size,label,JSON.stringify(check));
 };
 try{
  await p.goto(local+'index.html',{waitUntil:'domcontentloaded'});
  if(quick){
   await click('quick');
   await p.waitForFunction(()=>window.__brass.c?.cruise?.underway);
   r.ships=await p.evaluate(()=>window.__brass.c.ships.map(v=>[v.id,v.type,v.name,v.mount,v.drivetrain,v.fit[1]]));
   assert.deepEqual(r.ships.map(([id,type])=>[id,type]),[[1,'kite'],[4,'swift']]);
   assert.equal(r.ships[1][3],1);
   assert.ok(r.ships.every(s=>s[4]==='sail'&&s[5]===0));
   await p.waitForSelector('#voyage');
   await p.evaluate(()=>document.fonts.ready);
   await p.waitForTimeout(520);
   const file=size+'-quick.png';
   await p.screenshot({path:join(dest,file),animations:'disabled'});r.shots.push(file);
   r.crew=await p.evaluate(()=>window.__brass.c.watch.posts);
   assert.equal(r.crew[4]?.captain,'maeve');assert.equal(r.crew[2],undefined);
   console.log('quick',r.ships);
   return;
  }
  await click('new');
  await shot('hull');
  const thumbnails=await p.locator('.creation img.shipPic').evaluateAll(imgs=>imgs.map(i=>i.src));
  assert.equal(thumbnails.length,6);
  assert.ok(thumbnails.every(src=>src.startsWith('data:image/webp')));
  assert.equal(new Set(thumbnails).size,5,'Four sail flagship models and one working tender');
  const scales=await p.locator('.hullPrint').evaluateAll(nodes=>nodes.map(n=>({
   metres:parseFloat(n.querySelector('small').textContent),px:parseFloat(getComputedStyle(n,'::before').width)
  })));
  assert.equal(scales.length,4);
  const scale=scales[0].px/scales[0].metres;
  assert.ok(scale>0&&scales.every(({px,metres})=>Math.abs(px-scale*metres)<.15));
  r.scales=scales;
  await click('lead:swift');
  await shot('swift');
  assert.notEqual(r.portrait.swift,r.portrait.hull);
  await click('lead:freight');
  await shot('freight');
  assert.notEqual(r.portrait.freight,r.portrait.hull);
  await click('lead:winch');
  await shot('winch');
  assert.notEqual(r.portrait.winch,r.portrait.freight);
  await click('founder:name');
  assert.notEqual(await p.locator('#captainName').inputValue(),'');
  await p.locator('#captainName').fill('拾潮');
  assert.equal(await p.locator('[data-tender="4"]').textContent(),'拾潮艇');
  await p.locator('#captainName').fill('不归海岸的第七枚鲸尾铜锚');
  await p.locator('#companyName').fill('汐与浪 <&> 商会');
  await click('founder:page:keel');
  await click('founder:tune:2');
  await shot('keel');
  await click('founder:page:colors');
  await click('founder:paint:4');
  await portrait('paint');
  await click('founder:flag:3');
  await shot('colors');
  assert.notEqual(r.portrait.colors,r.portrait.paint);
  await click('founder:page:parts');
  await click('founder:part:1');
  await click('founder:part:1');
  assert.equal(await p.locator('[data-act="founder:part:1"]').getAttribute('aria-pressed'),'false');
  for(const key of [1,2,0])await click('founder:part:'+key);
  await click('startMode:free');
  await shot('parts');
  assert.equal(await p.locator('#companyName').inputValue(),'汐与浪 <&> 商会');
  assert.equal(await p.locator('[data-act="startMode:free"]').evaluate(el=>el===document.activeElement),true);
  const setup=await p.evaluate(()=>{const a=window.__brass;return {seed:a.founder.seed,o:{...a.founder,lead:a.startType,name:a.name},free:a.free}});
  const expected=founderPreview(setup.seed,setup.o,setup.free);
  await click('start:port');
  await p.waitForFunction(()=>window.__brass.page==='port'&&window.__brass.c&&window.__brass.modal?.kind==='officers');
  r.transfer=await p.evaluate(()=>{const c=window.__brass.c;return {seed:c.birthSeed,company:c.company,ships:c.ships.map(v=>({id:v.id,type:v.type,drive:v.drivetrain,paint:v.paint,name:v.name,mount:v.mount,fits:v.fit,keel:v.keel})),credits:c.credits,steel:c.steel,free:c.bonus}});
  assert.equal(r.transfer.seed,setup.seed);
  assert.equal(r.transfer.company,'汐与浪 <&> 商会');
  assert.equal(r.transfer.free,true);
  assert.equal(r.transfer.credits,expected.funds.credits);
  assert.equal(r.transfer.steel,expected.funds.steel);
  assert.deepEqual(r.transfer.ships,[expected.flagship,expected.tender].map(v=>({id:v.id,type:v.type,drive:v.drivetrain,paint:v.paint,name:v.name,mount:v.mount,fits:v.fit,keel:v.keel})));
 }catch(e){
  r.errors.push(e.message);
  await p.screenshot({path:join(dest,size+'-'+(quick?'quick-':'')+'failure.png'),timeout:5000}).catch(()=>{});
  console.error('FAIL',size,e.message.slice(0,700),r.errors.slice(0,3));
 }finally{
  await ctx.close();
 }
}
try{
 for(const size of sizes)await run(size);
 await run(sizes[0],true);
}finally{
 await browser.close();
 writeFileSync(join(dest,'report.json'),JSON.stringify(report,null,2)+'\n');
}
const failed=report.runs.filter(r=>r.errors.length||r.checks.some(c=>c.blocked.length||c.clipped.length));
assert.deepEqual(failed.map(r=>[r.size,r.quick,r.errors[0]]),[]);
console.log('Passed',report.runs.length,'independent openings');
