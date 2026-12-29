import {SceneScore} from './score.js';
import {CHOIR} from '../game/biometry.js';
import {rng,clamp} from '../math.js';
import {SoundBank} from './soundBank.js';
import {MaritimeBed} from './maritimeBed.js';
import {battleSound,SoundBudget} from './battleMix.js';

const mtof=n=>440*2**((n-69)/12);
const hidden=()=>!!globalThis.document?.hidden;
const volume=(x,fallback)=>Number.isFinite(x)?clamp(x):fallback;
const effects={
 shot:['gun',1.014],volley:['gun',.735],big:['blast',1.139],hit:['hit',.922],
 splash:['splash',.687],ricochet:['glance',.596],collision:['collision',.877],
 chain:['drop',.551],weigh:['weigh',.538],lines:['lines',.552],canvas:['canvas',.407],
 horn:['horn',.596],wave:['swell',.271],oars:['oars',.334],gull:['gull',.243],creak:['creak',.29]
};
function limiterCurve(){
 const c=new Float32Array(4097);
 for(let i=0;i<c.length;i++){
  const x=i/2048-1,r=Math.abs(x);
  c[i]=r<=.699?x:Math.sign(x)*(.699+.22*Math.tanh((r-.699)/.22));
 }
 return c;
}
function bus(ctx,dest,gain=1){
 const node=ctx.createGain();node.gain.value=gain;node.connect(dest);return node;
}
function set(gain,v,t,seconds,immediate){
 gain.cancelScheduledValues(t);
 if(immediate)gain.setValueAtTime(v,t);
 else gain.setTargetAtTime(v,t,seconds);
}

// All sources use the audio clock. Inputs use only presentation state and
// never consume simulation randomness or emit an event into a game replay.
export class Orchestra{
 constructor(settings={}){
  this.settings=settings;this.mode='home';this.next=0;this.bar=0;
  this.rng=rng(22907);this.budget=new SoundBudget();this.voices=new Set();
 }
 unlock(){
  if(this.settings.mute&&!this.ctx)return;
  if(this.ctx){
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
   return;
  }
  try{
   const A=window.AudioContext||window.webkitAudioContext;
   if(!A)return;
   const c=new A({latencyHint:'interactive'});
   this.connect(c);
   this.records=new SceneScore(c,this.music);
   this.ready=this.bank.prime();
   if(c.state==='suspended')c.resume().catch(()=>{});
   this.clock=setInterval(()=>this.tick(),145);
  }catch(error){
   this.ctx?.close?.().catch(()=>{});this.ctx=null;
   console.warn('音频设备无法启动',error);
  }
 }
 // Offline verification supplies its own destination. No system-output or
 // microphone access is necessary to render exactly the same signal graph.
 connect(c,destination=c.destination){
  this.ctx=c;this.bank=new SoundBank(c);
  const limiter=this.limiter=c.createDynamicsCompressor(),safety=c.createWaveShaper();
  limiter.threshold.value=-9;limiter.knee.value=9;limiter.ratio.value=6;
  limiter.attack.value=.002;limiter.release.value=.158;
  safety.curve=limiterCurve();
  this.output=bus(c,destination);
  limiter.connect(safety);safety.connect(this.output);
  this.master=bus(c,limiter,.913);
  this.fx=bus(c,this.master);this.ambience=bus(c,this.master);
  this.duck=bus(c,this.master);this.music=bus(c,this.duck);
  const echo=c.createDelay(2),fb=c.createGain(),tone=c.createBiquadFilter();
  echo.delayTime.value=.49;tone.frequency.value=1721;fb.gain.value=.32;
  echo.connect(fb);fb.connect(tone);tone.connect(echo);tone.connect(this.music);
  this.verb=echo;
  const n=c.sampleRate*8,buf=c.createBuffer(1,n,c.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<n;i++)data[i]=this.rng(-1,1);
  this.buf=buf;this.update(this.settings,true);this.bed=new MaritimeBed(this);
  this.next=c.currentTime+.121;
  return this;
 }
 update(settings,immediate=false){
  this.settings=settings;
  const levels=this.gains={
   music:volume(settings.music,.39)*.779,
   sfx:Math.sqrt(volume(settings.sfx,.45))*1.094,
   ambience:Math.sqrt(volume(settings.ambience,.58))*.615,
   voice:0
  };
  if(!this.ctx)return;
  const t=this.ctx.currentTime,quiet=settings.mute||hidden();
  if(quiet)this.stopSpeech();
  if(quiet||levels.music===0)this.records?.silence();
  if(quiet||levels.ambience===0)this.bed?.squall.clear(t);
  set(this.master.gain,quiet?0:.913,t,.018,immediate);
  set(this.music.gain,levels.music,t,.065,immediate);
  set(this.fx.gain,levels.sfx,t,.031,immediate);
  set(this.ambience.gain,levels.ambience,t,.07,immediate);
 }
 scene(mode){
  if(mode===this.mode)return;
  this.stopSpeech();this.budget.clear();this.nextHullImpact=0;this.mode=mode;
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  for(const v of this.voices)if(v.scope==='battle'||v.scope==='bed')this.retire(v,.046);
  this.bed.change(mode);
  this.duckUntil=0;set(this.duck.gain,1,t,.119);
  if(mode==='battle'){this.next=t+.2;this.bar=0}
  if(this.records&&(mode==='bell'||mode==='battle'))this.score();
 }
 tick(){
  if(!this.ctx||this.settings.mute||hidden())return;
  this.score();this.bed.tick();
 }
 machinery(u,s,close=false,paused=false,env={}){
  if(u&&typeof env.night==='boolean')this.atNight=env.night;
  this.bed?.machinery(u,s,close,paused,env);
 }
 duckScore(level,duration){
  const t=this.ctx.currentTime,g=this.duck.gain;
  this.duckUntil=Math.max(t+duration,this.duckUntil||0);
  g.cancelScheduledValues(t);
  g.setTargetAtTime(level,t,.018);g.setTargetAtTime(1,this.duckUntil,.232);
 }
 retire(v,seconds=.01){
  if(!v||v.ending)return;
  v.ending=true;
  const t=this.ctx.currentTime;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(0,t,seconds*.218);
  v.src.stop(t+seconds);
 }
 emit(clip,dest,amount,{pan=0,delay=0,rate=1,scope='fx',spatial=false}={}){
  if(!this.ctx||this.settings.mute||hidden()||amount<=.0001)return;
  const c=this.ctx,buffer=typeof clip==='string'?this.bank.get(clip):clip;
  if(!buffer)return;
  const src=c.createBufferSource(),gain=c.createGain();
  const side=(spatial||Math.abs(pan)>.012)&&c.createStereoPanner?c.createStereoPanner():null;
  src.buffer=buffer;src.playbackRate.value=rate;
  gain.gain.value=amount;
  src.connect(gain);
  if(side){side.pan.value=clamp(pan,-1,1);gain.connect(side);side.connect(dest)}
  else gain.connect(dest);
  const v={src,gain,scope,side};
  this.voices.add(v);
  src.onended=()=>{
   src.disconnect();gain.disconnect();side?.disconnect();this.voices.delete(v);
   if(this.talker===v)this.talker=null;
  };
  src.start(c.currentTime+Math.max(0,delay));
  return v;
 }
 // Crew calls still own their text, flags and warning bells. No synthetic
 // speech source is connected, including for older volume preferences.
 speak(){return false}
 stopSpeech(key){
  if(key!=null&&this.voiceKey!==key)return;
  if(this.talker){
   this.retire(this.talker,.009);
   this.duckUntil=0;set(this.duck.gain,1,this.ctx.currentTime,.121);
  }
  this.talker=null;this.spoken=null;this.voiceKey=null;
 }
 battleEvent(event,view,flag){
  const s=battleSound(event,view,flag);
  if(!s)return '';
  const t=this.ctx?.currentTime??event.t??0;
  const allowed=this.budget.take(s,event,t);
  if(!allowed)return '';
  const listener=view?.eye?.ship?.v;
  const aboard=listener&&listener.team===0&&listener.id===event.target&&view.eye.mode!=='chart'&&
   (s.cue==='hit'||s.cue==='big')&&event.amount>0;
  const matrix=aboard&&view.camera?.matrixWorld?.elements;
  // A strike a few metres off centre should be audible on that side of
  // the cabin. Use the listener's right vector, including when looking aft.
  const pan=matrix&&Number.isFinite(event.x)&&Number.isFinite(event.z)?
   clamp(((event.x-listener.x)*matrix[0]+(event.z-listener.z)*matrix[2])/Math.max(4,(listener.s?.beam||10)*.55),-.78,.78):s.pan;
  this.play(s.cue,allowed.gain,{scope:'battle',pan,far:s.far,delay:allowed.delay});
  if(aboard&&this.ctx&&!hidden()&&!this.settings.mute&&this.gains?.sfx>0&&t>=(this.nextHullImpact??0)){
   // One short hull resonance per group of shots, never an extra hit event.
   this.nextHullImpact=t+.25;
   const strength=clamp(Math.sqrt(event.amount/50),.27,1);
   this.emit('collision',this.fx,.38*strength,{scope:'battle',pan:pan*.44,delay:.019,rate:.78});
   if((this.duckUntil||0)<=t)this.duckScore(.76,.23);
  }
  return s.cue;
 }
 note(hz,when,duration,level=.1,kind='sine',dest=this.music,attack=.021,bend=0,echo=false){
  const c=this.ctx;if(!c)return;
  const o=c.createOscillator(),g=c.createGain();
  o.type=kind;o.frequency.setValueAtTime(hz,when);
  if(bend)o.frequency.exponentialRampToValueAtTime(Math.max(13,hz+bend),when+duration*.67);
  g.gain.setValueAtTime(.0001,when);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),when+attack);
  g.gain.exponentialRampToValueAtTime(.0001,when+duration);
  o.connect(g);g.connect(dest);if(echo)g.connect(this.verb);
  o.start(when);o.stop(when+duration+.041);
 }
 noise(hz,dur,vol,type='lowpass',start=0){
  if(!this.ctx||vol<=0)return;
  const c=this.ctx,f=c.createBiquadFilter(),g=c.createGain(),s=c.createBufferSource(),t=c.currentTime+start;
  s.buffer=this.buf;f.type=type;f.frequency.value=hz;f.Q.value=.726;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(this.fx);
  s.start(t,this.rng(0,3));s.stop(t+dur+.033);
 }
 play(cue,amp=1,space={}){
  if(!this.ctx||this.settings.mute||hidden()||this.gains.sfx<=0||amp<=0)return;
  const t=this.ctx.currentTime;
  if(Object.hasOwn(effects,cue)){
   const [name,level]=effects[cue];
   if(cue==='horn'){
    if((this.nextHorn||0)>t)return;
    this.nextHorn=t+2.26;
   }
   const gun=cue==='shot'||cue==='volley'||cue==='big';
   const rate=cue==='horn'?1:this.rng(.924,1.06);
   this.emit(name==='gun'&&space.far?'far':name,this.fx,level*amp,{...space,rate});
   if(gun)this.duckScore(cue==='big'?.414:.532,cue==='big'?.736:.411);
   else if(cue==='horn')this.duckScore(.647,1.49);
   return;
  }
  const tone=(hz,d,vol,delay=0,bend=0,type='sine')=>this.note(hz,t+delay,d,vol*amp,type,this.fx,.007,bend);
  switch(cue){
   case 'hail':tone(980,.19,.067);tone(745,.34,.061,.19);break;
   case 'telegraph':tone(658,.48,.097);tone(1323,.26,.059,.01);this.noise(516,.11,.187*amp);break;
   case 'click':tone(572,.086,.111,0,-211);this.noise(1920,.052,.098*amp);break;
   case 'resonance':{
    tone(92.5,2.948,.264,0,25);
    tone(138.59,2.306,.139,.156,-11);
    CHOIR.voices.forEach((n,i)=>{tone(mtof(n),1.977,.127,i*CHOIR.step);tone(mtof(n)+1.9,1.267,.041,i*CHOIR.step+.017)});
    break;
   }
   case 'go':tone(391.99,.481,.12);tone(587,.77,.127,.072);break;
   // Two securing turns. A third, higher chime only belongs to a new
   // harbour endorsement. Opening the ledger never replays this flourish.
   case 'tied':case 'seal':{
    const stamped=cue==='seal';
    this.duckScore(.683,stamped?1.009:.74);
    for(const [i,hz] of (stamped?[329.63,493.88,659.25]:[329.63,493.88]).entries()){
     const delay=[.044,.203,.451][i];
     tone(hz,i===2?1.56:1.147,.201,delay,-.7);
     tone(hz*2.012,.627,.081,delay+.002,-.73);
     tone(hz*2.45,.163,.034,delay+.003,-1.23);
    }
    if(stamped){
     this.noise(476,.132,.211*amp,'lowpass',.368);
     tone(151,.184,.148,.368,-70,'triangle');
    }
    break;
   }
   case 'back':tone(493,.231,.111);tone(348,.371,.08,.044);break;
   case 'error':tone(165,.16,.142);tone(161,.21,.127,.12);break;
   case 'toll0':case 'toll1':case 'toll2':{
    const key=[329.63,164.81,246.94][Number(cue.slice(-1))];
    for(const [k,d,v] of [[.499,3.741,.159],[1,3.14,.174],[1.003,2.36,.077],[1.197,2.36,.059],[1.496,1.993,.063],[2.517,1.489,.041],[4.1,.713,.041]])tone(k*key,d,v);
    this.noise(917,.171,.132*amp);break;
   }
   case 'bell':
   case 'ship':
    for(const [hz,d,v] of [[391,2.21,.207],[783,2.31,.093],[1181,2,.044],[1609,.921,.028]])tone(hz,d,v);
    if(cue==='ship'){tone(588,2.31,.166,.281);tone(784,1.919,.088,.513)}break;
   case 'money':for(let i=0;i<3;i++)tone([782,1073,1319][i],.619,.093,i*.069);break;
   case 'win':case 'loss':{
    const scale=cue==='loss'?[57,53,50,45]:[50,57,62,66,69,74];
    scale.forEach((n,i)=>{tone(mtof(n),2.026,.238,i*.166);tone(mtof(n+12),1.71,.061,i*.166)});break;
   }
   case 'order':this.noise(868,.111,.216*amp);tone(573,.154,.16);tone(876,.251,.077,.063);break;
  }
 }
 score(){
  if(!this.ctx||this.settings.mute||hidden()||this.gains.music<=0)return;
  const t=this.ctx.currentTime;
  if(this.records?.tick(this.mode,this.atNight))return;
  if(this.next<t-.5)this.next=t+.1;
  if(this.next>t+.38)return;
  const fight=this.mode==='battle',story=this.mode==='story',beat=fight?.433:story?.886:.738;
  const harmony=[[38,45,53,64],[34,41,53,60],[41,48,55,60],[36,43,52,62],[38,45,53,64],[34,41,53,60],[31,43,50,58],[33,40,52,61]];
  const motif=[[69,null,72,74,76,null,74,72],[69,null,65,67,69,null,null,null],[72,76,79,null,77,null,76,72],[67,null,64,62,60,null,null,null],[62,65,69,null,74,76,77,null],[77,76,72,null,69,null,65,67],[70,null,69,67,65,62,58,null],[64,null,61,null,57,null,null,null]];
  const j=this.bar%8,chord=harmony[j],base=this.next;
  for(let k=0;k<4;k++){
   const n=chord[k];const vol=(k===0?.117:.061)*(story?.67:1);
   this.note(mtof(n),base,beat*8.7,vol,k<2?'triangle':'sine',this.music,beat*1.323,0,true);
   this.note(mtof(n)*1.003,base+.075,beat*7.68,vol*.733,'sine',this.music,beat*1.617);
  }
  for(let k=0;k<8;k++){
   const tl=base+beat*k*.5,n=motif[j][k];
   if(n&&(!story||k%3===0)&&this.bar%16<12){
    this.note(mtof(n),tl,beat*3.71,.107,'sine',this.music,.047,0,true);
    this.note(mtof(n)*2.008,tl+.031,beat*1.596,.027,'sine');
   }
   if(fight||k%2===0&&!story){
    const hz=mtof(chord[[1,2,3,2,0,1,3,2][k]]+12);
    this.note(hz,tl,beat*1.77,fight?.086:.044,'triangle',this.music,.021,0,true);
   }
   if(fight&&[0,3,4,6].includes(k))this.note(98,tl,.91,k===0?.349:.166,'sine',this.music,.009,-57);
  }
  this.next=base+beat*4;this.bar++;
 }
}
