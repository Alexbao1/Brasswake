import {clamp,ease,lerp,smooth} from '../math.js';
import {yardStage,YARD} from '../game/yardAccess.js';
import {hasSection,showSection} from './keelSection.js';

const cone=2*Math.tan(19*Math.PI/180);
// Horizontal ellipses (half length, height above water, half beam) enclose
// the waterline, bowsprit, sails and flying flags of each display group.
// Use a shared envelope even when a short boat leaves plenty of room.
const starters=[[35,-4.9,8],[39,7,11],[28,18,16],[19,38,15],[17,46.5,5]];
const fleet=[[72,-5.3,27],[50,4.9,50],[86,14,53],[67,32,42],[49,49,25],[31,57,17]];

// For each horizon, find the supporting point against all four view
// edges. At the bow or stern the foredeck gets closer while the mast
// stays tall, so centre between their projected limits before dollying.
function frame(width,height,yaw,pitch,small){
 const sections=small?starters:fleet;
 const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(pitch),flat=Math.cos(pitch);
 const v=cone*.465,h=v*width/height;
 let top=-Infinity,bottom=-Infinity,side=-Infinity;
 for(const [x,y,z] of sections){
  const r=Math.hypot(cos*x,sin*z);
  top=Math.max(top,y*(flat+v*up)+r*Math.abs(flat*v-up));
  bottom=Math.max(bottom,y*(v*up-flat)+r*(flat*v+up));
  for(const sign of [-1,1]){
   const d=Math.hypot(x*(cos*flat+sign*sin/h),z*(sin*flat-sign*cos/h));
   side=Math.max(side,y*up+d);
  }
 }
 const y=clamp((top-bottom)/(2*flat),4,small?24:31);
 return {distance:Math.max(side,(top-y*flat)/v,(bottom+y*flat)/v)-y*up,y};
}

// The camera, not the model, moves. Distances are identical at equal
// viewport, zoom and angle for every member of the same selection.
export function inspectionPose(item,width,height,yaw,pitch,zoom,small){
 const {length:L,s}=item,B=item.beam??s?.beam??L*.2;
 const profile=Math.abs(Math.cos(yaw));
 const near=smooth(clamp((.92-zoom)/.45));
 const fit=frame(width,height,yaw,pitch,small);
 // Zoom never takes the eye through the forecastle. The four sailboats
 // share even the last close-up stop, based on the largest one.
 const distance=Math.max(fit.distance*zoom,small?profile*36.3+11.68:profile*L*.55+B*.62+3);
 const level=s?.deck??L*.07;
 const y=lerp(fit.y,level*.69,near);
 return {distance,pitch:lerp(pitch,.009,near),y};
}

export const inspecting=(a,v)=>!!a.page&&a.inspectSection===a.page&&hasSection(v)&&
 (a.page!=='dock'||a.tab.dock!=='relics'&&!(a.tab.dock==='fit'&&[0,4].includes(a.fitSlot)));

// Called only for the isolated anchorage in the shipyard and gallery.
// The live port, gun positions, deck fittings and relic lens have priority.
export function placeInspection(anchor,dt,instant=false){
 const {a,item,zoom,yaw,pitch,pan}=anchor;
 if(!['dock','showroom'].includes(a.page))return false;
 showSection(item,inspecting(a,item.v),yaw);
 const view=a.view;
 const dock=a.page==='dock',photo=anchor.photo;
 const width=photo?a.W:a.W-(dock?855:a.offer?537:478);
 const half=photo?0:dock?63.5:a.offer?252:223;
 if(dock&&item.fleetCount!==a.c.ships.length){
  item.fleetCount=a.c.ships.length;
  item.sailGroup=a.c.ships.every(v=>v.drivetrain==='sail');
 }
 const small=dock?item.sailGroup:
  a.offer?.kind==='berth'&&yardStage(a.c)===YARD.sail;
 const pose=inspectionPose(item,width,a.H,yaw,pitch,zoom,small);
 const d=view.distance=instant?pose.distance:ease(view.distance,pose.distance,13,dt);
 const offset=half/a.H*d*cone;
 view.pitch=instant?pose.pitch:ease(view.pitch,pose.pitch,13,dt);
 view.yaw=yaw;
 const y=pose.y+pan*item.length;
 view.center.set(offset*Math.sin(yaw),instant?y:ease(view.center.y,y,13,dt),-offset*Math.cos(yaw));
 return true;
}
