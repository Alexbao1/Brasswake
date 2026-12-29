// Private rendering harness. Uses the production models, water and shaders but
// never loads player profile code, a network origin or the distributable game.
// node tools/qa-harbour.mjs --out=trial --ports=0,3 --views=moored,quay,pilot
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const opts=Object.fromEntries(process.argv.slice(2).map(s=>s.replace(/^--/,'').split('=')));
const label=opts.out||'trial';assert.match(label,/^[A-Za-z0-9-]+$/);
const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'qa','harbour',label);
assert.ok(!existsSync(out),'Use a new --out directory for each comparison');
mkdirSync(out,{recursive:true});
const ports=(opts.ports==='all'?'0,1,2,3,4,5,6,7':opts.ports||'0').split(',').map(Number);
const views=(opts.views||'moored,quay,pilot,near').split(',');
const times=(opts.times||'4.2').split(',').map(Number);
const [width,height]=(opts.size||'1280x720').split('x').map(Number);
const quality=+(opts.quality??1),vessel=opts.ship||'kite',sun=opts.weather||'fair';
const codec=opts.format==='png'?'png':'webp';
const shots=+(opts.frames??0);
const entry=`
 import {SeaView} from './src/view/sea.js';
 import {deckSetup,isWork} from './tools/qa-harbour-poses.mjs';
 import {shores,globalPoint,islands} from './src/game/archipelago.js';
 import {vessel,HULLS} from './src/game/hulls.js';
 import {PORTS} from './src/game/atlas.js';
 const log=console.error.bind(console);
 console.error=(message,...args)=>{if(String(message).includes('Computed radius'))log(message,new Error().stack);else log(message,...args)};
 const view=new SeaView(document.querySelector('canvas'),${quality});
 const {renderer}=view;
 view.resize(${width},${height});
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const card=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 const round=n=>+n.toFixed(3);
 const poseOf=(land,key,v,t)=>{
  const L=v.length,b=v.beam,shipZ=46+b*.5;
  const angles={
   // [look-at x,y,offset from coast, azimuth, elevation, distance, show ship]
   legacy:[0,L*.178,0,1.116,.159,L*1.74,1],
   legacyAft:[0,L*.178,0,-1.116,.159,L*1.74,1],
   legacyWharf:[-6,8,-94,1.29,.31,93,0],
   moored:[0,Math.max(L*.18,9),shipZ,1.16,.214,L*1.74,1],
   spring:[22,5.7,42,2.12,1.01,37,1],
   helm:[0,10,16,1.29,.008,532,0],
   bridge:[0,8,16,1.56,.017,1287,0],
   landing:[0,15,-14,1.19,.341,222,1],
   harbor:[0,21,-15,1.19,.319,260,1],
   deck:[3,8,-17,1.29,.014,117,0],
   close:[5,4.71,36.76,1.2,.14,15.7,0],
   landmark:[0,59,-110,1.79,.27,149,0],
   basin:[0,8,5,1.46,.68,174,0],
   crane:[45,10,14,1.24,.255,64,0],
   tug:[-27,5,18,1.4,.67,47,0],
   stores:[-54,13,-37,1.71,.22,77,0],
   gang:[11,5,36,1.05,.111,34,0],
   quay:[0,10,9,.937,.235,137,0],
   pilot:[0,8,10,2.53,.019,145,0],
   sailor:[-45,14,-43,1.464,.033,197,0],
   near:[0,6,23,Math.PI*.5,.952,370,1],
   island:[0,24,-98,1.98,.52,657,0],
   vista:[0,15,-130,1.58,.084,905,0],
   outer:[0,3,-59,1.571,.025,1915,0],
   map:[0,3,42,1.571,1.14,2240,1]
  };
  const [x,y,z,a,p,d,show]=angles[key]||[];if(!d)throw Error('Unknown view '+key);
  const legacy=key.startsWith('legacy');
  const c=legacy?{x,z}:globalPoint(land,x,land.r+z),boat=legacy?{x:0,z:0}:globalPoint(land,0,land.r+shipZ);
  return {x:c.x,z:c.z,y,yaw:legacy?a:a+land.yaw,pitch:p,d,show,legacy,boat:{...boat,h:legacy?0:land.yaw,length:L,beam:b,deck:v.deck,moored:!!show,speed:0,anchor:true,canvas:0,telegraph:0,rudder:0}};
 };
 let current=-1,work;
 window.sample=async({id,key,type,sun,t,frames})=>{
  const land=shores[id],job=isWork(key);
  const weather=sun==='port'?PORTS[id].sky:sun;
  let pose;
  if(job){
   const region='work'+key+id;
   if(region!==current){work?.dispose();work=deckSetup(view,id,key,type,weather,${opts.reverse==="1"});current=region}
   pose=work.pose(t);t=pose.time;
  }else{
   pose=poseOf(land,key,HULLS[type],t);
   const h=pose.boat;
   const region=id+(pose.legacy?1000:0);
   if(current!==region){
    work?.dispose();work=null;
    current=region;view.clearAll();
    if(pose.legacy)view.landscape(true,id);
    else view.landscape(true,id,islands,true);
    view.setWeather(weather);view.wind=-2.74;
   }
   if(pose.show&&!view.ships.size)view.setShip({...vessel(type,1),...h});
   if(!pose.show&&view.ships.size)view.clearAll();
   view.dockedPort=id;view.quayShip=pose.show&&!pose.legacy?h:null;
  }
  const state={yaw:pose.yaw,pitch:pose.pitch,quality:view.quality,port:id,ship:view.quayShip};
  view.center.set(pose.x,pose.y,pose.z);view.distance=pose.d;
  view.yaw=pose.yaw;view.pitch=pose.pitch;
  const streamTimes=[];
  for(let i=0;i<36;i++){
   const t0=performance.now();
   view.islands.userData.stream(view.center,view.distance,view.camera.aspect,t,state);
   streamTimes.push(round(performance.now()-t0));
  }
  const draw=time=>{if(work)work.draw(time);else view.render(time,1/60)};
  const sync=()=>{const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)};
  draw(t);sync();await new Promise(r=>requestAnimationFrame(r));
  const perf=[];
  for(let k=0;k<frames;k++){
   const begin=performance.now();draw(t+k/30);sync();
   perf.push(round(performance.now()-begin));
  }
  renderer.info.autoReset=false;renderer.info.reset();draw(t);sync();renderer.info.autoReset=true;
  let visible=0,models=0,tris=0,geometries=0;
  const all=new Set();
  view.islands.traverse(m=>{if(m.geometry){all.add(m.geometry);models++}});
  view.islands.traverseVisible(m=>{if(m.geometry){visible++;tris+=((m.geometry.index||m.geometry.attributes.position).count/3)*(m.isInstancedMesh?m.count:1)}});
  geometries=all.size;
  const bytes=[...all].reduce((s,g)=>s+Object.values(g.attributes).reduce((u,v)=>u+v.array.byteLength,0),0);
  const info={...renderer.info.render};
  const pixels=view.canvas.toDataURL('image/${codec}',.917).split(',')[1];
  return {card,id,key,pose,models,visible,tris,geometries,bytes,streamTimes,perf,info,pixels,glError:gl.getError()};
 };
`;
const bundle=await build({stdin:{contents:entry,resolveDir:root},write:false,platform:'browser',format:'iife',bundle:true,loader:{'.png':'dataurl','.svg':'text','.webp':'dataurl'},define:{__DEV__:'true'},target:'chrome110',charset:'utf8'});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
const errors=[],records=[];
try{
 let stage='initialisation';
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});
 p.on('console',m=>{if(m.type()==='error')errors.push(stage+' '+m.text().slice(0,1300))});
 p.on('pageerror',e=>errors.push(e.message));
 const home=pathToFileURL(resolve(root,'index.html')).href;
 await p.route('**/*',async route=>{
  if(route.request().url()===home)return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><canvas></canvas>'});
  errors.push('Unexpected request '+route.request().url().slice(0,96));return route.abort();
 });
 await p.goto(home);
 await p.addScriptTag({content:bundle.outputFiles[0].text});
 assert.ok(await p.evaluate(()=>typeof window.sample==='function'),errors.join(','));
 for(const id of ports)for(const key of views)for(const t of times){
  stage=key+' '+id+' '+t;
  const {pixels,...r}=await p.evaluate(q=>window.sample(q),{id,key,type:vessel,sun,t,frames:shots});
  assert.equal(r.glError,0);
  const file=id+'-'+key+(times.length>1?'-'+t:'')+'.'+codec;
  writeFileSync(join(out,file),Buffer.from(pixels,'base64'));
  records.push({...r,file});
  console.log(file,'scene',r.info.calls,r.info.triangles,'shore',r.visible,r.tris,'build ms',Math.max(...r.streamTimes),'frame ms',r.perf.join(','));
 }
}finally{
 writeFileSync(join(out,'summary.json'),JSON.stringify({label,opts,quality,width,height,records,errors},null,1));
 await b.close();
}
assert.deepEqual(errors,[]);
console.log('PASS',records.length,records[0]?.card);
