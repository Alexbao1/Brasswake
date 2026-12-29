// Local ship metres. The zones already exclude the sill, winch, sides and
// half a shoulder width. Only contiguous floors may exchange a footstep.
import {angle,clamp} from '../math.js';

const stepUp=.26,eps=1e-5;
function floorAt(s,x,z){
 if(x<s.x0-eps||x>s.x1+eps||z<s.z0-eps||z>s.z1+eps)return null;
 if(s.y1===s.y0)return s.y0;
 const t=s.axis==='z'?(z-s.z0)/(s.z1-s.z0):(x-s.x0)/(s.x1-s.x0);
 return s.y0+clamp(t)*(s.y1-s.y0);
}

export function deckHeight(w,x,z,eyeY){
 let best=null,delta=stepUp+eps;
 for(const zone of w.zones){
  const y=floorAt(zone,x,z);
  if(y==null)continue;
  const at=y+w.eyeHeight,d=Math.abs(at-eyeY);
  if(d<delta){best=at;delta=d}
 }
 return best;
}

// Visibility on a plan alone is not reachability. A bulkhead or a raised
// cabin floor can separate two points only a metre apart.
function direct(w,p,b){
 const dx=b[0]-p[0],dz=b[2]-p[2];
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.085));
 let y=p[1];
 for(let i=1;i<=n;i++){
  y=deckHeight(w,p[0]+dx*i/n,p[2]+dz*i/n,y);
  if(y==null)return false;
 }
 return Math.abs(y-b[1])<stepUp+eps;
}
const span=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
function tryStep(w,p,x,z){
 const y=deckHeight(w,x,z,p[1]);
 if(y==null)return false;
 p[0]=x;p[1]=y;p[2]=z;return true;
}

export class DeckSteps{
 constructor(seat,atHelm=false,look=0){
  this.seat=seat;
  const w=this.walk=seat.walk;
  this.p=(atHelm?seat.eye:w.start).slice();
  this.yaw=atHelm?look:w.yaw;
  this.pitch=atHelm?-.135:-.158;
  this.height=this.p[1];this.eye=this.p.slice();
  this.route=[...w.route,seat.eye];
  this.trail=[];
  this.remaining=[0];this.beat=this.sway=0;
  for(let j=this.route.length-2;j>=0;j--)this.remaining.unshift(span(this.route[j],this.route[j+1])+this.remaining[0]);
  this.bear();
 }
 bear(){
  const {seat,walk:w,p,route}=this;
  this.near=span(p,seat.eye)<=w.radius&&direct(w,p,seat.eye);
  let candidate=null,dist=Infinity;
  for(let j=route.length-1;j>=0;j--){
   const d=span(p,route[j])+this.remaining[j];
   if(d>=dist||!direct(w,p,route[j]))continue;
   dist=d;candidate=route[j];
  }
  if(!candidate){
   // Off the centre of an L-shaped stair, guide back to the nearest
   // point on a traversed leg. Never teleport or move the player.
   let penalty=Infinity;
   for(let j=1;j<route.length;j++){
    const a=route[j-1],b=route[j],dx=b[0]-a[0],dz=b[2]-a[2];
    const u=clamp(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz||1));
    const t=[a[0]+dx*u,a[1]+u*(b[1]-a[1]),a[2]+dz*u];
    const gap=span(p,t);
    if(gap<penalty&&direct(w,p,t)){penalty=gap;candidate=t;dist=gap+span(t,b)+this.remaining[j]}
   }
  }
  // Behind the cargo hatch or inside a cabin the stair isn't visible.
  // Keep only turns along the walk back to the last reachable landing.
  if(w.tools?.length){
   const trail=this.trail;
   if(candidate)trail.length=0;
   else if(trail.length){
    while(trail.length>1&&direct(w,p,trail.at(-2).p))trail.pop();
    const last=trail.at(-1);
    candidate=last.p;dist=last.dist+span(p,candidate);
   }
   if(Number.isFinite(dist))trail.push({p:p.slice(),dist});
  }
  const q=candidate??seat.eye;
  this.metres=Number.isFinite(dist)?dist:span(p,q);
  this.course=Math.atan2(q[2]-p[2],q[0]-p[0]);
 }
 get bearing(){return angle(this.course-this.yaw)}
 turn(yaw,pitch){
  this.yaw=angle(yaw);
  this.pitch=clamp(pitch,-1.32,1.28);
 }
 move(forward,right,dt,quick=false,still=false){
  const {p,walk:w}=this,mag=Math.hypot(forward,right);
  const t=clamp(dt,0,.16);
  let distance=0;
  if(t&&mag){
   const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
   const stride=t*(quick?3.94:2.22),n=Math.ceil(stride/.056);
   const dx=(c*forward-s*right)*stride/(n*mag),dz=(s*forward+c*right)*stride/(n*mag);
   for(let j=0;j<n;j++){
    const [x,,z]=p;
    if(!tryStep(w,p,x+dx,z+dz)){
     // Slide along a wall. Smaller substeps prevent a slow display from
     // skipping an entire stair landing, railing or closed threshold.
     if(Math.abs(dx)>Math.abs(dz)){
      if(!dx||!tryStep(w,p,x+dx,z))tryStep(w,p,x,z+dz);
     }else if(!dz||!tryStep(w,p,x,z+dz))tryStep(w,p,x+dx,z);
    }
    distance+=Math.hypot(x-p[0],z-p[2]);
   }
   if(distance)this.bear();
  }
  this.beat+=distance*8.6;
  this.sway+=(+(distance>.001)-this.sway)*(1-Math.exp(-t*15));
  this.height+=(p[1]-this.height)*(1-Math.exp(-t*22));
  this.eye[0]=p[0];this.eye[2]=p[2];
  this.eye[1]=this.height+(still?0:.019*this.sway*Math.sin(this.beat));
  return distance;
 }
}
