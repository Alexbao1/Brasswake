// Design pixels. x from the centreline (+starboard), y above the sill.
// The physical cockpit and the live glass use exactly the same mounting plan.
import {HULLS} from './hulls.js';
import {driveOf} from './propulsion.js';
const plans={
 // Axle, compass, helm gauge, power gauge, port, starboard, more, less.
 // Reserve y=2..33 for each 240 px status plate, and y=174..210 for
 // independent shafts. The twin axle shares the gap between both rows.
 kite:[[-60,109,72],[75,106,49],[-257,112],[250,106],[-340,93],[-174,94],[333,97],[165,100]],
 swift:[[0,99,71],[151,116,47],[-195,111],[251,99],[-281,83],[-110,78],[330,137],[330,61]],
 freight:[[47,110,73],[-84,117,47],[244,113],[-251,107],[160,90],[328,90],[-333,145],[-333,70]],
 winch:[[-37,110,73],[-258,128,48],[-172,80],[173,90],[-331,78],[72,72],[256,145],[256,71]],
 paddle:[[0,100,71],[215,124,46],[-201,127],[119,81],[-111,76],[320,95],[-303,145],[-303,69]],
 twin:[[60,104,67],[-80,109,49],[257,96],[-236,98],[172,77],[340,110],[-321,135],[-321,61]],
 screw:[[0,103,74],[-233,122,48],[-137,86],[199,115],[-318,91],[113,79],[286,146],[286,71]],
 living:[[0,107,72],[266,87,47],[-174,133],[171,124],[-263,75],[-107,71],[333,147],[107,71]],
 vector:[[-65,110,73],[69,118,48],[-254,95],[252,94],[-337,136],[-173,71],[335,135],[163,71]]
};
export const plansFor=Object.keys(plans);
export function helmPlan(ship,drive=driveOf(ship,HULLS[ship.type])){
 const frame=HULLS[ship.type]?.frame||ship.type;
 const family=drive==='sail'?(Object.hasOwn(plans,frame)?frame:'kite'):(Object.hasOwn(plans,drive)?drive:'screw');
 const [wheel,rose,helm,power,A,D,W,S]=plans[family];
 const disc=(at,r=34)=>[...at,r];
 return {family,frame,drive,stations:{wheel:[...wheel],rose:[...rose],helm:disc(helm,43),power:disc(power,43),
  A:disc(A),D:disc(D),W:disc(W),S:disc(S)}};
}
