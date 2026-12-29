// Ship-only benchmark. The two fleets, camera and timing sequence are fixed.
// No application bundle, remote server, player profile or save is touched.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {loadRigBundle} from './qa-rig-input.mjs';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const args=process.argv.slice(2);
const option=(key,fallback)=>args.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??fallback;
const out=option('out','live'),base=option('base',out);
for(const key of [base,out])assert.match(key,/^[A-Za-z0-9_-]+$/);
const folder=resolve('qa/rigs'),bundle=resolve(folder,base+'.js');
mkdirSync(folder,{recursive:true});
if(base===out){
 assert.ok(!existsSync(bundle),'Use a new --out directory name for a new build');
 await build({stdin:{contents:`import * as T from 'three';
import {SeaView} from './src/view/sea.js';
import {Pilothouse} from './src/view/pilothouse.js';
import {makeShip,updateFlag,makeFlag} from './src/view/ships.js';
import {updateMachines} from './src/view/sculpt.js';
import {HULLS,TYPES,vessel,stats} from './src/game/hulls.js';
import {createBattle,tick,step} from './src/sim/battle.js';
import {steerShip} from './src/game/shiphandling.js';
window.rigQA={T,SeaView,Pilothouse,makeShip,makeFlag,updateFlag,updateMachines,HULLS,TYPES,vessel,stats,steerShip,createBattle,tick,step};`,resolveDir:process.cwd()},bundle:true,format:'iife',platform:'browser',target:'chrome110',minify:true,define:{__DEV__:'true'},loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'},outfile:bundle});
}
if(args.includes('--bundle'))process.exit(0);
const width=+option('width','672'),height=+option('height','378'),frames=+option('frames','16');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--enable-unsafe-swiftshader']});
const stress=args.includes('--stress'),combat=args.includes('--combat');
assert.ok(!combat||!stress,'Select either normal game combat or synthetic bursts');
const data={width,height,frames,base,out,stress,combat,errors:[],records:[]};
try{
 for(const key of option('scenes','6-0,12-0,12-1').split(',')){
  assert.match(key,/^\d+\-[0123]$/);
  const [n,quality]=key.split('-').map(Number);
  const p=await browser.newPage({viewport:{width,height}});
  p.on('pageerror',e=>data.errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')data.errors.push(e.text())});
  await p.setContent('<!doctype html><style>body{margin:0;overflow:hidden}</style><canvas id="stage"></canvas>');
  await loadRigBundle(p,bundle);
  const rec=await p.evaluate(async({n,quality,frames,stress,combat})=>{
   const {T,createBattle,SeaView,step}=rigQA;
   const V=new SeaView(document.querySelector('#stage'),quality);
   const r=V.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
   V.harbor=false;V.wind=2.5;V.setWeather('fair');V.distance=n>9?620:500;V.pitch=.90;V.yaw=Math.PI*.5;V.center.set(0,8,0);
   const kinds=['kite','swift','winch','heron','freight','clipper','crown','regent','tug','weaver','vigil','bastion'];
   const w=createBattle({friends:kinds.slice(0,n/2),enemies:kinds.slice(n/2,n),map:1,weather:'fair',seed:7,reefs:[],setup:'meeting'});
   w.wind=V.wind;
   V.picture.attach(w);const lod=n>9?2:1;
   const load=performance.now();
   for(const [i,u] of w.ships.entries()){
    const j=i%(n/2),row=Math.floor(j/3);
    Object.assign(u,{x:(j%3-1)*123+row*29,z:(u.team?-1:1)*(57+row*83),h:u.team?Math.PI:0,canvas:1,speed:8,telegraph:3,rudder:0});
    if(combat){
     delete u.canvas;delete u.telegraph;
     Object.assign(u,{auto:true,autoOrders:true,fireAtWill:true,throttle:.68});
    }
    V.setShip(u,lod,u.team?1:u.paint);
   }
   const spawn=performance.now()-load,results=[],sim=[];
   // Isolate model upkeep. No renderer, physics or controls in this loop.
   for(let j=0;j<11;j++){
    const start=performance.now();
    for(let i=0;i<60;i++){V.updateModels(i/60,1/60);V.effects.update(i/60,1/60,V);V.effects.finish()}
    if(j)sim.push((performance.now()-start)/60);
   }
   let t=0,maxParticles=0;const pixel=new Uint8Array(4);
   r.info.autoReset=false;
   const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   for(let j=0;j<frames+4;j++){
    await yieldFrame();r.info.reset();const stamp=performance.now();
    t=(j+1)/30;
    if(combat){step(w);t=w.time}
    else for(const u of w.ships)u.x+=u.team?-.25:.25;
    if(stress){
     if(j%5===0)for(const [i,u] of w.ships.entries()){
      const dir=u.team?Math.PI*.5:-Math.PI*.5;
      const side=u.team?1:-1;
      for(let k=0;k<3;k++)V.effects.event({kind:'gun',x:u.x+(k-1)*12,z:u.z+side*5,y:4,dir});
      V.effects.event({kind:'splash',x:u.x-22,z:u.z+side*42});
      if(i%3===0)V.effects.event({kind:'hit',x:u.x,z:u.z,y:7});
     }
     for(const u of w.ships){u.rudder=.81*Math.sin(t);u.canvas=.617+.348*Math.sin(t*2.11)}
    }
    V.render(t,combat?.05:1/30);
    maxParticles=Math.max(maxParticles,V.effects.queue.length+V.effects.sparks.length);
    const posted=performance.now()-stamp;
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const ms=performance.now()-stamp;
    if(j>=4)results.push({ms,posted,calls:r.info.render.calls,triangles:r.info.render.triangles});
   }
   const ratio=values=>{values=[...values].sort((a,b)=>a-b);return {p50:values[Math.floor(values.length*.5)],p90:values[Math.floor(values.length*.9)]}};
   return {n,quality,lod,gpu,spawn,maxParticles,shots:w.ships.reduce((s,u)=>s+(u.score?.shots||0),0),visible:[...V.ships.values()].filter(s=>s.model.visible).length,triangles:ratio(results.map(a=>a.triangles)),calls:ratio(results.map(a=>a.calls)),synced:ratio(results.map(a=>a.ms)),submitted:ratio(results.map(a=>a.posted)),models:ratio(sim),results,sim};
  },{n,quality,frames,stress,combat});
  if(!combat)assert.equal(rec.visible,n);
  else assert.ok(rec.shots>0,'No rounds fired');
  const {results,sim,...summary}=rec;
  console.log(JSON.stringify(summary));data.records.push(rec);
  if(!args.includes('--no-png'))await p.screenshot({path:resolve(folder,out+'-'+key+'.png')});
  await p.close();
 }
 assert.deepEqual(data.errors,[]);
}finally{writeFileSync(resolve(folder,out+'.json'),JSON.stringify(data,null,1));await browser.close()}
