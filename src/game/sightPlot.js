// Sight-taking has three independent failure modes. Aiming uses the actual
// sky, reading uses only the locked drum, and the graph works in chart metres.
import {angle,clamp,D,dist,direction,xy} from '../math.js';
import {homeBuoy,mile,daylightLine} from './openingPassage.js';
import {paperPointOf} from './paperLog.js';
import {logSight,trainNavigator} from './reckoning.js';
import {bounds} from './archipelago.js';

export const ringAngle=4.5*D;
export function sightDelta(line,yaw,pitch){
 const right=angle(line.bearing-yaw),up=line.altitude-pitch;
 return {right,up,centred:Math.hypot(right,up)<=ringAngle};
}
// Read to the nearest 6 minutes. The index is mechanical, not computed
// from the ephemeris. A leading zero on single-digit degrees is optional.
export function splitReading(degrees){
 const minutes=Math.round(Math.abs(degrees)*60);
 return [Math.floor(minutes/60),minutes%60];
}
export function checkReading(shot,digits){
 if(!/^\d{3,4}$/.test(digits))return '先记度，再记两位分。';
 const [deg,min]=splitReading(shot.read);
 if(Number(digits.slice(0,-2))!==deg)return '度数不对。看弧尺上指针刚走过的整数。';
 if(Number(digits.slice(-2))!==min)return '分数没对上。看下边的鼓轮，一小格是 6′。';
 return '';
}
const steps=[5,10,20,25,50,100,200,250,500,1000,2000,5000,10000,20000,50000,100000,200000];
export function sightSheet(n,shot,fisher=false){
 const from=fisher?{x:homeBuoy.x,z:homeBuoy.z}:paperPointOf(n);
 // The graph shows a rounded correction to the last pencil estimate.
 // Never connect a course to the true player, flotsam or destination.
 const target=fisher?xy(from,.7*mile,0,daylightLine+11*D):shot.point;
 const d=dist(from,target);
 const tick=fisher?.1*mile:steps.find(x=>d<=8*x)||steps.at(-1);
 const course=fisher?angle(daylightLine+11*D):Math.round(direction(from,target)/D)*D;
 const range=Math.round(d/tick)*tick;
 const zero=fisher?daylightLine:-90*D;
 return {fisher,from,course,tick,range,zero,h:zero,r:0,made:false};
}
export function pencil(sheet,h,r){
 if(![h,r].every(Number.isFinite))return;
 sheet.h=angle(Math.round(h/D)*D);
 sheet.r=clamp(Math.round(r/sheet.tick),0,10)*sheet.tick;
 sheet.made=true;
}
export function checkPencil(sheet){
 if(!sheet.made)return '先在图上点一下，标出笔尖。';
 const turns=Math.abs(angle(sheet.h-sheet.course)/D);
 if(sheet.range>.1&&turns>(sheet.fisher?2.01:4.01))return sheet.fisher?'从日方位那根虚线起，顺时针数 11°。':'对照表上的方位，用图边的刻度转笔。';
 if(Math.abs(sheet.range-sheet.r)>.01)return sheet.r<sheet.range?'线还短了些。':'量远了，往圆心收一点。';
 return '';
}
export function pencilPoint(sheet){
 return xy(sheet.from,sheet.r,0,sheet.h);
}
export function putSight(n,shot,sheet){
 if(!shot||n.time!==shot.at||!sheet||checkPencil(sheet))return null;
 const p=sheet.fisher?shot.point:pencilPoint(sheet);
 // Pencil quantisation remains part of the error budget. A campaign save
 // can never turn a log entry into a sub-metre live position display.
 const point={x:clamp(p.x,bounds.left,bounds.right),z:clamp(p.z,bounds.top,bounds.bottom)};
 const precision=Math.min(1200,Math.ceil(shot.extra.precision+dist(shot.point,point)));
 const result=logSight(n,point,{...shot.extra,precision,reading:shot.read});
 if(sheet.fisher&&n.passage)n.passage.logged=true;
 trainNavigator(n);
 return result;
}
