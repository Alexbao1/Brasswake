import * as T from 'three';
import {mainlandRange} from '../game/world/coasts.js';
import {noiseTexture} from './forge.js';
import {headmarks,strandlines} from '../game/world/cliffRelief.js';

// Distances are metres. A chalk value of 1 means fired rock; 0 is the other
// continents. 2 / 3 are their near shelves. Fittings use negative codes.
export function coastStone(){
 const stone=noiseTexture(256);
 const frame=id=>{
  const {x,z,nx,nz}=headmarks.find(s=>s.id===id);
  return new T.Vector4(x,z,nx,nz);
 };
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,vertexColors:true,transparent:true,forceSinglePass:true,
  uniforms:{
   eyeSite:{value:frame('eye')},liftSite:{value:frame('lift')},windowSite:{value:frame('window')},
   strata:{value:stone},levels:{value:new T.Vector3(...strandlines)},
   observerXZ:{value:new T.Vector2()},reach:{value:mainlandRange()},haze:{value:new T.Color(0xb9c4c8)},
   keyDir:{value:new T.Vector3(-.46,.78,.38).normalize()},
   keyLight:{value:new T.Color(1,.9,.76)}
  },
  vertexShader:`
   attribute float chalk;
   centroid varying vec3 tint;
   centroid varying vec3 sampleData;
   centroid varying vec2 shoreXZ;
   centroid varying vec3 slope;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 surface=(modelMatrix*vec4(position,1.)).xyz;
    shoreXZ=surface.xz;
    slope=mat3(modelMatrix)*normal;
    float d=length(p.xyz);
    if(!(d>0.001 && d<500000.)){
     gl_Position=vec4(2.,2.,2.,1.);sampleData=vec3(500000.);tint=vec3(0.);return;
    }
    // Preserve the angle from the helmsman's eye. Depth is compressed only
    // beyond the port and sea-furniture ranges, including in the reflection.
    if(d>4000.)p.xyz*=(4000.+9000.*(1.-exp(-min(40.,(d-4000.)/9000.))))/max(1.,d);
    gl_Position=projectionMatrix*p;
    tint=clamp(color,0.,1.);
    sampleData=vec3(d,clamp(surface.y,-60.,4500.),chalk);
   }`,
  fragmentShader:`
   uniform vec3 haze,levels,keyDir,keyLight;
   uniform vec4 eyeSite,liftSite,windowSite;
   uniform float reach;
   uniform vec2 observerXZ;
   uniform sampler2D strata;
   centroid varying vec3 tint;
   centroid varying vec3 sampleData;
   centroid varying vec2 shoreXZ;
   centroid varying vec3 slope;
   vec3 unit(vec3 v){return v*inversesqrt(max(.0001,dot(v,v)));}
   void main(){
    float d=sampleData.x,h=sampleData.y,kind=sampleData.z;
    // Keep camera distance for the fine stone and lighting. Map visibility
    // uses the observer's horizontal range in both direct and reflected views.
    float horizon=length(shoreXZ-observerXZ);
    if(!(reach>1. && d>0. && d<500000. && horizon<reach && abs(h)<5000. && abs(kind)<32.))discard;
    if(!all(lessThanEqual(abs(tint),vec3(2.)))||!all(lessThan(abs(haze),vec3(10.)))
      ||!all(lessThan(abs(shoreXZ),vec2(250000.)))||!all(lessThan(abs(slope),vec3(4.))))discard;
    float f=clamp(horizon/max(1.,reach),0.,1.);
    float veil=.87*(1.-exp(-2.7*f));
    vec3 sky=clamp(haze,0.,1.);
    vec3 view=unit(cameraPosition-vec3(shoreXZ.x,h,shoreXZ.y));
    vec3 normal=unit(slope);
    // Coast normals are already oriented seaward. Flipping each pixel by
    // view direction slices a smooth peak into bright and dark triangles.
    if(kind<0.&&!gl_FrontFacing)normal=-normal;
    // Two oblique projections break up long seams without stretching at
    // corners. Large sediment folds, tilted beds, then metre-scale joints.
    vec2 plane=vec2(shoreXZ.x+.54*shoreXZ.y,h+.27*shoreXZ.y);
    vec2 face=vec2(shoreXZ.y-.46*shoreXZ.x,h-.19*shoreXZ.x);
    bool ceramic=kind>.5&&kind<2.5;
    float outcrop=0.;
    if(ceramic)outcrop=texture2D(strata,shoreXZ*vec2(.00037,.00029)+h*vec2(.00036,-.00065)).b-.5;
    vec3 mass=texture2D(strata,plane*vec2(.0013,.0021)+outcrop*vec2(.29,-.18)).rgb-.5;
    vec3 seams=texture2D(strata,face*vec2(.009,.0043)+mass.bb*.09).rgb-.5;
    vec3 pebbles=texture2D(strata,plane*vec2(.052,.112)+.046*seams.bg).rgb-.5;
    float close=1.-smoothstep(1700.,5700.,d);
    float day=clamp(.18+1.18*dot(sky,vec3(.3,.55,.15)),.16,1.);
    vec3 base=clamp(tint,0.,1.);
    float gloss=0.;
    float fade=1.-smoothstep(.68,1.,f);
    if(kind>=0.){
     vec2 fault=vec2(shoreXZ.x+.27*shoreXZ.y,h+.014*shoreXZ.y-.008*shoreXZ.x);
     float buckling=14.*mass.b+3.7*seams.b+.56*pebbles.b+
      3.8*sin(fault.y*.067+fault.x*.0037)+2.1*sin(fault.x*.00791);
     float layer=(fault.y+buckling)*.118+.0008*fault.x;
     float accuracy=max(.018,fwidth(layer));
     float seam=1.-smoothstep(.018,.047+accuracy,abs(fract(layer)-.5));
     seam*=(1.-smoothstep(.068,.39,accuracy))*smoothstep(-.27,.115,seams.r+.47*mass.g);
     float fissure=smoothstep(.22,.46,abs(seams.b-.33*mass.r))*close;
     float mineral=clamp(.86+.49*mass.b+.53*seams.b+.32*pebbles.b-.31*seam-.28*fissure,.28,1.55);
     base*=mineral;
     base+=vec3(.065,.031,.011)*max(0.,mass.b+seams.g)*close;
     float footprint=clamp(fwidth(h)*.48,.33,12.);
     if(kind>1.5)fade*=1.-smoothstep(1050.,1760.,d);
     if(ceramic){
      // Hard beds tilt across the old tide levels. A much steeper system
      // of joints collects runoff, breaking both the beds and the calcite.
      float dip=h+.16*shoreXZ.x-.11*shoreXZ.y+41.*outcrop+9.*mass.b;
      vec2 wash=vec2(plane.x+.11*h+85.*outcrop+13.*mass.b,dip+.35*face.x);
      vec3 joint=texture2D(strata,wash*vec2(.0016,.00031)).rgb-.5;
      float gully=smoothstep(.07,.31,joint.b-.31*outcrop+.34*mass.b);
      float phase=.0082*(dip+96.*outcrop)+.48*joint.b+.055*seams.b;
      float span=clamp(fwidth(phase),.01,.5);
      float bed=(1.-smoothstep(.11,.24+span,abs(fract(phase)-.4)))*(1.-smoothstep(.15,.44,span));
      float lip=bed*(1.-gully)*smoothstep(-.17,.16,outcrop-.24*joint.b+.61*mass.b);
      base*=1.+.24*lip-.33*gully;
      base+=vec3(.028,.012,.004)*lip;
      normal=unit(normal+vec3(.27*joint.r,.16*lip-.11*gully,.16*joint.r));

      // The sheltered footprints of the old stair and ring retain the
      // three surveyed heights. Slip and scour are stronger on open faces.
      vec2 cut=shoreXZ-liftSite.xy,eye=shoreXZ-eyeSite.xy;
      float protectedDist=min(dot(cut,cut),dot(eye,eye));
      float openFace=smoothstep(150.*150.,355.*355.,protectedDist);
      float sheltered=1.-smoothstep(210.*210.,630.*630.,dot(cut,cut));
      float slip=openFace*(18.*joint.b+21.*outcrop+6.*(gully-.35));
      float edge=h-7.1*mass.b-3.5*seams.b-1.35*pebbles.b-8.*outcrop;
      vec3 warped=vec3(edge)-levels+vec3(5.*mass.r,7.*mass.g,13.*mass.b)-slip*vec3(.59,.85,1.19);
      vec3 width=vec3(3.1,4.7,6.5)*clamp(.94+.75*mass.b+.75*seams.g+.55*pebbles.b+
       openFace*(.86*outcrop-.65*joint.b),.32,2.1);
      vec3 cuts=abs(warped)-width;
      float delta=min(cuts.x,min(cuts.y,cuts.z));
      float deposit=1.-smoothstep(-footprint,1.9+footprint,delta);
      float apron=1.-smoothstep(-footprint,7.+footprint,delta);
      float erosion=clamp(1.-2.55*fissure-.66*seam+seams.b+.32*mass.r,.035,1.);
      float crust=smoothstep(-.14,.09,outcrop+.48*mass.b-.74*joint.b+.14*seams.g+.015);
      float exposed=(.92+.08*smoothstep(1300.,3750.,d))*(.19+.81*openFace);
      float trace=mix(.87,.30,smoothstep(950.,4750.,d))*(1.-smoothstep(4300.,8300.,d));
      trace=mix(trace,.88*(1.-smoothstep(2700.,8900.,d)),sheltered);
      trace*=mix(1.,(.07+.93*crust)*(1.-.9*gully),exposed);
      // Preserve all three tidal datums at the stair, ring and arch.
      // Elsewhere the carbonate survives in pockets of steep rock.
      // Sample slanted beds in world metres, independent of the camera.
      vec2 arch=shoreXZ-windowSite.xy;
      float scoured=smoothstep(340.*340.,850.*850.,min(protectedDist,dot(arch,arch)));
      vec2 bedrock=vec2(.71*shoreXZ.x+.56*shoreXZ.y,.79*shoreXZ.y-.43*shoreXZ.x);
      float pocket=texture2D(strata,bedrock*.00061+vec2(.00079,-.00038)*h).b;
      float bank=smoothstep(.13,.58,abs(unit(slope).y));
      float remnant=.04+.70*smoothstep(.48,.66,pocket)*(1.-.80*bank);
      trace*=mix(1.,remnant,scoured);
      base*=1.-.38*apron*trace;
      vec3 shell=mix(vec3(.56,.41,.25),vec3(.88,.82,.68),smoothstep(20.,185.,h));
      shell*=clamp(.93+.39*mass.b+.48*seams.b+.41*pebbles.b,.43,1.1);
      base=mix(base,shell,(.76*deposit+.13*apron)*erosion*trace);
     }
     // Oxide is part of the rock surface. Runoff breaks at the beds and
     // stays behind the metal, including when sighting along the bank.
     if(ceramic&&d<4600.&&h<175.){
      vec2 gap=shoreXZ-eyeSite.xy;
      bool east=dot(gap,gap)<225.*225.;
      vec4 site=east?eyeSite:liftSite;
      gap=shoreXZ-site.xy;
      if(dot(gap,gap)<225.*225.){
       float u=dot(gap,vec2(site.w,-site.z));
       float trail=u+3.4*seams.r+1.9*pebbles.g+5.*mass.r;
       float drip=abs(abs(trail)-(east?19.:31.));
       float scar=abs(trail+(east?92.:55.));
       float top=east?157.:86.;
       float run=smoothstep(top-72.,top-9.,h)*(1.-smoothstep(top,top+7.,h));
       float tails=1.-smoothstep(1.,7.,min(drip,scar));
       float stain=run*tails*clamp(.65+.88*seams.b+.86*mass.b,.17,.98);
       base=mix(base,base*vec3(1.31,.54,.32)+vec3(.023,.004,.002),stain*close);
       base*=1.-.31*run*close*(1.-smoothstep(4.,17.,min(drip,scar)));
      }
     }
     float washed=h+4.7*pebbles.r+4.9*seams.g+10.*mass.b;
     float wet=1.-smoothstep(3.5,11.3,washed);
     base=mix(base,base*.47+vec3(.009,.019,.021),wet);
     float spray=1.-smoothstep(.6,2.1+footprint,abs(washed-3.8));
     base+=spray*vec3(.12,.147,.143)*clamp(.44+seams.b+.68*pebbles.r,0.,1.)*close;
     gloss=wet*.57;
     normal=unit(normal+vec3(mass.r,.48*mass.g,mass.g)*.31+
      vec3(seams.g,seams.r,-seams.g)*.47+vec3(pebbles.r,pebbles.g,pebbles.b)*.29*close);
    }else if(kind< -3.5){
     // The old clock frames are skyline-sized. Let the same horizontal
     // haze as the rock hide them. Do not use the close ironwork cut-off.
     float oxide=smoothstep(.17,.43,seams.r+.38*mass.b+.15*pebbles.g);
     base*=clamp(.94+.34*mass.r+.21*seams.g+.26*pebbles.b*close,.46,1.38);
     if(kind< -4.5&&kind> -6.5){
      base=mix(base,kind< -5.5?vec3(.27,.085,.028):vec3(.032,.22,.19),oxide*.54);
      gloss=kind< -5.5?.32:.68;
     }
     base*=.59+.41*smoothstep(3.,13.,h+2.*pebbles.g);
     float crown=smoothstep(52.,160.,h);
     fade=mix(fade,1.-smoothstep(.8,1.,f),crown);
     veil*=.96-.17*crown;
    }else{
     // Woodwork, oxides and surviving gold at the edges of the ironwork.
     fade*=1.-smoothstep(3000.,4600.,d);
     base*=.94+.28*pebbles.b+.17*seams.r;
     if(kind> -2.5){
      float rust=smoothstep(.12,.36,seams.b+.45*pebbles.r);
      base=mix(base,vec3(.33,.098,.032),rust*.38);
      gloss=kind> -1.5?.55:.29;
     }
    }
    float wrap=clamp(.2+.8*dot(normal,keyDir),0.,1.);
    vec3 ambient=vec3(.58,.67,.79)*(.85+.23*normal.y)*day;
    vec3 direct=keyLight*(.95*wrap*day);
    vec3 lit=base*(ambient+direct);
    float glint=pow(max(0.,dot(normal,unit(view+keyDir))),24.);
    lit+=day*gloss*(glint*keyLight+.14*sky);
    if(fade<.005)discard;
    gl_FragColor=vec4(clamp(mix(lit,sky,veil),0.,1.),fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 material.addEventListener('dispose',()=>stone.dispose());
 return material;
}

// The main scene owns the day/night cycle. Reuse its existing shadow-casting
// key, rather than introducing a second sun with a different bearing.
export function followLight(mesh){
 let sun;
 mesh.onBeforeRender=(_,scene)=>{
  const u=mesh.material.uniforms;
  if(scene.fog)u.haze.value.copy(scene.fog.color);
  if(!sun)sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
  if(sun){
   u.keyDir.value.subVectors(sun.position,sun.target.position).normalize();
   u.keyLight.value.copy(sun.color).multiplyScalar(Math.min(1.28,sun.intensity*.38));
  }
 };
}
