import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wave} from '../tools/audio-wave.mjs';
import {bankUrl,instruments,clipFrames,soundPCM,soundRate} from '../src/view/soundBank.js';
import {phrase,voiceOf,syllablePCM} from '../src/view/syllables.js';
import {battleSound,SoundBudget} from '../src/view/battleMix.js';
import {Orchestra} from '../src/view/audio.js';
import {weatherEar,thunderPCM,thunderRate,rainPCM,rainRate} from '../src/view/squallSound.js';
import {CAPTAINS} from '../src/game/captains.js';

test('全套原生音源的长度、峰值、淡出和随包 WAV 一致',()=>{
 const data=new Float32Array(instruments.reduce((n,k)=>n+clipFrames(k),0));
 let offset=0;
 for(const k of instruments){
  const pcm=soundPCM(k);
  assert.equal(pcm.length,clipFrames(k),k);
  assert.ok(pcm.every(Number.isFinite),k);
  const peak=pcm.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
  assert.ok(Math.abs(peak-.89)<1e-5,k);
  assert.equal(Math.abs(pcm.at(-1)),0,k);
  data.set(pcm,offset);offset+=pcm.length;
 }
 const baked=readFileSync(new URL('../'+bankUrl,import.meta.url));
 assert.ok(wave([data],soundRate).equals(baked),'音源有变化，请运行 node tools/bake-sounds.mjs 重新生成素材');
 assert.equal(soundPCM('__proto__'),null);
});
test('齐射预令无声，开火、爆炸、命中、跳弹和落水分别触发',()=>{
 const types={gun:'shot',hit:'hit',detonate:'big',mine:'big',down:'big',glance:'ricochet',crash:'collision',splash:'splash'};
 for(const [kind,cue] of Object.entries(types))assert.equal(battleSound({kind}).cue,cue);
 assert.equal(battleSound({kind:'volley'}),null);
});
test('跟随镜头横向声像，远处保留舰炮，旗舰保留近场声',()=>{
 const event={kind:'gun',owner:3,x:201,z:0};
 const view={center:{x:0,z:0},distance:1500,yaw:Math.PI/2};
 const local=battleSound(event,view,2);
 const right=battleSound(event,{...view,yaw:-Math.PI/2},2);
 assert.ok(local.pan>0&&right.pan<0);
 const remote=battleSound({...event,x:1134},view,2);
 const flag=battleSound({...event,x:1134},view,3);
 assert.equal(remote.far,true);assert.ok(remote.gain>=.34&&local.gain>remote.gain);
 assert.equal(flag.far,false);assert.ok(flag.gain>.89);
});
test('多门炮仅合并同船近同时开火，密集齐射仍有旗舰通道',()=>{
 const budget=new SoundBudget();
 const fire=(owner,t)=>{const e={kind:'gun',owner};return budget.take(battleSound(e,{},7),e,t)};
 assert.ok(fire(0,0));assert.equal(fire(0,.04),null);assert.ok(fire(1,.04));
 for(let i=2;i<5;i++)assert.ok(fire(i,.041));
 assert.equal(fire(6,.05),null);assert.ok(fire(7,.05));assert.equal(fire(7,.056),null);
 assert.ok(fire(6,.32));budget.clear();assert.ok(fire(6,.32));
});
test('全部船长和剧情人物的名字、编号对应同一音色',()=>{
 const pack=JSON.parse(readFileSync(new URL('../src/story/lowtide.json',import.meta.url)));
 for(const p of [...Object.entries(pack.cast).map(([key,p])=>({...p,key})),...Object.values(CAPTAINS),{key:'xiaoman',name:'方小满'}]){
  assert.equal(voiceOf(p.key).id,voiceOf(p.name).id,p.name);
 }
 assert.ok(voiceOf('xiaoman').pitch>voiceOf('yan').pitch);
});
test('标点改变停顿和尾音，情绪能改变语速，文本很长也能及时收尾',()=>{
 const read=(text,mood)=>phrase(text,{speaker:'xiaoman',mood});
 const a=read('转舵'),b=read('转，舵？'),c=read('转舵！');
 assert.ok(a.units[1].at+.055<b.units[1].at);
 assert.ok(b.units.at(-1).bend>0&&c.units.at(-1).bend<0);
 assert.ok(read('全船听令','urgent').duration<read('全船听令','soft').duration);
 assert.deepEqual(read('喂','constructor'),read('喂','calm'));
 assert.equal(read('……').units.length,0);
 const long=read('一句句长台词，慢慢说。'.repeat(99),'sad');
 assert.ok(long.units.length<=58&&long.duration<7);
 const pcm=syllablePCM(long);
 assert.ok(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
 assert.deepEqual(pcm,syllablePCM(long));
 assert.notDeepEqual(syllablePCM(read('好的')),syllablePCM(phrase('好的',{speaker:'yan'})));
});
test('教学提示结束只撤自己的台词，后来的僚舰仍能说完',()=>{
 const o=new Orchestra();
 o.spoken='maeve|wing-2-72|前方危险';o.voiceKey='wing-2-72';
 o.stopSpeech('mate-start');assert.equal(o.voiceKey,'wing-2-72');
 assert.match(o.spoken,/前方危险/);
 o.stopSpeech('wing-2-72');assert.equal(o.spoken,null);
 o.voiceKey='mate-stop';o.stopSpeech();assert.equal(o.voiceKey,null);
});
test('音频尚未解锁、静音或禁用人物时不影响游戏逻辑',()=>{
 const o=new Orchestra({mute:true});
 o.unlock();o.update({voice:0});o.tick();o.scene('ocean');o.machinery({drive:'sail'},{drive:'sail'});
 o.play('horn');o.battleEvent({kind:'gun',owner:0},{},0);
 assert.equal(o.speak('起锚！',{speaker:'xiaoman'}),false);
 assert.equal(o.voices.size,0);assert.equal(o.gains.voice,0);
 assert.equal(o.ctx,undefined);
});

test('旧设置把人声调到最大也不创建合成语音，船号和环境音仍可混音',()=>{
 const o=new Orchestra({voice:1});
 o.update({voice:1,sfx:.75,ambience:.68});
 assert.equal(o.gains.voice,0);
 assert.ok(o.gains.sfx>0&&o.gains.ambience>0);
 o.ctx={createBuffer(){throw Error('unexpected voice synthesis')}};
 for(const speaker of ['xiaoman','wing','maeve','林见潮']){
  assert.equal(o.speak('船头有东西！',{speaker}),false);
 }
 assert.equal(o.voices.size,0);
});

test('看云绕雨 · 声源随观察朝向换边，雾墙无雷无雨，收帆可减小索具声',()=>{
 const wind={kind:'wind',bearing:Math.PI/2,spread:.33,range:4300,strength:0,time:75,wind:-Math.PI/2};
 const hear=(values={},heading=0,canvas=1)=>weatherEar({...wind,...values},heading,true,canvas,3);
 assert.equal(hear({range:5000}).kind,'');
 assert.equal(hear({range:Infinity}).kind,'');
 const distant=hear(),toward=hear({range:310}),inside={range:-320,strength:1},near=hear(inside);
 assert.ok(distant.pan>.55&&hear({},Math.PI).pan<-.55);
 assert.ok(hear({spread:1.5}).pan<distant.pan);
 assert.equal(distant.rain,0);
 assert.ok(distant.thunder>0&&distant.thunder<toward.thunder&&toward.thunder<near.thunder);
 assert.ok(toward.rain>0&&toward.rain<near.rain&&near.wind>toward.wind);
 assert.ok(near.rig>.6&&hear(inside,0,0).rig===0);
 assert.deepEqual(near,hear({...inside,time:175000}));
 const fog=hear({...inside,kind:'fog'});
 assert.ok(fog.veil>.9&&fog.thunder===0&&fog.rain===0&&fog.rig===0);
});

test('滚雷有低频长尾，左右舷雨点独立且循环没有静音缝',()=>{
 const thunder=thunderPCM(),rain=rainPCM(0),other=rainPCM(1);
 const energy=a=>a.reduce((s,x)=>s+x*x,0)/a.length;
 const brightness=a=>energy(a.subarray(1).map((x,i)=>x-a[i]))/energy(a);
 assert.ok(thunder.byteLength+rain.byteLength+other.byteLength<900000);
 for(const a of [thunder,rain,other]){
  assert.ok(a.every(v=>Number.isFinite(v)&&Math.abs(v)<.9));
  assert.ok(energy(a)>.001);
 }
 assert.equal(Math.abs(thunder[0]),0);assert.equal(thunder.at(-1),0);
 assert.ok(energy(thunder.subarray(0,thunderRate))>energy(thunder.subarray(-thunderRate))*10);
 assert.ok(brightness(thunder)<.08&&brightness(rain)>1);
 const cross=rain.reduce((s,v,i)=>s+v*other[i],0)/rain.length;
 assert.ok(Math.abs(cross)<Math.sqrt(energy(rain)*energy(other))*.1);
 for(let j=0;j<rain.length;j+=rainRate/10)assert.ok(energy(rain.subarray(j,j+rainRate/10))>.001);
});

// Observe the playback graph without a device or a browser. The real
// Orchestra owns the voices and the real MaritimeBed drives the transitions.
function weatherDesk(){
 const param=()=>({value:0,setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v},cancelScheduledValues(){}});
 const node=()=>({gain:param(),frequency:param(),Q:param(),pan:param(),playbackRate:param(),
  threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),delayTime:param(),
  connect(next){this.destination=next},disconnect(){this.destination=null},
  start(t=0){this.began=t},stop(t){this.stopped=t;this.onended?.()}});
 const ctx={sampleRate:16000,currentTime:0,destination:node(),createBufferSource:node,
  createGain:node,createDynamicsCompressor:node,createWaveShaper:node,createBiquadFilter:node,
  createStereoPanner:node,createOscillator:node,createDelay:node,
  createBuffer(channels,n,hz){
   const data=Array.from({length:channels},()=>new Float32Array(n));
   return {duration:n/hz,getChannelData:i=>data[i],copyToChannel:(a,i)=>data[i].set(a)};
  }};
 const mix=new Orchestra({music:0,sfx:0,ambience:.7});
 mix.connect(ctx);mix.scene('ocean');
 const ship={drive:'sail',h:0,canvas:1,speed:7},s={drive:'sail',speed:12};
 const rain={kind:'wind',bearing:Math.PI/2,spread:.46,range:-240,strength:1,wind:-Math.PI/2};
 const run=(t,bank=rain,ear=0,near=true,paused=false)=>{
  ctx.currentTime=t;
  for(const v of mix.voices)if(v.src.began+v.src.buffer.duration/v.src.playbackRate.value<t)v.src.onended();
  mix.machinery(ship,s,near,paused,{listenerHeading:ear,bank:bank&&{...bank,time:t*256}});
 };
 return {mix,rain,run,storm:mix.bed.squall,ctx};
}

test('雨声回路仅海上启用，切眼位不断声，暂停、静音、雾中和离场均释放',()=>{
 const {mix,storm,run,rain,ctx}=weatherDesk();
 run(0,null);assert.ok(!storm.loop&&!storm.rumble&&!storm.drops);
 const remote={...rain,range:3200,strength:0};
 run(.3,remote);run(2,remote);
 const thunder=storm.roll;
 assert.ok(thunder&&thunder.side.pan.value>0&&!storm.loop);
 assert.equal(thunder.side.destination,mix.ambience);
 run(2.12,remote,Math.PI);assert.ok(thunder.side.pan.value<0);
 run(2.45);
 const loop=storm.loop;assert.ok(loop&&loop.amp.gain.value>0);
 assert.equal(loop.pan.destination,mix.ambience);
 run(2.46,rain,0,false);
 assert.equal(storm.loop,loop);assert.equal(storm.roll,thunder);
 run(2.48,rain,0,false,true);
 assert.ok(!storm.loop&&loop.src.stopped<2.6&&loop.src.destination===null);
 assert.equal(mix.voices.size,0);
 run(2.64);assert.ok(storm.loop&&!storm.roll);
 mix.update({ambience:0});run(2.78);
 assert.ok(!storm.loop&&!storm.roll);
 mix.update({ambience:1});run(3);
 assert.equal(storm.loop.src.buffer,loop.src.buffer);
 mix.update({mute:true});run(3.2);assert.ok(!storm.loop);
 mix.update({mute:false});run(3.4);
 run(3.41,{...rain,kind:'fog'});assert.ok(!storm.loop&&storm.field.veil>0);
 run(3.5);mix.machinery(null);assert.ok(!storm.loop);
 ctx.createStereoPanner=undefined;
 run(3.67);assert.ok(storm.loop&&!storm.loop.pan);
 mix.scene('battle');run(4);assert.ok(!storm.loop);
 mix.scene('port');run(4.3);assert.ok(!storm.loop);
});

test('256 倍时间和来回换视角不加速雷声与索具，三分钟内没有声音堆积',()=>{
 const {mix,storm,run,rain}=weatherDesk();
 const rolls=[],knocks=[];
 for(let i=0;i<1200;i++){
  const t=i*.15;
  run(t,rain,Math.sin(t),i%2===0);
  assert.ok(mix.voices.size<=2);
  for(const v of mix.voices)if(v.src.began===t){
   assert.equal(v.scope,'weather');
   (v.src.buffer===storm.rumble?rolls:knocks).push(t);
   assert.ok(v.src.playbackRate.value>.8&&v.src.playbackRate.value<1.3);
  }
 }
 assert.ok(rolls.length>=5&&rolls.length<=12);
 assert.ok(knocks.length>=12&&knocks.length<=28);
 for(const [list,minimum] of [[rolls,16],[knocks,6.7]]){
  for(let j=1;j<list.length;j++)assert.ok(list[j]-list[j-1]>=minimum);
 }
 mix.scene('home');assert.equal(mix.voices.size,0);assert.ok(!storm.loop);
});
