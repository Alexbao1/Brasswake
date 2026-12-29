import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cueFor,cues,SceneScore} from '../src/view/score.js';
const stub=()=>({currentTime:0,createBufferSource(){return {start(...a){this.started=a},stop(t){this.cut=t},connect(){},disconnect(){}}},createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}}}}});
test('五段外置录音对应港市、昼夜航行、战斗与剧情，源长473秒',()=>{
 assert.deepEqual([cueFor('port'),cueFor('ocean'),cueFor('ocean',true),cueFor('battle'),cueFor('story')],['port','watch','stars','strait','night']);
 let sec=0;
 for(const k of Object.keys(cues)){
  const b=readFileSync(new URL('../assets/score/'+k+'.wav',import.meta.url));
  assert.equal(b.toString('ascii',8,12),'WAVE');assert.equal(b.readUInt16LE(22),2);
  assert.equal(b.readUInt32LE(24),48000);assert.equal(b.readUInt16LE(34),16);
  assert.equal(b.readUInt32LE(40),b.length-44);sec+=(b.length-44)/192000;
 }
 assert.equal(sec,473);
});
test('异步解码晚到不会抢回声道，静音时不重启',async()=>{
 let tasks={};const s=new SceneScore(stub(),{},(path)=>new Promise(resolve=>{tasks[path]=resolve}));
 s.tick('ocean');const late=s.ready;await Promise.resolve();s.tick('battle');await Promise.resolve();
 tasks['assets/score-strait.wav']({duration:94});await s.ready;
 tasks['assets/score-watch.wav']({duration:108});await late;
 assert.equal(s.playing.key,'strait');
 const f=s.playing.source;s.tick('story');await Promise.resolve();s.silence();assert.ok(f.cut>0);
 tasks['assets/score-night.wav']({duration:86});await s.ready;assert.equal(s.playing,null);
});
test('航行记住中断位置，连点不重开，尾奏和场景切换各自释放',async()=>{
 const s=new SceneScore(stub(),{},async()=>({duration:100}));
 s.tick('ocean',true);await s.ready;const first=s.playing.source;
 s.ctx.currentTime=18;s.tick('ocean',true);assert.equal(first,s.playing.source);
 s.tick('battle');await s.ready;assert.ok(first.cut>18);first.onended();
 assert.equal(s.playing.key,'strait');
 s.tick('ocean',true);await s.ready;assert.equal(s.playing.startAt,18);
 s.playing.source.onended();s.tick('ocean',true);assert.equal(s.playing,null);
 s.ctx.currentTime=31;s.tick('ocean',true);await s.ready;assert.equal(s.playing.startAt,0);
});
test('个别资源损坏时允许旧曲回退，不拖累后续曲目',async()=>{
 const s=new SceneScore(stub(),{},async url=>{if(url.includes('port'))throw Error();return {duration:94}});
 s.tick('port');await s.ready;assert.equal(s.tick('port'),false);s.tick('battle');await s.ready;assert.equal(s.playing.key,'strait');
});
