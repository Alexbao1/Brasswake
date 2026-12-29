import { clamp, lerp, PI } from '../math.js';

// Curvature and gun-deck spacing in metres. Both the naval architects and the
// simulation use the same half-breadths, gun origins and length of bore.
const PLANS={
 //     rest, bow,   stern, flare, stern fullness, deck rake, side stations
 swift:  [1.08,.099,.048,3.55,.31,.163,[-.297,-.193,.207,.296]],
 freight:[1.75,.084,.062,5.38,.74,.064,[-.292,.156,.263]],
 kite:   [1.46,.124,.061,3.65,.41,.145,[-.298,.282]],
 heron:  [1.39,.091,.054,3.28,.22,.234,[-.302,.31]],
 clipper:[1.42,.082,.053,3.11,.329,.105,[-.302,.272]],
 crown:  [2.15,.118,.078,4.41,.661,.135,[-.306,.292]],
 regent: [2.46,.101,.074,4.84,.711,.179,[-.296,.288]],
 vigil:  [1.38,.078,.055,3.47,.32,.072,[-.323,.263]]
};
export const ADMIRALTY=Object.keys(PLANS);
export function stations(s){
 const [rise,lift,poop,shape,fullness,camber,range]=PLANS[s.frame],L=s.length,B=s.beam;
 const height=s.deck+rise;
 const beam=u=>{
  const d=clamp(2*u,-1,1);
  return B*.5*Math.max(.015,d<0?1-(1-fullness)*(-d)**shape:(1-d**shape)*(1-.22*d*d));
 };
 const sheer=u=>{
  const d=clamp(2*u,-1,1);
  return height+L*(d<0?poop*(-d)**4.29:lift*d**5.35);
 };
 const width=s.rows===3?2.45:s.rows===2?2.39:2.32;
 const root=s.rows===3?1.69:s.rows===2?1.65:s.frame==='swift'?1.528:1.957;
 const throat=s.frame==='heron'?1.397:s.frame==='regent'?1.075:s.frame==='swift'?.88:1;
 const port=(row,i,reach)=>{
  const u=range.length===2?lerp(...range,i/(s.guns/s.rows-1)):range[i];
  const y=sheer(u)-root-row*width;
  const side=beam(u)*(1.041-.018*row)+.217;
  const barrel=.414+reach*throat*(s.barrel===1?1.072:s.barrel===2?.991:.908);
  const pivot=.329;
  return {x:u*L,y,row,lateral:side+barrel,barrel,side,throw:barrel-pivot,pivot};
 };
 return {height,beam,sheer,camber,port,width,root,poop,lift};
}
