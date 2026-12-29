import {D,angle,clamp,coords,direction,dist,xy} from '../math.js';
import {canPivot,windAngle,sailFactor,sailingAim,NO_GO,CLOSE_HAUL} from '../game/propulsion.js';
import {reefBetween,waterSpeed} from './world.js';
import {maxYaw} from './navalMotion.js';

// Keep the drive type on the fitted hull. A pre-v7 replay has neither
// a sailing order nor independently controlled propulsion shafts.
export const underSail=(w,u)=>w?.rules>=7&&u?.s?.drive==='sail';
export const splitDrive=(w,u)=>w?.rules>=7&&canPivot(u?.s?.drive);
export const lowestGear=(w,u)=>underSail(w,u)?0:-1;

// A whaler's harpoon and a freighter's decoy still work under bare poles.
// Only the two abilities that actually draw on cloth require a sail order.
export const sideCanvasRatio=(h,wind)=>1+.24*Math.abs(Math.sin(h-wind));
// Both decks ask this question before paying for the manoeuvre. An already
// hoisted sail follows the changing wind until it is taken down.
export function sailingSkill(s,h,wind,press,rig=1){
 const key=s?.trait?.device;
 if(s?.drive!=='sail'||(key!=='swift'&&key!=='kite'))return null;
 const backJib=key==='swift',ratio=backJib?1:sideCanvasRatio(h,wind);
 const a=Math.abs(windAngle(h,wind));
 const error=!(press>0&&rig>0)?'先展帆':
  backJib?(a>=CLOSE_HAUL?'迎风时可用':''):
  a<=NO_GO?'先转出顶风区':ratio<1.02?'风从正后方吹来，侧帆吃不到风':'';
 return {key,name:s.trait.action,error,duration:9,ratio,backJib};
}
export function sailSkillError(w,u){
 if(u.device!=='swift'&&u.device!=='kite')return '';
 if(w.rules>=10)return sailingSkill(u.s,u.h,w.wind,u.hold?0:u.goal?.speed??u.throttle,u.rig)?.error||'';
 if(u.hold||(u.goal?.speed??u.throttle)<=0||u.rig<=0)return '先展帆';
 const a=Math.abs(windAngle(u.h,w.wind));
 if(u.device==='swift')return a>=CLOSE_HAUL?'迎风时可用':'';
 return a<=NO_GO?'先转出顶风区':'';
}

// A newly formed wake can extend straight upwind behind the guide.
// Trying to get back to each point on this impossible line makes following
// ships tack across one another. Match progress along the sailing leg
// instead, taking up cross-track error as the guide clears the wind.
export function sailingWake(w,u,lead,point,target){
 const up=windAngle(target.h,w.wind);
 if(Math.abs(up)>CLOSE_HAUL+10*D)return null;
 const side=Math.abs(up)>6*D?Math.sign(up):u.tack||lead.tack||Math.sign(windAngle(lead.h,w.wind))||1;
 const lay=sailingAim(target.h,w.wind,side);
 const f=coords(u,point,lay);
 const bend=clamp(f.r*.007,-.45,.45);
 const h=sailingAim(angle(lay+bend),w.wind,side);
 const speed=clamp(lead.speed+f.f*.1,0,waterSpeed(w,u));
 return {h,speed,intent:'斜迎来风跟队'};
}

// Select a layline, not a turn rate. The helmsman still needs cloth, room
// and way to get through the wind. Avoid switching sides every time the
// desired heading crosses zero as our own wake moves under the next ship.
export function sailingOrder(w,u,goal,lead){
 const wind=w.wind,up=windAngle(goal.h,wind),amount=waterSpeed(w,u);
 if(goal.speed<=0||!amount){
  delete u.tack;
  return {...goal,speed:0};
 }
 let h=goal.h;
 if(Math.abs(up)<CLOSE_HAUL){
  const now=windAngle(u.h,wind);
  const near=Math.abs(up)<12*D;
  let side=u.tack||(near&&(lead?.tack||Math.sign(now)))||Math.sign(up)||1;
  // On a long course carry way almost to the opposite layline. Allow for
  // the run into the wind while the bow is still crossing it. A moving
  // station needs a shorter leg than a fixed waypoint.
  const mark=u.path[0];
  const swing=mark ? .72*Math.max(0,u.speed)/maxYaw(u.s)/Math.max(1,dist(u,mark)) : 0;
  const cross=mark?clamp(CLOSE_HAUL+2*D-swing,16*D,48*D):31*D;
  if(up*side< -cross)side=-side;
  if(goal.berth){
   const run=Math.min(.8*dist(u,goal.berth),Math.max(0,u.speed)*8);
   const past=xy(u,run),a=windAngle(direction(past,goal.berth),wind);
   // Do not reverse a tack the instant the first knot of way returns.
   // A light courier changes heading before she has cleared the wind.
   // A projected early turn is useful only on the established leg.
   if(a*side< -29*D&&side*now>CLOSE_HAUL-6*D&&u.speed>2)side=-side;
  }
  const clear=sign=>{
   const end=xy(u,clamp(u.speed*13+u.s.length,137,240),0,sailingAim(h,wind,sign));
   return Math.max(Math.abs(end.x),Math.abs(end.z))<w.bound-50&&!reefBetween(w,u,end,u.s.beam+15);
  };
  if(!clear(side)&&clear(-side))side=-side;
  h=sailingAim(h,wind,side);u.tack=side;
 }else{
  delete u.tack;
  // Correct water track for leeway on a long leg, never on the wheel or
  // during a deliberate gunnery turn.
  if(u.path.length&&u.speed>2&&Math.abs(angle(h-u.h))<.31&&u.leeway){
   h=sailingAim(angle(h-Math.atan2(u.leeway,u.speed)),wind,Math.sign(up));
  }
 }
 // A follower was given a speed over water. Convert it back to a canvas
 // demand. A lead ship, in contrast, already has a sail order.
 let speed=lead?Math.min(amount,goal.speed/Math.max(.1,sailFactor(h,wind))):Math.min(amount,goal.speed);
 if(goal.berth&&Math.abs(angle(h-u.h))>.68){
  speed=Math.min(speed,amount*clamp(dist(u,goal.berth)/245,.32,.84));
 }
 return {h,speed,intent:u.tack?'斜迎来风':goal.intent};
}
