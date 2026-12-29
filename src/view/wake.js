import {clamp,smooth} from '../math.js';
import {bowLoad,sternFoam} from './wakeFoam.js';
import {TRAIL_LIFE,TRAIL_SAMPLES} from './wakeWater.js';

// Record the disturbance where the hull actually passed. Never advect old
// white water with the current ship, or reconnect it after a jump or a dive.
export function recordWake(s,t,jump,harbor){
 const {model,trail,speed,length:L,beam:B}=s;
 const elapsed=s.waterAt!=null?t-s.waterAt:0;
 const pace=Math.abs(speed);
 const advance=elapsed>0&&elapsed<=8.001&&jump<=(Math.max(pace,s.wake?.pace||0)+3)*elapsed*1.34;
 if(harbor||!model.visible||model.position.y<-9||s.v?.moored||s.wake&&jump>L*.24&&!advance||
   !Number.isFinite(t)||elapsed<0||elapsed>8.001||!Number.isFinite(pace)){
  trail.length=0;s.wake=null;s.waterAt=null;
  return;
 }
 // A wake hangs in the water. A uniform stream carries its old foam,
 // independent of subsequent turns. The hull's ground track is never
 // presented to the skipper as a water-relative bearing.
 if(s.waterAt===t)return;
 const water=s.v?.water;
 let expired=0;
 while(expired<trail.length&&t-trail[expired].t>TRAIL_LIFE)expired++;
 if(expired)trail.splice(0,expired);
 if(s.wake&&t-s.wake.t>TRAIL_LIFE)s.wake=null;
 if(water&&elapsed>0&&(water.x||water.z)){
  const x=water.x*elapsed,z=water.z*elapsed;
  for(const q of trail){q.x+=x;q.z+=z}
  if(s.wake){s.wake.x+=x;s.wake.z+=z}
 }
 s.waterAt=t;
 const dir=speed<0?-1:1;
 const last=s.wake;
 // Seal the end of this run where it was emitted. A later start (or
 // going astern) must not draw across the length of the stationary ship.
 const split=last&&(last.idle||dir!==last.dir);
 if(last&&!last.idle&&(pace<.48||split)){
  if(trail.at(-1)?.t!==last.t)trail.push({...last});
  last.idle=true;
  if(trail.length>TRAIL_SAMPLES)trail.shift();
 }
 if(pace<.48)return;
 const prev=trail.at(-1);
 const pt=s.wake??={};
 pt.first=!!split||!prev;pt.idle=false;
 pt.x=s.x;pt.z=s.z;pt.dir=dir;pt.t=t;
 pt.dx=dir*Math.cos(s.h);pt.dz=dir*Math.sin(s.h);
 pt.pace=pace;
 // Pressure waves depend on water speed. A propeller race also needs
 // torque. Hull displacement still entrains water under sail.
 pt.run=smooth((pace-.45)/(.69*Math.sqrt(L)+5.62));
 const rig=s.runningRig,drive=model.userData.drive;
 pt.push=drive==='sail'||drive==='living'?0:clamp(rig?.load??Math.abs(rig?.shaft??speed)/10);
 pt.bias=pt.push?clamp((Math.abs(rig?.starboard||0)-Math.abs(rig?.port||0))/12,-1,1):0;
 if(prev&&!split){
  const ds=Math.hypot(pt.x-prev.x,pt.z-prev.z),elapsed=t-prev.t;
  if(ds>L*.55&&!advance||ds>B*.27+Math.max(prev.pace,pace)*elapsed*3.2){trail.length=0;pt.first=true}
  else if(elapsed<.265||ds<B*.115)return;
  else if(elapsed>.54){
   // A compressed frame may cross several stations. Restore the bend
   // between the measured headings, even on a crossing of +/- pi.
   const n=Math.min(24,Math.ceil(elapsed/.38));
   const start=Math.atan2(prev.dz,prev.dx);
   const turn=Math.atan2(prev.dx*pt.dz-prev.dz*pt.dx,prev.dx*pt.dx+prev.dz*pt.dz);
   const bend=Math.tan(clamp(turn,-1.5,1.5)*.25)*2;
   for(let i=1;i<n;i++){
    const f=i/n,mid={...pt},rise=f*(1-f)*bend;
    for(const k of ['pace','push','bias','run','t'])mid[k]=prev[k]+(pt[k]-prev[k])*f;
    mid.x=prev.x+(pt.x-prev.x)*f+(pt.z-prev.z)*rise;
    mid.z=prev.z+(pt.z-prev.z)*f-(pt.x-prev.x)*rise;
    mid.dx=Math.cos(start+turn*f);mid.dz=Math.sin(start+turn*f);
    trail.push(mid);
   }
  }
 }
 trail.push({...pt});
 if(trail.length>TRAIL_SAMPLES)trail.splice(0,trail.length-TRAIL_SAMPLES);
}

function stroke(c,w,alpha){
 if(alpha<.003)return;
 c.globalAlpha=clamp(alpha);c.lineWidth=w;c.stroke();
}

// Draw paired short, directional prop washes. They remain local if the ship
// pivots in place, so turning without headway cannot lay a straight wake.
function stir(c,s,rig,t){
 const {length:L,beam:B}=s,drive=s.model.userData.drive;
 if(drive!=='twin'&&drive!=='paddle'&&drive!=='vector')return;
 const wheel=drive==='paddle',jets=drive==='vector';
 for(let f=-1;f<=1;f+=2){
  const signed=jets?rig.transverse+f*rig.pivot:(f===1?rig.starboard:rig.port)/6;
  const p=clamp(Math.abs(signed));
  if(p<.036)continue;
  const x=jets?L*.309*f:wheel?.012*L:-.457*L;
  const z=jets?-Math.sign(signed)*B*.46:f*B*(wheel?.669:.243);
  const dx=jets?0:-Math.sign(signed)*B*(.38+.61*p);
  const dz=jets?-Math.sign(signed)*B*(.38+.64*p):f*B*(signed>0?.116:.426);
  c.beginPath();c.moveTo(x,z);
  c.quadraticCurveTo(x+dx*.52+B*.031*Math.cos(3.3*t),z+dz*.31+B*.051*Math.sin(4.1*t),x+dx,z+dz);
  stroke(c,B*.365,.118*p);stroke(c,B*.162,.188*p);
 }
}

export function paintWake(c,s,t,scale,surface=null,fine=true){
 const {length:L,beam:B,runningRig:rig}=s;
 const head=s.wake;
 const p=head?.t===t&&!head.idle?head.run:0;
 if(!p&&!head&&!rig?.pivot&&!rig?.transverse)return;
 const detail=fine&&B*scale>3.7;
 c.save();
 c.strokeStyle='#f00';
 c.save();c.translate(s.x,s.z);c.rotate(s.h||0);
 if((rig?.pivot||rig?.transverse)&&!s.v?.moored)stir(c,s,rig,t);
 if(p){
  if(head.dir===-1)c.rotate(Math.PI);
  const load=bowLoad(s,surface),curl=.5+.5*load;
  const crest=p*(.79+.34*curl),shoulder=.512+.086*curl;
  // Water splits around the stem and runs down the turn of the bilge.
  // Long low-density wash, short breaking lip, then two eddies converge
  // across the transom. Their width, not the hull's length, follows beam.
  for(let f=-1;f<=1;f+=2){
   const b=f*B;
   c.strokeStyle='#4600ff';
   c.beginPath();c.moveTo(L*.496,0);
   c.bezierCurveTo(L*.34,b*(shoulder+.18),-.24*L,b*.59,-L*.454,b*.245);
   stroke(c,B*.382,.32*crest);
   c.strokeStyle='#e600ad';
   c.beginPath();c.moveTo(L*(.507+.018*curl),0);
   c.bezierCurveTo(L*.469,b*.236,L*.389,b*shoulder,L*(.24-.09*curl),b*(shoulder+.075));
   stroke(c,B*(.145+.082*curl),.62*crest);
   stroke(c,B*(.31+.15*curl),.168*crest);
   c.strokeStyle='#8000ff';
   c.beginPath();c.moveTo(-.218*L,b*.485);
   c.bezierCurveTo(-.39*L,b*.42,-.445*L,b*.317,-.536*L,b*.074);
   stroke(c,B*.294,.37*p);
   if(s.model.userData.drive==='paddle'&&head.push>.01){
    const work=clamp(head.push+.5*f*head.bias);
    const beat=.5+.5*Math.sin(t*6.7+f);
    c.strokeStyle='#dc00ff';
    c.beginPath();c.moveTo(.033*L,b*.615);
    c.quadraticCurveTo(-.085*L,b*(.82+.12*beat),-.32*L,b*.562);
    stroke(c,B*(.32+.12*beat),work*(.48+.29*beat));
   }
   if(detail&&B*scale>7&&p>.09){
    // The more deeply immersed shoulder throws the broader fan.
    const side=s.ride?clamp(f*Math.sin(s.ride.roll)*3,-.32,.32):0;
    const reach=shoulder+.136+.133*curl+.09*side;
    c.strokeStyle='#ff0042';
    c.beginPath();c.moveTo(.421*L,b*.338);
    c.quadraticCurveTo(.331*L,b*reach,.098*L,b*(reach+.064));
    stroke(c,B*.122,crest*(.118+.186*curl+side*.18));
    const phase=(t*.59+f*.19+1)%1,drift=.37*L*phase;
    c.beginPath();c.moveTo(.36*L-drift,b*(.452+.102*phase));
    c.quadraticCurveTo(.218*L-drift,b*(.578+.16*phase),.082*L-drift,b*(.611+.27*phase));
    stroke(c,B*.127,.237*crest*4*phase*(1-phase));
   }
  }
 }
 c.restore();
 sternFoam(c,s,t,scale,detail);
 c.restore();
}
