import {mirrorStrength} from './seaLight.js';
import {deckFrame} from './flightFrames.js';
import * as T from 'three';
import {pigments} from './pigments.js';
import { updateMachines } from './sculpt.js';
import { FleetPicture } from './fleet.js';
import { clearOfWater } from '../sim/world.js';
import { intelLevel, located } from '../sim/battleIntel.js';
import { Finish } from './finish.js';
import {realm,moveRealm} from './realm.js';
import {archipelago,dockyard} from './coast.js';
import {cruiseIslands,engagementCoast} from './archipelago.js';
import {Effects} from './effects.js';
import {HelmCamera} from './helmCamera.js';
import {updateWetDeck,updateDeckWash} from './wetDeck.js';
import { Ocean, WEATHER } from './ocean.js';
import {updateSignalHoists} from './signalHoists.js';
import {recordWake} from './wake.js';
import { makeShip, makeFlag } from './ships.js';
import { noiseTexture, craftMaterial } from './forge.js';
import { ShoreLighting, fitShoreSun } from './shoreLighting.js';
import {BayVisit} from './bayVisit.js';
import { TAU, clamp, lerp, D, angle, direction, xy, smooth } from '../math.js';
import { HULLS } from '../game/hulls.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function disposeTree(obj,except){
 const mats=new Set();
 obj.traverse(child=>{
  child.geometry?.dispose();
  if(child.material&&child.material!==except&&!child.material.userData?.sharedSkin)mats.add(child.material);
 });
 for(const m of mats)m.dispose();
 obj.removeFromParent();
}
export class SeaView{
 constructor(canvas,quality=2){
  this.canvas=canvas;this.clock=0;
  const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  renderer.setClearColor(0x163341);renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.055;
  renderer.shadowMap.enabled=quality>0;renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.quality=quality;this.finish=quality>0&&renderer.extensions.has('EXT_color_buffer_float')?new Finish(quality):null;
  this.scene=new T.Scene();this.scene.fog=new T.FogExp2(0xcabcae,.0008);
  this.sun=new T.DirectionalLight(0xffdea5,3);this.hemi=new T.HemisphereLight(0xc5ddec,0x9e9883,1.61);
  this.sun.castShadow=true;
  // Light reflected from the waves and a soft upper modelling light. The reflected
  // key is most visible when the camera looks directly into the sun.
  this.fill=new T.DirectionalLight(0xffdecb,.66);this.fill.target=this.sun.target;
  this.bounce=new T.DirectionalLight(0x77e6ff,.429);this.bounce.target=this.sun.target;
  this.scene.add(this.fill,this.bounce);
  this.scene.add(this.sun,this.hemi,this.sun.target);
  this.sun.shadow.mapSize.setScalar(quality>=2?2048:1024);this.sun.shadow.normalBias=.035;
  this.sun.shadow.bias=-.00018;this.sun.shadow.camera.near=.2;this.sun.shadow.camera.far=1800;
  this.camera=new T.PerspectiveCamera(38,1,.18,15000);
  this.center=V(0,10,0);this.yaw=1.02;this.pitch=.177;this.distance=133;
  this.noise=noiseTexture();
  this.material=craftMaterial(this.noise,pigments());this.ocean=new Ocean(this.scene,this.noise);
  this.shoreLighting=new ShoreLighting(this.noise);
  this.bayVisit=new BayVisit(this);
  this.ocean.u.mirrorOn.value=quality>0?1:0;
  this.wind=-2.74;this.sunDir=V();
  this.reefs=[];this.ships=new Map();this.harbor=true;
  this.effects=new Effects(this.scene,this.noise);
  this.picture=new FleetPicture(this);
  this.setWeather('sunset');this.resize();
 }
 landscape(harbor,id=0,reefs=[],cruise=false,contact=null){
  this.bayVisit?.dispose();
  this.picture.clear();this.harbor=harbor;this.reefs=reefs;
  this.ocean.surface.reset();
  this.ocean.bank.clear();
  this.dockedPort=harbor&&cruise?id:null;this.quayShip=null;
  this.eye=null;this.windSpeed=7;this.skyMode='';
  this.helmCamera=cruise&&!harbor?new HelmCamera():null;
  this.ocean.setSky?.(null);
  if(this.islands)disposeTree(this.islands,this.material);
  if(this.docks)disposeTree(this.docks,this.material);
  if(this.world)disposeTree(this.world.mesh,this.material);
  this.effects.reset();
  this.docks=null;
  this.islands=contact?engagementCoast(this.material,contact):
   cruise?cruiseIslands(this.material):archipelago(this.material,id,harbor,reefs);
  this.scene.add(this.islands);
  this.world=cruise||contact?null:realm(this.material,id,harbor);
  if(this.world)this.scene.add(this.world.mesh);
  if(harbor&&!cruise&&id===1){
   const {mesh,smoke}=dockyard(this.material,id);this.docks=mesh;this.effects.permanent=smoke;this.scene.add(mesh);
  }
 }
 sailingSky(watch,front,bank=null){
  this.bayVisit?.restore();
  const {bearing:a,altitude:e,night}=watch;
  const mode=front==='fog'?'mist':front==='wind'?'squall':'fair';
  // The same front can be visible on both sides of its chart boundary.
  // Do not restart its motion as the bridge weather indicator changes.
  this.weather=mode;
  const horizontal=Math.cos(e);
  this.sunDir.set(Math.cos(a)*horizontal,Math.sin(e),Math.sin(a)*horizontal);
  const light=this.ocean.sailingLight(this.sunDir,e,night,mode,this.harbor?null:bank),u=this.ocean.u;
  // The same billows that interrupt a sight also shade the deck and
  // turn the broken path of specular light off and on along the waves.
  const direct=.15+.85*Math.exp(-.67*(watch.depth||0));
  u.directGain.value*=direct;
  this.sun.color.copy(u.sunColor.value);this.sun.intensity=light.power*(.47+.53*direct);
  this.hemi.color.copy(light.sky);this.hemi.intensity=light.hemi;
  this.scene.fog.color.copy(u.fogColor.value);
  this.scene.environmentIntensity=.51*(1.2-u.cloud.value*.67);
  this.ocean.setSky(watch);
 }
 setWeather(id){
  this.bayVisit?.restore();
  this.weather=id;
  const p=WEATHER[id];
  this.ocean.setWeather(id);this.hemi.color.set(p.sky);this.hemi.intensity=p.hemi;
  this.scene.fog.color.set(p.fog);this.sun.color.set(p.light);this.sun.intensity=p.power;
  this.sunDir.fromArray(p.dir).normalize();
  this.scene.environmentIntensity=.51*(1.2-p.cloud*.67);
 }
 qualityMode(quality){
  if(this.quality===quality)return;
  this.bayVisit?.dispose();
  this.quality=quality;this.finish?.dispose();
  this.finish=quality>0&&this.renderer.extensions.has('EXT_color_buffer_float')?new Finish(quality):null;
  this.renderer.shadowMap.enabled=quality>0;
  if(this.sun.shadow.map){this.sun.shadow.map.dispose();this.sun.shadow.map=null}
  this.sun.shadow.mapSize.setScalar(quality>=2?2048:1024);
  this.ocean.u.mirrorOn.value=quality>0?1:0;
  this.resize();
 }
 resize(w=innerWidth,h=innerHeight){
  this.width=w;this.height=h;
  const factor=this.quality===0?.75:this.quality===1?1:this.quality===3?1.65:1.27;
  const pr=Math.min(factor,Math.max(1,devicePixelRatio),Math.sqrt((this.quality===3?8300000:4500000)/(w*h)));
  if(this.bayVisit&&(this.canvas.width!==Math.floor(w*pr)||this.canvas.height!==Math.floor(h*pr)))this.bayVisit.resize();
  this.renderer.setPixelRatio(pr);
  this.renderer.setSize(w,h,false);
  this.finish?.resize(w*pr,h*pr);
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  const r=[.25,.39,.55,.82][this.quality];
  this.ocean.target.setSize(Math.max(128,Math.floor(w*pr*r)),Math.max(96,Math.floor(h*pr*r)));
 }
 setShip(v,lod=0,paint=v.paint){
  this.clearShip(v.id);
  const model=makeShip(paint===v.paint?v:{...v,paint},this.material,lod),s=HULLS[v.type];
  const flags=model.userData.flags.map(f=>{let m=makeFlag(f,lod);(f.parent||model).add(m);return m});
  const item={model,flags,v,s,lod,length:s.length,beam:s.beam,trail:[],x:v.x||0,z:v.z||0,h:v.h||0,speed:v.speed||0};
  // Voyage installs the flagship first. The bridge aperture must never
  // affect a nearby escort, the islands, or any port/battle presentation.
  if(this.helmCamera&&!this.helmCamera.ship)this.helmCamera.mount(item,this.material);
  this.ships.set(v.id,item);this.scene.add(model);return item;
 }
 battle(world){
  const contact=world.rules>=10&&world.atSea&&world.skyOrigin?world:null;
  this.clearAll();this.landscape(false,world.map,world.reefs,false,contact);
  this.setWeather(world.weather);this.wind=world.wind;
  this.picture.attach(world);
  for(const u of world.ships)this.setShip(u,world.ships.length>9?2:1,world.contact&&u.team?1:u.paint);
 }
 clearShip(id){
  const item=this.ships.get(id);
  if(item&&this.helmCamera?.ship===item)this.helmCamera.reset();
  if(item){disposeTree(item.model,this.material);this.ships.delete(id)}
 }
 clearAll(){
  this.hoistVoyage=null;
  for(const id of this.ships.keys())this.clearShip(id);
 }
 get cameraMoving(){return this.helmCamera?.moving??false}
 get cameraPhase(){return this.helmCamera?.phase??0}
 setCamera(now){
  const {camera}=this,helm=this.helmCamera?.update(this,now);
  const {distance:d,yaw:a,pitch:p,center:c}=helm||this;
  if(!helm){
   camera.position.set(c.x+d*Math.cos(a)*Math.cos(p),c.y+d*Math.sin(p),c.z+d*Math.sin(a)*Math.cos(p));
   camera.near=clamp(d*.002,.12,3);camera.fov=38;
   camera.lookAt(c);
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  this.sun.target.position.copy(c);this.sun.position.copy(c).addScaledVector(this.sunDir,650);
  const direct=this.ocean.u.directGain?.value??1;
  const backlit=clamp(-this.sunDir.x*Math.cos(a)-this.sunDir.z*Math.sin(a))*direct;
  const close=clamp(1-(d-141)/471);
  this.fill.intensity=.176+close*(.246+.747*backlit);
  this.bounce.intensity=.117+.49*close;
  this.fill.position.copy(c).add(V(Math.cos(a-.827)*465,306,Math.sin(a-.827)*465));
  this.bounce.position.copy(c).add(V(Math.cos(a+.938)*364,-415,Math.sin(a+.938)*364));
  const site=this.ocean.surface.bed.site;
  this.shoreLighting.update(this.islands,site);
  fitShoreSun(this,site,c,d);
  // Always scale the unmodified density. The water uniform already holds
  // the previous camera's distance adjustment on repeated or paused frames.
  const fog=(this.ocean.dayFogK??WEATHER[this.weather].fogK)*(this.harbor?1.70:clamp(470/(d+10),.18,1));
  this.scene.fog.density=fog;
  this.ocean.u.fogK.value=fog;
 }
 surfaceAt(t){
  const o=this.ocean;
  if(o.surface.t===t&&o.surface.motion===o.waterTime(t)&&o.surface.bed.land===this.reefs&&o.surface.swell===o.u.swell.value&&
     o.surface.windLoad===o.bank.depth*o.bank.shape.x&&
     o.surface.origin[0]===Math.fround(this.center.x)&&o.surface.origin[1]===Math.fround(this.center.z))return o.surface;
  return o.prepare(t,this.center,this.wind,this.reefs,this.harbor);
 }
 updateModels(t,dt){
  const sea=this.surfaceAt(t);
  for(const ship of this.ships.values()){
   const {model,flags}=ship,v=ship.pose??ship.v,h=v.h||0;
   const jump=Math.hypot(ship.x-(v.x||0),ship.z-(v.z||0));
   const x=ship.x=v.x||0,z=ship.z=v.z||0;
   ship.h=h;ship.speed=v.speed||0;
   const dis=v.disabled?1:0;
   const ride=sea.hull(ship.ride??={},v,ship.length,ship.beam,model.userData.sailOnly);
   model.position.set(x,ride.y-dis*1.7,z);
   const world=this.picture.w;
   if(world){
    // Distant returns have a coarse symbol on the chart, never a second,
    // precise hull or wake. A paused order can also change sight this tick.
    ship.level=intelLevel(world,ship.v);
    model.visible=located(ship.level)&&!clearOfWater(world,ship.v);
    if(ship.s.trait.device==='diver')model.position.y-=v.deployment*42;
    if(v.disabled&&v.defeat!=='prize'&&!this.battleFrame)model.position.y-=clamp((world.time-v.outTime-(world.rules===1?12:7))/(world.rules===1?9:8))*ship.length*.48;
    if(v.defeat==='prize')model.position.y+=1.5;
   }
   if(v.siege?.kick)model.position.y-=(v.siege.kick**3)*.743;
   model.rotation.set(ride.roll+dis*.201,-h,ride.pitch,'YXZ');
   if(ship.s.trait.device==='ray'&&!dis){
    const lift=(world||this.hoistVoyage)?clamp((ship.speed-8)/14)*(v.deployment??0):(v.deployment??0);
    model.position.y+=2.123*lift;model.rotation.z+=.039*lift;
    model.rotation.x+=clamp((v.rudder||0)*2,-.184,.184)*lift;
   }
   if(world)deckFrame(ship,world,this.battleFrame,t,dt,this,updateMachines);
   else{
    if(ship.s.trait.device==='winch')ship.tether=ship.deckTether;
    ship.clock=undefined;
    updateMachines(ship,t,dt,this.wind,this.windSpeed??7);
   }
   if(ship.hoist&&ship.v.disabled)ship.hoist.frame.visible=false;
   this.battleFrame?.wreck(ship,t);
   recordWake(ship,this.ocean.waterTime(t),jump,this.harbor);
  }
 }
 render(t,dt,frameClock){
  this.bayVisit?.restore();
  if(!frameClock||frameClock!==this.ocean.travel)this.ocean.syncVoyage(this.hoistVoyage,t,dt);
  const battle=this.picture?.w;
  if(battle?.skyOrigin&&battle.atSea&&this.ocean.bank?.anchor){
   const ship=battle.ships.find(u=>u.id===battle.flag);
   if(ship)this.ocean.bank.anchor.set(ship.x,ship.z);
   this.ocean.bank.reducedMotion=!!this.battleFrame?.reduced;
  }
  this.clock=t;
  const rain=this.ocean.bank.shape;
  updateWetDeck(this.material,rain.x*rain.y,t,dt);
  const helm=this.helmCamera;
  if(helm){this.updateModels(t,dt);this.setCamera()}
  const frame=this.cameraMoving?helm:this;
  this.islands?.userData.stream?.(frame.center,frame.distance,this.camera.aspect,t,{
   yaw:frame.yaw,pitch:frame.pitch,quality:this.quality,port:this.dockedPort,ship:this.quayShip,observer:this.hoistVoyage?.fleet?.[0],weather:this.weather,surface:this.ocean.surface
  });
  if(!helm){this.updateModels(t,dt);this.setCamera()}
  this.bayVisit?.update();
  this.battleFrame?.bridgeImpact?.apply(this.battleFrame);
  updateDeckWash(this,dt);
  updateSignalHoists(this,t,dt);
  this.pilothouse?.update(helm?.cabin??this.eye,t,helm?.booth,helm?.open,helm?.peek.value);
  this.ocean.update(t,frame.center,this.camera,this.ships,this.reefs,this.harbor,!!this.picture.w);
  this.ocean.bank.advance(t,this.camera,this.quality,!!helm&&(!this.picture.w||this.cameraPhase>.5)&&!this.harbor,frameClock?.delta??this.battleFrame?.dt);
  moveRealm(this.world,this,t);this.effects.update(this.ocean.waterTime(t),this.ocean.waterDelta(dt),this);this.picture.update(t,dt);this.effects.finish();
  // In an overhead battle the second render of every hull contributes
  // almost no visible reflection. Fade first, then drop the entire pass.
  this.ocean.u.mirrorOn.value=mirrorStrength(this.quality,frame.distance,frame.pitch);
  this.ocean.reflect(this.renderer,this.camera);
  if(this.finish)this.finish.draw(this);
  else this.renderer.render(this.scene,this.camera);
 }
 screen(x,y,z){
  const p=V(x,y,z).project(this.camera);
  return {x:(p.x+1)*this.width*.5,y:(1-p.y)*this.height*.5,visible:p.z<=1&&p.z>=-1};
 }
 ground(x,y){
  const p=V(x/this.width*2-1,1-y/this.height*2,0).unproject(this.camera);
  const a=this.camera.position,dir=p.sub(a).normalize();
  return dir.y<-.006?a.clone().addScaledVector(dir,-a.y/dir.y):null;
 }
}
