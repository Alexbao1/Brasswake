import {PI,TAU,clamp,dist,lerp,xy} from '../math.js';
import {AMMO} from '../sim/world.js';
import {drillFactor} from '../sim/gunnery.js';
import {gunSight} from '../sim/guns.js';
import {atGuns,bombing,fireWindow,leadRuler,sightAt} from './battleAim.js';

const pale='#fff2b4',red='#ff9876',ink='#031220d9';

// Projection is refreshed for every view, including a turn on a paused
// frame. The expensive per-gun sight test only changes on a tick or order.
export function prepareMarks(hud){
 const d=hud.p,{w,leader:u}=d;
 if(!atGuns(d)||d.pointAim)return;
 let memo=hud.batteries;
 if(!memo||memo.tick!==w.tick||memo.owner!==u||memo.count!==w.commands.length){
  memo=hud.batteries={tick:w.tick,owner:u,count:w.commands.length,windows:new Map()};
 }
 for(const item of hud.contact){
  const {u:t,level}=item;
  if(!t.team||level==='silhouette')continue;
  if(!memo.windows.has(t))memo.windows.set(t,fireWindow(w,u,t,level));
  item.bank=memo.windows.get(t);
  if(item.bank?.adjustable){
   if((t.id===d.targetId||t.id===d.hover)&&!d.inspectUltimate&&!d.drag?.moved){
    item.preset=gunSight(w,u,t,item.bank.side);
    if(item.preset)item.zero=hud.project(item.preset.lead,2);
   }
   item.ruler=leadRuler(item);
  }
 }
}

// Mean sight and a nominal one-sigma footprint. The long component is
// range error, the transverse component includes the deliberate sweep
// along the target in salvo(). The outline never promises a hit.
export function shotFootprint(w,u,t,pic){
 const {range,bearing,deviation,lead}=pic;
 const spread=.21*clamp(range/592,.19,1.12)*AMMO[u.ammo].scatter;
 const along=range*drillFactor(w,u)*Math.hypot(.0395,spread)/Math.sqrt(3);
 const sweep=.341*.722*t.s.length*Math.sin(t.h-bearing)/Math.sqrt(3);
 const across=Math.hypot(deviation,sweep);
 return Array.from({length:33},(_,i)=>xy(lead,along*Math.cos(i*TAU/32),across*Math.sin(i*TAU/32),bearing));
}
function stroke(c,color,size=1.7){
 c.strokeStyle=ink;c.lineWidth=size+2.4;c.stroke();
 c.strokeStyle=color;c.lineWidth=size;c.stroke();
}
function bracket(c,x,y,w,h,color){
 const s=clamp(w*.38,5,10);
 c.beginPath();
 for(const i of [-1,1])for(const j of [-1,1]){
  c.moveTo(x+i*(w-s),y+j*h);c.lineTo(x+i*w,y+j*h);c.lineTo(x+i*w,y+j*(h-s*.8));
 }
 stroke(c,color);
}
function ruler(c,r,trim){
 if(!r)return;
 c.save();c.translate(r.x,r.y);c.rotate(Math.atan2(r.dy,r.dx));
 c.beginPath();
 for(const s of [-1,1]){
  const start=s>0?r.fore:-r.aft;
  c.moveTo(start,0);c.lineTo(s*r.span,0);
  c.moveTo(start,-2);c.lineTo(start,2);
 }
 c.moveTo(r.span-5,-4);c.lineTo(r.span,0);c.lineTo(r.span-5,4);
 c.moveTo(-r.span,-3);c.lineTo(-r.span,3);
 stroke(c,'#fff1b4b0',1.1);
 if(trim){
  const tick=Math.sign(trim)*lerp(trim>0?r.fore:r.aft,r.span,Math.abs(trim)/r.metres);
  c.beginPath();c.moveTo(tick,-5);c.lineTo(tick,5);stroke(c,pale,2.1);
 }
 c.restore();
}

// A strike lane is not a trajectory tied to an enemy. After launch it
// stays on the sea even if that ship changes course or goes out of sight.
export function paintCorridor(hud){
 const d=hud.p;
 if(d.w.rules<12||d.leader?.device!=='hive')return;
 const run=bombing(d.w,d.leader,d.target);
 if(!run||(!run.active&&(d.pointAim||!d.bridge||d.inspectSkill||!d.arcs&&!d.inspectUltimate)))return;
 const {risk,active}=run;
 const color=risk?'#ff8965':'#ffba6b';
 const alpha=active||d.inspectUltimate||risk?'ed':'a5';
 // Bombs take several seconds to reach the sea after the last pass.
 // Their footprint now follows the actual release, not the planned slot.
 for(const q of run.falling||[]){
  const circle=Array.from({length:21},(_,i)=>xy(q,q.radius,0,TAU*i/20));
  hud.curve(circle,color+'e0',1.35,color+'17',[5,4],true);
 }
 if(!run.line)return;
 const {a,b,radius,h}=run.line;
 const end=(p,dir)=>Array.from({length:11},(_,i)=>xy(p,dir*radius*Math.sin(i*PI/10),-dir*radius*Math.cos(i*PI/10),h));
 const hull=[...end(b,1),...end(a,-1)];
 hud.curve(hull,color+alpha,1.4,color+(risk?'33':active||d.inspectUltimate?'1e':'0e'),[9,6],true);
 const length=dist(a,b);
 for(let i=0;i<6;i++){
  const forward=i*length/5;
  hud.curve([xy(a,forward-5,-6,h),xy(a,forward,0,h),xy(a,forward-5,6,h)],color+alpha,1.5,'',[],true);
 }
}
export function paintMarks(hud){
 const d=hud.p;
 if(!atGuns(d)||d.pointAim)return;
 const {pointer,drag,w,a,leader:u}=d,c=hud.c;
 const over=d.pointerOnWater&&!drag&&!d.inspectUltimate&&!d.inspectSkill&&hud.hit(pointer);
 const inspect=over?.team?over:d.target;
 c.save();
 for(const item of hud.contact){
  const {u:t,bank,q}=item;
  if(!bank?.ready)continue;
  // Small open corners on all valid alternatives, preserving affiliation
  // colours and the silhouette even when the camera is at deck level.
  if(w.rules>=13||t!==inspect||d.inspectUltimate||drag?.moved){
   bracket(c,q.x,q.y,clamp(Math.abs(item.a.x-item.b.x)*.52+6,12,57),11,bank.opening?'#dcba88':red);
   continue;
  }
  const s=item.solution=sightAt(w,u,item,over===t?pointer:null);
  if(!s)continue;
  if(over===t)ruler(c,item.ruler,s.trim);
  if(!s.picture){
   bracket(c,q.x,q.y,16,12,s.ready?pale:red);
   continue;
  }
  const pic=s.picture;
  if(d.arcs){
   hud.curve(shotFootprint(w,u,t,pic),pale+'bd',1.45,'',[4,4],true);
   const ends=[-1,1].map(k=>xy(pic.lead,0,k*pic.deviation,pic.bearing));
   hud.curve(ends,pale,1.4,'',[3,2],true);
  }
  const mark=hud.project(pic.lead,2);
  if(!mark.visible||mark.x<0||mark.y<0||mark.x>a.W||mark.y>a.H)continue;
  const {x,y}=mark;
  hud.arcLabels.push({x,y});
  bracket(c,x,y,16,12,s.opening?'#dcba88':pale);
  c.beginPath();c.moveTo(x,y-4);c.lineTo(x+4,y);c.lineTo(x,y+4);
  c.lineTo(x-4,y);c.closePath();stroke(c,pale,1.4);
 }
 c.restore();
}
