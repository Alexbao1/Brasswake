import {clamp,smooth} from '../math.js';
import {seaPitch} from './freeLook.js';

// The distance dial retains its original value throughout the orbit. Lowering
// the eye trades distance for elevation only at the bottom end of a drag.
export function waterOrbit(range,raise,length){
 const base=seaPitch(range);
 const onset=clamp(.27-base,-.44,-.025);
 const t=smooth(clamp((onset-raise)/(.72+onset)));
 const near=clamp(length*1.48+24,84,218);
 const distance=range+(Math.min(near,range)-range)*t;
 const pitch=seaPitch(range,raise)*(1-t)-.055*t;
 return {distance,t,pitch};
}

// Keep the eye above local crests, including the near plane. Tilt the
// camera up by raising its target, never by diving under the surface.
export function clearCrest(view,blend,dt=0){
 const d=view.distance,p=view.pitch,c=view.center;
 if(!blend){c.y=4;view.crestLift=0;return}
 const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw),arm=d*Math.cos(p);
 const surface=view.ocean?.surface;
 let floor=1.9;
 if(surface?.height&&surface.t!=null){
  for(const forward of [0,1.25,3.5]){
   const x=c.x+cos*(arm-forward),z=c.z+sin*(arm-forward);
   const y=surface.height(x,z);
   if(Number.isFinite(y))floor=Math.max(floor,y+1.85-forward*.23);
  }
 }
 const h=4+d*Math.sin(p);
 const lift=Math.max(floor-h,0);
 view.crestLift=Math.max(lift,(view.crestLift||0)*Math.exp(-dt*5)*Math.min(1,blend*12));
 c.y=4+view.crestLift;
}
