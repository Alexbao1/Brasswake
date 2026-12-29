// Visible feeding grounds are fixed to the chart, not to a camera or a
// render frame. Nothing here consumes a campaign random number or timer.
import {TAU,clamp,dist,mod,rng,smooth} from '../math.js';
import {berths,bounds} from '../game/archipelago.js';
import {open} from '../game/pilotage.js';
import {regionAt} from '../game/world/coasts.js';

export const habits={
 fish:{count:21,radius:26,reach:164,speed:9.6,length:1.015},
 dolphin:{count:4,radius:66,reach:315,speed:8.3,length:3.97},
 whale:{count:1,radius:90,reach:630,speed:3.4,length:21}
};
const grounds=[
 {kind:'fish',x:548,z:255,base:76},
 {kind:'dolphin',x:1862,z:122,base:315},
 {kind:'whale',x:5162,z:-2087,base:856}
];
export const cellSize=1820;

function habitat(kind,x,z,base,turn,seed){
 const {count,radius,reach,speed,length}=habits[kind],p={x,z};
 // Bound the whole track including lateral meander, tail, spray and
 // companions. Check only on grid crossings, never on individual frames.
 const margin=radius*1.6+length+30;
 if(x<bounds.left+margin||x>bounds.right-margin||z<bounds.top+margin||z>bounds.bottom-margin||
    berths.some(b=>dist(b,p)<490+margin)||!open(p,margin))return;
 const rand=rng('pelagic:'+seed),fish=kind==='fish';
 const pod=[];
 for(let i=0;i<count;i++){
  const file=fish?Math.floor(i/4):i;
  pod.push({
   length:length*rand(.81,1.11),
   lane:i?(fish?(i%4-1.5)*2.1+rand(-.71,.71):(i%2?1:-1)*rand(4,7)):0,
   lag:fish?file*3.12+rand(-1.16,1.16):i*6.8,
   phase:rand(0,TAU),
   delay:fish?.395*file+rand(-.22,.22):.52*i,
   duration:fish?rand(1.17,1.51):rand(1.36,1.59)
  });
 }
 return {kind,x,z,base,radius,reach,speed,pod,c:Math.cos(turn),s:Math.sin(turn)};
}

export function habitatsAround(cx,cz,day){
 const sites=[];
 for(const {kind,x,z,base} of grounds){
  if(Math.abs(Math.floor(x/cellSize)-cx)>1||Math.abs(Math.floor(z/cellSize)-cz)>1)continue;
  const r=rng('banks:'+day+':'+kind);
  const site=habitat(kind,x,z,day===1?base:r(0,700),day===1?0:r(0,TAU),day+':'+kind);
  if(site)sites.push(site);
 }
 for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++){
  const seed=day+':'+i+':'+j,r=rng('fishery:'+seed);
  if(r()>.72)continue;
  // Even two neighbouring whales must never trade places at the midpoint.
  const x=(i+r(.35,.65))*cellSize,z=(j+r(.35,.65))*cellSize;
  const region=regionAt({x,z}).id;
  const deep=region===0||region===5||region===7;
  const chance=r(),kind=chance<(deep?.19:.076)?'whale':chance<(deep?.55:.41)?'dolphin':'fish';
  if(grounds.some(p=>dist({x,z},p)<Math.max(1040,habits[kind].reach+habits[p.kind].reach+8)))continue;
  const site=habitat(kind,x,z,r(0,700),r(0,TAU),seed);
  if(site)sites.push(site);
 }
 return sites;
}

// Parametric schools stay in loose files. Heading is the tangent to the
// curved ground track. Breaches start at the local wave, then arc and dive.
export function swimPose(site,i,time,out={}){
 const {kind,radius:r,speed,c,s}=site,b=site.pod[i],fish=kind==='fish',whale=kind==='whale';
 const t=time-site.base,a=(t*speed-b.lag)/r,rad=r+b.lane;
 const u=.037*t,v=.051*t;
 const x=rad*Math.cos(a)+.16*r*Math.sin(u),z=.84*rad*Math.sin(a)+.11*r*Math.sin(v);
 const dx=-rad*Math.sin(a)*speed/r+.16*r*.037*Math.cos(u);
 const dz=.84*rad*Math.cos(a)*speed/r+.11*r*.051*Math.cos(v);
 out.x=site.x+c*x-s*z;out.z=site.z+s*x+c*z;
 out.h=Math.atan2(s*dx+c*dz,c*dx-s*dz);
 out.length=b.length;
 out.beat=mod(t*(fish?22:whale?1.32:6.6)+b.phase,TAU);
 out.roll=(fish?.28:.075)*Math.sin(t*(fish?9.6:whale?.57:3.1)+b.phase);
 if(whale){
  // Two breaths, a slow back roll, flukes up, then a long dive.
  const age=mod(t+.65+1.8*Math.sin(t*.043),52);
  const dive=smooth((age-14.8)/6.35)*(1-smooth((age-47)/4));
  const tip=smooth((age-11.18)/4.36)*(1-smooth((age-17)/4.3));
  out.tail=tip;out.age=age;
  out.breath=age<8.1?age:age-8.1;
  out.y=b.length*(-.027-.4*dive+.011*Math.cos(age*.83));
  out.pitch=.039*Math.cos(age*.76)-.56*tip;
  out.roll+=.14*tip;
  out.swing=.082+.077*dive;out.bend=-.24*tip;
  out.impact=-1;
 }else{
  const duration=b.duration;
  const period=fish?4.86:6.28;
  const trigger=t-b.delay+(fish?.51:.67)+.25*Math.sin(.35*t)+.16*Math.sin(.21*t+b.phase);
  const count=Math.floor((trigger+period*.5)/period);
  const age=trigger-count*period;
  // Extended pectoral fins let a fish hold a lower, longer glide.
  const h=duration*duration*(fish?.73:1.17),progress=age/duration;
  const rise=4*h*progress*(1-progress);
  out.y=Math.max(-b.length*.88,rise);
  out.pitch=Math.atan2(4*h*(1-2*progress)/duration,Math.hypot(dx,dz))*smooth(1+rise/b.length);
  out.swing=fish?.17:.13;out.bend=fish?0:-.145*smooth(rise);
  out.impact=age>=duration?age-duration:age;
  out.entering=age>=duration;
  out.breath=-1;
  // Short runs of jumps are separated by submerged turns. Individuals
  // sit out some runs too, so successive passes have different silhouettes.
  const run=mod(count,11);
  if(run===2||run===4||run===7||run===10||run>0&&i!==0&&mod(3*i+run,7)<2){
   out.y=-b.length*.88;out.pitch=0;out.impact=-1;
  }
 }
 return out;
}

// Signed distance to the nearest hull, in the hull's own frame. Birds-eye
// zoom or a bridge transition cannot make an animal pop up inside a ship.
export function clearance(p,ships){
 let safe=1;
 for(const ship of ships.values()){
  if(ship.v?.team===1||ship.model?.visible===false)continue;
  const dx=p.x-ship.x,dz=p.z-ship.z,c=Math.cos(ship.h||0),s=Math.sin(ship.h||0);
  const length=ship.length||0,beam=ship.beam||0;
  const d=Math.hypot(Math.max(0,Math.abs(c*dx+s*dz)-.5*length),c*dz-s*dx)-.5*beam;
  safe=Math.min(safe,smooth((d-.56*p.length-1.4)/(6+.67*p.length)));
  if(!safe)break;
 }
 return clamp(safe);
}
