import {PI,TAU,xy,dist,angle,clamp,coords} from '../math.js';
import {waterSpeed,FORMS,journal} from './world.js';
import {sheetDrive,sheetNames} from '../game/seamanship.js';
import {windAngle,sailFactor} from '../game/propulsion.js';
import {gearFor,gearFraction} from './navalMotion.js';
import {underSail,lowestGear,splitDrive} from './navalSail.js';
import {placeFormation,FORM_INTERVAL} from './helm.js';
import {hullContact} from './ram.js';
import {clearForAction} from './navalBattery.js';

// Legacy charts compressed travel. A marine chart already provides metres
// and signed speeds. Preserve its leading scouts, even in a mixed division.
function columnPositions(w,columns,origin,form,spacing,clearPort=false){
 const [first]=columns;
 placeFormation(w,first,origin,origin.h,form,spacing);
 let left=0,right=0;
 for(const [i,col] of columns.entries()){
  if(i){
   placeFormation(w,col,origin,origin.h,form,spacing);
   const sign=!clearPort&&i%2?-1:1;
   const inner=Math.min(...col.map(u=>sign*coords(origin,u).r));
   const side=(sign<0?left:right)+sign*((form==='wedge'?77:139)*spacing-inner);
   const back=form==='wedge'?-FORM_INTERVAL*.87*spacing*Math.ceil(i/2):0;
   placeFormation(w,col,xy(origin,back,side),origin.h,form,spacing);
  }
  for(const u of col){
   const r=coords(origin,u).r;
   left=Math.min(left,r);right=Math.max(right,r);
  }
 }
}
function clearStarts(w,heads){
 // Keep parallel hulls where they are, even if their circumscribed circles
 // overlap. Separate only a real hull intersection on a measured approach.
 const placed=[];
 for(const u of [...heads,...w.ships.filter(v=>!heads.includes(v))]){
  const fits=p=>{
   const body=p===u?u:{...u,x:p.x,z:p.z};
   return placed.every(v=>dist(p,v)>(u.s.length+v.s.length)*.53+6||
    w.marine&&!hullContact(w,body,v));
  };
  if(!fits(u)){
   let found=false;
   if(w.marine){
    for(let d=4;d<83&&!found;d+=4)for(let i=0;i<24;i++){
     const p=xy(u,d,0,u.h+PI/2+i*TAU/24);
     if(!fits(p))continue;
     u.x=p.x;u.z=p.z;found=true;break;
    }
   }
   for(let k=1;k<=w.ships.length&&!found;k++){
    for(let i=0;i<k*8;i++){
     const p=xy(u,k*83,0,u.h+PI/2+i*TAU/(k*8));
     if(!fits(p))continue;
     u.x=p.x;u.z=p.z;found=true;break;
    }
   }
  }
  placed.push(u);
  u.trail=[{x:u.x,z:u.z,h:u.h,d:0}];
  w.bound=Math.max(w.bound,Math.ceil(Math.max(Math.abs(u.x),Math.abs(u.z))+260));
 }
 // These are tactical offshore reefs, not the chart's port coastlines.
 // Keep the centre channel and all rocks that do not occupy a spawn.
 w.reefs=w.reefs.filter(r=>placed.every(u=>dist(u,r)>r.r+u.s.length*.61+29));
}
// Accept a complete, consistent snapshot only. Very old test/chart positions
// sometimes moved just the lead across the world, leaving escorts in port.
// Connected columns can extend well beyond the lead's contact radius.
function measuredFormation(a,all){
 const points=a.stations;
 if(a.marine!==true||!Array.isArray(points)||points.length!==all.length||!points.length)return false;
 const first=points[0];
 if(!first||first.dx!==0||first.dz!==0||first.h!==a.heading||first.speed!==a.speed)return false;
 for(const [i,p] of points.entries()){
  const {serial,s}=all[i];
  if(!p||p.serial!==serial||![p.dx,p.dz,p.h,p.speed].every(Number.isFinite)||
   Math.hypot(p.dx,p.dz)>(a.underWay?300000:2500)||p.speed>s.speed*(1.13+s.sail)||p.speed<-.65*s.speed)return false;
 }
 if(a.underWay===true)return true;
 const linked=new Set([first]);
 for(const p of linked)for(const q of points){
  if(Math.hypot(p.dx-q.dx,p.dz-q.dz)<=820)linked.add(q);
 }
 return linked.size===points.length;
}
// Only an actual adjustment opts this ship into the handover. A skipper
// who paid out a line and then fully reset it gets the unmodified opening.
const hasSheet=q=>q&&Number.isFinite(q.sheet)&&q.sheet>=-1&&q.sheet<=2&&
 Number.isInteger(q.sheetSet)&&q.sheetSet>=-1&&q.sheetSet<=2;
const adjusted=q=>hasSheet(q)&&(q.sheet!==0||q.sheetSet!==0);
function sheetNote(w,u){
 const notch=u.sheetSet;
 if(!notch)return '后帆正调回常位，留意推力和船头偏转。';
 const effect=notch<0?'船头更容易迎风偏':notch===1?'船头迎风偏得少些':'船头可能往下风偏';
 const a=w.rules>=8?Math.abs(windAngle(u.h,w.wind)):undefined;
 const gain=sheetDrive(notch,Math.sin(w.wind-u.h),a);
 const draw=!sailFactor(u.h,w.wind)?'顶风时帆不出力':Math.abs(gain-1)<.005?'推力接近常位':
  gain>1?'这阵风能多借点力':'这阵风会少些推力';
 return '后帆'+sheetNames[notch+1]+'，'+effect+'。'+draw+'，水手稍后调回常位。';
}
function setMotion(w,u,h,speed,engine){
 u.h=u.holdHeading=angle(h);u.speed=speed;
 u.vx=Math.cos(u.h)*speed;u.vz=Math.sin(u.h)*speed;
 if(!engine)return;
 if(Number.isFinite(engine.shaft))u.shaft=clamp(engine.shaft,-.65*u.s.speed,1.8*u.s.speed);
 if(Number.isFinite(engine.wheel))u.wheel=clamp(engine.wheel,-1,1);
 if(Number.isFinite(engine.rudder))u.rudder=clamp(engine.rudder,-.5,.5);
 if(splitDrive(w,u)&&Number.isFinite(engine.pivot))u.pivot=clamp(engine.pivot,-1,1);
 if(w.rules>=7&&u.s.drive==='vector'&&Number.isFinite(engine.transverse))u.transverse=clamp(engine.transverse,-1,1);
 if(underSail(w,u)){
  if(Number.isFinite(engine.canvas))u.canvas=clamp(engine.canvas);
  if(Number.isFinite(engine.trim))u.trim=clamp(engine.trim,-1,1);
  if(hasSheet(engine)){u.sheet=engine.sheet;u.sheetSet=engine.sheetSet}
 }
 if((underSail(w,u)||w.rules>=7&&u.s.drive==='vector')&&Number.isFinite(engine.leeway)){
  u.leeway=clamp(engine.leeway,-10,10);
  u.vx-=Math.sin(u.h)*u.leeway;u.vz+=Math.cos(u.h)*u.leeway;
 }
}
function setTelegraph(w,u,a,own){
 const amount=underSail(w,u)&&Number.isFinite(u.canvas)?u.canvas:u.speed/u.s.speed;
 const requested=u===own&&Number.isInteger(a.gear)&&a.gear>=-1&&a.gear<=3?a.gear:gearFor(amount);
 const gear=Math.max(lowestGear(w,u),requested);
 u.hold=!u.guide&&!gear;u.throttle=gearFraction(gear);
 if(u===own)u.helm=0;
}
export function deployContact(w,c,cols,fronts){
 const a=c.approach,lesson=a.lesson;
 const forward=lesson&&Number.isFinite(a.trainingRange)?clamp(a.trainingRange,136,500):0;
 const distance=Math.hypot(a.dx,a.dz);
 const h=distance<.01?a.heading:Math.atan2(a.dz,a.dx);
 const all=w.ships.filter(u=>!u.team);
 const measured=w.rules>=6&&!lesson&&a.marine===true;
 const marine=measured&&measuredFormation(a,all);
 const half=(measured?distance:clamp(distance*1.7,216,500))*.5;
 const blue=forward?{x:-forward/2,z:0,h:0}:lesson?{x:-74,z:95,h:0}:{x:-Math.cos(h)*half,z:-Math.sin(h)*half,h:angle(a.heading)};
 const red=forward?{x:forward/2,z:0,h:PI}:lesson?{x:-37,z:-122,h:PI}:{x:-blue.x,z:-blue.z,h:angle(a.enemyHeading)};
 // The optional gun lesson stages ranges and arcs, but the captain
 // still enters pointing the same way she was steering on the voyage.
 const align=lesson&&c.seaTrack?angle(a.heading):0;
 const rotate=(x,z)=>xy({x:0,z:0},x,z,align);
 if(align)for(const p of [blue,red]){
  Object.assign(p,rotate(p.x,p.z));p.h=angle(p.h+align);
 }
 const own=cols[0][0],enemy=fronts[0][0];
 // A chart screen or a custom berth isn't a tactical formation button.
 // Preserve the measured offsets until the player or a captain re-forms.
 const form=w.rules>=6&&!FORMS[c.form]?'wedge':c.form||'wedge';
 // In the optional broadside lesson an abeam second division used to
 // occupy the exact gap between the two leads. Stage that column to
 // starboard. Real encounters always use the measured formation below.
 const clearPort=w.rules>=7&&lesson&&!forward&&form!=='wedge';
 columnPositions(w,cols,blue,form,lesson?.88:.94,clearPort);
 columnPositions(w,fronts,red,'wake',lesson?.83:1);
 if(marine){
  w.marine=true;
  for(const [i,u] of all.entries()){
   const p=a.stations[i];
   // The immediate contact always stays 1:1. Keep a distant straggler on
   // its original bearing at the perimeter, never at a new berth by the flag.
   const scale=2500/Math.max(2500,Math.hypot(p.dx,p.dz));
   u.x=blue.x+p.dx*scale;u.z=blue.z+p.dz*scale;
   setMotion(w,u,p.h,p.speed,a.engines?.[i]);
   setTelegraph(w,u,a,own);
  }
  const fleet=w.ships.filter(u=>u.team);
  if(Array.isArray(a.patrol)&&a.patrol.length===fleet.length&&fleet.every((u,i)=>{
   const p=a.patrol[i];
   return p&&p.type===u.type&&[p.dx,p.dz,p.h,p.speed].every(Number.isFinite)&&
    Math.hypot(p.dx,p.dz)<=(i?820:0)&&Math.abs(p.speed)<=60;
  })){
   for(const [i,u] of fleet.entries()){
    const p=a.patrol[i];
    u.x=red.x+p.dx;u.z=red.z+p.dz;
    setMotion(w,u,p.h,p.speed);
   }
  }
 }else if(lesson&&c.seaTrack&&w.rules>=7&&Array.isArray(a.engines)&&a.engines.some(adjusted)&&measuredFormation(a,all)){
  // Keep the lesson's assigned firing lanes and headings. The player
  // still feels the helm and cloth they brought into those lanes.
  for(const [i,u] of all.entries()){
   const engine=a.engines[i];
   if(!underSail(w,u)||!adjusted(engine))continue;
   setMotion(w,u,u.h,a.stations[i].speed,engine);
   setTelegraph(w,u,a,own);
  }
 }
 if(adjusted(own))journal(w,sheetNote(w,own),0,own.id);
 clearStarts(w,marine?[...all,enemy]:[own,enemy]);
 if(marine)for(const u of w.ships)clearForAction(w,u);
 for(const col of cols)for(const u of col){
  u.path=[];u.auto=false;u.autoOrders=u!==own;
  if(marine&&u.guide&&c.form!=='wake'&&dist(col[0],u)<=680){
   const {f,r}=coords(col[0],u);
   u.marineSlot=[-f,r];
  }
  if(!lesson&&!marine){
   // Only legacy charts compress speed. Bad station data must not turn a
   // signed telegraph setting into a stopped or slow forward ship.
   u.speed=measured?clamp(a.speed,-.65*u.s.speed,u.s.speed*(1.13+u.s.sail)):Math.min(waterSpeed(w,u),a.speed/4.35);
   u.vx=Math.cos(u.h)*u.speed;u.vz=Math.sin(u.h)*u.speed;
   if(measured)setTelegraph(w,u,a,own);
   else u.hold=!u.guide&&a.speed<.6;
  }
 }
 for(const col of fronts){
  const lead=col[0];
  lead.auto=true;
  lead.path=lesson&&!forward?[align?rotate(-223,-122):{x:-223,z:-122}]:[xy(lead,186,0)];
 }
 w.contact=c.gunneryDrill?'drill':lesson?'lesson':'approach';
}
