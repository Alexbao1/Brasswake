// Wire values 0..33 are the existing Forge / canvasWear vertex vocabulary.
// Texture variants can share a physical finish without merging their UVs.
export const GUN_STEEL=34,BORE=35,STRAKE=36,GUN_BRONZE=37;
export const CERAMIC=38,FIRECLAY=39,HOT_STEEL=40,OPTIC=41,ENVELOPE=42,FLIGHT_DECK=43,GUIDE=44;
const table=[];
function finish(ids,label,roughness,metalness,relief,coat){
 const spec=Object.freeze({label,roughness,metalness,relief,coat});
 for(const i of ids)table[i]=spec;
}
finish([0],'armour',.59,.39,.16,.13);
finish([1],'brass',.315,.74,.14,.41);
finish([2],'timber',.47,0,.64,.24);
finish([3,31,33],'canvas',.91,0,.29,.015);
finish([4],'lamp',.35,.04,0,.08);
finish([5],'glass',.18,.045,.015,.54);
finish([6],'iron',.43,.61,.24,.28);
finish([7],'rock',.86,0,.38,0);
finish([8],'leaf',.76,0,.07,.03);
finish([9],'stone',.78,0,.35,0);
finish([10],'rope',.88,0,.54,0);
finish([11],'cloth',.83,0,.27,.015);
finish([12],'roof',.66,.07,.22,.08);
finish([13],'deck-plank',.55,0,.79,.17);
finish([14],'hide',.345,.02,.12,.19);
finish([15],'fin',.46,.01,.085,.16);
finish([16],'ivory',.31,.13,.19,.17);
finish([17],'iris',.19,.19,.015,.24);
finish([18],'lacquer',.305,.095,.14,.46);
finish([19],'phosphor',.37,0,.07,.1);
finish([20],'silk',.64,0,.24,.12);
finish([21],'window',.235,.065,.022,.34);
finish([22],'smoked-glass',.25,.12,.025,.28);
finish([23],'lantern',.38,.1,.05,.14);
finish([24],'crystal',.18,.13,.033,.29);
finish([25],'pearl',.19,.08,.07,.25);
finish([26],'greenhouse',.21,.09,.02,.22);
finish([27],'silver',.21,.9,.045,.26);
finish([28],'turned-bronze',.32,.77,.08,.17);
finish([29],'mercury',.14,.94,.01,.15);
finish([30],'molten',.28,.31,0,0);
finish([32,STRAKE],'sealed-plank',.412,0,.68,.38);
finish([GUN_STEEL],'gun-steel',.338,.71,.17,.37);
finish([BORE],'bore',.84,.19,.09,0);
finish([GUN_BRONZE],'gun-bronze',.365,.75,.16,.35);
finish([CERAMIC],'glazed-ceramic',.34,0,.23,.28);
finish([FIRECLAY],'firebrick',.86,0,.51,.015);
finish([HOT_STEEL],'heat-scale',.57,.47,.33,.12);
finish([OPTIC],'optical-glass',.124,.02,.008,.68);
finish([ENVELOPE],'ash-membrane',.63,0,.21,.115);
finish([FLIGHT_DECK],'non-skid',.84,.055,.73,.026);
finish([GUIDE],'guide-light',.275,.05,.04,.24);
export function surfaceOf(kind){return Number.isInteger(kind)?table[kind]??null:null}

// One small shared vertex uniform block, no extra textures or geometry passes.
const response=new Float32Array(table.flatMap(p=>[p.roughness,p.metalness,p.relief,p.coat]));
const finishShader=`
 float surfaceID=floor(vKind+.5);
 bool boards=surfaceID==32.||surfaceID==36.;
 bool deckBoard=k==13.;
 bool wood=boards||deckBoard||k==2.;
 bool gun=surfaceID==34.||surfaceID==37.;
 float closeHull=1.-smoothstep(42.,155.,length(vViewPosition));
 float saw=0.,seam=0.,ridge=0.;
 vec2 woodUV=vec2(vLocal.x+.21*vLocal.z,deckBoard?vLocal.z:vLocal.y+.12*vLocal.z);
 if(boards)woodUV.y=vLocal.y-.0029*vLocal.x*vLocal.x;
 float row=woodUV.y*(deckBoard?3.7:1.98);
 float fw=max(.0001,fwidth(row));
 float plankLine=fract(row)-.5;
 float texel=max(fwidth(woodUV.x),fwidth(woodUV.y));
 float detail=closeHull*(1.-smoothstep(.055,.32,texel));
 if(wood){
  vec2 uvOak=woodUV*vec2(.058,.62);
  saw=texture2D(patina,uvOak+vec2(.0,.09*(tint-.5))).b-.5;
  float fibre=texture2D(patina,uvOak*3.23+.14*saw).g-.5;
  saw+=.48*fibre;
  // Founder caulking and deck planks already use the half-row seam.
  float joint=abs((deckBoard||surfaceID==32.)?plankLine:fract(row+.5)-.5);
  if(boards||deckBoard){
   seam=(1.-smoothstep(.003,.028+fw,joint))*detail*min(1.,.046/fw);
   ridge=(1.-smoothstep(.014,.083+fw,joint))*detail*min(1.,.103/fw);
  }
  diffuseColor.rgb*=1.+detail*(.34*saw+.096*fibre)-.29*seam;
  if(boards)diffuseColor.rgb*=mix(vec3(1.),vec3(1.072,1.017,.962),detail);
 }
 if(surfaceID==38.||surfaceID==39.)diffuseColor.rgb*=.81+.33*grime.g;
 if(surfaceID==40.)diffuseColor.rgb*=mix(vec3(.52,.58,.73),vec3(.92,.68,.47),tex);
 if(surfaceID==42.){
  float rib=abs(fract(vLocal.x*.38)-.5);
  float join=(1.-smoothstep(.004,.028+texel,rib))*detail;
  diffuseColor.rgb*=vec3(.94,1.,.996)*(1.09-.24*join);
  spark*=.22;
 }
 // A grit-filled binder on lapped steel sheets. X runs down the flight lane.
 // Alpha carries independent grit, B carries connected longitudinal scuffs.
 float gritHeight=0.,wearTrack=0.;
 if(surfaceID==43.){
  vec2 lane=vLocal.xz;
  vec2 footprint=max(fwidth(lane),vec2(.0001));
  float pixel=max(footprint.x,footprint.y);
  float gritFade=closeHull*(1.-smoothstep(.045,.145,pixel));
  float panelFade=1.-smoothstep(.12,.57,pixel);
  vec2 sheetSize=vec2(3.82,1.37);
  vec2 cell=lane/sheetSize+vec2(.29,.5);
  cell.x+=.5*mod(floor(cell.y),2.);
  vec2 dist=abs(fract(cell+.5)-.5)*sheetSize;
  vec2 groove=(1.-smoothstep(vec2(.004),vec2(.024)+.65*footprint,dist))
              *min(vec2(1.),.049/footprint)*panelFade;
  float jointDeck=max(groove.x,groove.y);
  float panel=fract(dot(fract(floor(cell)*vec2(.1031,.11369)),vec2(17.81,31.27)))-.5;
  vec4 grit=texture2D(patina,mat2(.041,.018,-.018,.041)*lane);
  float grains=(grit.a-.5)*gritFade;
  float streak=texture2D(patina,lane*vec2(.056,.814)).b;
  wearTrack=smoothstep(.43,.86,streak+.19*(tex-.5))*panelFade;
  float aggregate=.19*panel*panelFade+.92*grains+.34*(grit.b-.5)+.24*wearTrack;
  // Exposed mineral aggregate still reads through very dark yard colours.
  vec3 binder=mix(albedo,vec3(.078,.112,.139),.55);
  diffuseColor.rgb=binder*(1.+aggregate-.58*jointDeck);
  gritHeight=.006*grains-.011*jointDeck;
 }
 if(surfaceID==44.)lightMask*=.63;
 if(gun)diffuseColor.rgb*=vec3(.77,.82,.89);
 if(surfaceID==35.){diffuseColor.rgb*=.39;iron=0.;}
 if(glass>.5)diffuseColor.rgb*=vec3(.67,.78,.85);
 float noiseFinish=.15*(tex-.5)+.105*(tint-.5);
 metal=vResponse.y;
 rough=clamp(vResponse.x-.147*wearTrack+noiseFinish*(.37+vResponse.z)+.075*saw+.14*seam,.115,.98);
 float microHeight=gritHeight+(.0026*saw+.0017*(tint-.5)+.0011*(tex-.5)-.009*ridge)*vResponse.z*detail;
`;

// View-space surface gradient, in metres. No tangent seams on mirrored hulls.
const reliefShader=`
 vec3 hullDx=dFdx(-vViewPosition),hullDy=dFdy(-vViewPosition);
 vec3 tangX=cross(hullDy,normal),tangY=cross(normal,hullDx);
 float areaHull=dot(hullDx,tangX);
 vec3 gradHull=tangX*dFdx(microHeight)+tangY*dFdy(microHeight);
 normal=normalize(normal-sign(areaHull)*gradHull/max(1.e-8,abs(areaHull)));
`;
const coatShader=`
 float polish=vResponse.w*(1.-erosion*.81)*(1.-tattoo*.83);
 vec3 reflectedHull=mix(vec3(.055,.099,.123),vec3(.32,.42,.53),high);
 float flashHull=(stripe*.48+lip*.23)*(.42+.58*closeHull);
 outgoingLight+=polish*(reflectedHull*(.077+.68*edge)+flashHull*vec3(.245,.209,.166))
                *(.46+.54*(1.-roughnessFactor));
`;
export function finishShipShader(shader){
 shader.uniforms.shipResponse={value:response};
 shader.vertexShader='uniform vec4 shipResponse['+table.length+']; varying vec4 vResponse;\n'+
  shader.vertexShader.replace('vKind=kind;', 'vKind=kind; vResponse=shipResponse[int(kind)];');
 shader.fragmentShader='varying vec4 vResponse;\n'+shader.fragmentShader
  .replace('float k=floor(vKind+0.5);',`float k=floor(vKind+0.5);
   if(k==34.||k==35.)k=6.;else if(k==36.)k=18.;else if(k==37.)k=1.;
   else if(k==40.)k=6.;else if(k==41.)k=5.;else if(k==42.)k=23.;else if(k==43.)k=0.;else if(k==44.)k=4.;`)
  .replace('if(k==0.){','if(k==0.&&vKind!=43.){')
  .replace('if(k==14.||k==18.){','if(k==14.){')
  .replace('if(k==14.||k==17.||k==18.){','if(k==14.||k==17.){')
  .replace('// ship surface',finishShader)
  .replace('vec3 gleam=vec3(',`
   // Filter reflected ribbons when a polished fillet spans several
   // sky elevations in one pixel. Leave broad close highlights untouched.
   float raySpan=min(.55,fwidth(hem));
   if((brass>0.||iron>0.)&&raySpan>.055){
    float spread=(raySpan-.055)*.45;
    stripe=(1.-smoothstep(.022,.174+spread,abs(hem-.47)))*(.196/(.196+spread));
    lip=(1.-smoothstep(.018,.078+spread,abs(hem-.111)))*(.096/(.096+spread));
   }
   vec3 gleam=vec3(`)
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+reliefShader)
  .replace('#include <opaque_fragment>',coatShader+'\n#include <opaque_fragment>');
}
