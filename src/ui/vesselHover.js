import {Box3,Matrix4,Ray,Raycaster,Vector3} from 'three';
import {clamp,dist,direction,heading,percent} from '../math.js';
import {captainOf,watchAt} from '../game/captains.js';
import {clear} from '../game/pilotage.js';
import {commandName} from '../game/propulsion.js';
import {formations} from '../game/seaOrders.js';
import {detailNames} from '../game/seaDetail.js';
import {wingOrder} from './fleetOrders.js';
import {typeName} from '../game/shipNames.js';
import {shipSize} from '../game/shipSize.js';
import {toKnots} from '../sim/navalMotion.js';
import {ico} from './kit.js';

const delay=175,margin=14;
const seen=contact=>contact?.tier>=1&&contact.tier<=3;
const intelFor=(v,id)=>v.intel?.get('e'+id);

// Hit a few local volumes, never the thousands of triangles of the display
// mesh. matrixWorld includes the rocking hull, yard rotation and sail scale.
const windows=new Raycaster(),occlusion=[];
const worldRay=windows.ray,ray=new Ray(),inverse=new Matrix4(),box=new Box3(),point=new Vector3();
function localRay(model){
 return ray.copy(worldRay).applyMatrix4(inverse.copy(model.matrixWorld).invert());
}
function part(x0,x1,y0,y1,z){
 box.min.set(x0,y0,-z);box.max.set(x1,y1,z);
 return ray.intersectBox(box,point)?point.distanceTo(ray.origin):Infinity;
}
function hullRange(ship,pixel){
 const {model,length:l,beam:b,s}=ship;
 if(!model.visible)return Infinity;
 localRay(model);
 const pad=Math.min(b*.65,pixel*model.position.distanceTo(worldRay.origin)*3);
 const deck=s.deck+pad;
 let range=Math.min(
  part(-l*.43-pad,l*.36+pad,-.4,deck,b*.51+pad),
  part(-l*.49-pad,l*.49+pad,-.4,deck,b*.32+pad),
  part(-l*.31,l*.26,deck-pad,deck+b*.49,b*.37+pad)
 );
 const data=model.userData;
 // A distant contact can be a single unidentified silhouette. Its mast
 // belongs to the silhouette, so its bounds require no true ship type.
 if(data.haze){
  return Math.min(range,
   part(-l*.2-pad,l*.015+pad,s.deck,data.highest+pad,b*.86+pad),
   part(l*.09-pad,l*.28+pad,s.deck,data.highest*.8+pad,b*.61+pad),
   part(l*.21-pad,l*.43+pad,s.deck,data.highest*.62+pad,b*.2+pad));
 }
 if(!data.mechanics?.length&&data.highest>s.deck){
  range=Math.min(range,part(-l*.24-pad,l*.27+pad,s.deck,data.highest,b*.4+pad));
 }
 // A folded sail still has a mast. Its geometry's union of morph bounds
 // includes the unfurled sail, so do not use the full box when furled.
 for(const {mesh,action,p} of data.mechanics||[]){
  if(action.type!=='canvas'||!mesh.visible)continue;
  range=Math.min(range,part(p[0]-pad-.65,p[0]+pad+.65,s.deck,p[1]+1,pad+.85));
  const bounds=mesh.geometry?.boundingBox;
  if(!bounds||(mesh.morphTargetInfluences?.[0]??0)>.76)continue;
  localRay(mesh);
  if(ray.intersectBox(bounds,point)){
   range=Math.min(range,point.applyMatrix4(mesh.matrixWorld).distanceTo(worldRay.origin));
  }
  localRay(model);
 }
 return range;
}

export function pickVessel(v,x,y){
 const {camera,width,height}=v.view;
 if(x<0||x>=width||y<0||y>=height)return null;
 worldRay.origin.copy(camera.position);
 worldRay.direction.set(2*x/width-1,1-2*y/height,.5).unproject(camera).sub(worldRay.origin).normalize();
 const pixel=2/(height*camera.projectionMatrix.elements[5]);
 const low=v.mode!=='chart';
 let best=camera.far,hit=null;
 function test(ship,index,enemy){
  const d=hullRange(ship,pixel);
  if(!(d>=camera.near&&d<best))return;
  // The lookout can see a patrol from another station on the far side of
  // a cape. A pointer in the wheelhouse cannot see through that cape.
  if(low&&!clear(camera.position,ship,-3))return;
  best=d;hit={ship,index,enemy};
 }
 // Looking from the deck, the player's own rail and spars fill much of the
 // screen. They must not turn the binoculars into a permanent flagship card.
 for(let i=low?1:0;i<v.friends.length;i++)test(v.friends[i],i,null);
 for(const [id,ships] of v.enemies){
  if(!seen(intelFor(v,id)))continue;
  for(const ship of ships)test(ship,-1,id);
 }
 // Only after a real hit, test the three small wheelhouse meshes. A ship
 // behind a window post or the compass should not appear on a solid panel.
 const cabin=v.view.pilothouse?.root;
 if(hit&&v.mode==='pilot'&&cabin?.visible){
  windows.near=camera.near;windows.far=best;occlusion.length=0;
  for(const mesh of cabin.children)if(mesh.visible){
   mesh.raycast(windows,occlusion);
   if(occlusion.length){occlusion.length=0;return null}
  }
 }
 return hit;
}

function shipOrder(v,i,p){
 const n=v.n;
 const order=i&&wingOrder(n,p.id,formations,detailNames);
 if(order)return order;
 if(n.job?.worker===i)return '打捞中';
 if(!i&&n.job?.kind==='lines')return '系缆中';
 if(p.towing||p.warp>0)return '绞缆移船';
 if(!i){
  if(n.anchor!=='up')return ({weigh:'起锚中',drop:'抛锚中',down:'锚泊'})[n.anchor]||'锚泊';
  const helm=n.path?.length?'领航':n.hold!=null?'保向':'手操';
  return helm+' · '+commandName(p.drive,n.gear);
 }
 if(p.anchored)return '锚泊';
 const state=formations[n.form]||'随队';
 return state+' · '+(p.drive==='sail'?'张帆 '+percent(p.canvas||0):commandName(p.drive,p.gear));
}

// Keep the two data sources separate. Hostile contact text comes exclusively
// from this frame's lookout, never a registry, battle object or model name.
export function vesselReadout(v,{ship,index:i,enemy}){
 if(enemy!=null){
  const q=intelFor(v,enemy);
  if(!seen(q))return null;
  const d=dist(v.lead,ship),range=d>=1000?(d/1000).toFixed(2)+' 千米':Math.round(d)+' 米';
  return {role:'瞭望',title:q.title,detail:q.detail,note:q.signal,
   value:'方位 '+heading(direction(v.lead,ship)),state:'距离 '+range};
 }
 const boat=v.convoy.vessels[i],s=ship.s;
 i=v.n.fleet.findIndex(p=>p.id===boat?.id);
 if(i<0)return null;
 const p=v.n.fleet[i];
 const officer=i?captainOf(watchAt(v.c,boat.id).captain).name:'亲自指挥';
 const knots=toKnots(p.speed-(p.warpSpeed||0));
 return {role:i?'僚舰':'旗舰',title:boat.name,detail:typeName(boat)+' · '+shipSize(s)+s.role,
  note:(i?'船长 '+officer:officer)+'　船体 '+percent(boat.health),
  value:(Math.abs(knots)<.05?'0.0':knots.toFixed(1))+' 节',state:shipOrder(v,i,p)};
}

// Minimise overlap with instruments and the ship under the pointer. All
// rectangles use design coordinates, regardless of DPR and UI scale.
function footprint(v,ship){
 const {model,length,beam}=ship,{W,H}=v.a;
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 // The hull ends and yard line bound its visible silhouette in either view.
 for(const i of [-1,1])for(const j of [-1,1])for(const tall of [false,true]){
  const height=tall?(model.userData.highest||ship.s.deck*2):0;
  point.set(i*length*(tall?.3:.51),height,j*beam*(tall?.76:.57));
  point.applyMatrix4(model.matrixWorld).project(v.view.camera);
  if(Math.abs(point.z)>1)continue;
  const x=(1+point.x)*W/2,y=(1-point.y)*H/2;
  left=Math.min(left,x-12);right=Math.max(right,x+12);top=Math.min(top,y-12);bottom=Math.max(bottom,y+12);
 }
 return {left,right,top,bottom};
}
export function hoverPosition(x,y,w,h,W,H,boxes=[],hull=null,prior=null){
 let best,score=Infinity;
 const room=(l,t,r,b,q)=>Math.max(0,Math.min(r,q.right)-Math.max(l,q.left))*
  Math.max(0,Math.min(b,q.bottom)-Math.max(t,q.top));
 const locations=[[28,-h-32],[-w-28,-h-32],[28,32],[-w-28,32],[28,-h/2],[-w-28,-h/2]];
 if(hull&&Number.isFinite(hull.left)){
  const l=hull.left-w-x-1,r=hull.right-x+1,u=hull.top-y-h-1,d=hull.bottom-y+1;
  locations.push([r,-h/2],[l,-h/2],[-w/2,u],[-w/2,d],[r,u],[r,d],[l,u],[l,d],
   [l,-h*.12],[l,-h*.88],[r,-h*.12],[r,-h*.88]);
 }
 if(prior)locations.push([prior.left-x,prior.top-y]);
 function consider(dx,dy){
  const left=Math.round(clamp(x+dx,margin,W-w-margin)),top=Math.round(clamp(y+dy,margin,H-h-margin));
  const right=left+w,bottom=top+h;
  let cost=(Math.abs(left-x-dx)+Math.abs(top-y-dy))*4+Math.hypot(left+w/2-x,top+h/2-y);
  // Keep the previous side while the cursor crosses the ship's centre.
  if(prior)cost+=Math.min(180,Math.hypot(left-prior.left,top-prior.top)*.65);
  if(hull)cost+=room(left,top,right,bottom,hull)*2;
  if(x>left-10&&x<right+10&&y>top-10&&y<bottom+10)cost+=1e7;
  for(const q of boxes)cost+=room(left,top,right,bottom,q);
  if(cost<score){score=cost;best={left,top}}
 }
 for(const [dx,dy] of locations)consider(dx,dy);
 // At a crowded edge, try sliding clear of any overlapping label before
 // accepting a partial overlap. One pass is bounded by nearby HUD items.
 for(const q of boxes){
  const {left,top}=best;
  if(!room(left-4,top-4,left+w+4,top+h+4,q))continue;
  consider(q.left-w-7-x,top-y);consider(q.right+7-x,top-y);
  consider(left-x,q.top-7-h-y);consider(left-x,q.bottom+7-y);
 }
 return best;
}

const surfaces='.watchTop,.coursePlate,.watchButtons,.navFleet,.watchStation,.helmBox,#wingBubble:not([hidden]),#seaSignal';
const keys=['Escape','Tab','KeyM','KeyV','KeyL','F9','F1'];
export class VesselHover {
 constructor(voyage){
  this.voyage=voyage;
  this.abort=new AbortController();
  const on=(el,type,fn)=>el.addEventListener(type,fn,{passive:true,signal:this.abort.signal});
  const canvas=voyage.view.canvas,leave=()=>{this.pointer=null;this.hide()};
  on(canvas,'pointermove',e=>{
   if(e.pointerType==='touch'||e.buttons||this.blocked())return leave();
   this.pointer={x:e.clientX,y:e.clientY};
  });
  for(const key of ['pointerleave','pointercancel','pointerdown'])on(canvas,key,leave);
  on(canvas,'wheel',()=>this.hide());
  on(window,'blur',leave);on(window,'resize',leave);
  on(window,'keydown',e=>{if(keys.includes(e.code))leave()});
 }
 blocked(){
  const v=this.voyage;
  return v.photo||v.drag||v.panel||v.a.modal;
 }
 hide(){
  this.target=null;this.placement=null;
  if(this.card&&!this.card.hidden){
   this.card.hidden=true;
   const canvas=this.voyage.view.canvas;
   if(canvas?.getAttribute('aria-describedby')===this.card.id&&this.card.id)canvas.removeAttribute('aria-describedby');
  }
 }
 update(){
  if(!this.pointer)return;
  const v=this.voyage;
  if(this.blocked()){this.pointer=null;this.hide();return}
  const now=performance.now(),old=this.target;
  if(old?.enemy!=null){
   const q=intelFor(v,old.enemy);
   if(!seen(q)||!v.enemies.get(old.enemy)?.includes(old.ship)||!old.ship.model.visible){this.hide();return}
   if(this.refreshAt&&this.tier!==q.tier)this.checkAt=0;
  }
  if(now<this.checkAt)return;
  this.checkAt=now+40;
  const {x,y}=this.pointer;
  const target=pickVessel(v,x,y);
  if(!target){if(old)this.hide();return}
  if(!old||target.ship!==old.ship||target.enemy!==old.enemy||v.mode!==this.mode){
   this.hide();this.target=target;this.mode=v.mode;
   this.showAt=now+delay;this.refreshAt=0;return;
  }
  if(now<this.showAt)return;
  const tier=target.enemy==null?null:intelFor(v,target.enemy).tier;
  if(now>=this.refreshAt||tier!==this.tier){
   const data=vesselReadout(v,target);
   if(!data){this.hide();return}
   this.show(data,target.enemy!=null,now);
   this.refreshAt=now+190;this.tier=tier;
  }
  this.position(x/v.a.scale,y/v.a.scale);
 }
 show(data,enemy,now){
  const hud=document.getElementById('voyage');
  if(!this.card){
   const el=this.card=document.createElement('div');
   el.id='voyageShipSummary';el.className='vessel-hover';el.setAttribute('role','tooltip');
   el.innerHTML='<div class="vh-heading" aria-live="polite" aria-atomic="true"><i></i><strong></strong><b></b></div>'+
    '<div class="vh-type"></div><div class="vh-note"></div><div class="vh-reading"><b></b><span></span></div>';
   this.fields={role:el.querySelector('.vh-heading b'),title:el.querySelector('strong'),
    detail:el.querySelector('.vh-type'),note:el.querySelector('.vh-note'),
    value:el.querySelector('.vh-reading b'),state:el.querySelector('.vh-reading span')};
  }
  const el=this.card;
  if(el.parentNode!==hud){el.hidden=true;hud.append(el)}
  let measure=el.hidden;
  if(el.dataset.role!==data.role){
   el.dataset.role=data.role;
   el.querySelector('i').innerHTML=ico(enemy?'eye':data.role==='旗舰'?'flag':'ship',22);
   el.classList.toggle('vh-contact',enemy);measure=true;
  }
  for(const [key,node] of Object.entries(this.fields)){
   if(node.textContent===data[key])continue;
   node.textContent=data[key];
   if(key!=='value')measure=true;
  }
  const v=this.voyage,scale=v.a.scale,canvas=v.view.canvas;
  if(el.hidden&&!canvas.hasAttribute('aria-describedby'))canvas.setAttribute('aria-describedby',el.id);
  el.hidden=false;
  // With a stationary pointer the vessel and nearby labels can still move.
  // Refresh exclusion zones more slowly than the on-screen instruments.
  if(!measure&&now<this.layoutAt)return;
  this.layoutAt=now+500;
  if(measure){this.w=el.offsetWidth;this.h=el.offsetHeight}
  const bounds=node=>{
   const q=node.getBoundingClientRect();
   return {left:q.left/scale,right:q.right/scale,top:q.top/scale,bottom:q.bottom/scale};
  };
  const chart=v.mode==='chart';
  this.boxes=chart&&v.hudBoxes?v.hudBoxes.slice():Array.from(hud.querySelectorAll(surfaces),bounds);
  if(chart)for(const mark of v.marks.values())if(!mark.hidden)this.boxes.push(bounds(mark));
  const avoid=ship=>{
   if(ship===this.target.ship||!ship.model.visible||!chart&&ship===v.friends[0])return;
   const q=footprint(v,ship);
   if(q.left<v.a.W&&q.right>0&&q.top<v.a.H&&q.bottom>0)this.boxes.push(q);
  };
  for(const ship of v.friends)avoid(ship);
  for(const ships of v.enemies.values())for(const ship of ships)avoid(ship);
  this.x=null;
 }
 position(x,y){
  if(!this.card?.isConnected||this.card.hidden||x===this.x&&y===this.y)return;
  const {W,H}=this.voyage.a;
  const hull=footprint(this.voyage,this.target.ship);
  const q=hoverPosition(x,y,this.w,this.h,W,H,this.boxes,hull,this.placement);
  this.placement=q;
  this.card.style.transform='translate('+q.left+'px,'+q.top+'px)';
  this.x=x;this.y=y;
 }
 dispose(){
  this.abort.abort();this.hide();
  this.fields=null;this.boxes=null;
  this.card?.remove();
  this.card=null;this.pointer=null;this.target=null;
 }
}
