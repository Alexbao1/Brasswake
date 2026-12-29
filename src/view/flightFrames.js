import {angle,lerp} from '../math.js';
import {unit} from '../sim/world.js';
import {located,intelLevel} from '../sim/battleIntel.js';
import {observedPoint} from '../sim/gunnery.js';

const fields=['x','y','z','h','bank','tilt','roll','run','life','r','fuse','force','slack','speed'];
const turn=(a,b,k)=>angle(a+angle(b-a)*k);
function visible(w,q){
 const owner=unit(w,q.owner);
 // Smoke is itself an occluder. The cloud remains public, never its owner.
 if(q.kind==='smoke'||!(q.team??owner?.team))return true;
 if(q.attachment||q.delay>0)return located(intelLevel(w,owner));
 return Number.isFinite(q.x)&&Number.isFinite(q.z)?observedPoint(w,q):located(intelLevel(w,owner));
}

// Object identity, not the numeric entity id, spans one pair of committed steps.
export class DisplayTracks{
 previous=new Map();
 rows=[];
 capture(w,list=[]){
  this.previous.clear();
  for(const q of list){
   if(!visible(w,q))continue;
   const b={owner:q.owner,id:q.id,kind:q.kind,type:q.type,seen:false};
   for(const key of fields)b[key]=q[key];
   if(q.attachment)b.slot={...q.attachment,p:[...q.attachment.p]};
   this.previous.set(q,b);
  }
 }
 sample(w,list=[],k){
  this.rows.length=0;
  for(const q of list){
   if(!visible(w,q)){this.previous.delete(q);continue}
   const b=this.previous.get(q);
   if(!b||b.owner!==q.owner||b.id!==q.id||b.kind!==q.kind||b.type!==q.type){
    this.rows.push(q);continue;
   }
   b.seen=true;
   if(k===1){this.rows.push(q);continue}
   const p=Object.create(q);
   for(const key of fields){
    if(!Number.isFinite(b[key])||!Number.isFinite(q[key]))continue;
    if(key==='run'&&q.run<b.run)continue;
    p[key]=key==='h'?turn(b.h,q.h,k):lerp(b[key],q[key],k);
   }
   if(b.slot&&q.attachment){
    const a=b.slot,c=q.attachment;
    p.attachment={p:c.p.map((v,i)=>lerp(a.p[i],v,k)),yaw:turn(a.yaw||0,c.yaw||0,k),
     tilt:lerp(a.tilt||0,c.tilt||0,k),bank:lerp(a.bank||0,c.bank||0,k)};
   }else if(q.air&&(b.slot||q.attachment)){
    // Hand off between a moving deck and world space without snapping to
    // either endpoint. The renderer knows this frame's carrier transform.
    p.deckBlend={slot:b.slot||q.attachment,weight:b.slot?1-k:k,free:b.slot?q:b};
    p.attachment=null;
   }
   if(visible(w,p))this.rows.push(p);
  }
  for(const [q,b] of this.previous){
   if(!b.seen)this.previous.delete(q);
   else b.seen=false;
  }
  return this.rows;
 }
 clear(){this.previous.clear();this.rows.length=0}
}

// Existing mechanics read item.v. Only substitute a display pose inside
// this synchronous draw operation. The simulation keeps its own references.
export function deckFrame(ship,world,frame,t,dt,view,updateMachines){
 const actual=ship.v,flights=frame?.flights??world?.flights;
 if(ship.model.userData.hasCraft)ship.sorties=flights.filter(q=>q.owner===actual.id&&q.delay<=0);
 if(ship.s.trait.device==='raft')ship.waiting=flights.filter(q=>q.owner===actual.id&&q.delay>0);
 if(ship.s.trait.device==='winch')ship.tether=(frame?.cables??world.cables).find(q=>q.owner===actual.id&&q.phase);
 ship.clock=frame?.time??world.time;
 if(frame&&ship.pose)ship.v=ship.pose;
 try{updateMachines(ship,t,dt,view.wind,view.windSpeed??7)}
 finally{ship.v=actual}
}
