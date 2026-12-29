// A real angular transit, not a route line. Both eyes refer to the lamps
// built in approachMarks. Break off well before the projected line meets
// the fenders and finish the turn onto the berth's parallel heading.
import {angle,direction,D} from '../math.js';
import {QUAY_EDGE,localPoint,globalPoint,shores} from './archipelago.js';

export const foreZ=QUAY_EDGE-1.22;
export const rearZ=foreZ-(82-foreZ)*80/(420-40);
export const closeTransit=255;

export function rangeBoards(land,side){
 const a=globalPoint(land,40*side,land.r+foreZ);
 const b=globalPoint(land,-40*side,land.r+rearZ);
 return {a:{...a,y:18.84},b:{...b,y:29.2}};
}
export function leadTransit(n,boat,beam=10,eye=null){
 const guide=n.approach;
 if(guide?.stage!=='helm')return null;
 const land=shores[guide.port],side=guide.side<0?-1:1;
 const q=localPoint(land,boat),along=side*q.x;
 const facing=land.yaw+(side>0?Math.PI:0);
 if(along<closeTransit||along>605||Math.abs(angle(boat.h-facing))>46*D||
   q.z-land.r<QUAY_EDGE+beam*.5+12||Math.abs(q.z-land.r-80)>68)return null;
 const {a,b}=rangeBoards(land,side);
 const near=direction(eye||boat,a),far=direction(eye||boat,b);
 const split=angle(near-far),off=split/D;
 return {a,b,near,far,split,turn:along<290,word:Math.abs(off)<.12?'对齐':off>0?'右偏':'左偏'};
}

// The mate calls out successive fender gaps. Use those tenths of a metre,
// the log and the bow angle only. No world coordinates or current field.
// Stored on the active watch, never on the ship or in a campaign save.
export function readBerth(v,q){
 const {n,lead:l}=v;
 if(!q||!n||!l||n.anchor!=='up'||l.warp>0||q.distance>650||
    ![q.gap,q.facing,n.time,l.h,l.speed].every(Number.isFinite)||
    (n.lastImpact?.at??-Infinity)>n.time-1.5){
  v.quayWatch=null;return null;
 }
 const sign=q.side==='右舷'?-1:1;
 const sample={at:n.time,gap:Math.round(q.gap*10)/10,
  across:Math.round(10*l.speed)/10*Math.sin(l.h-q.facing)*sign};
 let watch=v.quayWatch;
 if(!watch||watch.side!==q.side||watch.id!==q.id||
    sample.at<watch.prev.at||sample.at-watch.prev.at>6||
    (n.lastImpact?.at??-Infinity)>watch.prev.at){
  v.quayWatch={id:q.id,side:q.side,prev:sample,reading:null};
  return null;
 }
 const past=watch.prev,seconds=sample.at-past.at;
 if(seconds<2.35)return watch.reading;
 const closing=(past.gap-sample.gap)/seconds;
 const slide=-closing-(past.across+sample.across)*.5;
 watch.prev=sample;
 const drift=(watch.reading?.drift||0)*.35+slide*.65;
 // A changed reference (e.g. a fresh approach) is not a violent current.
 if(Math.abs(slide)>5){watch.reading=null;return null}
 return watch.reading={closing,drift,seconds};
}
