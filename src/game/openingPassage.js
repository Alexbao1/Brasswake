// The two sheets are things the skipper actually owns. The first is a
// timed sight from the home buoy. The second gives offsets on a merchant's
// old chart. Neither one reads a cache, a patrol, or a live destination.
import {D,clamp,dist,direction,heading,xy} from '../math.js';
import {watchSky} from './almanac.js';
import {berths,bounds} from './archipelago.js';
import {chartOrigin,observedLocally} from './chartPosition.js';
import {departureBuoy,paperLeg} from './paperLog.js';
import {charted} from './survey.js';
export const mile=1852;
export const homeBuoy=berths[0];
const morning=watchSky(0,homeBuoy);
export const daylightLine=Math.round(morning.bearing/D)*D;
export const fisher='从白鲸湾外锚地往东南偏东找。真方位 114°，约 0.7 海里。';
export const trader='从白鲸湾外锚地往东 29.5 海里、往北 19 海里。港口附近有两面黄旗。';
export const hasLetter=c=>!!c?.cruise?.passage;
export const unknownFurnace=c=>!c?.tide&&hasLetter(c)&&!c.cruise.passage.port&&!c.visited.includes(1);
export const cargoKnown=n=>!!n?.survey?.finds.includes(0);
export const lookingForCrates=c=>hasLetter(c)&&(c.tide?!c.tide.lifted:!c.trips)&&c.at===0&&!c.cruise.receipt&&
 !cargoKnown(c.cruise)&&!c.cruise.collected.includes(0)&&!c.cruise.passage.pin;
export const letterTarget=n=>n?.passage?.pin?{...n.passage.pin,name:'日志上的记号',pencil:true}:null;
export const onPencil=(n,p)=>!!(n.passage?.pin&&p&&dist(p,n.passage.pin)<.1);
export function canName(c,key){
 const n=c.cruise;
 if(!n?.passage)return true;
 if(key==='p1')return c.tide?!!(n.passage.port||c.at===1||c.visited.includes(1)):!unknownFurnace(c);
 if(/^p\d+$/.test(key)){
  const i=Number(key.slice(1)),p=berths[i];
  return !!p&&(i===0||c.at===i||c.visited.includes(i)||n.passage.coasts?.includes(i)||charted(n.survey,p));
 }
 if(key==='c0'||key==='shoal0')return cargoKnown(n);
 if(key==='e0'||key==='tip0')return !!n.survey?.reports?.[0];
 return true;
}
export function enteredRoads(v){
 const c=v.c;
 const book=v.n.passage;
 if(book)for(let i=2;i<berths.length;i++){
  const p=berths[i];
  if(Math.abs(p.x-v.lead.x)>1660||Math.abs(p.z-v.lead.z)>1660||book.coasts?.includes(i))continue;
  if(observedLocally(v.n,p,v.weather==='fog'||v.weather==='wind'))(book.coasts??=[]).push(i);
 }
 if(c.tide&&book){
  if(!book.port&&observedLocally(v.n,berths[1],v.weather==='fog'||v.weather==='wind'))book.port=true;
  return;
 }
 if(!unknownFurnace(c))return;
 if(!observedLocally(v.n,berths[1],v.weather==='fog'||v.weather==='wind'))return;
 v.n.passage.port=true;
 if(onPencil(v.n,v.n.mark)||!v.n.mark&&!v.n.route){
  v.n.route='p1';v.n.mark=null;
 }
 v.foundRoad=true;
}
// Keep the old one-argument merchant chart rooted at Whitewhale. Every
// other leg can supply its own public departure anchorage as the origin.
export function paperOffset(p,base=homeBuoy){
 const tenth=x=>Math.round(x*10/mile)/10;
 return {east:tenth(p.x-base.x),north:tenth(base.z-p.z)};
}
export function paperPoint(east,north,base=homeBuoy){
 const tenth=x=>Math.round(x*10)*mile/10;
 return {x:clamp(base.x+tenth(east),bounds.left,bounds.right),
  z:clamp(base.z-tenth(north),bounds.top,bounds.bottom)};
}
export function logPin(n,p){
 if(!n||!p||![p.x,p.z].every(Number.isFinite))return null;
 const base=departureBuoy(n),offset=paperOffset(p,base);
 return paperPoint(offset.east,offset.north,base);
}
export function markSlip(n,p){
 // A return course to the departure buoy is a valid measurement once
 // away. The empty sheet has no pin and can never submit a new order.
 const pin=logPin(n,p);
 return pin&&paperLeg(n,pin);
}
export function fisherSlip(c){
 const n=c.cruise;
 if(!lookingForCrates(c)||n.job||n.approach||n.path.length||n.mark||n.route)return null;
 const from=chartOrigin(n),to=xy(homeBuoy,.7*mile,0,daylightLine+11*D);
  const course=dist(from,homeBuoy)<50?daylightLine+11*D:direction(from,to);
  return {course,bearing:course,fisher:true,range:dist(from,to)};
}
export const noteLine='白鲸湾外锚地 · 114° · 约 0.7 海里';
export const reading=n=>{
 const v=chartOrigin(n);
 return dist(v,homeBuoy)<35?'白鲸湾外锚地':heading(direction(homeBuoy,v))+' · '+(dist(v,homeBuoy)/mile).toFixed(2)+' 海里';
};
export function searchStatus(n){
 // Compare the player's estimated position only with the reported area.
 const p=chartOrigin(n),approx=xy(homeBuoy,mile*.7,0,daylightLine+11*D);
 const range=dist(p,approx);
 return {range,near:range<430,past:dist(p,homeBuoy)>mile*.92};
}

