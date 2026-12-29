// Private browser audio check. All requests are fulfilled from the local
// workspace. The output is never routed to a system playback device.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {wave} from './audio-wave.mjs';
import {bankUrl} from '../src/view/soundBank.js';

const bundle=await build({entryPoints:['tools/qa-audio-browser.mjs'],platform:'browser',
 format:'iife',globalName:'soundCheck',bundle:true,write:false,charset:'utf8',target:'chrome110'});
const out=resolve('qa/audio');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--mute-audio','--disable-background-networking','--disable-component-update',
 '--no-first-run','--autoplay-policy=no-user-gesture-required']});
const report={},errors=[];
try{
 const p=await browser.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
 const home='https://brasswake.example/';
 await p.route('**/*',route=>{
  const url=route.request().url();
  if(url===home+'index.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Sound check</title>'});
  if(url===home+bankUrl)return route.fulfill({contentType:'audio/wav',body:readFileSync(bankUrl)});
  errors.push('Unexpected request '+url);return route.abort();
 });
 await p.goto(home+'index.html');
 await p.addScriptTag({content:bundle.outputFiles[0].text});
 for(const id of ['music','near','far','isolated','mute','sail','engine-to-sail','voices-off','stop','dense','cast','sea-trial','ambient','quay','tied','seal']){
  const {report:r,pcm}=await p.evaluate(key=>soundCheck.render(key),id);
  console.log(id,r.levels.peakDB,'peak',r.body.rmsDB,'body',r.counts);
  report[id]=r;
  assert.equal(r.levels.clips,0);
  assert.ok(r.levels.peak<.94);
  if(pcm){
   const channels=pcm.map(str=>new Float32Array(Uint8Array.from(Buffer.from(str,'base64')).buffer));
   writeFileSync(resolve(out,id+'.wav'),wave(channels,r.rate));
  }
 }
 assert.ok(report.near.body.rmsDB>report.music.body.rmsDB+7);
 assert.ok(report.seal.reward.rmsDB>report.quay.reward.rmsDB+1);
 assert.ok(report.seal.reward.rmsDB>report.tied.reward.rmsDB+.2);
 assert.ok(report.far.body.rmsDB>report.music.body.rmsDB+1.5);
 assert.ok(report.near.body.rmsDB>report.far.body.rmsDB+1);
 assert.ok(report['sea-trial'].counts.shot>=4&&report['sea-trial'].counts.hit&&report['sea-trial'].counts.splash);
 if(!process.argv.includes('--offline')){
  const {bytes,...live}=await p.evaluate(()=>soundCheck.capture());
  report.live=live;console.log('Private stream',live);
  writeFileSync(resolve(out,'live.webm'),Buffer.from(bytes,'base64'));
  assert.ok(live.played>=24&&live.levels.peak>.12&&live.duration>=3.3);
 }
 assert.deepEqual(errors,[]);
}finally{
 writeFileSync(resolve(out,'levels.json'),JSON.stringify({report,errors},null,2));
 await browser.close();
}
