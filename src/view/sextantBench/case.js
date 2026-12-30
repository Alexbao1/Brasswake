import * as T from 'three';
import {ENVELOPE,OPTIC} from '../shipSurface.js';
import {GOLD,CLOTH,GLASS,LACQUER,WOOD} from '../forge.js';

// The lining and the skin share the same small-scale folds. No screen
// texture or scene copy: light from the lining passes through the skin.
const mottling=`
 varying vec3 benchP;
 float fleck(vec2 p){
  vec3 s=fract(p.xyx*vec3(.1031,.11369,.13787));
  s+=dot(s,s.yzx+19.19);
  return fract((s.x+s.y)*s.z);
 }
 float nap(vec2 p){
  vec2 q=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(fleck(q),fleck(q+vec2(1.,0.)),u.x),
             mix(fleck(q+vec2(0.,1.)),fleck(q+1.),u.x),u.y);
 }`;
const metal=`
 // A per-face slot can interpolate to an adjacent floating point value.
 float tag=floor(benchKind+.5);
 vec3 bn=normalize(vViewPosition);
 vec3 refl=reflect(-bn,normal);
 vec2 grainP=benchP.xz+benchP.y*vec2(.17,1.);
 vec2 footprint=fwidth(grainP);
 float glint=pow(max(0.,1.-abs(refl.y+.18*refl.x-.12)),18.);
 float lightLevel=clamp(dot(outgoingLight,vec3(.333))*5.,.012,1.);
 if(tag==${GOLD}.||tag==${LACQUER}.||tag==${GLASS}.){
   float horizon=smoothstep(-.17,.21,refl.y);
   vec2 rate=vec2(42.,230.);
   float turned=mix(nap(grainP*rate),.5,smoothstep(.3,1.,length(footprint*rate)));
   float line=exp(-28.*abs(refl.x+.31));
   vec3 base=outgoingLight;
   if(tag==${GOLD}.)outgoingLight=base*(.29+.63*horizon+.16*turned)
    +lightLevel*vec3(1.,.77,.49)*(.76*glint+.51*line+.044*turned);
   else if(tag==${GLASS}.)outgoingLight=base*(.29+.64*horizon)+lightLevel*vec3(.61,.82,1.)*(glint+.4*line);
   else outgoingLight=base*(.43+.26*turned)+lightLevel*vec3(.22,.35,.47)*(.4*glint+.2*line);
 }else if(tag==${CLOTH}.){
   vec2 st=(benchP.zx+vec2(benchP.y*.65,benchP.y))*20.;
   float fold=nap(st+nap(st*1.9));
   outgoingLight*=.26+.8*fold+.28*nap(st*8.);
 }else if(tag==${WOOD}.){
   vec2 rate=vec2(118.,8.);
   outgoingLight*=.59+.37*mix(nap(grainP*rate),.5,smoothstep(.3,1.,length(footprint*rate)));
 }`;
const film=`
 vec2 p=(benchP.xz-vec2(0.,.612))/.198;
 float r=length(p),a=atan(p.y,p.x);
 float wave=nap(p*3.+nap(p*6.));
 float fold=nap(p*vec2(4.,18.)+wave*2.);
 float edge=smoothstep(.4,1.,r);
 vec2 v=vec2(a*9.+wave*2.+fold*.38,r*4.);
 float width=max(.023,fwidth(v.x)*.28);
 float branch=abs(fract(v.x+.48*nap(v*2.))-.5);
 float vein=1.-smoothstep(.005,width+.01,branch);
 float fine=1.-smoothstep(0.,width*1.5,abs(fract(v.x*2.45-nap(v*4.))-.5));
 float sap=edge*(vein+.47*fine);
 vec3 pigment=mix(vec3(.16,.31,.47),vec3(.24,.62,.42),edge);
 vec3 sheen=vec3(.41,.67,.76)*pow(fold,5.);
 float lightLevel=clamp(dot(outgoingLight,vec3(.25)),.004,.83);
 outgoingLight=lightLevel*(pigment*(.42+.6*wave)+sheen+vec3(1.6,1.03,.36)*(sap+.28*pow(r,7.)));
 diffuseColor.a=opacity*clamp(.42+.19*fold+.3*edge+sap,.4,.95);`;

export function fittingMaterial(skin=false){
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:!skin,roughness:skin?.47:.38,transparent:skin,depthWrite:!skin});
 m.forceSinglePass=true;
 m.customProgramCacheKey=()=>skin?'meridian-film3':'meridian-fittings3';
 m.onBeforeCompile=s=>{
  const attrib=skin?'':'varying float benchKind;';
  s.vertexShader=attrib+'varying vec3 benchP;'+(skin?'':'attribute float kind;')+'\n'+s.vertexShader.replace(
   '#include <begin_vertex>','$&\nbenchP=position;'+(skin?'':'benchKind=kind;'));
  s.fragmentShader=attrib+mottling+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',(skin?film:metal)+'\n$&');
 };
 return m;
}
// Transparent optics use dedicated shaders but keep the same per-vertex
// material vocabulary as the solid parts, including in inspection mode.
function labelOptic(g,kind){
 const n=g.attributes.position.count;
 g.setAttribute('kind',new T.BufferAttribute(new Uint8Array(n).fill(kind),1));
}
function mountSkin(bench,lod){
 const count=[56,16,10][lod],rings=[6,2,1][lod];
 const geometry=new T.BufferGeometry();
 // Concentric sections allow the seam to stay seated while the centre sags.
 const a=[],ids=[];
 for(let j=0;j<=rings;j++)for(let i=0;i<count;i++){
  const t=i*Math.PI*2/count,f=j/rings,r=f*.198;
  a.push(r*Math.cos(t),-.397+.018*f*f+.005*f*(1-f)*Math.sin(t*5+f*3),.612+r*Math.sin(t));
  if(j){
   const n=j*count+i,k=j*count+(i+1)%count;
   ids.push(n-count,k,n);
   if(j>1)ids.push(n-count,k-count,k);
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(a,3));
 geometry.setIndex(ids);
 geometry.computeVertexNormals();
 labelOptic(geometry,ENVELOPE);
 const skin=new T.Mesh(geometry,fittingMaterial(true));
 skin.name='鲸膜';skin.renderOrder=2;bench.add(skin);
 return skin;
}

function objective(head){
 // Closed biconvex blank. Front faces only, no back-surface double glint,
 // scene copy or recursion into the water reflection.
 const profile=[[0,-.018],[.073,-.017],[.142,-.014],[.2,-.009],
  [.215,-.006],[.215,.006],[.2,.009],[.142,.014],[.073,.017],[0,.018]];
 const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48).rotateZ(-Math.PI/2);
 const m=new T.MeshStandardMaterial({transparent:true,depthWrite:false,opacity:.12,roughness:.31});
 m.customProgramCacheKey=()=>'meridian-crown1';
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 optic;\n'+s.vertexShader.replace('#include <begin_vertex>','$&\noptic=position.zy/.215;');
  s.fragmentShader='varying vec2 optic;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eyeDir=normalize(vViewPosition);
   float rim=smoothstep(.81,1.,length(optic));
   float grazing=1.-max(0.,dot(normal,eyeDir));
   vec3 skyRay=reflect(-eyeDir,normal);
   float gleam=exp(-29.*abs(skyRay.y+.32*skyRay.x-.39));
   float band=pow(max(0.,1.-abs(optic.y+.4*optic.x-.68)),14.);
   float sky=clamp(dot(outgoingLight,vec3(.28)),.005,1.);
   outgoingLight=sky*(vec3(.24,.49,.64)+vec3(.65,.87,1.)*(gleam+.54*band+.43*rim));
   diffuseColor.a=min(.52,opacity+.21*rim+.11*band+.14*gleam+.18*grazing*grazing);
   #include <opaque_fragment>
  `);
 };
 // The turned blank uses local coordinates, never the gilding atlas.
 g.deleteAttribute('uv');
 labelOptic(g,OPTIC);
 const lens=new T.Mesh(g,m);
 lens.name='观察镜玻璃';lens.renderOrder=1;head.add(lens);
}

export function lensControl(bench,head,pointer,lod){
 if(!lod)objective(head);
 const skin=mountSkin(bench,lod);
 return function setLens(film=0,left=1,alt=30){
  const t=Math.min(1,Math.max(0,film)),loaded=t>=.5;
  if(pointer)pointer.rotation.x=(45-Math.max(0,Math.min(90,alt)))*Math.PI/180;
  const parent=loaded?head:bench;
  if(skin.parent!==parent)parent.add(skin);
  const blend=Math.abs(t*2-1);
  skin.visible=left>0&&blend>0;
  skin.material.opacity=blend*blend*(3-2*blend)*(loaded?.74:1);
  if(loaded){
   // Flatten against the rear glass with the rim seated inside the lip.
   skin.rotation.z=-Math.PI/2;
   skin.scale.set(1.066,.72,1.066);
   skin.position.set(.379*.72-.014-.011*(1-blend),0,-.612*1.066);
  }else{
   skin.rotation.z=0;skin.scale.setScalar(1);skin.position.set(0,0,0);
  }
 };
}
