import {shapeEdges} from './arrises.js';
import {library} from './skyAccess.js';
const matter=`
 vec3 coastBase=diffuseColor.rgb;
 float coastFinish=finish,coastAlloy=alloy,coastHeight=reliefHeight;
 float calcium=0.,baySoftShadow=0.;
 vec3 nOuter=gl_FrontFacing?N:-N;
 float districtWeight=step(.1,p.y)*(1.-smoothstep(130.,149.,abs(p.x)))*smoothstep(75.,85.,p.z)*(1.-smoothstep(230.,255.,p.z));
 bool drum=distance(p.xz,vec2(0.,127.))<17.8&&p.y>18.;
 bool clock=distance(p.xz,vec2(-115.,216.))<10.5&&p.y>9.3;
 bool windowLamp=k==4.&&p.y>10.5&&p.z<226.&&abs(p.x)<126.&&slope.y<.2;
 bool pane=k==5.||windowLamp;
 vec3 finishColor=pigment;
 vec3 localNx=normalize(vec3(nOuter.x,0.,nOuter.z)+vec3(.00004,0.,0.));
 vec2 across=vec2(localNx.z,-localNx.x);
 vec2 facingUV=vec2(dot(p.xz,across),p.y);
 vec2 ma=drum?vec2(atan(p.x,p.z-127.)*13.,p.y):clock?vec2(atan(p.x+115.,p.z-216.)*7.7,p.y):slope.x>slope.z?p.zy:p.xy;
 vec2 facade=slope.y>.73?p.xz:ma;
 vec3 grainStone=texture2D(shoreNoise,facade*.094).rgb-.5;
 vec3 scourStone=texture2D(shoreNoise,facade*.29+grainStone.gr*.026).rgb-.5;
 float stain=texture2D(shoreNoise,ma*vec2(.093,.031)).b-.5;
 float harbourDust=texture2D(shoreNoise,ma*vec2(.49,.086)).b-.5;
 float hueMix=bayHash(floor((p.xz+vec2(7.,1.))*.075));
 vec2 access=(k!=7.&&k!=8.)?townSky(p,nOuter):vec2(1.,0.);
 if(k==9.&&districtWeight>.001){
  bool roofFlat=slope.y>.71;
  bool tall=!roofFlat&&p.y>10.2;
  bool clay=tall&&(clock||pigment.g<pigment.r*.43)&&pigment.r>.074;
  bool dressedHall=drum||clock;
  bool loftLime=tall&&abs(p.x+20.)<8.36&&abs(p.z-181.4)<7.38;
  if(loftLime)clay=false;
  bool plaster=tall&&!clay&&!drum;
  vec2 scale=roofFlat?vec2(1.32,.78):(clay?vec2(.779,.362):drum?vec2(1.89,.84):tall?vec2(1.38,.606):vec2(2.16,.93));
  vec2 block=facade/scale;
  block.x+=.5*floor(block.y);
  float seed=bayHash(floor(block));
  float mortar=max(bayLine(block.x,.023),bayLine(block.y,.033));
  float seam=smoothstep(.04,.81,mortar);
  float chisels=(.832+seed*.255)+.334*grainStone.b+.252*scourStone.g+.13*scourStone.b+.146*harbourDust;
  float wear=clamp(.119-.447*stain-.362*harbourDust+.105*grainStone.b,0.,1.);
  vec3 jointColour=clay?vec3(.402,.286,.197):vec3(.161,.133,.094);
  vec3 baseStone=max(vec3(.023),pigment);
  if(clay){
   baseStone=mix(vec3(.321,.137,.066),baseStone*vec3(.925,1.182,1.293),.52);
   baseStone*=vec3(.879+seed*.25,.886+seed*.26,.895+seed*.27);
  }
  if(roofFlat)baseStone=mix(vec3(.522,.414,.308),baseStone,.51);
  if(plaster){
   float salt=smoothstep(.16,.38,stain*.37+scourStone.g*.45+harbourDust*.51);
   float spall=smoothstep(.29,.54,grainStone.b+scourStone.g*.48+stain*.37);
   baseStone=mix(baseStone,vec3(.761,.701,.58),loftLime?.72:.107);
   baseStone=mix(baseStone,vec3(.504,.321,.183),min(.47,spall+salt*.14));
   seam*=.035+spall*.638;
   chisels=.994+.22*(chisels-.9)+.187*harbourDust+.253*stain;
  }
  if(drum&&!roofFlat)baseStone=mix(baseStone,vec3(.837,.681,.481),.57);
  vec3 masonry=baseStone*clamp(chisels,.469,1.49);
  masonry=mix(masonry,jointColour,seam*(clay?.43:.37));
  masonry*=1.-.247*wear-.104*seam;
  if(!roofFlat)masonry*=mix(vec3(.767,.691,.537),vec3(1.),smoothstep(.01,.59,access.x));
  diffuseColor.rgb=mix(diffuseColor.rgb,masonry,districtWeight);
  reliefHeight+=districtWeight*(.061*scourStone.g+.045*grainStone.r-seam*(plaster?.019:.071)+.023*harbourDust);
  finish=.775+.153*wear;
  // Stone has a quieter, larger scale than the coarse quay blocks. Only the
  // light hall, lime-faced houses and dressed reveals get the translucent lobe.
  bool marble=tall&&!clay&&(drum||loftLime||(pigment.r>.422&&pigment.g>pigment.r*.576));
  if(marble){
   float planeX=p.x+p.z*.45;
   vec2 st=vec2(planeX,p.y-p.z*.152);
   vec3 cloud=texture2D(shoreNoise,st*vec2(.0123,.0197)).rgb-.5;
   vec3 warp=texture2D(shoreNoise,st*vec2(.034,.047)+cloud.gr*.067).rgb-.5;
   float ribbon=st.x*.139+st.y*.271+warp.b*.36+cloud.b*.957+grainStone.b*.064;
   float fold=abs(fract(ribbon+.08*warp.r)-.5);
   float soft=1.-smoothstep(.009,.136,fold);
   float width=min(.32,fwidth(ribbon));
   float fine=(1.-smoothstep(.004,.012+width*.86,fold))*(1.-smoothstep(.004,.076,width));
   float shell=smoothstep(-.24,.38,warp.g+cloud.g*.55);
   vec3 snow=mix(vec3(.807,.671,.490),vec3(.643,.644,.583),shell*.777);
   snow=mix(snow,max(vec3(.114),pigment),drum?.098:loftLime?.051:.22);
   float chips=.053*scourStone.g+.046*grainStone.b+.043*harbourDust;
   float stria=(soft*.147+fine*.301)*smoothstep(-.146,.17,cloud.b+warp.g);
   float cream=.999+chips+cloud.g*.149+warp.b*.103+.044*(seed-.5)-.126*seam;
   vec3 slab=snow*cream*(1.-stria);
   slab+=vec3(.063,.021,.0)*shell*soft;
   slab*=mix(vec3(.807,.73,.639),vec3(1.),smoothstep(.01,.52,access.x));
   diffuseColor.rgb=mix(diffuseColor.rgb,slab,districtWeight);
   reliefHeight=.006*scourStone.g+.011*warp.r-.017*seam-.005*stria;
   finish=clamp(.406+.124*cloud.r+.075*scourStone.g+.061*seam,.347,.556);
   alloy=.015;calcium=districtWeight;
  }
 }
 if(k==12.&&districtWeight>.0){
  float roofWidth=.614;
  float along=dot(p.xz,across);
  float climb=p.y/max(.37,length(N.xz));
  if(drum||clock){along=ma.x;climb=p.y*1.53;roofWidth=drum?.549:.603;}
  vec2 pitch=vec2(along/roofWidth,climb/.79);
  pitch.x+=.5*floor(pitch.y);
  float tileId=bayHash(floor(pitch));
  float panelBias=bayHash(floor(pitch*vec2(.5,1.))+.37);
  float edgeU=bayLine(pitch.x,.049);
  float edgeV=bayLine(pitch.y,.079);
  float resolvedTile=1.-smoothstep(.55,1.47,length(fwidth(pitch)));
  float curvature=.5+.5*cos(6.28318*(pitch.x-.5));
  float lip=1.-smoothstep(.033,.181+min(.41,fwidth(pitch.y)),abs(fract(pitch.y)-.18));
  float cup=resolvedTile*(curvature-.5);
  float overlay=(.044+.089*lip)*resolvedTile;
  float value=(1.-.485*edgeV-.267*edgeU)+cup*.17+overlay;
  bool blue=pigment.b>pigment.r;
  vec3 cobalt=mix(vec3(.019,.081,.094),vec3(.051,.146,.167),tileId);
  vec3 burnt=mix(vec3(.191,.049,.026),vec3(.34,.102,.064),tileId);
  vec3 slateShade=mix(pigment,blue?cobalt:burnt,blue?.76:.56);
  slateShade*=clamp(1.035+resolvedTile*(.25*(panelBias-.5)+.2*(tileId-.5))+.45*grainStone.b+.24*scourStone.g,.31,1.86);
  slateShade*=clamp(value,.173,1.36);
  diffuseColor.rgb=mix(diffuseColor.rgb,slateShade,districtWeight);
  reliefHeight=.027*cup+.021*grainStone.b+.009*scourStone.g-.039*edgeU-.055*edgeV+.023*overlay;
  finish=clamp(.586+.126*(panelBias-.5)+.21*grainStone.b-.068*lip,.449,.757);
  alloy=drum?.192:.086;
 }
 if(k==2.&&districtWeight>0.){
  bool painted=pigment.g>pigment.r*1.32;
  bool paleWood=pigment.r>.62&&pigment.g>.36;
  vec2 planks=painted?vec2(ma.y,ma.x):ma;
  vec3 pores=texture2D(shoreNoise,planks*vec2(.064,.94)+grainStone.rb*.024).rgb-.5;
  float fineGrain=.57*pores.g+.48*pores.b+.13*scourStone.b;
  float strip=bayLine(planks.y/.466,.031);
  float cut=bayLine(planks.y/.466-.078,.017);
  vec3 oakPaint=mix(pigment,vec3(.234,.126,.049),.15);
  if(painted)oakPaint=mix(vec3(.023,.153,.155),pigment*vec3(.783,.793,.781),.612);
  if(paleWood)oakPaint=mix(pigment,vec3(.78,.612,.42),.16);
  float worn=smoothstep(.211,.397,scourStone.b*.78+grainStone.r*.432+.294*pores.g);
  float woodPore=1.03+fineGrain*.665+.32*grainStone.b+.32*harbourDust+.216*cut-.392*strip;
  oakPaint=mix(oakPaint,vec3(.302,.192,.117),worn*(painted?.57:.14));
  diffuseColor.rgb=mix(diffuseColor.rgb,oakPaint*clamp(woodPore,.31,1.51),districtWeight);
  reliefHeight=(.036*pores.b+.019*grainStone.b-.043*strip);
  finish=painted?.432:.61;
 }
 if(k==11.&&districtWeight>.05){
  diffuseColor.rgb*=.858+.326*harbourDust+.123*grainStone.g;
  finish=.925;
  reliefHeight=.014*scourStone.g;
 }
 if(k==6.||k==1.){
  diffuseColor.rgb*=.919+.699*scourStone.g+.418*grainStone.r;
  finish=clamp((k==6.?.465:.359)+.339*scourStone.b,.216,.74);
  alloy=k==6.?.493:.645;
  reliefHeight+=.017*grainStone.g;
 }
 if(pane){
  diffuseColor.rgb=mix(vec3(.008,.021,.027),pigment*vec3(.26,.37,.414),.367);
  finish=.19+.038*stain;alloy=.393;
 }
 diffuseColor.rgb=mix(coastBase,diffuseColor.rgb,bayStrength);
 finish=mix(coastFinish,finish,bayStrength);
 alloy=mix(coastAlloy,alloy,bayStrength);
 reliefHeight=mix(coastHeight,reliefHeight,bayStrength);
`;

const finish=`
 if(k!=8.&&k!=7.){
  float openness=clamp(access.x,.0,1.);
  float localLight=smoothstep(.011,.97,openness);
  float lowerSky=smoothstep(3.2,28.,p.y);
  float eaveWeight=((k==12.)?.83:1.)*districtWeight;
  float upward=clamp(nOuter.y+.02,.0,1.);
  vec3 skylight=mix(vec3(.165,.213,.249),vec3(1.06,1.03,1.02),localLight);
  vec3 highlight=reflectedLight.directSpecular;
  if(k==12.||pane||k==6.)highlight/=(1.+highlight*(pane?14.8:k==12.?6.7:3.338));
  vec3 directLinear=reflectedLight.directDiffuse+highlight;
  vec3 bounceLinear=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;
  vec3 sideShade=mix(vec3(.808,.881,.945),vec3(1.04,1.006,.958),coastSun);
  vec3 frontTint=mix(vec3(.794,.842,.901),vec3(1.),localLight);
  vec3 bounce=mix(vec3(.14,.086,.043),vec3(.244,.185,.117),smoothstep(.23,.91,coastSun))*
      (.97-.28*upward)*max(0.,1.-abs(nOuter.y))*(.34+.66*localLight);
  vec3 localExposure=skylight*sideShade;
  vec3 illuminated=directLinear*mix(vec3(.55,.54,.524),vec3(1.039,1.016,.985),localLight)*sideShade
      +bounceLinear*localExposure+diffuseColor.rgb*bounce;
  illuminated*=.986+.092*lowerSky;
  illuminated+=vec3(.013,.022,.025)*pow(openness,1.64)*(.31+.69*(1.-coastSun));
  float floorReflection=smoothstep(9.4,11.,p.y)*(1.-smoothstep(12.,26.,p.y))*(1.-upward);
  illuminated+=diffuseColor.rgb*floorReflection*vec3(.149,.11,.074)*(.36+.64*localLight);
  if(calcium>.01){
   vec3 faceN=inverseTransformDirection(normal,viewMatrix);
   float facingSun=dot(faceN,citySun);
   vec3 lightView=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
   float rimView=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   float wrapSun=max(.0,(facingSun+.27)/1.27)-max(.0,facingSun);
   // Approximate a short diffusion radius with the close and wide sun kernels.
   // The unlit wall has no light transmission; never mix across silhouettes.
   float bleed=max(0.,baySoftShadow-coastSun)*max(0.,facingSun);
   float soften=max(0.,coastSun-baySoftShadow)*max(0.,facingSun);
   float inside=curve*max(.0,dot(lightView,-citySun))*.212;
   vec3 milk=vec3(1.,.684,.358)*diffuseColor.rgb;
   vec3 scatter=milk*(wrapSun*(.56*coastSun+.29*baySoftShadow)+1.2*bleed+inside*coastSun)
     -soften*diffuseColor.rgb*.69;
   float facingBlock=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   vec3 reflectedRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   vec3 windowSky=mix(vec3(.071,.13,.147),vec3(.521,.731,.917),smoothstep(-.48,.428,reflectedRay.y));
   float shine=.056+.252*pow(1.-facingBlock,3.1);
   vec3 surface=windowSky*shine*(.5+.5*openness);
   vec3 warmFill=diffuseColor.rgb*vec3(.167,.102,.055)*(.45+.55*coastSun)*(1.-upward);
   vec3 rosed=illuminated*mix(vec3(.922,.912,.896),vec3(.954,.939,.938),localLight);
   rosed+=scatter*(.26+localLight*.74)+surface+warmFill*(.26+localLight*.74);
   illuminated=mix(illuminated,rosed,calcium);
  }
  illuminated+=vec3(.069,.049,.027)*curve*openness*(.26+.74*coastSun)*max(0.,1.-2.*float(pane));
  if(pane){
   vec3 vdir=normalize(vViewPosition);
   float facing=clamp(dot(normal,vdir),.0,1.);
   vec3 sight=inverseTransformDirection(reflect(-vdir,normal),viewMatrix);
   float glint=smoothstep(.55,.99,dot(sight,citySun));
   float Y=clamp((pigment.g-.054)*2.531,.0,1.);
   float skyOpen=smoothstep(-.516,.61,sight.y+.153*grainStone.b+.291*Y);
   vec3 reflection=mix(vec3(.014,.044,.064),vec3(.303,.474,.591),skyOpen);
   vec3 recess=mix(vec3(.009,.021,.026),vec3(.091,.072,.059),.62*skyOpen+.25*harbourDust);
   if(windowLamp)recess+=vec3(.412,.261,.11)*(.32+.41*grainStone.g+.29*skyOpen);
   vec3 panel=reflection*(.269+.33*pow(1.-facing,2.)+.28*skyOpen);
   panel+=vec3(.6,.469,.282)*glint*.44;
   if(abs(nOuter.y)>.35){panel*=vec3(.261,.37,.41);recess*=.513;}
   illuminated=.114*illuminated+(panel+recess)*(.74+.421*openness)*(.95+.22*harbourDust);
  }else{
   if(k==1.)illuminated+=pigment*.084;
   if(k==4.)illuminated+=pigment*.77;
  }
  // At dusk keep the existing lit-window emission and retire daylight fill.
  outgoingLight=mix(outgoingLight,illuminated,eaveWeight*bayStrength*bayDay);
 }
`;

export function reface(source,ao,v,weight,day) {
 const m=source.clone(),prior=source.onBeforeCompile;
 m.customProgramCacheKey=()=>source.customProgramCacheKey()+'-carved-street-1';
 m.onBeforeCompile=(s,r)=>{
  prior.call(source,s,r);
  Object.assign(s.uniforms,{bayDay:day,bayStrength:weight,cityDepth:{value:ao.depth},cityProj:{value:ao.projections},cityDome:{value:ao.directions},citySun:{value:v.sunDir}});
  const old=s.fragmentShader;
  const marker='#include <alphamap_fragment>';
  if(!old.includes(marker)||!old.includes('#include <opaque_fragment>'))throw Error('Missing district shader anchors');
  const sunPatch=`
   if(districtWeight>.1&&p.y<69.){
    vec3 xyz=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
    vec2 fracTexel=vec2(1.)/directionalLightShadows[0].shadowMapSize;
    float depthHere=xyz.z+directionalLightShadows[0].shadowBias;
    vec2 tap=vec2(.54674,.83730);
    float blurred=0.,blurFar=0.;
    for(int sampleK=0;sampleK<13;sampleK++){
     float rad=.89*sqrt(float(sampleK)+.23);
     vec2 offset=fracTexel*tap*rad;
     float projected=depthHere+clamp(dot(offset,coastSlope),-.00193,.00193);
     float actual=unpackRGBAToDepth(texture2D(directionalShadowMap[0],xyz.xy+offset));
     blurred+=smoothstep(-.000073,.000039,actual-projected);
     if(calcium>.001){
      vec2 broad=offset*2.261;
      float z2=unpackRGBAToDepth(texture2D(directionalShadowMap[0],xyz.xy+broad));
      blurFar+=smoothstep(-.000094,.000071,z2-depthHere-clamp(dot(broad,coastSlope),-.00251,.00251));
     }
     tap=mat2(-.73737,.67549,-.67549,-.73737)*tap;
    }
    float blendK=bayStrength*(1.-smoothstep(.399,.492,max(abs(xyz.x-.5),abs(xyz.y-.5))))*.756;
    coastSun=mix(coastSun,blurred/13.,blendK);
    baySoftShadow=mix(coastSun,blurFar/13.,blendK);
   }
  `;
  s.fragmentShader='uniform float bayStrength,bayDay;\n'+library+old.replace('directLight.color*=coastSun;',sunPatch+'directLight.color*=coastSun;').replace(marker,matter+marker).replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
  shapeEdges(s,'bayStrength*(k==9.?(calcium>.1?.117:.077):k==2.?.048:k==6.||k==12.?.021:.019)');
 };
 return m
}
