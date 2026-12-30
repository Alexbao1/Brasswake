import {volume} from '../skyVolume.js';
import {printShader} from './print.js';
import {guard} from './rays.js';
import {pupilShader,fringe} from './pupil.js';

export const vertex=/* glsl */`
void main(){gl_Position=vec4(position.xy,0.,1.);}
`;
// back is the display-referred colour just drawn by Finish. Additional
// live objectives use linear scene colour. Composite only the glass in
// display space. The frame and interface have their own subsequent passes.
const path=/* glsl */`
uniform sampler2D occlusion;
uniform mat3 mirror;
uniform float tangent,fogCover;
uniform bool hasAir;
const float pad=${guard};
${volume}
float transmission(vec2 q){
 vec2 uv=.5+.5*q/pad;
 // Sky materials leave far depth. Real rigging, land and hulls write it.
 if(texture2D(occlusion,uv).x<.99999982)return 0.;
 vec3 d=normalize(mirror*vec3(q*tangent,-1.));
 if(d.y<=0.)return 0.;
 float depth=0.;
 if(hasAir){
  for(int i=0;i<AIR_STEPS;i++){
   vec3 at;float wet,range,fine;
   depth+=sampleAir(d,(float(i)+.5)/float(AIR_STEPS),at,wet,range,fine);
   if(depth>5.)return 0.;
  }
 }
 return exp(-.98*depth)*(1.-smoothstep(.02,1.,fogCover));
}
`;

// Open the shutter on the LAST completed observation. Read a single
// colour sample from a dedicated target, never depth from the canvas.
export const shutter=/* glsl */`
uniform vec3 core;
${path}
void main(){
 float through=transmission(core.xy);
 gl_FragColor=vec4(through,0.,0.,1.);
}
`;

export const fragment=/* glsl */`
uniform sampler2D back,sea,reflected;
uniform vec2 screen;
uniform vec4 directUV;
uniform vec3 core;
uniform vec3 plumb;
uniform vec2 glint;
uniform float radius,lightness,film,emulsion,burn;
uniform bool reading,magnified,reduced,economy;
${path}
${printShader}
${pupilShader}
vec3 blurBack(vec2 uv){
 // Defocus only the world outside the eyepiece, before the 3-D fitting.
 vec2 n=vec2(1.,screen.x/screen.y)*radius*.0062/screen.x;
 vec3 b=.2*texture2D(back,uv).rgb;
 for(int i=0;i<8;i++){
  if(economy&&i==4)break;
  float a=2.39996*float(i);
  b+=(economy?.2:.1)*texture2D(back,uv+n*vec2(cos(a),sin(a))*sqrt(float(i)+.75)).rgb;
 }
 return b*(.91-.16*dot(uv-.5,uv-.5));
}
vec3 direct(vec2 p){
 if(magnified){
  vec3 c=texture2D(sea,.5+.5*p/pad).rgb;
  // Match the shoulder of the main scene while retaining the cut of
  // the wave at high power. Do not move the water to the star.
  c=max(vec3(0.),c);
  return pow(clamp(c*(2.37*c+.07)/(c*(2.17*c+.70)+.184),0.,1.),vec3(.455));
 }
 vec2 uv=directUV.xy+directUV.zw*p;
 return texture2D(back,uv).rgb;
}
vec3 rightGlass(vec2 p){
 vec3 c=max(vec3(0.),texture2D(reflected,.5+.5*p/pad).rgb);
 // A cool sunshade on the index mirror attenuates the blue sky less
 // than a white cloud, with a soft toe to keep night silhouettes.
 float up=(mirror*vec3(p*tangent,-1.)).y;
 float white=max(0.,c.r-.255*c.b);
 vec3 day=pow(c/(.64+c),vec3(1.07,.84,.76))*vec3(.21,.64,.87);
 day+=vec3(.73,.61,.56)*white/(white+.52);
 day*=1.28-.49*up;
 vec3 night=pow(c/(.74+c),vec3(.49))*vec3(.89,1.11,1.33);
 return mix(night,day,lightness);
}
vec3 spark(vec2 p,float pixel){
 float d=length(p),width=max(.0093,pixel*1.5);
 float point=1.-smoothstep(width-pixel,width+pixel,d);
 vec2 crossRay=abs(p);
 float scatter=line(.0017,min(crossRay.x,crossRay.y))*line(.047,d);
 scatter+=.57*line(.0018,abs(crossRay.x-crossRay.y))*line(.034,d);
 return vec3(1.,.951,.895)*(1.95*point+.28*scatter+.48*line(.017,d))+
        vec3(.72,.80,1.)*(.17*line(.036,d)+.066*line(.099,d));
}
vec3 glassEdge(vec3 c,vec2 p,float r,float px){
 float up=dot(p,glint);
 float shine=line(.045,up-.964)+.85*line(.085,up+.913);
 float meniscus=smoothstep(.76,1.,r);
 c*=1.-.38*meniscus+.065*shine;
 c+=vec3(.049,.11,.145)*meniscus;
 c+=vec3(.32,.69,.93)*(.12+.49*shine)*line(max(px,.0025),r-.954);
 c+=vec3(.66,.82,1.)*(.12+.085*up)*line(.012,r-.978);
 c+=vec3(.89,.98,1.)*shine*(.68*line(.005,r-.982)+.23*line(.034,r-.974))*(.31+.69*lightness);
 return c;
}
// Two short lengths of silver-edged black wire in the direct objective.
// Test world elevation with the same ray the cylindrical strip samples.
// Only the footprint is normalised to pixels, never the reference height.
vec3 levelWires(vec3 c,vec2 ray,float px){
 float h=dot(plumb,vec3(ray,1.));
 vec2 gradient=vec2(dFdx(h),dFdy(h));
 float x=-ray.x;
 if(x<.016||x>.32)return c;
 float d=abs(h)/max(.000001,length(gradient));
 if(d>3.)return c;
 float tail=min(x-.196,.311-x);
 float tip=min(x-.021,.146-x);
 float stop=smoothstep(-.6*px,.6*px,max(tail,tip));
 float foot=smoothstep(.068,.152,abs(x-.171));
 float steel=1.-smoothstep(.13+.22*foot,1.13+.22*foot,d);
 float silver=1.-smoothstep(.85+.29*foot,1.93+.29*foot,d);
 vec3 edge=mix(vec3(.65,.73,.74),vec3(.96,.86,.66),foot*.7);
 c=mix(c,edge,.66*stop*silver);
 return mix(c,vec3(.041,.052,.054),.96*stop*steel);
}
vec3 observe(vec2 p,float r,float pixel,float lod){
 // A matched pair of cylindrical strips in the high-power eyepiece.
 // Angular gain is fixed by the lenses, never by the size of an error.
 float slit=magnifier<2.?0.:(magnifier<8.?.60:.924);
 // A clear central lens samples the two heights. Its stop ends before
 // the minor axis of the orbit, so the ellipse cannot fold at the waist.
 slit*=1.-emulsion*smoothstep(.042,.142,abs(p.x));
 float slitWidth=mix(.188,.058,emulsion);
 float u=exp2(-sq(p.y/slitWidth));
 float strip=1.-slit*u;
 float jac=strip+1.3863*slit*sq(p.y/slitWidth)*u;
 vec2 ray=vec2(p.x,p.y*strip);
 float rim=smoothstep(.69,1.,r);
 ray*=1.+rim*rim*.041;
 // The sky, the stellar point and its occulting depth share the same
 // index ray at all film positions. No lateral displacement at the join.
 vec2 offset=ray-core.xy;
 vec2 image=vec2(offset.x,offset.y/max(.045,jac));
 float silver=silverArea(ray.x);
 vec3 seaRay=vec3(0.),skyRay=vec3(0.);
 float spread=${fringe}*rim;
 if(silver<1.){
  seaRay=direct(ray);
  if(r>.69)seaRay.rb=mix(seaRay.rb,vec2(direct(ray*(1.-spread)).r,direct(ray*(1.+spread)).b),rim*.76);
 }
 if(silver>0.||emulsion>0.){
  skyRay=rightGlass(ray);
  if(r>.69)skyRay.rb=mix(skyRay.rb,vec2(rightGlass(ray*(1.-spread)).r,rightGlass(ray*(1.+spread)).b),rim*.76);
 }
 // Approximate linear irradiance after the two objectives' separate
 // display curves. Coefficients sum to one even at the centre of the field.
 vec3 c=sqrt(mix(seaRay*seaRay,skyRay*skyRay,silver));
 if(emulsion>0.){
  vec3 cold=skyRay*vec3(.28,.31,.37)+vec3(.002,.034,.082);
  vec3 stain=max(vec3(0.),seaRay*vec3(.54,.73,.87)-vec3(.103,.103,.093));
  float band=(1.-smoothstep(.035,.43,abs(p.y)))*(1.-smoothstep(.55,1.,r));
  c=mix(c,mix(cold,stain,(1.-silver)*(.16+.51*band)),emulsion);
 }
 if(film>0.){
  vec2 f=stock(p,lod).rg;
  float haze=.017+.017*fleck(.62*p);
  c=mix(c,c*vec3(.86,.94,.97)+vec3(.018,.028,.035)+haze,film);
  c+=fibres(p,r,f,0.,lightness)*film;
 }
 vec3 pointLight=vec3(0.);
 if(core.z>.5&&(emulsion>0.||(silver>0.&&length(image)<.31))){
  float pass=transmission(ray);
  if(pass>0.){
   // Sensitivity rolls off into the shadows. Thin cirrus softens a real
   // point, whereas a deck stay or opaque cloud still blocks all light.
   float signal=pow(pass,mix(.69,.43,emulsion))*smoothstep(.006,.046,pass);
   // In bare glass the core concentrates the light that would scatter
   // in the tissue. Keep its halo, cloud transmission and wire independent.
   float bare=sqrt(silver)*(1.+1.22*line(.014,length(image)));
   pointLight=spark(image,pixel)*(signal*mix(bare,1.,emulsion));
   if(emulsion>0.){
    float r2=length(offset);
    float v=veil(offset);
    float billow=fleck(offset*.48);
    vec3 gas=vec3(.46,.64,.82)*(.30*line(.23,r2)+.32*v*line(.54,r2)+.047*line(.88,r2))*(.56+billow);
    c+=emulsion*(gas+deposit(offset,lod,0.,pixel,0.))*signal;
   }
  }
 }
 // Silver sits over the diffuse film image but under the index glint.
 // Even a core crossing the wires remains luminous.
 if(dot(plumb,plumb)>.5)c=levelWires(c,ray,pixel);
 return glassEdge(c+pointLight,p,r,pixel);
}
void main(){
 vec2 uv=gl_FragCoord.xy/screen;
 vec2 p=(uv-vec2(.5,.54))*screen/radius;
 float r=length(p);
 vec3 color;
 if(r>1.011){
  color=blurBack(uv);
 }else{
  float px=1./radius;
  float lod=max(0.,log2(.5*float(textureSize(tissue,0).x)*px));
  color=reading?readPlate(p,r,px,lod):observe(p,r,px,lod);
  if(!reading&&burn>0.){
   vec3 printout=developed(p,lod,0.,px);
   // The silver and wet tissue take the image at slightly different
   // rates. Nothing moves in from a screen-space circle or a side slot.
   float reaction=clamp(.18+.62*r+.38*fleck(p*.62)-.69*stock(turn(p,orbit),lod).b,0.,1.);
   float fixedSilver=smoothstep(.37*reaction,.63+.37*reaction,burn);
   float sweep=reduced?burn:fixedSilver;
   float warmth=reduced?0.:4.*sweep*(1.-sweep);
   color=mix(color,printout,sweep)+warmth*vec3(.31,.117,.036)*(.68+.47*printout.r);
  }
  // Film shoulder, preserving the difference between silver grains at
  // the extremities instead of clipping both caps to opaque white.
  vec3 d=max(color-.72,vec3(0.));
  color=min(color,vec3(.72))+.28*d/(d+.28);
 }
 gl_FragColor=vec4(color,1.);
}
`;
