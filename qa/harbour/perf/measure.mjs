// Browser-side harness. Wrappers measure the application's own RAF, renderer,
// effects and persistence. No video capture, gl.finish(), readPixels(), or
// synchronous query result in the sampling loop.
import '../../../src/main.js';
import {step} from '../../../src/sim/battle.js';
import {minimap} from '../../../src/ui/helmUI.js';
const a=window.__brass,now=()=>performance.now();
let before,after;
const loop=a.frameLoop;
a.frameLoop=timestamp=>{
 if(!before)return loop(timestamp);
 const token=before(timestamp);
 try{return loop(timestamp)}finally{after(token)}
};
const frames=n=>new Promise(resolve=>{
 const wait=()=>--n<=0?resolve():requestAnimationFrame(wait);
 requestAnimationFrame(wait);
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const add=(q,key,v)=>{q[key]=(q[key]||0)+v};
export async function bench({scene,source,quality=2,seconds=12,gpuPeriod=5,probe='base',warmup=2.5,full=true,rate=1,legacyWash=false}){
 const battle=['first','barrage'].includes(scene),arm=scene==='barrage';
 const data={scene,quality,seconds,probe,gpuPeriod,warmup,rate,legacyWash,rows:[],tasks:[],animation:[]};
 const observer=(kind,append)=>{
  if(!PerformanceObserver.supportedEntryTypes.includes(kind))return;
  const obs=new PerformanceObserver(list=>list.getEntries().forEach(append));
  obs.observe({type:kind});return obs;
 };
 const o=a.audio,connect=o.connect.bind(o);
 o.connect=ctx=>connect(ctx,ctx.createMediaStreamDestination());
 a.options.quality=quality;a.options.mute=probe==='mute';a.settings();
 o.unlock();await o.ready;
 a.ensureView();const v=a.view;
 await v.ocean.skyReady;
 const r=v.renderer,gl=r.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
 const ext=gpuPeriod?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null;
 data.hardware={renderer:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),gpuTimer:!!ext,
  parallelShaders:!!gl.getExtension('KHR_parallel_shader_compile'),devicePixelRatio:devicePixelRatio,
  width:v.width,height:v.height,pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight],surface:gl.getContextAttributes(),focus:document.hasFocus()};
 const start=now();
 if(arm&&probe.includes('software-mini')){
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,opts){
   if(this.id==='miniSea'&&type==='2d')return original.call(this,type,{...opts,willReadFrequently:true});
   return original.call(this,type,opts);
  };
 }
 if(arm)a.launch(source);
 else if(battle){a.reset(source);a.launch(source.battle.spec)}
 else{
  a.reset(source);a.castOff();
  if(scene==='bow'){a.nav.action('view');a.nav.action('view')}
  a.nav.paused=true;a.nav.rate=rate;
 }
 const d=a.d,n=a.nav,w=d?.w,ship=()=>n?.lead||d?.leader;
 if(battle){
  d.rate=rate;d.paused=true;
  if(arm){
   step(w,43*20);d.lastEffect=w.event;d.hud.last=w.event;d.refresh=0;
   d.frame(0);
  }
 }
 const eager=probe==='sprites'||probe==='allfx'||probe==='line'||probe==='materials';
 const fxMeshes=v.scene.children.filter(o=>[435,440,454].includes(o.renderOrder)&&o.material);
 if(eager){
  const test=fxMeshes.filter(o=>probe==='allfx'||probe==='line'&&o.renderOrder===435||probe==='sprites'&&o.renderOrder!==435);
  const normal=v.effects.finish.bind(v.effects);
  let first=true;
  v.effects.finish=()=>{
   normal();
   for(const mesh of fxMeshes){
    const count=mesh.geometry.instanceCount??mesh.geometry.drawRange.count;
    mesh.visible=count>0||first&&test.includes(mesh);
   }
   first=false;
  };
 }
 const intro=()=>({page:a.page,ships:w?.ships?.length??n?.n.fleet?.length,
  sky:v.weather,mode:n?.mode??(d?.bridge?'bridge':'tactical'),time:w?.time??n?.n.time,at:[ship()?.x,ship()?.z],speed:ship()?.speed,
  programs:r.info.programs?.length,geometries:r.info.memory.geometries,textures:r.info.memory.textures,
  camera:v.distance,maxRate:n?.convoy.rate??d?.rate,visible:!document.hidden,paused:!!(d?.paused||n?.paused)});
 data.setupMs=now()-start;
 // Only optional diagnostic runs change presentation properties, in memory.
 if(probe==='no-shadow')r.shadowMap.enabled=false;
 if(probe==='no-reflect')v.ocean.reflect=()=>{};
 if(probe==='no-post'||probe==='no-color')v.finish=null;
 if(probe==='no-color')r.shadowMap.enabled=false;
 if(probe==='no-hud'&&battle){d.hud.draw=()=>{};d.updatePanel=()=>{}}
 if(probe==='no-fx'){v.effects.update=()=>{};v.effects.finish=()=>{}}
 if(probe==='no-geometry')r.render=()=>{};
 // A fixed 20 Hz battle tick may render several times before the next
 // motion update. Never apply these private probes outside battle.
 const counts=data.duplicates={wash:0,skipWash:0,equalWash:0,hud:0,skipHud:0,shadow:0,skipShadow:0};
 if(arm){
  data.mapContext=document.querySelector('#miniSea')?.getContext('2d')?.getContextAttributes();
  if(probe==='no-cache'||legacyWash)v.ocean.sameWash=()=>false;
  if(probe==='no-panel')d.updatePanel=()=>{};
  if(probe==='alternate'){
   const original=d.updatePanel.bind(d);let everyOther=false;
   d.updatePanel=()=>{
    if(!item)return original();
    everyOther=!everyOther;
    item.onlyMap=everyOther;
    if(everyOther)return minimap(d);
    return original();
   };
  }
  const layers=probe.includes('battery-layer')?'#batteryDetail':
    probe.includes('deck-layer')?'.orderDeck':
    probe.includes('all-layer')?'.orderDeck,.battleWing,.warHeader,.warRadio,.targetBox':
    probe.includes('wing-layer')?'.battleWing':
    probe.includes('hud-layer')?'.fightHud':null;
  if(layers)for(const el of document.querySelectorAll(layers))el.style.willChange='transform';
  if(probe.includes('no-battery')){
   const el=document.querySelector('#batteryDetail');
   if(el)Object.defineProperty(el,'innerHTML',{set(){}});
  }
  if(probe.includes('no-list')){
   for(const el of document.querySelectorAll('.unitInfo,.flagNum'))
    Object.defineProperty(el,el.className==='unitInfo'?'innerHTML':'textContent',{set(){}});
  }
  if(probe.includes('no-ornament')){
   const style=document.createElement('style');
   style.textContent='.fightHud .orderDeck:before,.fightHud .miniBox:before,.fightHud .infoBrief:before{display:none!important}';
   document.head.append(style);
  }
  if(probe==='mini-only')d.updatePanel=()=>minimap(d);
  if(probe==='no-mini')document.querySelector('#miniSea').getContext=()=>null;
  if(probe.includes('memo')){
   const stats=data.panelWrites={};
   // QA only. Intercept the existing nodes to compare the exact string the
   // game assigned. Avoid reading/parsing HTML on the steady-state path.
   function memo(selector,field){
    const {get,set}=Object.getOwnPropertyDescriptor(field==='innerHTML'?Element.prototype:Node.prototype,field);
    const statsRow=stats[selector]=[0,0];
    for(const el of document.querySelectorAll('.fightHud '+selector)){
     let value;
     Object.defineProperty(el,field,{configurable:true,get,set(v){
      statsRow[0]++;
      if(v===value){statsRow[1]++;return}
      set.call(this,v);value=v;
     }});
    }
   }
   for(const css of ['.unitInfo','.flagNum'])memo(css,css==='.unitInfo'?'innerHTML':'textContent');
   if(probe!=='memo-wing'){
    for(const css of ['#weather','.controls .iconOnly','.pauseBanner','.miniCount','#batteryDetail','.warRadio','.targetBox'])memo(css,'innerHTML');
    for(const css of ['#battleGoal','.battleClock','#castTime','#auxTime','.castButton .grow b'])memo(css,'textContent');
   }
  }
  if(v.ocean.sameWash){
   const same=v.ocean.sameWash.bind(v.ocean);
   counts.cacheCalls=counts.reused=0;
   v.ocean.sameWash=(...args)=>{
    counts.cacheCalls++;
    const skip=same(...args);
    if(skip)counts.reused++;
    return skip;
   };
  }
  const paint=v.ocean.paintWash.bind(v.ocean);
  let oldT,oldX,oldZ,oldSize,oldReefs;
  v.ocean.paintWash=(ships,reefs,size,origin,t)=>{
   counts.wash++;
   const same=oldT===t&&oldX===origin.x&&oldZ===origin.z&&oldSize===size&&oldReefs===reefs;
   if(same)counts.equalWash++;
   if(same&&probe.includes('wash')){counts.skipWash++;return}
   oldT=t;oldX=origin.x;oldZ=origin.z;oldSize=size;oldReefs=reefs;
   return paint(ships,reefs,size,origin,t);
  };
  if(probe.includes('chart')){
   const old=d.hud.draw.bind(d.hud);
   let lastT,ox,oz,oy,op,od,oa;
   d.hud.draw=t=>{
    counts.hud++;
    const same=t===lastT&&v.center.x===ox&&v.center.z===oz&&v.center.y===oy&&
      v.pitch===op&&v.distance===od&&v.yaw===oa;
    if(same){counts.skipHud++;return}
    lastT=t;ox=v.center.x;oz=v.center.z;oy=v.center.y;op=v.pitch;od=v.distance;oa=v.yaw;
    return old(t);
   };
  }
  if(probe.includes('shade')){
   const old=v.setCamera.bind(v);r.shadowMap.autoUpdate=false;
   let lastT,ox,oz,oy,od;
   v.setCamera=()=>{
    old();counts.shadow++;
    const same=lastT===w.time&&ox===v.center.x&&oy===v.center.y&&oz===v.center.z&&od===v.distance;
    if(same){counts.skipShadow++;return}
    lastT=w.time;ox=v.center.x;oy=v.center.y;oz=v.center.z;od=v.distance;
    r.shadowMap.needsUpdate=true;
   };
  }
 }
 let item;
 const wrap=(obj,fn,field,track)=>{
  if(typeof obj?.[fn]!=='function')return;
  const original=obj[fn];
  obj[fn]=function(...args){
   if(!item)return original.apply(this,args);
   const start=now();
   try{return original.apply(this,args)}
   finally{
    add(item,field,now()-start);
    if(track)track(item,args);
   }
  };
 };
 if(full){
  wrap(a,'persist','save');wrap(v,'render','view');wrap(v,'updateModels','models');
  wrap(v.effects,'update','effects');wrap(v.effects,'finish','effects');wrap(v.picture,'update','picture');
  wrap(v.islands?.userData,'stream','terrain');wrap(v.ocean,'update','sea');
  wrap(v.ocean,'reflect','reflect');wrap(v.finish,'draw','finish');
  wrap(v.pilothouse,'update','cabin');wrap(n?.convoy,'advance','orders');wrap(n,'labels','labels');
  wrap(n,'updateModels','sync');wrap(d,'events','dispatch');wrap(d?.hud,'draw','hud');wrap(d,'updatePanel','panel');
  wrap(o,'machinery','machinery');wrap(o,'speak','speak');wrap(o,'tick','audio');
  wrap(r,'render','render',(q,args)=>{
   const info=r.info.render,main=args[0]===v.scene;
   add(q,'passes',1);add(q,'draws',info.calls);add(q,'tris',info.triangles);
   if(main){add(q,'mainDraws',info.calls);add(q,'mainTris',info.triangles)}
   else add(q,'otherDraws',info.calls);
  });
 }
 if(['materials','sprites','line','allfx','trace'].includes(probe)){
  data.materials=[];data.particles=fxMeshes.map(m=>[m.renderOrder,m.material?.type,m.geometry?.instanceCount]);
  const real=r.renderBufferDirect;
  const tracked=new WeakSet();
  r.renderBufferDirect=function(cam,scene,geometry,material,object,group){
   if(tracked.has(material))return real.call(this,cam,scene,geometry,material,object,group);
   tracked.add(material);
   const n=r.info.programs.length,t=now();
   const result=real.call(this,cam,scene,geometry,material,object,group);
   const p=r.properties.get(material).currentProgram;
   data.materials.push({sim:w?.time,time:now()-t,sequence:object?.renderOrder,type:material.type,
    geometry:geometry.type,attrs:Object.keys(geometry.attributes),range:[geometry.drawRange.count,geometry.instanceCount],
    id:p?.id,name:p?.name,growth:r.info.programs.length-n,live:!!item});
   return result;
  };
 }
 await frames(12);await sleep(warmup*1000);await frames(3);
 data.warmed=now()-start;
 await window.metricsStart?.();
 for(const name of Object.keys(counts))counts[name]=0;
 for(const row of Object.values(data.panelWrites||{}))row.fill(0);
 const priorEvents=w?.event??0;
 let firing=0,previousEvent=priorEvents;
 let measured=0,ignored=0,gpuErrors=0;
 const inflight=[];
 const poll=()=>{
  while(inflight.length){
   const [query,q]=inflight[0];
   if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))break;
   const ns=gl.getQueryParameter(query,gl.QUERY_RESULT);
   if(ns>0&&ns<1e9)q.gpu=ns/1e6;
   else gpuErrors++;
   gl.deleteQuery(query);inflight.shift();
  }
 };
 const task=observer('longtask',e=>data.tasks.push([e.startTime,e.duration]));
 const frame=observer('long-animation-frame',e=>data.animation.push([e.startTime,e.duration,e.blockingDuration,e.renderStart,e.styleAndLayoutStart]));
 await new Promise((resolve,reject)=>{
  let last,lastNow,done=false;
  const alive=()=>!document.hidden&&!a.graphicsError&&!a.modal&&
   (battle?!d.paused&&!d.finished:!n.paused&&!n.panel&&!n.n.report);
  const watchdog=setTimeout(()=>reject(Error('No active frame in '+scene)),(seconds+18)*1000);
  before=t=>{
   const began=now();
   if(!alive()){ignored++;last=lastNow=null;return}
   if(last){
    const dt=t-last.t;
    last.dt=dt;last.wall=began-lastNow;
    if(dt>0)measured+=dt;
   }else if(!data.origin)data.origin=began;
   if(measured>=seconds*1000)return;
   const q=item={t,start:began};
   last=q;lastNow=began;
   if(ext){
    if(inflight.length&&data.rows.length%3===0)poll();
    if(data.rows.length%gpuPeriod===1||gpuPeriod===1){
     const query=gl.createQuery();
     gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
     q.tested=true;inflight.push([query,q]);
    }
   }
   q.mark=now();
   return q;
  };
  after=q=>{
   if(!q){
    if(measured>=seconds*1000&&!done){
     // Rendering continues while waiting for pending timer queries. Freeze
     // counters before the final non-measured RAF and those paused draws.
     data.duplicates={...counts};
     if(data.panelWrites)data.panelWrites=structuredClone(data.panelWrites);
     done=true;before=after=undefined;clearTimeout(watchdog);resolve();
    }
    return;
   }
   q.cpu=now()-q.mark;
   if(q.tested)gl.endQuery(ext.TIME_ELAPSED_EXT);
   if(w&&previousEvent!==w.event){
    for(const e of w.events)if(e.id>previousEvent){
     if(e.kind==='gun'){add(q,'guns',1);firing=q.t+370}
     else if(['hit','splash','detonate','down','glance'].includes(e.kind))add(q,'hits',1);
    }
    previousEvent=w.event;
   }
   q.firing=q.t<=firing;
   q.shaders=r.info.programs?.length;q.visible=v.ships.size;
   q.sim=w?.time??n?.n.time;
   q.overhead=now()-q.start-q.cpu;
   data.rows.push(q);item=null;
  };
  if(battle)d.paused=false;else n.paused=false;
  data.begin=intro();
 });
 data.end=intro();data.active=measured;data.ignored=ignored;
 if(battle)d.paused=true;else n.paused=true;
 await window.metricsEnd?.();
 for(let k=0;k<40&&inflight.length;k++){await frames(1);poll()}
 await sleep(150);task?.disconnect();frame?.disconnect();
 data.timer={missing:inflight.length,bad:gpuErrors,disjoint:ext&&gl.getParameter(ext.GPU_DISJOINT_EXT)};
 if(arm&&probe==='pixels'){
  // Compare after timing so synchronous readback never biases measured frames.
  const sea=v.ocean,canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const read=()=>{ctx.drawImage(sea.ctx.canvas,0,0);return new Uint32Array(ctx.getImageData(0,0,1024,1024).data.buffer)};
  const lead=[...v.ships.values()].find(s=>s.model.visible);
  const compare=reason=>{
   const before=sea.wash.version;
   sea.update(w.time,v.center,v.camera,v.ships,v.reefs,false,true);
   const after=sea.wash.version;
   sea.update(w.time,v.center,v.camera,v.ships,v.reefs,false,true);
   const repeated=sea.wash.version;
   const a=read();
   sea.paintWash(v.ships.values(),v.reefs,sea.u.washSize.value,v.center,w.time);
   const b=read();
   let changed=0,content=0;
   for(let i=0;i<a.length;i++){if(a[i]!==b[i])changed++;if(a[i]!==0xff000000)content++}
   data.pixels.push({reason,changed,content,first:after-before,repeat:repeated-after});
  };
  data.pixels=[];
  compare('paused');
  v.center.x+=23;compare('pan');
  v.camera.position.multiplyScalar(.36);compare('zoom');
  lead.model.visible=false;compare('lost');
  lead.model.visible=true;compare('found');
  lead.h+=.17;compare('turn');
 }
 data.errors={graphics:a.graphicsError||false,modal:a.modal?.kind,battleFinished:d?.finished,impact:n?.n.impacts};
 return data;
}
