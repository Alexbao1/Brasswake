import * as T from 'three';
import {weathering} from '../game/keel.js';
import {isWorkboat} from '../game/workboat.js';
import {wearFunctions,wearShader} from './canvasWear.js';

// One material for a whole vessel, with the same program as the harbour.
// UVs live in keel coordinates. Roll, mast movement, repainting and camera
// distance cannot shuffle the deep chips in a given batch of varnish.
export function launchMaterial(base,v,s){
 const working=isWorkboat(v);
 if(!base?.isMeshStandardMaterial||(!v.keel&&!working))return base;
 const mat=base.clone(),stamp=v.keel?.pattern??0;
 const grain=new T.Vector4(v.keel?weathering(v):0,stamp%100/100,Math.floor(stamp/100)*.01,s.length);
 mat.customProgramCacheKey=working?()=>base.customProgramCacheKey()+'-hemp1':base.customProgramCacheKey;
 mat.onBeforeCompile=shader=>{
  base.onBeforeCompile(shader);
  if(working){
   shader.fragmentShader=wearFunctions+shader.fragmentShader.replace('// ship surface',wearShader+'\n   // ship surface');
  }
  shader.uniforms.certificate.value=grain;
 };
 return mat;
}

export const saltAndWear=`
  // xyz are varnish loss, pattern offsets. w is the waterline length.
  float erosion=0.;
  if(certificate.w>0. && (k==0.||k==18.||k==6.||k==13.||k==14.||k==15.||k==16.||k==3.)){
   vec2 locus=certificate.yz;
   float age=certificate.x;
   vec2 panel=vec2(vLocal.x+.197*vLocal.z,vLocal.y+.097*vLocal.z);
   vec2 slip=panel*vec2(.019,.047)+locus;
   vec4 whorl=texture2D(patina,slip);
   vec4 pit=texture2D(patina,panel*vec2(.489,.873)+locus*5.01);
   float lip=1.-smoothstep(.16,1.56,abs(vLocal.y-.88-(whorl.b-.5)*.73));
   float cut=pow(clamp(abs(vLocal.x)*2.08/certificate.w,0.,1.),3.);
   float water=1.-smoothstep(1.,6.24,vLocal.y);
   float close=1.-smoothstep(.02,.189,fwidth(panel.y));
   // The hide underneath a living hull has constellations, never patches of rust.
   if(k==14.||k==15.){
    float specks=smoothstep(.658,.797,.49*whorl.b+.51*pit.b);
    float iris=.56*whorl.b+.39*whorl.r;
    float ink=smoothstep(.441,.674,iris+.24*(pit.b-.5));
    diffuseColor.rgb*=mix(vec3(.739,.86,.84),vec3(1.24,1.13,1.21),ink);
    spark+=albedo.bgr*vec3(.096,.449,.461)*specks*(1.-age*.69);
   }else{
    float resistance=k==13.?.54:k==3.||k==16.?.42:1.;
    float exposed=age*resistance*(.671+.38*cut+.571*lip+.192*water);
    float graze=texture2D(patina,vec2(panel.x*.141,panel.y*1.869)+locus).b;
    float wash=smoothstep(.132,.778,whorl.b*.38+pit.b*.28+graze*.34);
    float scale=clamp(exposed*wash,0.,1.);
    float loss=dot(vec3(whorl.b,pit.b,graze),vec3(.399,.317,.284));
    loss+=.219*close*(pit.a-.5)+.091*(rain-.5)+.063*(grime.a-.12);
    float edgeLine=.938-.317*exposed;
    float mark=smoothstep(edgeLine-.026,edgeLine+.042,loss)*smoothstep(0.,.26,age);
    float scar=smoothstep(.718,.978,graze+.093*pit.a)*smoothstep(.137,.51,exposed)*close;
    erosion=clamp((mark+.92*scar)*(.699+.239*lip+.19*cut),0.,.94);
    vec3 bare=mix(vec3(.063,.034,.024),vec3(.484,.276,.113),.47*graze+.46*pit.a);
    if(k==13.||k==3.||k==16.)bare=mix(albedo*vec3(.422,.373,.291),vec3(.7,.531,.39),pit.b);
    if(k==6.)bare=mix(vec3(.03,.028,.024),vec3(.162,.041,.012),wash);
    vec3 chalk=vec3(.38,.445,.363);
    vec3 fade=mix(diffuseColor.rgb,diffuseColor.rgb*.711+chalk*.411,scale*(.637+.31*lip));
    float verdigris=smoothstep(.36,.793,whorl.b+.25*(rain-.5))*lip*age;
    diffuseColor.rgb=mix(mix(fade,vec3(.113,.216,.157),verdigris*.74),bare,erosion);
    metal=mix(metal,.21,erosion);
    rough=mix(rough,.773,clamp(erosion+.412*scale,0.,1.));
    spark*=1.-erosion*.89;
   }
  }`;
