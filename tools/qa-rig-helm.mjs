// Actual composited game window, HTML controls and WebGL together. Capture is
// limited to this disposable test tab. No desktop audio or microphone access.
import {voyageRun} from './qa-rig-runtime.mjs';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [name='helmsman']=process.argv.slice(2);
assert.match(name,/^[a-z0-9_-]+$/i);
const probe=process.argv.includes('--probe');
const out=resolve('qa/rigs',name),width=1280,height=720;
const report={width,height,assets:0,errors:[],keys:[],states:[]};
const chunks=[];
try{
 await voyageRun(report,async p=>{
  await p.waitForFunction(()=>window.__brass?.nav?.lead);
  await p.waitForTimeout(1350);
  await p.exposeFunction('saveFragment',data=>{chunks.push(Buffer.from(data,'base64'))});
  // Record only the game's own sound synthesis through an isolated second
  // output with the same limiter settings as the main mix.
  const options=await p.evaluate(({width,height,probe})=>{
   const a=window.__brass.audio;
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const g=canvas.getContext('2d',{alpha:false});
   const stream=canvas.captureStream(0);
   let amp;
   if(a.ctx&&a.master&&a.ctx.state==='running'){
    const c=a.ctx,output=c.createMediaStreamDestination(),limit=c.createDynamicsCompressor();
    limit.threshold.value=-12;limit.ratio.value=7;limit.attack.value=.002;
    amp=c.createAnalyser();a.master.connect(limit);limit.connect(amp);amp.connect(output);
    stream.addTrack(output.stream.getAudioTracks()[0]);
   }
   const formats=['video/mp4;codecs=avc1.42002a,mp4a.40.2','video/mp4;codecs=avc1.42002a,opus','video/mp4','video/webm;codecs=vp9,opus'];
   const mimeType=formats.find(f=>MediaRecorder.isTypeSupported(f));
   const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5450000,audioBitsPerSecond:128000});
   let writing=Promise.resolve();
   recorder.ondataavailable=e=>{
    if(e.data.size)writing=writing.then(async()=>{
     const str=await new Promise((resolve,reject)=>{
      const r=new FileReader();r.onload=()=>resolve(r.result.slice(r.result.lastIndexOf(',')+1));r.onerror=reject;r.readAsDataURL(e.data);
     });
     await window.saveFragment(str);
    });
   };
   const done=new Promise((resolve,reject)=>{
    recorder.onstop=resolve;recorder.onerror=e=>reject(new Error(e.error.message));
   });
   const grid=document.createElement('canvas');grid.width=960;grid.height=1080;
   const proof=grid.getContext('2d',{alpha:false});
   const samples=probe?[.1,1,2,3,4,5,6,7]:[.77,2.57,7.28,11.94,14.4,18.68,27.1,35.7];
   const times=[],meters=new Float32Array(256);
   let start=0,stamp=0,level=0;
   const image=new Image();
   window.feedFrame=async data=>{
    image.src='data:image/jpeg;base64,'+data;await image.decode();
    g.drawImage(image,0,0,width,height);
    if(!start){start=performance.now();recorder.start(1000)}
    const t=(performance.now()-start)/1000;
    stream.getVideoTracks()[0].requestFrame();
    if(amp){
     amp.getFloatTimeDomainData(meters);
     for(const f of meters)level=Math.max(level,Math.abs(f));
    }
    if(t>=samples[stamp]){
     proof.drawImage(canvas,(stamp%2)*480,Math.floor(stamp/2)*270,480,270);stamp++;
    }
    times.push(t);
   };
   window.finishCapture=async()=>{
    recorder.stop();await done;await writing;
    for(const track of stream.getTracks())track.stop();
    const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
    return {seconds:times.at(-1),frames:times.length,level,fps:times.length/times.at(-1),
     p90:gaps[Math.round(.9*(gaps.length-1))],maxGap:gaps.at(-1),stamp,proof:grid.toDataURL('image/jpeg',.94).split(',')[1]};
   };
   return {mime:recorder.mimeType,formats:formats.filter(f=>MediaRecorder.isTypeSupported(f)),audio:stream.getAudioTracks().length};
  },{width,height,probe});
  report.encoder=options;console.log(options);
  const cdp=await p.context().newCDPSession(p);
  let begun,frameTask,active=true,last=-1e4;
  const first=new Promise(resolve=>{begun=resolve});
  cdp.on('Page.screencastFrame',({data,sessionId})=>{
   cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
   const now=performance.now();
   if(!active||frameTask||now-last<15.6)return;
   last=now;
   frameTask=p.evaluate(d=>window.feedFrame(d),data).then(()=>begun()).catch(e=>report.errors.push(String(e).slice(0,240))).finally(()=>{frameTask=null});
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:width,maxHeight:height,everyNthFrame:1});
  await Promise.race([first,p.waitForTimeout(6000).then(()=>{throw new Error('No frames from the test surface')})]);
  const start=performance.now();
  const now=()=>Math.round(performance.now()-start)/1000;
  async function sample(){
   const state=await p.evaluate(()=>{
    const {lead:l,n,mode,view,clock}=window.__brass.nav;
    const read=id=>document.getElementById(id)?.textContent?.trim()||'';
    return {mode,clock,anchor:n.anchor,chain:n.chain,gear:n.gear,canvas:l.canvas,wheel:l.wheel,speed:l.speed,shaft:l.shaft,
     h:l.h,x:l.x,z:l.z,obs:n.sight||0,look:view.eye?.look,angle:view.eye?.tilt,
     ui:{heading:read('navHeading'),knots:read('knots'),wheel:read('wheelLabel'),engine:read('engineLabel'),sky:read('navSky')}};
   });
   report.states.push({t:now(),...state});return state;
  }
  async function until(t){
   while(now()+.07<t){
    await sample();
    const delay=Math.min(230,(t-now())*1000);
    if(delay>0)await p.waitForTimeout(delay);
   }
   if(now()<t)await p.waitForTimeout((t-now())*1000);
  }
  async function press(t,key,held=0){
   await until(t);
   report.keys.push({at:now(),key,held});
   if(held){
    await p.keyboard.down(key);await until(t+held);await p.keyboard.up(key);
   }else await p.keyboard.press(key);
  }
  await press(1.12,'z');
  await until(4.83);
  for(let i=0;i<12&&(await sample()).anchor!=='up';i++)await until(now()+.21);
  await press(now(),'w');
  if(probe)await until(7.35);
  else{
   await press(8.45,'v');
   await press(10.63,'w');
   await press(13.25,'d',1.16);
   await press(17.18,'r');
   await press(22.87,'q',.45);
   await press(24.26,'e',.45);
   await press(25.98,'v');
   await press(28.18,'x');
   await press(33.53,'v');
   await until(36.6);
   const s=await sample();
   if(Math.abs(s.speed)<1.28&&s.anchor==='up')await press(now(),'z');
   await until(40.26);
  }
  await sample();
  active=false;await cdp.send('Page.stopScreencast');await frameTask;
  const {proof,...stats}=await p.evaluate(()=>window.finishCapture());
  report.video=stats;
  const bytes=Buffer.concat(chunks);
  const ext=options.mime.includes('mp4')?'mp4':'webm';
  writeFileSync(out+'.'+ext,bytes);
  writeFileSync(out+'.jpg',Buffer.from(proof,'base64'));
  console.log({stats,bytes:bytes.length});
  report.decoded=await p.evaluate(async({data,mime})=>{
   const bin=Uint8Array.fromBase64(data),v=document.createElement('video');v.muted=true;
   const url=URL.createObjectURL(new Blob([bin],{type:mime}));
   await new Promise((resolve,reject)=>{
    v.onloadeddata=resolve;v.onerror=()=>reject(new Error('Cannot decode recording'));v.src=url;
   });
   const info={width:v.videoWidth,height:v.videoHeight,duration:v.duration};
   URL.revokeObjectURL(url);
   return info;
  },{data:bytes.toString('base64'),mime:options.mime});
  assert.ok(report.decoded.width===width&&report.decoded.height===height);
  assert.ok(stats.stamp===8&&stats.level>.001&&options.audio);
  assert.ok(report.states.some(s=>s.anchor==='weigh')&&report.states.some(s=>s.anchor==='up'&&s.gear===1));
  if(!probe){
   assert.ok(report.states.some(s=>s.mode==='pilot'&&s.wheel>.18)&&report.states.some(s=>s.mode==='pilot'&&s.obs));
   assert.ok(report.states.some(s=>s.mode==='bow'&&s.gear===0&&s.speed>1));
   assert.ok(report.states.at(-1).mode==='chart');
  }
  assert.deepEqual(report.errors,[]);
 });
}finally{
 writeFileSync(out+'.json',JSON.stringify(report,null,2));
}
