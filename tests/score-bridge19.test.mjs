import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SceneScore} from '../src/view/score.js';
import {pulse,cueIn,handoff} from '../src/view/scoreBridge.js';
function buffer(n,k,r){
 const d=Array.from({length:n},()=>new Float32Array(k));
 return {duration:k/r,numberOfChannels:n,sampleRate:r,getChannelData:i=>d[i]};
}
const b=readFileSync(new URL('../assets/score/strait.wav',import.meta.url));
const song=buffer(2,(b.length-44)/4,48000);
for(let c=0;c<2;c++){
 const ch=song.getChannelData(c);
 for(let i=0;i<ch.length;i++)ch[i]=b.readInt16LE(44+4*i+c*2)/32768;
}
function create(load=async()=>song){
 const bus={},ctx={currentTime:0,createBuffer:buffer,createBufferSource(){return {connect(){},disconnect(){},
 start(t,s){this.startAt=t;this.in=s},stop(t){this.stopAt=t}}},createGain(){return {connect(){},disconnect(){},gain:{
 setValueAtTime(){},linearRampToValueAtTime(v,t){if(!Number.isFinite(t))throw Error('clock')},cancelScheduledValues(){}}}}};
 return new SceneScore(ctx,bus,load);
}
test('原曲实采波形，循环缝正好接入下一采样，源曲未写入',async()=>{
 const s=create();s.tick('bell');await s.ready;
 const {buffer:v,loopStart:a,loopEnd:z,loop}=s.playing.source;
 assert.equal(loop,true);assert.notEqual(v,song);
 assert.ok(Math.abs(z-a-16*pulse)<1/48000);
 for(let c=0;c<2;c++){
  const i=Math.round(a*48000),j=Math.round(z*48000),x=v.getChannelData(c);
  assert.equal(x[j-1],x[i-1]);assert.equal(x[j],x[i]);
  assert.equal(song.getChannelData(c)[j-1],b.readInt16LE(44+4*(j-1)+2*c)/32768);
 }
});
test('即点、久等、循环边界各时刻的节拍常量，不等待主循环',async()=>{
 const s=create();s.tick('bell');await s.ready;
 const v=s.playing;
 for(let i=0;i<10000;i++){
  const now=i*.1731,h=handoff(now,v),wait=h.when-now;
  assert.ok(wait>=.03599&&wait<pulse+.03601);
  assert.ok(Math.abs(wait+now+.063-Math.round((wait+now+.063)/pulse)*pulse)<.003);
 }
});
test('同一解码，过门与正曲连续，连按不另起音源，切换可安全取消',async()=>{
 let hits=0;const s=create(async()=>{hits++;return song});
 s.tick('bell');await s.ready;const intro=s.playing;
 s.ctx.currentTime=35.73;s.tick('battle');
 const q=s.playing;
 assert.equal(q.source.buffer,song);
 assert.equal(q.source.in,cueIn);
 assert.ok(q.time>35.73&&q.time<36.28&&intro.source.stopAt>q.time);
 s.tick('battle');assert.equal(s.playing,q);assert.equal(hits,1);
 s.silence();assert.equal(s.playing,null);
 assert.ok(q.source.stopAt<35.94&&intro.source.stopAt<35.94);
 intro.source.onended();q.source.onended();
 assert.equal(s.fading.size,0);
});
test('还在解码便接战，或直接跳过序章，都不残留循环',async()=>{
 for(const k of ['battle','story']){
  const s=create();s.tick('bell');const first=s.ready;s.tick(k);
  await Promise.all([s.ready,first]);
  assert.equal(s.playing.key,k==='battle'?'strait':'night');
  assert.equal(s.playing.startAt,k==='battle'?cueIn:0);assert.ok(!s.playing.holding);
 }
});
test('关闭音乐后原回调无效，缺曲回退，普通遭遇从头起',async()=>{
 const s=create();s.tick('bell');const late=s.ready;s.silence();await late;
 assert.equal(s.playing,null);
 s.tick('battle');await s.ready;assert.equal(s.playing.startAt,0);
 const f=create(async()=>{throw Error('missing')});
 f.tick('bell');await f.ready;
 assert.equal(f.tick('battle'),false);
});
