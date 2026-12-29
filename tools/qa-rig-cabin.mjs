// Render from the real SeaView eye and verify pilothouse draw cost and visibility.
import {chromium} from 'playwright-core';
import {loadRigBundle} from './qa-rig-input.mjs';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const option=(key,fallback)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??fallback;
const prefix=option('out','sheet'),source=option('base','rig');
for(const k of [prefix,source])assert.match(k,/^[A-Za-z0-9_-]+$/);
const folder=resolve('qa/rigs'),bundle=resolve(folder,source+'.js');
const width=+option('width','1440'),height=+option('height','900'),quality=+option('quality','1');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await browser.newPage({viewport:{width,height}});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await p.setContent('<!doctype html><html><body style="margin:0;overflow:hidden"><canvas id="stage"></canvas></body></html>');
 await loadRigBundle(p,bundle);
 const results=await p.evaluate(({quality,width,height,type,weather})=>{
  const {Pilothouse,SeaView,vessel}=rigQA;
  const V=new SeaView(document.querySelector('#stage'),quality);
  const house=V.pilothouse=new Pilothouse(V);
  V.harbor=false;V.wind=2.5;V.setWeather(weather);
  V.distance=25;V.center.set(0,6,0);V.pitch=.10;V.yaw=Math.PI+.035;
  const item=V.setShip(Object.assign(vessel(type,1),{x:0,z:0,h:.035,speed:0,canvas:0,shaft:0,wheel:0,anchor:true,anchorDepth:1}),0);
  V.setShip(Object.assign(vessel('swift',2),{x:170,z:-64,h:1,speed:1.6,canvas:.83}),1);
  V.setShip(Object.assign(vessel('freight',3),{x:480,z:99,h:-2.57,speed:1.8,canvas:1}),1);
  const r=V.renderer,info=r.info;
  info.autoReset=false;
  V.eye={ship:item,mode:'pilot',look:0,tilt:-.093,observing:false};
  const frame=(look=0,tilt=-.093,observing=false,mode='pilot')=>{
   V.eye={...V.eye,look,tilt,observing,mode};info.reset();
   V.render(4,1/60);
   return {visible:house.root?.visible,top:house.top?.visible,calls:info.render.calls,triangles:info.render.triangles};
  };
  frame();frame();
  const records={fore:frame()};
  const fore=V.canvas.toDataURL();
  const board=document.createElement('canvas'),w=576,h=Math.round(height*w/width);
  board.width=2*w;board.height=3*h;
  const ctx=board.getContext('2d');
  Object.entries({fore:[],starboard:[.76],astern:[Math.PI],chart:[-.25,-.463],sun:[.52,.452,true],bow:[0,-.093,false,'bow']})
   .forEach(([key,args],i)=>{
    records[key]=frame(...args);
    ctx.drawImage(V.canvas,i%2*w,(i>>1)*h,w,h);
   });
  const mirror=house.root.children.every(c=>!c.layers.test(V.ocean.mirrorCamera.layers));
  // Compare the same scene without advancing smoke or other particles.
  frame();
  const frozen=()=>{
   info.reset();
   V.ocean.reflect(r,V.camera);
   if(V.finish)V.finish.draw(V);else r.render(V.scene,V.camera);
   return {visible:house.root.visible,calls:info.render.calls,triangles:info.render.triangles};
  };
  records.fore=frozen();
  house.update(null,4);records.noHouse=frozen();
  const meshTriangles=house.root.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
  const detached=house.root;house.dispose();V.pilothouse=null;
  return {fore,grid:board.toDataURL(),report:{quality,width,height,type,weather,meshTriangles,records,mirror,detached:detached.parent===null}};
 },{quality,width,height,type:option('type','kite'),weather:option('weather','fair')});
 const {records,mirror,detached,meshTriangles}=results.report;
 for(const name of ['fore','grid'])writeFileSync(resolve(folder,prefix+'-'+name+'.png'),Buffer.from(results[name].split(',')[1],'base64'));
 writeFileSync(resolve(folder,prefix+'.json'),JSON.stringify(results.report,null,2));
 console.log(JSON.stringify({...results.report,records:[records.fore,records.noHouse]}));
 assert.deepEqual(errors,[]);
 assert.ok(mirror&&detached&&records.fore.visible&&!records.bow.visible&&!records.sun.top);
 assert.equal(records.fore.calls-records.noHouse.calls,3);
 assert.equal(records.fore.triangles-records.noHouse.triangles,meshTriangles);
}finally{await browser.close()}
