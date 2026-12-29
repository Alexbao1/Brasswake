import {wetMaterial} from './wetDeck.js';
import {attackWing,fitStrike} from './attackWing.js';
import {shotTrace,repairWork} from './battleTraces.js';
import {lineTrial} from './whaling.js';
import {flame,spitTrial} from './dragonfire.js';
import {firework,tracePacket,warmRails} from './post.js';
import {pinnace} from './pinnace.js';
import {kiteBoat} from './quicksilver.js';
import {GHOST,delay} from '../game/silver.js';
import {pealRadius} from '../game/peal.js';
import {discharge} from './keep.js';
import {salute,tethers} from './tethers.js';
import {channel,sprayJet,coldCloud} from './waterfall.js';
import {timeSignal} from './timeSignal.js';
import {focusTrail} from './focusTrail.js';
import {downdraft} from './billow.js';
import {meshAt} from '../game/loom.js';
import {netSegment,netTrial} from './seine.js';
import {fireworks,dressRehearsal} from './fireworks.js';
import {petalBoat} from './lotus.js';
import {waveRadius} from '../game/biometry.js';
import {seaburr,fireSkiff} from './charges.js';
import {regalia} from './regalia.js';
import {apiary} from '../game/flightDeck.js';
import {aircraft,propeller,gyre} from './aircraft.js';
import * as T from 'three';
import {PI,D,TAU,clamp,lerp,xy,direction,dist,ease} from '../math.js';
import {spotted,diver,unit,engaged,traceHull} from '../sim/world.js';
import {Forge,SAIL,GOLD,GLASS,IRON,WOOD} from './forge.js';
import {makeShip} from './ships.js';

const brass=0xe1aa52,red=0xb43722,blue=0x197991,coal=0x1a2638;
function construct(scene,q,mat,owner){
 const b=new Forge('launch'+q.id,q.air?1:0);
 const c=q.team?red:blue;
 let length=12;
 if(q.kind==='mine'){
  seaburr(b,[0,0,0],q.charge||2.21,false,true);
 }else if(q.kind==='decoy'){
  if(q.type==='ghost'){
   kiteBoat(b,GHOST.length,true,true);
  }else{
   b.cyl(0,.12,0,2.72,3.97,0x6b4832,WOOD,12);
   for(const h of [-1.33,1.741])b.cyl(0,h,0,2.84,.317,brass,GOLD,12);
   b.cyl(0,5,0,.178,8,brass,GOLD,7);
   b.tri([0,8.6,0],[0,6.1,0],[-9,7.34,1.81],c,SAIL);
  }
 }else{
  length=q.type==='roost'?26:q.air?13:q.type==='skiff'?18:13;
  if(q.air&&q.strike===true&&q.type==='osprey')attackWing(b,q.l||length,q.team);
  else if(q.air)aircraft(b,q.type,q.l||length,q.team,owner?regalia(owner):{},false,true);
  else if(q.type==='raft')fireSkiff(b,q.l||length,false,true);
  else if(q.type==='garden')petalBoat(b,q.l||length,true);
  else if(q.type==='ark'||q.type==='skiff')pinnace(b,q.l||length,q.type==='ark',true,false,owner?regalia(owner):{});
  else throw new Error('没有随舰艇模型 '+q.type);
 }
 const mesh=b.mesh(mat);
 if(q.type==='hive'){
  const rotor=new Forge('rotor',1);gyre(rotor,q.l||length,true);
  const mount=rotor.mesh(mat);mount.position.set(.063*q.l,q.l*apiary.axle,0);mesh.add(mount);
 }
 if(q.type==='gull'||q.type==='osprey'&&q.strike===true){
  const blade=new Forge('prop',1);propeller(blade,q.l||length);
  const screw=blade.mesh(mat);screw.position.set((q.l||length)*.473,.015*(q.l||length),0);mesh.add(screw);
 }
 scene.add(mesh);
 return mesh;
}
function lines(scene,capacity=6500){
 const pos=new Float32Array(6*capacity),color=new Float32Array(6*capacity);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('color',new T.BufferAttribute(color,3).setUsage(T.DynamicDrawUsage));
 const mat=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.92});
 const mesh=new T.LineSegments(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=435;
 // flush() can run repeatedly while setting up a battle. Wait for an
 // actual render of the empty line buffer before hiding idle tracers.
 geo.setDrawRange(0,0);
 let i=0,primed=false;
 mesh.onAfterRender=()=>{primed=true};
 scene.add(mesh);
 return {
  put(p,q,c){
   if(i+6>pos.length)return;
   pos.set(p,i);color.set(c,i);i+=3;
   pos.set(q,i);color.set(c,i);i+=3;
  },
  flush(){
   geo.setDrawRange(0,i/3);mesh.visible=i>0||!primed;
   if(!i)return;
   for(const attr of [geo.attributes.position,geo.attributes.color]){
    attr.clearUpdateRanges();attr.addUpdateRange(0,i);attr.needsUpdate=true;
   }
   i=0;
  }
 };
}
const pearlOfBells=[1.23,.53,.84],ember=[3.5,1.067,.216],flash=[4.3,2.9,1.69],mist=[.496,.51,.529],pale=[.7,.91,1.32],gold=[1,.51,.11],cyan=[.21,1.1,.88];
export class FleetPicture{
 constructor(view){
  this.view=view;
  this.lines=lines(view.scene);
  this.small=new Map();this.active=new Set();
 }
 attach(w){
  this.clear();
  this.w=w;this.event=w.event;this.lastBatch=-1;
 }
 clear(){
  for(const mesh of this.small.values()){mesh.removeFromParent();mesh.traverse(part=>part.geometry?.dispose())}
  this.lines.flush();this.small.clear();this.active.clear();this.w=null;
 }
 update(t,dt){
  const {w,view,lines,small}=this;
  const fx=view.effects;
  if(!w){
   for(const ship of view.ships.values()){
    if(ship.s.frame==='winch')lineTrial(ship,lines,fx);
    if(ship.s.frame==='furnace')spitTrial(ship,lines,fx,t);
    if(ship.s.frame==='forge')firework(ship,fx,t);
    if(ship.s.frame==='citadel')discharge(ship,fx,lines,t,view.distance);
    if(ship.v.reelDemo)tethers(ship,fx,lines,t);
    if(ship.v.drill)salute(ship,fx);
    if(ship.s.trait.device==='fog')channel(ship,fx,lines,t,view.distance,true);
    if(ship.s.trait.device==='clock'&&ship.bellAge>=0)timeSignal(fx,lines,ship,ship.bellAge,ship,true);
    if(ship.s.trait.device==='prism'&&ship.v.active>0)focusTrail(fx,ship,lines,t,true);
    if(ship.s.trait.device==='cyclone'&&ship.v.active>0&&ship.gustAge>0)downdraft(fx,lines,ship.x,ship.z,ship.gustAge,.21);
    if(ship.s.trait.device==='weaver'&&ship.v.active>0)netTrial(ship,lines,fx,t);
    if(ship.s.trait.device==='revel'&&ship.v.active>0)dressRehearsal(fx,ship,lines);
   }
   lines.flush();
   return;
  }
  const due=view.battleFrame?.arrived,events=due??w.events;
  const replayed=due&&this.lastBatch===view.battleFrame.sequence;
  for(let i=replayed?-1:events.length-1;i>=0;i--){
   const e=events[i];
   if(!due&&e.id<=this.event)break;
   fx.event(e);
   if(e.kind==='glance')fx.spark(e.x,e.y,e.z,17,23);
   if(e.kind==='ring')fx.spark(e.x,6,e.z,14,17);
   if(e.kind==='flare')fx.spark(e.x,e.y,e.z,11,12);
  }
  this.event=w.event;
  if(due)this.lastBatch=view.battleFrame.sequence;
  const active=this.active;active.clear();
  const locate=(s)=>{
   const k=s.id;
   const old=small.get(k);
   if(old&&(old.userData.kind!==s.kind||old.userData.type!==s.type||old.userData.owner!==s.owner||old.userData.strike!==(s.strike===true))){
    old.removeFromParent();old.traverse(part=>part.geometry?.dispose());small.delete(k);
   }
   if(!small.has(k)){
    const hullMaterial=s.air?wetMaterial(view.material,view.material):view.material;
    const fresh=construct(view.scene,s,hullMaterial,unit(w,s.owner));
    Object.assign(fresh.userData,{kind:s.kind,type:s.type,owner:s.owner,strike:s.strike===true});small.set(k,fresh);
   }
   const mesh=small.get(k);
   mesh.position.set(s.x,s.y??1,s.z);
   mesh.rotation.y=-(s.h||0);
   active.add(k);return mesh;
  };
  for(const q of view.battleFrame?.flights??w.flights){
   if(q.delay>0)continue;
   const model=locate(q);
   if(q.air){
    const flying=q.flightPhase==='away';
    const turn=flying?(q.bank||0)+Math.sin(t*1.69+q.i)*.052:(q.bank||0);
    model.rotation.order='YXZ';model.rotation.x=turn*(q.type==='roost'?.30:1);
    model.rotation.z=(q.tilt||0)+(flying?Math.sin(t*1.641+q.i)*.039:0);
    // At the hook or on the rail use the actual transform of the carrier.
    // Roll in the swell must not pull a plane through a moving flight deck.
    const carrier=view.ships.get(q.owner)?.model;
    if(q.attachment&&carrier){
     const local=q.attachment;
     model.position.set(...local.p).applyQuaternion(carrier.quaternion).add(carrier.position);
     model.rotation.y=-(local.yaw||0);
     model.quaternion.premultiply(carrier.quaternion);
    }
    if(q.deckBlend&&carrier){
     const {slot,weight,free}=q.deckBlend;
     model.position.set(...slot.p).applyQuaternion(carrier.quaternion).add(carrier.position);
     model.position.lerp(new T.Vector3(free.x,free.y,free.z),1-weight);
     const deck=new T.Quaternion().setFromEuler(new T.Euler(slot.bank||0,-(slot.yaw||0),slot.tilt||0,'YXZ'));
     model.quaternion.slerp(deck.premultiply(carrier.quaternion),weight);
    }
    if((q.type==='gull'||q.strike===true)&&model.children.length)model.children[0].rotation.x=t*44.1;
    if(q.strike===true&&q.type==='osprey')fitStrike(model,q);
    if(q.type==='hive'&&model.children.length)model.children[0].rotation.y=t*23.667+q.i;
    fx.flare.put(model.position.x,model.position.y+1,model.position.z,9,9,0,2,q.team?ember:cyan,.7);
    if(flying)for(let j=0;j<5;j++){
     const p=xy(q,-5-j*2.4,0);
     fx.mist.put(p.x,q.y,p.z,2.97+j*.34,4.34,0,0,mist,.48-j*.088);
    }
   }else if(q.attachment){
    const root=view.ships.get(q.owner)?.model,slot=q.attachment;
    if(root){
     model.position.set(...slot.p).applyQuaternion(root.quaternion).add(root.position);
     model.rotation.set(slot.bank,-slot.yaw,slot.tilt,'YXZ');
     model.quaternion.premultiply(root.quaternion);
    }
   }else{
    const L=q.l||13;
    const ride=view.ocean.surface.ride(model.userData.ride??={},q.x,q.z,q.h||0,L,L*.25,q.speed||0);
    model.position.y+=ride.y;
    model.rotation.set(ride.roll,-(q.h||0),ride.pitch,'YXZ');
    for(let j=0;j<8;j++){
     const p=xy(q,-5-j*2.71,0);
     fx.mist.put(p.x,.741+view.ocean.surface.height(p.x,p.z),p.z,5.7+j,4.337,.2,1,pale,.631-j*.071);
    }
    if(q.kind==='raft'){
     fx.flare.put(q.x,3,q.z,15,18,0,2,ember,1.33);
     for(let j=0;j<7;j++){
      const a=(t*1.727+j/7)%1,p=xy(q,-5*a,Math.sin(8*a)*.317);
      fx.flare.put(p.x,3+a*3.5,p.z,4.6,6,0,2,ember,1-a);
     }
    }
   }
  }
  for(const z of view.battleFrame?.zones??w.zones){
   const age=z.total-z.life,j0=z.id,a=age/z.total;
   if(z.kind==='pitch'){
    flame(z,lines,fx,t);
   }else if(z.kind==='packet'){
    tracePacket(z,lines,fx,t);
   }else if(z.kind==='curtain'){
    for(const jet of z.jets)sprayJet(fx,lines,jet,age);
   }else if(z.kind==='timing'){
    timeSignal(fx,lines,z,age,view.ships.get(z.owner));
   }else if(z.kind==='gust'){
    downdraft(fx,lines,z.x,z.z,age);
   }else if(z.kind==='festival'){
    for(const f of z.shower)fireworks(fx,f,age,1,lines);
   }else if(z.kind==='bell'){
    const r=pealRadius(age),col=[cyan,pearlOfBells,ember][z.i];
    for(let j=0;j<70;j++){
     const p=u=>[z.x+Math.cos(u*TAU)*r,1.63,z.z+Math.sin(u*TAU)*r];
     const here=p(j/70);
     if(z.life>.31)lines.put(here,p((j+.844)/70),col);
     fx.flare.put(...here,10,7,t+j,2,col,.976*clamp(z.life*2));
    }
   }else if(z.kind==='echo'){
    for(let i=0;i<3;i++){
     const now=age-i*.177,r=waveRadius(now);
     if(r<=0)continue;
     const opacity=clamp((z.life+i*.177)*2.6)*(.976-.25*i);
     const count=Math.round(30+r*.321),glow=i===0?[1.28,.58,.223]:i===1?[.458,.331,1.02]:cyan;
     for(let j=0;j<count;j++){
      const a=j*TAU/count;
      const p=[z.x+Math.cos(a)*r,2.46+1.16*Math.sin(t*19+j*1.737),z.z+Math.sin(a)*r];
      fx.flare.put(...p,13,12,0,2,glow,opacity);
     }
    }
   }else if(z.kind==='smoke'&&z.cold){
    coldCloud(fx,z,t,age);
   }else if(z.kind==='smoke'){
    for(let j=0;j<27;j++){
     const ang=j*2.372+j0*.11+t*.039,dist=z.r*(j/28)**.63*clamp(age*.678,.22,1);
     const width=z.r*(.791+.377*Math.sin(ang+.136*t)+.39);
     fx.mist.put(z.x+Math.cos(ang)*dist,5+Math.sin(ang*4.14)*3.36+Math.sin(j+age*.459)*9.2,z.z+Math.sin(ang)*dist,width*1.39,width,ang*.47+.081*t,0,mist,.678*clamp(z.life*.326));
    }
   }else if(z.kind==='net'){
    const edge=z.link?d=>{
     const p=meshAt(unit(w,z.owner).s,z.i+d,age);
     return xy(z.origin,p[0],p[2]);
    }:null;
    netSegment(lines,fx,z,t,false,edge);
   }else if(z.kind==='mine'||z.kind==='decoy'){
    const m=locate(z);
    m.rotation.order='YXZ';
    m.rotation.z=z.roll||0;
    if(z.type==='ghost'){
     m.scale.y=.039+.961*clamp((age-delay(z.i)-GHOST.ramp)/GHOST.slip);
     if(z.unfurled)fx.flare.put(z.x,7.161,z.z,18,22,0,2,pearlOfBells,.547+.221*Math.sin(t*4.57));
    }
    if(z.kind==='mine'?z.wet||!z.fuse:z.type!=='ghost'||z.free){
     const ride=view.ocean.surface.ride(m.userData.ride??={},z.x,z.z,z.h||0,z.type==='ghost'?GHOST.length:5,5);
     m.position.y+=ride.y;m.rotation.x=ride.roll;m.rotation.z+=ride.pitch;
    }
    if(z.kind==='mine'&&z.fuse<=0)fx.flare.put(z.x,2.56,z.z,9,9,0,2,ember,.91+.67*Math.sin(t*5.7));
   }else if(z.kind==='oil'){
    for(let j=0;j<13;j++){
     const a=j*2.3171+z.id*.97,d=z.r*Math.sqrt(j/14);
     const x=z.x+Math.sin(a)*d,y=2+2*Math.sin(a+t*3.1),q=z.z+Math.cos(a)*d;
     fx.mist.put(x,.54,q,17,10,0,0,[.031,.015,.02],.91);
     fx.flare.put(x,y+1,q,14,17*Math.max(.44,y),0,2,ember,1.27*clamp(z.life));
     fx.mist.put(x,y*2+8,q,17,24,.04,0,[.071,.052,.042],.61*clamp(z.life));
    }
   }else{
    const r=z.r*Math.pow(a,.744);
    const c=z.kind==='flash'||z.kind==='heat'?ember:cyan;
    if(z.kind==='flash')fx.flare.put(z.x,37,z.z,126,126,0,2,c,2.11*(1-a));
    for(let j=0;j<61;j++){
     const theta=j*TAU/61;
     const p=[z.x+Math.cos(theta)*r,1.96,z.z+Math.sin(theta)*r];
     fx.flare.put(...p,13,11,0,2,c,.817*(1-a));
    }
   }
  }
  for(const raw of w.ships){
   const u=view.battleFrame?.pose?.(raw)??raw;
   if(u.team&&!view.ships.get(u.id)?.model.visible)continue;
   if(u.hot>0&&!u.disabled)warmRails(u,fx,t);
   if(u.s.frame==='forge')firework(view.ships.get(u.id),fx,t);
   if(u.s.frame==='citadel')discharge(view.ships.get(u.id),fx,lines,t,view.distance);
   if(u.aux)tethers(view.ships.get(u.id),fx,lines,t);
   if(u.device==='fog')channel(view.ships.get(u.id),fx,lines,t,view.distance);
   if(u.solar?.hot>0&&!u.disabled)focusTrail(fx,view.ships.get(u.id),lines,t);
   if(engaged(u,'dock')||u.repair>0)repairWork(view.ships.get(u.id),t,fx,engaged(u,'dock'),view.quality===0||view.distance>650);
   if(u.mark>0&&!u.disabled)fx.flare.put(u.x,29,u.z,14,14,0,2,ember,.918+.432*Math.sin(t*5));
   if(u.board){
    const v=unit(w,u.board);
    if(dist(u,v)<(u.s.length+v.s.length)*.51+22){
     lines.put([u.x,4,u.z],[v.x,4,v.z],gold);
     for(let i=0;i<7;i++){
      const f=(i/7+t*.42)%1;
      fx.flare.put(lerp(u.x,v.x,f),5,lerp(u.z,v.z,f),3.71,3.71,0,2,cyan,.99);
     }
    }
   }
  }
  for(const q of view.battleFrame?.cables??w.cables){
   const u=unit(w,q.owner),v=unit(w,q.target);
   const model=view.ships.get(u.id)?.model;
   if(!model?.visible||q.phase==='aim'||q.phase!=='cast'&&!view.ships.get(v.id)?.model.visible)continue;
   const parts=model.userData.mechanics?.filter(i=>i.action.fairlead)||[];
   const cross=Math.sin(direction(u,v)-u.h);
   const socket=parts.find(i=>i.action.side===Math.sign(cross))||parts[0];
   const point=socket?socket.mesh.localToWorld(new T.Vector3(...socket.action.fairlead)):
    model.localToWorld(new T.Vector3(u.s.length*(q.tow?-.492:.409),u.s.deck+6,0));
   const impact=q.phase?null:traceHull(point,v,v);
   const x=q.phase?q.x:lerp(point.x,v.x,impact?.t??1),z=q.phase?q.z:lerp(point.z,v.z,impact?.t??1);
   const y=q.phase?q.y:Math.min(v.s.deck*.88,5);
   const remaining=Math.hypot(x-point.x,z-point.z);
   const travel=q.phase?1:clamp((q.duration-q.life)*q.speed/Math.max(1,remaining));
   const sag=q.phase?clamp(remaining*.023-(q.force||0)*.15,.047,6):clamp((q.slack-dist(u,v))*.32+3.631,.669,8);
   let last=point.toArray();
   for(let j=1;j<=28;j++){
    const s=j/28*(Number.isFinite(travel)?travel:1);
    const pos=[lerp(point.x,x,s),lerp(point.y,y,s)-sag*Math.sin(PI*s),lerp(point.z,z,s)];
    const color=j%3===0?gold:pale;
    lines.put(last,pos,color);
    if(view.distance<266){
     lines.put([last[0],last[1]-.136,last[2]],[pos[0],pos[1]-.136,pos[2]],[.133,.071,.041]);
    }
    last=pos;
    if(j%3===0)fx.flare.put(...pos,2.417,2.417,0,2,gold,.982);
   }
   if(q.phase==='cast'||travel<1)fx.flare.put(...last,8.44,8.44,0,2,flash,2.19);
  }
  for(const q of view.battleFrame?.shots??w.shots)shotTrace(q,view,lines,fx);
  for(const [key,mesh] of small)if(!active.has(key)){
   small.delete(key);mesh.removeFromParent();mesh.traverse(part=>part.geometry?.dispose());
  }
  lines.flush();
 }
}
