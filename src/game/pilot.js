// Pilotage is an optional helmsman. The pilot uses a chart, the same
// telegraph and rudder limits as the player, and leaves the last manoeuvre
// alongside to the captain.
import {D,PI,dist,direction,xy,angle,clamp,heading,coords} from '../math.js';
import {berths,shores,globalPoint,localPoint} from './archipelago.js';
import {keelSounding,shipDraft} from './world/shoals.js';
import {planCourse,clear,within,open,raiders,radius,patrolAt,raidersFor} from './pilotage.js';
import {observer,sightRange} from './survey.js';
import {poorVisibility} from './weather.js';
import {setAnchor} from './roadstead.js';
import {hullResponse} from './shipSize.js';
import {requestedFraction} from './cruisePace.js';
import {sailFactor,windAngle,NO_GO} from './propulsion.js';
import {seaWind} from './weather.js';
import {windRoute,rigLimit,reach,setCanvas,pilotage,weatherLeg,tackHeading} from './sailing.js';
import {compensate,clearanceAt,localLand} from './shiphandling.js';
import {gearFraction,gearFor,seaHelm as pilotHelm,maxYaw,carriedMass,canSplitDrive} from '../sim/navalMotion.js';

// A stern line and an oared launch can clear a grounded bow, even on a
// sailing ship with no reverse gear. The crew need three seconds at each
// end of a pull. Never change heading, position or engine speed directly.
export function orderLaunch(v){
 const {n,lead}=v;
 if(n.launch){delete n.launch;return ''}
 if(lead.drive!=='sail')return '这艘船可以直接操车。';
 if(n.anchor!=='up'||n.job||n.report||n.path.length||n.gear||lead.warp||Math.abs(lead.speed)>2.5)return '先收帆、起锚，慢到 4.8 节以下。';
 if(!pilotage(v,0))return '到港湾或浮货旁才方便放小艇。';
 stopCourse(n);n.launch=true;return '';
}
export function warpOff(n,hull){
 const p=n.fleet[0];
 if(p.warp>0){p.warp=0;return ''}
 if(n.anchor!=='up')return p.drive==='living'?'先按 Z 让它游起来。':'先按 Z 把锚拉上来。';
 if(n.job||n.path.length||n.gear||n.split||Math.abs(p.speed)>.42)return '按 X，等船慢到 0.8 节再放艇。';
 if(clearanceAt(p)>235&&(!hull||!((keelSounding(p,hull)?.depth??Infinity)<=shipDraft(hull)+1.8)))return '离岸太远。靠近岸边或浅滩才方便放艇拉船。';
 stopCourse(n);p.warp=32;return '';
}
export function stopCourse(n){
 delete n.launch;
 if(n.split)delete n.split;
 n.path=[];n.going='';n.hold=null;n.backing=0;n.tack=0;
 if(n.fleet?.[0]?.warp)n.fleet[0].warp=0;
 if(n.approach?.stage==='pilot')n.approach=null;
}
export function brake(n){stopCourse(n);delete n.cruiseMark;n.gear=0}
export function drive(n,gear=1){
 const held=n.hold;stopCourse(n);n.hold=held;delete n.cruiseMark;
 if(n.anchor==='down'||n.anchor==='drop')return n.fleet[0].drive==='living'?'按 Z 让它游起来。':'Z 起锚后再启航';
 const sail=n.fleet[0].drive==='sail';
 n.gear=clamp(Math.round(gear),sail?0:-1,3);
 return sail&&gear<0?'已全收帆。帆船不能倒车，试试展帆换舷，近岸还可按 U 放艇。':'';
}
// A split telegraph replaces the pilot and heading hold. The ordinary
// telegraph follows the nearest joint setting, so W/S has a useful baseline.
export function splitDrive(n,side,step){
 if(!n?.underway)return '尚未离港';
 if(!canSplitDrive(n.fleet[0].drive))return '只有独立明轮和双轴船能分开操车。';
 if(side!=='port'&&side!=='starboard'||step!==1&&step!==-1)return '请选择左车或右车，每次调一挡。';
 if(n.job)return '先等甲板上的活儿干完。';
 if(n.anchor!=='up')return '等锚收好再分车。';
 if(n.fleet[0].warp>0)return '先按 U 收回拖船。';
 const orders=n.split??{port:n.gear,starboard:n.gear};
 const gear=orders[side]+step;
 if(gear< -1||gear>3)return (side==='port'?'左车':'右车')+(step>0?'已经全速了。':'已经在倒车了。');
 stopCourse(n);delete n.cruiseMark;
 n.split={...orders,[side]:gear};
 n.gear=gearFor((gearFraction(n.split.port)+gearFraction(n.split.starboard))*.5);
 return '';
}
export function tackCourse(v,side=0){
 const {n,lead,wind}=v,off=windAngle(lead.h,wind);
 if(!side&&lead.drive==='sail'&&Math.abs(lead.speed)<1.45&&Math.abs(off)<NO_GO){
  // No way through the wind. Fall off on the nearer side. Head-on, let
  // the observed wind shift help the bow instead of chasing a veer.
  const force=v.cloud?.pressure??(v.weather==='wind'?1:0);
  const veer=angle(seaWind(v.c?.day??n.day,n.time,force)-seaWind(v.c?.day??n.day,n.time-1,force));
  side=Math.abs(off)>4*D?Math.sign(off):Math.abs(veer)>.08*D?-Math.sign(veer):0;
 }
 return tackHeading(lead,wind,side);
}
export function changeTack(v,side=0){
 const {n,lead,wind}=v;
 if(!v.sailSpeed)return '编队没有纯帆船';
 if(n.anchor!=='up'||n.job)return '起锚后再换舷';
 if(n.gear<=0)return lead.drive==='sail'?'W 展帆，留出换舷余速':'先给前进车令';
 holdCourse(n,tackCourse(v,side));
 // Only the explicit tack follows a shifting wind until the headsail
 // fills. A bearing laid on the compass must remain a compass bearing.
 if(lead.drive==='sail')n.tack=Math.sign(windAngle(n.hold,wind));
 return '';
}
export function holdCourse(n,heading){
 if(!Number.isFinite(heading))return false;
 stopCourse(n);n.hold=angle(heading);return true;
}
export function toggleAnchor(n){
 if(n.anchor==='weigh'||n.anchor==='drop')return n.fleet[0].drive==='living'?'等它摆好鳍。':'锚机正忙';
 const last=n.anchor;
 const result=setAnchor(n,last==='up');
 if(!result){const held=n.hold;stopCourse(n);if(last==='down')n.hold=held}
 return result;
}
const node=(p,extra)=>({x:p.x,z:p.z,...extra});
function fromPort(o){
 const shore=shores.find(l=>dist(o,berths[l.port])<460);
 if(!shore)return null;
 const here=localPoint(shore,o);
 const course=angle(o.h-shore.yaw);
 const side=Math.cos(course)<0?-1:1;
 if(here.z>shore.r+360||Math.abs(here.x)>485)return null;
 return node(globalPoint(shore,side*762,shore.r+612),{gate:'out'});
}
function inbound(port,side=-1){
 const land=shores[port];
 return node(globalPoint(land,side*960,land.r+539),{gate:'in'});
}
function detour(n,point){
 // A plotted port passage keeps clear of the charted interception zone.
 // The captain can also choose the marked contact itself.
 if(point.kind!=='port'||n.respite?.[0]>n.day)return null;
 const a=n.fleet[0],p=raiders[0];
 if(dist(a,p)>2700||point.id===0)return null;
 if(Math.abs(angle(direction(a,point)-direction(a,p)))>.94)return null;
 return {x:p.x+270,z:p.z+1960,gate:'safe'};
}
// Optional handover at the paired buoys. The final 420 m, the decision
// to check headway and the lines are always the captain's responsibility.
function leadingMarks(origin,land,side){
 // Join from the open end when already running parallel to the wharf.
 // Sending a convoy past the outer buoy and back through its own screen
 // puts the forward escort across the guide's bow on the second turn.
 const q=localPoint(land,origin);
 const along=q.x*side>2200&&q.x*side>Math.abs(q.z-land.r-465)*.68;
 const marks=along?[[2260,478],[1490,151],[920,116],[420,82]]:
  [[1470,568],[1685,331],[1490,151],[920,116],[420,82]];
 const turn=globalPoint(land,side*marks[0][0],land.r+marks[0][1]);
 const path=planCourse(origin,turn,360);if(!path.length)return null;
 for(const [x,z] of marks.slice(1))path.push(node(globalPoint(land,x*side,land.r+z),{gate:x===420?'hand':'lead'}));
 return path;
}
export function sailTo(n,point,precision=false){
 if(!n?.underway||!point||!within(point)||n.job||n.anchor==='drop')return false;
 const o=n.fleet[0],gap=dist(o,point);
 const hand=precision&&point.kind==='port';let guide=null;
 const approach=point.kind==='enemy'?256:point.kind==='cache'?41:point.kind==='barge'?123:0;
 if(!hand&&gap<(point.kind==='port'?90:approach+10)){
  n.approach=null;
  brake(n);
  if(point.kind!=='enemy'&&n.anchor==='up'&&Math.abs(o.speed)<1.65)setAnchor(n,true);
  return true;
 }
 const dest=approach?xy(point,approach,0,direction(point,o)):point;
 const route=[];
 if(gap>1200||hand){
  const first=fromPort(o);
  if(first)route.push(first);
  const avoid=detour(n,point);if(avoid)route.push(avoid);
 }
 const start=route.at(-1)||o;
 if(hand){
  const land=shores[point.id];
  const side=point.id===0?-1:localPoint(land,start).x<0?-1:1;
  const line=leadingMarks(start,land,side);if(!line)return false;
  route.push(...line);guide={port:point.id,side,stage:'pilot'};
 }else if(point.kind==='port'&&gap>620){
  const land=shores[point.id],side=localPoint(land,start).x>0?1:-1;
  const gate=inbound(point.id,side);
  const path=planCourse(start,gate,425);
  if(!path.length)return false;
  path[path.length-1]=gate;
  route.push(...path);
  // An intermediate leading mark keeps a cross-current from turning the
  // final, short leg into a race towards the fenders.
  route.push(node(globalPoint(land,side*393+45,land.r+298),{gate:'fairway'}));
  route.push(node(dest));
 }else{
  const margin=gap<1250?53:Math.min(385,Math.max(57,clearanceAt(start)-8,53),Math.max(57,clearanceAt(dest)-8));
  const path=planCourse(start,dest,margin);if(!path.length)return false;
  route.push(...path);
 }
 const plot=windRoute(n,route);
 if(plot.length>100)return false;
 // Only an explicit order against a visible hull authorises further
 // corrections. A captain's rumour and an old mark can share its key.
 if(point.kind==='enemy'&&plot.length)plot[plot.length-1]={...plot.at(-1),gate:'intercept'};
 if(n.anchor==='down')setAnchor(n,false);
 stopCourse(n);delete n.cruiseMark;
 n.approach=guide;n.path=plot;n.going=point.key||'';n.gear=2;
 return true;
}
export function limitingVelocity(v,i){
 return reach(v,i,v.n.fleet[i].h);
}
export function steeringLimit(s){
 return Math.max(82,s.speed*.68/maxYaw(s));
}
// Count true fore-and-aft delay, not the distance to a mark which
// may just have swung through another ship during a formation change.
function escortPace(v,remaining,diff){
 const {n}=v;
 if(n.fleet.length<2||diff>.42)return 1;
 if(!v.roll||n.time>=v.roll.until){
  let delay=0,who=0;
  for(let i=1;i<n.fleet.length;i++){
   const relative=coords(v.station(i),n.fleet[i]);
   const behind=-relative.f;
   if(behind>delay){delay=behind;who=i}
  }
  v.roll={delay,who,until:n.time+1.5};
 }
 const close=remaining<2300||n.path.length<3&&n.going.startsWith('p');
 const ratio=clamp((v.roll.delay-(close?68:137))/(close?175:310));
 return 1-ratio*(close?.58:.36);
}
// Steer for what the lookout can see. Use the wake for a short lead,
// never the hostile route, future patrol phase, or a ship lost in mist.
function trackContact(v,dt){
 const {n,lead:o}=v,point=n.path[0];
 if(n.path.length!==1||point.gate!=='intercept'||n.going[0]!=='e'||
    Math.floor(n.time/2)===Math.floor((n.time-dt)/2))return;
 const r=raidersFor(n)[+n.going.slice(1)];
 if(!r||n.respite[r.id]>v.c.day)return;
 const ship=patrolAt(n,r);
 if(observer(n,ship,sightRange(poorVisibility(v.weather))).spotter<0)return;
 const range=dist(o,ship);
 if(range<298){
  if(clear(o,ship,3)){point.x=o.x;point.z=o.z}
  return;
 }
 const look=Math.min(18,(range-298)/Math.max(4,v.cruise));
 for(const seconds of [look,0]){
  const target=xy(ship,ship.speed*seconds);
  const aim=xy(target,256,0,direction(target,o));
  if(within(aim)&&clear(o,aim,55)){
   point.x=aim.x;point.z=aim.z;return;
  }
 }
}
export function orderLead(v,helm,current,dt){
 const {n,lead:o,info}=v,s=info[0],sail=s.drive==='sail',cap=sail?rigLimit(v,0):limitingVelocity(v,0);
 if(n.launch){
  if(sail&&n.anchor==='up'&&!n.job&&!n.gear&&!o.warp&&pilotage(v,0))return {speed:0,helm,tender:true,launch:true,towSpeed:1.85};
  delete n.launch;
 }
 if(helm&&!n.split)stopCourse(n);
 if(n.anchor!=='up')return {speed:0,helm:0,anchor:true};
 if(n.job)return {speed:0,helm:0};
 if(o.warp>0){
  o.warp=Math.max(0,o.warp-dt);
  return {speed:0,helm:0,lock:true,warp:1.1*clamp(Math.min(32-o.warp,o.warp)/3)};
 }
 if(!n.path.length){
  if(n.split&&canSplitDrive(s.drive)){
   const port=cap*gearFraction(n.split.port),starboard=cap*gearFraction(n.split.starboard);
   return {speed:(port+starboard)*.5,helm,split:{port,starboard}};
  }
  if(sail&&n.hold!=null&&n.tack){
   if(n.tack*windAngle(o.h,v.wind)>=51*D)n.tack=0;
   else n.hold=tackHeading(o,v.wind,n.tack);
  }
  if(n.hold!=null)helm=pilotHelm(o,s,n.hold);
  const speed=cap*requestedFraction(n);
  const order={speed,helm,aim:n.hold,bareHelm:sail&&n.hold==null};
  if(sail&&speed>0&&Math.abs(helm)>.18){
   // A sustained wheel order directs the foredeck to back the jib. K and
   // hand steering now share the same wind, canvas and inertial limits.
   const off=Math.abs(windAngle(o.h,v.wind))/D;
   const slow=clamp(1-Math.abs(o.speed)/(s.speed*.28));
   if(slow>0&&off<51){
    const wheel=clamp((Math.sign(helm)*(o.wheel||0)-.12)/.48);
    const cloth=clamp((o.canvas||0)*5)*clamp(speed/s.speed*4);
    const press=wheel*cloth*slow*clamp((51-off)/14);
    if(wheel>0)order.bareHelm=false;
    if(press>0){
     order.foreBack=Math.sign(helm)*press;
     // Match a sail held aback, not the rudder-only flow at zero speed.
     // Normal crew take longer than the dedicated jib gear on a Swift.
     if(!(s.trait?.device==='swift'&&n.deck?.active>0)){
      order.backJib=true;order.steer=1-(.24-.1*Number(v.weather==='wind'))*slow;
     }
     // Brief stern drift through the existing inertial drift vector.
     // The shaft and the towboat stay idle.
     const way=.62*press;
     order.haul={x:way*Math.cos(v.wind),z:way*Math.sin(v.wind)};
    }
   }
  }
  return order;
 }
 trackContact(v,dt);
 const turn=steeringLimit(s);
 let p=n.path[0],d=dist(o,p);
 while(n.path.length>1){
  const waypoint=n.path[1];
  const bend=Math.abs(angle(direction(p,waypoint)-o.h));
  const radius=p.gate==='out'?96:p.gate==='fairway'?76:Math.max(64,Math.min(1.36*turn,turn*Math.tan(bend*.5)+34));
  if(d>radius&&!(d<turn*2&&d>32&&Math.abs(angle(direction(o,p)-o.h))>1.79&&clear(o,waypoint,52)))break;
  n.path.shift();p=n.path[0];d=dist(o,p);n.tack=0;
 }
 const final=n.path.length===1,port=n.going.startsWith('p'),target=n.going.startsWith('e');
 const tender=!!v.sailSpeed&&pilotage(v,0);
 const heading=weatherLeg(v,direction(o,p),d,tender),diff=Math.abs(angle(heading-o.h));
 const threshold=target?35:port?36:15;
 if(final&&p.gate==='hand'&&n.approach&&d<19){
  n.approach.stage='helm';n.approach.time=n.time;
  stopCourse(n);n.gear=1;v.handover=true;
  return {speed:cap*gearFraction(1),helm:0,tender};
 }
 if(final&&p.gate!=='hand'&&d<threshold){
  n.gear=0;
  if(target||Math.abs(o.speed)<1.56){
   brake(n);
   if(!target)setAnchor(n,true);
  }
  return {speed:0,helm:0};
 }
 let speed=Math.min(cap*.93,v.cruise*.89);
 if(diff>.26)speed=Math.min(cap*.698,Math.max(speed*.95,cap*.643));
 if(final){
  const left=Math.max(0,d-threshold*.63);
  speed=Math.min(speed,Math.max(diff>.55?cap*.55:1.1,Math.sqrt(left*s.speed*.0275/(hullResponse(s)*carriedMass(s)))));
 }
 if(final&&p.gate==='hand')speed=Math.max(cap*.35,Math.min(speed,cap*(d<135?.35:.56)));
 if(n.backing>0&&!sail){
  n.backing-=dt;n.gear=-1;
  return {speed:-.28*cap,helm:pilotHelm(o,s,heading)};
 }
 if(localLand(o).length&&v.obstructed&&!clear(o,xy(o,s.length*.6+10),s.beam*.56)){
  if(sail&&Math.abs(o.speed)<.42){o.warp=32;n.gear=0;return {speed:0,helm:0}}
  if(!sail)n.backing=13;
 }
 if(v.sailSpeed){
  const pace=v.sailSpeed*sailFactor(heading,v.wind)*.885;
  speed=Math.min(speed,Math.max(tender?2.5:3.1,pace));
 }
 // Take a logged lateral drift into account. A compass-only heading hold
 // above intentionally receives no automatic correction for current.
 const pace=escortPace(v,d,diff);
 if(pace<1){
  const canMake=reach(v,0,heading,tender);
  const base=Math.min(speed,canMake||speed);
  speed=Math.min(speed,Math.max(tender?1.15:2.8,base*pace));
 }
 const flow=sail&&o.leeway?{x:current.x-Math.sin(o.h)*o.leeway,z:current.z+Math.cos(o.h)*o.leeway}:current;
 const aim=compensate(o,heading,speed,flow);
 const order=setCanvas(v,0,speed,pilotHelm(o,s,aim),tender);order.aim=aim;
 n.gear=Math.max(1,gearFor(order.speed/cap));
 return order;
}
