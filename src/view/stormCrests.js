// The wind acts on each advancing ridge, not all high pixels. Low tiers
// retain the same displaced grid and use its existing crest and normals.
// Fine water carries the signed gradient of the long waves and a weighted
// negative second derivative. A trough has the opposite curvature.
export const stormVarying=`
#ifdef CHANNEL_DEPTH
 varying vec4 stormLip;
#endif
`;
export const stormVertex=`
#ifdef CHANNEL_DEPTH
   stormLip=vec4(0.);
   if(rough>.055&&inHarbor<.5){
    vec4 shoulder=rise*vec4(1.,1.,.79,.43);
    vec4 convex=low*swellGain*(sw+4.*sharp*(2.*sw*sw-1.));
    stormLip.xy=vec2(dot(shoulder,swellX),dot(shoulder,swellZ))*swellLee;
    stormLip.z=dot(convex,vec4(.104,.251,.31,.362))*swellLee;
    stormLip.w=stormExposure(shoaling)*swellLee;
   }
#endif
`;

// The first band travels downwind. The second runs across the wind,
// using whole turns so rebasing and wrapped phases cannot cut a streak.
export const stormCaps=`
#ifdef CHANNEL_DEPTH
     breakerZone=stormLip.w*reach;
     if(breakerZone>0.){
      vec2 windAxis=mat2(.982,.189,-.189,.982)*vec2(swellX.x,swellZ.x)*24.033;
      vec2 face=stormLip.xy+.154*(waveFace.xy-stormLip.xy);
      // Projected downhill slope changes sign at the moving crest. The
      // short sea, bow waves and the group envelope corrugate the rim.
      float run=-dot(face,windAxis);
      float turn=stormLip.z+.096*breakers;
      float heave=smoothstep(.01,1.24,peak+.18*turn);
      float steep=smoothstep(.037,.215,abs(run)+.09*turn);
      float banked=smoothstep(.03,.94,turn+.16*peak);
      float feed=smoothstep(.145,.874,turn+.148*peak+.49*gust+.32*(a.b-.5));
      vec2 spitUV=vec2(phase.x+phase.y,shortPhase.y+phase.x-phase.y-2.*phase.z)*.15915494;
      spitUV+=.077*(c.rg-.5)+.022*(b.gr-.5);
      float spit=textureLod(seaNoise,spitUV,clamp(log2(max(.031,px)*45.)+fastSea,0.,8.)).b-.5;
      float sheet=run-.008+.033*(c.b-.5)+.015*(e.b-.5)+.016*gust+.020*spit;
      float span=.012+.008*banked+.006*heave+.018*blur;
      float edge=1.-smoothstep(.001,span,abs(sheet));
      float wisp=smoothstep(-.014,.028,sheet)*(1.-smoothstep(.024,.116+.045*gust,sheet));
      float islands=smoothstep(.16,.8,.54+1.35*(c.b-.5)+1.22*(b.b-.5)+.95*gust+.41*breakers);
      float threads=smoothstep(.033,.94,mottle+.81*(e.b-.5)+.64*(g.b-.5)+.42*gust+.96*spit);
      float sprayTail=wisp*threads*(.19+.26*fringe+.36*spit);
      float lace=edge*(.28+.68*threads+.29*fringe);
      float strip=feed*(.17+.83*islands)*(lace+sprayTail);
      strip*=smoothstep(-.12,.55,peak+.22*breakers)*(1.-smoothstep(1.75,6.5,px))/(1.+.93*blur);
      float crossBreak=cap*clamp(.144+.238*heave+.171*islands+.74*spit+.315*(e.b-.5),.072,.96);
      cap=mix(cap,max(crossBreak,strip),breakerZone);
      // Cloud light filters through the upper face. Give the upwind
      // hollow a distinct side, even when the sun is behind the viewer.
      float sky=clamp(.46+.49*run/(.088+abs(run))-.86*dot(face,sunDir.xz),0.,1.);
      windward=(.22+.78*sky)*(.34+.66*steep)*(.96+.36*spit+.22*(c.b-.5));
      underLip=heave*(.31+.69*banked)*(.31+.69*sky)*(.84+.26*gust+.23*fringe+.25*spit);
      leeward=.25+.75*smoothstep(-1.31,.86,peak);
     }
#endif
`;

export const stormLight=`
#ifdef CHANNEL_DEPTH
    if(breakerZone>0.){
     // Preserve reflected ships and dark waterline contacts. The water
     // only receives the prevailing ambient sky; no independent sun.
     float cover=breakerZone*(1.-objectWeight)*(1.-.86*stamp.g);
     vec3 passing=waterColor*vec3(.63,.59,.57)*(.69+.28*leeward+.37*windward);
     vec3 lit=vec3(.016,.043,.033)*windward+vec3(.025,.10,.062)*underLip;
     waterColor=mix(waterColor,passing+lit*sunlit*mix(vec3(1.),tint,.53),cover);
    }
#endif
`;
