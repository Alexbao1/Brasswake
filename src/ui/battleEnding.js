import {clamp,smooth} from '../math.js';
import {located} from '../sim/battleIntel.js';

// Lock one visible hull once, after settlement. In a simultaneous loss the
// flagship takes precedence among serious casualties, then the closest to
// the middle of the screen. Never switch targets halfway through the shot.
function lastHull(w,view){
 let best=null;
 for(const u of w.ships){
  if(!u.disabled||u.defeat!=='disabled'||w.time-u.outTime>.16)continue;
  const s=view.ships.get(u.id);
  if(!s?.model.visible||!s.loss||u.team&&!located(s.level))continue;
  const p=view.screen(s.x,3,s.z);
  if(!p.visible||p.x<0||p.x>view.width||p.y<0||p.y>view.height)continue;
  const x=p.x/view.width,y=p.y/view.height,length=s.loss==='adrift'?.84:1.48;
  const rank=(u.id===w.flag?1:0)-(x-.5)**2-(y-.5)**2;
  if(!best||length>best.length||length===best.length&&rank>best.rank)best={s,x,y,length,rank};
 }
 return best;
}
export function aftermathLength(w,view){
 return lastHull(w,view)?.length??0;
}

// Narrow the real 3-D frustum, not a screenshot. Stay entirely inside the
// last visible frame: no new coastline, pass through a mast or reveal around
// cover. The eye, bearing, pitch, fog, LOD and reflection pass never change.
function finalLens(d){
 const v=d.view;
 if(d.photo||d.a.options.reduced||!v.camera?.isPerspectiveCamera||v.camera.view?.enabled||
    !(v.distance>420)||v.pitch<.32)return;
 const target=lastHull(d.w,v);
 if(!target||target.length<1)return;
 const {s,x,y}=target;
 const dx=.5*s.length*Math.cos(s.h),dz=.5*s.length*Math.sin(s.h);
 const bow=v.screen(s.x+dx,3,s.z+dz),stern=v.screen(s.x-dx,3,s.z-dz);
 if(!bow.visible||!stern.visible)return;
 // Bound both the waterline and the projected size of a tall rig viewed
 // end-on. Leave player close-ups alone and keep a margin at screen edges.
 const pixels=Math.hypot(bow.x-stern.x,bow.y-stern.y);
 const across=s.length*v.height/(2*v.distance*Math.tan(v.camera.fov*Math.PI/360));
 const zoom=clamp(Math.min(.245*v.height/pixels,.34*v.height/across),1,3.16);
 const gain=(zoom-1)*smooth((v.distance-420)/270);
 if(!(gain>.08))return;
 // A fixed optical centre gives monotone motion even at the screen edge.
 // Keep a little of the original composition once the movement settles.
 const pivot=q=>clamp(q+.88*(q-.5)/gain);
 return {x:pivot(x),y:pivot(y),gain,rect:{enabled:true,fullWidth:1,fullHeight:1}};
}
function drawEnding(view,lens,elapsed,t,dt,lossTime){
 const {camera,battleFrame}=view,previous=camera?.view;
 try{
  if(lens){
   const f=clamp(elapsed/1.03),ease=f*f*(6+f*(3*f-8));
   const size=1/(1+lens.gain*ease),r=lens.rect;
   r.width=r.height=size;
   r.offsetX=(1-size)*lens.x;r.offsetY=(1-size)*lens.y;
   camera.view=r;camera.updateProjectionMatrix();
  }
  // Compress only the final loss. In a close-up, speeding up the surrounding
  // waves, drifting smoke and rain by 3.8x as well would whip them past.
  if(battleFrame)battleFrame.lossTime=lossTime;
  view.render(t,dt);
 }finally{
  // The voyage, next battle and even a same-frame skip share this camera.
  if(battleFrame)battleFrame.lossTime=null;
  if(lens){camera.view=previous;camera.updateProjectionMatrix()}
 }
}
const events=['keydown','keyup','pointerdown','click'];
const captureOptions={capture:true};
export class BattleEnding{
 constructor(d,length,show){
  this.d=d;this.length=length;this.show=show;this.elapsed=0;
  this.lens=length>1?finalLens(d):null;
  this.host=d.view.canvas?.ownerDocument?.defaultView;
  if(!this.host)return;
  this.capture=e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.code==='F11')return;
   if(e.type==='keyup'){
    if(e.code!==this.held)return;
    this.held=null;
    if(!this.show&&!this.timer)this.dispose();
    e.preventDefault();e.stopImmediatePropagation();return;
   }
   if(!this.show&&!this.timer){
    // Continue to suppress auto-repeat after the double-click guard.
    // A fresh key press is safe even if focus loss swallowed keyup.
    if(e.type!=='keydown'||e.code!==this.held)return;
    if(!e.repeat){this.dispose();return}
   }
   // Consume the *whole* gesture. A held Space or the second click of a
   // double click must not close the report we have just brought forward.
   e.preventDefault();e.stopImmediatePropagation();
   if(this.show&&!e.repeat&&(e.type==='pointerdown'||e.type==='keydown'&&
    ['Space','Enter','NumpadEnter','Escape'].includes(e.code))){
    if(e.type==='keydown')this.held=e.code;
    this.finish(true);
   }
  };
  for(const kind of events)this.host.addEventListener(kind,this.capture,captureOptions);
 }
 advance(dt){
  if(!this.show)return;
  const {view,w}=this.d;
  const delta=Math.min(this.length-this.elapsed,dt);
  this.elapsed+=delta;
  const scale=this.length>1?3.8:1.7;
  drawEnding(view,this.lens,this.elapsed,w.time+this.elapsed,delta,w.time+this.elapsed*scale);
  if(this.elapsed>=this.length-1e-7)this.finish(false);
 }
 finish(skip){
  const show=this.show;
  if(!show)return;
  this.show=null;
  if(skip&&this.host)this.timer=this.host.setTimeout(()=>{
   this.timer=null;
   if(!this.held)this.dispose();
  },320);
  else this.dispose();
  show();
 }
 dispose(){
  this.show=null;
  if(!this.host)return;
  if(this.timer)this.host.clearTimeout(this.timer);
  for(const kind of events)this.host.removeEventListener(kind,this.capture,captureOptions);
  this.host=null;
 }
}
