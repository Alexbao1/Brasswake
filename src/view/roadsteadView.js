import {BufferGeometry,Color,DynamicDrawUsage,Float32BufferAttribute,Points,ShaderMaterial} from 'three';
import {dist,mod,smooth} from '../math.js';
import {islets} from '../game/archipelago.js';
import {beaconPulse} from '../game/beaconGeometry.js';
import {roadsteads,roadsteadRange,roadsteadVisible} from '../game/world/roadsteads.js';
import {islandReach,mistSkin} from './landfall.js';
import {roadsteadHuts} from './roadsteadHuts.js';

const colours={金:0xffb343,青:0x59edff,白:0xfff5df};
const groups=new Map(roadsteads.map(s=>{
 let end=0;
 const beats=Array.from(s.flashes,c=>{
  const start=end?end+.45:0;
  end=start+(c==='短'?.55:1.35);
  return {start,end};
 });
 return [s.id,{beats,period:end+1.95}];
}));

// Use the same presentation clock as the eight original light stations.
// A change of the convoy's time scale must not turn a code into a strobe.
export function roadsteadPulse(s,t){
 const rock=islets[s.islet];
 if(rock.beacon)return beaconPulse(rock,t);
 const {period,beats}=groups.get(s.id),u=mod(t,period);
 for(const b of beats)if(u>=b.start&&u<b.end)
  return smooth((u-b.start)/.085)*smooth((b.end-u)/.14);
 return 0;
}

// One point pass, no map-sized textures. Start the optical glow at the
// front of the glass, still depth tested against intervening geometry.
function signals(){
 const geometry=new BufferGeometry();
 const p=[],col=[],face=[];
 for(const s of roadsteads){
  p.push(s.lamp.x,s.lamp.y,s.lamp.z);
  col.push(...new Color(colours[s.colour]).toArray());
  face.push(islets[s.islet].beacon?2.32:1.39);
 }
 geometry.setAttribute('position',new Float32BufferAttribute(p,3));
 geometry.setAttribute('ink',new Float32BufferAttribute(col,3));
 geometry.setAttribute('face',new Float32BufferAttribute(face,1));
 geometry.setAttribute('power',new Float32BufferAttribute(new Float32Array(face.length),1).setUsage(DynamicDrawUsage));
 const material=new ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`
   attribute vec3 ink;
   attribute float face,power;
   varying vec3 lightInk;
   varying float gain;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gain=power;lightInk=ink;
    if(!(p.z < -3. && gain>.001)){
     gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);return;
    }
    p.xyz*=1.-face/(-p.z);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(16.+5400.*projectionMatrix[1][1]/(-p.z),16.,52.);
   }`,
  fragmentShader:`
   varying vec3 lightInk;
   varying float gain;
   void main(){
    vec2 q=2.*gl_PointCoord-1.;
    float d=length(q);
    if(!(d<1.))discard;
    float core=1.-smoothstep(.09,.27,d);
    float halo=.53*exp(-5.2*d*d)*(1.-smoothstep(.7,1.,d));
    gl_FragColor=vec4(lightInk+vec3(.29*core),gain*min(1.,core+halo));
    #include <colorspace_fragment>
   }`
 });
 const points=new Points(geometry,material);
 points.name='Island service lamps';
 points.raycast=()=>{};points.visible=false;points.renderOrder=4;
 return points;
}

export class RoadsteadView{
 constructor(view){
  this.view=view;
  this.lights=signals();
  view.scene.add(this.lights);
  this.works=new Map();
 }
 update(n,t,dt,weather=this.view.weather){
  if(!this.lights)return;
  const ship=n?.fleet?.[0],{scene,material}=this.view;
  const energy=this.lights.geometry.attributes.power;
  const w=weather?.kind??weather;
  const reach=Math.min(1950,islandReach(w==='rain'||w==='storm'?'squall':w)*.72);
  let any=false;
  for(const [i,s] of roadsteads.entries()){
   const rock=islets[s.islet];
   const range=ship?dist(ship,s.lamp):Infinity;
   const limit=roadsteadRange(s,weather);
   let power=0;
   if(range<limit&&roadsteadVisible(s,ship,weather)){
    const fade=smooth((limit-range)/(.085*limit));
    power=fade*roadsteadPulse(s,t??0);
    if(power>.001)any=true;
   }
   energy.setX(i,power);
   // The distant flash is deliberately visible before land. Buildings
   // wait until the host island itself has been streamed by the scene.
   let body=this.works.get(s.id);
   const d=ship?dist(ship,rock)-rock.r:Infinity;
   if(d>=reach){
    if(body){
     body.visible=false;
     if(d>reach+550){
      this.release(body);this.works.delete(s.id);
     }
    }
    continue;
   }
   if(!body){
    const host=this.view.islands;
    if(host?.userData?.stream&&!host.children.some(o=>o.name==='Reef '+s.islet))continue;
    const skin=mistSkin(material);
    body=roadsteadHuts(s,skin);
    scene.add(body);this.works.set(s.id,body);
   }
   body.visible=true;
   if(body.material&&body.material!==material)
    body.material.opacity=smooth((reach-d)/(.25*reach));
  }
  this.lights.visible=any;
  if(any)energy.needsUpdate=true;
 }
 release(body){
  body.removeFromParent();body.geometry.dispose();
  if(body.material!==this.view.material)body.material?.dispose();
 }
 dispose(){
  if(!this.lights)return;
  this.lights.removeFromParent();
  this.lights.geometry.dispose();this.lights.material.dispose();this.lights=null;
  for(const m of this.works.values())this.release(m);
  this.works.clear();
 }
}
