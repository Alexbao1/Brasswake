import {BridgeImpact} from './bridgeImpact.js';
import {DisplayTracks} from './flightFrames.js';
import {angle,clamp,lerp} from '../math.js';
import {STEP,unit} from '../sim/world.js';
import {observedPoint} from '../sim/gunnery.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {BattleWrecks} from './battleWrecks.js';
import {BattleVolumes} from './battleVolumes.js';

// Visual samples only. Keep the simulation, gun solutions, command targets
// and fog tests on the last completed fixed step. Poses inherit all static
// properties, but own every field we write. No view data enters a replay.
const moving=['x','z','speed','rudder','deployment','vx','vz'];
const clocks=['port','star','cool','effect','repair','hot'];
const tracks=['flights','zones','cables'];
const impacts=new Set(['splash','hit','mine','glance','crash','detonate','down','amount']);
// Share the boundary tolerance between the last tracer and the first
// impact. 12 display slices of a 0.05 s step can sum to just under one.
const arrivedAt=(t,at)=>t+1e-8>=at;
function start(q){
 const p=Object.create(q);
 p.x=q.startX??q.x-q.dx*q.travel;p.z=q.startZ??q.z-q.dz*q.travel;
 p.y=q.startY??q.y;p.travel=0;
 return p;
}
function remember(p,q){
 p.x=q.x;p.y=q.y;p.z=q.z;p.travel=q.travel;
}
function between(p,b,q,k){
 p.x=lerp(b.x,q.x,k);p.y=lerp(b.y,q.y,k);p.z=lerp(b.z,q.z,k);
 p.travel=lerp(b.travel,q.travel,k);
}
// A stopped projectile is removed from w.shots by advanceShots. Resolve its
// last *display* segment against the hit already recorded by the simulation.
// Never trace a new hit, extrapolate beyond a hull or draw a ghost shell.
function stopAt(w,b,q){
 const dx=q.x-b.x,dz=q.z-b.z,len=dx*dx+dz*dz;
 if(len<1e-8)return 1;
 for(let i=w.events.length-1;i>=0;i--){
  const e=w.events[i];if(e.t<w.time)break;
  if(e.round!=null){
   if(e.round===q.id)return e.entry;
   continue;
  }
  if(e.kind!=='hit'&&e.kind!=='splash'&&e.kind!=='detonate')continue;
  const x=e.x-b.x,z=e.z-b.z,k=(x*dx+z*dz)/len;
  if(k>=0&&k<=1&&(x-k*dx)**2+(z-k*dz)**2<1e-8)return k;
 }
 return 1;
}

export class BattleFrames{
 constructor(w,view){
  this.w=w;this.view=view;this.time=w.time;this.dt=0;this.lossTime=null;
  this.previousTick=-2;
  this.tracks=tracks.map(()=>new DisplayTracks());
  this.pairs=[];this.shots=[];this.pending=new Map();
  this.event=w.event;this.waiting=[];this.arrived=[];this.sequence=0;
  this.wrecks=new BattleWrecks(w);
  if(view.scene){this.volumes=new BattleVolumes(view.scene);this.bridgeImpact=new BridgeImpact(view)}
  for(const u of w.ships){
   const ship=view.ships.get(u.id),pose=Object.create(u);
   this.pairs[u.id]={u,pose,before:{},ship};
   if(ship)ship.pose=pose;
  }
  this.sample(0);
 }
 pose(u){return this.pairs[u?.id]?.pose??u}
 beforeTick(){
  const w=this.w;this.previousTick=w.tick;
  tracks.forEach((key,i)=>this.tracks[i].capture(w,w[key]));
  for(const u of w.ships){
   const b=this.pairs[u.id].before;
   b.h=u.h;b.castAge=u.castAge;b.lastCast=u.lastCast;
   b.visible=!u.team||located(intelLevel(w,u));
   for(const field of moving)b[field]=u[field];
   for(const field of clocks)b[field]=u[field];
  }
  // A high time multiplier may consume multiple fixed steps per frame.
  // Only the *last* pair can contribute to this frame.
  for(const [q,r] of this.pending)if(r.gone||r.tick!==w.tick)this.pending.delete(q);
  for(const q of w.shots){
   let r=this.pending.get(q);
   if(!r)this.pending.set(q,r={b:{},p:Object.create(q)});
   remember(r.b,q);r.tick=w.tick;r.gone=false;
  }
 }
 // Keep an incoming round once it crosses the lookouts' sight line, even
 // if the ship that fired it cannot be identified. Do not draw its origin.
 inSight(p){
  return observedPoint(this.w,p);
 }
 visibleEvent(e){
  const owner=unit(this.w,e.owner||e.target||e.a);
  if(owner&&['gun','steam','down','hit','glance','device','prize'].includes(e.kind))
   return !owner.team||located(intelLevel(this.w,owner));
  if(e.kind==='crash'&&owner&&(!owner.team||unit(this.w,e.b)?.team===0))return true;
  return e.kind!=='crash'&&e.kind!=='mine'&&e.kind!=='splash'&&e.kind!=='detonate'||this.inSight(e);
 }
 eventTime(e){return e.entry==null?e.t:e.t-STEP*(1-e.entry)}
 collectEvents(){
  const {w,arrived,waiting,time}=this;
  this.sequence++;
  arrived.length=0;
  if(this.event!==w.event){
   let i=w.events.length;
   while(i&&w.events[i-1].id>this.event)i--;
   for(;i<w.events.length;i++)waiting.push(w.events[i]);
   this.event=w.event;
  }
  let count=0;
  for(const e of waiting){
   if(impacts.has(e.kind)&&!arrivedAt(time,this.eventTime(e))){waiting[count++]=e;continue}
   if(this.visibleEvent(e))arrived.push(e);
  }
  waiting.length=count;
 }
 sample(remainder){
  const w=this.w,paired=this.previousTick===w.tick-1;
  const f=paired&&!w.outcome?clamp(remainder/STEP):1;
  const t=w.time-(1-f)*STEP;
  this.dt=Math.max(0,t-this.time);this.time=t;
  tracks.forEach((key,i)=>{this[key]=this.tracks[i].sample(w,w[key],f)});
  for(const u of w.ships){
   const {pose:p,before:b}=this.pairs[u.id];
   const mix=b.visible&&(!u.team||located(intelLevel(w,u)))?f:1;
   p.h=mix===1?u.h:angle(b.h+angle(u.h-b.h)*mix);
   p.castAge=b.lastCast===u.lastCast&&u.castAge>=b.castAge&&u.castAge-b.castAge<=STEP+1e-6?
    lerp(b.castAge,u.castAge,mix):u.castAge;
   for(const key of moving)p[key]=mix===1?u[key]:lerp(b[key],u[key],mix);
   // Resets (salvo, instant reload) must appear in the same frame as
   // the command. Interpolate only a normal running countdown.
   for(const key of clocks){
    const d=b[key]-u[key];
    p[key]=d>0&&d<=STEP+1e-6&&(u[key]>0||key==='effect'&&!u.disabled)?lerp(b[key],u[key],mix):u[key];
   }
  }
  for(const q of w.shots){
   let r=this.pending.get(q);
   if(!r)this.pending.set(q,r={b:start(q),p:Object.create(q)});
   r.tick=w.tick;r.gone=false;
  }
  this.shots.length=0;
  for(const [q,r] of this.pending){
   if(r.tick!==w.tick){
    if(!paired||r.tick!==w.tick-1){this.pending.delete(q);continue}
    if(!r.gone){r.gone=true;r.end=stopAt(w,r.b,q)}
    if(arrivedAt(t,w.time-STEP*(1-r.end)))continue;
   }
   between(r.p,r.b,q,f);
   if(!q.team||this.inSight(r.p))this.shots.push(r.p);
  }
  this.collectEvents();return t;
 }
 // Only the just-disabled hulls have a shortened visual timeline. Older
 // salvage and the rest of the scene keep their ordinary display time.
 clockForHull(u,t){
  return this.lossTime!=null&&u.disabled&&this.w.time-u.outTime<=.16?this.lossTime:t;
 }
 wreck(ship,t){this.wrecks.update(ship,this.clockForHull(ship.v,t),this.view)}
 dispose(){
  for(const track of this.tracks)track.clear();
  this.wrecks.dispose();this.volumes?.dispose();this.bridgeImpact?.dispose();
  for(const item of this.pairs)if(item?.ship&&item.ship.pose===item.pose){
   delete item.ship.pose;delete item.ship.sorties;delete item.ship.waiting;delete item.ship.tether;
  }
  this.shots.length=this.arrived.length=this.waiting.length=0;this.pending.clear();
  if(this.view.battleFrame===this)delete this.view.battleFrame;
 }
}
