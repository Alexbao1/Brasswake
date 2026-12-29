// Optical stages only. The harbour master and the survey still decide
// whether the crew can identify a destination and actually take a pilot.
import {BufferGeometry,Float32BufferAttribute,Points,ShaderMaterial,Vector2} from 'three';
import {smooth,dist} from '../math.js';
import {berths,localPoint,globalPoint} from '../game/archipelago.js';
import {clear} from '../game/pilotage.js';
import {pierDeck} from './harbourWorks.js';

const mist=w=>w==='mist'||w==='fog';
const bad=w=>mist(w)||w==='wind'||w==='squall';
export const islandReach=w=>mist(w)?1380:bad(w)?2030:3080;
const ramp=(value,start,end)=>smooth((start-value)/(start-end));
export function portAppearance(land,p,w){
 const d=dist(berths[land.port],p),wet=bad(w),local=localPoint(land,p);
 // Measure to the closest actual headland, not to the abstract centre
 // of the port. A captain approaching the back of the island needs to
 // see a shoal before the leading lamps or the pier are in view.
 let edge=Infinity;
 for(const q of land.parts)edge=Math.min(edge,dist(local,q)-q.r);
 const cliff=ramp(edge,wet?835:1280,wet?560:845);
 const lampReach=mist(w)?1040:wet?1280:2920;
 const glow=ramp(d,lampReach,wet?740:2070)*ramp(d,wet?230:345,wet?470:755);
 const lamp=side=>{
  if(!glow||local.z<=land.r+54+.12*Math.abs(local.x-side*65))return 0;
  // Stop the sight ray just outside the piles that support the lights.
  const lip=globalPoint(land,side*65,land.r+56);
  return clear(p,lip,0)?glow:0;
 };
 const outline=wet?0:.075*ramp(d,2550,1660);
 const shore=Math.max(cliff,outline+(1-outline)*ramp(d,wet?683:1640,wet?460:1110));
 const town=ramp(d,wet?650:1550,wet?400:1040);
 return {distance:d,edge,shore,town,red:lamp(-1),green:lamp(1)};
}

// A separate transparent skin for the distant relief. No changes to the
// fleet or the close town's shared shader, textures or shadow settings.
export function mistSkin(basis){
 if(!basis?.isMaterial)return basis;
 const copy=basis.clone();
 copy.onBeforeCompile=basis.onBeforeCompile;
 copy.customProgramCacheKey=()=>basis.customProgramCacheKey()+'-landfall';
 copy.transparent=true;copy.forceSinglePass=true;
 return copy;
}

// Align the two optical glows to harbourWorks.apron's actual glass.
// Points remain depth tested, cast no shadows and are never pick targets.
export function portGlows(land){
 const g=new BufferGeometry(),y=pierDeck+4.44,z=land.r+41;
 g.setAttribute('position',new Float32BufferAttribute([-65,y,z,65,y,z],3));
 g.setAttribute('flank',new Float32BufferAttribute([0,1],1));
 g.computeBoundingSphere();g.boundingSphere.radius+=26;
 const power=new Vector2();
 const material=new ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{power:{value:power}},
  vertexShader:`
   uniform vec2 power;
   attribute float flank;
   varying float gain;
   varying vec3 lens;
   void main(){
    gain=mix(power.x,power.y,flank);
    lens=mix(vec3(2.95,.29,.065),vec3(.12,2.3,1.17),flank);
    vec4 v=modelViewMatrix*vec4(position,1.);
    if(!(gain>.001 && v.z< -1.)){
     gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);return;
    }
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(10.+4200.*projectionMatrix[1][1]/max(-v.z,1.),11.,32.);
   }`,
  fragmentShader:`
   varying float gain;
   varying vec3 lens;
   void main(){
    float r=length(gl_PointCoord-.5)*2.;
    if(!(r<1.))discard;
    float core=1.-smoothstep(.06,.29,r);
    float veil=.43*exp(-4.8*r*r)*(1.-smoothstep(.72,1.,r));
    gl_FragColor=vec4(lens+vec3(.72*core),clamp(gain*(core+veil),0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const lights=new Points(g,material);
 lights.name='Harbour leading lights';lights.raycast=()=>{};lights.visible=false;
 lights.userData.show=({red,green})=>{
  power.set(red,green);
  lights.visible=red>.001||green>.001;
 };
 return lights;
}
