import * as T from 'three';

// Rain blown off the tops has a short life above the surface. Each
// strip starts on the actual water vertex evaluated by Ocean; only the
// high two tiers draw this single instanced layer. No emitter history.
const side=64,space=3.65;
const radius=space*(side/2-2);
export const squallHeader=`
#ifdef SQUALL_SPRAY
 uniform vec3 driftOrigin;
 uniform sampler2D wash;
 uniform vec2 patchOrigin;
 uniform float washSize;
 varying vec2 jet;
 varying vec4 plume;
 vec3 spumeSeed(vec2 cell){
  vec3 q=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
 }
#endif
`;

// Snap the patch to a chart lattice, jittered once per cell. Use the
// render-only chart translation to stay in place over a scene rebase.
export const squallRoot=`
#ifdef SQUALL_SPRAY
   vec2 cellOrigin=(center-driftOrigin.xy)/${space};
   vec2 index=vec2(gl_InstanceID%${side},gl_InstanceID/${side});
   vec2 cell=floor(cellOrigin)+index-${(side/2).toFixed(1)};
   vec3 seed=spumeSeed(cell);
   vec2 sampleAt=(cell-cellOrigin+.5+.94*(seed.xy-.5))*${space};
   float ring=1.-smoothstep(${(radius-24).toFixed(1)},${radius.toFixed(1)},length(sampleAt));
   pos=vec3(center.x+sampleAt.x,0.,center.y+sampleAt.y);
   jet=vec2(0.);plume=vec4(0.);
   gl_Position=vec4(2.,2.,2.,1.);
   vec4 clip=projectionMatrix*viewMatrix*vec4(pos,1.);
   if(ring<=.0||clip.w<-12.||clip.w>325.||any(greaterThan(abs(clip.xy),vec2(clip.w)+18.*vec2(projectionMatrix[0][0],projectionMatrix[1][1]))))return;
#else
   pos.xz+=center;
#endif
`;
export const squallTip=`
#ifdef SQUALL_SPRAY
   vec2 flow=mat2(.982,.189,-.189,.982)*vec2(swellX.x,swellZ.x)*24.033;
   float lean=-dot(stormLip.xy,flow);
   float heightZone=smoothstep(.71,2.68,pos.y+.62*waveFace.w);
   float breakUp=smoothstep(.16,.96,stormLip.z+waveFace.w*.52);
   float blow=heightZone*breakUp*stormLip.w*(1.-smoothstep(.028,.137,abs(lean-.019)));
   float eye=length(cameraPosition-pos);
   blow*=ring*smoothstep(.46,.88,rough)*smoothstep(5.5,13.,eye)*(1.-smoothstep(175.,315.,eye));
   blow*=1.-.63*smoothstep(.31,.93,abs(cameraPosition.y-pos.y)/max(eye,.1));
   if(blow<.012)return;
   // Stay outside the hull. Depth testing still clips the visible part
   // against the rail, the ship's silhouette and the next bank of water.
   vec2 rel=(pos.xz-patchOrigin)/washSize;
   float underShip=texture2D(wash,rel+.5).g*(1.-smoothstep(.47,.5,max(abs(rel.x),abs(rel.y))));
   blow*=1.-smoothstep(.008,.21,underShip);
   float age=position.y,side=position.x;
   float tall=(1.13+seed.x*1.31)*(.69+.61*blow);
   vec2 arc=vec2(-flow.y,flow.x)+flow*(seed.y-.5)*2.16;
   vec2 foot=arc*side*(1.39+1.53*seed.x+1.18*age);
   // Tangent footing: the two ends rise with a tilted lip rather than
   // cutting the back of a wave along a flat, horizontal plane.
   pos.y+=age*tall-.09+dot(waveFace.xy,foot)*(1.-.83*age);
   pos.xz+=flow*age*(2.6+2.33*seed.z)+foot;
   plume=vec4(seed.xy,driftOrigin.z,blow);
   jet=position.xy;
#endif
`;

const fragmentShader=`
 uniform sampler2D seaNoise;
 uniform vec3 tint,fogColor;
 uniform float night,fastSea;
 varying vec2 jet;
 varying vec4 plume;
 void main(){
  // Broken fine droplets stream up and away from a heavier, short neck.
  // Use wrapped integer cycles to avoid a flash on a long watch.
  vec2 uv=plume.xy+jet*vec2(.62,.109)-vec2(0.,plume.z*.1875);
  vec4 air=texture2D(seaNoise,uv);
  vec2 fine=uv*vec2(2.,3.)+.093*air.rg;
  float mist=texture2D(seaNoise,fine).b;
  float lift=jet.y+.27*(air.b-.5)+.14*(mist-.5);
  float volume=(1.-smoothstep(.08,1.,abs(jet.x)))*(1.-smoothstep(.19,.95,lift))*smoothstep(.036,.32,jet.y);
  float droplets=smoothstep(.33,.85,.56*mist+.44*air.b+.27*(air.r-.5));
  float alpha=volume*plume.w*(.042+.56*droplets)*(1.-.86*fastSea);
  vec3 white=mix(vec3(.76,.89,.90)*mix(vec3(1.),tint,.54),fogColor,.19);
  gl_FragColor=vec4(white*(1.-.74*night),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
export function makeSpindrift(o,vertexShader){
 const geo=new T.InstancedBufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
 geo.setIndex([0,1,2,2,1,3]);
 geo.instanceCount=side*side;
 const uniforms={...o.u,driftOrigin:{value:new T.Vector3()}};
 const mat=new T.ShaderMaterial({uniforms,defines:{SQUALL_SPRAY:1,CHANNEL_DEPTH:1},vertexShader,fragmentShader,
  side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false});
 const spray=new T.Mesh(geo,mat);
 spray.name='Spindrift';spray.renderOrder=-31;spray.frustumCulled=false;
 // Ocean.reflect hides the mesh, including this child.
 o.mesh.add(spray);
 return spray;
}
export function updateSpindrift(o,vertexShader,fine,distance){
 const s=o.surface;
 const active=fine&&s.rough>.46&&!s.harbor&&distance<448&&!o.bank?.reducedMotion;
 if(!active){
  if(o.spindrift)o.spindrift.visible=false;
  return;
 }
 const m=o.spindrift??=makeSpindrift(o,vertexShader);
 m.visible=true;
 m.material.uniforms.driftOrigin.value.set(s.offsetX,s.offsetZ,s.motion%512);
}
