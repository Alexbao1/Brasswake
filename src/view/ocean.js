import {seaReflection,seaLighting,drawReflectedObjects} from './seaLight.js';
import {SeaDepth,detailedSurface,depthVariant} from './seaDepth.js';
import {channelHeader,channelLight,windSlope,windShoulder} from './deepChannel.js';
import * as T from 'three';
import {paintWake} from './wake.js';
import {washSpan} from './wakeFoam.js';
import {WakeWater,closePixels,fieldSize,wakeGLSL} from './wakeWater.js';
import {VoyageWater,waterOffsets} from './voyageWater.js';
import {SeaState,BED_SIZE,BED_SPAN} from './seaState.js';
import {waterAtlas} from './regionWater.js';
import {groupShader} from './waveGroups.js';
import {reliefGLSL} from './seaRelief.js';
import {stormFieldGLSL,stormHeightGLSL} from './stormSwell.js';
import {stormVarying,stormVertex,stormCaps,stormLight} from './stormCrests.js';
import {squallHeader,squallRoot,squallTip,updateSpindrift} from './squallSea.js';
import {waterGrid,visibleIndices} from './oceanGrid.js';
import {ShorePrint,PRINT_SIZE} from './shoreWater.js';
import {WeatherBank} from './weatherBank.js';
import {SeaLife} from './seaLife.js';
import {bankUniforms,bankSky,bankWater} from './weatherSky.js';
import {volume,scatter,skyUniforms,moveSky,ambientSky} from './skyVolume.js';
import {starAtlas} from './starAtlas.js';
import skyFile from '../../assets/aether.png';
import { clamp, lerp, smooth, D } from '../math.js';
export const WEATHER={
 moon:{title:'明月夜',light:0xc4e2ff,sky:0xacc0f0,fog:0x2a445d,fogK:.00057,dir:[-.56,.31,-.80],power:1.4,hemi:1.23,sea:[.008,.027,.055],swell:.92,tint:[.09,.185,.32],cloud:.23},
 sunset:{title:'熔金落日',light:0xffd391,sky:0xc2dbff,fog:0xbc94ad,fogK:.00082,dir:[-.22,.379,-.975],power:3.14,hemi:1.41,sea:[.004,.122,.159],swell:.68,tint:[1,.90,.85],cloud:.05},
 fair:{title:'信风晴日',light:0xffe8c3,sky:0xd8efff,fog:0xc2dbe0,fogK:.00042,dir:[.48,.83,-.88],power:3.5,hemi:1.74,sea:[.009,.107,.144],swell:.84,tint:[.74,.97,1.09],cloud:.26},
 dusk:{title:'薄暮红霞',light:0xffad71,sky:0x91aad4,fog:0xd59478,fogK:.00065,dir:[-.56,.31,-.80],power:3.34,hemi:1.17,sea:[.023,.073,.109],swell:1.01,tint:[1.18,.61,.47],cloud:.13},
 squall:{title:'冷锋暴雨',light:0xd6e8ff,sky:0xa2cddc,fog:0x8aa2ad,fogK:.00118,dir:[-.38,.55,.8],power:1.68,hemi:1.38,sea:[.013,.115,.127],swell:1.84,tint:[.54,.70,.84],cloud:.88},
 mist:{title:'银雾清晨',light:0xffebcb,sky:0xe4ebf8,fog:0xced2c9,fogK:.00137,dir:[.81,.47,.31],power:2.42,hemi:1.63,sea:[.045,.174,.183],swell:.54,tint:[.9,.93,.85],cloud:.59}
};
// Convert the colour swatches to linear light once. Sailing interpolates
// these values in place, even when the watch is advanced at 256x speed.
const lightStops=Object.fromEntries(Object.entries(WEATHER).map(([id,w])=>[id,{
 ...w,light:new T.Color(w.light),fog:new T.Color(w.fog),sky:new T.Color(w.sky),
 sea:new T.Vector3().fromArray(w.sea),tint:new T.Vector3().fromArray(w.tint)
}]));
const commonGLSL=`
uniform vec3 sunDir, sunColor, fogColor, tint;
uniform float fogK, time, cloud, swell, night, directGain;
uniform vec2 currents[6];
uniform float fastSea;
${bankUniforms}
`;
const skyGLSL=commonGLSL+`
uniform float lunar,lensFilter;
${volume}
${scatter}
${bankSky}
// Local sky tangent frame. The centre does not depend on the panorama,
// ship, camera roll, field of view or the canvas aspect ratio.
vec3 skyEast(vec3 axis){
 return dot(axis.xz,axis.xz)>.00000001?normalize(vec3(-axis.z,0.,axis.x)):vec3(0.,0.,1.);
}
vec2 skyPlane(vec3 ray,vec3 axis){
 vec3 east=skyEast(axis);
 return vec2(dot(ray,east),dot(ray,cross(east,axis)));
}
float smallStar(float r,float size,float px){
 return 1.-smoothstep(max(0.,size-.72*px),size+.72*px,r);
}
vec3 sky(vec3 d){
 float px=max(.00005,.5*(length(dFdx(d))+length(dFdy(d))));
 if(d.y<=0.)return fogColor;
 vec3 axis=normalize(sunDir);
 float elev=asin(clamp(d.y,0.,1.));
 float high=smoothstep(.06,.48,axis.y);
 float wind=smoothstep(.66,.85,cloud);
 float mist=smoothstep(.36,.56,cloud)*(1.-wind);
 if(weatherArc.w>0.){
  // A growing rain front passes through the same cloud fraction as
  // mist. It must not briefly turn into fog and hide the visible sun.
  wind=weatherShape.x*weatherShape.y;
  mist=(1.-weatherShape.x)*smoothstep(.0,.48,weatherShape.y);
 }
 float direct=1.-.79*wind-mist;
 vec3 sunlight=mix(vec3(1.,.46,.13),vec3(1.,.89,.65),high);
 float sep=length(d-axis);
 float airGlow=exp2(-34.*sep*sep)*directGain;
 // Rayleigh-blue zenith, brighter horizon and a warm band along the
 // actual solar bearing. At moonrise the last daylight is opposite it.
 float align=dot(d,axis);
 float solar=align*(1.-2.*lunar);
 float warmth=pow(max(0.,solar),4.)*(1.-high);
 float slope=pow(max(.0001,d.y),.53);
 vec3 skyHigh=mix(vec3(.034,.13,.32),vec3(.016,.094,.332),high);
 vec3 skyLow=mix(vec3(.821,.419,.221),vec3(.296,.573,.89),high);
 vec3 c=mix(skyLow,skyHigh,slope);
 c+=vec3(.855,.39,.108)*warmth*(1.-.67*slope);
 c*=mix(vec3(1.),tint,.32);
 vec3 blue=vec3(.0018,.0047,.018)+vec3(.011,.028,.056)*pow(max(0.,1.-d.y),2.);
 c=mix(c,blue,night);
 vec3 body=sunlight;
 float radius=.0156;
 if(lunar>.5){
  radius=.0194;
  c+=vec3(.04,.088,.17)*airGlow;

  if(sep<radius+px){
   vec2 p=skyPlane(d,axis)/radius;
   float limb=sqrt(max(0.,1.-dot(p,p)));
   float mare=.36*(1.-smoothstep(.20,.49,length(p-vec2(-.27,.18))));
   mare+=.28*(1.-smoothstep(.11,.3,length(p-vec2(.26,.37))));
   mare+=.25*(1.-smoothstep(.13,.26,length(p-vec2(-.13,-.23))));
   float rim=1.-smoothstep(.012,.067,abs(length(p-vec2(.37,-.32))-.16));
   body=vec3(.68,.86,1.)*(.84+.66*limb-mare+.32*rim);
  }
 }else{
  c+=sunlight*.31*airGlow;
  body=mix(vec3(1.,.69,.34),vec3(1.,.97,.84),high)*(4.4+2.1*sqrt(max(0.,1.-sep*sep/(radius*radius))));
 }
 c=mix(c,fogColor,(.52*mist+.27*wind)*(1.-.62*night));
 c+=mix(sunlight*.63,vec3(.103,.186,.28),lunar)*exp2(-1000.*sep*sep)*direct*directGain;
 c=mix(fogColor,c,smoothstep(.0,.107,d.y)*(.998-cloud*.16));
 // Draw the illuminated disc behind the rain and overcast, never through them.
 // A rising or setting disc is clipped by the horizon, never displaced
 // upward by a minimum solar altitude or stretched by the cloud map.
 float limbLight=mix(.32,1.,smoothstep(0.,.092,axis.y))*smoothstep(0.,.015,axis.y);
 c=mix(c,body,smallStar(sep,radius,px)*direct*mix(1.,.52,wind)*limbLight);
 c=movingSky(c,d,axis,high,align);
 vec3 sky=weatherSky(c,d,elev);
 // Ash glass suppresses glare. Stars are still part of the real atlas
 // and are attenuated by the actual volume of cloud in front of them.
 return mix(sky,sky*vec3(.013,.028,.051)+vec3(.002,.005,.009),lensFilter);
}
`;
// A world-anchored depth patch, independent of the moving wake mask.
// Four swells, two crossing seas and two short wind-driven breakers.
const surfaceGLSL=`
 ${groupShader}
 ${wakeGLSL}
 uniform vec4 swellX,swellZ,swellPhase,swellHeight;
 uniform vec2 seaX,seaZ,seaPhase,seaHeight,surfaceOrigin,bedOrigin;
 uniform sampler2D bedMap;
 uniform vec4 coastFrame,coastZone;
 uniform float energy,rough,onChart;
 ${reliefGLSL}
 ${stormFieldGLSL}
 ${stormVarying}
 ${windSlope}
 vec2 islandSpace(vec2 p){
   vec2 d=p-coastFrame.xy;
   return vec2(dot(d,coastFrame.zw),dot(d,vec2(-coastFrame.w,coastFrame.z)));
 }
 float inlet(vec2 q){
   if(coastZone.x<.5)return 0.;
   return (1.-smoothstep(105.,143.,abs(q.x)))*(1.-smoothstep(36.,92.,abs(q.y-coastZone.x-12.)));
 }
 vec2 soundings(vec2 p){
   const float span=${BED_SPAN.toFixed(1)};
   vec2 uv=(p-bedOrigin)/span;
   vec2 edge=abs(uv*2.-1.);
   float extent=onChart>.5?length(p-surfaceOrigin)/(.37*span):max(edge.x,edge.y);
   return texture2D(bedMap,uv).rg*(1.-smoothstep(.79,1.,extent));
 }
 float shelter(float s){return 1.-.69*smoothstep(.04,1.,s);}
 vec4 groundSwell(vec2 p){return swellX*p.x+swellZ*p.y+swellPhase+packetWave*phaseBend;}
 vec2 crossSea(vec2 p){return seaX*p.x+seaZ*p.y+seaPhase+(packetWave*phaseBendShort).xy;}
`;
const waterVertex=surfaceGLSL+`
 ${squallHeader}
 uniform vec2 center;
 uniform mat4 mirrorMatrix;
 uniform sampler2D regionMap;
 uniform vec4 regionWindow;
 varying vec4 basin,shoal,strand;
 varying vec3 vPosition;
 varying vec4 reflectionCoord;
 void main(){
   vec3 pos=position;
   ${squallRoot}
   // One world-space lookup per vertex and layer. RGB is linear light,
   // A is the local wave gain or shelf width. Local scenes stay neutral.
   basin=shoal=strand=vec4(0.,0.,0.,1.);
   if(onChart>.5){
    vec2 at=clamp((pos.xz-regionWindow.xy)*regionWindow.zw,.024,.976);
    at.y/=3.;
    basin=texture2D(regionMap,at);
    shoal=texture2D(regionMap,at+vec2(0.,1./3.));
    strand=texture2D(regionMap,at+vec2(0.,2./3.));
    basin.a=mix(basin.a*(255./128.),1.,.72*rough);
    shoal.a=mix(shoal.a*(255./128.),1.,.72*rough);
    strand.a*=255./128.;
   }
   vec2 p=pos.xz-surfaceOrigin;
   float d=length(p);
   // Evaluate the entire wave shape once per vertex. Height, steepness
   // and the breaking part of the wind sea are interpolated on the very
   // triangles that clip the hull, even at a grazing view.
   vec4 env=packetX*p.x+packetZ*p.y+packetPhase;
   vec2 drift=sin(env.xy);
   env.zw+=packetDrift*drift;
   packetWave=vec4(drift,sin(env.zw));
   packetTilt=cos(env);
   vec2 angleA=mixA*env.zw,angleB=mixB*env.zw;
   packetWave.zw=packetMix.x*packetWave.zw+packetMix.y*sin(angleA)+packetMix.z*sin(angleB);
   vec4 swPhase=groundSwell(p);
   vec4 wx=vec4(seaX,windX),wz=vec4(seaZ,windZ);
   vec4 chopPhase=wx*p.x+wz*p.y+vec4(seaPhase,windPhase)+packetWave*phaseBendShort;
   vec4 sw=sin(swPhase),windSea=sin(chopPhase);
   float shoaling=soundings(pos.xz).r;
   float lee=shelter(shoaling);
   float swellLee=lee*(1.-inlet(islandSpace(pos.xz))*(.23+.398*rough));
   float chop=shoal.a*(1.+rough*(1.-lee));
   float openWater=exposedSea(shoaling),sharp=crestShape(openWater);
   vec4 detailMask=shortMask(d);
   swellMask=longMask(d);
   seaMask=detailMask.xy;
   vec4 low=swellHeight*swellMask*longPower(openWater)*vec4(vec3(basin.a),chop);
   vec4 high=vec4(seaHeight,windHeight)*detailMask*shortPower(openWater)*chop;
   ${stormHeightGLSL}
   vec4 swell=low*(sw+sharp*(2.*sw*sw-1.));
   vec4 crossRise=high*(windSea+sharp*(2.*windSea*windSea-1.));
   vec4 swellGain=packetSwellGain(),chopGain=packetSeaGain();
   float h=dot(swell,swellGain)+dot(crossRise,chopGain);
   vec4 rise=low*swellGain*cos(swPhase)*(1.+4.*sharp*sw);
   vec4 fine=high*chopGain*cos(chopPhase)*(1.+4.*sharp*windSea);
   vec2 slope=vec2(dot(rise,swellX)+dot(fine,wx),dot(rise,swellZ)+dot(fine,wz));
   vec4 change=phaseBend*rise+phaseBendShort*fine+amplitudeSet*swell+amplitudeSetShort*crossRise;
   vec4 groupSlope=packetTilt*change;
   groupSlope.zw=packetMix.x*groupSlope.zw+(packetMix.y*change.zw*cos(angleA))*mixA+(packetMix.z*change.zw*cos(angleB))*mixB;
   groupSlope.xy+=packetTilt.xy*(groupSlope.zw*packetDrift);
   slope+=vec2(dot(groupSlope,packetX),dot(groupSlope,packetZ));
   float breaking=dot(crossRise*chopGain,vec4(.65,.85,1.,1.));
   waveFace=vec4(slope,h,breaking)*swellLee;
   ${windShoulder}
   ${stormVertex}
   pos.y=h*swellLee;
   // Carry the pressure wave on the water mesh itself. Leave only its
   // filtered normal beyond the part of the grid that can resolve it.
   pos.y+=passageHeight(passageAt(pos.xz))*(1.-smoothstep(108.,318.,d));
   ${squallTip}
   vPosition=pos;
   reflectionCoord=mirrorMatrix*vec4(pos.x,0.,pos.z,1.);
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }
`;
// A visit may supply an additional near-water lobe. The ordinary program
// keeps its existing texture budget, including on hardware without HDR.
const surfaceProgram=(header='',coastalLight='')=>commonGLSL+surfaceGLSL+`
 varying vec3 vPosition;
 varying vec4 reflectionCoord;
 varying vec4 basin,shoal,strand;
 uniform sampler2D mirrorTex, seaNoise, wash, coastPrint;
 uniform float washSize,mirrorOn;
 uniform vec2 patchOrigin;
 uniform vec3 deep;
 ${bankWater}
 ${channelHeader}
 ${header}
 float pow5(float f){float f2=f*f;return f2*f2*f;}
 void main(){
    vec3 eye=cameraPosition-vPosition;
    float d=length(eye);
    vec3 view=eye/d;
    vec2 p=vPosition.xz;
    vec2 local=p-surfaceOrigin;
    vec4 a=texture2D(seaNoise,local*.0059+currents[0]);
    vec4 b=texture2D(seaNoise,local.yx*.019+currents[1]);
    vec4 c=texture2D(seaNoise,local*.049+currents[2],fastSea*1.2);
    vec4 e=texture2D(seaNoise,local.yx*.17+currents[3],fastSea*2.1);
    vec4 g=texture2D(seaNoise,local*.365+currents[4],fastSea*3.);
    e=mix(e,vec4(.5),.48*fastSea);
    g=mix(g,vec4(.5),.75*fastSea);
    float far=smoothstep(35.,420.,d);
    vec2 bed=soundings(p);
    vec2 site=islandSpace(p);
    float haven=inlet(site);
    vec4 phase=groundSwell(local);
    vec2 shortPhase=crossSea(local);
    // Only microstructure can disappear with pixel footprint. The
    // illuminated broad normal and crest height come from the mesh.
    vec4 sh=sin(phase)*swellMask;
    vec2 visibleSea=seaMask*(1.-smoothstep(.56,3.04,fwidth(shortPhase)));
    vec2 ss=sin(shortPhase)*seaMask;
    float lee=shelter(bed.r)*(1.-haven*(.23+.398*rough));
    vec4 setSwell=packetSwellGain();
    vec2 setSea=packetSeaGain().xy;
    vec4 tilt=cos(phase)*swellMask;
    vec2 chopTilt=cos(shortPhase)*seaMask;
    // At fleet distance each pixel averages several different small
    // faces. Keep their geometric direction, but break the highlights
    // into wind patches instead of lighting every face in a row.
    float fleet=smoothstep(148.,659.,d)*(.47+.53*rough);
    float broken=smoothstep(.12,.85,a.b+.61*(c.b-.5)+.36*(e.b-.5));
    vec2 slope=waveFace.xy*mix(1.,.31+.36*broken,fleet);
    float peak=clamp(waveFace.z/max(.32,energy),-1.65,2.05);
    float breakers=clamp(3.4*waveFace.w/max(.32,energy),-1.,1.);
    float reach=1.-.75*smoothstep(355.,2080.,d);
    vec2 ripple=((a.rg-.5)*.23+(b.gr-.5)*.226+(c.rg-.5)*.192+(e.rg-.5)*.14+(g.gr-.5)*.097);
    vec2 perturb=ripple*(.66+energy*.27+.39*rough)*(.7+.3*lee)*mix(1.,shoal.a,.71)-slope;
    perturb*=1.-haven*(.12+.27*rough);
    vec2 slosh=vec2(a.b-.5,b.b-.5)*3.1+.54*tilt.yw;
    vec4 path=passageAt(p+slosh);
    float dh=passageHeight(path);
    vec2 du=dFdx(local),dv=dFdy(local);
    float area=du.x*dv.y-du.y*dv.x;
    vec2 bankSlope=(dv.yx*dFdx(dh)-du.yx*dFdy(dh))*vec2(1.,-1.);
    bankSlope*=sign(area)/max(.000001,abs(area));
    vec2 footprint=fwidth(local);
    float px=max(footprint.x,footprint.y);
    float resolved=1.-smoothstep(1.6,8.,px);
    // A smooth central slick interrupts the small glittering ripples;
    // steep faces and churning margins scatter the light again.
    float boil=path.r;
    float hollow=path.b;
    perturb+=resolved*((.68*boil-.3*hollow)*ripple-1.42*clamp(bankSlope,vec2(-.28),vec2(.28)));
    vec3 n=normalize(vec3(perturb.x,1.,perturb.y));
    // Displace the whole footprint with the passing water, but never
    // drag a gunwale's white edge across an entire small boat.
    vec2 wuv=(p-patchOrigin+perturb*mix(2.2,7.8,far)+.54*slosh)/washSize+.5;
    vec3 stamp=texture2D(wash,wuv).rgb;
    stamp*=1.-smoothstep(.47,.5,max(abs(wuv.x-.5),abs(wuv.y-.5)));
    float roll=.28*a.b+.22*b.b+.29*c.b+.21*e.b;
    float mottle=.45*e.b+.37*c.b+.18*g.b;
    float foam=0.,suspension=0.,scour=0.;
    float air=hollow+.58*stamp.b;
    float shoulder=max(0.,path.g-.29*hollow);
    float skin=boil+stamp.r+.28*stamp.b;
    if(air+skin+path.a+shoulder>.001){
     // Fold the threshold with water travelling at three scales. A patch
     // either breaks or opens back into dark water. No constant coat of
     // white survives underneath the holes and no side ribbon is opaque.
     // Integer UV rotation respects wrapping at every change of origin.
     // Twist the small cells in the swell to break up visible tiling.
     vec2 cells=mat2(2.,1.,-1.,2.)*(local*.049+currents[2]);
     cells+=.23*(b.rg-.5)+.19*(c.gr-.5)+.053*vec2(ss.x,tilt.w);
     float grainLod=clamp(log2(max(.02,px)*56.)+.86*fastSea,0.,8.);
     vec3 swirl=textureLod(seaNoise,cells,grainLod).rgb;
     float grain=(.51*(e.b-.5)+.38*(c.b-.5)+.94*(swirl.b-.5))*(1.-.44*fastSea);
     float fold=.46*(b.b-.5)+.28*(a.b-.5)+.087*ss.y*visibleSea.y;
     float pressure=skin*.91+air*.31;
     float lace=pressure+(.64*fold+.73*grain)*(.73+.27*resolved)+.054*peak;
     float soft=.071+.085*(1.-resolved)+.054*fastSea;
     // Small bubbles gather on moving edges, with deeper, cooler open
     // pockets behind them. Band-limit those rims at grazing angles.
     float edge=smoothstep(.402-soft,.551+soft,lace);
     float rim=1.-smoothstep(.013,.046+soft,abs(lace-.383));
     float cell=.51*(swirl.b-g.b)+.38*(swirl.r-.5)+.43*(g.r-.5);
     float web=1.-smoothstep(.019,.084+soft*.26,abs(cell+.035));
     float pockets=mix(.82,.47+.49*web+.17*smoothstep(.035,.19,cell),1.-smoothstep(.08,.51,px));
     foam=clamp(edge*pockets+.62*rim,0.,1.)*smoothstep(.062,.385,pressure);
     // Only a steep part of each pressure front is breaking. Leave
     // the intervening water visible rather than drawing the V in ink.
     float breaking=shoulder+(.146*sh.z+.116*tilt.w)*smoothstep(.1,.37,shoulder);
     float flying=smoothstep(.19,.86,breaking);
     foam=max(foam,flying*(.056+.57*smoothstep(.29,.87,.48+grain+.62*fold)));
     // The deeper, aerated water scatters cool light for longer. Keep
     // its contrast small in milky shallows and allow troughs to darken.
     suspension=min(1.,air+.39*shoulder)*smoothstep(.24,.82,.51+fold+.56*grain+.16*air)
       *(1.-.72*stamp.g)*(1.-.55*bed.r);
     scour=clamp(hollow*.21+path.a*.57,0.,.56)*(1.-smoothstep(.23,.72,.45+fold+grain));
    }
    // Trace the zero slopes on the positive half of two travelling waves.
    // Work in metres across the crest. A longer swell curves each lip;
    // interference opens gaps along it instead of whitening a whole peak.
    vec2 offset=tilt.yw*inversesqrt(swellX.yw*swellX.yw+swellZ.yw*swellZ.yw);
    offset+=vec2(3.46*tilt.x+1.37*tilt.z,1.22*tilt.y-.83*tilt.z);
    offset+=(a.b-.5)*vec2(2.55,-1.63)*(1.+2.76*rough)+(b.b-.5)*vec2(.96,.61)*(1.+2.14*rough)+(c.b-.5)*.36;
    // A crossing swell feeds one breaking lip at a time. In a downpour
    // the wind-blown packets below take over as these quiet tips recede.
    float tips=onChart*(1.-rough);
    vec2 rip=ss*visibleSea;
    vec2 warp=vec2(1.72*tilt.w-.88*rip.x,.64*tilt.y+.69*rip.y);
    offset+=tips*(warp+vec2(2.29,-1.79)*(b.b-.5)+vec2(1.73,1.38)*(c.b-.5)+.47*(e.b-.5));
    vec2 packet=vec2(.51*sh.x+.26*sh.z+.12*sh.w,.29*sh.x+.44*sh.y-.23*tilt.z);
    packet+=vec2(.72,.46)*(a.b-.5)+vec2(.33,.58)*(b.b-.5)+.19*(energy-.87);
    packet+=rough*vec2(.09,.21)+.55*(vec2(basin.a,shoal.a)-1.);
    packet+=.49*(setSwell.yw-1.)+.17*(setSea-1.);
    vec2 breaks=smoothstep(vec2(.09,.31),vec2(.68,.88),packet)*smoothstep(.52,.87,sh.yw);
    // Filter thin lines at fleet zoom. On the back slope only scattered
    // spindrift remains, with a gap between the lip and the fading flecks.
    float blur=min(1.65,px*.52+.57*fastSea);
    vec2 lip=1.-smoothstep(vec2(.035),vec2(1.14,.66)+rough*vec2(.56,.37)+tips*vec2(.39,.27)+blur,abs(offset));
    float spray=smoothstep(.48,.77,mottle+.31*(b.b-.5));
    vec2 flecks=1.-smoothstep(vec2(.06),vec2(1.51,.88)+blur,abs(offset-vec2(1.56,.97)));
    vec2 streak=breaks*(lip*(.43+.83*mottle)+.46*flecks*spray);
    float crosswind=.72*(b.b-.5)+1.01*(c.b-.5)-.39*(a.b-.5)+.21*sh.z;
    float lobe=smoothstep(-.26,.21,crosswind);
    vec2 sprayPattern=smoothstep(.18,.65,mottle+.38*(g.b-.5)+.25*rip);
    streak*=mix(vec2(1.),(.14+vec2(lobe,1.-lobe))*(.21+.92*sprayPattern),tips);
    float cap=max(streak.x,streak.y*.84);
    float breakerZone=0.,windward=0.,underLip=0.,leeward=0.;
    cap*=smoothstep(.31,1.06,energy)*mix(lee*lee,.59+.41*lee,rough)*reach*(1.-smoothstep(2.2,7.,px))/(1.+.64*blur);
    if(rough>.001){
     // One breaking front per wave group. The longer swell curls its
     // windward edge, the crossing sea tears holes in it. Whole cycles
     // of phase tile the noise so it follows the advancing crests.
     vec2 band=vec2(phase.y,phase.z-phase.x)*.15915494+.026*tilt.xw+.012*ss;
     float gust=texture2D(seaNoise,band).b-.5;
     float curl=1.15*(b.b-.5)+.84*(c.b-.5)+1.63*gust;
     float fold=chopTilt.x*1.85+dot(tilt,vec4(.54,-1.13,1.22,.65))+.41*chopTilt.y;
     fold+=2.66*curl+.56*(e.b-.5);
     float crest=.25*ss.x+.112*ss.y+.218*sh.w+.135*sh.z+.19*peak+.24*breakers+.65*curl+.32*(setSea.x-1.);
     float bright=smoothstep(.12,.665,crest)*visibleSea.x;
     float skin=1.-smoothstep(.04,1.05+blur,abs(fold));
     float flake=1.-smoothstep(.04,1.47+blur,abs(fold-1.37));
     float fringe=smoothstep(.29,.78,mottle+.81*(g.b-.5)+.58*(e.b-.5));
     float white=bright*(skin*(.19+.89*fringe)+.72*flake*spray);
     float trail=smoothstep(.6,1.08,mottle+.67*(g.b-.5)-.76*curl+.21*ss.x);
     cap*=mix(1.,.047+1.13*trail,rough);
     float chopFoam=white*(.83+.17*lee);
     cap=max(cap,chopFoam*rough*(1.-smoothstep(.67,3.8,px))/(1.+1.35*blur));
     ${stormCaps}
    }
    // Turbulence breaks up a real crest. It cannot create a whitecap
    // in the trough, nor draw a line where the mesh has lost that band.
    float waterLevel=vPosition.y/max(.32,energy);
    cap*=smoothstep(-.54,.39,waterLevel+.26*breakers);
    float holes=smoothstep(.25,.85,c.b+1.1*(a.b-.5)+.68*(b.b-.5)+.38*(g.b-.5));
    cap*=mix(1.,.05+1.34*holes,fleet);
    foam=max(foam,cap*(1.-.94*haven));
    // Follow the actual basalt, sand, retaining wall and timbers. The
    // broad navigation circles only affect the offshore depth gradient.
    float foot=0.,pile=0.,shade=0.;
    if(bed.r>.42){
     vec2 xy=site*coastZone.y+vec2(512.,coastZone.x>.5?440.:384.);
     bool island=coastZone.y>0.&&all(lessThan(abs(xy-vec2(512.,384.)),vec2(511.,383.)));
     if(island){
      if(coastZone.z>.5){
       vec2 levels=texture2D(coastPrint,xy/1024.).rg;
       foot=mix(levels.r,levels.g,smoothstep(-.24,.32,vPosition.y))*(1.-smoothstep(530.,995.,d));
      }
      vec2 dock=vec2(site.x,site.y-coastZone.x-14.)*3.6;
      if(coastZone.w>.5&&abs(dock.x)<511.&&abs(dock.y)<127.){
       vec2 wood=texture2D(coastPrint,(dock+vec2(512.,896.))/1024.).rg;
       wood*=1.-smoothstep(360.,700.,d);
       pile=wood.r;shade=smoothstep(0.,1.,wood.g);
      }
     }else{
      // The large mainland cliffs already have segment-based soundings.
      foot=1.-smoothstep(.55,9.,abs(86.-118.*bed.g));
     }
     float surge=.31*sh.z+.27*sh.w+.27*ss.x+.15*ss.y;
     float bubbles=smoothstep(.23,.77,mottle+.71*(g.b-.5)+.28*(b.b-.5));
     float frothEdge=foot+.20*surge+.33*(c.b-.5)+.22*(e.b-.5);
     float runup=smoothstep(.46,.86,frothEdge)*(.08+.83*bubbles);
     float sprayBack=smoothstep(.65,1.,mottle+.48*(g.b-.5)+.31*surge);
     float lace=foot*(runup+.35*sprayBack)*(1.-.61*haven);
     lace*=clamp(.43+.53*energy,.56,1.)*(1.-smoothstep(2.2,9.,px));
     float eddy=smoothstep(.28,.71,mottle+.68*(g.b-.5)+.43*(e.b-.5)+.21*surge);
     float ripples=pile*smoothstep(.52,.96,pile+.15*ss.x+.11*sh.w)*(.025+.44*eddy);
     float contact=max(lace,ripples*(1.-smoothstep(.7,3.,px)));
     foam=max(foam,contact*(1.-.8*night)*(1.-.18*rough));
    }
    n.xz=mix(n.xz,perturb*1.59,foam*.37);
${seaReflection}
    // The sky loses its direct light before the wave field settles.
    float overcast=weatherShape.x*weatherShape.z;
    sparkle*=(1.-.994*overcast)*(1.-.76*overcast*night)*directGain*(1.-.494*smoothstep(451.,1265.,d));
    float light=.5+.5*dot(n,sunDir)*directGain;
    float shifting=texture2D(seaNoise,local*.00096+currents[5]).b;
    float trans=pow(max(0.,dot(normalize(view+vec3(0.,.33,0.)),normalize(-sunDir+vec3(0.,.6,0.)))),4.)*directGain;
    // The colour transition belongs to the seabed, not the wake mask.
    // Large sand tongues stay put. Small ripples refract the sunlit bed.
    vec4 shelves=texture2D(seaNoise,(p+perturb*6.)*.00173);
    float shelf=bed.r+1.88*(strand.a-1.)*bed.r*(1.-bed.r);
    float sand=clamp(shelf+(shelves.b-.5)*.27*shelf*(2.-shelf),0.,1.);
    float shallows=smoothstep(.06,.81,sand);
    float bank=smoothstep(.58,1.,sand+(roll-.5)*.091);
    float sunlit=(1.-night*.78)*(.68+.32*light)*(1.-cloud*.26);
    float locality=onChart*(1.-.22*rough);
    float illumination=dot(deep,vec3(.21,.64,.15))*6.25;
    vec3 volumeColor=mix(deep,basin.rgb*illumination,.95*locality);
    vec3 body=volumeColor*mix(vec3(.86,.604,1.04),vec3(.86,.80,.988),locality)*(.7+.43*roll+.31*shifting);
    body+=mix(vec3(.001,.029,.052),volumeColor*.255,.77*locality)*smoothstep(.26,.79,shifting)*sunlit;
    vec3 lagoon=mix(vec3(.009,.285,.294),vec3(.051,.528,.424),shelves.b);
    lagoon=mix(lagoon,shoal.rgb*(.72+.56*shelves.b),locality);
    vec3 beach=mix(vec3(.298,.582,.397),strand.rgb,locality);
    vec3 bottom=mix(lagoon,beach,bank*(.35+.58*shelves.b));
    // Scoured channels between the piles, pale gravel at the waterline
    // and a darker kelp fringe below exposed rock. Fixed to the bottom.
    if(bed.r>.42&&onChart>.5){
     float silt=texture2D(seaNoise,(p+.92*perturb)*.0123).b;
     float shoals=smoothstep(.42,.86,bed.r);
     float kelp=smoothstep(.52,.79,silt+.48*(shelves.b-.5)+.1*foot);
     bottom=mix(bottom,lagoon*vec3(.52,.71,.75),shoals*(.44*kelp+.37*haven));
     bottom+=beach*(.17*smoothstep(.54,.85,silt)*shoals*(1.-haven));
    }
    float threads=1.-smoothstep(.014,.104,abs(c.b+.29*b.b-.63));
    bottom+=vec3(.083,.117,.089)*threads*bank*(1.-far*.81);
    bottom*=sunlit*(.81+.33*a.b)*mix(vec3(1.),tint,.34);
    vec3 waterColor=mix(body,bottom,shallows*(1.-.60*rough));
    float face=clamp(.88+.254*peak*lee+dot(n.xz,sunDir.xz)*.93*directGain,.39,1.65);
    waterColor*=face;
    waterColor+=vec3(.006,.096,.102)*trans*max(.12,.56+peak*.72)*sunlit;
    waterColor+=vec3(.002,.056,.048)*smoothstep(.52,1.86,peak)*sunlit*lee;
    waterColor*=1.-stamp.g*.86;
${seaLighting}
${channelLight}
    // Cloud light catches the thin face under a breaking crest. Deep
    // troughs stay dark even when looking almost along the surface.
    float front=clamp(-dot(slope,view.xz)*2.7+.36*peak+.22,0.,1.);
    float torn=clamp(.43+1.1*grain.x+.37*(b.b-.5)-.29*(e.b-.5),.04,1.);
    front=mix(front,.2+.36*peak+.29*front,fleet*.64);
    waterColor*=1.+.49*fleet*(torn-.43);
    waterColor*=1.-rough*reach*(.36-.22*front-.12*peak);
    waterColor+=vec3(.017,.068,.077)*rough*front*reach*(1.-.84*night);
    vec3 steel=dot(waterColor,vec3(.23,.64,.13))*vec3(.46,.71,.92);
    waterColor=mix(waterColor,steel,rough*(.55-.24*night));
${stormLight}
    float occlusion=max(.71*shade,max(.79*pile,.54*foot));
    waterColor*=1.-occlusion*vec3(1.04,.94,.85);
    waterColor*=1.-scour;
    waterColor+=vec3(.098,.298,.265)*tint*suspension*(.27+.56*light)*(1.-shade)*(1.-.57*night);
    vec3 froth=mix(vec3(.46,.715,.755),vec3(.784,.915,.883),mottle)*(.58+.55*light);
    froth*=(1.-rough*night*.35)*(1.-.48*shade);
    waterColor=mix(waterColor,froth*mix(vec3(1.),tint,.56),clamp(foam,0.,1.));
    ${coastalLight}
    float fog=1.-exp(-pow(max(0.,d-62.)*fogK,1.41));
    #ifdef CHANNEL_DEPTH
    // Near the ground the salt haze is densest. A camera high above a
    // clear harbour sees less of it than a grazing ray of equal length.
    fog*=1.-downLook*.71*view.y*view.y*(1.-smoothstep(320.,1050.,d));
    #endif
    vec3 water=mix(max(waterColor,vec3(.001)),fogColor,fog);
    gl_FragColor=vec4(weatherWater(water,p,local,d),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }
`;
const waterFragment=surfaceProgram();

// Keep the geometry entry used by the water material probes.
function grid(fine=true){return waterGrid(!!fine)}
const uniform=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}]));
export class Ocean{
 constructor(scene,noise){
  this.scene=scene;
  // The material lighting probe is never sampled by the sky. Rendering before
  // it arrives makes the PBR materials compile again on the following frame.
  const probe=new Promise(resolve=>{
   this.skyTexture=new T.TextureLoader().load(skyFile,()=>resolve(true),undefined,()=>resolve(false));
  });
  this.skyTexture.colorSpace=T.SRGBColorSpace;
  this.skyTexture.wrapS=T.MirroredRepeatWrapping;
  this.skyTexture.mapping=T.EquirectangularReflectionMapping;
  scene.environment=this.skyTexture;scene.environmentIntensity=.56;
  this.mirrorCamera=new T.PerspectiveCamera();
  this.target=new T.WebGLRenderTarget(1024,570,{type:T.HalfFloatType,depthBuffer:true});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=closePixels;
  this.wash=new T.CanvasTexture(canvas);this.wash.flipY=false;this.wash.generateMipmaps=false;this.wash.minFilter=T.LinearFilter;
  this.ctx=canvas.getContext('2d',{alpha:false});
  const state=this.surface=new SeaState();
  this.life=new SeaLife(scene);
  const bed=new T.DataTexture(state.bed.bytes,BED_SIZE,BED_SIZE,T.RGFormat);
  bed.magFilter=bed.minFilter=T.LinearFilter;bed.needsUpdate=true;
  const contact=this.contact=new ShorePrint();
  const coastPrint=new T.DataTexture(contact.mask,PRINT_SIZE,PRINT_SIZE,T.RGFormat);
  coastPrint.magFilter=coastPrint.minFilter=T.LinearFilter;
  const atlas=waterAtlas(),{width,height,step}=atlas;
  const regionMap=new T.DataTexture(atlas.data,width,height*3,T.RGBAFormat);
  regionMap.colorSpace=T.SRGBColorSpace;
  regionMap.magFilter=regionMap.minFilter=T.LinearFilter;regionMap.needsUpdate=true;
  const regionWindow=new T.Vector4(atlas.left-.5*step,atlas.top-.5*step,1/(width*step),1/(height*step));
  this.bedRevision=0;
  this.daylight={sky:new T.Color(),hemi:0,power:0};
  this.travel=new VoyageWater();
  const u=this.u=uniform({time:0,currents:new Float32Array(12),fastSea:0,swell:1,night:0,lunar:0,lensFilter:0,directGain:1,...skyUniforms(),
    sunDir:new T.Vector3(),tint:new T.Vector3(),sunColor:new T.Color(),fogColor:new T.Color(),cloud:0,
    bedMap:bed,bedOrigin:state.bed.origin,surfaceOrigin:state.origin,energy:1,rough:0,
    channelMap:null,
    coastFrame:state.bed.frame,coastZone:contact.zone,coastPrint,
    regionMap,regionWindow,onChart:0,
    packetX:state.groups.x,packetZ:state.groups.z,packetPhase:state.groups.phase,
    swellX:state.kx.subarray(0,4),swellZ:state.kz.subarray(0,4),swellPhase:state.phase.subarray(0,4),swellHeight:state.amp.subarray(0,4),
    seaX:state.kx.subarray(4,6),seaZ:state.kz.subarray(4,6),seaPhase:state.phase.subarray(4,6),seaHeight:state.amp.subarray(4,6),
    windX:state.kx.subarray(6),windZ:state.kz.subarray(6),windPhase:state.phase.subarray(6),windHeight:state.amp.subarray(6),
    inHarbor:0,
    mirrorTex:this.target.texture,seaNoise:noise,mirrorMatrix:new T.Matrix4(),mirrorOn:1,
    wakeSheet:null,wakeFrame:new T.Vector4(0,0,0,0),
    center:new T.Vector2(),wash:this.wash,washSize:200,patchOrigin:new T.Vector2(),deep:new T.Vector3(),fogK:0});
  this.bank=new WeatherBank(scene,u);
  const stars=starAtlas(scene,u).then(field=>{this.stars=field;return true},()=>false);
  this.skyReady=Promise.all([probe,stars]).then(results=>results.every(Boolean));
  this.dome=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:`varying vec3 v;void main(){v=position;vec4 proj=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=proj.xyww;}`,
    fragmentShader:skyGLSL+`
     varying vec3 v;void main(){
      gl_FragColor=vec4(sky(normalize(v)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`
  }));
  this.dome.renderOrder=-999999;this.dome.frustumCulled=false;
  this.mesh=new T.Mesh(grid(),new T.ShaderMaterial({uniforms:u,vertexShader:waterVertex,fragmentShader:waterFragment,side:T.DoubleSide}));
  const chart=new SeaDepth(),shadow=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)?.shadow;
  this.waterShadow=shadow;
  depthVariant(this.mesh.material,detailedSurface(null,shadow));
  this.mesh.onBeforeRender=(renderer,scene,camera,geometry,material)=>{
   const fine=detailedSurface(renderer,shadow);
   depthVariant(material,fine);
   if(!fine){
    if(chart.at)chart.dispose();
    u.channelMap.value=null;
   }else if(camera.matrixWorld.elements[9]>.365){
    u.channelMap.value=chart.sample(state.bed);
   }
  };
  this.mesh.frustumCulled=false;this.mesh.renderOrder=20;
  scene.add(this.dome,this.mesh);
  this.setWeather('sunset');
 }
 coastalMaterial(uniforms,header,layer){
  return new T.ShaderMaterial({uniforms:{...this.u,...uniforms},defines:{CHANNEL_DEPTH:1},vertexShader:waterVertex,
   fragmentShader:surfaceProgram(header,layer),side:T.DoubleSide});
 }
 setSky(watch){
  this.watch=watch;
  if(!watch)this.u.lensFilter.value=0;
  if(watch?.air)moveSky(this.u,watch,watch.air);
  this.useEmberLens(this.u.lensFilter.value>0);
 }
 useEmberLens(enabled){
  this.u.lensFilter.value=enabled?1:0;
  if(this.stars)this.stars.visible=!!(enabled||this.watch?.night&&this.u.night.value>.06&&this.bank.depth<.48);
 }
 // Sky, deck and water share a signed solar elevation. A bright body
 // crossing the horizon changes direction by PI; its light is then zero.
 sailingLight(direction,altitude,night,mode,bank=null){
  const u=this.u,out=this.daylight,h=night?-altitude:altitude;
  const regional=this.bank.read(bank,mode);
  const dawn=5*D,twilight=h<dawn,clear=regional||mode==='fair';
  const dark=smooth((dawn-h)/(17*D));
  const weight=clear?(twilight?dark:smooth((h-dawn)/(18*D))):0;
  const a=clear?lightStops.dusk:lightStops[mode];
  const b=twilight?lightStops.moon:lightStops.fair;
  const direct=smooth(altitude/(5*D));
  u.sunDir.value.copy(direction);
  
  u.directGain.value=direct;u.lunar.value=night?1:0;u.night.value=dark;
  u.sunColor.value.lerpColors(a.light,b.light,weight);
  u.fogColor.value.lerpColors(a.fog,b.fog,weight);
  u.deep.value.lerpVectors(a.sea,b.sea,weight);
  u.tint.value.lerpVectors(a.tint,b.tint,weight);
  u.fogK.value=this.dayFogK=lerp(a.fogK,b.fogK,weight);
  u.swell.value=lerp(a.swell,b.swell,weight);
  u.cloud.value=lerp(a.cloud,b.cloud,weight);
  out.sky.lerpColors(a.sky,b.sky,weight);
  out.hemi=lerp(a.hemi,b.hemi,weight)+.28*(1-direct);
  out.power=lerp(a.power,b.power,weight)*direct;
  if(regional)this.frontLight(dark);
  return out;
 }
 frontLight(dark){
  const {bank,u,daylight:light}=this;
  const rain=bank.shape.x===1,stop=rain?lightStops.squall:lightStops.mist;
  // Only a small part of the front's indirect light reaches the clear
  // side. Retain the local time of day even in the densest part.
  const edge=(rain?.135:.11)*bank.approach;
  const fill=lerp(edge,1,bank.depth),day=fill*(1-dark),night=fill*dark;
  const moon=lightStops.moon;
  u.cloud.value=lerp(u.cloud.value,stop.cloud,fill);
  u.swell.value=lerp(u.swell.value,stop.swell,fill);
  u.fogK.value=this.dayFogK=lerp(this.dayFogK,stop.fogK,fill);
  u.fogColor.value.lerp(stop.fog,day).lerp(moon.fog,night).multiplyScalar(1+night*(rain?-.21:.56));
  u.sunColor.value.lerp(stop.light,day).multiplyScalar(1-fill*(rain?.37:.42));
  u.tint.value.lerp(stop.tint,day).multiplyScalar(1-night*(rain?.34:.05));
  u.deep.value.lerp(stop.sea,day).multiplyScalar(1-fill*(rain?.34:.07));
  light.sky.lerp(stop.sky,day);
  light.hemi*=1+fill*(rain?-.23:.012);
  light.power*=1-fill*(rain?.54:.35);
 }
 setWeather(mode){
  this.bank.clear();
  this.watch=null;
  const w=WEATHER[mode],u=this.u;u.night.value=mode==='moon'?1:0;
  u.lunar.value=u.night.value;u.directGain.value=1;this.dayFogK=w.fogK;
  if(this.stars)this.stars.visible=mode==='moon';
  u.sunDir.value.fromArray(w.dir).normalize();if(mode==='sunset'||mode==='dusk'){u.sunDir.value.y=.156;u.sunDir.value.normalize()}u.sunColor.value.set(w.light);
  u.fogColor.value.set(w.fog);u.fogK.value=w.fogK;u.swell.value=w.swell;
  u.deep.value.fromArray(w.sea);u.tint.value.fromArray(w.tint);u.cloud.value=w.cloud;
 }
 // Battles step at 20 Hz, but rendering and camera controls run at display
 // rate. Cache only the 2D mask, never the actual surface or reflection.
 // Keep numbers/flags rather than world or ship references after a battle.
 sameWash(t,origin,size,ships,reefs){
  const prev=this.lastWash??[],next=this.nextWash??[];
  next.length=0;
  next.push(t,origin.x,origin.z,size,ships.size,reefs.length,this.target?.width);
  for(const r of reefs)next.push(r.x,r.z,r.r,!!r.jetty);
  for(const s of ships.values()){
   const m=s.model,d=s.runningRig,w=s.wake;
   next.push(m.id,m.visible,m.userData.drive,m.userData.sailOnly,s.x,s.z,s.h,s.length,s.beam,s.v?.moored,
    w?.t,w?.dir,w?.pace,w?.run,w?.push,w?.bias,w?.idle,s.trail.length,d?.pivot,d?.transverse,d?.port,d?.starboard);
  }
  this.lastWash=next;this.nextWash=prev;
  if(next.length!==prev.length)return false;
  for(let i=0;i<next.length;i++)if(next[i]!==prev[i])return false;
  return true;
 }
 syncVoyage(n,t,dt,from,metres){this.travel.sync(n,t,dt,from,metres)}
 waterTime(t){return this.travel?.owner&&this.travel.stamp===t?this.travel.elapsed:t}
 waterDelta(dt){return this.travel?.owner?this.travel.delta:dt}
 prepare(t,center,wind,reefs,harbor){
  const s=this.surface;
  s.windLoad=this.bank.depth*this.bank.shape.x;
  const motion=this.waterTime(t);
  // The helm shifts its look-ahead by a few metres as the camera orbits,
  // even with the ship and its water clock stopped. Keep the sampling
  // footprint until movement resumes or a deliberate refocus leaves it.
  const hold=s.t!=null&&t>=s.t&&s.motion===motion&&s.bed.land===reefs&&s.harbor===harbor
    &&(center.x-s.origin[0])**2+(center.z-s.origin[1])**2<=56*56;
  s.update(t,wind,this.u.swell.value,hold?s.origin[0]:center.x,hold?s.origin[1]:center.z,
   reefs,harbor,motion,this.travel?.blur??0);
  this.contact.locate(s.bed.site);
  this.u.onChart.value=s.bed.chart?1:0;
  this.u.inHarbor.value=s.harbor?1:0;
  this.u.energy.value=s.energy;this.u.rough.value=s.rough;
  if(this.bedRevision!==s.bed.revision){
   this.u.bedMap.value.needsUpdate=true;
   this.bedRevision=s.bed.revision;
  }
  return s;
 }
 update(t,center,camera,ships,reefs,harbor,battle=false){
  const u=this.u;u.time.value=t;
  if(!this.watch)ambientSky(u,t,this.surface.direction??0);
  if(this.surface.t!==t)this.prepare(t,center,this.surface.direction??0,reefs,harbor);
  const motion=this.waterTime(t);
  u.fastSea.value=this.travel?.blur??0;
  this.bayWater?.advance(motion,this.surface);
  waterOffsets(u.currents.value,this.surface.origin[0]-(this.surface.offsetX||0),this.surface.origin[1]-(this.surface.offsetZ||0),motion);
  this.life.update(this.surface,ships,harbor||battle?null:this.watch);
  // Land streaming continues on a paused helm. Finish its contact sheet
  // with the same frozen tide and publish only complete texture layers.
  if(this.contact.advance(this.mesh.parent))u.coastPrint.value.needsUpdate=true;
  const focal=camera.position.distanceTo(center);
  // Keep the best sampling under the ships on a paused orbit, including
  // the transition between the deck and the exterior view.
  const origin=this.surface.origin;
  u.center.value.set(origin[0],origin[1]);
  const fine=this.target.width>=512;
  if(this.mesh.geometry.userData.fine!==fine){
   this.mesh.geometry.dispose();
   this.mesh.geometry=grid(fine);
  }
  const geometry=this.mesh.geometry;
  geometry.setDrawRange(0,visibleIndices(geometry,camera,origin));
  const washSize=washSpan(focal,harbor);
  u.patchOrigin.value.set(center.x,center.z);u.washSize.value=washSize;
  updateSpindrift(this,waterVertex,detailedSurface(null,this.waterShadow),focal);
  if(battle&&!harbor){
   if(this.sameWash(t,center,washSize,ships,reefs))return;
  }else if(this.lastWash)this.lastWash.length=0;
  this.paintWash(ships instanceof Map?ships.values():ships,reefs,washSize,center,motion);
 }
 paintWash(ships,reefs,washSize,origin,t){
  const c=this.ctx,pix=c.canvas.width,scale=pix/washSize;
  // Use the existing resolution budget. mirrorOn also changes when
  // looking from the deck, so it must not switch or recreate the sheet.
  const fine=(this.target?.width??1024)>=512;
  if(this.passage?.size!==fieldSize(fine)){
   this.u.wakeSheet.value?.dispose();
   const sheet=this.passage=new WakeWater(fine);
   const texture=new T.DataTexture(sheet.bytes,sheet.size,sheet.size,T.RGBAFormat);
   texture.magFilter=texture.minFilter=T.LinearFilter;
   texture.needsUpdate=true;
   this.u.wakeSheet.value=texture;
  }
  const field=this.passage;
  field.begin(origin,washSize);
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.fillStyle='#000';c.fillRect(0,0,pix,pix);
  c.setTransform(scale,0,0,scale,pix*.5-origin.x*scale,pix*.5-origin.z*scale);
  c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round';
  for(const s of ships){
   if(s.model&&!s.model.visible)continue;
   // A receding ship may be off the near sheet while its older turn
   // still crosses the field of view. Cull the wake by its deposits.
   field.add(s,t);
   if(Math.abs(s.x-origin.x)>washSize*.68+110||Math.abs(s.z-origin.z)>washSize*.68+110)continue;
   const w=s.beam,L=s.length;
   c.save();c.translate(s.x,s.z);c.rotate(s.h||0);c.scale(L*.73,w*1.59);
   const shade=c.createRadialGradient(0,0,0,0,0,1);shade.addColorStop(0,'#00ff00');shade.addColorStop(.33,'#00bc00');shade.addColorStop(.79,'#002700');shade.addColorStop(1,'#000000');
   c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
   // Resolve the entrained body at every quality. Cull only the thin
   // secondary breaking edges when the projected band is too small.
   paintWake(c,s,t,scale,this.surface,fine);
  }
  this.u.wakeFrame.value.set(field.x,field.z,1/field.span,field.active?1:0);
  if(field.active)this.u.wakeSheet.value.needsUpdate=true;
  this.life.paint(c,scale,origin,washSize);
  this.wash.needsUpdate=true;
 }
 reflect(renderer,camera){
  if(!this.u.mirrorOn.value)return;
  const mc=this.mirrorCamera;
  camera.updateMatrixWorld(true);
  mc.position.copy(camera.position);mc.position.y*=-1;
  const dir=camera.getWorldDirection(new T.Vector3());dir.y*=-1;
  mc.up.set(0,1,0).applyQuaternion(camera.quaternion);mc.up.y*=-1;
  mc.lookAt(dir.add(mc.position));mc.near=camera.near;mc.far=camera.far;
  mc.projectionMatrix.copy(camera.projectionMatrix);mc.updateMatrixWorld(true);
  this.u.mirrorMatrix.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);
  const plane=new T.Plane(new T.Vector3(0,1,0),.18).applyMatrix4(mc.matrixWorldInverse);
  const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant),m=mc.projectionMatrix.elements;
  const q=new T.Vector4((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
  clip.multiplyScalar(2/clip.dot(q));m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
  mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  const bay=this.bayWater;
  if(!bay)return drawReflectedObjects(this,renderer,mc);
  // The larger reflection with readable depth belongs to the visit. Do
  // not change the resolution used by the shared wake or geometry LOD.
  const target=this.target;
  try{
   this.target=bay.target;
   drawReflectedObjects(this,renderer,mc);
   bay.reflected(mc);
  }finally{this.target=target}
 }
}
