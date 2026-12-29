import * as T from 'three';

// Only the static districts and their hillside use this shader. The
// colours, tide marks, strata and under-canopy shade baked by the island
// builders stay in linear light. All coordinates are island-local metres.
const varyings=`
 varying vec3 coastPoint;
 varying vec3 coastNormal;
 varying float coastKind;
`;
const relief=`
 uniform sampler2D shoreNoise,roofHeights;
 uniform vec4 roofWindow;

 // Blend the three projections on a rounded slope. No viewing direction
 // or steep face can collapse the rock grain to a vertical streak.
 vec3 grain3(vec3 p,vec3 w){
  return texture2D(shoreNoise,p.yz).rgb*w.x+
         texture2D(shoreNoise,p.zx).rgb*w.y+
         texture2D(shoreNoise,p.xy).rgb*w.z;
 }
 float joint(vec2 q,vec2 thick){
  vec2 w=max(fwidth(q),vec2(.0001));
  vec2 margin=.5-abs(fract(q)-.5);
  vec2 seam=(1.-smoothstep(thick,thick+w,margin))*(1.-smoothstep(.21,.65,w));
  return max(seam.x,seam.y);
 }
`;

const surface=`
 float k=floor(coastKind+.5);
 vec3 p=coastPoint;
 vec3 N=coastNormal*inversesqrt(max(.00001,dot(coastNormal,coastNormal)));
 vec3 slope=abs(N);
 float closeIn=1.-smoothstep(162.,815.,length(vViewPosition));
 float reliefHeight=0.,shelter=0.,finish=.81,alloy=0.;
 vec3 pigment=diffuseColor.rgb;
 if(k==7.){
  vec3 w=slope*slope*slope;
  w/=max(.0001,dot(w,vec3(1.)));
  vec3 mass=grain3(p*.0051,w)-.5;
  vec3 grains=grain3(p*.038+mass*.074,w)-.5;
  float cliff=smoothstep(.18,.67,1.-slope.y+mass.b*.33);
  // Mineral bands break on folds in the cliff. A field of uneven
  // thickness avoids repeating the same contour every few metres.
  vec2 bedding=vec2(.64*p.x+.77*p.z,.71*p.z-.36*p.x);
  float folded=p.y+.25*bedding.y+4.1*mass.b+1.24*grains.b;
  float vein=texture2D(shoreNoise,vec2(bedding.x*.012+mass.b*.083,folded*.052)).b-.5;
  float strata=vein+.19*grains.b+.12*mass.g;
  float layers=cliff*smoothstep(.048,.234,strata)*smoothstep(-.22,.12,.23*grains.r-mass.b);
  float crack=cliff*smoothstep(.14,.34,abs(grains.g-.35*mass.r)+.23*mass.b);
  float wet=1.-smoothstep(.32,2.41,p.y+.74*mass.b+.47*grains.b);
  float mottle=.69*mass.b+.49*grains.b+.15*grains.r;
  diffuseColor.rgb*=max(.37,1.+mottle-.235*layers-.15*crack);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.57,.61),wet);
  diffuseColor.rgb+=vec3(.033,.017,.006)*cliff*max(0.,.17+mass.g-grains.r+.41*vein);
  reliefHeight=.81*mass.b+.29*grains.b-.107*layers-.052*crack;
  finish=.89-.41*wet;
 }else{
  // Face-aligned masonry, ceramic roof courses, timber ends and planks.
  bool top=slope.y>.71;
  vec2 face=top?p.xz:(slope.x>slope.z?p.zy:p.xy);
  vec3 dust=texture2D(shoreNoise,face*.051).rgb-.5;
  float chips=texture2D(shoreNoise,face*.294+dust.rg*.036).b-.5;
  diffuseColor.rgb*=.99+.29*dust.b+.17*chips;
  if(k==9.){
   float lower=1.-smoothstep(9.,13.4,p.y);
   vec2 q=face*(top?vec2(.58,.95):vec2(.41,.92));
   q.x+=floor(q.y)*.5;
   float gap=joint(q,vec2(.008,.018))*(top?.9:lower);
   float tide=1.-smoothstep(.21,2.26,p.y+dust.b+.21*chips);
   diffuseColor.rgb*=1.-.24*gap-.36*tide;
   reliefHeight=.075*dust.b+.034*chips-.029*gap;
   finish=.86-.29*tide;
  }else if(k==12.){
   vec2 q=vec2(p.x+p.z,p.y*.9+dot(p.xz,N.xz)*.33)*vec2(1.5,1.69);
   q.x+=.5*floor(q.y);
   float groove=joint(q,vec2(.015,.047));
   diffuseColor.rgb*=1.02-.26*groove+.22*dust.r;
   reliefHeight=.093*dust.b-.056*groove;
   finish=.57;
  }else if(k==8.){
   vec3 speck=texture2D(shoreNoise,(p.xz+p.y*vec2(.467,-.62))*.16).rgb-.5;
   diffuseColor.rgb*=clamp(1.+.57*speck.b+.35*dust.g+.16*N.y,.48,1.52);
   reliefHeight=.28*speck.b;
   finish=.88;
  }else if(k==2.||k==13.){
   vec2 timber=k==13.?p.xz:face;
   float wood=texture2D(shoreNoise,timber*vec2(.033,.492)+dust.rg*.024).b;
   float cut=k==13.?joint(timber*vec2(.13,3.7),vec2(.002,.027)):0.;
   diffuseColor.rgb*=.66+.66*wood-.4*cut;
   diffuseColor.rgb*=.7+.3*smoothstep(.26,1.54,p.y+.26*chips);
   reliefHeight=.034*wood-.018*cut;
   finish=.72;
  }else if(k==1.||k==6.||k==5.){
   alloy=k==1.?.65:k==6.?.46:.26;
   finish=k==5.?.22:.37+.17*dust.b;
  }
  // Compare the nearest slab and its broader neighbourhood. This is a
  // measure of sky access, so it also works at night and behind awnings.
  if(roofWindow.w>.5&&k!=8.&&p.y<55.){
   vec2 uv=(p.xz+vec2(160.,roofWindow.z))*roofWindow.xy;
   if(all(lessThan(abs(uv-.5),vec2(.499)))){
    float nearRoof=textureLod(roofHeights,uv,.43).r*63.75-p.y;
    float district=textureLod(roofHeights,uv,2.54).r*63.75-p.y;
    shelter=.36*smoothstep(.22,2.46,nearRoof)+.51*smoothstep(.46,4.6,district);
    shelter*=.49+.51*slope.y;
   }
  }
 }
`;

// Neighbouring PCF taps hit different heights on a raked roof or a
// hillside. Project each comparison onto the local receiver plane.
// Increasing the entire light bias instead would lift the foot of the
// tree shadow away from its trunk. There is only one shadow-casting sun.
const comparison=T.ShaderChunk.shadowmap_pars_fragment.replace(
 'float depth = unpackRGBAToDepth( texture2D( depths, uv ) );',
 '$&\n compare += clamp(dot(uv-coastOrigin,coastSlope),-.00194,.00194);'
);
const plane=`
 vec2 coastOrigin,coastSlope;
 void shorePlane(vec3 positionInLight){
  vec3 x=dFdx(positionInLight),y=dFdy(positionInLight);
  float det=x.x*y.y-x.y*y.x;
  coastOrigin=positionInLight.xy;
  coastSlope=vec2(x.z*y.y-y.z*x.y,x.x*y.z-y.x*x.z)*(sign(det)/max(abs(det),1e-14));
 }
`;

// The same PCF result serves both the sun and a slight cool tint in
// shade. Ease the edge of the fitted shadow map over a strip of hillside.
const lit=T.ShaderChunk.lights_fragment_begin.replace(
 /directLight\.color \*= ([^;]*?getShadow\( directionalShadowMap[^;]+);/,
 `coastSun = $1;
 coastSun=mix(coastSun,1.,smoothstep(.406,.497,max(
   abs(vDirectionalShadowCoord[ i ].x-.5),abs(vDirectionalShadowCoord[ i ].y-.5))));
 directLight.color*=coastSun;`
);

export function shoreMaterial(noise,heights,window){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82,envMapIntensity:.48});
 mat.shadowSide=T.DoubleSide;
 mat.userData.sharedSkin=true;
 mat.customProgramCacheKey=()=> 'brasswake-shore-1';
 mat.onBeforeCompile=s=>{
  s.uniforms.shoreNoise={value:noise};
  s.uniforms.roofHeights={value:heights};
  s.uniforms.roofWindow={value:window};
  s.vertexShader='attribute float kind;'+varyings+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   coastKind=kind;coastPoint=position;coastNormal=normal;
  `);
  s.fragmentShader=varyings+relief+plane+s.fragmentShader
   .replace('#include <shadowmap_pars_fragment>',comparison)
   .replace('#include <color_fragment>','#include <color_fragment>\n'+surface)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=finish;')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=alloy;')
   .replace('#include <normal_fragment_maps>',`
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 u=cross(dy,normal),v=cross(normal,dx);
    float area=dot(dx,u);
    vec3 gradient=(u*dFdx(reliefHeight)+v*dFdy(reliefHeight))*sign(area)/max(.00001,abs(area));
    normal=normalize(normal-gradient*closeIn*min(1.,.34/max(.0001,length(gradient))));
   `)
   .replace('#include <lights_fragment_begin>',`
    float coastSun=1.;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
     shorePlane(vDirectionalShadowCoord[0].xyz);
    #endif
   `+lit)
   .replace('#include <aomap_fragment>',`
    // Foliage transmits a little more diffuse sky than stone, especially
    // where a crown is seen against its own long shadow on a steep face.
    vec3 air=mix(vec3(.73,.79,.86),vec3(.91,.94,.97),coastSun);
    if(k==8.)air+=vec3(.166,.193,.112)*(1.-.66*coastSun);
    if(k==7.)air+=vec3(.052,.068,.092)*(1.-coastSun);
    reflectedLight.indirectDiffuse*=air*(1.-.62*shelter);
    reflectedLight.indirectSpecular*=air*(1.-.73*shelter);
    reflectedLight.directDiffuse*=(1.-.29*shelter)*mix(vec3(.82,.88,.95),vec3(1.),coastSun);
    if(k==4.)totalEmissiveRadiance+=pigment*2.13;
    if(k==5.)totalEmissiveRadiance+=pigment*.15+vec3(.015,.029,.04);
    if(k==1.)totalEmissiveRadiance+=pigment*.105;
   `);
 };
 return mat;
}
