// A continuous scripted helm check. Inputs use steerShip from the live game.
// The camera cuts between observation points. The physical timeline never resets.
import {chromium} from 'playwright-core';
import {loadRigBundle} from './qa-rig-input.mjs';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const option=(key,fallback)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??fallback;
const key=option('base','live'),out=option('out','underway'),type=option('hull','kite');
const proof=process.argv.includes('--proof'),quality=Number(option('quality','1'));
for(const s of [key,out,type])assert.match(s,/^[A-Za-z0-9_-]+$/);
const folder=resolve('qa/rigs'),width=1280,height=720;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--autoplay-policy=no-user-gesture-required']});
const errors=[];
try{
 const p=await browser.newPage({viewport:{width,height}});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}</style><canvas id="game"></canvas>');
 await loadRigBundle(p,resolve(folder,key+'.js'));
 const result=await p.evaluate(async ({width,height,quality,type,proof})=>{
  const {T,SeaView,vessel,stats,steerShip}=rigQA;
  const V=new SeaView(document.querySelector('#game'),quality);
  V.harbor=false;V.setWeather('fair');V.wind=.235;V.windSpeed=8;
  const v=Object.assign(vessel(type,1),{x:0,z:0,h:0,speed:0,shaft:0,wheel:0,rudder:0,
    canvas:0,sway:0,vx:0,vz:0,anchorDepth:1,anchor:true,telegraph:0});
  const ship=V.setShip(v,0),s=stats(v),L=s.length;
  const part=name=>ship.model.userData.mechanics.find(q=>q.action.type===name);
  const bower=part('bower'),stock=part('skeg'),sail=part('canvas');
  if(!bower||!stock||!sail)throw Error('Choose a vessel with sails, bower and stern blade');
  const card=document.createElement('canvas');card.width=width;card.height=height;
  const g=card.getContext('2d',{alpha:false});
  const samples=document.createElement('canvas');samples.width=960;samples.height=270*4;
  const grid=samples.getContext('2d');
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  const frameRate=proof?12:24,dt=1/frameRate;
  const metrics={width,height,frameRate,type,frames:0,samples:[],maxSpeed:0,maxWheel:0,maxCanvas:0,maxBlade:0};
  const harbor={x:0,z:0};
  function caption(title,sub){
   g.drawImage(V.canvas,0,0,width,height);
   const shadow=g.createLinearGradient(0,555,0,height);
   shadow.addColorStop(0,'#06142100');shadow.addColorStop(.68,'#061421ac');shadow.addColorStop(1,'#061421eb');
   g.fillStyle=shadow;g.fillRect(0,555,width,165);
   g.fillStyle='#ddbc78';g.fillRect(56,623,3,66);
   g.fillStyle='#fff6d9';g.font='bold 31px "Microsoft YaHei", sans-serif';g.fillText(title,78,648);
   g.fillStyle='#eedcb8';g.font='20px "Microsoft YaHei", sans-serif';g.fillText(sub,78,686);
   g.textAlign='right';g.fillStyle='#eacb88';g.font='bold 17px Georgia';g.fillText('B R A S S W A K E',width-57,641);
   g.fillStyle='#fff7e3';g.font='22px "Microsoft YaHei", sans-serif';
   g.fillText('航速  '+v.speed.toFixed(1)+' m/s      帆面  '+Math.round(v.canvas*100)+'%',width-57,683);
   g.textAlign='left';
  }
  function camera(point,distance,pitch,yaw){
   V.center.fromArray(point).applyAxisAngle(new T.Vector3(0,1,0),-v.h);
   V.center.x+=v.x;V.center.z+=v.z;
   V.distance=distance;V.pitch=pitch;V.yaw=v.h+yaw;
  }
  const startWeigh=.46,depart=startWeigh+3.2,helm=depart+5.81,reduce=depart+11.37;
  let drop=Infinity,nextSample=0;
  const stamps=[0,2.26,5.77,8.3,10.9,13.8,18,Infinity];
  function draw(t,elapsed){
   if(t>reduce+1&&v.speed<.075&&!Number.isFinite(drop)){drop=t;stamps[7]=t+1.64}
   const order=t<depart||t>=reduce?0:s.speed*.86;
   const wheel=t>=helm&&t<13.02?1:0;
   const anchor=t<depart||t>=drop;
   steerShip(v,s,{speed:order,helm:wheel,anchor},elapsed,harbor);
   v.anchor=anchor;v.anchorDepth=t<depart?1-clamp((t-startWeigh)/3.2):clamp((t-drop)/2.4);
   v.telegraph=order?3:0;
   let title,sub;
   if(t<depart){
    camera([bower.p[0],bower.p[1]-1.96,bower.p[2]],L*(.218+.027*smooth(t/depart)),.136,1.361);
    title='起锚';sub='右舷锚链逐节收入，主锚归位';
   }else if(t<9.35){
    const a=smooth((t-depart)/5.69);
    camera([0,s.deck+.171*L,0],L*1.131,.18+.071*a,1.302-.233*a);
    title='张帆出航';sub='轮机起转，帆脚沿索展开';
   }else if(t<11.49){
    camera([stock.p[0],stock.p[1]+.468,stock.p[2]],L*.237,.158,2.341+.218*smooth((t-9.35)/2.14));
    title='右满舵';sub='舵叶转到右舷，船艉向左摆';
   }else if(t<reduce){
    const a=smooth((t-11.49)/(reduce-11.49));
    camera([0,s.deck+.127*L,0],L*1.143,.679-.313*a,2.277-.542*a);
    title='调整帆桁';sub='转向时，迎风角随船速和航向改变';
   }else if(t<drop){
    const a=smooth((t-reduce)/9);
    camera([0,s.deck+.153*L,0],L*(1.088-.084*a),.173,1.596-.384*a);
    title='停车收帆';sub='轮机停转后船体仍在滑行，旧烟沿原航迹消散';
   }else{
    camera([bower.p[0],bower.p[1]-2.42,bower.p[2]],L*.234,.169,1.387);
    title='下锚';sub='锚链逐节放出，主锚沉入水面以下';
   }
   V.render(5+t,elapsed);caption(title,sub);
   metrics.maxSpeed=Math.max(metrics.maxSpeed,v.speed);
   metrics.maxCanvas=Math.max(metrics.maxCanvas,v.canvas);
   metrics.maxWheel=Math.max(metrics.maxWheel,v.wheel);
   metrics.maxBlade=Math.max(metrics.maxBlade,Math.abs(stock.mesh.rotation.y));
   if(t>=stamps[nextSample]){
    const i=nextSample++;
    grid.drawImage(card,(i%2)*480,Math.floor(i/2)*270,480,270);
    metrics.samples.push({t,title,speed:v.speed,shaft:v.shaft,heading:v.h,wheel:v.wheel,canvas:v.canvas,
     sailAngle:sail.mesh.rotation.y,reef:sail.mesh.morphTargetInfluences?.[0],anchorDepth:v.anchorDepth,
     links:bower.mesh.geometry.drawRange.count,stock:stock.mesh.rotation.y});
   }
  }
  for(let j=0;j<3;j++)draw(0,0);
  let stream,rec,video,mime;
  const chunks=[];
  if(!proof){
   mime=['video/mp4;codecs=avc1.42002a','video/webm;codecs=vp9'].find(m=>MediaRecorder.isTypeSupported(m));
   stream=card.captureStream(0);
   rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6500000});
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   video=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=reject});
   rec.start();metrics.mime=rec.mimeType;
  }
  const start=performance.now();
  for(let i=0;i<frameRate*37;i++){
   const t=i*dt;
   if(t>=drop+3.05)break;
   draw(t,dt);
   if(!proof){
    stream.getVideoTracks()[0].requestFrame();
    const delay=start+(i+1)*1000/frameRate-performance.now();
    await new Promise(r=>setTimeout(r,Math.max(2,delay)));
   }else if(i%30===0)await new Promise(requestAnimationFrame);
   metrics.frames++;
  }
  metrics.seconds=metrics.frames/frameRate;
  metrics.finalSpeed=v.speed;metrics.finalDepth=v.anchorDepth;
  let data='';
  if(rec){
   rec.stop();await video;stream.getTracks().forEach(t=>t.stop());
   const blob=new Blob(chunks,{type:mime});metrics.bytes=blob.size;
   const videoPlayer=document.createElement('video');videoPlayer.muted=true;
   const ready=new Promise((resolve,reject)=>{videoPlayer.onloadeddata=resolve;videoPlayer.onerror=()=>reject(Error('Cannot decode recording'))});
   const url=URL.createObjectURL(blob);videoPlayer.src=url;await ready;
   metrics.decoded=[videoPlayer.videoWidth,videoPlayer.videoHeight];
   metrics.duration=videoPlayer.duration;
   URL.revokeObjectURL(url);
   data=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob)});
  }
  return {metrics,data,stills:samples.toDataURL('image/png').split(',')[1]};
 },{width,height,quality,type,proof});
 const {metrics,data,stills}=result;
 writeFileSync(resolve(folder,out+'.json'),JSON.stringify({metrics,errors},null,2));
 writeFileSync(resolve(folder,out+'.png'),Buffer.from(stills,'base64'));
 if(data)writeFileSync(resolve(folder,out+(metrics.mime.includes('mp4')?'.mp4':'.webm')),Buffer.from(data,'base64'));
 console.log(JSON.stringify({...metrics,samples:metrics.samples.length}));
 assert.equal(metrics.samples.length,8);
 assert.ok(metrics.maxWheel>.9&&metrics.maxBlade>.43&&metrics.maxCanvas>.95);
 assert.ok(metrics.finalDepth===1&&metrics.finalSpeed<.1);
 if(!proof)assert.deepEqual(metrics.decoded,[width,height]);
 assert.deepEqual(errors,[]);
} finally {await browser.close()}
