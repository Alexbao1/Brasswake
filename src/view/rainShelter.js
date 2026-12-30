import {Matrix4,Vector4} from 'three';

// Ship coordinates, metres. The chart room sits below the raised open
// helm. Roof heights follow starterDeck's seat rather than hull roll.
export function shelterUniforms(){
 return {rainHull:{value:new Matrix4()},rainRoom:{value:new Vector4()}};
}
export const shelterCode=`
 uniform mat4 rainHull;
 uniform vec4 rainRoom;
 float roomCover(vec3 p){
  float cabin=min(min(p.x+28.,-17.-p.x),4.23-abs(p.z));
  float helm=min(min(p.x+20.79,-15.77-p.x),1.61-abs(p.z-2.22));
  float lower=min(cabin,min(p.y-8.95,rainRoom.y-.20-p.y));
  float upper=min(helm,min(p.y-rainRoom.y+.12,rainRoom.y+2.50-p.y));
  return smoothstep(-.06,.24,max(lower,upper));
 }
`;
// Cull only drops under the two roofs. Keep rain visible through openings.
// A single program variant per weather bank, sharing the wet material pose.
const installed=new WeakSet();
export function updateShelter(u,view,ship){
 const room=u.rainRoom.value;
 room.set(0,0,0,0);
 if(!ship||ship.s.frame!=='freight'||!ship.model.userData?.helmSeat?.walk?.tools)return;
 const model=ship.model;
 u.rainHull.value.compose(model.position,model.quaternion,model.scale).invert();
 room.set(1,model.userData.helmSeat.eye[1]-1.63,Math.sin(model.rotation.x),0);
 const mat=view.ocean.bank?.rain?.material;
 if(!mat||installed.has(mat)||!mat.vertexShader.includes('if(opacity<.002)'))return;
 Object.assign(mat.uniforms,u);
 mat.vertexShader=shelterCode+mat.vertexShader.replace('if(opacity<.002)',`
  if(rainRoom.x>.5)opacity*=1.-roomCover((rainHull*vec4(cameraPosition+local,1.)).xyz);
  if(opacity<.002)`);
 mat.needsUpdate=true;
 installed.add(mat);
}
