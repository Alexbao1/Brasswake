// Run the actual game, UI and model on a fresh virtual desktop origin. This
// uses the same asset paths as the Windows host, but never plays to speakers,
// modifies real saves, writes game/ or dist/, or makes an internet request.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {wave} from './audio-wave.mjs';
const root=resolve('.'),home='https://brasswake.example/',out=resolve('qa/audio');
mkdirSync(out,{recursive:true});
const bundle=await build({stdin:{contents:`import './src/main.js';
 import {voiceLine} from './src/ui/voice.js';
 import {alongside} from './src/game/pilotage.js';
 window.soundQA={voiceLine,alongside};`,resolveDir:root},outfile:'qa/audio/debug.js',
 write:false,bundle:true,platform:'browser',format:'iife',target:'chrome110',minify:true,
 external:['../assets/brass-*.svg'],define:{__DEV__:'true'},charset:'utf8',
 loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
const files=new Map(bundle.outputFiles.map(f=>['game/brasswake'+extname(f.path),f.contents]));
const types={'.css':'text/css','.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml',
 '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.wav':'audio/wav','.woff2':'font/woff2','.json':'application/json'};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio',
 '--disable-background-networking','--disable-component-update','--no-first-run','--enable-webgl',
 '--ignore-gpu-blocklist','--enable-gpu','--autoplay-policy=no-user-gesture-required']});
const p=await browser.newPage({viewport:{width:1366,height:768}});
const result={errors:[],states:[],bankLoads:0};
p.on('pageerror',e=>result.errors.push(e.stack?.slice(0,600)));
p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,380))});
await p.route('**/*',route=>{
 const url=route.request().url();
 if(!url.startsWith(home))return route.abort();
 const path=decodeURIComponent(new URL(url).pathname.slice(1)),file=resolve(root,path);
 if(!file.startsWith(root+sep))return route.abort();
 try{
  const body=Buffer.from(files.get(path)??readFileSync(file));
  if(path.endsWith('nautical-v1.wav'))result.bankLoads++;
  return route.fulfill({contentType:types[extname(file)]||'application/octet-stream',body});
 }catch(e){result.errors.push(e.message);return route.abort()}
});
async function state(label){
 const s=await p.evaluate(label=>{
  const a=window.__brass,v=a.nav,o=a.audio,n=v?.n;
  return {label,page:a.page,mode:o.mode,panel:v?.panel,modal:a.modal?.kind,ship:v?.lead.drive,
   motor:!!o.motor,gear:n?.gear,speed:v?.lead.speed,warp:v?.lead.warp||0,paused:v?.paused,
   rate:v?.rate,anchor:n?.anchor,lines:n?.lines,job:n?.job?.kind,port:o.bed?.port,
   talking:o.spoken?.slice(0,78),voice:o.gains?.voice,graphicsError:!!a.graphicsError};
 },label);
 result.states.push(s);console.log(label,JSON.stringify(s));return s;
}
const key=k=>p.keyboard.press(k);
const settle=()=>p.evaluate(()=>{
 const v=__brass.nav;
 for(let i=0;i<100&&(v.n.job||['weigh','drop'].includes(v.n.anchor));i++)v.convoy.advance(.1,1,0);
 v.frame(.001);
});
try{
 await p.goto(home+'index.html');
 await p.evaluate(()=>{
  const a=window.__brass,o=a.audio;
  window.logSound=[];
  const connect=o.connect.bind(o),emit=o.emit.bind(o),speak=o.speak.bind(o);
  o.connect=c=>{
   window.testSink=c.createMediaStreamDestination();
   return connect(c,testSink);
  };
  o.emit=(name,...args)=>{
   const source=emit(name,...args);
   if(source)logSound.push({kind:'sound',clip:typeof name==='string'?name:'speech',scope:source.scope,at:+o.ctx.currentTime.toFixed(3)});
   return source;
  };
  o.speak=(text,opts)=>{
   const ok=speak(text,opts);
   if(ok)logSound.push({kind:'speaker',key:opts.key,id:opts.speaker,mood:opts.mood,sample:text.slice(0,24)});
   return ok;
  };
  Date.now=()=>42;
 });
 assert.equal((await state('title')).mode,'home');
 await p.locator('[data-act="quick"]:visible').first().click({timeout:24000});
 await p.waitForSelector('#voyage',{timeout:24000});
 result.bank=await p.evaluate(()=>__brass.audio.ready);
 assert.equal(result.bank,true);
 let s=await state('quick');
 assert.equal(s.mode,'ocean');assert.equal(s.ship,'sail');assert.equal(s.anchor,'down');
 await key('l');s=await state('notebook');assert.equal(s.modal,'journey');assert.match(s.talking,/xiaoman/);
 await p.locator('[data-act="journey:ask:chat"]').click();
 s=await state('memory');assert.match(s.talking,/xiaoman\|mate-chat/);
 await p.evaluate(()=>__brass.renderModal());
 await key('l');
 await key('i');await key('i');
 await key('u');assert.equal((await state('anchored')).warp,0);
 await key('z');await settle();assert.equal((await state('weighed')).anchor,'up');
 await p.evaluate(()=>{__brass.nav.rate=4});
 await key('u');s=await state('towing');
 assert.ok(s.warp>0);assert.equal(s.rate,1);
 await key('u');assert.equal((await state('cancel-U')).warp,0);
 await key('u');await key('a');assert.equal((await state('cancel-A')).warp,0);
 await key('u');await key('w');s=await state('cancel-W');assert.equal(s.warp,0);assert.equal(s.gear,1);
 await key('s');await key('x');assert.equal((await state('furled')).gear,0);
 await p.evaluate(()=>{
  const v=__brass.nav;
  v.talk={i:1,move:'right',at:72,urgent:true,side:'右舷'};
  v.talkUntil=v.clock+5;v.placeCall();v.placeCall();
 });
 await state('wing');
 await p.evaluate(()=>{
  const v=__brass.nav;
  v.talk=null;v.placeCall();v.resetInput();
  Object.assign(v.lead,soundQA.alongside(0,v.convoy.info[0]),{speed:0,shaft:0,rudder:0});
 });
 await key('z');await settle();assert.equal((await state('dropped')).anchor,'down');
 await key('f');assert.equal((await state('tying')).job,'lines');
 await settle();s=await state('moored');assert.equal(s.mode,'port');assert.equal(s.motor,false);
 assert.equal(await p.evaluate(()=>__brass.c.cruise.lines),true);
 await p.evaluate(()=>{const a=__brass;a.show('officers',{id:a.c.fleet[1]})});
 s=await state('captain');assert.match(s.talking,/staff-/);
 await p.evaluate(()=>{const a=__brass;a.show('profile',{key:'yan',id:a.c.fleet[1]});a.renderModal();a.renderModal()});
 assert.match((await state('profile')).talking,/captain-yan/);
 await p.evaluate(()=>__brass.show('options'));
 assert.equal((await state('silent-modal')).talking,undefined);
 await p.locator('[data-input="opts:voice"]').fill('0');
 await p.evaluate(()=>__brass.back());
 s=await state('voice-off');assert.equal(s.voice,0);assert.equal(s.talking,undefined);
 await p.evaluate(()=>__brass.show('options'));
 await p.locator('[data-input="opts:voice"]').fill('0.65');
 await p.evaluate(()=>{const a=__brass;a.go('cut')});
 assert.equal((await state('narration')).mode,'story');
 await key('Space');await key('Space');
 s=await state('story');assert.match(s.talking,/cut-burial-2/);
 await p.locator('[data-act="read:999"]').click();
 assert.equal((await state('skip')).talking,undefined);
 await p.evaluate(()=>{
  const a=__brass;a.go('port');
  const layer=document.createElement('div');
  layer.innerHTML='<p hidden data-speaker="lin" data-voice-key="hidden">##</p><p data-speaker="xiaoman" data-voice-key="tutorial-stage" data-mood="playful">账簿收好了。准备起锚！</p>';
  a.screen.append(layer);
  soundQA.voiceLine(a,layer);soundQA.voiceLine(a,layer);
 });
 assert.match((await state('visible-lesson')).talking,/xiaoman/);
 await p.evaluate(()=>__brass.go('home'));
 s=await state('home');assert.equal(s.mode,'home');assert.equal(s.talking,undefined);
 assert.equal(result.bankLoads,1);
 // Record a live, unmodified Command event loop, including game music, UI
 // voices and the actual renderer. The custom deployment shortens the wait.
 await p.evaluate(()=>{
  const a=__brass,still={h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,fireAtWill:true,autoOrders:false};
  a.launch({id:'sound-check',name:'炮声试航',rules:7,friends:['kite','swift'],enemies:['regent','swift'],reefs:[],wind:.18,deployment:[
   {...still,x:0,z:127},{...still,x:-118,z:103},{...still,x:-81,z:-154},{...still,x:75,z:-203}
  ]});
  const rec=window.rec=new MediaRecorder(testSink.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});
  window.recStart=a.audio.ctx.currentTime;
  window.parts=[];rec.ondataavailable=e=>parts.push(e.data);rec.start();
  a.d.rate=1;
 });
 await key('Space');
 await p.waitForFunction(()=>__brass.d.w.time>1.75&&__brass.audio.ctx.currentTime-recStart>3.7,null,{timeout:20000});
 const take=await p.evaluate(async()=>{
  await new Promise(resolve=>{rec.onstop=resolve;rec.stop()});
  const c=__brass.audio.ctx;
  const webm=await new Blob(parts).arrayBuffer();
  const data=await c.decodeAudioData(webm.slice(0));
  let peak=0,meanPower=0,clipped=0;
  for(let i=0;i<data.numberOfChannels;i++)for(const v of data.getChannelData(i)){
   const a=Math.abs(v);if(a>=1)clipped++;
   peak=Math.max(peak,a);meanPower+=v*v;
  }
  let str='';for(const n of new Uint8Array(webm))str+=String.fromCharCode(n);
  const pcm=Array.from({length:data.numberOfChannels},(_,i)=>{
   let s='';for(const n of new Uint8Array(data.getChannelData(i).buffer))s+=String.fromCharCode(n);
   return btoa(s);
  });
  return {webm:btoa(str),pcm,rate:data.sampleRate,levels:{duration:data.duration,peak,clipped,
   rms:Math.sqrt(meanPower/(data.numberOfChannels*data.length)),simulated:__brass.d.w.time}};
 });
 result.battle=take.levels;
 writeFileSync(resolve(out,'game-battle.webm'),Buffer.from(take.webm,'base64'));
 const capture=take.pcm.map(s=>new Float32Array(Uint8Array.from(Buffer.from(s,'base64')).buffer));
 writeFileSync(resolve(out,'game-battle.wav'),wave(capture,take.rate));
 assert.equal((await state('battle')).mode,'battle');
 assert.ok(result.battle.peak>.15&&result.battle.rms>.01);
 assert.equal(result.battle.clipped,0);
 result.events=await p.evaluate(()=>logSound);
 const count=name=>result.events.filter(e=>e.clip===name).length;
 for(const name of ['weigh','drop','canvas','lines','horn'])assert.ok(count(name),name);
 assert.ok(result.events.filter(e=>e.scope==='battle'&&e.clip==='gun').length>=2);
 assert.ok(count('hit')>0&&count('splash')>0);
 for(const key of ['captain-yan','tutorial-stage','wing-1-72','mate-start','mate-chat'])assert.equal(result.events.filter(e=>e.key===key).length,1,key);
 assert.ok(!result.states.some(s=>s.graphicsError));
 assert.deepEqual(result.errors,[]);
 console.log('Passed',result.states.length,'real UI transitions and',result.events.length,'sounds / lines');
}finally{
 result.events??=await p.evaluate(()=>window.logSound).catch(()=>[]);
 if(result.errors.length)console.log('errors',result.errors.slice(0,4));
 writeFileSync(resolve(out,'game-audio.json'),JSON.stringify(result,null,2));
 await browser.close();
}
