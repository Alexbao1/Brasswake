// Scripted Three.js eye checks and sail, trim and exhaust contact sheets.
// First run node tools/qa-rig-benchmark.mjs --out=rig --bundle
import {chromium} from 'playwright-core';
import {loadRigBundle} from './qa-rig-input.mjs';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const option=(key,fallback)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??fallback;
const prefix=option('out','sheet'),source=option('base','rig');
for(const k of [prefix,source])assert.match(k,/^[A-Za-z0-9_-]+$/);
const folder=resolve('qa/rigs'),bundle=resolve(folder,source+'.js');
const width=+option('width','400'),height=+option('height','224'),mode=option('mode','eyes'),quality=+option('quality','1'),lod=+option('lod','0'),can=+option('canvas','1'),wind=+option('wind','2.5'),drive=+option('drive','0');
const sail=process.argv.includes('--sail'),trim=+option('trim','0');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await browser.newPage({viewport:{width,height}});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await p.setContent('<!doctype html><html><body style="margin:0;overflow:hidden"><canvas id="stage"></canvas></body></html>');
 await loadRigBundle(p,bundle);
 const catalog=await p.evaluate(({quality})=>{
  const {SeaView,TYPES}=rigQA;
  const V=window.V=new SeaView(document.querySelector('#stage'),quality);
  V.harbor=false;V.windSpeed=8;V.setWeather('fair');
  window.poster=document.createElement('canvas');
  return TYPES;
 },{quality});
 const ships=option('hulls',catalog.join(',')).split(','),columns=mode==='eyes'?2:mode==='full'?1:4;
 const rows=+option('rows',String(Math.ceil(ships.length/Math.ceil(ships.length/6))));
 for(let off=0;off<ships.length;off+=rows){
  const subset=ships.slice(off,off+rows);
  await p.evaluate(({columns,width,height,n})=>{poster.width=width*columns;poster.height=height*n},{columns,width,height,n:subset.length});
  for(const [row,type] of subset.entries())await p.evaluate(({mode,type,columns,row,lod,width,height,can,wind,drive,sail,trim})=>{
   const {vessel,T,HULLS,updateMachines}=rigQA;
   const ctx=poster.getContext('2d'),v=vessel(type,1),s=HULLS[type],L=s.length;
   v.fit[1]=drive;
   if(sail)v.drivetrain='sail';
   Object.assign(v,{x:0,z:0,h:0,speed:0,rudder:0,telegraph:0,canvas:can});
   const ship=V.setShip(v,lod);
   V.distance=mode==='eyes'?L*1.35:L*1.02;
   V.pitch=.165;V.yaw=1.346;V.center.set(0,s.deck+(ship.model.userData.highest-s.deck)*.346,0);
   if(sail){
    if(!ship.model.userData.sailOnly)throw Error(type+' sail outfit missing');
    V.distance=1.48*L;V.yaw=.975;V.pitch=.232;V.center.y=ship.model.userData.highest*.436;
   }
   if(mode==='eyes')V.center.set(0,s.deck*1.26,0);
   V.setCamera();V.effects.reset();
   const names=mode==='eyes'?['pilotEye','bowEye']:mode==='anchor'?['weighed','paying out','anchor down','helm hard over']:mode==='brake'?['ahead','slow','coast','stopped']:['moored','hoist','starboard','port'];
   let time=2;
   for(let i=0;i<columns;i++){
    const eyes=mode==='eyes',brake=mode==='brake',single=mode==='full',gear=mode==='anchor',n=eyes||gear?3:brake&&i?14:i===1?22:95;
    V.wind=eyes||brake||single?wind:i===3?-1.54:1.54;
    for(let j=0;j<n;j++){
     time+=1/30;
     const u=(j+1)/n;
     v.speed=eyes?6:brake?i===0?11:i===1?11-7*u:i===2?4-4*u:0:single?6:[0,1,7,7][i];
     v.telegraph=brake?i===0?4:i===1?1:0:single||eyes?3:[0,1,3,3][i];
     v.rudder=eyes?0:[0,.5,1,-1][i];
     v.canvas=eyes||brake||single?can:[0,.48,1,1][i];
     if(sail)v.trim=eyes||brake||single?trim:[0,.379,.94,-.94][i];
     v.moored=!eyes&&!brake&&!single&&!gear&&!i;
     if(gear){v.anchorDepth=[0,.299,1,0][i];v.canvas=0;v.speed=0;v.rudder=i===3?.99:0}
     if(eyes&&j===0)updateMachines(ship,time,6,V.wind,8);
     if(brake)v.x+=v.speed/30;
     V.updateModels(time,1/30);V.effects.update(time,1/30,V);V.effects.finish();
    }
    if(eyes){
     const point=ship.model.userData[names[i]];
     if(!point)throw Error('Missing eye '+type);
     V.eye={ship,mode:i===0?'pilot':'bow',look:0,tilt:-.094};
     V.setCamera();
     V.eye=null;
    }else{
     V.center.x=v.x-L*.071;
     if(gear){
      const wanted=i===3?['skeg','tail']:['bower'];
      const target=ship.model.userData.mechanics.find(q=>wanted.includes(q.action.type));
      if(!target)throw Error('Missing gear '+type);
      const origin=target.mesh.parent.localToWorld(new T.Vector3(...target.p));
      V.distance=L*(i===3?.251:.176);V.pitch=i===3?.159:.213;V.yaw=i===3?2.4:1.297;
      V.center.copy(origin);V.center.y=i===3?1.48:origin.y-.018*L;
     }
     V.setCamera();
    }
    V.ocean.update(time,V.center,V.camera,V.ships.values(),V.reefs,false);
    V.ocean.reflect(V.renderer,V.camera);
    if(V.finish)V.finish.draw(V);else V.renderer.render(V.scene,V.camera);
    const x=i*width,y=row*height;
    ctx.drawImage(V.canvas,x,y,width,height);
    ctx.fillStyle='#07141Bdf';ctx.fillRect(x,y,154,22);
    ctx.font='bold 13px sans-serif';ctx.fillStyle='#ffe3af';ctx.fillText(type+'   '+(single?'full':names[i]),x+6,y+16);
   }
   V.clearShip(v.id);
  },{mode,type,columns,row,lod,width,height,can,wind,drive,sail,trim});
  const image=await p.evaluate(()=>poster.toDataURL('image/png').split(',')[1]);
  const path=resolve(folder,prefix+'-'+(off/rows+1)+'.png');
  writeFileSync(path,Buffer.from(image,'base64'));console.log(path);
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close()}
