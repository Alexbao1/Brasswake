// Workboats do not use the gold-leaf atlas. Authored coordinates on a panel
// stay with that panel through furling, backing and every detail level.
export const HEMP=31, OAK=32, JIB=33;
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
   vec3 weave=albedo*bleach*(.81+.24*flax+.12*tex-.32*seam);
   weave*=.77+.23*smoothstep(.012,.039,fringe);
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
