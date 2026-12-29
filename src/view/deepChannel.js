import {BED_SPAN} from './seaState.js';

// Split the directional slope into the part that receives broad sky
// radiance and the short, steeper ripples that catch the sun. Both are
// evaluated on the displaced vertices with the original packet gains.
export const windSlope=`
#ifdef CHANNEL_DEPTH
 varying vec3 channelWave;
#endif
`;
export const windShoulder=`
#ifdef CHANNEL_DEPTH
   vec4 detail=fine*vec4(.06,.66,.83,.86);
   channelWave=vec3(slope-vec2(dot(detail,wx),dot(detail,wz)),
      crossRise.x*chopGain.x+.37*swell.w*swellGain.w)*swellLee;
#endif
`;

// The same angle and chart apply to the offshore and harbour lobes.
// Only fine water has this shader variant. No second image, clock or waves.
export const channelHeader=`
#ifdef CHANNEL_DEPTH
 uniform sampler2D channelMap;
 float channelAngle(){
  // Use the lens direction for the transition, never a screen-height band.
  float lifted=smoothstep(.365,.832,viewMatrix[1].z);
  float clearDay=smoothstep(.04,.302,sunDir.y)*(1.-smoothstep(.28,.585,cloud));
  float veil=max(rough,weatherShape.z);
  return lifted*clearDay*(1.-night)*(1.-smoothstep(.01,.61,veil));
 }
 // Sun glints sample a narrow lobe of the residual capillary slopes.
 // The sky is a larger emitter. Its cooler highlights last beyond
 // the lit face, including in the lee between piles.
 vec3 surfaceGlints(vec3 view,vec2 current,vec2 micro,float wind,float edge,float footprint){
  vec2 skyAxis=.38*sunDir.xz-view.xz;
  skyAxis*=inversesqrt(.053+dot(skyAxis,skyAxis));
  vec2 required=(view.xz+sunDir.xz)/max(.53,sunDir.y+view.y);
  vec2 glintAxis=required*inversesqrt(.04+dot(required,required));
  vec2 mismatch=required-3.*current-2.45*micro;
  float lobe=1./(1.+3.1*dot(mismatch,mismatch));
  // A rising facet can carry a knot of sunlit ripples. Troughs still
  // see a broad sky, not the same layer of bright glitter.
  float lift=dot(current,glintAxis);
  float towards=dot(micro,glintAxis)+.054*lift/(.065+abs(lift));
  // Mips average small facets. Broaden their lobe as the footprint
  // grows, then fade it out where the surface no longer resolves them.
  float wide=smoothstep(.20,.54,footprint);
  float fleck=smoothstep(.143,.23,towards+.035*edge+.018*wide);
  float skyRim=dot(micro,skyAxis)+.3*dot(current,skyAxis);
  float fineSky=smoothstep(.002,.168,skyRim+.016);
  float clear=1.-smoothstep(.25,1.43,footprint+.37*fastSea);
  float split=(.31+.69*wind)*(.045+.955*edge*edge);
  vec3 blue=vec3(.023,.054,.061)*tint*(.58+.91*edge)*(.74+.26*wind);
  vec3 warm=sunColor*directGain*(1.-cloud);
  return blue*mix(.155,fineSky,.35+.55*clear)+
    warm*split*lobe*lobe*(.054+5.4*fleck*fleck*clear);
 }
#endif
`;

// waveFace.xy = signed derivatives in world XZ; z is the mesh height;
// w is the travelling short crest contribution of the SAME vertices.
export const channelLight=`
#ifdef CHANNEL_DEPTH
    float downLook=channelAngle()*smoothstep(.365,.659,view.y);
    vec3 depthBody=vec3(0.);
    vec2 faceSlope=vec2(0.);
    float brightFace=0.,windRange=0.;
    float bedLight=0.;
    if(downLook>0.){
     // The broad shelf controls shelter, not visibility of the seabed.
     // Null soundings mean >= 9 m, including the dredged moorings.
     float metres=clamp((86.-118.*bed.g)*.16,0.,9.);
     if(onChart>.5){
      metres=9.;
      if(bed.g>.215){
       vec2 here=(p-bedOrigin)/${BED_SPAN.toFixed(1)};
       metres*=1.-texture2D(channelMap,here).r;
      }
     }
     // Refraction reduces the difference between a vertical ray and a
     // slant path. Sunlight has to cross the water twice to show sand.
     float pathInWater=metres*inversesqrt(.44+.56*view.y*view.y);
     bedLight=exp2(-.62*pathInWater)*(1.-smoothstep(5.2,8.5,metres));
     float shelterGain=(1.-.78*haven)*(1.-.68*max(shade,pile));
     float heightScale=1./max(.22,energy*sqrt(lee));
     float swellGain=shelterGain*(1.-smoothstep(1.5,7.8,px));
     vec2 facing=-channelWave.xy*heightScale;
     faceSlope=-waveFace.xy*heightScale;
     float lit=dot(facing,sunDir.xz);
     float skySide=dot(facing,view.xz);
     float comb=channelWave.z*heightScale;
     float shapeLight=clamp(5.41*lit-5.66*skySide+1.85*comb+.082*peak,-.52,.74);
     float facet=clamp(.54*facetLight+.39*fold,-.22,.19);
     vec3 pigment=mix(deep,volumeColor,.72)*vec3(.418,.491,.437);
     float penumbra=smoothstep(-.48,.6,shapeLight);
     vec3 volume=pigment*(.77+.27*sunlit)*(.91+swellGain*shapeLight*.94);
     // Follow the roll-over of the actual short swell. The projected
     // mesh slope displaces the turn where crossing waves steepen it.
     // Only a positive crest bends sky light onto its raised shoulder.
     vec2 travel=vec2(seaX.x,seaZ.x);
     travel*=inversesqrt(.0001+dot(travel,travel));
     float side=clamp(5.4*dot(travel,sunDir.xz-.91*view.xz),-1.,1.);
     float along=dot(travel,faceSlope);
     float turn=.88*along/(.136+abs(along))-.57*chopTilt.x+.09*chopTilt.y-.14*tilt.w+.68*facet;
     float crestPower=smoothstep(.51,.97,ss.x)*swellGain*
       smoothstep(.18,.94,.17*setSea.x+.15*sh.w+.19*sh.z+.185*ss.x+.21*ss.y+1.37*comb+1.58*facet);
     float ramp=turn*side;
     float width=.167+.16*min(px,1.5);
     float rim=1.-smoothstep(.0,width,abs(turn-.08*side));
     float lean=(1.-smoothstep(.07,.75,abs(turn)))*clamp(5.*ramp,-1.,1.);
     // A steep offshore face already breaks the light. Do not trace its
     // tiny subpixel folds again or paint a contour on a breaking sea.
     float bend=crestPower*(.61+.39*abs(side))*(1.-.68*exposedSea(bed.r));
     volume*=1.+.4*bend*lean;
     volume+=vec3(.038,.07,.068)*bend*rim*(.8+1.83*facet)*sunlit*tint;
     volume*=1.+facet*(.46+.54*penumbra);
     // Shelter attenuates the larger facets. Leave capillary ripples
     // under the pier and the original bubbles, wakes and contact lace.
     depthBody=mix(volume,bottom*vec3(.53,.53,.62),bedLight*.73);
     brightFace=smoothstep(-.31,.63,shapeLight+1.95*comb+.64*(waveFace.w*heightScale)+
       bend*(.38*rim+.17*lean));
     windRange=swellGain;
     vec2 flecks=(n.xz+slope)*.67+.14*grain;
     vec3 sunFlakes=surfaceGlints(view,faceSlope,flecks,swellGain,brightFace,px);
     vec3 surface=depthBody*(1.-stamp.g*.86);
     surface=mix(surface,ambientSea,skyWeight*(1.-.71*foam));
     surface=surface*(1.-objectWeight)+localReflection+sparkle+sunFlakes*(1.-stamp.g*.78);
     waterColor=mix(waterColor,surface,downLook);
    }
#endif
`;
