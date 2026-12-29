// The dial *faces* are HTML. The timber, collars, shelf and tools are
// ordinary depth-tested objects in the camera's own frame. No second render.
import * as T from 'three';
import {wetUniform,rainFilm} from './wetDeck.js';
import {clamp,smooth} from '../math.js';
import {consoleFinish,makePedestal} from './helmPedestal.js';
import {makeCounter} from './helmCounter.js';

const LAYER=12;

// Local X is right of the centreline. Y starts on the lower sill. The dial
// seats lie on z=0. Read this frame's projection at matrix propagation time,
// after HelmCamera has interpolated both near and FOV (including a second V
// during a move). Projecting any seat gives (W/2+x,H-y) at every attitude.
class Sill extends T.Group{
 constructor(view){
  super();
  this.name='Helm console';
  this.layers.set(LAYER);
  this.W=view.width||1536;this.H=view.height||876;
 }
 updateMatrixWorld(force){
  const camera=this.parent;
  if(camera?.isPerspectiveCamera){
   const m=camera.projectionMatrix.elements;
   const depth=camera.near*1.10;
   this.position.set(0,-depth/m[5],-depth);
   this.scale.set(2*depth/(m[0]*this.W),2*depth/(m[5]*this.H),depth/Math.max(1540,1.65*this.H));
  }
  super.updateMatrixWorld(force);
 }
}

function consoleMaterial(view){
 return new T.ShaderMaterial({
  name:'Helm · waxed joinery',side:T.DoubleSide,vertexColors:true,
  uniforms:{grain:{value:view.noise},sun:{value:view.sunDir??new T.Vector3(.2,.7,.5)},
   night:{value:0},watch:{value:0},wetDeck:wetUniform(view.material)},
  vertexShader:`
   attribute float kind;
   varying vec3 tint,at,nrm;
   varying float k;
   void main(){
    tint=color;at=position;nrm=normal;k=kind;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   ${rainFilm}
   uniform sampler2D grain;
   uniform vec3 sun;
   uniform float night,watch;
   varying vec3 tint,at,nrm;
   varying float k;
   void main(){
    vec3 n=normalize(nrm),v=normalize(vec3(-at.x*.00046,.273-at.y*.0004,1.));
    if(dot(v,n)<0.)n=-n;
    vec3 s=mat3(viewMatrix)*sun;
    vec3 key=normalize(vec3(-.56,.88,.63)+s*.31*(1.-night));
    float diffuse=max(dot(key,n),0.);
    float rim=pow(1.-clamp(dot(v,n),0.,1.),2.);
    float glint=clamp(dot(normalize(key+v),n),0.,1.);
    float edge=clamp(dot(normalize(vec3(.74,.23,.51)),n),0.,1.);
    vec2 uv=vec2(at.x,at.y-at.z*.43);
    vec2 p=abs(k-2.)<.2?uv.yx:uv;
    vec4 tex=texture2D(grain,p*vec2(.0018,.0092));
    vec3 body=tint;
    float grainLine=0.;
    if(abs(k-2.)<.2||abs(k-13.)<.2){
     // Long sawn grain and fine meandering growth rings. UVs are in the
     // local timber frame, so no noise swims with a moving camera.
     float arc=p.y*.91+tex.b*15.+3.1*sin(p.x*.026+tex.a);
     grainLine=sin(arc)+.31*cos(arc*2.61);
     body*=.70+.41*tex.b+.17*tex.a+.083*grainLine;
    }
    float fiber=step(9.5,k)*(1.-step(11.5,k));
    if(fiber>.5){
     float lay=k<10.5?sin(dot(at,vec3(1.74,-1.04,.82))):sin(uv.x*2.18)*cos(uv.y*2.01);
     body*=.81+.27*tex.g+.123*lay;
    }
    vec3 fill=mix(vec3(.59,.63,.69),vec3(.34,.40,.53),night);
    vec3 lamp=mix(vec3(1.23,1.09,.91),vec3(1.04,.74,.46),night);
    vec3 col=body*(fill+lamp*(.25+.69*diffuse));
    float brass=1.-step(.2,abs(k-1.)),iron=1.-step(.2,abs(k-6.));
    float silver=1.-step(.2,abs(k-27.)),metal=brass+iron+silver;
    if(metal>.5){
     vec3 sheen=mix(vec3(.62,.78,.82),vec3(1.36,.91,.43),brass);
     col*=.81+.34*tex.a;
     col+=sheen*(.018+.105*rim+.73*pow(glint,28.)+.28*pow(edge,21.));
    }else if(abs(k-5.)<.2||abs(k-18.)<.2){
     col+=vec3(.61,.91,1.)*(.23*rim+.37*pow(glint,16.));
    }else if(abs(k-19.)<.2||abs(k-4.)<.2){
     col=tint*(1.18+.15*night+.044*sin(at.x*.016+watch*1.8));
    }else{
     col+=vec3(.082,.071,.045)*pow(glint,16.)*(1.-fiber);
    }
    if(wetDeck.x>0. && (abs(k-2.)<.2||abs(k-13.)<.2)){
     float spray=wetDeck.x*smoothstep(.26,.72,tex.b)*smoothstep(.14,.78,n.y);
     col*=1.-.21*spray;
     col+=vec3(.54,.76,.94)*spray*(.09+.19*rim+.21*dropRing(at.xz*.027))*(1.-.63*night);
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}

export class HelmConsole{
 constructor(view,ship,layout){
  this.view=view;
  this.layout=layout;
  this.root=new Sill(view);
  const {camera,scene}=view;
  const finish=consoleFinish(ship,layout);
  const mat=this.material=consoleMaterial(view);
  const fit=(forge,name)=>{
   const mesh=forge.mesh(mat,false);
   mesh.name=name;mesh.frustumCulled=false;
   mesh.layers.set(LAYER);
   mesh.raycast=()=>{};
   this.root.add(mesh);
   return mesh;
  };
  this.base=fit(makePedestal(layout,finish),'Instrument seats');
  this.shelf=fit(makeCounter(layout,finish),'Watchkeeper’s desk');
  this.shelf.visible=false;
  this.hadLayer=camera.layers.isEnabled(LAYER);
  this.mountedCamera=!camera.parent;
  if(this.mountedCamera)scene.add(camera);
  camera.add(this.root);camera.layers.enable(LAYER);
 }
 update(W,H,phase=0,hidden=false,t=0){
  if(!this.root)return;
  this.root.visible=!hidden;
  if(hidden)return;
  this.root.W=Math.max(1,W);this.root.H=Math.max(1,H);
  const show=smooth(clamp((phase-.06)/.92));
  this.shelf.visible=show>.001;
  // The desk emerges bodily from below. The bearings and the key seats
  // never move relative to the dial glass, including during reversals.
  this.shelf.position.y=-348*(1-show);
  const u=this.material.uniforms;
  u.night.value=this.view.ocean?.u?.night?.value??+(this.view.weather==='moon');
  u.watch.value=t;
 }
 dispose(){
  if(!this.root)return;
  const {camera,scene}=this.view;
  this.root.removeFromParent();
  this.base.geometry.dispose();this.shelf.geometry.dispose();
  this.material.dispose();
  if(!this.hadLayer)camera.layers.disable(LAYER);
  if(this.mountedCamera&&camera.parent===scene&&!camera.children.length)scene.remove(camera);
  this.root=this.base=this.shelf=this.material=null;
 }
}
