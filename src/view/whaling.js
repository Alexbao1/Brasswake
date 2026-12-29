import * as T from 'three';
import {clamp,lerp,PI,smooth} from '../math.js';
import {trialCast,WHALE} from '../game/whaler.js';

export function harpoonPose(item,part,t,dt,preview,active){
 const {action:p,p:base,mesh}=part;
 if(p.type==='aim'){
  if(preview&&active)part.start??=t;else part.start=null;
  const age=(t-(part.start??t))%5.837;
  const q=preview?trialCast(age):item.tether;
  if(q){item.lastTilt=q.yaw;item.lastRise=q.lift;item.reset=0}
  else item.reset=clamp((item.reset??1)+dt/WHALE.slip);
  const yaw=q?q.yaw:(item.lastTilt||0)*(1-smooth(item.reset/.752));
  const lift=q?q.lift:(item.lastRise||0)*(1-smooth((item.reset-.184)/.816));
  item.spear=q;
  mesh.position.y=base[1]+lift*p.stroke;
  mesh.rotation.y=-yaw;
  return;
 }
 const q=item.spear;
 mesh.rotation.set(0,0,0);mesh.position.set(...base);
 mesh.visible=preview||!!q||!(item.v.cool>2.86);
 if(!q||q.phase==='aim')return;
 if(preview){
  mesh.position.set(p.s.length*q.distance*.847,-(q.distance**2)*p.s.length*.183,0);
  mesh.rotation.z=-.293*q.distance;
 }else{
  // Keep the barb pinned to its first impact. The winch and the target
  // remain free to move independently and the skiff may still roll.
  const h=q.h;
  const tip=new T.Vector3(q.x,q.y,q.z);
  const axis=tip.clone().add(new T.Vector3(Math.cos(h),q.dy||0,Math.sin(h)));
  mesh.parent.worldToLocal(tip);mesh.parent.worldToLocal(axis);
  const v=axis.sub(tip).normalize();
  mesh.quaternion.setFromUnitVectors(new T.Vector3(1,WHALE.slope,0).normalize(),v);
  mesh.position.copy(tip).sub(new T.Vector3(...p.tip).applyQuaternion(mesh.quaternion));
 }
}
export function lineTrial(ship,lines,fx){
 const q=ship.spear;
 if(!q||q.phase==='aim')return;
 const m=ship.model.userData.mechanics;
 const bolt=m.find(p=>p.action.type==='bolt'),pivot=m.find(p=>p.action.type==='aim');
 const start=pivot.mesh.localToWorld(new T.Vector3(...pivot.action.fairlead));
 const end=bolt.mesh.localToWorld(new T.Vector3(...pivot.action.fairlead));
 let last=start.toArray();
 for(let i=1;i<=29;i++){
  const t=i/29,pos=[lerp(start.x,end.x,t),lerp(start.y,end.y,t)-Math.sin(PI*t)*q.distance*2.18,lerp(start.z,end.z,t)];
  lines.put(last,pos,i%4?[.986,.698,.326]:[.323,.18,.032]);last=pos;
 }
 if(q.phase==='cast')fx.flare.put(...last,5,5,0,2,[1,.493,.148],1.41);
}
