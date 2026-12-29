import * as T from 'three';
import {clamp} from '../math.js';

// Only local damage produces reflected light. No shooter position, bearing
// or unfiltered simulation event is used. The normal camera is rebuilt
// before each call, including while the presentation clock is paused.
export class BridgeImpact{
 constructor(view){
  this.view=view;
  this.until=-Infinity;
  this.last=-1;
  this.base=new T.Quaternion();this.applied=new T.Quaternion();
 }
 makeLight(){
  const mat=new T.ShaderMaterial({
   transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
   uniforms:{side:{value:0},gain:{value:0},eye:{value:new T.Vector3()}},
   vertexShader:`varying vec2 pane;
    uniform vec3 eye;
    void main(){
     pane=position.xy;
     gl_Position=vec4(position.xy,distance(cameraPosition,eye)<.02?0.:2.,1.);
    }`,
   fragmentShader:`varying vec2 pane;
    uniform float side,gain;
    void main(){
     float rail=smoothstep(.12,1.1,abs(pane.x)*.76-pane.y*.6);
     float falloff=.67+.33*pane.x*side;
     float heat=rail*falloff;
     gl_FragColor=vec4(mix(vec3(.95,.18,.038),vec3(1.48,.74,.23),heat),gain*heat);
     #include <colorspace_fragment>
    }`
  });
  const light=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  light.name='舰桥 · 舷侧返光';light.frustumCulled=false;light.renderOrder=905;
  light.raycast=()=>{};this.view.scene.add(light);
  return light;
 }
 apply(frame){
  const {camera,eye}=this.view;
  if(this.light)this.light.visible=false;
  if(!camera)return;
  if(this.didMove&&camera.quaternion.equals(this.applied)){
   camera.quaternion.copy(this.base);camera.updateMatrixWorld(true);
  }
  this.didMove=false;
  const u=eye?.ship?.v;
  if(!u||u.team!==0||eye.mode==='chart'||u.disabled){
   this.until=-Infinity;this.last=frame.sequence;return;
  }
  const t=frame.time;
  if(this.id!==u.id||t<this.at)this.until=-Infinity;
  this.id=u.id;
  if(this.last!==frame.sequence){
   this.last=frame.sequence;
   for(const e of frame.arrived){
    if(e.target!==u.id||!(e.amount>0)||!['hit','detonate','amount'].includes(e.kind))continue;
    const at=frame.eventTime(e);
    if(at>t+1e-8||t-at>.48)continue;
    const strength=clamp(Math.sqrt(e.amount/48),.24,1);
    if(this.until>t&&strength<this.force*Math.exp(-8*(t-this.at)))continue;
    this.at=at;this.until=at+.48;this.force=strength;
    const m=camera.matrixWorld.elements;
    this.side=e.kind==='amount'?0:clamp(((e.x-u.x)*m[0]+(e.z-u.z)*m[2])/4,-1,1)||0;
   }
  }
  if(!(t<this.until))return;
  const age=Math.max(0,t-this.at);
  const pulse=this.force*Math.exp(-age*7.8)*(1-age/.48);
  const light=this.light??=this.makeLight(),uniform=light.material.uniforms;
  uniform.eye.value.copy(camera.position);
  uniform.side.value=this.side;
  uniform.gain.value=(frame.reduced?.14:.62)*pulse;
  light.visible=uniform.gain.value>.002;
  if(frame.reduced||frame.shake===false||eye.observing)return;
  this.base.copy(camera.quaternion);
  camera.rotateX(.026*pulse*Math.sin(38*age+.63));
  camera.rotateZ(.038*pulse*(this.side||.31)*Math.cos(29*age));
  camera.updateMatrixWorld(true);
  this.applied.copy(camera.quaternion);this.didMove=true;
 }
 dispose(){
  if(this.light){
   this.light.removeFromParent();this.light.geometry.dispose();this.light.material.dispose();
   this.light=null;
  }
 }
}
