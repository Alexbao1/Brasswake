// The overcast is part of the common 3D sky. These are only the low
// sea mist and windblown virga between cloud base and water.
export const bankUniforms=`
uniform vec4 weatherArc,weatherShape,weatherFlow,weatherShade;
uniform vec3 weatherOrigin;
uniform vec4 weatherBolt;
`;

export const bankSky=`
uniform sampler2D seaNoise;
uniform vec2 weatherSlide;
float bankNoise(vec2 p){return texture2D(seaNoise,p).b-.5;}

// Distance above a low bank is measured in fractions of its apparent
// height, so wisps stay at sea level and never balloon up into thunderheads.
vec3 fogBank(vec3 air,vec2 p,float cover,float drift){
 vec2 q=p*vec2(.47,.21);
 float curl=bankNoise(q+vec2(drift,.13));
 float strand=bankNoise(p*vec2(.92,.56)+vec2(.17+2.*drift,.56)+.08*curl);
 float veil=bankNoise(p*vec2(1.31,1.77)-vec2(.26+drift,.45)+.09*strand);
 float endFade=1.-smoothstep(.71,1.06,abs(p.x+.08*curl));
 float top=.84-.36*p.x*p.x+.66*curl+.31*strand+.15*veil;
 float bank=1.-smoothstep(top-.27,top+.16,p.y);
 float line=1.-smoothstep(.015,.20,abs(p.y-top+.15));
 vec3 silver=mix(vec3(1.02,1.096,1.09),vec3(.119,.206,.284),night);
 vec3 foot=mix(vec3(.132,.237,.277),vec3(.027,.072,.104),night);
 float rift=1.-smoothstep(.03,.18,abs(p.y-.188-.18*strand-.08*curl));
 float glow=.054+.43*strand+.39*veil+.76*line+.17*rift;
 vec3 rolling=mix(foot,silver,clamp(glow+.23*smoothstep(.22,.74,p.y),0.,1.));
 float depth=endFade*bank*smoothstep(.0,.11,p.y);
 return mix(air,rolling,cover*depth);
}

// Follow a horizontal sightline into the mapped bank. Sample the first
// two levels of the same curved cloud shell there. Rain belongs to the
// underside of a loaded column, including the gaps between its lobes.
vec4 fallingRain(vec3 d,vec3 shade,vec3 lit,out float shaft){
 shaft=1.;
 if(weatherShape.x<.5||weatherShape.z>=.97||stormCentre.w<=.001||weatherArc.w<=.001||d.y<=0.)return vec4(0.);
 vec2 ray=d.xz/max(.0001,length(d.xz));
 float along=dot(ray,stormCentre.xy);
 float radius=max(.001,stormCentre.z);
 float across=ray.x*stormCentre.y-ray.y*stormCentre.x;
 if(along<=0.||abs(across)>1.44*radius)return vec4(0.);
 // Use the near half of the rain core; avoid a hard circle at tangency.
 shaft=max(.46,along-.48*radius*sqrt(max(0.,1.-across*across/(radius*radius*1.96))));
 float above=d.y*shaft/max(.001,length(d.xz));
 if(above>.94)return vec4(0.);
 float crosswind=ray.x*weatherFlow.y-ray.y*weatherFlow.x;
 vec2 lateral=vec2(-ray.y,ray.x);
 vec2 ground=ray*shaft;
 vec2 source=ground-lateral*(.53-above)*.22*crosswind;
 vec3 q;float wet,fine,wet2,fine2;
 float base=airAt(source,.5/float(AIR_STEPS),q,wet,fine);
 float belly=airAt(source,1.5/float(AIR_STEPS),q,wet2,fine2);
 float load=smoothstep(.015,1.65,base+.69*belly);
 float wetness=.6*wet+.4*wet2;
 float lip=.527+.124*smoothstep(.3,1.2,belly-base);
 // Curvature is shared with sampleAir. At long range the visible
 // descent shortens rather than leaving a strip under the cloud base.
 float height=above+.0023*shaft*shaft;
 float flank=smoothstep(0.,.31*radius,along)*(1.-smoothstep(1.12,1.44,abs(across)/radius));
 float density=flank*wetness*load*(1.-smoothstep(.68*lip,1.31*lip,height));
 if(density<.001)return vec4(0.);
 // Streaks use the SAME world-space source as their parent cloud.
 // Periodic integer frequencies remain continuous when drift wraps.
 vec2 uv=driftSky.xy+source/5.43;
 float band=bankNoise(uv*7.+.18*fine);
 float thread=bankNoise(uv*31.+.14*fine2+vec2(.038,-.013)*above);
 float silk=bankNoise(uv*77.+.21*thread+.048*above);
 float streak=clamp(.79+.67*band+.45*thread+.27*silk,.16,1.);
 float cover=density*streak*smoothstep(0.,.017,d.y)*(1.-smoothstep(.32,.97,weatherShape.z));
 float through=clamp(.09+.31*fine+.18*band-.13*load,.02,.41);
 vec3 grey=mix(shade,lit,through);
 vec3 bottom=mix(fogColor,grey,.44+.49*smoothstep(.01,.49,height));
 return vec4(bottom,cover);
}
vec3 weatherSky(vec3 air,vec3 d,float altitude){
 if(weatherArc.w<=.0)return air;
 float storm=weatherShape.x,depth=weatherShape.z;
 float drift=weatherFlow.z;
 float skyward=smoothstep(.0,.112,altitude);
 if(depth>.001){
  vec2 q=d.xz/(.43+d.y);
  float cloudlet=bankNoise(q*.388-weatherSlide);
  if(storm>.5){
   float t=.5/float(AIR_STEPS);
   float base=.465+1.115*t;
   vec2 ground=d.xz*(base*inversesqrt(d.y*d.y+.0046*base));
   vec3 seed=vec3(driftSky.xy+ground/5.43,.63*t+.12);
   cloudlet=mix(cloudlet,noiseAir(seed)-.5,.78);
  }
  vec3 haze=fogColor*(.99+.12*cloudlet);
  // The overcast comes from movingSky. Here only light scattered by
  // the drops close to the eye is added.
  if(storm>.5){
   float roll=sin(weatherFlow.w*.3926991+q.x*3.+q.y*4.);
   float scud=bankNoise(q.yx*1.63-weatherSlide.yx*6.+.24*cloudlet+.048*roll);
   vec3 low=mix(vec3(.024,.047,.074),vec3(.004,.009,.017),night);
   vec3 inRain=mix(low,haze,clamp(.14+.43*cloudlet+.24*scud+.60*exp(-d.y*11.),.04,.86));
   // In driving rain the far side of the bank is seen through a veil of
   // water, not through a bright strip below the first volume sample.
   air=mix(air,inRain,depth*skyward*(.36+.60*(1.-smoothstep(.14,.51,d.y))));
   if(weatherBolt.z>.001){
    float dx=weatherBolt.x*d.z-weatherBolt.y*d.x;
    float light=smoothstep(.57,.93,dot(d.xz,weatherBolt.xy))*weatherBolt.z*skyward;
    float fork=dx+.024*sin(d.y*37.+weatherBolt.w)+.011*sin(d.y*109.)+.006*scud;
    float arc=(1.-smoothstep(.001,.005,abs(fork)))*smoothstep(.035,.12,d.y)*(1.-smoothstep(.21,.32,d.y));
    air+=vec3(.54,.72,1.)*light*(arc+.36*(.69+scud)*exp(-dx*dx*9.));
   }
  }else air=mix(air,haze,depth*skyward*.85);
 }
 if(storm>.5)return air;
 float cover=weatherArc.w*(1.-smoothstep(.19,.92,depth));
 float h=altitude/weatherShape.w;
 if(cover<.001||h>1.48)return air;
 float x=atan(weatherArc.x*d.z-weatherArc.y*d.x,dot(d.xz,weatherArc.xy)+.0000001)/weatherArc.z;
 if(abs(x)>1.23)return air;
 cover*=1.-smoothstep(.97,1.21,abs(x));
 cover*=1.-smoothstep(2.25,3.12,abs(x)*weatherArc.z);
 return fogBank(air,vec2(x,h),cover,drift);
}
`;

// Directional shading on open water and short impact rings near the eye.
// The camera distance and the ship-relative patch are separate, so a
// change of zoom does not move the dark boundary across the chart.
export const bankWater=`
// A site can dry between hits. Each impact gets a new offset and
// lifetime within its cell. A second skew grid removes visible rows.
vec3 impactSeed(vec3 id){
 vec3 h=fract(id*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.xxy+h.yzz)*h.zyx);
}
float impactRing(vec2 p,float beat,float size,float width,float wet){
 vec2 cell=floor(p);
 vec3 seed=impactSeed(vec3(cell,18.7));
 float cycles=beat+floor(seed.y*170.);
 float at=weatherFlow.w*(cycles/256.)+seed.x;
 float loop=floor(at);
 vec3 q=impactSeed(vec3(cell,mod(loop,cycles)));
 float age=fract(at)*(1.16+.78*q.y);
 vec2 offset=fract(p)-(.216+.568*q.xy);
 float radius=.009+min(age,1.)*size*(.65+.35*q.z);
 float edge=1.-smoothstep(.0,width,abs(length(offset)-radius));
 float alive=smoothstep(.0,.096,age)*(1.-smoothstep(.12,1.,age));
 return edge*alive*smoothstep(.0,.21,wet+.22-q.z);
}
vec3 weatherWater(vec3 water,vec2 p,vec2 local,float distanceToEye){
 if(weatherArc.w<=.0)return water;
 float storm=weatherShape.x,wet=weatherShape.y;
 if(weatherShade.w>.001){
  vec2 relative=weatherOrigin.z>.5?p-weatherOrigin.xy:local;
  float radius=length(relative);
  float sight=dot(relative,weatherArc.xy)/max(.01,radius);
  float flank=smoothstep(weatherShade.x,weatherShade.y,sight);
  float fall=smoothstep(max(0.,weatherShade.z*.46),weatherShade.z+305.,radius);
  float cover=flank*fall*weatherShade.w;
  vec3 bank=mix(fogColor,vec3(.66,.78,.81)*mix(1.,.19,night),.65);
  vec3 shadow=water*vec3(.48,.59,.72)+vec3(.013,.022,.032)*(1.-night);
  water=mix(water,mix(bank,shadow,storm),cover*.71);
 }
 if(weatherBolt.z>.001){
  float shine=smoothstep(.53,1.,dot(normalize(p-cameraPosition.xz+vec2(.001)),weatherBolt.xy));
  water+=weatherBolt.z*(.036+.17*shine)*(water+vec3(.045,.071,.098));
 }
 if(storm>.5&&wet>.01&&distanceToEye<75.){
  float width=.017+.00041*distanceToEye;
  float ripple=impactRing(p*.93,342.,.147,width,wet);
  vec2 crossGrid=vec2(.811*p.x+.585*p.y,.811*p.y-.585*p.x);
  ripple+=.62*impactRing(crossGrid*1.424,465.,.132,width*1.28,wet);
  float splash=ripple*(1.-smoothstep(26.,75.,distanceToEye));
  water+=vec3(.141,.212,.22)*splash*wet*(1.-.55*night);
 }
 return water;
}
`;
