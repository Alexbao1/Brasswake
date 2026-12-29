import {Vector4} from 'three';

// Only meshes carrying real rope spans allocate this static offset. Keep
// the stamp UVs untouched, including on undecked working craft.
export function packStays(p,stays){
 const offset=new Int8Array(p.length);
 for(const {start,end,a,b} of stays)for(let i=start;i<end;i++){
  // Tube emits two triangles per side, starting at A,A,B then B,B,A.
  const j=(i-start)%6,center=j===0||j===1||j===5?a:b;
  for(let k=0;k<3;k++)offset[3*i+k]=Math.round((p[3*i+k]-center[k])*1000);
 }
 return offset;
}

// A nominal 1.3 px stay still leaves individual pixels partly sky at
// oblique angles. Bound the added radius at .21 px per side, even there.
export const coverage=Object.freeze({diameter:1.8,limit:1.72,extra:.42});
const rigVertex=`
 if(kind==10.){
  vec3 radial=stayOffset*.001;
  if(rigHeight>0.&&projectionMatrix[2][3]<0.){
   float distanceRig=max(.001,-(modelViewMatrix*vec4(position-radial,1.)).z);
   float widthRig=length(radial)*rigHeight*projectionMatrix[1][1]/distanceRig;
   float increase=min(${coverage.extra},max(0.,${coverage.diameter}-widthRig));
   float lift=min(${coverage.limit-1},increase/max(.001,widthRig));
   transformed+=radial*lift*smoothstep(.08,.28,widthRig);
  }
 }
`;

// The same material can be used for the main scene and smaller reflections.
export function rigViewport(material){
 material.defaultAttributeValues={...material.defaultAttributeValues,stayOffset:[0,0,0]};
 const viewport=new Vector4(),height={value:0};
 material.onBeforeRender=renderer=>{
  height.value=renderer.getCurrentViewport(viewport).w;
 };
 return height;
}
export function filterRig(shader,height){
 shader.uniforms.rigHeight=height;
 shader.vertexShader='attribute vec3 stayOffset; uniform float rigHeight;\n'+shader.vertexShader.replace('vStamp=uv;','vStamp=uv;'+rigVertex);
}
