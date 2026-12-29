// Compare two draws at identical sea, camera and model time.
import {chromium} from 'playwright-core';
import {loadRigBundle} from './qa-rig-input.mjs';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const key=process.argv[2]||'live';
assert.match(key,/^[a-zA-Z0-9_-]+$/);
const folder=resolve('qa/rigs'),file=resolve(folder,key+'.js');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update']});
const errors=[];
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.setContent('<!doctype html><style>body{margin:0;overflow:hidden}</style><canvas></canvas>');
 await loadRigBundle(p,file);
 const result=await p.evaluate(()=>{
  const {SeaView,vessel}=rigQA;
  const V=new SeaView(document.querySelector('canvas'),2);
  V.landscape(false,1,[{id:1,x:-149,z:-35,height:55,r:76},{id:2,x:181,z:77,height:52,r:68}]);
  V.setWeather('fair');V.harbor=false;V.wind=2.5;
  for(const [j,type] of ['kite','swift','clipper','heron','bastion','freight'].entries()){
   const v=Object.assign(vessel(type,j+1),{x:(j%3-1)*78,z:j>2?-46:51,h:j>2?Math.PI:0,speed:6,canvas:1,shaft:7,telegraph:2});
   V.setShip(v,1);
  }
  V.yaw=Math.PI*.5;V.center.set(0,9,0);
  const gl=V.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const poster=document.createElement('canvas');poster.width=928;poster.height=261*5;
  const ctx=poster.getContext('2d'),metrics=[];
  let row=0;
  const draw=()=>{
   V.ocean.update(3.45,V.center,V.camera,V.ships.values(),V.reefs,false);
   V.ocean.reflect(V.renderer,V.camera);
   if(V.finish)V.finish.draw(V);else V.renderer.render(V.scene,V.camera);
  };
  for(const [d,a] of [[710,1.22],[620,.9],[460,.76],[375,.83],[147,.31]]){
   V.distance=d;V.pitch=a;V.updateModels(3.45,.03);V.setCamera();
   V.effects.update(3.45,.03,V);V.effects.finish();V.ocean.u.mirrorOn.value=1;draw();
   const values=[];
   for(const mode of [1,0]){
    V.ocean.u.mirrorOn.value=mode;draw();
    const rgb=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb);values.push(rgb);
    const x=(1-mode)*464,y=row*261;
    ctx.drawImage(V.canvas,x,y,464,261);
    ctx.fillStyle='#081822cc';ctx.fillRect(x,y,230,24);
    ctx.fillStyle='#ffdba2';ctx.font='bold 15px sans-serif';ctx.fillText(d+'m, '+a+'rad, mirror '+(mode?'ON':'OFF'),x+6,y+17);
   }
   let diff=0,mild=0,strong=0,very=0,highest=0;
   const [first,last]=values;
   for(let j=0;j<first.length;j+=4){
    const r=Math.abs(first[j]-last[j]),g=Math.abs(first[j+1]-last[j+1]),b=Math.abs(first[j+2]-last[j+2]);
    const m=Math.max(r,g,b);
    highest=Math.max(highest,m);diff+=r+g+b;
    if(m>6)mild++;if(m>20)strong++;if(m>45)very++;
   }
   const percent=t=>+(100*t/(w*h)).toFixed(4);
   metrics.push({d,a,mean:+(diff/(3*w*h)).toFixed(3),max:highest,over6:percent(mild),over20:percent(strong),over45:percent(very)});
   row++;
  }
  return {metrics,poster:poster.toDataURL('image/png').split(',')[1]};
 });
 console.log(result.metrics);writeFileSync(resolve(folder,'reflection-'+key+'.json'),JSON.stringify(result.metrics));
 writeFileSync(resolve(folder,'reflection-'+key+'.png'),Buffer.from(result.poster,'base64'));
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
