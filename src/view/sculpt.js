import {fitOrigin,originOf,yardBand} from './shipOrigins.js';
import {harpoonPose} from './whaling.js';
import {yawHead} from './drake.js';
import {balance} from './treasury.js';
import {moveFoundry} from './foundry.js';
import {slideHull} from './pinnace.js';
import {turnMirror} from './quicksilver.js';
import {swingBell} from './abbey.js';
import {animateKeep} from './keep.js';
import {underway,setCanvas} from './underway.js';
import {workAnchor} from './helmGear.js';
import {driveOf} from '../game/propulsion.js';
import {mountBattery,launchBatteries,trainBatteries} from './gunInstances.js';
import {mountDeck,animateDeck} from './foredeck.js';
import {bowWool,recoveryPose} from './workboatGear.js';
import {trainGun} from './carriage.js';
import {skyProgress,LIFT,aerostat} from '../game/observer.js';
import {aperture,curtainTime} from '../game/condensers.js';
import {trialSpin,wheelSpeed} from '../game/flywheel.js';
import {hands} from '../game/pendulum.js';
import {SUN,opticRehearsal} from '../game/sun.js';
import {bowPose} from '../game/bow.js';
import {GUST,roller,ageOf,reversal} from '../game/gust.js';
import {LOOM,furled,swingAge,rollAt} from '../game/loom.js';
import {DISPLAY,feather as plumePath,spreadAt,plumeAge} from '../game/festival.js';
import {cutterTrial} from '../game/wellDeck.js';
import {CHOIR,resonanceAge,SCULL,strokeAngle,retract,seal} from '../game/biometry.js';
import {thinFilm} from './forge.js';
import {overboard,railPose,chainway,railPoint,FIREBOAT,fireSeat} from '../game/ordnance.js';
import {ROCKET_STEP,MORTAR_TRAVEL,mortarTilt,saddleRise,STOW,trialAim} from '../game/ordnance.js';
import {trial,slingExtension,wingsOpen,swarmDoors} from '../game/flightDeck.js';
import * as T from 'three';
import { fitWorkingTimber } from './workingFinish.js';
import { Forge, add, mix, shade, sub, unit, cross, blend, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, ROCK, LEAF, STONE, CORD, CLOTH, ROOF, PLANK } from './forge.js';
import { TAU, PI, lerp, clamp, rng, hash, smooth } from '../math.js';
import {regalia} from './regalia.js';
import { stats, gunLayout } from '../game/hulls.js';
export const G=0xf6b84f, bone=0xffedbb, tea=0xaf6a32, night=0x19223b, ink=0x211937, jade=0x099eaa, fire=0xeb4634, teal=0x17607b, aqua=0x31ecf8, sun=0xffbe4a;
export const vec=(p,q)=>[p[0]*q,p[1]*q,p[2]*q];
export function bezier(points,t){
 let p=points;
 while(p.length>1)p=p.slice(1).map((x,i)=>mix(p[i],x,t));
 return p[0];
}
export function path(points,n=14){
 return Array.from({length:n+1},(_,i)=>bezier(points,i/n));
}
export function surface(b,n,m,p,col,k=0,opts={}){
 if(b.lod===2&&!opts.fixed){n=Math.min(n,23);m=Math.min(m,10)}
 if(b.hull&&b.lod&&!opts.fixed){
  // Preserve the authored hard stops, silhouette and control points. Fine
  // longitudinal mesh density only pays off at inspection distance.
  const far=b.lod===2;
  if(n>9)n=Math.min(far?18:37,Math.round(n*(far?.72:.784)));
  if(m>5)m=Math.min(far?7:13,Math.round(m*(far?.69:.79)));
 }
 const start=b.k.length,grid=[];
 const color=typeof col==='function'?col:()=>col;
 for(let i=0;i<=n;i++){
  const line=[];
  for(let j=0;j<=m;j++){
   const s=i/n,t=j/m;
   line.push([p(s,t),color(s,t)]);
   if(j&&i){
    const a=grid[i-1][j-1],q=grid[i-1][j],r=line[j],z=line[j-1];
    b.quad(a[0],q[0],r[0],z[0],a[1],k,q[1],r[1],z[1]);
   }
  }
  grid.push(line);
 }
 if(opts.flat!==true)b.patch(start,n,m,opts);
}
// A tapered swept volume. Cross-section dimensions are expressed in the local frame.
export function horn(b,pts,r0,r1,col,k=GOLD,n=10,m=8,aspect=1,curve=1){
 if(b.lod===2){n=Math.min(n,8);m=Math.min(m,5)}
 const P=path(pts,n),start=b.k.length;
 let last;
 for(let j=0;j<=n;j++){
  const a=unit(sub(P[Math.min(n,j+1)],P[Math.max(j-1,0)]));
  const u=unit(cross(a,Math.abs(a[2])>.91?[0,1,0]:[0,0,1])),v=cross(a,u);
  const f=j/n,r=r1+(r0-r1)*Math.pow(1-f,curve),now=[];
  for(let i=0;i<m;i++){
   const theta=i*TAU/m;
   now.push(add(add(P[j],u,Math.cos(theta)*r),v,Math.sin(theta)*r*aspect));
  }
  if(last)for(let i=0;i<m;i++){
   const q=(i+1)%m;
   b.quad(last[i],last[q],now[q],now[i],typeof col==='function'?col(f,i/m):col,k);
  }
  last=now;
 }
 b.patch(start,n,m,{wrapV:true});
}
export function extrude(b,shape,h,t,c,k=0){
 const p=shape.map(([x,z])=>[x,h,z]),q=shape.map(([x,z])=>[x,h+t,z]);
 const center=a=>a.reduce((x,y)=>add(x,y,1/a.length),[0,0,0]);
 const cp=center(p),cq=center(q);
 for(let i=0;i<shape.length;i++){
  const j=(i+1)%shape.length;
  b.quad(p[i],p[j],q[j],q[i],shade(c,.74),k,shade(c,.74),c,c);
  b.tri(cp,p[i],p[j],shade(c,.68),k);b.tri(cq,q[i],q[j],c,k);
 }
}
export function facets(b,x,y,z,r,h,c,n=7,k=GLASS){
 const P=[x,y+h,z],Q=[x,y-h*.48,z];
 for(let i=0;i<n;i++){
  const a=TAU*i/n,f=TAU*(i+1)/n;
  const p=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],q=[x+Math.cos(f)*r,y,z+Math.sin(f)*r];
  b.tri(P,p,q,shade(c,1.6),k,shade(c,i%2?1.2:.76),c);
  b.tri(Q,q,p,shade(c,.6),k,c,c);
 }
}
export function pavilion(b,x,y,z,r,h,roof=teal,col=bone,n=10,detail=1){
 const brass=G;
 const w=r*.78;
 b.cyl(x,y+.10*h,z,r*.91,h*.2,night,0,n,r);
 b.cyl(x,y+.185*h,z,r*1.03,h*.061,brass,GOLD,n);
 b.cyl(x,y+.42*h,z,w,.49*h,col,0,n,w*.94);
 b.cyl(x,y+.456*h,z,w*1.016,h*.307,0x1ccdd0,GLASS,n,w);
 b.cyl(x,y+.317*h,z,w*1.045,.046*h,brass,GOLD,n);
 const eave=(t,u)=>[x+Math.cos(t)*r*u,y+h*(.605+.082*Math.pow(Math.abs(Math.cos(t*n*.5)),4)),z+Math.sin(t)*r*u];
 for(let i=0;i<n;i++){
  const a=i*TAU/n,pa=[x+w*Math.cos(a),y+.187*h,z+w*Math.sin(a)];
  b.tube(pa,[pa[0],y+.68*h,pa[2]],r*.056,brass,GOLD,6,r*.037);
  if(detail>0){
   const ar=[];
   for(let j=0;j<7;j++){
    const t=(i+j/6)*TAU/n;
    ar.push([x+w*1.029*Math.cos(t),y+h*(.456+.119*Math.sin(j/6*PI)),z+w*1.029*Math.sin(t)]);
   }
   b.pipe(ar,.023*r,brass,GOLD,4);
  }
  const top=[x,y+h,z],e=eave(a,1.17);
  b.pipe(path([e,[x+(e[0]-x)*.35,y+h*.66,z+(e[2]-z)*.35],top],7),r*.031,G,GOLD,5);
  if(detail)b.oval(e[0],e[1],e[2],r*.063,r*.099,r*.063,sun,LAMP,6,4);
 }
 const roofPoint=(u,v)=>{
  const a=u*TAU,rad=1.205*(1-v)**1.46+.028;
  const pt=eave(a,rad);pt[1]=lerp(pt[1],y+h,v**1.32);return pt;
 };
 surface(b,n*3,detail?7:4,roofPoint,(u,v)=>blend(roof,night,v*.31),ROOF);
 b.pipe(Array.from({length:n*4+1},(_,i)=>roofPoint(i/n*.25,0)),r*.042,brass,GOLD,6);
 b.cyl(x,y+h*1.08,z,r*.056,h*.23,brass,GOLD,6,r*.022);
 facets(b,x,y+h*1.13,z,r*.108,r*.196,sun,6,LAMP);
}
export function feather(b,P,Q,bend,col,trim,near,spines=7){
 const point=(u,v)=>{
  const a=bezier(P,u),d=bezier(Q,u),q=mix(a,d,v);
  const scale=Math.sin(v*PI)*Math.sin(u*PI);
  return add(q,bend,scale*(.82+.18*Math.cos(u*TAU*spines)));
 };
 const color=(u,v)=>{
  let a=blend(col,shade(trim,1.05),clamp(u*.96+v*.29-.27));
  a=shade(a,.74+Math.sin(PI*v)*.33+.17*Math.cos(u*TAU*spines));
  return a;
 };
 surface(b,near?spines*4:spines*2,near?9:5,point,color,SAIL);
 b.pipe(path(P,near?21:10),near?.123:.17,G,GOLD,5);b.pipe(path(Q,near?21:10),.081,trim,GOLD,4);
 for(let j=0;j<spines;j++){
  const u=j/spines,spine=[],accent=[];
  for(let k=0;k<9;k++){
   spine.push(point(u+.076*k/8,k/8));
   accent.push(point(u+.044*Math.sin(PI*k/8),k/8));
  }
  b.pipe(spine,.068,G,GOLD,4);
  if(near&&j>0)b.pipe(accent,.043,bone,CLOTH,3);
 }
 return point;
}
export function gun(b,p,dir,r,l,c=G,near=true){
 const q=t=>add(p,dir,t*l),n=near?12:7;
 b.tube(q(-.31),q(.078),1.71*r,night,IRON,n);
 b.tube(q(-.03),q(.11),r*1.55,c,GOLD,n);
 b.tube(q(.068),q(1),1.11*r,0x655041,IRON,n,.898*r);
 for(const t of [.18,.79])b.tube(q(t),q(t+.09),r*1.12,c,GOLD,n);
 b.tube(q(.89),q(.997),r*1.09,c,GOLD,n,1.17*r);
 b.tube(q(1.001),q(1.014),r*.74,0x100f1f,IRON,n);
}
export function armillary(b,p,r,col=G,detail=1,tilt=.5){
 const n=detail?40:20;
 for(const a of [0,tilt*PI,tilt*3.98]){
  const u=[Math.cos(a)*r,0,Math.sin(a)*r],v=[0,r,0];
  b.arc(p,u,v,0,TAU,r*.042,col,GOLD,n,6);
 }
 b.arc(p,[r*.94,0,0],[0,.33*r,.86*r],0,TAU,r*.036,col,GOLD,n,6);
 b.oval(...p,r*.32,r*.32,r*.32,0x52ecf8,LAMP,n/2,9);
 if(detail)for(let i=0;i<12;i++){
  const t=TAU*i/12;
  b.tube(add(p,[Math.cos(t),Math.sin(t),0],r*.89),add(p,[Math.cos(t),Math.sin(t),0],r*1.06),r*.024,bone,CLOTH,4);
 }
}

export function kit(v,material,lod){
 const s=stats(v),type=s.frame,C=regalia(v),L=s.length,B=s.beam,H=s.deck;
 const b=new Forge(type,lod,true),group=new T.Group(),mechanics=[],batteries=[];
 b.dressEdges=lod===0;
 const lines=new Forge('running lines',lod,true);
 // The drive is part of the fitted vessel, not the class portrait. Restoring
 // the working engine must bring the original fittings back on the same hull.
 const drive=s.drive??driveOf(v,s),sailOnly=drive==='sail';
 const yard=originOf(v);
 const data={sailOnly,drive,working:!!C.working,vents:[],smokestacks:[],flags:[],wheels:[],lights:[],guns:gunLayout(s),mechanics,batteries,highest:0,main:null};
 const moving=(forge,p,action,parent=group)=>{
  if(C.working)fitWorkingTimber(forge,action.type);
  if(yard!=='common')yardBand(forge,yard,v,s,action);
  if(action.type==='trunnion'&&lod===1&&material?.isMeshStandardMaterial&&v.x!==undefined){
   const mesh=mountBattery(batteries,parent,forge,material,action,p);
   mechanics.push({mesh,p,action});return mesh;
  }
  const mesh=forge.mesh(action.film?thinFilm(material):material,lod===0||forge.k.length>=(lod===1?2190:3600));
  if(action.reef&&material?.isMeshStandardMaterial){
   // A longitudinal reef can move tens of thousands of vertices. Send both
   // shapes once and vary a single coefficient while the sail is hauled.
   const poses=mesh.geometry.morphAttributes.position=[new T.BufferAttribute(action.reef,3)];
   if(action.back)poses.push(new T.BufferAttribute(action.back,3));
   mesh.updateMorphTargets();
   mesh.geometry.computeBoundingSphere();
  }
  mesh.position.set(...p);parent.add(mesh);
  mechanics.push({mesh,p,action});
  return mesh;
 };
 // Build moving machinery in its own frame. Slewing a crane or opening a dock
 // carries its safety rails, flagpoles and all nested actuators automatically.
 const joint=(context,origin,action,build)=>{
  const joint=new T.Group();
  context.group.add(joint);joint.position.set(...origin);
  mechanics.push({mesh:joint,p:origin,action});
  const shell=new Forge(action.type,lod,true);
  const before=data.flags.length;
  const local={...context,b:shell,group:joint,moving:(f,o,a)=>moving(f,o,a,joint)};
  build(local);
  for(let i=before;i<data.flags.length;i++)data.flags[i].parent??=joint;
  if(C.working)fitWorkingTimber(shell,action.type);
  if(yard!=='common')yardBand(shell,yard,v,s,action);
  if((type==='dock'&&action.type==='spread')||(type==='gull'&&action.type==='fixed')){
   fitOrigin(shell,v,s,data,lod,Math.sign(origin[2]));
  }
  if(shell.k.length)joint.add(shell.mesh(material,lod===0||shell.k.length>=(lod===1?2190:3600)));
  return joint;
 };
 const finish=()=>{
  if(C.working&&sailOnly&&lod===0)bowWool(s,b,data.flags);
  mountDeck({b,s,v,C,lod,moving});
  if(C.working)fitWorkingTimber(b);
  fitOrigin(b,v,s,data,lod);
  data.hasCraft=mechanics.some(p=>p.action.type==='park'||p.action.type==='torch'||p.action.type==='cutter');
  data.main=b.mesh(material);group.add(data.main);group.userData=data;
  if(lines.p.length){
   if(C.working)fitWorkingTimber(lines,'canvas');
   data.runningLines=lines.mesh(material,false);
   data.runningLines.name='活动帆索';
   data.runningLines.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
   group.add(data.runningLines);
  }
  launchBatteries(batteries);
  const bounds=new T.Box3().setFromObject(group);
  data.highest=bounds.max.y;data.extent=bounds.getSize(new T.Vector3()).toArray();
  return group;
 };
 return {s,type,C,L,B,H,b,v,lod,group,joint,moving,finish,lines,near:lod===0,mid:lod<2,detail:lod===0?16:lod===1?10:7,...data};
}
const YUP=new T.Vector3(0,1,0);
export function updateMachines(item,t,dt,windHeading,windSpeed){
 let air;
 const a=item.v,parts=item.model.userData.mechanics;
 if(!parts)return;
 const active=!!(a.effect>0||a.active>0),run=a.disabled?0:1;
 const rig=underway(item,t,dt,windHeading,windSpeed);
 if(item.model.userData.drive==='living'){
  // Integrate stroke rate so a change of speed can't jump to another beat.
  const cruise=clamp(Math.abs(a.speed??item.speed??0)/Math.max(1,item.s?.speed||10));
  rig.stroke=Math.max(cruise,rig.load*.8);
  const advance=rig.beatTime===t?0:dt;
  rig.beatTime=t;
  rig.beat=((rig.beat??0)+advance*(1.24+1.51*rig.stroke)*run)%TAU;
 }
 if(item.model.visible===false)return;
 const haul=item.deckHaul?recoveryPose(item):null;
 const preview=rig.preview,deploy=a.deployment??0;
 const response=1-Math.exp(-dt*3.4);
 for(const part of parts){
  const {mesh,action:p,p:pos}=part;
  const u=run*(active?1:preview&&!['spread','bridge','cradle','aerostat'].includes(p.type)?.34+.33*Math.sin(t*.91):0);
  const k=part.k=lerp(part.k??0,u,response);
  switch(p.type){
   case 'dragonHead':case 'dragonJaw':case 'oilTap':yawHead(item,part,t,preview,active);break;
   case 'deadbolt':case 'scale':case 'scaleCable':case 'seal':case 'vault':balance(item,part,t,preview,active);break;
   case 'ladle':case 'molten':case 'foundryStream':case 'smith':moveFoundry(item,part,t,preview,active);break;
   case 'pile':case 'keepGun':animateKeep(item,part,t,preview,active);break;
   case 'belfry':case 'clapper':swingBell(part,a,t,preview,active);break;
   case 'foil':case 'foilTender':turnMirror(item,part,t,preview,active);break;
   case 'railHull':case 'railFluke':slideHull(part,a,t,preview,active);break;
   case 'reel':animateDeck(part,a,t,haul);break;
   case 'bridge':
    mesh.rotation.x=p.side*clamp((a.deployment??k)*2.671)*1.467;break;
   case 'belt':
    mesh.rotation.z+=dt*run*(active?6.612:preview?1.36:.199)/p.radius;break;
   case 'slew':
    mesh.rotation.y=p.range*Math.sin(t*(active?1.31:.667)+p.phase);break;
   case 'dipper':{
    const d=preview&&!active?.02:k;
    mesh.rotation.z=-.239-.262*d;break;
   }
   case 'tipper':{
    // Constant-speed chain on two circular sprockets. All buckets share the
    // same belt speed and touch both drums at common tangents.
    const {radius:r,length:l}=p,arc=PI*r,lane=l*2+arc*2;
    part.phase=((part.phase||0)+dt*run*(p.speed||1)*(active?6.612:preview?1.36:.199))%lane;
    const s=(lane*(1-p.offset)+part.phase)%lane;
    let x,y,theta;
    if(s<l){x=l-s;y=r;theta=PI}
    else if(s<l+arc){
     const a=(s-l)/r;
     x=-Math.sin(a)*r;y=Math.cos(a)*r;theta=PI+a;
    }else if(s<2*l+arc){x=s-l-arc;y=-r;theta=0}
    else{
     const a=(s-2*l-arc)/r;
     x=l+r*Math.sin(a);y=-r*Math.cos(a);theta=a;
    }
    mesh.position.x=x;mesh.position.y=y;mesh.rotation.z=theta;
    break;
   }
   case 'cradle':{
    const delta=a.deployment??k;
    const phase=t*.829+p.index*.423;
    mesh.rotation.y=p.side*(.084+delta*(.674+.062*Math.sin(phase)));
    mesh.rotation.z=.063*(.623-delta)*Math.sin(phase+.171);
    break;
   }
   case 'flettner':case 'vent':{
    if(!active)part.start=null;
    if(preview&&active)part.start??=t;
    const age=preview?(active?(t-part.start)%(GUST.seconds+2.563):0):ageOf(a);
    if(p.type==='vent')mesh.rotation.x=p.side*.683*reversal(age);
    else{
     mesh.rotation.y+=dt*run*roller(age,p.i)*p.factor;
     if(preview&&p.i===0)item.gustAge=active?age:-1;
    }
    break;
   }
   case 'seineFoot':case 'seine':case 'clothYard':case 'shuttle':{
    if(!active)part.start=null;
    if(preview&&active)part.start??=t;
    const phase=preview?(active?(t-part.start)%LOOM.hang:LOOM.hang):swingAge(a);
    const gather=Math.max(furled(phase),1-rig.canvas);
    if(p.type==='seineFoot'){
     mesh.scale.y=mesh.scale.x=1-gather*.961;
     mesh.visible=gather<.87;
    }else if(p.type==='clothYard'){
     mesh.rotation.z=p.angle+p.direction*gather*.161;
     mesh.rotation.y=rig.trim*p.direction*(1-gather)*.274;
    }else if(p.type==='shuttle'){
     const a=mesh.geometry.attributes.position;
     if(!part.rest){
      part.rest=a.array.slice();
      part.seam=new Float32Array(a.count);
      for(let i=0;i<a.count;i++){
       part.seam[i]=-p.sign*.083*p.span*Math.sin(PI*clamp(a.getX(i)/p.span));
      }
      part.fold=0;
     }
     if(part.fold!==gather){
      const rest=part.rest;
      for(let i=0;i<a.count;i++){
       const a0=i*3,y=rest[a0+1]-part.seam[i];
       const wrinkle=Math.sin(rest[a0]*7.27+y*.083)*.083*Math.min(1,Math.abs(y));
       a.array[a0+1]=rest[a0+1]-gather*y*.813;
       a.array[a0+2]=rest[a0+2]+wrinkle*gather;
      }
      part.fold=gather;
      a.needsUpdate=true;
     }
    }else{
     mesh.rotation.z=rollAt(phase)*TAU*4;
     if(preview)item.netAge=active?phase:-1;
    }
    break;
   }
   case 'winch':
    mesh.rotation.z-=dt*run*(active?2.82:preview?.279:.041)*p.speed;break;
   case 'bolt':case 'aim':harpoonPose(item,part,t,dt,preview,active);break;
   case 'torch':{
    if(preview&&active){
     part.start??=t;
     const delay=p.side>0?.51:0;
     const sec=(t-part.start)%5.711-delay;
     const q=fireSeat(p.s,p.side,Math.max(0,sec));
     const after=clamp((sec-FIREBOAT.slip)/2.043);
     mesh.visible=after<1;
     mesh.position.set(...q.p);
     mesh.position.x+=p.s.length*.683*after;
     mesh.position.z+=p.side*p.s.length*.183*after;
     mesh.rotation.set(q.bank,-q.yaw,q.tilt,'YXZ');
     mesh.scale.setScalar(1-clamp((after-.77)/.23));
    }else{
     part.start=null;mesh.visible=!(a.cool>0)||!!item.waiting?.some(q=>q.side===p.side);
     mesh.position.set(...pos);mesh.rotation.set(0,0,0);mesh.scale.setScalar(1);
    }
    break;
   }
   case 'miningJack':case 'burrRack':{
    if(preview&&active)part.start??=t;else part.start=null;
    const age=preview&&active?(t-part.start)%5.177:preview?0:a.castAge??0;
    const {p:root,pitch,yaw}=railPose(p.s,p.side,age);
    if(p.type==='miningJack'){
     const end=railPoint(p.s,p.side,age,chainway(p.s,p.side,.532));
     const axis=new T.Vector3(...end).sub(mesh.position);
     if(p.extend)mesh.scale.z=axis.length();
     mesh.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize());
    }else{
     mesh.position.set(...root);mesh.rotation.set(0,yaw,pitch,'YXZ');
    }
    break;
   }
   case 'load':{
    if(preview&&active)part.start??=t;else part.start=null;
    if(preview&&active){
     const sec=(t-part.start)%5.177;
     const drop=overboard(p.s,p.side,sec);
     mesh.position.set(...drop.p);
     mesh.rotation.z=drop.angle;
     mesh.scale.setScalar(1-clamp((sec-2.387)/.729));
     mesh.visible=sec<3.3;
    }else{
     mesh.position.set(...pos);
     mesh.scale.setScalar(1);
     mesh.rotation.z=0;
     mesh.visible=!(a.cool>0);
    }
    break;
   }
   case 'vane':case 'sprinkler':{
    if(preview&&active)part.start??=t;else part.start=null;
    const age=preview&&active?(t-part.start)%(curtainTime+1.817):!preview&&active?a.castAge??0:-1;
    const f=aperture(age,p.i);
    if(p.type==='vane'){
     mesh.position.y=pos[1]+p.travel*(p.stage===1?clamp(f*1.716):2*f);
     if(p.i===0&&p.stage===1){
      item.spray=age;item.collectorS=p.s;
     }
    }else{
     mesh.scale.set(.627+.373*f,.627+.373*f,1+2.43*f);
     mesh.rotation.z=p.f*f*PI*.69;
    }
    break;
   }
   case 'rotorMass':case 'pawl':{
    if(preview&&active)part.start??=t;else part.start=null;
    const step=t-(part.start??t);
    const state=preview&&active?trialSpin(step):a.flywheel;
    const age=state?.age??-1;
    if(p.type==='rotorMass'){
     if(preview||!state||!run)mesh.rotation.y-=dt*run*wheelSpeed(state?.energy??(preview?.34:1),p.d,age,state?.dir);
     else mesh.rotation.y=-state[p.d>0?'fore':'aft'];
    }else{
     const lock=age<0?0:p.d===state.dir?smooth(age/.546):smooth((age-2.114)/.556);
     mesh.rotation.x=p.f*(.136-.287*lock);
    }
    break;
   }
   case 'swingBob':case 'hourHand':case 'train':{
    if(preview&&active)part.start??=t;else part.start=null;
    const age=preview&&active?(t-(part.start??t))%6.186:a.effect>0?a.castAge??0:-1;
    const pose=hands(t,age,p.f);
    if(p.type==='hourHand')mesh.rotation.z=-p.f*pose[p.name];
    else if(p.type==='swingBob')mesh.rotation.z=p.f*pose.swing;
    else mesh.rotation.z=p.d*(t*.189+pose.lock*1.14);
    if(preview)item.bellAge=age;
    break;
   }
   case 'heliostat':case 'sunPitch':case 'solarGear':{
    if(preview&&active)part.start??=t;else part.start=null;
    const age=(t-(part.start??t))%7.842;
    const g=preview?opticRehearsal(age):a.solar;
    const pitch=g?.pitch??SUN.rest;
    if(p.type==='heliostat')mesh.rotation.y=-(g?.yaw||0);
    else if(p.type==='sunPitch'){
     mesh.rotation.z=pitch;
     item.optics=part;item.solarHeat=g?.hot||0;
    }else mesh.rotation.z=pitch*2.14;
    break;
   }
   case 'screw':
    mesh.rotation.x-=p.axis*dt*run*(active?6.212:preview?.631:.146);break;
   case 'scree':{
    const u=(1.011*t+p.i*.647+p.f*.093+10)%1;
    mesh.visible=active&&run>0;
    mesh.position.y=pos[1]-(pos[1]+.791)*u*u;
    mesh.position.z=pos[2]+p.f*u*p.length;
    mesh.rotation.z=2.176*u+p.i;
    break;
   }
   case 'slag':
    mesh.visible=active&&run>0;mesh.position.y=.184*Math.sin(13*t+p.f);
    mesh.position.z=.137*Math.sin(7*t+p.f);break;
   case 'piston':{
    const theta=part.t=(part.t||0)+dt*run*(active?9.851:preview?2.744:rig.shaft*.594);
    const stroke=.5+p.side*.5*Math.cos(theta);
    mesh.position.x=pos[0]+p.stroke*stroke;
    mesh.position.y=pos[1]+p.climb*stroke;
    break;
   }
   case 'pinion':case 'chaser':case 'breech':case 'spit':case 'heating':{
    if(preview&&active)part.start??=t;else part.start=null;
    const {index,seat}=p;
    const age=preview&&active?(t-part.start)%4.347:(a.chase?.age??-1);
    const g=a.chase?.guns[index];
    const turn=preview?-seat.arc*.81:g?.yaw??0;
    const pitch=preview?(seat.twin?.042:.019):g?.pitch??seat.rest;
    const pose=bowPose(seat,turn,pitch,age);
    if(p.type==='chaser'){
     mesh.rotation.set(0,-pose.yaw,pose.pitch,'YXZ');
    }else if(p.type==='pinion'){
     mesh.rotation.z=(p.step||1)*(pose.kick*1.602+p.side*pose.pitch*12);
    }else if(p.type==='breech')mesh.position.x=pos[0]-pose.kick*seat.travel;
    else if(p.type==='heating')mesh.visible=age>.21&&pose.t<.41;
    else{
     mesh.visible=preview&&pose.t>=0&&pose.t<.296;
     mesh.scale.setScalar(.09+.911*Math.max(0,Math.sin(PI*clamp(pose.t/.296))));
    }
    break;
   }
   case 'organ':
   case 'mortarYaw':
   case 'mortarTilt':
   case 'mortarSlide':{
    if(preview&&active)part.start??=t;else part.start=null;
    const sec=(t-(part.start??t))%4.5;
    const press=preview&&active?trialAim(sec):0;
    const elevation=preview?lerp(STOW,mortarTilt(283),press):(a.siege?.pitch??STOW);
    const kick=preview?active?clamp(1-(sec-MORTAR_TRAVEL))*(sec>MORTAR_TRAVEL):0:(a.siege?.kick||0);
    if(p.type==='organ'){
     const tick=preview?active?sec:-1:(a.cool>0?a.castAge??(p.cool-a.cool):-1);
     const age=tick-.09-p.index*ROCKET_STEP;
     mesh.position.y=pos[1]+p.h*(age>0&&age<.397?-Math.exp(-age*8):0);
     if(p.flare)mesh.visible=age>0&&age<.321;
    }else if(p.type==='mortarSlide'){mesh.position.x=pos[0]-kick**4*p.travel;item.kick=kick}
    else if(p.type==='mortarYaw'){
     mesh.position.y=pos[1]+saddleRise(p.s,elevation);
     mesh.rotation.y=preview?.683*press:-(a.siege?.yaw||0);
    }else mesh.rotation.z=elevation;
    break;
   }
   case 'aerostat':{
    if(!air){
     if(preview&&active)part.start??=t-(item.sky||0)*LIFT.rise;else part.start=null;
     const unfold=preview?(active?clamp((t-(part.start??t))/LIFT.rise):Math.max(0,(item.sky||0)-dt/LIFT.rise)):skyProgress(a);
     air=aerostat(p.s,unfold);item.sky=unfold;
     item.rise=clamp((air.valve[1]+.06*p.s.length-item.model.userData.highest)/p.s.length);
    }
    if(p.role==='lid')mesh.rotation.x=p.f*air.gate*1.493;
    else if(p.role==='rope'){
     mesh.visible=air.gate>.87;
     if(mesh.visible){
      const axis=new T.Vector3(...air.anchor(p.end)).sub(mesh.position);
      mesh.scale.y=axis.length();
      mesh.quaternion.setFromUnitVectors(YUP,axis.normalize());
     }
    }else{
     mesh.position.set(...air[p.role]);
     if(p.role==='cell')mesh.scale.set(air.width,air.height,air.width);
    }
    break;
   }
   case 'tassel':
    mesh.rotation.x=.086*Math.sin(2.012*t+p.index)*run;
    mesh.rotation.z=-.102-.117*Math.sin(1.694*t+p.index*.712)*run;break;
   case 'sling':{
    let travel=0;
    if(preview&&active){
     part.start??=t;
     travel=1-slingExtension(t-part.start);
    }else{
     part.start=null;
     const sortie=item.sorties?.find(q=>q.i===0);
     if(sortie)travel=sortie.flightPhase==='rail'?clamp(sortie.run*5.3):
       sortie.flightPhase==='berthing'?clamp((sortie.duration-sortie.run)*4.981):1;
    }
    mesh.scale.y=1-travel*.877;mesh.scale.x=1-travel*.731;break;
   }
   case 'airfoil':
    mesh.rotation.x=p.side*(.039*Math.sin(t*1.183)+.386*(item.sorties?.length?1:k));break;
   case 'hiveLift':case 'hiveWing':{
    if(!active)part.start=null;
    if(preview&&active)part.start??=t;
    const spread=preview?(active?swarmDoors(t-part.start):0):deploy;
    const hinge=wingsOpen(p.s,spread);
    const elevate=.177*hinge;
    if(p.type==='hiveLift'){
     const dx=p.reach*Math.cos(elevate)-p.root,dy=p.reach*Math.sin(elevate);
     mesh.rotation.z=Math.atan2(dy,dx);
     mesh.scale.x=Math.hypot(dx,dy)/(p.reach-p.root);
    }else mesh.rotation.set(p.side*hinge,0,elevate,'ZXY');
    break;
   }
   case 'rotor':
    mesh.rotation.y+=dt*(preview&&active?23.667:a.deployment>.1?18.23:1.734)*run;break;
   case 'display':{
    if(!active)part.start=null;
    if(preview&&active)part.start??=t;
    const local=preview?(active?(t-part.start)%DISPLAY.cycle:0):plumeAge(a);
    const {twist,dip}=plumePath(p.s,p.j,spreadAt(local));
    mesh.rotation.set(twist,0,dip,'XYZ');
    if(preview&&p.j===0)item.festivalTime=active?local:-1;
    break;
   }
   case 'hoistShoe':case 'hoistArm':case 'craneRod':case 'craneCable':case 'cutter':{
    if(!active)part.start=null;
    if(preview&&active)part.start??=t;
    const slot=preview&&active?cutterTrial(p.s,p.i,t-part.start):null;
    const out=item.sorties?.find(q=>q.i===p.i);
    if(p.type!=='cutter'){
     const [rise,beam]=(slot||out?.attachment)?.tackle||[0,0];
     if(p.type==='hoistShoe')mesh.position.set(pos[0],pos[1]+rise,pos[2]+beam);
     else if(p.type==='craneRod')mesh.position.z=pos[2]+beam;
     else if(p.type==='craneCable'){
      mesh.position.z=pos[2]+beam;
      mesh.scale.y=(p.length-rise)/p.length;
     }
     else{
      const y=p.rise+rise,z=p.beam+beam;
      mesh.scale.z=Math.hypot(y,z)/p.length;
      mesh.rotation.x=-Math.atan2(y,z);
     }
     break;
    }
    mesh.visible=!out;
    if(slot){
     mesh.position.set(...slot.p);
     mesh.rotation.set(slot.bank,-slot.yaw,slot.tilt,'YXZ');
    }else{
     mesh.position.set(...pos);mesh.rotation.set(0,0,0);
     if(p.s.frame==='skiff')mesh.position.z+=Math.sign(pos[2])*(a.deployment||0)*p.s.beam*.182;
    }
    break;
   }
   case 'park':{
    // The hive's centre catapult and its four rotor pads reuse indices.
    // Strike aircraft come from below deck and never vacate a rotor pad.
    const sortie=item.sorties?.find(q=>q.i===p.i&&q.strike!==true);
    mesh.visible=!sortie;
    if(preview&&active){
     part.start??=t;
     const state=trial(p.s,p.i,t-part.start);
     mesh.position.set(...state.p);
     mesh.rotation.set(state.bank||0,-(state.yaw||0),state.tilt,'YXZ');
    }else{
     part.start=null;
     mesh.position.set(...pos);mesh.rotation.set(0,0,p.tilt);
    }
    break;
   }
   case 'bower':case 'windlass':workAnchor(part,rig);break;
   case 'skeg':
    mesh.rotation.y=rig.wheel*.512;break;
   case 'steeringFin':
    mesh.rotation.y=rig.wheel*(.431-.19*rig.spread)+p.side*.176*rig.spread+run*rig.load*.081*Math.sin(t*2.176);
    mesh.rotation.x=p.side*(.106+rig.load*.163*run*Math.sin(t*2.176+.9));break;
   case 'fold':
    mesh.rotation.x=p.side*(.043+Math.sin(.93*t+p.side)*.034+(preview&&!active?k*.164:k)*1.029);
    mesh.rotation.y=p.side*.047*Math.sin(t*1.516)+rig.trim*rig.canvas*.208;
    mesh.rotation.z=(1-rig.canvas)*.462;break;
   case 'obscure':
    mesh.visible=!active&&!a.disabled;break;
   case 'alidade':{
    const v=Math.sin(t*(active?3.04:.674));
    if(p.sight){
     mesh.rotation.y=active?.396*v:.109*v;
     mesh.rotation.z=.016+.031*k+.049*v;
    }else {
     mesh.rotation.z=p.side*(.41+.357*k+v*(.191+.41*k));
    }
    break;
   }
   case 'corona':
    mesh.rotation.z=p.side*((1-rig.canvas)*.574+k*.191+.019*Math.sin(2.06*t));
    mesh.rotation.y=p.side*.058*Math.sin(t*.897)+rig.trim*rig.canvas*.291;break;
   case 'hoist':{
    const amplitude=.17+.404*k;
    const g=amplitude*(.5+.5*Math.sin(1.917*t+p.index*2.991))-.098;
    if(p.fixed)mesh.scale.y=1-g;
    else {
     mesh.position.y=pos[1]+g*p.length;
     mesh.rotation.y=.049*Math.sin(t*1.611+p.index);
    }
    break;
   }
   case 'release':{
    const z=active?(t*.734+p.side*.216)%1:0;
    mesh.position.x=pos[0]-p.length*z*.209;
    mesh.position.y=pos[1]+1.67*Math.sin(Math.PI*z)-Math.min(pos[1]-1,z*z*24.1);
    mesh.rotation.x=z*.776*p.side;
    mesh.scale.setScalar(Math.max(.01,1-Math.max(0,z-.877)*8));
    break;
   }
   case 'propeller':{
    const rpm=p.side<0?rig.port:p.side>0?rig.starboard:rig.shaft;
    mesh.rotation.x-=dt*run*rpm*(p.side||1)*1.487/p.r;
    break;
   }
   case 'differential':{
    // Positive helm turns to starboard, so the port wheel runs ahead.
    const drive=(p.side<0?rig.port:rig.starboard)/p.r;
    const yaw=rig.pivot?0:active?p.side*(1.671+drive):p.side*rig.wheel*.132*Math.abs(drive);
    mesh.rotation.z-=(drive-yaw)*dt*run;break;
   }
   case 'sideCanvas':{
    const side=(rig.side||0)*rig.canvas,span=Math.abs(side);
    mesh.visible=span>.025;
    if(mesh.visible){
     mesh.scale.set(Math.sqrt(span),.24+.76*span,side);
     mesh.rotation.y=.065*Math.sin(t*1.73)*span;
    }
    break;
   }
   case 'canvas':
    // The dedicated skills must not also kick both original sails out.
    setCanvas(item,part,rig,t,!preview&&(rig.side!=null||rig.backed!=null)?0:k);
    break;
   case 'mandible':
    mesh.rotation.y=-p.side*k*(.211+.205*Math.sin(t*3.27));
    mesh.rotation.z=-.023+.047*Math.cos(t*1.51+p.side)+.105*k;break;
   case 'blink':{
    const now=t%6.167;
    const closed=Math.exp(-((now-4.9)**2)*104)+.57*Math.exp(-((now-5.38)**2)*147);
    mesh.scale.y=run?1-.953*closed:.071;break;
   }
   case 'signal':
    mesh.scale.setScalar(1+(.21+.19*Math.cos(4*t))*(active?7:.676));break;
   case 'reef':
    mesh.rotation.x=p.side*(p.bias+Math.sin(t*1.22+p.phase)*p.amount-k*.162)*run;
    mesh.rotation.z=run*.023*Math.sin(t*1.44+p.phase);break;
   case 'trunnion':trainGun(item,part,preview,t);break;
   case 'broadside':{
    const last=a[p.side<0?'port':'star']||0;
    if(last>(part.last||0)+.41&&part.last!==undefined)part.heat=1;
    part.last=last;
    if(preview&&active&&Math.floor(t*1.22)%2===(p.side>0?1:0)&&t*1.22%1<.12)part.heat=1;
    const y=p.retract?retract(preview?(active?k:0):deploy):0;
    mesh.position.z=pos[2]-p.side*(p.travel*(part.heat||0)+(p.retract||0)*y);
    part.heat=(part.heat||0)*Math.exp(-dt*2.77);break;
   }
   case 'coil':case 'lid':{
    const spread=seal(preview?(active?k:0):deploy);
    if(p.type==='coil'){
     mesh.rotation.z=-.811*spread;
     mesh.position.y=pos[1]-p.height*spread;
    }else{
     mesh.position.y=pos[1]+(p.inner?1.11:.539)*(1-spread)-p.drop*spread;
     mesh.position.z=pos[2]+p.side*(-1.679+2.561*smooth(spread*1.961));
    }
    break;
   }
   case 'trimTank':case 'pearl':case 'pressureBell':case 'cork':case 'streamer':{
    const dive=seal(preview?(active?k:0):deploy);
    if(p.type==='trimTank')mesh.position.y=pos[1]-p.distance*dive;
    else if(p.type==='pearl'){
     mesh.scale.setScalar(1-dive*.237);
     mesh.position.y=pos[1]+run*.233*Math.sin(t*1.834)-dive*1.13;
    }else if(p.type==='pressureBell'){
     mesh.scale.y=1-.286*dive+run*.009*Math.sin(t*2.046);
    }else if(p.type==='cork'){
     mesh.rotation.x=p.side*(1-dive)*2.99;
    }else{
     mesh.rotation.z=.042*run*Math.sin(t*1.41+p.index)+.237*dive;
     mesh.rotation.x=p.side*(.052*run*Math.cos(t*1.791+p.index)-.396*dive);
     mesh.rotation.y=p.side*(.057*run*Math.sin(t*1.01+p.index)-.169*dive);
    }
    break;
   }
   case 'row':case 'flex':{
    const period=preview?t:SCULL.duration-(a.effect||0),side=p.side;
    const power=preview?active?k:0:Math.min(1,deploy*3.744);
    const phase=strokeAngle(period,p.i,side,a.drift||1);
    const stroke=run*.041*Math.cos(t*2.741+p.i);
    if(!active&&(rig.transverse||rig.pivot)){
     const delta=clamp(rig.transverse+rig.pivot*(1-p.i/1.5),-1,1);
     const catchAt=t*3.418+p.i*.669;
     if(p.type==='row'){
      mesh.rotation.x=side*(stroke+.248*Math.abs(delta)*Math.cos(catchAt));
      mesh.rotation.y=-side*(.096+stroke)+.214*delta*Math.sin(catchAt);
     }else mesh.rotation.x=side*(-.116+stroke)+.386*delta*Math.sin(catchAt);
     break;
    }
    if(p.type==='row'){
     mesh.rotation.x=side*(stroke+power*(.115+.197*Math.cos(phase)));
     mesh.rotation.y=-side*(.096+stroke+.163*power*Math.sin(phase));
    }else{
     mesh.rotation.x=side*(-.116+stroke+power*(.121+.471*Math.sin(phase)));
    }
    break;
   }
   case 'finStroke':
    mesh.rotation.x=p.side*(p.angle+run*p.amplitude*(1.24+.67*rig.stroke)*Math.sin(rig.beat+p.phase)+.138*k-.084*rig.spread);
    mesh.rotation.y=p.side*(run*.073*Math.cos(1.46*t+p.phase)+.154*rig.spread);break;
   case 'harp':{
    if(!active&&!part.resonating)break;
    part.resonating=active;
    const pos=mesh.geometry.attributes.position;
    const rest=part.rest??=pos.array.slice();
    const age=preview?t%resonanceAge:resonanceAge-a.effect;
    for(let i=0;i<p.wire.length;i++){
     const note=age-i*CHOIR.step,w=p.wire[i];
     const amount=active&&note>0?.9*Math.sin(note*(21+i*1.43))*Math.exp(-note*1.91):0;
     for(let j=w.start;j<w.end;j++){
      const y=pos.getY(j),envelope=clamp((y-w.from)/(w.to-w.from||1));
      pos.setZ(j,rest[j*3+2]+Math.sin(PI*envelope)*amount);
     }
    }
    pos.needsUpdate=true;
    break;
   }
   case 'hydrofoil':{
    const spread=preview?(active?k:0):deploy;
    // The ray's spar also sets flight incidence. Open toward level only
    // while folded, leaving deployed wings and the hinge axis unchanged.
    const angle=-.615+.784*spread+(.118+.067*rig.stroke-.095*spread)*Math.sin(rig.beat)*run;
    mesh.rotation.x=p.side*(angle-.53*Math.min(0,angle)*rig.spread);
    break;
   }
   case 'pressure':
    mesh.position.x=pos[0]+k*.714;mesh.position.y=pos[1]+.147*Math.sin(t*2.571);
    mesh.scale.z=1-.036*k;break;
   case 'flap':{
    const phase=rig.beat+p.phase+p.side*rig.wheel*.29;
    mesh.rotation.x=p.side*(p.bias+Math.sin(phase)*(p.amount+.145*rig.stroke)+u*.14)*run;
    mesh.rotation.y=p.side*(.177*rig.spread+.092*rig.stroke*Math.cos(phase))*run;
    mesh.rotation.z=.055*Math.cos(phase)*run;break;
   }
   case 'tail':
    mesh.rotation.y=run*(.113+rig.stroke*.134)*Math.sin(rig.beat+p.phase)+.231*rig.wheel;
    mesh.rotation.z=run*(p.waterEdge?.19+.34*rig.stroke:.16)*Math.cos(rig.beat+p.phase);break;
   case 'turn':
    mesh.rotation[p.axis||'y']+=dt*p.speed*run*(1+u*2);break;
   case 'lift':
    mesh.position.y=pos[1]+k*p.rise+Math.sin(t*1.32)*.29;break;
   case 'spread':
    mesh.position.z=pos[2]+(a.deployment??k)*p.span;
    mesh.rotation.x=p.angle*k;break;
   case 'beat':
    mesh.scale.setScalar(1+.06*Math.sin(t*2.1)+k*.24);break;
  }
 }
 if(item.model.userData.batteries?.length)trainBatteries(item.model.userData.batteries);
}
