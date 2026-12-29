import * as T from 'three';
import {airColumn,side,levels,steps,vapour} from '../game/cloudField.js';
import {watchSky} from '../game/almanac.js';

// A ray crosses the curved cloud shell at several heights. The two
// advected noise scales are sampled at *world positions*, never at UVs
// on a skybox. Tide, heading, aspect ratio and sun direction cannot drag
// a bank across a fixed coast. Keep the density math in sync with skyDepth.
export const volume=`
uniform highp sampler3D vapour;
uniform vec4 driftSky,stormCentre;
const int AIR_STEPS=${steps};
float noiseAir(vec3 q){return textureLod(vapour,q,0.).r;}
// Both the observer ray and the foot of the rain shaft use the same
// kilometre coordinates, relative humidity and advected air column.
float airAt(vec2 p,float t,out vec3 q,out float wet,out float fine){
 q=vec3(driftSky.xy+p/5.43,.63*t+.12);
 float m=noiseAir(q);
 fine=noiseAir(vec3(driftSky.zw+p.yx/1.627,t+.237));
 wet=stormCentre.w*(1.-smoothstep(.78,1.43,length(p-stormCentre.xy)/stormCentre.z+(fine-.5)*.63));
 float rim=t-.4;
 float mass=.76*m+.24*fine-.527-.82*rim*rim+wet*(.31+.21*t);
 return max(0.,mass)*10.2;
}
float sampleAir(vec3 d,float t,out vec3 q,out float wet,out float distance,out float fine){
 float height=.465+1.115*t;
 distance=height*inversesqrt(d.y*d.y+.0046*height);
 return airAt(d.xz*distance,t,q,wet,fine);
}
`;

// Front-to-back light integration. A second sample in the direction of
// the luminary distinguishes sun-facing edges from the bellies of clouds.
export const scatter=`
vec4 fallingRain(vec3 d,vec3 shade,vec3 lit,out float shaft);
vec3 movingSky(vec3 air,vec3 d,vec3 sun,float high,float alignment){
 vec3 lightDir=normalize(sun+vec3(.0,.17,.0));
 vec3 offset=lightDir.xzy*vec3(.043,.043,.136);
 float lo=1.-high,back=pow(max(0.,alignment),9.);
 vec3 lit=mix(vec3(1.42,.717,.368),vec3(1.37,1.45,1.66),high);
 vec3 shade=mix(vec3(.092,.096,.186),vec3(.092,.172,.31),high);
 lit=mix(lit,vec3(.054,.108,.203),night);
 shade=mix(shade,vec3(.009,.019,.046),night);
 vec3 silver=mix(vec3(1.83,1.51,1.24),vec3(.080,.168,.292),night);
 vec3 smoke=mix(vec3(.034,.065,.097),vec3(.004,.009,.018),night);
 float visibility=1.;
 float shaft;
 vec4 drops=fallingRain(d,shade,lit,shaft);
 float inFront=1.;
 vec3 color=vec3(0.);
 float horizon=smoothstep(.0,.058,d.y);
 for(int i=0;i<AIR_STEPS;i++){
  float t=(float(i)+.5)/float(AIR_STEPS);
  vec3 q;float wet,range,fine;
  float tau=sampleAir(d,t,q,wet,range,fine);
  if(tau<=.0001)continue;
  // Erode lit rims with higher frequencies of the same 3-D field.
  float shape=noiseAir(q+offset);
  vec3 edge=q*4.+vec3(.12,.0,.52)+.173*fine;
  float curl=noiseAir(edge);
  float lace=noiseAir(edge*3.+.56*curl);
  float ripples=(curl-.5)*.61+(lace-.5)*.21;
  float forward=smoothstep(-.014,.28,noiseAir(q)-shape+.46*(curl-.5));
  float bright=clamp(.01+.78*t+.45*forward+.47*(fine-.45)+ripples-tau*.122,.025,1.);
  float litRim=forward*back*directGain*(.42+.7*high);
  vec3 puff=mix(shade,lit,bright)+silver*(.18+.37*lo)*litRim;
  vec3 rain=mix(smoke,puff,clamp(.07+.58*t+.093*forward+.271*ripples,.01,.94));
  // The same puffs remain visible across the wet edge. Darken the
  // undersides first, keeping a shared silver rim on the sunward side.
  float loaded=wet*(.68+.32*smoothstep(.08,1.8,tau));
  puff=mix(puff,rain,loaded);
  if(weatherBolt.z>.001){
   float flash=smoothstep(.58,.99,dot(d.xz,weatherBolt.xy));
   puff+=vec3(.19,.27,.43)*flash*weatherBolt.z*loaded*(.56+.44*curl);
  }
  float haze=(1.-exp(-range*.079))*(1.-.74*wet);
  puff=mix(puff,fogColor,haze);
  float transmission=exp(-tau);
  color+=puff*visibility*(1.-transmission);
  if(drops.a>.001){
   float nearCloud=1.-smoothstep(shaft*.76,shaft*1.04,range*length(d.xz));
   inFront*=mix(1.,transmission,nearCloud);
  }
  visibility*=transmission;
  if(visibility<.006)break;
 }
 // A separate, much higher veil blows across breaks in the cumulus.
 vec2 e=d.xz*inversesqrt(d.y*d.y+.026);
 vec2 uv=vec2(.14*e.x+.245*e.y,.49*e.x-.28*e.y)+driftSky.xy;
 float highTuft=noiseAir(vec3(uv,.38));
 float cirrus=noiseAir(vec3(uv*vec2(1.,5.)+.33*highTuft,.7));
 float thin=smoothstep(.545,.805,.67*highTuft+.33*cirrus)*.24;
 // The pale veil attenuates the light behind it rather than adding
 // another bright halo around the destination star.
 air=mix(air,mix(shade,lit,.70),thin);
 vec3 sky=mix(air,color+air*visibility,horizon);
 return mix(sky,drops.rgb,drops.a*mix(1.,inFront,horizon));
}
`;

export function skyUniforms(){
 const tex=new T.Data3DTexture(vapour(),side,side,levels);
 tex.format=T.RedFormat;
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
 tex.magFilter=tex.minFilter=T.LinearFilter;
 tex.needsUpdate=true;
 return {vapour:tex,driftSky:new T.Vector4(),stormCentre:new T.Vector4(0,0,1,0),
   starFrame:new T.Matrix3(),heightPixels:900};
}
export function moveSky(u,watch,air){
 const {lat,sidereal}=watch;
 const c=Math.cos(sidereal),s=Math.sin(sidereal),a=Math.cos(lat),b=Math.sin(lat);
 u.starFrame.value.set(-s,c,0, a*c,a*s,b, b*c,b*s,-a);
 u.driftSky.value.fromArray(air.flow);
 u.stormCentre.value.fromArray(air.front);
}
export function ambientSky(u,t,wind){
 moveSky(u,watchSky(5062.5+t),airColumn(t,null,wind,null));
}
