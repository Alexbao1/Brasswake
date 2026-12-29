import {Orchestra} from '../src/view/audio.js';
import {createBattle,step} from '../src/sim/battle.js';

const defaults={mute:false,sfx:.45,music:.39,ambience:.58,voice:.65};
const still={x:0,z:0,h:0,auto:false,hold:true,guide:0,holdHeading:0,path:[],speed:0,
 fireAtWill:true,autoOrders:false};
const ship={speed:2.1,shaft:9,canvas:.74,towing:true,drive:'sail'};
const sail={speed:13.5,length:64,drive:'sail'};
const view={center:{x:0,z:0},distance:1500,yaw:Math.PI/2};
const db=n=>Math.round(1000*Math.log10(Math.max(n,1e-8)))/50;
function fromBattle(){
 const w=createBattle({rules:7,friends:['kite','swift'],enemies:['regent','swift'],reefs:[],wind:.18,deployment:[
  {...still,x:0,z:127},{...still,x:-118,z:103},{...still,x:-81,z:-154},{...still,x:75,z:-203}
 ]});
 step(w,120);return w.events;
}
function signal(data,from=0,to=data.duration){
 let peak=0,squares=0,clips=0,count=0;
 for(let c=0;c<data.numberOfChannels;c++){
  const ch=data.getChannelData(c);
  const start=Math.round(from*data.sampleRate),end=Math.min(ch.length,Math.round(to*data.sampleRate));
  for(let i=start;i<end;i++){
   if(!Number.isFinite(ch[i]))throw new Error('Invalid sample');
   peak=Math.max(peak,Math.abs(ch[i]));squares+=ch[i]**2;
   if(Math.abs(ch[i])>=.999)clips++;
   count++;
  }
 }
 return {peak:+peak.toFixed(6),peakDB:db(peak),rmsDB:db(Math.sqrt(squares/Math.max(1,count))),clips,count};
}
function encode(bytes){
 let out='';
 for(let pos=0;pos<bytes.length;pos+=16384)out+=String.fromCharCode(...bytes.subarray(pos,pos+16384));
 return btoa(out);
}
function assert(ok,msg){if(!ok)throw new Error(msg)}
export async function render(id,sr=32000){
 const reel=id==='sea-trial',voices=id==='cast';
 const quay=['quay','tied','seal','ambient'].includes(id);
 const duration=reel?29:voices?15.5:quay?10:id==='dense'?5:3;
 const config={...defaults};
 if(id==='dense')Object.assign(config,{music:1,sfx:1,voice:1,ambience:1});
 if(id==='mute')config.mute=true;
 if(id==='ambient')config.music=0;
 if(['isolated','sail','stop','voices-off','engine-to-sail'].includes(id))Object.assign(config,{music:0,ambience:0,voice:id==='voices-off'?0:.65});
 const c=new OfflineAudioContext(2,Math.round(sr*duration),sr),a=new Orchestra(config);
 a.connect(c);
 const bank=await a.bank.prime();assert(bank,'External PCM bank failed to decode');
 const map=new Map(),counts={},raw={},spoken=[];
 function at(t,fn){
  if(t===0){fn();return}
  const block=Math.floor(t*sr/128);
  if(!map.has(block))map.set(block,[]);
  map.get(block).push(fn);
 }
 function event(t,e){
  at(t,()=>{
   raw[e.kind]=(raw[e.kind]||0)+1;
   const cue=a.battleEvent(e,view,1);
   if(cue)counts[cue]=(counts[cue]||0)+1;
  });
 }
 function talk(t,speaker,text,mood){
  at(t,()=>{
   const options={key:t,speaker,mood};
   const played=a.speak(text,options);
   spoken.push({t,speaker,mood,text,played});
   assert(!a.speak(text,options),'duplicate line restarted');
  });
 }
 if(reel){
  a.scene('port');at(.49,()=>a.play('lines'));at(1.56,()=>a.play('weigh'));
  at(4.24,()=>{a.scene('ocean');a.play('canvas');a.machinery(ship,sail,true,false,{port:.48})});
  at(6.81,()=>a.play('horn'));
  at(8.84,()=>a.machinery({...ship,speed:8.4,towing:false},sail,true,false,{port:0,weather:'wind'}));
  talk(9.23,'xiaoman','提督，快看右舷！那两艘船在抢风口。','urgent');
  at(11.67,()=>a.scene('battle'));
  event(12.16,{kind:'gun',owner:61,x:-1200,z:101});
  event(13.55,{kind:'splash',x:153,z:122});
  event(14.39,{kind:'glance',x:212,z:30});
  event(15.1,{kind:'gun',owner:1,x:0,z:31});
  event(16.41,{kind:'hit',target:7,amount:20,x:277,z:-98});
  event(17.45,{kind:'detonate',x:-223,z:-81});
  for(const e of fromBattle())event(20.16+e.t,e);
  at(24.7,()=>{a.scene('home');a.play('win')});
 }else if(voices){
  a.scene('story');
  talk(.23,'xiaoman','这一笔，记在我的账上。怎么样？','playful');
  talk(2.53,'brann','右舷收索。靠稳了，再扔锚！','firm');
  talk(4.73,'lin','起雾了。跟着我的尾灯，慢慢来。','calm');
  talk(7.35,'xiaoman','左边有礁！快转舵！','urgent');
  talk(9.19,'s','海风停了……别忘了我。','sad');
  talk(11.51,'d','请把那封信交给我。','firm');
  talk(13.55,'xiaoman','好嘞，回家！','happy');
 }else if(quay){
  a.scene('port');
  if(id!=='ambient'){
   at(.7,()=>a.play('wave',id==='quay'?1:.66));
   if(id!=='quay')at(.7,()=>a.play(id));
  }
 }else if(id==='stop'||id==='voices-off'){
  a.scene('story');
  talk(.081,'xiaoman','水涨了，快解绳，把缆索移到外侧。','firm');
  talk(.21,'brann','右舷，快放艇！','urgent');
  at(.39,()=>a.stopSpeech());
  talk(.998,'xiaoman','这次的灯火，好像和昨天有些不一样呢。','calm');
  at(1.227,()=>a.scene('port'));
 }else if(id==='sail'||id==='engine-to-sail'){
  a.scene('ocean');
  if(id==='engine-to-sail')a.machinery({...ship,drive:'twin',towing:false},{...sail,drive:'twin'},true);
  at(.57,()=>a.machinery(ship,sail,true));
  at(1.35,()=>a.machinery({...ship,speed:10,shaft:13},sail,true));
  if(id==='sail')assert(!a.motor,'A sail-only ship created a motor');
 }else if(id==='dense'){
  a.scene('battle');talk(.28,'xiaoman','当心，右边还有一队！','urgent');
  for(let j=0;j<36;j++)for(let i=0;i<12;i++){
   const t=.16+j*.066;
   const x=(i-5)*147,z=73*(j%5-2),owner=i+1;
   event(t,{kind:'gun',owner,x,z});event(t,{kind:'splash',x,z});
   event(t,{kind:'hit',target:owner,x,z,amount:43});
   if(j%7===2)event(t,{kind:'detonate',x,z});
  }
 }else{
  a.scene('battle');
  if(id!=='music')event(.7,{kind:'gun',x:id==='far'?1050:-412,z:103,team:id==='far'?1:0,owner:id==='far'?12:1});
  if(id==='mute'){a.play('horn');talk(.08,'xiaoman','风吹过来了！','happy')}
 }
 a.tick();
 for(let i=1;i*.14<duration-.009;i++)at(i*.14,()=>a.tick());
 const holds=[];
 for(const [block,actions] of map)holds.push(c.suspend(block*128/sr).then(async()=>{
  try{for(const action of actions)action()}finally{await c.resume()}
 }));
 const [data]=await Promise.all([c.startRendering(),...holds]);
 const levels=signal(data),body=signal(data,.72,1.06);
 const report={duration,rate:sr,bank,levels,body,counts,raw,spoken};
 if(quay)report.reward=signal(data,1.13,1.45);
 if(id==='stop'){
  report.stopped=signal(data,.469,.93);report.changed=signal(data,1.35,2.64);
  assert(report.stopped.peak<.0001&&report.changed.peak<.0001,'speech leaked after a stop');
  assert(levels.peak>.03,'No speech was emitted');
 }
 if(id==='engine-to-sail'){
  report.after=signal(data,.726,2.6);
  assert(report.after.peak===0&&levels.peak>.011,'engine leaked across propulsion modes');
 }
 if(['mute','voices-off','sail'].includes(id))assert(levels.peak===0,'Unexpected sound in '+id);
 if(reel||voices||id==='seal'){
  report.parts=[];
  for(let t=0;t<duration;t++)report.parts.push([t,signal(data,t,t+1).rmsDB]);
  return {report,pcm:[0,1].map(k=>encode(new Uint8Array(data.getChannelData(k).buffer)))};
 }
 return {report};
}

export async function capture(){
 // Every output path terminates at a private MediaStream. Nothing is
 // connected to speakers or a system/microphone capture device.
 const ctx=new AudioContext({latencyHint:'interactive'}),stream=ctx.createMediaStreamDestination();
 const a=new Orchestra(defaults);a.connect(ctx,stream);
 try{
  await ctx.resume();assert(await a.bank.prime(),'Real-time bank did not load');
  a.scene('battle');
  const recorder=new MediaRecorder(stream.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});
  const data=[];
  recorder.ondataavailable=e=>data.push(e.data);
  const stopped=new Promise(resolve=>{recorder.onstop=resolve});
  recorder.start();
  a.tick();const timer=setInterval(()=>a.tick(),145);
  const events=fromBattle();let played=0;
  const start=ctx.currentTime;
  while(ctx.currentTime-start<3.91){
   while(events[played]?.t<ctx.currentTime-start-.23)a.battleEvent(events[played++],view,1);
   await new Promise(resolve=>setTimeout(resolve,11));
  }
  recorder.stop();clearInterval(timer);await stopped;
  const bytes=await new Blob(data).arrayBuffer();
  const signalData=await ctx.decodeAudioData(bytes.slice(0));
  return {bytes:encode(new Uint8Array(bytes)),duration:signalData.duration,played,levels:signal(signalData)};
 }finally{for(const track of stream.stream.getTracks())track.stop();await ctx.close()}
}
