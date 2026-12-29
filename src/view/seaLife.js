import * as T from 'three';
import {dist,clamp,smooth,TAU} from '../math.js';
import {habits,cellSize,habitatsAround,swimPose,clearance} from './wildWater.js';
import {seaAnimal,swimmingSkin} from './wildShapes.js';
import {WildSpray} from './wildSpray.js';
import {whaleBreath,whaleFoam,paintWhaleFoam} from './whaleWater.js';

import {BayWings} from './bayWings.js';
import {calfGround,calfPose,bayPod} from './ashCalf.js';
const roosts=[{x:339,z:165},{x:958,z:427}];
function makeSchool(scene,kind,calf){
 const {count}=habits[kind];
 const geometry=seaAnimal(kind,calf);
 const beat=new T.InstancedBufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('beat',beat);
 const mesh=new T.InstancedMesh(geometry,swimmingSkin(kind),count);
 mesh.name=calf?'白烬幼鲸':'wild-'+kind;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.raycast=()=>{};
 mesh.boundingSphere=new T.Sphere(new T.Vector3(),habits[kind].radius*1.65+30);
 mesh.visible=false;scene.add(mesh);
 return {mesh,beat,poses:Array.from({length:count},()=>({}))};
}

export class SeaLife{
 constructor(scene){
  this.scene=scene;this.schools=new Map();
  this.marker=new T.Object3D();this.hit={};this.sight={};this.calfSight=null;
 }
 hide(){
  this.calfSight=null;
  if(this.gulls)this.gulls.mesh.visible=false;
  if(this.active)this.active.mesh.visible=false;
  if(this.spray)this.spray.cloud.visible=false;
  this.active=null;
 }
 update(surface,ships,watch){
  this.hide();
  if(!Number.isFinite(watch?.sailTime)||!surface.bed.chart||!ships?.size||surface.rough>=.77)return;
  const lead=ships.values().next().value;
  const day=watch.sailDay||1,cx=Math.floor(lead.x/cellSize),cz=Math.floor(lead.z/cellSize);
  if(this.cx!==cx||this.cz!==cz||this.day!==day){
   this.cx=cx;this.cz=cz;this.day=day;
   this.sites=habitatsAround(cx,cz,day);
  }
  let nearest=1,site;
  for(const p of this.sites){
   const fraction=dist(lead,p)/p.reach;
   if(fraction<nearest){site=p;nearest=fraction}
  }
  const rate=watch.sailRate||1;
  for(const bank of [bayPod,calfGround]){
   const fraction=dist(lead,bank)/bank.reach;
   if(fraction<nearest){nearest=fraction;site=bank}
  }
  if(rate<12)for(const roost of roosts){
   const range=dist(lead,roost);
   if(range>=177)continue;
   const power=(1-smooth((range-121)/56))*(1-smooth((rate-4)/8))*(1-smooth((surface.rough-.31)/.46));
   if(power>.03)(this.gulls??=new BayWings(this.scene)).fly(roost,watch.sailTime,surface,ships,power);
  }
  if(!site)return;
  const time=watch.sailTime,kind=site.kind,whale=kind==='whale';
  // At high time scales a breach lasts less than a video frame. Keep
  // the animals submerged while fast forwarding, not frozen in mid-air.
  const pace=1-smooth(whale?(rate-8)/24:(rate-4)/8);
  const arrival=1-smooth(whale?(nearest-.945)/.055:(nearest-.81)/.19);
  const strength=pace*arrival*(1-smooth((surface.rough-.31)/.46));
  if(strength<=.001)return;
  const key=site.calf?'calf':kind;
  if(!this.schools.has(key))this.schools.set(key,makeSchool(this.scene,kind,site.calf));
  const spray=this.spray??=new WildSpray(this.scene);
  const {mesh,beat,poses}=this.active=this.schools.get(key);
  const marker=this.marker;
  mesh.position.set(site.x,0,site.z);mesh.count=0;
  spray.reset(site,watch.night?1:0);
  for(let i=0;i<poses.length;i++){
   if(site.inlet&&i>=site.pod.length){poses[i].ink=poses[i].ring=0;continue}
   const p=site.calf?calfPose(time,poses[i],pace):swimPose(site,i,time,poses[i]);
   const safe=strength*clearance(p,ships),L=p.length;
   const y=p.y-(1-safe)*(L+2);
   p.ink=0;p.ring=0;p.foam=false;
   const submerged=y<-.61*L;
   if(safe<=.001||submerged&&!(p.impact>=0&&p.impact<1.05))continue;
   // In a deep dive the flukes are the last part to leave the surface.
   if(whale&&y<-(.255+.54*Math.abs(Math.sin(p.pitch))+.44*Math.abs(p.bend))*L)continue;
   const c=Math.cos(p.h),s=Math.sin(p.h);
   p.level=surface.height(p.x,p.z)+y;
   if(whale){
    const r=.32*L;
    const delta=surface.height(p.x+r*c,p.z+r*s)-surface.height(p.x-r*c,p.z-r*s);
    p.pitch+=.64*Math.atan2(delta,2*r);
    const vent=smooth((y/L+.071)/.019);
    if(p.tail>.07)spray.flukes(p,surface,safe);
    else{
     if(site.calf){
      const distance=dist(p,lead),fog=this.scene.fog?.density||0;
      if(safe>.85&&y>-.87&&distance*fog<1.18){
       Object.assign(this.sight,{x:p.x,z:p.z,distance,phase:p.phase});
       this.calfSight=this.sight;
      }
      if(p.impact>=0&&p.impact<1&&safe>.75){
       const hit=calfPose(time-p.impact,this.hit,pace);
       p.wx=hit.x;p.wz=hit.z;p.wy=surface.height(hit.x,hit.z);
       p.ring=safe*(1-smooth(p.impact));
       spray.leap(p,kind,0,safe*pace);
      }
     }
     whaleBreath(spray,p,surface,safe*vent);
     const nearby=1-smooth((dist(p,lead)-135)/120);
     whaleFoam(spray,p,surface,nearby*safe*(1-smooth(p.tail/.07))*(site.calf?1-smooth((y-.25)/1.4):1));
    }
   }else if(p.impact>=0&&p.impact<1.05){
    const hit=swimPose(site,i,time-p.impact,this.hit);
    p.wx=hit.x;p.wz=hit.z;p.wy=surface.height(hit.x,hit.z);
    const breaking=safe*smooth((safe-.64)/.36);
    p.ring=breaking*(1-smooth(p.impact/1.05));
    spray.leap(p,kind,i,breaking);
   }
   p.ink=safe*(1-smooth((-y/L-.12)/(whale?.135:.47)))*(1-smooth((y/L-.5)/.9));
   if(site.calf)p.ink*=1-smooth((y-.18)/1.62);
   if(submerged)continue;
   marker.position.set(p.x-site.x,p.level,p.z-site.z);
   marker.rotation.set(p.roll,-p.h,p.pitch,'YXZ');
   marker.scale.setScalar(L);marker.updateMatrix();
   mesh.setMatrixAt(mesh.count,marker.matrix);
   beat.setXYZ(mesh.count,p.beat,p.swing,p.bend);
   mesh.count++;
  }
  mesh.visible=mesh.count>0;
  if(mesh.visible)mesh.instanceMatrix.needsUpdate=beat.needsUpdate=true;
  spray.publish();
 }
 // Reuse the ocean's wake texture so the opening and the shadow move
 // with actual waves. At chart zoom skip marks smaller than a texel.
 paint(c,scale,origin,span){
  if(!this.active)return;
  const {mesh,poses}=this.active;
  if(dist(mesh.position,origin)>.72*span+mesh.boundingSphere.radius)return;
  c.save();c.strokeStyle='#ff0000';c.fillStyle='#00ff00';
  for(const p of poses){
   const L=p.length;
   if(L*scale<.85||Math.abs(p.x-origin.x)>span*.5+L||Math.abs(p.z-origin.z)>span*.5+L)continue;
   if(p.ink>.02){
    c.globalAlpha=clamp(.29*p.ink);
    c.beginPath();c.ellipse(p.x,p.z,.46*L,.12*L,p.h,0,TAU);c.fill();
    if(p.foam)paintWhaleFoam(c,p,scale);
    else if(L>8){
     c.globalAlpha=.38*p.ink;c.lineWidth=.013*L;
     c.beginPath();c.ellipse(p.x,p.z,.385*L,.092*L,p.h,-1.76,1.76);c.stroke();
    }
   }
   if(p.ring>.02){
    c.globalAlpha=.63*p.ring;c.lineWidth=Math.max(.7/scale,L*.07);
    const r=L*(.11+.56*p.impact);
    c.beginPath();c.ellipse(p.wx,p.wz,r,r*.79,p.h,0,TAU);c.stroke();
   }
  }
  c.restore();
 }
}
