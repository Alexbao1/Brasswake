// Port-only orbit. Work in the quay's metre frame so every yaw has
// identical clearance in all eight harbours. The rotating model gallery,
// gun bench and cameras at sea don't use this height field.
import {Box3,Matrix4} from 'three';
import {angle,clamp,ease,lerp,smooth} from '../math.js';
import {contactLayout} from './contactLayout.js';
import {globalPoint,shores,QUAY_EDGE} from '../game/archipelago.js';
import {berthPlan} from '../game/anchorage.js';
import {HULLS} from '../game/hulls.js';
import {ridgeMill} from '../view/ridge.js';

const cell=2.5,W=313,H=211,X=156,Z=158;
const busy=new WeakMap(),stops=new WeakMap();
function fill(grid,x0,x1,z0,z1,y){
 const left=Math.max(0,Math.floor(x0/cell)+X),right=Math.min(W-1,Math.ceil(x1/cell)+X);
 const low=Math.max(0,Math.floor(z0/cell)+Z),high=Math.min(H-1,Math.ceil(z1/cell)+Z);
 for(let z=low;z<=high;z++)for(let i=z*W+left,end=z*W+right;i<=end;i++)if(y>grid[i])grid[i]=y;
}
// The terrain, houses and wharf are three merged non-indexed Forge
// meshes baked directly in the harbour frame. Cover the triangle's
// footprint, not just its vertices (a thin rail mustn't fall in a gap).
function bake(grid,p,r,from,end){
 for(let i=from;i<end;i+=9){
  const top=Math.max(p[i+1],p[i+4],p[i+7]);
  if(top<1)continue;
  fill(grid,Math.min(p[i],p[i+3],p[i+6]),Math.max(p[i],p[i+3],p[i+6]),
   Math.min(p[i+2],p[i+5],p[i+8])-r,Math.max(p[i+2],p[i+5],p[i+8])-r,top);
 }
}
function clearanceMap(land,grid){
 if(!grid){
  grid=new Float32Array(W*H);
  // Temporary coverage while the nearby district is streaming in.
  fill(grid,-118,118,-139,-40,34);
  fill(grid,-118,118,-41,-13,16);
  for(const side of [-1,1]){
   fill(grid,side*115-10,side*115+10,-34,-13,65);
   fill(grid,side*72-5,side*72+5,-36,16,42);
  }
  fill(grid,-34,34,-143,-80,57);
 }
 // Moving objects are reserved by their complete travel, without
 // reading any transforms or raycasting the animated population.
 const mill=ridgeMill(land);
 fill(grid,mill.x-17,mill.x+17,mill.z-land.r+5,mill.z-land.r+13,mill.y+38);
 for(const f of [-1,1]){
  fill(grid,85*f-3,85*f+3,-5,14,16);
  fill(grid,72*f-4,72*f+4,-4,20,10);
  fill(grid,24*f-15,24*f+15,-5,29,6);
 }
 fill(grid,-113,-96,-5,20,16);
 // A sloping envelope raises the eye before an obstacle reaches the
 // view line. Max passes preserve narrow silhouettes and never lower
 // the real roof height. Interpolate the padded cells when dragging.
 const step=cell*1.14;
 for(let z=0;z<H;z++){
  const a=z*W,end=a+W-1;
  for(let i=a+1;i<=end;i++)grid[i]=Math.max(grid[i],grid[i-1]-step);
  for(let i=end-1;i>=a;i--)grid[i]=Math.max(grid[i],grid[i+1]-step);
 }
 for(let i=W;i<grid.length;i++)grid[i]=Math.max(grid[i],grid[i-W]-step);
 for(let i=grid.length-W-1;i>=0;i--)grid[i]=Math.max(grid[i],grid[i+W]-step);
 return grid;
}
function sceneField(v,land,demand){
 const harbour=v.islands?.children?.find(o=>o.name==='Harbour '+land.port);
 if(harbour){
  let rec=busy.get(harbour);
  if(!rec){
   rec={grid:new Float32Array(W*H),part:0,index:0};
   busy.set(harbour,rec);
  }
  // During the default seaward orbit the eye is outside the last pile.
  // Bake incoming meshes progressively with the port stream. If the
  // player drags behind the quay first, finish the available mesh now.
  let left=demand?Infinity:12288*9;
  while(rec.part<3&&left>0){
   const name=rec.part===2?'Inner basin':'Town';
   const mesh=harbour.children.find(o=>o.name===name)?.children[rec.part%2];
   const p=mesh?.geometry?.attributes.position?.array;
   if(!p)break;
   const end=Math.min(p.length,rec.index+left);
   bake(rec.grid,p,land.r,rec.index,end);
   left-=end-rec.index;rec.index=end;
   if(end===p.length){
    rec.index=0;rec.part++;
    if(rec.part===3)clearanceMap(land,rec.grid);
   }
  }
  if(rec.part===3)return rec.grid;
 }
 if(!demand)return null;
 if(!busy.has(land))busy.set(land,clearanceMap(land));
 return busy.get(land);
}
function surface(grid,x,z){
 const a=x/cell+X,b=z/cell+Z;
 if(a<0||a>=W-1||b<0||b>=H-1)return 0;
 const u=a|0,v=b|0,t=a-u,q=b-v,i=v*W+u;
 return (grid[i]*(1-t)+grid[i+1]*t)*(1-q)+(grid[i+W]*(1-t)+grid[i+W+1]*t)*q;
}
function visible(grid,x,z,deck,ex,ez,floor){
 const dx=ex-x,dz=ez-z,steps=Math.ceil(Math.hypot(dx,dz)/1.28);
 for(let i=steps;i>0;i--){
  const u=i/steps,h=surface(grid,x+dx*u,z+dz*u);
  if(h<=1)continue;
  // A narrow clearance at the target grows to a clear near plane at
  // the camera. Close posts cannot force a bird's-eye view at the pier.
  floor=Math.max(floor,deck+(h+.27-deck)/u+3.36);
 }
 return floor;
}

// The ship's hull can be asymmetric. Use cached local mesh bounds from
// the ship builder, even if the root has already been placed in the world.
function rigBounds(item){
 const box=new Box3(),part=new Box3();
 let portSide=item.beam*.5;
 function visit(parent,base){
  for(const o of parent.children){
   if(o.matrixAutoUpdate)o.updateMatrix();
   const m=base.clone().multiply(o.matrix);
   if(o.geometry){
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    part.copy(o.geometry.boundingBox).applyMatrix4(m);
    if(!part.isEmpty()){
     box.union(part);
     if(part.min.y<7)portSide=Math.max(portSide,-part.min.z);
    }
   }
   if(o.children.length)visit(o,m);
  }
 }
 if(item.model?.isObject3D)visit(item.model,new Matrix4());
 if(box.isEmpty()){
  const data=item.model?.userData,extent=data?.extent;
  const l=(extent?.[0]??item.length)*.53,b=(extent?.[2]??item.beam)*.54;
  box.min.set(-l,-10,-b);box.max.set(l,data?.highest??item.length*.72,b);
 }
 return {box:box.expandByScalar(3.12),berth:QUAY_EDGE+Math.max(item.beam*.5+2.3,portSide+1.52)};
}
// Pull back just enough along the same optical axis to clear the rig.
// A close view from the bow stays low, and a vertical shot clears the
// masthead. When zooming out the point of interest can be on the quay.
function beyondRig(box,z,y,yaw,pitch,range,x=0){
 const dx=Math.cos(yaw)*Math.cos(pitch),dz=Math.sin(yaw)*Math.cos(pitch);
 const tx=dx===0?Infinity:((dx<0?box.min.x:box.max.x)-x)/dx;
 const tz=dz===0?Infinity:((dz<0?box.min.z:box.max.z)-z)/dz;
 const ty=(box.max.y-y)/Math.sin(pitch);
 return Math.max(range,Math.min(tx,tz,ty));
}

// The same scene and model ownership as a single ship. Stream one extra
// hull per frame after the first pair instead of blocking on twelve builds.
function berthFleet(a,state,land,instant){
 const {view,c}=a.a;
 if(!c?.fleet||!view.ships||!view.setShip)return;
 const focus=a.item;
 if(instant||!state.fleet){
  const roster=c.fleet.filter(id=>id!==focus.v.id).map(id=>c.ships.find(q=>q.id===id)).filter(Boolean);
  const key=JSON.stringify(roster.map(v=>[v.id,v.type,v.faction,v.drivetrain,v.keel?.stamp,v.strain,
   v.skin,v.paint,v.mount,v.work,v.starFit,v.fit,v.relics]));
  if(state.key!==key){
   for(const id of view.ships.keys())if(id!==focus.v.id)view.clearShip(id);
   state.key=key;state.fleet=[focus];state.rigs=[state.rig];state.waiting=roster;
   state.formation=null;state.changed=true;
  }
 }
 while(state.waiting.length){
  const v=state.waiting.shift(),s=HULLS[v.type];
  const escort=view.setShip({...v,anchor:true,anchored:true,anchorDepth:1,canvas:0,telegraph:0,
   shaft:0,speed:0,length:s.length,beam:s.beam,deck:s.deck,active:0},2);
  state.fleet.push(escort);state.rigs.push(rigBounds(escort).box);state.changed=true;
  if(!a.a.options?.reduced)break;
 }
 if(!state.changed)return;
 state.changed=false;
 const places=berthPlan(state.rigs,state.berth,state.rigs.length+state.waiting.length);
 let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity,top=0;
 for(const [i,{x,z}] of places.entries()){
  const ship=state.fleet[i],r=state.rigs[i];
  const pos=globalPoint(land,x,land.r+z);
  // The quay state is a copy from Anchorage.setup, never a campaign vessel.
  Object.assign(ship.v,pos,{h:land.yaw});
  Object.assign(ship,pos,{h:land.yaw});
  left=Math.min(left,x+r.min.x);right=Math.max(right,x+r.max.x);
  far=Math.max(far,z+r.max.z);near=Math.min(near,z+r.min.z);top=Math.max(top,r.max.y);
 }
 view.quayShip=focus.v;
 if(places.length>1)state.formation={places,x:(left+right)*.5,z:(near+far)*.5,y:top*.338};
}

// Fit every corner in camera coordinates. The bottom quarter is needed for
// the current vessel's name, previous / next controls and departure buttons.
function fitFleet(state,x,y,z,yaw,pitch,aspect){
 const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(pitch),st=Math.sin(pitch);
 const tangent=Math.tan(19*Math.PI/180);
 let range=0;
 for(const [i,p] of state.formation.places.entries()){
  const r=state.rigs[i];
  for(const hx of [r.min.x,r.max.x])for(const hz of [r.min.z,r.max.z]){
   const dx=p.x+hx-x,dz=p.z+hz-z;
   const along=dx*c+dz*s,across=Math.abs(dx*s-dz*c);
   for(const dy of [-1.2-y,r.max.y-y]){
    const above=dy*ct-along*st,depth=dy*st+along*ct;
    range=Math.max(range,depth+Math.max(across/(aspect*.861),Math.abs(above)/(above>0?.691:.499))/tangent);
   }
  }
 }
 return range;
}
// Protect a close orbit against a neighbouring hull as well as the shore.
// Test the horizontal slab before raising the eye over spars and masts.
function clearEscort(state,target,ex,ez,deck,floor){
 const {x,z}=state.formation.places[target],dx=ex-x,dz=ez-z;
 for(let i=0;i<state.fleet.length;i++){
  if(i===target)continue;
  const p=state.formation.places[i],r=state.rigs[i];
  const left=p.x+r.min.x-x,right=p.x+r.max.x-x;
  let first=0,last=1;
  if(dx!==0){
   first=Math.max(first,Math.min(left/dx,right/dx));
   last=Math.min(last,Math.max(left/dx,right/dx));
  }else if(left>0||right<0)continue;
  if(first>last)continue;
  const low=p.z+r.min.z-z,high=p.z+r.max.z-z;
  if(dz!==0){
   first=Math.max(first,Math.min(low/dz,high/dz));
   last=Math.min(last,Math.max(low/dz,high/dz));
  }else if(low>0||high<0)continue;
  if(first<=last&&first>0)floor=Math.max(floor,deck+(r.max.y-deck)/first);
 }
 return floor;
}
function eyeFloor(state,ex,ez,floor){
 for(const [i,p] of state.formation.places.entries()){
  const r=state.rigs[i],dx=ex-p.x,dz=ez-p.z;
  const gap=Math.max(0,dx-r.max.x,r.min.x-dx,dz-r.max.z,r.min.z-dz);
  floor=Math.max(floor,r.max.y-gap*2);
 }
 return floor;
}
// Interpolate the two protected views, never a vessel or a mooring.
// A second click starts at the current pose, including a partial pan.
function moveToShip(state,v,land,to,dt){
 const trip=state.trip;
 if(!trip)return to;
 const {from}=trip,u=smooth((trip.time+=dt)/.58);
 if(u===1){state.trip=null;return to}
 const x=lerp(from.x,to.x,u),z=lerp(from.z,to.z,u),y=lerp(from.y,to.y,u);
 const yaw=from.yaw+angle(to.yaw-from.yaw)*u;
 const pitch=lerp(from.pitch,to.pitch,u),range=lerp(from.distance,to.distance,u);
 const run=range*Math.cos(pitch),ex=x+Math.cos(yaw)*run,ez=z+Math.sin(yaw)*run;
 // Leave room for a mast in the path between two close-ups.
 const lift=Math.min(83,Math.hypot(from.x-to.x,from.z-to.z)*.26)*Math.sin(Math.PI*u)**2;
 let rise=eyeFloor(state,ex,ez,y+range*Math.sin(pitch)+lift)-y;
 if(ez<state.berth)rise=Math.max(rise,surface(sceneField(v,land,true),ex,ez)+3.5-y);
 return {x,y,z,yaw,distance:Math.hypot(run,rise),pitch:Math.atan2(rise,run)};
}
export function placeAtBerth(a,dt,instant=false){
 const v=a.a.view,{item}=a,land=shores[v.dockedPort];
 let state=stops.get(item);
 if(!state){
  const {box,berth}=rigBounds(item);
  state={extra:0,rig:box,berth};stops.set(item,state);
 }
 berthFleet(a,state,land,instant);
 const f=state.formation,selected=f?state.fleet.findIndex(s=>s.v.id===a.a.focus):0;
 a.berthItem=state.fleet?.[selected];
 const close=!!(f&&a.berthClose),k=f&&!close?smooth((a.zoom-.53)/.47):0;
 const index=k===1||selected<0?0:selected,focus=state.fleet?.[index]??item;
 const L=focus.length,box=state.rigs?.[index]??state.rig;
 const {x:bx,z:berth}=f?.places[index]??{x:0,z:state.fleet?state.berth:QUAY_EDGE+2.3+item.beam*.5};
 const wide=close?0:clamp((a.zoom-1.06)/.84),normal=Math.max(100,L*1.77);
 let target=normal*a.zoom+(260-normal*1.9)*wide;
 let yaw=a.yaw+.074,pitch=a.pitch+.055+wide*.105;
 let x=bx,z=lerp(berth+.2,-15,wide),y=Math.max(1.75,L*.18+(21-L*.18)*wide+a.pan*L);
 if(close){
  // Include outboard wings and bowsprits even on a tall display.
  const aspect=v.camera?.aspect||a.a.W/a.a.H||16/9;
  const reach=Math.max(-box.min.x,box.max.x);
  target=Math.max(normal,reach*3.73/aspect,(box.max.z-box.min.z)*1.65,box.max.y*2.91)*a.zoom;
 }else if(f){
  const n=f.places.length+state.waiting.length;
  const angle=clamp(.088*(n-1),.157,.877);
  const cx=instant?f.x:ease(state.cx??f.x,f.x,10,dt),cz=instant?f.z:ease(state.cz??f.z,f.z,10,dt);
  state.cx=cx;state.cz=cz;
  const overviewPitch=Math.min(1.528,.214+angle),overviewYaw=1.19+Math.min(.301,.08*(n-1));
  const aspect=v.camera?.aspect||a.a.W/a.a.H||16/9;
  if(f.aspect!==aspect){
   f.aspect=aspect;
   f.fit=fitFleet(state,f.x,f.y,f.z,overviewYaw,overviewPitch,aspect);
  }
  target=lerp(target,Math.max(normal,f.fit)*Math.min(1.46,a.zoom),k);
  x=lerp(x,cx,k);z=lerp(z,cz,k);y=lerp(y,f.y+a.pan*L,k);
  yaw+=(overviewYaw-1.19)*k;pitch+=angle*k*smooth((a.pitch-.021)/.138);
 }
 if(!f||a.a.options?.reduced)state.trip=null;
 else if(state.shot&&(state.close!==close||k<1&&state.selected!==selected))state.trip={from:state.shot,time:0};
 state.close=close;state.selected=selected;
 pitch=Math.min(1.528,pitch);
 // Keep the requested zoom separate from the protective adjustment.
 // Feeding the longer safe distance back into the wheel causes creep.
 const direct=instant||state.trip||a.a.options?.reduced;
 const range=state.range=direct?target:ease(state.range??target,target,13,dt);
 const optical=beyondRig(box,z-berth,y,yaw,pitch,range,x-bx);
 const run=optical*Math.cos(pitch),rise=optical*Math.sin(pitch);
 const ex=x+run*Math.cos(yaw),ez=z+run*Math.sin(yaw);
 const grid=sceneField(v,land,ez<berth),deck=Math.max(6.03,(focus.s?.deck??L*.078)+1.19);
 let floor=4.6;
 if(grid&&ez<berth)for(let i=-2;i<=2;i++)floor=visible(grid,bx+i*L*.20,berth,deck,ex,ez,floor);
 if(f)floor=eyeFloor(state,ex,ez,clearEscort(state,index,ex,ez,deck,floor));
 const needed=Math.max(0,floor-y-rise);
 // Never wait for an easing spring while diving into a wall. On the
 // lee side ease back to the exact user setting rather than clamping it.
 const extra=state.extra=direct?needed:Math.max(needed,ease(state.extra,needed,9.2,dt));
 const shot=state.shot=moveToShip(state,v,land,{x,y,z,yaw,distance:Math.hypot(run,rise+extra),pitch:Math.atan2(rise+extra,run)},dt);
 const at=globalPoint(land,shot.x,land.r+shot.z);
 v.distance=shot.distance;v.pitch=shot.pitch;v.yaw=land.yaw+shot.yaw;
 v.center.set(at.x,shot.y,at.z);
}

// The frame uses design pixels. Measure the fixed HUD only when a new
// port panel is mounted or resized, then project the selected ship each frame.
const labels=new WeakMap();
export function markBerth(anchor){
 const {screen,view,scale,W,H}=anchor.a,ship=anchor.berthItem;
 const tag=screen?.querySelector('.berthTag');
 if(!tag)return;
 const hide=()=>{tag.style.visibility='hidden'};
 if(!ship||anchor.photo)return hide();
 let info=labels.get(tag);
 if(!info||info.W!==W||info.H!==H||info.scale!==scale){
  const blocked=[{left:0,right:W,top:0,bottom:79},{left:0,right:W,top:H-82,bottom:H}];
  for(const el of screen.querySelectorAll('.portMate,.portIdentity,.dockPins,.currentVessel,.departure')){
   const b=el.getBoundingClientRect();
   blocked.push({left:b.left/scale,right:b.right/scale,top:b.top/scale,bottom:b.bottom/scale});
  }
  info={W,H,scale,blocked,w:tag.offsetWidth,h:tag.offsetHeight};
  labels.set(tag,info);
 }
 const {x,z}=ship.v,y=ship.model.position.y;
 const mast=view.screen(x,y+ship.model.userData.highest,z),base=view.screen(x,y,z);
 if(!base.visible||!mast.visible||base.y<0||mast.y>H*scale)return hide();
 const pin=contactLayout({x:base.x/scale,above:mast.y/scale-12,below:base.y/scale+18,w:info.w,h:info.h},W,H,info.blocked);
 if(!pin)return hide();
 tag.style.transform='translate('+pin.left+'px,'+pin.top+'px)';
 tag.style.setProperty('--tip',pin.tip+'px');
 tag.classList.toggle('flipped',pin.flipped);
 tag.style.visibility='visible';
}
