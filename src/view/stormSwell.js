import {smooth} from '../math.js';

// Preserve the local wind, clocks and phases. Move energy out of the
// sub-17 m chatter and into the 151 / 94 / 59 / 32 m gravity waves which can
// lift a bow and still pass under the keel. No change in the basin.
const gains=[.30,.30,.265,.29,-.115,-.20,-.265,-.30];
const sharper=.032;
export function stormExposure(shore,harbor,rough){
 return !harbor&&rough>.055&&shore<.775?
  smooth((rough-.055)/.885)*(1-smooth((shore-.22)/.555)):0;
}
// As the triangle spacing grows from 3 to 10 m, stop adding unresolved
// steepness (the second harmonic of the 32 m band has only 16 m to a
// cycle). Do not filter either of the two waves lifting the whole hull.
export const stormFilter=(d,power)=>power&&d>240?smooth((d-240)/544):0;
export const stormPower=(band,power,filter)=>1+gains[band]*power*(band===3?1-.85*filter:band===2?1-.57*filter:1);
export const stormEdge=(power,filter)=>sharper*power*(1-.86*filter);

// Use the same factors at each mesh vertex, each pressure station of
// the hull and each waterline probe. The base spectrum stays immutable.
const vector=i=>'vec4('+gains.slice(i,i+4).join(',')+')';
export const stormFieldGLSL=`
 float stormExposure(float shore){
  return (1.-inHarbor)*smoothstep(.055,.94,rough)*(1.-smoothstep(.22,.775,shore));
 }
`;
export const stormHeightGLSL=`
   if(rough>.055){
    float gust=stormExposure(shoaling);
    float taper=smoothstep(240.,784.,d);
    low*=1.+gust*${vector(0)}*(1.-taper*vec4(0.,0.,.57,.85));
    high*=1.+gust*${vector(4)};
    sharp+=${sharper}*gust*(1.-.86*taper);
   }
`;
