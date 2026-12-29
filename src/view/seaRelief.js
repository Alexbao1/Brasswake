import {smooth} from '../math.js';

// Wavelength (m), open water boost, first and last taper distance (m)
// and wind gain. All radii are relative to the sea patch. At 1 km there
// are still at least seven base-grid samples across the longest swell.
export const bands=[
 [151, .076,1680,3290,.036],
 [94,  .134,1220,2350,.16],
 [59,  .37, 815,1560,.36],
 [32,  .59, 433, 934,.58],
 [17,  .62, 221, 508,.61],
 [10.9,1.02,131, 315,.55],
 [6.8, 1.55, 66, 185,.38],
 [4.65,1.41, 64, 122,.26]
];
// Keep the previous lee spectrum at docks and close to the shoreline.
export function exposure(shore,harbor,rough){
 return harbor?0:(1-smooth((shore-.12)/.56))*(1-.50*rough);
}
export const shape=exposed=>.105+.067*exposed;
export function relief(i,d,open){
 const b=bands[i];
 if(d>=b[3])return 0;
 const gain=(i<6?1:0)+b[1]*open;
 return d<=b[2]?gain:gain*(1-smooth((d-b[2])/(b[3]-b[2])));
}
const vector=(first,col)=>'vec4('+bands.slice(first,first+4).map(b=>b[col].toFixed(4)).join(',')+')';
const mask=i=>'1.-smoothstep('+vector(i,2)+','+vector(i,3)+',vec4(d))';
export const reliefGLSL=`
 uniform float inHarbor;
 uniform vec2 windX,windZ,windPhase,windHeight;
 varying vec4 waveFace;
 varying vec4 swellMask;
 varying vec2 seaMask;
 float exposedSea(float shore){
  return (1.-inHarbor)*(1.-smoothstep(.12,.68,shore))*(1.-.50*rough);
 }
 float crestShape(float openWater){return .105+.067*openWater;}
 vec4 longMask(float d){return ${mask(0)};}
 vec4 shortMask(float d){return ${mask(4)};}
 vec4 longPower(float openWater){return 1.+openWater*${vector(0,1)};}
 vec4 shortPower(float openWater){return vec4(1.,1.,0.,0.)+openWater*${vector(4,1)};}
`;
