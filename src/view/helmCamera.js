// World-axis camera offsets are kept relative to the moving flagship. The
// watch and wheel keep advancing independently of this short real-time move.
import {hasCabin} from './helmFittings.js';
import {Box3,Matrix4,Quaternion,Vector3,Vector4} from 'three';
import {angle,clamp,lerp,smooth} from '../math.js';

// Only the flagship carries this uniform. Do not advance the whole scene's
// near plane: a boat just passing the tack must stay visible. The soft edge
// retains ordinary opaque depth, including where several yards overlap.
const aperture=`
 if(helmWindow.x>0. && cameraPosition.y>0.){
  float span=max(.001,length(helmRay));
  vec3 sight=helmRay/span;
  float altitude=dot(sight,viewMatrix[1].xyz);
  float close=1.-smoothstep(.74*helmWindow.y,helmWindow.y,span);
  // aimAt puts the mark .032 rad below the optical axis. Limit H to the
  // mark's 1.65 degree core and a fine edge ending at 2.5 degrees.
  float mark=1.-smoothstep(.02879,.04362,length(sight.xy+vec2(0.,.032)));
  float axis=1.-smoothstep(.095,.155,length(sight.xy));
  float veil=max(close,max(mark*helmPeek,axis*smoothstep(-.22,-.048,altitude)*helmWindow.w));
  veil*=helmWindow.x;
  if(veil>=.999 || veil>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
 }
`;
function instrumentMaterial(source,uniform,peek,shared){
 const copy=source===shared||source.userData.sharedSkin;
 const mat=copy?source.clone():source;
 if(copy)delete mat.userData.sharedSkin;
 const compile=source.onBeforeCompile,key=source.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'-helm1';
 mat.onBeforeCompile=(shader,renderer)=>{
  compile.call(source,shader,renderer);
  shader.uniforms.helmWindow=uniform;shader.uniforms.helmPeek=peek;
  // The cloth pennants are ShaderMaterials. The hull uses the standard
  // view-space varying after its original wear/paint shader has been applied.
  if(mat.isShaderMaterial){
   shader.vertexShader='varying vec3 helmVector;\n'+shader.vertexShader.replace(
    /void\s+main\s*\(\s*\)\s*\{/,'$& helmVector=(modelViewMatrix*vec4(position,1.)).xyz;');
   shader.fragmentShader='varying vec3 helmVector;\nuniform vec4 helmWindow;uniform float helmPeek;\n'+shader.fragmentShader.replace(
    /void\s+main\s*\(\s*\)\s*\{/,'$& vec3 helmRay=helmVector;'+aperture);
  }else{
   shader.fragmentShader='uniform vec4 helmWindow;uniform float helmPeek;\n'+shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>','$&\n vec3 helmRay=-vViewPosition;'+aperture);
  }
 };
 return mat;
}
const pose=()=>({offset:new Vector3(),focus:new Vector3()});
const fields=['bearing','slope','roll','fov','near','phase','booth','distance','yaw','pitch'];
function copyPose(out,p){
 out.offset.copy(p.offset);out.focus.copy(p.focus);
 for(const k of fields)out[k]=p[k];
}
// Survey from the rail facing the mark. Include the bowsprit and outlying
// yards in the footprint, but only once, before the voyage starts.
function railEnvelope(ship){
 const {model,length,beam}=ship;
 model.updateWorldMatrix(true,true);
 const root=new Matrix4().copy(model.matrixWorld).invert();
 const local=new Matrix4(),part=new Box3(),bounds=new Box3();
 model.traverseVisible(o=>{
  const g=o.geometry;
  if(!g)return;
  if(!g.boundingBox)g.computeBoundingBox();
  local.multiplyMatrices(root,o.matrixWorld);
  bounds.union(part.copy(g.boundingBox).applyMatrix4(local));
 });
 return {
  bow:Math.max(.54*length,bounds.max.x)+2,stern:Math.max(.52*length,-bounds.min.x)+2,
  port:Math.max(.78*beam,-bounds.min.z)+2,starboard:Math.max(.78*beam,bounds.max.z)+2,
  height:clamp(model.userData.bowEye?.[1]??ship.s.deck+6,9,17)
 };
}
// A rounded rectangle lets a bearing pass from bow to beam and aft without
// jumping quadrants. Elevation does not move the eye during a Q check.
function overRail(point,ship,rail,c,s){
 const k=1/Math.pow(c**8+s**8,.125);
 const x=k*c*(c>0?rail.bow:rail.stern),z=k*s*(s>0?rail.starboard:rail.port);
 const a=Math.cos(ship.h),b=Math.sin(ship.h);
 point.set(a*x-b*z,rail.height,b*x+a*z);
}
function target(v,ship,q,rail,observing){
 const eye=v.eye,{model}=ship,d=v.distance,a=v.yaw,p=v.pitch;
 q.focus.subVectors(v.center,model.position);q.distance=d;q.yaw=a;q.pitch=p;
 q.phase=eye?1:0;q.booth=eye?.mode==='pilot'&&!observing?1:0;
 if(!eye){
  q.offset.set(d*Math.cos(a)*Math.cos(p),d*Math.sin(p),d*Math.sin(a)*Math.cos(p)).add(q.focus);
  q.bearing=a+Math.PI;q.slope=-p;q.roll=0;
  q.near=clamp(d*.002,.12,3);q.fov=38;return;
 }
 const {look=0,tilt=0,mode}=eye;
 // A mounted mirror has a single optical centre in hull space. Moving
 // the azimuth hand only swings the eyepiece around that centre. The
 // wide stance lets the officer back away to see the bench and case.
 const glass=eye.instrument&&v.sextant;
 if(glass){
  const t=glass.seatMix,az=glass.az,cos=Math.cos(az),sin=Math.sin(az);
  const pivot=glass.tool?.pivot??model.userData.bowEye??model.userData.pilotEye;
  if(pivot)q.offset.fromArray(pivot);
  else q.offset.set(.32*ship.length,ship.s.deck+3,0);
  q.offset.applyQuaternion(model.quaternion);
  const yaw=ship.h+az,d=lerp(1.28,.154,t),side=.175*(1-t);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  q.offset.x-=d*c+side*s;
  q.offset.z-=d*s-side*c;
  q.offset.y+=lerp(.16,-Math.sin(glass.pitch*Math.PI/180)*d,t);
  q.bearing=yaw;
  q.slope=lerp(-.238,glass.pitch*Math.PI/180,t);
  q.roll=(1-t)*.33*(model.rotation.x*cos+model.rotation.z*sin);
  q.fov=lerp(57,glass.fov??54,t);
  q.near=.031;
  return;
 }
 // On ships with a built bridge, the seat belongs to the model, even
 // before the first view change. Use the same displacement as the hull.
 const seat=mode==='pilot'?model.userData.helmSeat:null;
 const station=mode==='foot'?eye.localEye:seat?.eye??model.userData[mode==='bow'?'bowEye':'pilotEye'];
 if(station)q.offset.fromArray(station);
 else q.offset.set(ship.length*.3,ship.s.deck+6,0);
 q.offset.applyQuaternion(model.quaternion);
 const pitch=model.rotation.z,roll=model.rotation.x;
 const c=Math.cos(look),s=Math.sin(look),steady=observing?.07:.38;
 if(observing)overRail(q.offset,ship,rail,c,s);
 q.bearing=ship.h+look+(seat?.forward?Math.atan2(seat.forward[2],seat.forward[0]):0);
 q.slope=tilt+steady*.063*Math.tanh((pitch*c-roll*s)/.063);
 q.roll=steady*.089*Math.tanh((roll*c+pitch*s)/.089);
 q.fov=eye.fov??(mode==='bow'?67:61);q.near=mode==='foot'?.055:seat?.walk?.075:.13;
}

export class HelmCamera{
 constructor(){
  this.center=new Vector3();
  this.current=pose();this.goal=pose();this.start=pose();
  this.localStart=new Vector3();this.localNow=new Vector3();this.inverse=new Quaternion();
  this.guide=new Vector3();this.portal=new Vector3();
  this.sight={value:new Vector4(0,0,0,0)};this.peek={value:0};
  this.reset();
 }
 reset(){
  this.mode=null;this.ship=null;this.cabin=null;this.moving=this.transfer=this.handOff=false;
  this.walkThrough=null;
  this.phase=this.booth=this.open=this.peek.value=0;this.stopped=this.looked=-Infinity;
  this.sight.value.set(0,0,0,0);
 }
 mount(ship,shared){
  this.reset();this.ship=ship;this.rail=railEnvelope(ship);
  const materials=new Map();
  ship.model.traverse(o=>{
   const m=o.material;
   if(!m||!m.isMeshStandardMaterial&&!m.isShaderMaterial)return;
   if(!materials.has(m))materials.set(m,instrumentMaterial(m,this.sight,this.peek,shared));
   o.material=materials.get(m);
  });
 }
 update(v,now=performance.now()){
  const {ship,current:q,goal,start}=this;
  if(!ship)return null;
  const {model,length,beam}=ship,eye=v.eye,observing=!!(eye?.instrument||eye?.observing);
  const mode=eye?.instrument&&v.sextant?'sextant':observing?'survey':eye?.mode??'chart';
  const wheel=model.userData.helmSeat?.walk?.wheel;
  if(wheel)wheel.rotation.x=clamp(ship.v?.wheel??ship.v?.rudder??0,-1,1)*1.42;
  const needle=model.userData.helmSeat?.walk?.needle;
  if(needle)needle.rotation.y=ship.h+Math.PI/2;
  target(v,ship,goal,this.rail,observing);
  // A cut to the gangway never flies through a mast or a closed roof.
  // Only blend locally if the wheel can be reached from this landing.
  if(this.mode!==mode&&(mode==='foot'||this.mode==='foot')){
   const deck=hasCabin(model.userData.helmSeat?.walk);
   const gap=deck?this.localNow.distanceTo(this.guide.copy(goal.offset).applyQuaternion(this.inverse.copy(model.quaternion).invert())):q.offset.distanceTo(goal.offset);
   const glass=mode==='sextant'||this.mode==='sextant';
   this.handOff=!glass&&(mode==='pilot'||this.mode==='pilot')&&gap<1.58;
   if(deck&&this.handOff)this.localStart.copy(this.localNow);
   if(!this.handOff&&!(glass&&gap<3.45)){this.mode=null;this.moving=this.transfer=false;this.station=mode}
   this.cabin=null;
  }else if(this.mode!==mode)this.handOff=false;
  if(this.mode&&this.mode!==mode){
   // Retarget from the last presented frame, even after a rapid second V.
   copyPose(start,q);this.since=now;
   this.change=Math.abs(start.phase-goal.phase);
   this.station=eye?.mode??this.mode;
   const other=mode==='pilot'?this.mode:this.mode==='pilot'?mode:null;
   this.walkThrough=!this.moving&&model.userData.helmSeat?.walk&&other!=='foot'&&other!=='sextant'?other:null;
   this.toMirror=mode==='sextant'||this.mode==='sextant';
   this.outbound=this.mode==='pilot';
   this.transfer=!this.toMirror&&!this.moving&&!this.change&&(mode==='survey'||this.mode==='survey');
   if(this.transfer){
    // Go out past the nearer rail before looking aft. A straight move
    // across the deck would run through yards and stays.
    const seat=observing?start:goal,a=Math.cos(ship.h),b=Math.sin(ship.h);
    const x=seat.offset.x*a+seat.offset.z*b,z=seat.offset.z*a-seat.offset.x*b;
    this.gate=this.walkThrough?Math.atan2(this.rail.starboard,x):Math.atan2(z<0?-1:1,x/this.rail.bow);
    this.sweep=angle((observing?goal:start).bearing-ship.h-this.gate);
   }
   this.duration=this.handOff?215:this.mode==='chart'||mode==='chart'?820:this.transfer?740:680;
   this.heading=start.bearing+angle(goal.bearing-start.bearing);
   this.moving=true;
  }
  this.mode=mode;
  if(mode==='pilot')this.cabin=eye;
  const u=this.moving?clamp((now-this.since)/this.duration):1;
  if(u===1){copyPose(q,goal);this.moving=false}
  else{
   const p=smooth(u),enter=!!eye;
   // Cover open water early, then settle alongside the foredeck. A fixed
   // linear zoom spends nearly the whole move above the top of the mast.
   const slide=enter?1-(1-p)**2.28:p**2.28;
   const travel=lerp(p,slide,this.change);
   q.offset.lerpVectors(start.offset,goal.offset,travel);
   q.focus.lerpVectors(start.focus,goal.focus,travel);
   q.distance=lerp(start.distance,goal.distance,travel);
   q.yaw=start.yaw+angle(goal.yaw-start.yaw)*p;
   q.pitch=lerp(start.pitch,goal.pitch,p);
   q.phase=lerp(start.phase,goal.phase,p);
   q.near=lerp(start.near,goal.near,travel);
   q.fov=lerp(start.fov,goal.fov,p);
   this.heading+=angle(goal.bearing-this.heading);
   q.bearing=lerp(start.bearing,this.heading,p);
   q.slope=lerp(start.slope,goal.slope,p);q.roll=lerp(start.roll,goal.roll,p);
   q.booth=lerp(start.booth,goal.booth,goal.booth?smooth((u-.67)/.33):smooth(u/.32));
   const t=enter?p:1-p;
   const arc=9.48148*t*t*t*(1-t)*this.change;
   const side=(model.userData.pilotEye?.[2]??0)<0?-1:1;
   // On short cutters the two stations sit under the same low jib.
   // Raise the eye in proportion to the crossing, not the hull length.
   const hop=this.handOff?0:.134*Math.min(length*.41,start.offset.distanceTo(goal.offset));
   this.guide.set((this.station==='pilot'?.187:.054)*length*arc,
    length*.162*arc+hop*Math.sin(p*Math.PI)**2*(1-this.change),
    side*beam*.36*arc).applyQuaternion(model.quaternion);
   q.offset.add(this.guide);
   if(this.transfer){
    const tr=observing?u:1-u;
    if(observing){
     // Track turns through ±π without reversing the side of the walk.
     const turn=angle(goal.bearing-ship.h-this.gate);
     this.sweep=tr<.18?turn:this.sweep+angle(turn-this.sweep);
    }
    const path=this.gate+this.sweep*smooth((tr-.18)/.82);
    overRail(this.guide,ship,this.rail,Math.cos(path),Math.sin(path));
    q.offset.lerpVectors((observing?start:goal).offset,this.guide,smooth(tr/.408));
   }
   if(this.change){
    // Orbit the wide shot's point of aim as the view aligns to the keel.
    // A straight world-space dolly would lose the bow when sailing south.
    const wide=enter?start:goal,theta=q.bearing-wide.bearing;
    const ca=Math.cos(theta)-1,sa=Math.sin(theta);
    const x=wide.offset.x-wide.focus.x,z=wide.offset.z-wide.focus.z;
    const orbit=(enter?1-travel:travel)*this.change;
    q.offset.x+=(ca*x-sa*z)*orbit;
    q.offset.z+=(sa*x+ca*z)*orbit;
    const bow=this.guide.set(length*.51,ship.s.deck+2,0).applyQuaternion(model.quaternion).sub(q.offset);
    const depth=bow.x*Math.cos(q.bearing)+bow.z*Math.sin(q.bearing);
    const aim=Math.atan2(bow.y,Math.max(.1,depth))+.218*t;
    q.slope=lerp(q.slope,aim,smooth(t/.52)*smooth((1-t)/.142)*this.change);
   }
   // Clear the rig during long transfers to the mounting. Keep a
   // short continuous dolly when approaching the same tool on foot.
   if(this.toMirror&&!this.change&&!this.handOff){
    const span=start.offset.distanceTo(goal.offset);
    if(span>3.5)q.offset.y+=Math.sin(Math.PI*u)**2*Math.min(12,span*.37);
   }
   if(this.handOff&&hasCabin(model.userData.helmSeat?.walk)){
    // Stay on the moving deck. From either forward aisle, clear the
    // handles along X before stepping across the spindle line.
    const [x,,z]=model.userData.helmSeat.eye;
    const end=this.guide.copy(goal.offset).applyQuaternion(this.inverse.copy(model.quaternion).invert());
    const a=this.localStart,side=a.x>end.x?a:end;
    if(side.x>x+.41&&Math.abs(side.z-z)>.62){
     this.portal.set(x+.32,side.y,side.z);
     const first=a.distanceTo(this.portal),last=end.distanceTo(this.portal);
     const cut=first/(first+last);
     if(p<cut)q.offset.lerpVectors(a,this.portal,p/cut);
     else q.offset.lerpVectors(this.portal,end,(p-cut)/(1-cut));
    }else q.offset.lerpVectors(a,end,p);
    q.offset.applyQuaternion(model.quaternion);
   }
   if(this.walkThrough)this.passWheelhouse(ship,q,u);
  }
  if(hasCabin(model.userData.helmSeat?.walk)&&(mode==='foot'||mode==='pilot'))
   this.localNow.copy(q.offset).applyQuaternion(this.inverse.copy(model.quaternion).invert());
  if(!this.booth&&!q.booth&&mode!=='pilot')this.cabin=null;
  this.booth=q.booth;this.phase=q.phase;
  this.center.copy(model.position).add(q.focus);
  this.distance=q.distance;this.yaw=q.yaw;this.pitch=q.pitch;
  const camera=v.camera;
  camera.position.copy(model.position).add(q.offset);
  camera.rotation.set(q.slope,-Math.PI/2-q.bearing,q.roll,'YXZ');
  camera.fov=q.fov;camera.near=q.near;
  if(observing)this.stopped=now;
  this.open=observing&&this.moving?smooth(u/.27):1-smooth((now-this.stopped)/235);
  if(eye?.inspect)this.looked=now;
  this.peek.value=1-smooth((now-this.looked)/180);
  // Keep the actual windows and sill opaque in the seat. The aperture
 // is allowed only during passage through the roof or across the bow.
 const seated=model.userData.helmSeat?smooth((q.booth-.52)/.48):0;
 const low=smooth((q.phase-.43)/.26)*(1-seated);
  const extra=this.transfer?0:Math.sin(Math.PI*u)**2*clamp(length*.172,6.4,16);
  this.sight.value.set(mode==='foot'||this.handOff||observing&&!this.moving?0:low,
   clamp(length*.041,1.72,6.6)+extra,this.open,smooth(extra/2.8));
  return this;
 }
 // The quarterdeck roof is a real solid. Use the open side of the
 // wheelhouse, then round the outside of the rig before crossing it.
 passWheelhouse(ship,q,u){
  const {model}=ship,seat=model.userData.helmSeat.eye,kind=this.walkThrough;
  const t=this.outbound?u:1-u,side=this.rail.starboard+2.1;
  const berth=this.outbound?this.start:this.goal;
  if(kind==='bow'){
   const far=this.outbound?this.goal:this.start,bow=model.userData.bowEye;
   const p=smooth((t-.23)/.54);
   this.portal.set(lerp(seat[0],bow[0],p),lerp(seat[1],bow[1],p),side).applyQuaternion(model.quaternion);
   if(t<.23)q.offset.lerpVectors(berth.offset,this.portal,smooth(t/.23));
   else q.offset.lerpVectors(this.portal,far.offset,smooth((t-.77)/.23));
  }else if(t<.56){
   this.portal.set(seat[0],seat[1],side).applyQuaternion(model.quaternion);
   if(t<.24)q.offset.lerpVectors(berth.offset,this.portal,smooth(t/.24));
   else q.offset.lerpVectors(this.portal,q.offset,smooth((t-.24)/.32));
   if(kind==='chart'){
    const tip=this.guide.set(ship.length*.475,ship.s.deck+2,0).applyQuaternion(model.quaternion).sub(q.offset);
    const look=smooth(t/.23)*smooth((.56-t)/.225);
    q.bearing+=angle(Math.atan2(tip.z,tip.x)-q.bearing)*look;
    q.slope=lerp(q.slope,Math.atan2(tip.y,Math.hypot(tip.x,tip.z))+.09,look);
   }
  }
 }
}
