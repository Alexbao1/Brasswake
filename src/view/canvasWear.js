// Workboats do not use the gold-leaf atlas. Authored coordinates on a panel
// stay with that panel through furling, backing and every detail level.
export const HEMP=31, OAK=32, JIB=33;
export const wearFunctions=`
 vec3 darn(vec3 fabric,vec2 p,vec2 extent,vec3 dye){
  vec2 edge=extent-abs(p);
  float d=min(edge.x,edge.y);
  vec2 pixel=max(fwidth(p),vec2(.00001));
  float w=max(pixel.x,pixel.y);
  float cover=smoothstep(-w,w,d);
  float hem=(1.-smoothstep(.004,.009+w,abs(d-.012)))*(1.-smoothstep(.005,.028,w));
  float stitch=step(.09,fract((edge.x<edge.y?p.y:p.x)*37.));
  vec3 mended=fabric*dye;
  mended*=1.+.15*smoothstep(.002,.009,d);
  mended=mix(mended,fabric*.23,hem*(.45+.51*stitch));
  return mix(fabric,mended,cover);
 }
`;
export const wearShader=`
 if(k==31.||k==33.){
   vec2 p=vStamp;
   vec2 cloth=p*vec2(8.,5.);
   vec2 w=max(fwidth(cloth),vec2(.00001));
   float edge=abs(fract(cloth.x)-.5);
   float seam=(1.-smoothstep(.013,.02+w.x,edge))*(1.-smoothstep(.09,.54,w.x));
   float bolt=floor(cloth.x+.5);
   float bleach=.938+.07*sin(bolt*43.12+2.*certificate.z);
   float flax=texture2D(patina,cloth*vec2(.43,.062)+certificate.yz).b;
   float fringe=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
   float salt=smoothstep(.61,.88,flax)*smoothstep(.58,1.,p.y);
   vec3 weave=albedo*bleach*(.81+.24*flax+.12*tex-.32*seam-.22*salt);
   weave*=.77+.23*smoothstep(.012,.039,fringe);
   // A darker flax offcut and a smaller, pale transverse repair. No stamped crest.
   float offset=.09*(certificate.y-.5);
   if(k==31.){
    vec2 a=p-vec2(.302+offset,.57);
    vec2 b=p-vec2(.746-offset,.773);
    weave=darn(weave,mat2(.996,.089,-.089,.996)*a,vec2(.081,.113),vec3(.58,.513,.422));
    weave=darn(weave,mat2(.982,-.188,.188,.982)*b,vec2(.104,.071),vec3(1.02,1.073,1.138));
   }else{
    vec2 a=p-vec2(.527+offset,.652);
    weave=darn(weave,mat2(.945,-.327,.327,.945)*a,vec2(.051,.097),vec3(.59,.54,.469));
   }
   diffuseColor.rgb=weave;
   rough=.97;metal=0.;spark=weave*.104;goldInk=vec3(0.);tattoo=0.;
 }else if(k==32.){
   // Coopered planks; scarfs are staggered so there is no tiled brick pattern.
   float strake=(vLocal.y-.0029*vLocal.x*vLocal.x)*1.98;
   float row=floor(strake);
   vec2 plank=vec2(.089*vLocal.x+row*.373+certificate.y,strake);
   vec2 woodD=max(fwidth(plank),vec2(.00001));
   vec2 gap=abs(fract(plank)-.5);
   vec2 caulk=(1.-smoothstep(vec2(.002,.018),vec2(.006,.04)+woodD,gap))*(1.-smoothstep(vec2(.022,.15),vec2(.114,.51),woodD));
   float grain=texture2D(patina,vec2(.047*vLocal.x,strake*.559)+certificate.yz).b;
   float strip=.978+.085*sin(14.3*row+certificate.z);
   diffuseColor.rgb*=strip*(.76+.42*grain+.12*tex)*(1.-.38*max(caulk.x,caulk.y));
   diffuseColor.rgb*=.72+.28*smoothstep(.5,2.2,vLocal.y);
   rough=.92;metal=0.;goldInk=vec3(0.);tattoo=0.;
 }
`;
