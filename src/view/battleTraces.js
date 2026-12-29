import {clamp,lerp} from '../math.js';
import {Vector3} from 'three';
const workPoint=new Vector3();

const foam=[.69,.89,1.06],amber=[2.7,1.04,.27],ivory=[1.64,1.79,1.87],
 incoming=[2.1,1.02,.54],heated=[3.2,.53,.106],weld=[.57,1.49,1.23],steam=[.55,.76,.72];
const lead=[.48,.61,.71],hostile=[1.12,.41,.15],scorch=[.045,.057,.063];

// The presented head is authoritative, including the final interpolated hit.
export function shotTrace(q,view,lines,fx){
 const torp=q.kind==='torpedo',hot=q.kind==='hot'||q.kind==='rocket'||q.lit;
 const scale=clamp((view.cameraMoving?view.helmCamera.distance:view.distance)/375,.66,3.1);
 const shell=!torp&&!q.vertical&&q.kind!=='mortar'&&q.kind!=='rocket';
 const range=Math.max(.001,q.range),time=shell?(hot?.041:.027)*Math.min(1.8,1+.4*(scale-1)):torp?.15:hot?.115:.089;
 const length=Math.min(q.travel,q.speed*time);
 if(!(length>0))return;
 const far=view.quality===0||scale>2.2;
 const count=torp?(far?4:8):far?2:4;
 const color=torp?foam:q.team?(hot?heated:incoming):hot?amber:ivory;
 const height=q.height||0,start=q.startY??q.y;
 const head=clamp(q.travel/range);
 const arc=f=>lerp(start,1.34,f)+4*height*f*(1-f);
 const advance=f=>q.vertical?f*f*(2-f):f;
 const segment=q.vertical||q.kind==='mortar'?count:1;
 let prev=[q.x,q.y,q.z],last=prev,core;
 const e=shell&&view.camera?.matrixWorldInverse?.elements;
 for(let i=1;i<=count;i++){
  const u=i/count,f=clamp((q.travel-length*u)/range);
  const back=range*(advance(head)-advance(f));
  const x=q.x-q.dx*back,z=q.z-q.dz*back,y=torp?q.y:q.y+arc(f)-arc(head);
  if(q.team&&view.battleFrame?.inSight&&!view.battleFrame.inSight({x,z}))break;
  const point=[x,y,z];
  if(torp)fx.mist.put(x,y+.31,z,2.3+3*u,1.7+u,0,1,foam,.63*(1-u*.8));
  else if(shell&&e){
   // End each soft streak at the last visible sample. Never extend a
   // straight tracer back into fog to reveal the firing position.
   const [px,py,pz]=last,dx=px-x,dy=py-y,dz=pz-z;
   const right=e[0]*dx+e[4]*dy+e[8]*dz,up=e[1]*dx+e[5]*dy+e[9]*dz;
   const span=Math.hypot(right,up),w=scale*(hot?1.35:.89);
   fx.flare.put((x+px)/2,(y+py)/2,(z+pz)/2,w+span*1.9,w,-Math.atan2(up,right),4,
    color,(hot?.57:.43)*(1-.88*u)*clamp(span/w));
  }else{
   const size=(hot?3.6:2.45)*scale*(1-.64*u);
   fx.flare.put(x,y,z,size,size,0,2,color,(1-u*.92)*.71);
  }
  if(segment>1){lines.put(prev,point,color);prev=point}
  if(i===Math.ceil(count*.5))core=point;
  last=point;
 }
 if(segment===1&&prev!==last){
  const ink=shell&&!hot?(q.team?hostile:lead):color;
  lines.put(prev,shell&&scale<1.9&&core?core:last,ink);
 }
}

// Fixed work sites on the gunwale. No range halo or particles over open sea.
export function repairWork(ship,t,fx,dock,low){
 if(!ship?.model.visible||ship.v.disabled)return;
 const {model,length,beam,s}=ship;
 const working=dock||ship.v.repair>0;
 for(const sign of [-1,1]){
  const phase=t*1.48+(sign+1)*.23;
  const f=phase%1,along=(dock?-.21:.07)*length+f*.86;
  const c=Math.cos(ship.h),a=Math.sin(ship.h),out=sign*(working?beam*.51+.42:beam*.49);
  const {x,y,z}=workPoint.set(along,working?s.deck+1.26:s.deck*.99,out).applyQuaternion(model.quaternion).add(model.position);
  if(working){
   const pulse=(1-f)**3;
   fx.mist.put(x,y+f*1.9,z,4+2*f,3+4*f,sign+f,0,f<.24?scorch:steam,.69*(1-f));
   fx.flare.put(x,y,z,low?6:4.8,2.1+2*pulse,.36*sign,2,weld,.58+.42*pulse);
   for(let j=0;j<(low?2:4);j++){
    const u=(f+j*.21)%1,d=sign*u*(1.9+j*.63),off=(j-1.5)*u*1.28;
    fx.flare.put(x-a*d+c*off,y+u*(5.8+j*.53-8.2*u),z+c*d+a*off,
     .59,1.29,.53*sign,3,amber,1-u*u);
   }
   continue;
  }
  const glow=.5+.5*Math.sin(phase*31);
  fx.flare.put(x,y,z,low?6:3.8,low?3.6:2.4,0,2,weld,.49+.46*glow);
  fx.mist.put(x,y+1.2*f,z,1+2*f,1.3+3*f,0,0,steam,.47*(1-f));
  for(let j=0;j<(low?1:3);j++){
   const u=(phase*2+j*.33)%1,d=sign*u*(.63+j*.31);
   fx.flare.put(x-a*d,y+u*(1.9-4.2*u),z+c*d,.28,.66,.36*sign,3,amber,1-u);
  }
 }
}
