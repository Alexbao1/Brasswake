// The camera sits on a ray from its point of aim. In plan view +x means
// screen right, +z means screen down. A ship's starboard side stays right.
import {angle,clamp,PI,dist} from '../math.js';
import {intelLevel} from '../sim/battleIntel.js';
import {contactPoint} from './battleIntel.js';

export const sternYaw=h=>h+PI;
export function followYaw(yaw,h,dt){
 if(!Number.isFinite(yaw))return sternYaw(h);
 const step=angle(sternYaw(h)-yaw)*(1-Math.exp(-7*dt));
 // A sudden transfer of command must not whip the view round in one frame.
 return yaw+clamp(step,-3.6*dt,3.6*dt);
}
export function onGlass(p,yaw,origin){
 const x=p.x-(origin?.x??0),z=p.z-(origin?.z??0),s=Math.sin(yaw),c=Math.cos(yaw);
 return {x:s*x-c*z,z:c*x+s*z};
}
export function onWater(p,yaw,origin){
 const s=Math.sin(yaw),c=Math.cos(yaw);
 return {x:s*p.x+c*p.z+(origin?.x??0),z:-c*p.x+s*p.z+(origin?.z??0)};
}

export function watchPlot(w,levels){
 const visible=[];
 for(const t of w.ships){
  if(t.disabled)continue;
  const level=levels?.[t.id]??intelLevel(w,t),p=contactPoint(t,level);
  if(p)visible.push({...p,t,level});
 }
 const g=w.gate,gate=g?[{x:g.x,z:g.z-g.r},{x:g.x,z:g.z+g.r}]:[];
 const course=w.withdrawal?.auto?w.withdrawal.destination:null;
 const marks=[...visible,...gate];
 if(course)marks.push(course);
 return {visible,gate,course,marks};
}

// Snapshot centre, orientation and scale together. An order between two
// repaints uses the chart that was actually on the glass when clicked.
export function chartFrame(origin,yaw,marks){
 const radius=Math.max(573,...marks.map(p=>dist(origin,p)+35));
 const scale=84/radius;
 return {x:origin.x,z:origin.z,yaw,sx:scale,sz:scale};
}
export function chartOrder(frame,x,y){
 return onWater({x:x/frame.sx,z:y/frame.sz},frame.yaw,frame);
}

// M frames the known action with headroom for the two command strips.
// Positions in this list must be public fixes, never hidden actors.
export function overview(marks,yaw,aspect){
 const local=marks.map(p=>onGlass(p,yaw));
 const x=local.map(p=>p.x),z=local.map(p=>p.z);
 const left=Math.min(...x),right=Math.max(...x),top=Math.min(...z),bottom=Math.max(...z);
 const span=2*Math.tan(19*PI/180);
 const distance=clamp(Math.max((right-left+128)/(.565*span*aspect),(bottom-top+128)/(.47*span)),1900,10800);
 const center=onWater({x:(left+right)*.5,z:(top+bottom)*.5+.086*span*distance},yaw);
 return {...center,distance};
}
