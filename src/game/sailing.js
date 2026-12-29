// Passage planning for the weakest point of sail in the convoy. Charted
// tacks are ordinary marks, never movement impulses or a change of wind.
import {D,PI,angle,clamp,dist,direction,xy} from '../math.js';
import {sailFactor,windAngle,CLOSE_HAUL} from './propulsion.js';
import {sheetDrive} from './seamanship.js';
import {windAt} from './atlas.js';
import {clear,within,caches,cacheAt} from './pilotage.js';
import {berths} from './archipelago.js';
import {clearanceAt} from './shiphandling.js';

const close=57*D;
// Resolve the displacement into two legs at +/-57 degrees to windward.
// Try the other tack, then smaller triangles, before accepting a tight
// passage that requires the launch. Keep room for the outer screen.
function legs(a,b,wind,face,depth=0){
 const d=dist(a,b),desired=direction(a,b),delta=windAngle(desired,wind);
 if(d<1250||Math.abs(delta)>49*D)return [b];
 const axis=angle(wind+PI),favoured=Math.sign(angle(face-axis))||Math.sign(delta)||1;
 const length=d*Math.cos(delta)/Math.cos(close),side=d*Math.sin(delta)/Math.sin(close);
 const room=Math.min(342,clearanceAt(a)-4,clearanceAt(b)-4);
 if(length<39100||depth>3)for(const sign of [favoured,-favoured]){
  const leg=(length+sign*side)*.5;
  if(Math.min(leg,length-leg)<194)continue;
  const mark=xy(a,leg,0,axis+sign*close);
  if(!within(mark)||clearanceAt(mark)<330)continue;
  if(clear(a,mark,Math.max(32,room))&&clear(mark,b,Math.max(32,room)))return [{...mark,gate:'tack'},b];
 }
 if(depth>=5)return [b];
 const half={x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,gate:'join'};
 const left=legs(a,half,wind,face,depth+1);
 const right=legs(half,b,wind,direction(left.at(-2)||a,half),depth+1);
 if(Math.abs(angle(direction(left.at(-2)||a,half)-direction(half,right[0])))<.012)left.pop();
 return [...left,...right];
}
export function windRoute(n,route){
 if(!n.fleet.some(p=>p.drive==='sail'))return route;
 const out=[],wind=windAt(n.day);
 let a=n.fleet[0],h=a.h;
 for(const b of route){
  if(['out','hand','lead','fairway','safe'].includes(b.gate))out.push(b);
  else out.push(...legs(a,b,wind,h));
  h=direction(out.at(-2)||a,b);a=b;
 }
 return out;
}
export function tackHeading(u,wind,side=0){
 const current=windAngle(u.h,wind);
 const next=side||-(Math.sign(Math.abs(current)<.004?u.wheel:current)||1);
 return angle(wind+PI+next*close);
}
export function nearWork(p,n){
 for(const b of berths)if(Math.abs(p.x-b.x)<2000&&dist(p,b)<2000)return true;
 if(clearanceAt(p)<650)return true;
 for(const {id} of caches){
  const site=cacheAt(n,id);
  if(!n.collected.includes(id)&&Math.abs(p.x-site.x)<570&&dist(p,site)<570)return true;
 }
 return false;
}
export function rigLimit(v,i){
 return v.info[i].speed*(.8+.2*v.vessels[i].health);
}
export function pilotage(v,i){
 const {n}=v,p=n.fleet[i];
 return nearWork(p,n)||!!n.path.length&&dist(p,n.path[0])<1120;
}
// An escort requests water speed. Convert with the line where it is
// now, not where the hands will have hauled it in a few seconds.
// The skipper's own orders remain amounts of cloth on the basic polar.
function draw(v,i,h){
 const factor=sailFactor(h,v.wind),k=i>0&&v.n.fleet[i].sheet;
 return k?factor*sheetDrive(k,Math.sin(v.wind-h),Math.abs(windAngle(h,v.wind))):factor;
}
// Prefer the flagship's mark if it draws here. In a different local
// wind even the opposite mark can be better. Keep the current setting
// during a tack and allow 0.6% overlap between adjacent points of sail.
export function escortSheet(u,wind,guide){
 const a=Math.abs(windAngle(u.h,wind)),old=u.sheetSet||0;
 if(a<CLOSE_HAUL)return old;
 const across=Math.sin(wind-u.h),margin=.006;
 const power=k=>sheetDrive(k,across,a);
 let next=0,gain=1;
 if(guide){
  const draw=power(guide);
  if(draw>1){next=guide;gain=draw}
 }
 for(let k=-1;k<=2;k++){
  if(!k||k===guide)continue;
  const pull=power(k);
  if(pull>gain+margin){next=k;gain=pull}
 }
 return old&&power(old)>=gain-margin?old:next;
}
export function reach(v,i,h,tow=false){
 const s=v.info[i],cap=rigLimit(v,i);
 if(s.drive==='sail')return Math.max(tow?2.5:0,cap*draw(v,i,h));
 return cap*(1+Math.cos(h-v.wind)*s.sail*(v.n.fleet[i].canvas||0)*.14);
}
// The coxswain sets cloth for a desired water speed, accounting for the
// wind exactly once. An unmakeable tack still needs the backed foresail.
export function setCanvas(v,i,water,helm,tender=false){
 const s=v.info[i],u=v.n.fleet[i];
 if(s.drive!=='sail')return {speed:water,helm};
 const cap=rigLimit(v,i),factor=draw(v,i,u.h);
 const speed=water<=0?0:Math.min(cap,water/Math.max(.08,factor));
 return {speed,helm,tender,towSpeed:Math.max(0,water)};
}
// A squall can put the plotted mark directly upwind. Keep a single tack
// until the bearing opens on the far side. This never alters manual holds.
export function weatherLeg(v,h,d,tender){
 const {n,lead}=v;
 if(!v.sailSpeed||tender||d<910){n.tack=0;return h}
 const a=windAngle(h,v.wind);
 if(Math.abs(a)>CLOSE_HAUL+.015){n.tack=0;return h}
 if(!n.tack)n.tack=Math.sign(a)||Math.sign(windAngle(lead.h,v.wind))||1;
 if(a*n.tack<-CLOSE_HAUL+.06)n.tack*=-1;
 const target=angle(v.wind+PI+n.tack*(CLOSE_HAUL+.027));
 const test=xy(lead,clamp(d,150,700),0,target);
 if(!within(test)||!clear(lead,test,120)){
  n.tack*=-1;
  return angle(v.wind+PI+n.tack*close);
 }
 return target;
}
