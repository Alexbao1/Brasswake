// Deck hardware on the four unadorned starter hulls. +X is forward, +Z
// starboard. The hull, boat hook and line in the water keep their own meshes.
import {add,blend,Forge,WOOD,IRON,CORD} from './forge.js';
import {TAU,clamp,dist} from '../math.js';
import {socketAt} from '../game/auxiliary.js';
import {cacheAt} from '../game/pilotage.js';
import {phase,workingSide,workPost} from './haulPath.js';

const tar=0x36332b,oak=0x795138,hemp=0xc19d68,braid=0x966b43;

// A short strip of wool at the bow stays in sight below the horizon even
// when the masthead pennant is behind the observer. Reuse the pennant solver
// so this also responds to apparent wind and hangs down in a calm.
const leads={
 // Side, distance ahead of the auxiliary socket in hull lengths, height,
 // outward rake. The iris needs to clear the jib, the whaler its launcher.
 swift:[-1,.070,1.38,0],kite:[-1,.109,1.68,1.156],
 freight:[-1,.116,1,.44],winch:[1,.089,1.125,0]
};
export function bowWool(s,b,flags){
 const lead=leads[s.frame];
 if(!lead)return;
 const [side,forward,height,rake]=lead;
 const {pivot,A}=socketAt(s,side,s.length*forward);
 const p=(y,z=0)=>add(pivot,[0,y,(z*A+rake*y/height)*side]);
 b.tube(p(-.536,-.79),p(-.08,.06),.105*A,oak,WOOD,7);
 b.tube(p(-.45),p(height+.055),.078*A,oak,WOOD,7,.045*A);
 for(const y of [-.23,.048,height-.21,height])
  b.tube(p(y-.051),p(y+.024),.092*A,y<0?tar:hemp,y<0?IRON:CORD,7);
 flags.push({p:p(height),len:Math.min(1.64,s.length*.031),wide:.252*A,cut:0,fork:false,
  c:blend(0xac472e,hemp,.11),plain:true,telltale:true,station:'bow'});
}

// Keeper, crank and wooden brake wheel on the aft end of the *existing*
// side drum. Its off-centre handgrip shows which side actually paid out.
export function recoveryBrake(d,A,lod){
 const x=-1.164*A;
 const at=(angle,r)=>[x,r*A*Math.cos(angle),r*A*Math.sin(angle)];
 d.tube([-.93*A,0,0],[x,0,0],.166*A,tar,IRON,7);
 d.arc([x,0,0],[0,A*.703,0],[0,0,A*.703],0,TAU,A*.078,oak,WOOD,lod===2?9:16,5);
 for(let i=0;i<4;i++){
  const a=i*TAU/4;
  d.line(at(a,.08),at(a,.71),A*.066,i?oak:hemp,WOOD);
 }
 d.tube(at(0,.64),[x-.36*A,A*.64,0],.094*A,tar,IRON,7);
}

// A single transverse storage drum and two fairleads take the place of the
// decorative coil. Supports and the deck runs are batched into the hull.
export function recoveryWinch(k){
 const {A,b,lod,deck,moving,s,mid,near}=k;
 const center=deck(.202,0,A*1.37);
 const q=(x,y,z)=>[x*A,y*A,z*A],p=(x,y,z)=>add(center,q(x,y,z));
 const drum=new Forge('recovery drum',lod),n=near?18:mid?12:8;
 drum.tube(q(0,0,-1.6),q(0,0,1.6),A*1.01,hemp,CORD,n);
 drum.tube(q(0,0,-2.16),q(0,0,2.16),A*.218,tar,IRON,n);
 if(mid){
  const turns=near?13:8,steps=turns*(near?13:8),rope=[];
  for(let j=0;j<=steps;j++){
   const t=j/steps,a=t*TAU*turns;
   rope.push(q(Math.cos(a),Math.sin(a),3.1*t-1.55));
  }
  drum.pipe(rope,A*(near?.082:.11),braid,CORD,4);
 }
 for(const f of [-1,1]){
  const z=f*2.16;
  drum.tube(q(0,0,f*1.56),q(0,0,f*1.82),A*1.25,oak,WOOD,n);
  drum.tube(q(0,0,f*1.69),q(0,0,f*1.77),A*1.265,tar,IRON,n);
  for(let i=0;i<3;i++){
   const a=i*TAU/3,point=r=>q(r*Math.cos(a),r*Math.sin(a),f*1.84);
   drum.line(point(.18),point(1.21),A*.08,i?tar:hemp,WOOD);
  }
  drum.tube(q(0,0,z),q(.64,.81,z),A*.095,tar,IRON,7);
  drum.tube(q(.64,.81,z),q(.64,.81,f*2.52),A*.108,tar,IRON,7);
  b.box(...p(0,-1.27,f*1.982),2.82*A,.33*A,.57*A,oak,WOOD);
  b.box(...p(0,-.592,f*1.982),.53*A,1.44*A,.29*A,oak,WOOD);
  for(const x of [-1.2,1.2])b.line(p(x,-1.31,f*1.982),p(0,-.15,f*1.982),A*.179,tar,IRON);
  const guide=deck(.276,f*.55,A*1.32);
  const {pivot,A:scale}=socketAt(s,f);
  const entry=add(pivot,[-.44*scale,1.014*scale,.285*f*scale]);
  b.sag(p(0,1.032,f*.859),guide,A*.108,.102*A,hemp,CORD,mid?7:3);
  b.sag(guide,entry,A*.136,.102*A,hemp,CORD,mid?7:3);
  b.tube(deck(.276,f*.55),guide,A*.143,oak,WOOD,7);
  b.tube(guide,add(guide,[0,A*.13,0]),A*.285,tar,IRON,n);
 }
 moving(drum,center,{type:'reel',part:'storage',A}).name='收缆筒';
}

// Use the same saved clock, working side and phases as DeckWork.reel.
// The grapnel is visible outboard only during the cast and the return.
// No cumulative angle: pausing, skipping frames and loading a save agree.
export function recoveryPose(item){
 const {deckHaul:job,v:u}=item;
 if(job?.kind!=='lift'||u.type!=='swift'||u.mount!==1||u.aux||u.reelDemo)return null;
 const cache=cacheAt(item,job.id);
 if(!cache)return null;
 const p=clamp(job.elapsed/Math.max(.001,job.total));
 const cast=phase(p,.041,.366),returning=phase(p,.41,.938);
 if(cast<=0||returning>=1)return null;
 const pose=item.recoveryPose??={};
 pose.side=workingSide(u,cache);
 const origin=workPost(u,item.s,cache,'kedge',p);
 // Show the geared handwheel at one sixth of the fast sheave's line speed.
 pose.travel=dist(origin,cache)*cast*(1-returning)/6;
 return pose;
}
