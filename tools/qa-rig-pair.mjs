// Two independent frozen bundles share a single headless window. Reverse
// their submission order every frame to reduce CPU/GPU clock drift bias.
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {loadRigBundle} from './qa-rig-input.mjs';
import assert from 'node:assert/strict';
const option=(key,fallback)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??fallback;
const width=+option('width','1920'),height=+option('height','1080'),frames=+option('frames','96');
const before=option('before','before'),after=option('after','live'),out=option('out','paired'),folder=resolve('qa/rigs');
for(const label of [before,after,out])assert.match(label,/^[A-Za-z0-9_-]+$/);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--enable-unsafe-swiftshader']});
const errors=[],records=[],tryMirror=process.argv.includes('--skip-distant-mirror');
try{
 for(const scene of option('scenes','6-1,12-1,12-2').split(',')){
  assert.match(scene,/^(6|12)-[0123]$/);
  const [n,quality]=scene.split('-').map(Number);
  const p=await browser.newPage({viewport:{width,height}});
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.setContent('<!doctype html><style>body{margin:0;overflow:hidden}canvas{position:absolute;inset:0}</style><canvas></canvas><canvas></canvas>');
  for(const key of [before,after]){
   const path=resolve(folder,key+'.js');
   await loadRigBundle(p,path);
   await p.evaluate(()=>{(window.suites??=[]).push(window.rigQA)});
  }
  const stats=await p.evaluate(async ({n,quality,frames,tryMirror})=>{
   function create({createBattle,SeaView},slot){
    const V=new SeaView(document.querySelectorAll('canvas')[slot],quality);
    const r=V.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    V.harbor=false;V.wind=2.5;V.setWeather('fair');V.distance=n>9?620:500;V.pitch=.90;V.yaw=Math.PI*.5;V.center.set(0,8,0);
    if(slot&&tryMirror&&V.distance>=460&&V.pitch>.76)V.ocean.u.mirrorOn.value=0;
    const kinds=['kite','swift','winch','heron','freight','clipper','crown','regent','tug','weaver','vigil','bastion'];
    const w=createBattle({friends:kinds.slice(0,n/2),enemies:kinds.slice(n/2,n),map:1,weather:'fair',seed:7,reefs:[],setup:'meeting'});
    w.wind=V.wind;V.picture.attach(w);
    const lod=n>9?2:1,start=performance.now();
    for(const [i,u] of w.ships.entries()){
     const j=i%(n/2),row=Math.floor(j/3);
     Object.assign(u,{x:(j%3-1)*123+row*29,z:(u.team?-1:1)*(57+row*83),h:u.team?Math.PI:0,canvas:1,speed:8,telegraph:3,rudder:0});
     V.setShip(u,lod,u.team?1:u.paint);
    }
    r.info.autoReset=false;
    const report={gpu,spawn:performance.now()-start,canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight],calls:[],triangles:[],ms:[],posted:[],fx:[],cpu:[]};
    const pixel=new Uint8Array(4);
    function submit(j){
     r.info.reset();const a=performance.now(),t=(j+1)/30;
     for(const u of w.ships){
      u.x+=u.team?-.25:.25;
      u.rudder=.81*Math.sin(t);u.canvas=.617+.348*Math.sin(t*2.11);
     }
     if(j%5===0)for(const [i,u] of w.ships.entries()){
      const dir=u.team?Math.PI*.5:-Math.PI*.5,side=u.team?1:-1;
      for(let k=0;k<3;k++)V.effects.event({kind:'gun',x:u.x+(k-1)*12,z:u.z+side*5,y:4,dir});
      V.effects.event({kind:'splash',x:u.x-22,z:u.z+side*42});
      if(i%3===0)V.effects.event({kind:'hit',x:u.x,z:u.z,y:7});
     }
     V.render(t,1/30);const b=performance.now();
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     const c=performance.now();
     if(j<15)return;
     report.calls.push(r.info.render.calls);report.triangles.push(r.info.render.triangles);
     report.fx.push(V.effects.queue.length+V.effects.sparks.length);
     report.ms.push(c-a);report.posted.push(b-a);
    }
    function simulate(j){
     const t=performance.now();
     for(let k=0;k<30;k++){V.updateModels(k/60,1/60);V.effects.update(k/60,1/60,V);V.effects.finish()}
     if(j>1)report.cpu.push((performance.now()-t)/30);
    }
    return {report,submit,simulate};
   }
   const runs=suites.map(create);
   function alternate(k,key){
    runs[k%2][key](k);runs[1-k%2][key](k);
   }
   for(let i=0;i<16;i++)alternate(i,'simulate');
   for(let i=0;i<frames+15;i++){
    await new Promise(requestAnimationFrame);alternate(i,'submit');
   }
   return runs.map(x=>x.report);
  },{n,quality,frames,tryMirror});
  const quantile=(a,f=.5)=>+[...a].sort((a,b)=>a-b)[Math.floor(a.length*f)].toFixed(3);
  const summary=stats.map(s=>({p50:quantile(s.ms),p90:quantile(s.ms,.9),p99:quantile(s.ms,.99),cpu:quantile(s.cpu),calls:quantile(s.calls),triangles:quantile(s.triangles),particles:Math.max(...s.fx)}));
  assert.equal(stats[0].gpu,stats[1].gpu);assert.deepEqual(stats[0].canvas,stats[1].canvas);
  console.log(scene,JSON.stringify(summary));
  records.push({n,quality,summary,stats});await p.close();
 }
 assert.deepEqual(errors,[]);
} finally {
 writeFileSync(resolve(folder,out+'.json'),JSON.stringify({width,height,frames,before,after,tryMirror,errors,records}));await browser.close();
}
