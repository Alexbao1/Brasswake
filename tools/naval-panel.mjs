// Reuse harbour's independent scene and RAF/GPU probes read-only. All
// outputs below go to a new b15 folder. No build or user profile is used.
// node tools/naval-panel.mjs new-directory [seconds] [prior|current] [source-directory] [--verify]
import assert from 'node:assert/strict';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,extname,basename,sep,dirname} from 'node:path';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {groupSpec} from '../qa/harbour/perf/cases.mjs';
const [out,time='16',probe='current',previous]=process.argv.slice(2);
for(const k of [out,previous].filter(Boolean))assert.match(k,/^[a-z0-9_-]+$/i);
assert.ok(out&&Number.isFinite(+time)&&+time>=2&&+time<=120);
const root=resolve('.'),dir=resolve('qa/b15',out),home='https://brasswake.example/';
mkdirSync(dir);
const save=(path,body)=>writeFileSync(resolve(dir,path),body,{flag:'wx'});
const input=resolve('src/ui/helmUI.js');
const bytes=readFileSync(input);
save('panel-source.txt',bytes);
const hash=b=>createHash('sha256').update(b).digest('hex').slice(0,16);
const old=previous?readFileSync(resolve('qa/b15',previous,'panel-source.txt'),'utf8'):'';
const verify=process.argv.includes('--verify');
if(verify)assert.ok(old,'Pass a snapshot directory for --verify');
const res=await build({entryPoints:['qa/harbour/perf/measure.mjs'],outfile:resolve(dir,'sample.js'),bundle:true,
 write:false,minify:true,legalComments:'none',target:'chrome110',format:'iife',globalName:'measure',
 external:['../assets/brass-*.svg'],define:{__DEV__:'true'},charset:'utf8',
 plugins:[{name:'private-hud-sample',setup(router){
  router.onLoad({filter:/\.png$/i},f=>({contents:'export default '+JSON.stringify('assets/'+basename(f.path)),loader:'js'}));
  router.onResolve({filter:/^before-panel$/},()=>({path:'prior',namespace:'prior'}));
  router.onLoad({filter:/.*/,namespace:'prior'},()=>({contents:old,resolveDir:dirname(input),loader:'js'}));
  router.onLoad({filter:/[\\/]measure\.mjs$/},f=>{
   const orig=readFileSync(f.path,'utf8'),mark='let item;';
   assert.equal(orig.split(mark).length,2);
   const header="import {instrumentPanel} from '../../../tools/naval-panel-hooks.js';\n"+
    (old?"import {updateHUD} from 'before-panel';window.__oldPanel=updateHUD;\n":'')+
    (verify?"import {comparePanels,stillPanel,panelPixels} from '../../../tools/naval-panel-check.js';window.__compare=comparePanels;window.__still=stillPanel;window.__pixels=panelPixels;\n":'');
   return {contents:header+orig.replace(mark,mark+' if(arm)instrumentPanel(d,minimap,()=>item,probe);'),loader:'js'};
  });
 }}],loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
const files=new Map(res.outputFiles.map(f=>['game/brasswake'+extname(f.path),f.contents]));
const contentTypes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml',
 '.webp':'image/webp','.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.wav':'audio/wav'};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--no-first-run',
 '--disable-background-networking','--disable-component-update','--autoplay-policy=no-user-gesture-required']});
const system=()=>os.cpus().reduce((a,{times})=>a+times.user+times.nice+times.sys+times.irq,0);
const pct=(list,p)=>list.length?+list.slice().sort((a,b)=>a-b)[Math.ceil(list.length*p)-1].toFixed(3):null;
function digest(rows){
 const grouped={};
 rows.forEach((q,i)=>{
  if(!q.treatment||i<3||!rows[i+3]||rows.slice(i-2,i).some(p=>p.treatment)||rows.slice(i+1,i+3).some(p=>p.treatment))return;
  (grouped[q.treatment]??=[]).push({...q,after2:rows[i+2].dt,wall2:rows[i+2].wall});
 });
 return Object.fromEntries(Object.entries(grouped).map(([name,rr])=>{
  const field=k=>rr.map(q=>q[k]).filter(Number.isFinite);
  const percentiles=k=>[.5,.95,.99].map(p=>pct(field(k),p));
  const avg=k=>+(field(k).reduce((a,b)=>a+b,0)/rr.length).toFixed(2);
  return [name,{n:rr.length,js:percentiles('js'),jsMean:avg('js'),cpu:percentiles('cpu'),after2:percentiles('after2'),wall2:percentiles('wall2'),
    slow2:field('after2').filter(dt=>dt>16.7).length,writes:avg('writes'),same:avg('same'),diff:avg('diff'),
    mutations:avg('changes'),replaced:avg('children'),created:avg('created')}];
 }));
}
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080},serviceWorkers:'block'}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 await p.route('**/*',route=>{
  const url=route.request().url();
  if(!url.startsWith(home))return route.abort();
  const path=decodeURIComponent(new URL(url).pathname.slice(1)),file=resolve(root,path);
  if(!file.startsWith(root+sep))return route.abort();
  try{return route.fulfill({contentType:contentTypes[extname(file)],headers:{'Cross-Origin-Opener-Policy':'same-origin',
   'Cross-Origin-Embedder-Policy':'require-corp'},body:Buffer.from(files.get(path)??readFileSync(file))})}
  catch(e){errors.push(String(e));return route.abort()}
 });
 await p.goto(home+'index.html');
 const proc=await browser.newBrowserCDPSession(),page=await p.context().newCDPSession(p);
 await page.send('Performance.enable');
 const snap=async()=>({workers:(await proc.send('SystemInfo.getProcessInfo')).processInfo,
  page:Object.fromEntries((await page.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value])),
  busy:system(),wall:performance.now()});
 let first,last;
 await p.exposeFunction('metricsStart',async()=>{first=await snap()});
 await p.exposeFunction('metricsEnd',async()=>{last=await snap()});
 const source=groupSpec(),profile=await p.evaluate(args=>measure.bench(args),
  {scene:'barrage',probe,source,quality:2,seconds:+time,gpuPeriod:5,warmup:2,rate:1});
 const elapsed=(last.wall-first.wall)*.001,delta=last.workers.reduce((a,v)=>{
  const old=first.workers.find(q=>q.id===v.id);
  return a+(old?v.cpuTime-old.cpuTime:0);
 },0);
 const others=((last.busy-first.busy)*.001-delta)/elapsed;
 const change=Object.fromEntries(['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','TaskDuration','ScriptDuration'].map(k=>[k,last.page[k]-first.page[k]]));
 const {rows}=profile,stats={probe,verify,elapsed,hostCores:os.cpus().length,externalBusy:+others.toFixed(2),
  browserBusy:+(delta/elapsed).toFixed(2),source:hash(bytes),prior:old?hash(old):null,script:hash(files.get('game/brasswake.js')),
  frames:rows.length,guns:rows.reduce((a,r)=>a+(r.guns||0),0),slow:rows.filter(r=>r.dt>16.7).length,
  panel2:rows.filter((r,i)=>r.dt>16.7&&rows[i-2]?.treatment).length,
  dt:[.5,.95,.99].map(q=>pct(rows.map(r=>r.dt).filter(Number.isFinite),q)),change,groups:digest(rows)};
 save('summary.json',JSON.stringify(stats,null,2));
 save('run.json',JSON.stringify({stats,version:browser.version(),errors,source,...profile}));
 console.log(JSON.stringify(stats));
 assert.deepEqual(errors,[]);
 assert.equal(profile.begin.ships,22);assert.equal(profile.begin.time,43);
 assert.equal(profile.begin.mode,'tactical');assert.ok(profile.end.time>=42.85+Number(time));
 assert.ok(!profile.errors.graphics&&!profile.errors.battleFinished);
 assert.ok(rows.length>50);
 for(const name of probe.split('+'))assert.ok(stats.groups[name]?.n>0,'No samples for '+name);
 if(verify){
  const result=await p.evaluate(()=>window.__compare());
  // Keep the finished scene reveal (#wash) transparent. Globally removing
  // animations would put its opaque initial frame back above the HUD.
  await p.addStyleTag({content:'.fightHud *,.fightHud *:before,.fightHud *:after { animation: none !important; transition: none !important }'});
  result.images={};
  // Prime the compositor once after the measurement wrappers detach.
  // Capture that reference too, so that repeated-run variation is visible.
  await p.evaluate(()=>window.__still('prior'));
  const firstFrame=await p.screenshot({type:'png'});
  result.warmHash=hash(firstFrame);save('warm.png',firstFrame);
  let prior,layout;
  const bitmaps={warm:firstFrame.toString('base64')};
  for(const name of ['prior','current','repeat']){
   const {tick,geometry}=await p.evaluate(v=>window.__still(v),name==='repeat'?'prior':name);
   if(layout)assert.deepEqual(geometry,layout,'Layout moved on '+name);else layout=geometry;
   const png=await p.screenshot({type:'png'});
   save(name+'.png',png);
   bitmaps[name]=png.toString('base64');
   if(name==='repeat')result.repeatable=prior.equals(png);
   else if(prior)result.identical=prior.equals(png);else prior=png;
   result.images[name]={tick,length:png.length,hash:hash(png)};
  }
  result.geometry=layout.length;
  result.pixels=await p.evaluate(bits=>window.__pixels(bits),bitmaps);
  save('verify.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
  assert.deepEqual(result.errors,[]);
  assert.equal(result.states,result.comparisons*2);
  assert.ok(result.stable>0&&result.mini&&result.aux&&result.dual);
  assert.equal(result.images.current.tick,result.images.prior.tick);
  assert.ok(result.images.current.length>100000,'No scene underneath HUD');
  // Keep exact DOM, every element's rectangle, map and state checks
  // above. The screenshot oracle only accepts tiny raster-level changes:
  // each changed channel is within 3/255, RMS <= 0.1 grey levels.
  for(const q of Object.values(result.pixels)){
   assert.equal(q.above,0);
   assert.ok(q.rms<=.1);
  }
  assert.deepEqual(errors,[]);
 }
 await page.detach();await proc.detach();await p.close();
}finally{await browser.close()}
