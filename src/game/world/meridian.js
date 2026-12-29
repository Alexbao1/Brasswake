// One metre grid for the pilot, hydrographer and scenery. A bearing can be
// inferred from two pieces of masonry. No object here is a navigation order.
import {islets} from '../archipelago.js';

export const zeroPoint=Object.freeze({x:39000,z:-18000});
const point=(x,z)=>({x:Math.round(x),z:Math.round(z)});
const radial=(a,r)=>point(zeroPoint.x+r*Math.cos(a),zeroPoint.z+r*Math.sin(a));

// Chainage increases seaward, along the fallen road. Leave deep, navigable
// breaks *between* foundations. There is no collider under a drawn wash.
export function onDyke(d,s,lateral=0){
 return point(d.root.x+d.ux*s-d.uz*lateral,d.root.z+d.uz*s+d.ux*lateral);
}
function road(id,root,head,width,ends){
 const dx=head.x-root.x,dz=head.z-root.z,length=Math.hypot(dx,dz);
 const d={id,root,head,length,ux:dx/length,uz:dz/length,width};
 d.spans=ends.map(([start,end],i)=>{
  const a=Math.round(start*length),b=Math.round(end*length);
  const station=(t,w)=>onDyke(d,a+(b-a)*t,width*w);
  const outer=i===ends.length-1;
  // The surviving, straight side is a retaining wall. On the other side
  // the banks of displaced stone bulge around the surviving bridge seats.
  const points=[station(0,-.53),station(.08,-.87),station(.52,-.87),
   station(.58,-.59),station(.63,-.87),station(.92,-.87)];
  if(outer)points.push(onDyke(d,b-340,-width*1.63),onDyke(d,b+120,-width*1.65),
   onDyke(d,b+286,-width*.85),onDyke(d,b+286,width*.88),onDyke(d,b+132,width*1.61),onDyke(d,b-325,width*1.62));
  else points.push(station(1,-.37),station(.985,.63));
  points.push(station(.85,1.07),station(.68,.67),station(.43,1.17),station(.29,.79),
   station(.23,1.25),station(.07,1.04),station(0,.47));
  return {a,b,points};
 });
 return d;
}
// Surviving works, not compass ticks. Their azimuths are deliberately
// unequal. The sail coast also has a lonely bell frame on an existing rock.
export const relayRock=islets[1];
export const causeways=[
 road('sail',point(-26790,41364),point(-12170,28172),194,[[.07,.29],[.41,.66],[.84,1]]),
 road('forge',point(21000,-84000),point(24600,-70800),224,[[.08,.35],[.51,.64],[.78,1]]),
 // The middle breach is the approach from both lights of 折光岬.
 road('sky',point(135000,-66000),point(115000,-56000),175,[[.055,.205],[.27,.416],[.752,1]]),
 road('whale',point(104000,60000),point(84000,36000),204,[[.06,.21],[.32,.53],[.75,.83],[.92,1]])
];

// The former high ground is small enough to sail all the way around.
// Each quay faces a different opening. The open sectors are the missing
// streets, not decorative gaps in an otherwise solid island.
export const innerRise=[765,905,876,712,752,849,720,774,885,742,790,884,838,690,801,863]
 .map((r,i)=>radial((i+.32)*Math.PI/8,r));
const axes=causeways.map(d=>Math.atan2(-d.uz,-d.ux)).sort((a,b)=>a-b);
export const wards=axes.map((from,i)=>{
 const to=axes[i+1]??axes[0]+2*Math.PI;
 const a=from+.19,b=to-.225,n=Math.ceil((b-a)*5),points=[];
 for(let j=0;j<=n;j++){
  const t=j/n;
  points.push(radial(a+(b-a)*t,2650+183*Math.sin(i*7+j*1.74)+253*Math.sin(t*Math.PI)));
 }
 for(let j=n;j>=0;j--){
  const t=j/n;
  points.push(radial(a+(b-a)*t,2110+86*Math.cos(j*2.47+i*4)-(j===2?288:0)));
 }
 return {points,seat:radial((a+b)*.5,2420),angle:(a+b)*.5};
});

export const meridianBanks=[
 ...wards.map((w,i)=>({name:'弧岸'+i,kind:'reef',province:'ring',form:'ward',capes:w.points,ward:w})),
 ...causeways.flatMap(d=>d.spans.map((s,i)=>({
  name:d.id+'-'+i,kind:'reef',province:d.id,form:'dyke',capes:s.points,road:d,span:s
 })))
];
