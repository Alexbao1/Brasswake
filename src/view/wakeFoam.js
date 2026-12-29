import {clamp,smooth} from '../math.js';

// The short, high-resolution patch stays at the helm. The broad wave
// field is world aligned and covers the whole return view at every zoom.
export const washSpan=(focal,harbor)=>clamp(focal*2.94,harbor?170:336,4200);

// Spray shed along the transom and narrow, broken eddies only. The wider
// pressure field and old bubbles remain in WakeWater at both qualities.
// All coordinates use the actual historic stern, including in reverse.
export function sternFoam(c,s,t,scale,detail){
 const {wake:head,trail,length:L,beam:B}=s;
 if(!head||trail.length===0)return;
 const stern=-.432*L,minWidth=.8/scale;
 const wheel=s.model.userData.drive==='paddle';
 let prev=head;
 for(let i=trail.length-1;i>=0;i--){
  const a=trail[i];
  if(prev.t===a.t)continue;
  if(prev.first){prev=a;continue}
  const old=t-a.t,fresh=t-prev.t,age=(old+fresh)*.5;
  if(age>=11)break;
  const ax=a.x+a.dx*stern,az=a.z+a.dz*stern;
  const bx=prev.x+prev.dx*stern,bz=prev.z+prev.dz*stern;
  const wash=(prev.run+a.run)*.5*(1-smooth((age-1.4)/9.6));
  const drive=(prev.push+a.push)*.5;
  if(wash>.004){
   // Curl each pair back towards the centre as the counter-rotating
   // eddies separate. Their white lips only break over part of a cycle.
   const churn=Math.sqrt(Math.max(0,.5*(prev.pace+a.pace)*age/B));
   const roll=Math.sin(a.t*2.27+age*.73),beat=Math.sin(a.t*4.18-.94*age);
   const power=wheel?drive:0;
   const lip=wash*(.253+.156*roll+.109*beat+.27*power)*
    (detail||power>.05?1:1-smooth((age-3.7)/2.2));
   if(lip>.016){
    const offset=(p,dt)=>B*(.249+.231*Math.sqrt(p.pace*dt/B)+.105*Math.sin(p.t*1.62+.54*dt)+.22*power);
    const q=offset(a,old),r=offset(prev,fresh);
    c.strokeStyle='#f00';c.lineCap='butt';
    c.lineWidth=Math.max(minWidth,B*(.226+.148*churn+.048*beat));
    c.globalAlpha=clamp(lip);
    c.beginPath();
    c.moveTo(ax-a.dz*q,az+a.dx*q);c.lineTo(bx-prev.dz*r,bz+prev.dx*r);
    c.moveTo(ax+a.dz*q,az-a.dx*q);c.lineTo(bx+prev.dz*r,bz-prev.dx*r);
    c.stroke();
   }
   // A screw race has a narrow core. A paddle steamer puts that
   // work in its side troughs instead; coasting loses shaft texture.
   const shaft=wash*(.047+drive*(wheel?.034:.39))*(1-smooth((age-1.6)/6.6));
   if(shaft>.005&&(detail||drive>.05)){
    c.strokeStyle='#00f';c.lineCap='butt';
    c.lineWidth=Math.max(minWidth,B*(.318+.171*churn+.08*roll));
    c.globalAlpha=shaft;
    c.beginPath();c.moveTo(ax,az);c.lineTo(bx,bz);c.stroke();
   }
  }
  prev=a;
 }
}

// Sample the same crest and the same filtered pitch as the visible stem.
// Projected foam stays on the water mesh; no second, floating water plane.
export function bowLoad(s,surface){
 const h=s.wake,ride=s.ride;
 if(!surface||!ride||!h)return 0;
 const at=s.length*.437;
 const water=surface.height(s.x+h.dx*at,s.z+h.dz*at);
 const rail=ride.y+at*h.dir*Math.sin(ride.pitch)*Math.cos(ride.roll);
 return clamp((water-rail)/Math.max(.48,s.beam*.073),-1,1);
}
