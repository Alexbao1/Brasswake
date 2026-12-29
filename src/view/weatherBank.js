import * as T from 'three';
import {TAU,clamp,smooth,rng,mod} from '../math.js';

// Three overlapping, world-anchored volumes. Shifting the camera through
// a shower must reveal other drops, rather than drag the veil with it.
// Drift wraps at 336 m (a multiple of 24, 56 and 112). Each individual
// fall and lateral oscillation closes after an integral number of cycles.
const maxDrops=5400;
const rainVertex=`
 attribute vec4 seed,drop;
 uniform vec3 drift,fall;
 uniform float pulse;
 uniform float rainAmount;
 varying vec2 uvDrop;
 varying float opacity;
 void main(){
  float layer=seed.w<.30?0.:(seed.w<.71?1.:2.);
  float side=layer<.5?24.:(layer<1.5?56.:112.);
  float height=.81*side;
  float size=.09+.91*drop.x*drop.x;
  float wraps=floor((7.2+12.3*size+1.7*drop.z)*256./height+.5);
  float spin=49.+floor(drop.y*77.);
  float oscillation=6.2831853*(spin*drift.y/256.+seed.z);
  vec2 sway=vec2(sin(oscillation),cos(oscillation))*(.23+.56*(1.-size));
  vec3 cell;
  cell.xz=fract(seed.xz+(drift.xz+sway)/side)-.5;
  cell.y=fract(seed.y-(cameraPosition.y/height+drift.y*(wraps/256.)))-.5;
  vec3 local=cell*vec3(side,height,side);
  vec3 eye=mat3(viewMatrix)*local;
  float depth=-eye.z;
  float wet=smoothstep(-.15,1.8,cameraPosition.y+local.y);
  float edge=1.-smoothstep(.325,.499,length(cell));
  float close=smoothstep(1.85,4.8,depth);
  // Dense curtains and clear patches drift past the deck. Weak rain
  // retires fine spray first, instead of dimming a uniform set of lines.
  float clump=.5+.22*sin(18.84956*seed.x+12.56637*seed.z+drift.y*.171806)
                 +.18*cos(43.98230*seed.z-25.13274*seed.x+drift.y*.319068);
  float count=smoothstep(-.12,.18,pulse+.32*(clump-.5)-drop.w);
  opacity=rainAmount*wet*edge*close*count*(.18+.45*size+.09*drop.y)*(1.-.16*layer);
  if(opacity<.002){
   gl_Position=vec4(0.,0.,2.,1.);uvDrop=vec2(0.);return;
  }
  vec3 wind=fall;
  wind.xz+=vec2(sway.y,-sway.x)*(.02454369*spin);
  wind.y=-wraps*height/256.;
  vec3 velocity=mat3(viewMatrix)*wind;
  vec2 dir=velocity.xy+eye.xy*(velocity.z/depth);
  vec2 normal=vec2(-dir.y,dir.x)*inversesqrt(max(.001,dot(dir,dir)));
  float shutter=.0044+.0098*size+.0049*drop.z;
  eye+=velocity*position.y*min(shutter,depth*.00196);
  eye.xy+=normal*position.x*(.0025+.0046*size+(.00098+.00053*drop.y)*depth);
  uvDrop=position.xy;
  gl_Position=projectionMatrix*vec4(eye,1.);
 }
`;
const rainFragment=`
 uniform float night;
 varying vec2 uvDrop;
 varying float opacity;
 void main(){
  float soft=1.-smoothstep(.0,1.,abs(uvDrop.x));
  float trail=smoothstep(-1.,.44,uvDrop.y)*(1.-smoothstep(.58,1.,uvDrop.y));
  trail*=.64+.55*smoothstep(.08,.74,uvDrop.y);
  gl_FragColor=vec4(mix(vec3(.68,.84,.97),vec3(.22,.37,.58),night),opacity*soft*trail);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
function rainVolume(scene,night){
 const geometry=new T.InstancedBufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 geometry.setIndex([0,1,2,1,3,2]);
 const sample=rng(36781);
 const seeds=Float32Array.from({length:maxDrops*4},()=>sample());
 geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
 const variation=Float32Array.from({length:maxDrops*4},()=>sample());
 geometry.setAttribute('drop',new T.InstancedBufferAttribute(variation,4));
 const uniforms={night,drift:{value:new T.Vector3()},fall:{value:new T.Vector3()},rainAmount:{value:0},pulse:{value:0}};
 const material=new T.ShaderMaterial({uniforms,vertexShader:rainVertex,fragmentShader:rainFragment,
  transparent:true,forceSinglePass:true,depthWrite:false,side:T.DoubleSide});
 const mesh=new T.Mesh(geometry,material);
 mesh.name='Wind-driven rain';mesh.frustumCulled=false;mesh.renderOrder=-30;
 mesh.visible=false;mesh.raycast=()=>{};
 scene.add(mesh);
 return mesh;
}

export class WeatherBank{
 constructor(scene,u){
  // Arc: bearing vector, half-angle, visibility. Profile: rain or mist,
  // local precipitation, cloud cover, height. No stored campaign references.
  this.arc=(u.weatherArc={value:new T.Vector4()}).value;
  this.shape=(u.weatherShape={value:new T.Vector4()}).value;
  this.flow=(u.weatherFlow={value:new T.Vector4()}).value;
  this.slide=(u.weatherSlide={value:new T.Vector2()}).value;
  this.shade=(u.weatherShade={value:new T.Vector4()}).value;
  this.anchor=new T.Vector2(NaN,NaN);
  this.origin=(u.weatherOrigin={value:new T.Vector3()}).value;
  this.bolt=(u.weatherBolt={value:new T.Vector4()}).value;
  this.strike=0;this.strikeRange=0;this.reducedMotion=false;
  this.rain=rainVolume(scene,u.night);
  this.travel=new T.Vector2();
  this.clear();
 }
 clear(){
  this.arc.set(1,0,0,0);this.shape.set(0,0,0,1);
  this.flow.set(0,0,0,0);this.slide.set(0,0);this.shade.set(0,1,0,0);
  this.last=null;this.depth=0;this.approach=0;
  this.origin.set(0,0,0);this.anchor.set(NaN,NaN);
  this.bolt.set(1,0,0,0);this.wait=4.6;this.flashAge=1;
  this.rain.visible=false;
 }
 read(bank,mode){
  if(!bank||(bank.kind!=='wind'&&bank.kind!=='fog')||
     !Number.isFinite(bank.range)||!Number.isFinite(bank.bearing)||!Number.isFinite(bank.spread)||
     bank.spread<=0||bank.range>=5000){
   if(this.arc.w)this.clear();
   return false;
  }
  const storm=bank.kind==='wind',a=bank.bearing,spread=clamp(bank.spread,.012,Math.PI);
  const wind=Number.isFinite(bank.wind)?bank.wind:a;
  const range=Math.max(0,bank.range);
  const visible=1-smooth((range-3890)/1110);
  const near=1/(1+range/1150);
  const inside=mode===(storm?'squall':'mist');
  // Pressure starts climbing on the *clear* side of the front. Let the
  // light and waves follow it continuously. Drops, spray and obscuration
  // only start past the chart boundary and take a few ship lengths to fill.
  const pressure=Number.isFinite(bank.strength)?clamp(bank.strength,0,inside?1:.5):+inside;
  const depth=visible*pressure*pressure;
  const local=inside?pressure*smooth(-bank.range/92):0;
  const h=storm?Math.atan2(968,range+995):Math.atan2(175,range+715);
  this.seaTime=Number.isFinite(bank.time)?bank.time:0;
  this.depth=depth;
  this.approach=visible*near*near;
  this.arc.set(Math.cos(a),Math.sin(a),spread,visible);
  this.shape.set(storm?1:0,local,depth,h);
  this.flow.x=Math.cos(wind);this.flow.y=Math.sin(wind);
  this.shade.set(Math.cos(spread),Math.cos(spread*.68),range,visible*(1-depth));
  if(!storm||!inside)this.rain.visible=false;
  return true;
 }
 advance(time,camera,quality,show,elapsed){
  if(!this.arc.w)return;
  const {shape,flow,rain,seaTime}=this,uniforms=rain.material.uniforms;
  const reset=this.last==null||seaTime<this.previous||time<this.last;
  const dt=reset?0:Number.isFinite(elapsed)?Math.max(0,elapsed):clamp(Math.min(time-this.last,seaTime-this.previous),0,.066);
  this.last=time;this.previous=seaTime;
  if(Number.isFinite(this.anchor.x)&&Number.isFinite(this.anchor.y))this.origin.set(this.anchor.x,this.anchor.y,1);
  else this.origin.set(0,0,0);
  // One broad intra-cloud pulse. Pause, reloading and accelerated watches
  // cannot queue strikes or turn the pulse into a repeating strobe.
  if(reset||this.reducedMotion||!shape.x||this.depth<.24){
   this.wait=4.6;this.flashAge=1;this.bolt.z=0;
  }else{
   this.wait-=dt;this.flashAge+=dt;
   if(this.wait<=0){
    const hash=Math.sin((++this.strike)*73.17);
    const h=Math.atan2(this.arc.y,this.arc.x)+hash*Math.min(.65,this.arc.z*.59);
    this.strikeRange=Math.round(Math.max(0,this.shade.z)+510+290*hash);
    this.bolt.set(Math.cos(h),Math.sin(h),0,hash);
    this.wait=13.8+hash*4.1;this.flashAge=0;
   }
   this.bolt.z=smooth(this.flashAge/.074)*(1-smooth((this.flashAge-.074)/.49))*this.depth;
  }
  if(reset){
   flow.z=0;flow.w=0;this.slide.set(0,0);
   this.travel.set(0,0);
   this.rainTime=mod(seaTime,256);
   uniforms.drift.value.set(0,this.rainTime,0);
  }
  // The live watch supplies a continuous step, including fractional
  // battle ticks. A paused camera only changes the point of observation.
  // Integrate the travel of the texture instead of multiplying the
  // entire elapsed watch by a changing heading at a wind shift.
  const sideways=this.arc.x*flow.y-this.arc.y*flow.x;
  flow.z=(flow.z-dt*(sideways*.0041+.0009))%1;
  this.slide.x=(this.slide.x+flow.x*dt*.0041)%1;
  this.slide.y=(this.slide.y+flow.y*dt*.0041)%1;
  this.rainTime=(this.rainTime+dt)%256;
  flow.w=this.rainTime;
  const wet=shape.x*shape.y;
  const {x,y,z}=camera.position;
  const lift=1-.69*smooth((y-27)/153);
  rain.visible=!!show&&wet>.001&&y<1200;
  // Brief gusts bend groups of drops together. A faint curtain remains
  // at sailing zoom; rain fades instead of disappearing at one height.
  const a=this.rainTime*TAU/256;
  const g=.50+.27*Math.sin(31*a)+.14*Math.sin(63*a+.55)+.09*Math.sin(139*a+2.7);
  const speed=(3.6+wet*5.7)*(.64+.72*g);
  const across=1.92*Math.sin(23*a+.9)+.77*Math.cos(77*a);
  const vx=flow.x*speed-flow.y*across,vz=flow.y*speed+flow.x*across;
  this.travel.x=mod(this.travel.x+dt*vx,336);this.travel.y=mod(this.travel.y+dt*vz,336);
  // A trip to the chart view hides the nearby drops, not their motion.
  if(!rain.visible)return;
  uniforms.drift.value.set(mod(this.travel.x-x,336),this.rainTime,mod(this.travel.y-z,336));
  uniforms.fall.value.set(vx,-1,vz);
  uniforms.pulse.value=.29+.48*wet+.47*(g-.22);
  uniforms.rainAmount.value=Math.sqrt(wet)*(.66+.55*g)*lift*(1-smooth((y-620)/580))*(quality===0?1.16:1);
  rain.geometry.instanceCount=quality===0?2900:quality===1?4100:maxDrops;
 }
}
