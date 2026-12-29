// Compare the same trajectory on two local, isolated render builds.
// node tools/qa-rig-benchmark.mjs --out=review --bundle
// node tools/qa-rig-wake.mjs wakebefore review wake-compare
import {chromium} from 'playwright-core';
import {loadRigBundle} from './qa-rig-input.mjs';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [first,last,out='wake-compare']=process.argv.slice(2);
for(const n of [first,last,out])assert.match(n,/^[a-zA-Z0-9_-]+$/);
const width=586,height=244,folder=resolve('qa/rigs');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--enable-unsafe-swiftshader']});
const errors=[],reports=[];
try{
 for(const bundle of [first,last]){
  const tab=await browser.newPage({viewport:{width,height}});
  tab.on('pageerror',e=>errors.push(String(e)));
  tab.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,420))});
  await tab.setContent('<!doctype html><html><body style="margin:0;overflow:hidden"><canvas></canvas></body></html>');
  await loadRigBundle(tab,resolve(folder,bundle+'.js'));
  const packet=await tab.evaluate(async({width,height})=>{
   const {SeaView,vessel}=rigQA;
   const V=new SeaView(document.querySelector('canvas'),2);
   await V.ocean.skyReady;
   V.harbor=false;V.windSpeed=8;V.wind=1.172;V.setWeather('fair');
   V.distance=138;V.pitch=1.035;
   const data=[],poster=document.createElement('canvas');poster.width=width;poster.height=height*7;
   const ctx=poster.getContext('2d');
   let time=0,ship,v;
   function start(sail){
    V.clearAll();V.effects.reset();
    v=Object.assign(vessel('kite',1),{x:0,z:0,h:0,speed:0,canvas:0,shaft:0,trim:.706});
    if(sail)v.drivetrain='sail';
    ship=V.setShip(v,0);time=0;
   }
   function sail(sec,target,helm=0,canvas=1){
    const n=Math.round(sec*16),d=sec/n,initial=v.speed;
    for(let i=1;i<=n;i++){
     v.canvas=canvas;v.h+=helm*d;
     v.speed=initial+(target-initial)*i/n;
     if(!v.drivetrain)v.shaft=v.speed;
     v.x+=v.speed*d*Math.cos(v.h);v.z+=v.speed*d*Math.sin(v.h);
     V.updateModels(time+=d,d);
     if(i>n-10){V.effects.update(time,d,V);V.effects.finish()}
    }
   }
   function snap(name,focus=false){
    const {h,x,z}=v,L=ship.length,B=ship.beam,c=Math.cos(h),s=Math.sin(h);
    V.distance=focus?77:138;V.pitch=focus?.641:1.035;
    const f=focus?-.37*L:-.512*L;
    V.center.set(x+c*f,0,z+s*f);V.yaw=h+Math.PI/2;
    V.setCamera();V.ocean.update(time,V.center,V.camera,V.ships.values(),[],false);
    V.ocean.reflect(V.renderer,V.camera);
    if(V.finish)V.finish.draw(V);else V.renderer.render(V.scene,V.camera);
    ctx.drawImage(V.canvas,0,data.length*height,width,height);
    const ocean=V.ocean,buffer=ocean.ctx,w=buffer.canvas.width;
    const rgb=buffer.getImageData(0,0,w,w).data;
    const scale=w/ocean.u.washSize.value;
    let total=0,white=0,core=0,coreCount=0,wave=0,edge=0,maximum=0;
    for(let i=0;i<w*w;i++){
     const red=rgb[i*4]/255;
     const dx=((i%w)+.5-w*.5)/scale,dz=(Math.floor(i/w)+.5-w*.5)/scale;
     const X=dx*c+dz*s+f,Z=Math.abs(dz*c-dx*s);
     total+=red;
     if(red>.53)white++;
     maximum=Math.max(maximum,red);
     if(X<-.58*L&&X>-1.34*L&&Z<B*.22){core+=red;coreCount++}
     if(X<-.58*L&&X>-1.34*L&&Z>B*.7){wave+=red;edge=Math.max(edge,red)}
    }
    const round=v=>Math.round(v*1e4)/1e4;
    data.push({name,total:round(total/scale**2),white:round(white/scale**2),core:round(core/Math.max(1,coreCount)),wave:round(wave/scale**2),edge:round(edge),peak:round(maximum),samples:ship.trail.length});
   }
   start(true);
   sail(3,11.4);sail(13,11.4);snap('满帆直航');
   sail(9,11.4,.117);snap('转向');
   sail(6,2.15,0,0);snap('收帆减速');
   sail(2,0,0,0);sail(3,0,0,0);snap('停船三秒');
   start(false);sail(3,11.4);sail(13,11.4);snap('双轴推进');
   start(false);v.pivot=1;sail(3,0,.139,0);snap('原地差速',true);
   start(true);sail(4,2.15,0,.35);sail(13,2.15,0,.35);snap('持续微速');
   return {data,picture:poster.toDataURL('image/png')};
  },{width,height});
  reports.push(packet);await tab.close();
 }
 const [a,b]=reports.map(r=>r.data);
 const tab=await browser.newPage();
 const image=await tab.evaluate(async({reports,width,height})=>{
  const c=document.createElement('canvas');c.width=2*width;c.height=height*reports[0].data.length;
  const ctx=c.getContext('2d');ctx.font='bold 13px "Microsoft YaHei"';
  for(const [j,report] of reports.entries()){
   const img=new Image();img.src=report.picture;await img.decode();ctx.drawImage(img,j*width,0);
   for(const [i,{name}] of report.data.entries()){
    const x=width*j,y=height*i;
    ctx.fillStyle='#07141bdf';ctx.fillRect(x,y,139,24);
    ctx.fillStyle='#ffecbd';ctx.fillText((j?'调整后  ·  ':'调整前  ·  ')+name,x+8,y+17);
   }
  }
  return c.toDataURL('image/png').split(',')[1];
 },{reports,width,height});
 writeFileSync(resolve(folder,out+'.png'),Buffer.from(image,'base64'));
 writeFileSync(resolve(folder,out+'.json'),JSON.stringify({first,last,width,height,before:a,after:b,errors},null,1));
 for(const [i,r] of b.entries())console.log(r.name,a[i].total,r.total,'core',a[i].core,r.core,'waves',a[i].wave,r.wave,'white',a[i].white,r.white);
 assert.deepEqual(errors,[]);
 assert.ok(b[0].core<a[0].core*.19&&b[0].wave>5);
 assert.ok(b[3].total<.01&&b[5].total>1&&b[5].wave<.01);
 assert.ok(b[4].core>b[0].core*2);
 assert.ok(b[6].total<b[0].total*.16);
}finally{await browser.close()}
