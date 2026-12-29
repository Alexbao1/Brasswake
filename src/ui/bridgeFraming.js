// Fit in the camera's actual axes. Only nearby escorts and contacts the
// watch has located can change the opening framing.
import {clamp,dist,smooth} from '../math.js';
import {onGlass,onWater,sternYaw} from './battleFrame.js';
// From the horizon. Leave enough height to read both gunwales while
// exposing the freeboard, the rise of a water column and a listing hull.
export const HELM_PITCH=.91;
export const HELM_FOV=38;
const back=Math.cos(HELM_PITCH),height=Math.sin(HELM_PITCH);
const span=2*Math.tan(HELM_FOV*Math.PI/360);
const edge=y=>span*y/(height+span*y*back);
const high=-edge(.183-.5);
const between=(lo,hi,v)=>lo<=hi?clamp(v,lo,hi):(lo+hi)/2;
export function openingView(u,all,target,base,aspect=16/9,contacts=[],yaw=sternYaw(u.h),bottomY=.675){
 const low=edge(bottomY-.5);
 const group=all.filter(v=>v===u||dist(v,u)<=260);
 if(target&&dist(u,target)<=820){
  group.push(target);
  for(const v of all)if(!group.includes(v)&&dist(v,target)<=240&&dist(u,v)<=820)group.push(v);
  // Include the immediate cluster without zooming to every distant scout.
  for(const v of contacts)if(v!==target&&dist(v,target)<225&&dist(v,u)<=620)group.push(v);
 }
 const hulls=group.map(v=>{
  const r=v.s.length*.5,bearing=v.h+Math.PI/2-yaw;
  return {...onGlass(v,yaw,u),rx:Math.abs(Math.cos(bearing))*r+9,rz:Math.abs(Math.sin(bearing))*r+9};
 });
 const left=Math.min(...hulls.map(h=>h.x-h.rx)),right=Math.max(...hulls.map(h=>h.x+h.rx));
 const top=Math.min(...hulls.map(h=>h.z-h.rz)),bottom=Math.max(...hulls.map(h=>h.z+h.rz));
 const aim=onGlass(target||u,yaw,u),width=span*aspect;
 const d=clamp(Math.max((bottom-top)/(low+high),(right-left)/(.51*width)),base,2680);
 const z=between(bottom-low*d,top+high*d,clamp(aim.z*.14,-d*.075,d*.09));
 let lo=-Infinity,hi=Infinity;
 for(const p of hulls){
  const visible=width*(d-(p.z+p.rz-z)*back);
  lo=Math.max(lo,p.x+p.rx-.298*visible);
  hi=Math.min(hi,p.x-p.rx+.252*visible);
 }
 const x=between(lo,hi,clamp(aim.x*.34,-d*.18,d*.18));
 return {...onWater({x,z},yaw),distance:d};
}

export const closeRange=length=>clamp(7*length,355,760);

// At high zoom a hull's centre can be well clear of the wheel while
// the stern is behind it. In camera axes a point is this far below centre:
//    (sin(pitch)*z - cos(pitch)*y) / (span*(distance - cos(pitch)*z - sin(pitch)*y)).
// Solve both edges for z, with y relative to the four-metre aim height.
// Use only our own rig and the public fix already used to lead the orbit.
export function closeFraming(u,v,relative,requested,W,H){
 if(!H||!W||!requested)return null;
 const {length,beam}=u.s,outer=closeRange(length);
 if(Math.min(v.distance,requested)>=outer)return null;
 const rig=v.ships?.get(u.id)?.model?.userData;
 const mast=(rig?.highest??length*(u.s.drive==='sail'?.52:.38))-3;
 const s=Math.sin(v.pitch),c=Math.cos(v.pitch),a=Math.abs(Math.cos(u.h-v.yaw));
 const b=Math.abs(Math.sin(u.h-v.yaw));
 const keel=Math.max(.55*length,(rig?.extent?.[0]||0)/2),rail=Math.max(.59*beam,(rig?.extent?.[2]||0)/2);
 const half=a*keel+b*rail,across=b*keel+a*rail;
 // The fixed action rail is 264 design pixels from the bottom. Leave
 // some space for roll, and for the clock above a mast when looking aft.
 const side=span*(.5-32/Math.max(1536,W))*W/H;
 H=Math.max(876,H);
 const rim=span*(.5-282/H),sky=span*(.5-96/H);
 const low=rim/(s+c*rim);
 const rear=half+Math.max(4.5*(c-s*rim),mast*(s*rim-c))/(s+c*rim);
 const rise=Math.max(0,s-c*sky);
 const roof=half*Math.abs(s-c*sky)+mast*(c+s*sky);
 // On a narrow screen the closest broadside may be wider than the
 // viewport even if it easily fits between the clock and the wheel.
 const depth=c*half+s*mast;
 const own=Math.max((roof+rise*rear)/(sky+rise*low),(depth+across/side)/(1-.14*c));
 // Moving the aim behind our stern alone would throw a nearby ship over
 // the top edge. Share the available height when its bearing is ahead.
 // Far contacts never set the zoom. Keep every wheel notch responsive.
 const ahead=-relative.z,top=span*(.5-.17);
 const room=low+top/Math.max(.001,s-c*top);
 // Compute the fit independently of wheel input. Fading a zoom correction
 // against that same input can reverse the scroll direction near the edge.
 const reach=.82*outer,offset=Math.abs(relative.x);
 const near=smooth((reach-Math.abs(ahead))/(.46*reach))*smooth((reach-offset)/(.53*reach));
 // At a broadside the two ships compete for width instead. Include a
 // nearby contact's centre, never the dimensions of an unconfirmed ship.
 const pair=(offset+across)/(2*side)+depth*.5-c*ahead*(ahead>0?.1:.5);
 const fit=Math.min(reach,Math.max((rear+(ahead+5)*near)/room,pair*near));
 const distance=requested+Math.max((Math.min(reach,own)-requested)*.94,clamp((fit-requested)*.82,0,.44*requested));
 return {distance,rear,low,sky,roof,rise,outer,depth,across,side,c};
}
export function frameShift(fit,d,{x,z}){
 const min=fit.rear-fit.low*d;
 const max=fit.rise>.001?Math.max(min,(fit.sky*d-fit.roof)/fit.rise):Infinity;
 const delta=clamp(z,min,max)-z;
 // Fade the constraint itself, not a fraction of the error per render.
 // Otherwise a stationary camera creeps at different rates at 30 and 120 Hz.
 const slack=d*.32*smooth((d/fit.outer-.82)/.18);
 const dz=Math.sign(delta)*Math.max(0,Math.abs(delta)-slack);
 const room=Math.max(0,(d+fit.c*(z+dz)-fit.depth)*fit.side-fit.across)+slack;
 return {x:clamp(x,-room,room)-x,z:dz};
}

// Coordinates are in the HUD's virtual resolution. Try both sides of a hull
// and a few short lateral callouts before omitting a crowded, secondary label.
export function placeNameplate(item,w,h,areas,width,height,priority=false){
 const {q,a,b,lift}=item;
 const up=Math.min(a.y,b.y,q.y)-clamp(lift+9,22,145);
 const down=Math.max(a.y,b.y,q.y)+27;
 const occupied=(x,y)=>{
  if(x<w/2+6||x>width-w/2-6||y<h/2+7||y>height-h/2-7)return true;
  return areas.some(r=>Math.abs(r.x-x)<(r.w+w)/2+5&&Math.abs(r.y-y)<(r.h+h)/2+5);
 };
 const shifts=[0,-.52,.52,-1,1];
 const step=Math.max(h+7,24);
 for(let i=0;i<(priority?5:3);i++){
  for(const shift of shifts){
   const x=clamp(q.x+shift*(w+12),w/2+7,width-w/2-7);
   if(Math.abs(x-q.x)>w+48)continue;
   for(const y of [up-i*step,down+i*step]){
    if(!occupied(x,y))return {x,y,w,h};
   }
  }
 }
 return null;
}

// Keep the drifting event label on the same side of the ship for its
// whole lifetime. Reserve a corridor for its ascent before picking a lane.
export function placeBalloon(p,w,h,areas,width,height){
 const travel=42,margin=6;
 for(const y of [p.y+26,p.y-53,p.y+65]){
  for(const dx of [0,w*.53+33,-w*.53-33,w*.65+79,-w*.65-79]){
   const x=p.x+dx;
   if(x<w/2+margin||x>width-w/2-margin||y<(h+travel)/2+margin||y>height-(h+travel)/2-margin)continue;
   if(areas.some(r=>Math.abs(r.x-x)<(r.w+w)/2+4&&Math.abs(r.y-y)<(r.h+h+travel)/2+4))continue;
   return {x,y,w,h:h+travel};
  }
 }
 return null;
}
// Keep a single indicator on its true screen ray, including when part of
// the rim is taken up by the wheel, the minimap or a targeting panel.
export function rimPoint(dx,dy,width,height,areas){
 const r=Math.hypot(dx,dy);
 if(!Number.isFinite(r)||r<1e-5)return null;
 const ux=dx/r,uy=dy/r;
 const reach=Math.min((width*.5-49)/Math.abs(ux),(height*.5-22)/Math.abs(uy));
 for(let d=reach;d>110;d-=17){
  const x=width*.5+ux*d,y=height*.5+uy*d;
  if(!areas.some(q=>Math.abs(x-q.x)<q.w*.5+47&&Math.abs(y-q.y)<q.h*.5+20))
   return {x,y,angle:Math.atan2(dy,dx),w:84,h:30};
 }
 return null;
}

export function bridgePanels(scale){
 const items=[];
 for(const v of document.querySelectorAll('.bridgeView :is(.navBrand,#fireSolution,#battleLesson,.bridgeClock,.watchButtons,.combatFleet,.watchMap,.battleStrip,.helmBar,.navalBearing,.navalStop,.woodwheel,#bridgeOrders)')){
  const r=v.getBoundingClientRect();if(!r.width||!r.height)continue;
  items.push({x:(r.left+r.right)/(2*scale),y:(r.top+r.bottom)/(2*scale),w:r.width/scale+8,h:r.height/scale+12});
 }
 return items;
}
