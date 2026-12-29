import * as T from 'three';
// Tileable spectral slope atlas, two disjoint wavenumber bands, no photographs.
// Each pair stores x/z slopes. Motion is advection of different wave groups
// by the original surface clock. Keep the game mesh / wave pressure / wake.
let cachedSlopes;
function slopePixels(){
 let state=3229340,rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const n=256,f=new Float32Array(n*n*4),bytes=new Uint8Array(f.length);
 for(let layer=0;layer<2;layer++){
  for(let i=0;i<74;i++){
   const a=rand()*Math.PI*2,r=3.5*(1+layer*2)*Math.pow(5.6,rand()),k=2*Math.PI/n;
   const x=Math.round(r*Math.cos(a)),z=Math.round(r*Math.sin(a)),u=Math.cos(x*k),v=Math.sin(x*k),phase=rand()*6.283;
   const ax=x/r*(.56+rand()*.87),az=z/r*(.56+rand()*.87);
   for(let j=0;j<n;j++){
    let t=j*z*k+phase,c=Math.cos(t),s=Math.sin(t);
    for(let m=0,p=4*j*n+layer*2;m<n;m++,p+=4){
     f[p]+=ax*c;f[p+1]+=az*c;
     const b=c*u-s*v;s=s*u+c*v;c=b;
    }
   }
  }
 }
 for(let i=0;i<f.length;i++)bytes[i]=Math.max(0,Math.min(255,Math.round(127.5+10.1*f[i])));
 return bytes;
}
function slopeTexture(){
 // Keep the small deterministic CPU atlas across resize. Texture ownership
 // and all GPU allocations end with this visit.
 const tex=new T.DataTexture(cachedSlopes??=slopePixels(),256,256,T.RGBAFormat);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true;
 return tex
}
const head=`
#include <packing>
uniform mat4 bayShadowProj,bayMirrorInverse;
uniform sampler2D baySlope,baySunMap,bayMirrorDepth;
uniform float bayWeight,bayPhase,bayShadowOn;
uniform vec2 bayUV[3];
const vec3 bayTune=vec3(.99,.89,.98);
float dockLit(vec3 wp){
 if(bayShadowOn<.5)return 1.;
 vec3 a=(bayShadowProj*vec4(wp,1.)).xyz;
 if(a.z<=0.||a.z>=1.||max(abs(a.x-.5),abs(a.y-.5))>.499)return 1.;
 vec2 stepUV=1./vec2(textureSize(baySunMap,0));
 // Filter tall sails more than footings that actually touch the water.
 float blocker=max(0.,a.z-unpackRGBAToDepth(texture2D(baySunMap,a.xy)));
 float penumbra=clamp(1.45+blocker*97.,1.45,7.1);
 vec2 spiral=vec2(.774,.634);
 float r=0.;
 for(int i=0;i<9;i++){
   vec2 d=spiral*sqrt(float(i)+.25)*.38*penumbra;
   vec4 sh=texture2D(baySunMap,a.xy+d*stepUV);
   r+=smoothstep(-.00028,.00014,unpackRGBAToDepth(sh)-a.z+.000085);
   spiral=mat2(-.73737,.67549,-.67549,-.73737)*spiral;
 }
 float fade=smoothstep(.41,.49,max(abs(a.x-.5),abs(a.y-.5)));
 return mix(.18+.82*r/9.,1.,fade);
}
float aboveSurface(vec2 uv){
 if(mirrorOn<=.001||max(abs(uv.x-.5),abs(uv.y-.5))>.499)return 99.;
 float depth=texture2D(bayMirrorDepth,uv).x;
 vec4 p=bayMirrorInverse*vec4(uv*2.-1.,depth*2.-1.,1.);
 return depth>.99999||abs(p.w)<1e-7?99.:max(0.,p.y/p.w);
}
`;
const mixLight=`
  // The reflecting ray hits the real port-only render. Read its oblique depth
  // to let the waterline stay glued to the keel as much as possible.
  vec2 st=reflectionCoord.xy/max(.0001,reflectionCoord.w)*.5+.5;
  float yHit=reflectionCoord.w>.0001?aboveSurface(st):99.;
  float closeHull=(1.-smoothstep(.05,1.2,yHit))*mirrorOn*(1.-smoothstep(.471,.497,max(abs(st.x-.5),abs(st.y-.5))));
  // Modulo phases are supplied by the same clock as the displacement
  // mesh. A floating-origin move never drags these ripples with the eye.
  vec2 shift=mat2(.975,.221,-.221,.975)*local;
  vec4 rippleA=texture2D(baySlope,shift*vec2(.012,.039)+bayUV[0],fastSea*.95);
  vec4 rippleB=texture2D(baySlope,(mat2(.966,.259,-.259,.966)*shift)*vec2(.027,.087)+bayUV[1],fastSea*1.47);
  vec4 rippleC=texture2D(baySlope,(shift+.93*(b.gr-.5))*vec2(.045,.128)+bayUV[2],fastSea*1.9);
  vec2 bands=(rippleA.rg-.5)*vec2(.19,.34)+(rippleB.rg-.5)*vec2(.165,.23)+(rippleC.rg-.5)*vec2(.118,.178);
  bands+=(rippleB.ba-.5)*vec2(.13,.2)+(rippleC.ba-.5)*vec2(.093,.122);
  bands+=vec2(-.004,.038)*sin(dot(shift,vec2(.7,2.82))+bayPhase+3.4*rippleA.y+1.46*a.b);
  float rpatch=.81+.33*(b.b-.36)+.15*(a.b-.41);
  vec2 faceXZ=bands*rpatch*bayTune.x+.26*perturb-.493*slope;
  // Ocean grid carries the long-wave slope already; only sub-grid ripples above.
  vec3 seaFace=normalize(vec3(faceXZ.x,1.,faceXZ.y));
  vec3 eyeRay=reflect(-view,seaFace);
  float fres=pow5(clamp(1.-dot(view,seaFace),0.,1.));
  float gradientSky=smoothstep(.07,.8,eyeRay.y);
  float alignSun=dot(eyeRay.xz,sunDir.xz)*inversesqrt(max(1e-8,dot(eyeRay.xz,eyeRay.xz)*dot(sunDir.xz,sunDir.xz)));
  float warmEdge=pow(clamp(alignSun,0.,1.),5.);
  vec3 hemiColor=mix(mix(vec3(.445,.63,.75),vec3(.75,.745,.675),warmEdge),vec3(.125,.28,.465),gradientSky);
  // Subsurface attenuation. Real quays and terrain use the same depth masks.
  float pod=texture2D(seaNoise,(p+faceXZ*3.)*.0152).b;
  float directionLight=dockLit(vPosition+vec3(.94*faceXZ.x,.076,.99*faceXZ.y));
  float contactField=clamp(.91*stamp.g+.74*shade+.5*pile+.68*foot,0.,1.);
  float lightAccess=(.43+.57*directionLight)*(1.-.81*contactField);
  float scatter=clamp(.17+.48*dot(seaFace,sunDir)+.38*(pod-.43)+.15*(c.b-.5),.04,1.);
  vec3 bayFloor=mix(vec3(.003,.032,.059),vec3(.008,.11,.127),scatter)*(.83+.26*roll);
  bayFloor*=.75+.37*smoothstep(.07,.68,pod);
  bayFloor+=vec3(.002,.031,.017)*smoothstep(.53,.81,pod)*smoothstep(.36,.6,roll);
  // Shallow bays show a stationary mottled bed seen through moving ripples.
  // Use the chart's depth map. No modification to navigable depths.
  vec2 floorUV=(p+faceXZ*2.3)*.0091;
  vec3 floorStone=texture2D(seaNoise,floorUV).rgb;
  vec3 greySand=texture2D(seaNoise,floorUV*2.79+floorStone.rg*.15).rgb;
  float washed=smoothstep(.32,.779,.67*floorStone.b+.45*greySand.b-.31*(c.b-.5));
  float bedGlow=pow(clamp(shallows,0.,1.),1.25)*(.38+.52*washed+.21*shelves.b);
  vec3 mineral=mix(vec3(.019,.059,.055),vec3(.038,.115,.095),washed);
  bayFloor+=bedGlow*mineral*(.19+.76*warmEdge+.32*threads);
  bayFloor+=vec3(.005,.015,.009);
  #ifdef CHANNEL_DEPTH
  // Retain the shelf's mineral pattern only where the pilot's sounding
  // lets the bottom show through. Deep water follows animated geometry.
  vec3 channel=depthBody+mineral*bedLight*(.21+.35*washed);
  bayFloor=mix(bayFloor,channel,downLook);
  lightAccess=mix(lightAccess,(.69+.31*directionLight)*(1.-.81*contactField),downLook);
  float highView=downLook;
  #else
  const float highView=0.;
  #endif
  bayFloor*=lightAccess;
  // Subsurface bubbles remain even when the surface foam has already broken.
  float churn=clamp(suspension+.18*skin+.15*scour,0.,1.);
  bayFloor=mix(bayFloor,vec3(.057,.291,.29)*(.66+.41*directionLight),churn*.76);
  vec3 openSurface=mix(bayFloor,hemiColor*(.61+.27*directionLight)*(1.-.61*contactField),min(.9,.053+fres*.718-.033*highView));
  // Filter along two short, anisotropic facets. The displacement is locally bounded.
  vec2 right=vec2(viewMatrix[0][0],viewMatrix[2][0]);
  vec2 ortho=vec2(-right.y,right.x);
  vec2 waveOffset=vec2(dot(faceXZ,right),dot(faceXZ,ortho));
  vec2 distort=waveOffset*vec2(.044,.201)*(.22+.78*smoothstep(.0,3.3,yHit))*min(2.3,182./max(1.,d));
  distort*=1.-highView*vec2(.38,.64);
  vec2 uvB=st+distort;
  vec2 blurB=vec2(.00046,.00118)*(.55+.58*smoothstep(.03,6.,yHit));
  vec4 reflectView=texture2D(mirrorTex,uvB)*.46+texture2D(mirrorTex,uvB+blurB)*.27+texture2D(mirrorTex,uvB-blurB)*.27;
  float reflectMask=step(.0001,reflectionCoord.w)*mirrorOn*(1.-smoothstep(.423,.498,max(abs(uvB.x-.5),abs(uvB.y-.5))));
  float sharp=clamp(.31+1.12*fres+.23*(1.-smoothstep(.05,3.8,yHit)),0.,.95);
  float reflectionStrength=sharp*reflectMask*bayTune.y;
  vec3 underHull=clamp(reflectView.rgb,vec3(0.),vec3(1.7));
  underHull*=vec3(.935,.936,.969);
  float shield=clamp(reflectView.a,0.,1.)*reflectMask;
  openSurface=mix(openSurface,bayFloor,.58*shield);
  vec3 seaColor=openSurface*(1.-reflectionStrength*reflectView.a)+underHull*reflectionStrength;
  // Sun highlights depend on normal, observer, light and occlusion, no screen mask.
  float sunSpot=clamp(dot(seaFace,normalize(sunDir+view)),0.,1.);
  float disk=pow(sunSpot,1730.)*9.1*(1.-.84*fastSea)+pow(sunSpot,273.)*.59+pow(sunSpot,34.)*.066;
  disk*=directGain*(1.-overcast);
  seaColor+=disk*vec3(1.,.829,.553)*directionLight*(1.-.7*contactField)*bayTune.z;
  #ifdef CHANNEL_DEPTH
  if(downLook>0.){
   vec2 capillary=bands*rpatch+.29*(perturb+slope);
   vec3 glints=surfaceGlints(view,faceSlope,capillary,windRange,brightFace,px);
   seaColor+=glints*downLook*(.15+.85*directionLight)*(1.-.76*contactField)*(1.-.7*shield);
  }
  #endif
  float lacePoint=1.-smoothstep(.02,.137+.126*broken,yHit);
  float grainB=rippleB.b*.34+rippleC.r*.31+.16*a.b+.19*g.b;
  float whiteLip=smoothstep(.451,.66,grainB)*(.19+.81*lacePoint)*closeHull;
  float brine=whiteLip+.68*smoothstep(.67,.76,grainB)*closeHull;
  float eddy=clamp(.24*foot+.52*pile,0.,1.)*smoothstep(.42,.75,grainB);
  // Break up sheets of foam at three physical scales. Never redraw the
  // trajectory; all terms are zero outside the existing wake / contact field.
  float caustic=.42*(a.b-.5)+.39*(c.g-.5)+.33*(g.b-.5);
  float foamNoise=.62*(rippleB.b-.5)+.52*(rippleA.g-.5)+.66*(rippleC.a-.5)+caustic;
  float bayPores=smoothstep(-.378,.229,foamNoise+.025*skin+.052*air);
  float borderWeb=1.-smoothstep(.019,.066+min(.097,px*.37),abs(foamNoise+.115));
  float lather=foam*(.077+.75*bayPores+.156*borderWeb);
  float opened=mix(lather,foam*.51,smoothstep(.23,1.2,px));
  float bedLace=clamp(max(opened,1.06*brine+eddy),0.,.91);
  seaColor=mix(seaColor,mix(vec3(.355,.602,.63),vec3(.783,.883,.908),bayPores)*(.44+.61*directionLight),bedLace);
  float basinWeight=bayWeight*(1.-smoothstep(315.,610.,d))*(1.-night)*(1.-rough*.68);
  waterColor=mix(waterColor,seaColor,basinWeight);
`;

// Slope bands wrap in texture cycles and the travelling capillary in
// radians. Do the large products in double precision before upload.
export function rippleFrame(uv,time,state){
 const x=state.origin[0]-(state.offsetX||0),z=state.origin[1]-(state.offsetZ||0);
 const a=.975*x-.221*z,b=.221*x+.975*z;
 uv[0]=((a+1.74*time)*.012)%1;
 uv[1]=((b-1.02*time)*.039)%1;
 uv[2]=((.966*a-.259*b-.67*time)*.027)%1;
 uv[3]=((.259*a+.966*b+.49*time)*.087)%1;
 uv[4]=((a+.34*time)*.045)%1;
 uv[5]=((b+.21*time)*.128)%1;
 return (.7*a+2.82*b+4.54*time)%(2*Math.PI);
}

export function createBayWater(view,weight){
 const {ocean,renderer,sun}=view,shadow=sun.shadow;
 const scale=.9*renderer.getPixelRatio(),limit=renderer.capabilities.maxTextureSize;
 const width=Math.min(limit,Math.max(128,Math.round(view.width*scale)));
 const height=Math.min(limit,Math.max(96,Math.round(view.height*scale)));
 const depth=new T.DepthTexture(width,height,T.UnsignedIntType);
 const target=new T.WebGLRenderTarget(width,height,{type:ocean.target.texture.type,depthTexture:depth});
 const slope=slopeTexture(),offsets=new Float32Array(6);
 const u={
  bayWeight:weight,baySlope:{value:slope},bayUV:{value:offsets},bayPhase:{value:0},
  bayShadowProj:{value:shadow.matrix},baySunMap:{value:null},bayShadowOn:{value:0},
  mirrorTex:{value:null},bayMirrorDepth:{value:null},bayMirrorInverse:{value:new T.Matrix4()}
 };
 const material=ocean.coastalMaterial(u,head,mixLight);
 // Three builds the packed sun map just before the main scene pass.
 // Read the handle here, even on the first frame or after a context loss.
 material.onBeforeRender=()=>{
  const texture=renderer.shadowMap.enabled?shadow.map?.texture:null;
  u.baySunMap.value=texture??null;
  u.bayShadowOn.value=texture?1:0;
 };
 return {material,target,
  advance(time,surface){u.bayPhase.value=rippleFrame(offsets,time,surface)},
  reflected(camera){
   u.bayMirrorInverse.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
   u.mirrorTex.value=target.texture;
   u.bayMirrorDepth.value=depth;
  },
  dispose(){
   u.baySunMap.value=u.mirrorTex.value=u.bayMirrorDepth.value=null;
   material.dispose();slope.dispose();target.dispose();
  }
 };
}
