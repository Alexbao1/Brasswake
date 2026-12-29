import {makeVamp,handoff,cueIn,pulse} from './scoreBridge.js';
// Music runs in real time even when the navigator accelerates a crossing.
// Route changes share the effects mixer's duck/limiter. Only the current cue
// and an incoming (or fading) neighbour occupy decoded audio memory.
export const cues=Object.freeze({
 port:['早市开秤',.86], watch:['白鲸湾外',1.21], stars:['星下的暗流',1.79],
 strait:['守住西堤',.95], night:['末班钟',.98]
});
export const cueFor=(mode,night=false)=>mode==='battle'||mode==='bell'?'strait':mode==='story'?'night':
 mode==='port'?'port':mode==='ocean'?(night?'stars':'watch'):'watch';
const fadeTime=key=>key==='strait'?.85:2.15;
export class SceneScore{
 constructor(ctx,bus,load=async (file,signal)=>{
  const r=await fetch(file,{signal});
  if(!r.ok)throw Error('music asset missing');
  return ctx.decodeAudioData(await r.arrayBuffer());
 }){
  this.ctx=ctx;this.bus=bus;this.load=load;this.failed=new Set();
  this.fading=new Set();this.playing=null;this.offsets={};this.generation=0;this.key='';this.next=0;
 }
 silence(){
  if(this.key||this.playing||this.pending||this.fading.size){
   for(const v of this.fading)this.retire(v,this.ctx.currentTime,.08);
   this.key='';this.generation++;
   this.pending?.abort();this.pending=null;
   this.fade(.15,true);this.next=0;
  }
 }
 fade(seconds,resume){
  const old=this.playing;if(!old)return;
  this.playing=null;
  const t=this.ctx.currentTime;
  if(resume&&['watch','stars','port'].includes(old.key)){
   const sec=old.startAt+Math.max(0,t-old.time);
   this.offsets[old.key]=sec<old.length-10?sec:0;
  }
  this.retire(old,t,seconds);
 }
 retire(old,t,seconds){
  this.fading.add(old);
  const g=old.gain.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);
  else{const v=g.value;g.cancelScheduledValues(t);g.setValueAtTime(v,t)}
  g.linearRampToValueAtTime(0,t+seconds);old.source.stop(t+seconds+.045);
 }
 tick(mode,night){
  const key=cueFor(mode,night),t=this.ctx.currentTime;
  const hold=mode==='bell';
  if(this.key===key&&this.hold!==hold){
   this.hold=hold;
   if(this.playing?.key===key){
    const old=this.playing;
    if(old.holding&&!hold)this.play(key,old.master,false,handoff(t,old));
    else if(hold)this.play(key,old.master,true);
    return true;
   }
   // Same asset in flight: decode once, then use the most recent request.
   if(!hold&&this.pending)this.takePickup=true;
  }
  if(key!==this.key){
   this.hold=hold;this.takePickup=false;
   this.generation++;this.pending?.abort();this.pending=null;
   this.next=0;this.key=key;
   if(key===this.playing?.key){
    const old=this.playing;
    if(old.holding&&!hold)this.play(key,old.master,false,handoff(t,old));
    else if(!old.holding&&hold)this.play(key,old.master,true);
    return true;
   }
  }
  if(this.failed.has(key)){this.fade(.42,false);return false}
  if(this.pending||this.playing?.key===key||t<this.next)return true;
  const id=++this.generation,task=this.pending=new AbortController();
  // Do not start a late port download over a battle, even if a decoder
  // has already claimed the bytes before the request was cancelled.
  this.ready=Promise.resolve().then(()=>this.load('assets/score-'+key+'.wav',task.signal)).then(buf=>{
   if(id!==this.generation)return;
   if(!buf||!(buf.duration>1))throw Error('music track too short');
   this.play(key,buf,this.hold,this.takePickup&&buf.duration>33?{when:this.ctx.currentTime,offset:cueIn,blend:.16}:null);
   this.takePickup=false;
  }).catch(()=>{
   if(id!==this.generation)return;
   this.failed.add(key);this.fade(.5,false);
  }).finally(()=>{if(id===this.generation)this.pending=null});
  return true;
 }
 play(key,master,hold,transition=null){
  const now=this.ctx.currentTime,time=transition?.when??now;
  const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
  const vamp=hold&&makeVamp(this.ctx,master),holding=!!vamp;
  const startAt=transition?.offset??(this.offsets[key]||0),length=master.duration;
  if(holding)Object.assign(source,vamp);else source.buffer=master;
  source.connect(gain);gain.connect(this.bus);
  const seconds=transition?.blend??(this.playing?fadeTime(key):.46),level=gain.gain;
  const tail=time+length-startAt,full=cues[key][1];
  level.setValueAtTime(0,time);
  level.linearRampToValueAtTime(full*(holding?.66:transition?.73:1),time+seconds);
  if(!holding){
   if(transition)level.linearRampToValueAtTime(full,time+4*pulse);
   level.setValueAtTime(full,tail-2);level.linearRampToValueAtTime(0,tail);
  }
  const voice={source,gain,time,key,startAt,length,master,holding};
  source.onended=()=>{
   source.disconnect();gain.disconnect();this.fading.delete(voice);
   if(this.playing!==voice)return;
   this.playing=null;
   this.next=this.ctx.currentTime+(key==='strait'?1.5:key==='watch'||key==='stars'?12:6);
  };
  source.start(time,startAt);
  if(this.playing&&transition){
   this.retire(this.playing,time,seconds);
  }else this.fade(seconds,true);
  this.offsets[key]=0;this.playing=voice;
 }
}
