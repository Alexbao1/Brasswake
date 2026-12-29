import {rigViewport,filterRig} from './rigFilter.js';
import {finishShipShader} from './shipSurface.js';
import {Vector3,Vector4} from 'three';
import {clamp,smooth} from '../math.js';

// One reservoir per sea renderer. The camera console and every ship read it.
const reservoirs=new WeakMap(),shared=new WeakMap();
const washes=new WeakMap();
function washState(base){
 if(!washes.has(base))washes.set(base,{pose:new Vector4(),front:new Vector4(),entry:{value:0},age:10});
 return washes.get(base);
}

// Use this frame's water and hull pose together. Sample the crest
// relative to the pitching foredeck, not absolute height above chart zero.
export function updateDeckWash(view,dt){
 const state=washState(view.material),f=state.front;
 const n=view.hoistVoyage,ship=n&&view.ships.get(n.fleet?.[0]?.id);
 const sea=view.ocean.surface;
 if(!ship||view.deckWash===false||ship.v.disabled||sea?.t==null||view.ocean.bank?.reducedMotion){
  f.w=0;state.age=10;state.ship=null;return;
 }
 if(state.ship!==ship){state.age=10;state.ship=ship;f.w=0}
 const {x,z,h,length,beam,model,s}=ship,c=Math.cos(h),a=Math.sin(h);
 const step=view.ocean.waterDelta?.(dt)??dt;
 if(!(step>0))return;
 state.age+=step;
 const bow=length*.425;
 if(state.age>2.4||state.age<.55){
  const bx=x+c*bow,bz=z+a*bow,r=beam*.29;
  const roll=Math.sin(model.rotation.x),cp=Math.cos(model.rotation.x);
  const port=sea.height(bx+a*r,bz-c*r)-r*roll,star=sea.height(bx-a*r,bz+c*r)+r*roll;
  const lift=Math.max(sea.height(bx,bz),port,star)-model.position.y-bow*Math.sin(model.rotation.z)*cp;
  const run=clamp(Math.abs(ship.speed||0)/10);
  const chop=clamp(sea.rough??sea.windLoad??0);
  const force=smooth((lift/s.deck+.18*run-.32+.095*chop)/.40);
  if(state.age>=.55||force>state.force)state.side=port>star?-1:1;
  if(state.age<.55)state.force=Math.max(state.force,force);
  else if(force>.1){state.age=0;state.force=force}
 }
 state.pose.set(x,z,c,a);
 state.entry.value=state.side||0;
 f.set(length,beam,state.age,state.age<2.4?state.force*smooth(state.age/.18)*(1-smooth((state.age-1.1)/1.3)):0);
}
const foam=[.72,.88,.94];
// Same crest clock as the material. A short fan rises at the cutwater,
// folds inboard, then drops through the rail height. No persistent emitter.
export function bowWashSpray(fx,view){
 const state=washes.get(view.material);
 if(!state?.front.w||state.age>1.2)return;
 const {ship,age,side,force}=state,{model,length:L,beam:B,s}=ship;
 if(!model.visible)return;
 const n=view.quality===0?6:12,c=Math.cos(ship.h),a=Math.sin(ship.h);
 state.pose.set(ship.x,ship.z,c,a);
 const whale=s.frame==='dawn'||s.frame==='leviathan';
 for(let i=0;i<n;i++){
  const u=(age-(i%3)*.093)/(.76+.14*(i%2));
  if(u<=0||u>=1)continue;
  const j=(i*.618)%1,f=i%3?side:-side,arch=4*u*(1-u);
  const along=L*(.479-.122*u-.044*j),across=B*f*((whale?.55:.33)+.16*j-.34*u);
  const x=ship.x+c*along-a*across,z=ship.z+a*along+c*across;
  const deck=model.position.y+along*Math.sin(model.rotation.z)*Math.cos(model.rotation.x)
   -across*Math.sin(model.rotation.x)+s.deck;
  const y=deck-(1-arch)*s.deck*.68+arch*(B*(.12+.31*j)*force+(whale?L*.094:0));
  const w=B*(.11+.16*u+.091*j);
  fx.mist.put(x,y,z,w,w*(1.53-u),f*(.37-u),1,foam,.83*arch*state.front.w);
 }
}

export function wetUniform(base){
 if(!base)return {value:new Vector3()};
 if(!reservoirs.has(base))reservoirs.set(base,{value:new Vector3()});
 return reservoirs.get(base);
}
export function updateWetDeck(base,rain,t,dt){
 const u=wetUniform(base).value;
 const intensity=Math.min(1,Math.max(0,rain||0));
 const seconds=Math.max(0,dt||0);
 const target=Math.sqrt(intensity);
 u.x+=(target-u.x)*(-Math.expm1(-seconds/(target>u.x?3.2:39)));
 if(u.x<.001&&!intensity)u.x=0;
 u.y=intensity;u.z=t;
 return u.x;
}

// A new impact each cycle. Only the glancing side of the ripple catches
// light. Fade both ends of the cycle so relocating the drop is invisible.
export const rainFilm=`
 uniform vec3 wetDeck;
 float dropRing(vec2 p){
  if(wetDeck.y<=0.)return 0.;
  vec2 cell=floor(p);
  float cycle=wetDeck.z*1.65+dot(cell,vec2(.381,.723));
  float phase=fract(cycle);
  vec3 seed=fract(vec3(cell,floor(cycle))*vec3(.1031,.103,.0973));
  seed+=dot(seed,seed.yzx+33.33);
  seed=fract((seed.xxy+seed.yzz)*seed.zyx);
  if(phase>.76)return 0.;
  vec2 d=fract(p)-.25-.5*seed.xy;
  d.y+=d.x*(seed.z-.5)*.68;
  d.y*=1.07+.36*seed.y;
  float radius=(.085+.145*seed.x)*phase;
  float edge=abs(length(d)-radius);
  float arc=smoothstep(-.18,.58,dot(d,seed.yz-.5)*3./(radius+.015));
  float flash=smoothstep(.0,.13,phase)*(1.-smoothstep(.29,.76,phase));
  return (1.-smoothstep(.004,.026,edge))*arc*flash*(.27+.61*seed.z)*wetDeck.y;
 }
`;
const deck=`
 float filmCover=0.,filmPool=0.,filmWave=0.,deckFoam=0.;
 if((wetDeck.x>.0||washFront.w>0.) && (k==32.||k==0.||k==2.||k==6.||k==12.||k==13.||(k==14.&&washFront.w>0.)||k==18.||k==28.)){
  float upward=inverseTransformDirection(normal,viewMatrix).y;
  float level=smoothstep(.82,.994,upward);
  // WOOD and PLANK run along local X. Reuse the grain already sampled by
  // the hull material to break up the edges of longer, low-lying patches.
  bool timber=k==2.||k==13.;
  timber=timber||boards;
  float pores=texture2D(patina,vLocal.xz*vec2(.064,.145)+vLocal.y*.019).b;
  float basin=pores+.18*(tex-.5);
  float coat=(k==14.?0.:wetDeck.x)*(.35+.65*smoothstep(.21,.76,basin));
  filmCover=coat*smoothstep(-.24,.36,upward)*(.35+.65*level);
  float retained=smoothstep(.48,.69,basin+.36*(wetDeck.x-.64));
  filmPool=level*retained*(k==14.?0.:wetDeck.x)*(timber?1.:.26);
  if((timber||k==0.)&&abs(upward)<.48&&wetDeck.x>.16){
   float lane=fract(vLocal.x*.69+vLocal.z*.24+pores*.39);
   float bead=fract(vLocal.y*.41+wetDeck.z*.84+pores*1.73);
   float runnel=(1.-smoothstep(.018,.084,abs(lane-.5)))*smoothstep(.12,.89,bead);
   float runoff=runnel*wetDeck.x*wetDeck.x*smoothstep(.1,.9,vLocal.y);
   filmCover=max(filmCover,runoff);
   filmWave+=.77*runoff;
  }
  if(timber&&level>.1){
   // Thin rivulets fan out from the crown to both rails.
   float drain=abs(vLocal.z)*.52-wetDeck.z*.82+pores*.41;
   float stream=smoothstep(.68,.99,fract(drain))*(1.-smoothstep(.96,1.,fract(drain)));
   filmWave+=stream*filmPool*(.24+.62*wetDeck.y);
  }
  if(washFront.w>0.&&upward>.38){
    vec2 delta=cameraPosition.xz-(vec4(vViewPosition,0.)*viewMatrix).xz-washPose.xy;
    vec2 uv=vec2(dot(delta,washPose.zw),dot(delta,vec2(-washPose.w,washPose.z)))/washFront.xy;
    float age=washFront.z;
    // Wet crests arrive first on the high-water rail. Advect the
    // broken edge sternward, then let the film run off on both sides.
    float runoffAge=max(0.,age-.69);
    vec2 flowUV=vec2((uv.x+.27*age)*washFront.x,
        (uv.y-sign(uv.y)*.38*runoffAge)*washFront.y);
    vec2 froth=.5+.5*sin(vec2(dot(flowUV,vec2(1.67,4.87)),dot(flowUV,vec2(-2.31,2.13)))
        +vec2(7.5*pores+3.*tex,3.2*pores-4.1*tex));
    float edge=uv.x-.47+.29*min(age,1.22)+.065*(pores-.5)+.12*abs(uv.y)
        +.095*washSide*uv.y+.073*(froth.y-.5);
    float wash=smoothstep(.38,.93,upward)*smoothstep(.12,.21,uv.x)*washFront.w*(1.-smoothstep(.38,.61,abs(uv.y)))*(1.-smoothstep(.46,.51,uv.x));
    float drain=abs(uv.y)-.44*max(0.,age-.85)+.13*(pores-.5)+.17*(froth.x-.5);
    float sheet=wash*smoothstep(-.045,.016,edge)*(1.-smoothstep(.1,.42,edge))*smoothstep(-.16,.04,drain);
    filmPool=max(filmPool,sheet);
    filmCover=max(filmCover,sheet);
    float lips=1.-smoothstep(.008,.085,abs(edge));
    float outflow=(1.-smoothstep(.011,.083,abs(drain)))*smoothstep(.0,.2,runoffAge);
    float lace=smoothstep(.21,.78,froth.x*.43+froth.y*.36+pores*.21);
    deckFoam=sheet*clamp((.39+1.19*lace)*(.22+.94*lips+.81*outflow),0.,1.);
    filmWave+=sheet*(.44+1.8*lips+1.13*outflow);
  }
  if(timber&&wetDeck.y>0.){
   vec2 cellUV=vLocal.xz*1.46;
   float closeRain=1.-smoothstep(.04,.17,length(fwidth(cellUV)));
   if(filmPool>.025&&closeRain>0.)filmWave=dropRing(cellUV)*closeRain*filmPool+filmWave;
  }
  roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.19),min(1.,filmCover+.48*filmPool));
  diffuseColor.rgb*=1.-(timber?.39:.23)*filmCover-.16*filmPool;
 }
`;
export function wetMaterial(base,source){
 if(!base?.isMeshStandardMaterial||!source?.isMeshStandardMaterial)return source;
 if(base===source&&shared.has(base))return shared.get(base);
 const mat=base===source?base.clone():source;
 const rigHeight=rigViewport(mat);
 const compile=source.onBeforeCompile,key=source.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'-rain5-finish2';
 mat.onBeforeCompile=(shader,renderer)=>{
  compile.call(source,shader,renderer);
  if(!shader.uniforms.certificate)return;
  shader.uniforms.wetDeck=wetUniform(base);
  const wash=washState(base);
  shader.uniforms.washPose={value:wash.pose};
  shader.uniforms.washFront={value:wash.front};
  shader.uniforms.washSide=wash.entry;
  shader.fragmentShader='uniform vec4 washPose,washFront;uniform float washSide;\n'+rainFilm+shader.fragmentShader
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+deck)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=vec3(.46,.72,.91)*(.19*filmWave+(.105+.27*facing*facing)*filmPool+.042*filmCover*facing);
    outgoingLight=mix(outgoingLight,vec3(.63,.83,.88)*(.29+min(.7,length(outgoingLight))),deckFoam*.77);
    #include <opaque_fragment>`);
  finishShipShader(shader);
  filterRig(shader,rigHeight);
 };
 if(base===source){
  mat.userData.sharedSkin=true;
  shared.set(base,mat);
  base.addEventListener('dispose',()=>{shared.delete(base);mat.dispose()});
 }
 return mat;
}
