// Keep the photographic plate separate from the surveyor's annotation.
// The image contains a direction, not a point. Only the player sets the
// reading on the hair, selects an almanac entry and places a chart mark.
import {D,angle,clamp,mod,hash} from '../math.js';
import {solarDay,siderealDay,seaTime} from './almanac.js';
import {skyDepth} from './cloudField.js';
import {skyPosition} from './reckoning.js';

export const meridianX=39000, eastDegree=60*1852*Math.cos(35*D),northDegree=60*1852;
export const northStar=-Math.PI/2;
const seconds=86400/solarDay;
export const ringReference=clock=>mod(214.5+360*clock/(seconds*siderealDay),360);
export const halfTurn=a=>mod(a+90,180)-90;
export const ringOffset=(ring,reference)=>halfTurn(ring-reference);
// The sun starts at 07:30. Advancing the calendar ashore and crossing
// midnight under way are distinct, just like the rest of the almanac.
export function watchSeconds(n){
 return Math.max(0,((n.day||1)-1)*86400+27000+seaTime(n)*seconds);
}
export function dialStamp(t){
 const s=Math.round(t*10),h=String(Math.floor(s/36000)%24).padStart(2,'0'),
  m=String(Math.floor(s/600)%60).padStart(2,'0'),sec=String(Math.floor(s/10)%60).padStart(2,'0');
 return '第'+(Math.floor(s/864000)+1)+'日 '+h+':'+m+':'+sec+'.'+s%10;
}
export function polarAngles(p,clock){
 return {height:35-p.z/northDegree,ring:mod(ringReference(clock)+(p.x-meridianX)/eastDegree,360)};
}
// Stable machining offsets. The watch rate is a property of this clock,
// not fresh noise on each attempt. No cap on errors made by the observer.
export function makerError(n,fine=false){
 const serial=n.fleet[0].id??1;
 const scale=fine?.26:1;
 const field=id=>hash('mirror:'+id+':'+serial)*2/4294967296-1;
 const days=Math.max(0,(seaTime(n)-(n.ember?.setAt??0))/solarDay);
 return {index:field('height')*2.4*scale/3600,axis:field('bearing')*1.8*scale/3600,
  watch:(.09*field('second')+.14*days*field('escapement'))*scale};
}
export function deckClock(n,fine=false){
 return Math.max(0,Math.round((watchSeconds(n)+makerError(n,fine).watch)*10)/10);
}
export function observePole(n,weather,bank,fine=false,sky=skyPosition(n,n.fleet[0],bank)){
 const station=n.fleet[0],time=watchSeconds(n),star=polarAngles(station,time);
 const e=makerError(n,fine),ray={bearing:northStar,altitude:star.height*D};
 const depth=skyDepth(sky.air,ray);
 return {height:star.height+e.index,ring:mod(star.ring+e.axis,360),
  clock:Math.max(0,Math.round((time+e.watch)*10)/10),depth,
  visible:weather!=='fog'&&weather!=='wind'&&depth<=2.12,
  light:clamp((sky.night?-sky.altitude:sky.altitude)/D/15+.23)};
}
export const ringPrints=n=>n.ember?.prints?.filter(isRing)??[];
export function isRing(p){
 return p?.kind==='ring'&&Number.isFinite(p.at)&&p.at>=0&&Number.isFinite(p.t)&&p.t>=0&&
  Number.isFinite(p.clock)&&p.clock>=0&&p.clock<1e12&&
  Number.isFinite(p.alt)&&p.alt>=0&&p.alt<=90&&Number.isFinite(p.ring)&&p.ring>=0&&p.ring<360&&
  (p.thread==null||Number.isFinite(p.thread)&&p.thread>=0&&p.thread<360)&&
  (p.combat==null||p.combat===true)&&Object.keys(p).every(k=>['kind','at','t','clock','alt','ring','thread','combat'].includes(k));
}
// The star need only be on the mirror. A glaringly bad altitude can be
// recorded and read back. This test is about illumination, not accuracy.
export function inMirror(yaw,pitch,arm,star,focus){
 if(!star.visible||![yaw,pitch,arm,star.height,focus].every(Number.isFinite)||focus<=0)return false;
 const az=angle(yaw-northStar)/D*Math.cos(star.height*D);
 return Math.hypot(az,star.height-arm-pitch/D)<=focus*.5;
}
export function takeRing(n,star,arm){
 return {kind:'ring',at:n.time,t:Math.max(0,seaTime(n)),clock:star.clock,
  alt:Math.round(arm*3600)/3600,ring:star.ring};
}
export function turnHair(e,plate,reading){
 if(!isRing(plate)||!e?.prints.includes(plate)||!Number.isFinite(reading))return false;
 plate.thread=mod(Math.round(reading*3600),360*3600)/3600;
 return true;
}
export function paperCopy(p){
 return {clock:p.clock,alt:p.alt,thread:p.thread??null,combat:!!p.combat};
}
