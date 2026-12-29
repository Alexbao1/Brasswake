import * as T from 'three';
import {clamp} from '../math.js';
import {volume} from './skyVolume.js';

// J2000 stars are directions on a unit sphere, not a scrolling decal.
// They share the same position transform, cloud extinction and lens
// response, including HIP 11767. There is no second "target" layer.
const vertex=`
uniform mat3 starFrame;
uniform float heightPixels,night,lensFilter;
uniform vec3 sunDir;
attribute vec2 photometry;
varying vec3 radiance;
varying float footprint;
${volume}
void main(){
 vec3 d=starFrame*position;
 vec3 ray=mat3(viewMatrix)*d;
 vec4 clip=projectionMatrix*vec4(ray,1.);
 gl_Position=clip.xyww;
 gl_PointSize=1.;radiance=vec3(0.);footprint=1.;
 if(ray.z>=0.||d.y<.054||any(greaterThan(abs(clip.xy),vec2(1.03*clip.w)))){gl_Position=vec4(0.,0.,2.,1.);return;}
 float depth=0.;
 for(int i=0;i<AIR_STEPS;i++){
  vec3 q;float wet,range,fine;
  depth+=sampleAir(d,(float(i)+.5)/float(AIR_STEPS),q,wet,range,fine);
  if(depth>4.8)break;
 }
 float air=smoothstep(.054,.30,d.y)*smoothstep(.037,.25,length(d-sunDir));
 float mag=photometry.x;
 float light=exp2(-.771*(mag-2.));
 float angular=heightPixels*.5*projectionMatrix[1][1]/max(.52,-ray.z);
 float size=(.00046+.00061*(1.-smoothstep(.5,5.9,mag)))*angular;
 float area=size*size,blur=area+.324;
 float brightness=clamp(.77*light,.032,1.73)*(area/blur);
 vec3 white=vec3(1.,.974,.913);
 vec3 blue=vec3(.596,.753,1.),warm=vec3(1.,.61,.38);
 float bv=photometry.y;
 vec3 color=bv<.45?mix(blue,white,smoothstep(-.28,.45,bv)):mix(white,warm,smoothstep(.45,1.7,bv));
 float filterGain=1.95*lensFilter*(1.-smoothstep(2.25,3.35,mag));
 radiance=color*brightness*air*exp(-depth*1.43)*max(smoothstep(.06,.79,night),filterGain);
 gl_PointSize=clamp(ceil(5.85*sqrt(blur)),3.,13.);
 footprint=gl_PointSize*gl_PointSize/blur;
}
`;
const fragment=`
varying vec3 radiance;
varying float footprint;
void main(){
 vec2 p=gl_PointCoord-.5;
 float r=dot(p,p)*footprint;
 gl_FragColor=vec4(radiance*(exp2(-r)+.035*exp2(-.27*r)),0.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function starsFrom(data){
 const n=data.stars.length;
 if(!n||n>24000)throw Error('星表未能读入');
 const xyz=new Float32Array(n*3),colors=new Float32Array(n*2);
 for(let i=0;i<n;i++){
  const [ra,dec,mag,ci]=data.stars[i];
  const a=Math.cos(dec);
  xyz[3*i]=a*Math.cos(ra);xyz[3*i+1]=a*Math.sin(ra);xyz[3*i+2]=Math.sin(dec);
  colors[2*i]=mag;colors[2*i+1]=clamp(ci??.38,-.4,2.3);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(xyz,3));
 g.setAttribute('photometry',new T.BufferAttribute(colors,2));
 if(data.littleDipper?.length===7&&data.littleDipper.every(i=>Number.isInteger(i)&&data.stars[i]))
  g.userData.bear=data.littleDipper.map(i=>data.stars[i]);
 return g;
}
export async function starAtlas(scene,u){
 const data=await new T.FileLoader().setResponseType('json').loadAsync('assets/night-sky.json');
 const field=new T.Points(starsFrom(data),new T.ShaderMaterial({
  uniforms:u,vertexShader:vertex,fragmentShader:fragment,
  depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
  premultipliedAlpha:true
 }));
 const size=new T.Vector2();
 field.onBeforeRender=renderer=>{
  u.heightPixels.value=renderer.getRenderTarget()?.height||renderer.getDrawingBufferSize(size).y;
 };
 field.frustumCulled=false;field.renderOrder=-999998;
 field.name='J2000 night sky';field.visible=u.lunar.value>.5||u.lensFilter?.value>.5;
 scene.add(field);
 return field;
}
