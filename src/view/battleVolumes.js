import * as T from 'three';
import {clamp,smooth,TAU} from '../math.js';

// A small, closed, tapered 3D shape. The two profiles have different
// silhouettes from above as well as at deck height. Vary the radii around
// each ring so the crown breaks into short sheets and the fire twists.
function column(fire){
 const pos=[],colors=[],indices=[],n=9;
 const profile=fire?[
  [0,.64,2.8,1.46,.15,.78],[.16,1,3.1,.77,.046,.94],[.38,.76,2.15,.24,.009,.93],
  [.65,.52,1.8,.088,.002,.83],[.83,.29,1.19,.04,.002,.62],[1,.009,.93,.02,0,.17]
 ]:[
  // A dark, aerated foot under the bright breaking lip. Against a bright
  // whitecap the base still describes the impact without a painted ring.
  [0,1,.012,.074,.105,.84],[.13,.94,.036,.19,.265,.94],[.39,.6,.24,.60,.74,.88],
  [.69,.49,.75,1.05,1.17,.91],[.9,.54,1.29,1.44,1.52,.88],[1,.018,1.35,1.5,1.53,.44]
 ];
 for(let j=0;j<profile.length;j++)for(let i=0;i<n;i++){
  const [y,r,red,green,blue,a]=profile[j],k=TAU*i/n;
  const theta=k+.17*j,d=r*(1+.16*Math.sin(3*k+j*.47)+.096*Math.cos(5*k-j*.86));
  const lift=fire?0:Math.sin(4*k+.5)*.091*y*y;
  const bend=fire?.51*y*Math.sin(8*y):.19*y*Math.cos(y*6);
  const light=.86+.21*Math.sin(theta+.87)+.081*Math.sin(i*13+j);
  pos.push(Math.cos(theta)*d+bend,y+lift,Math.sin(theta)*d+.19*y);
  colors.push(red*light,green*light,blue*light,a);
  if(j<profile.length-1){
   const l=j*n+i,h=j*n+(i+1)%n;
   indices.push(l,l+n,h,h,l+n,h+n);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
 g.setIndex(indices);return g;
}
function iron(){
 const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,c=[];
 for(let i=0;i<p.count;i++){
  const light=clamp(.35+.55*p.getY(i)-.31*p.getX(i)+.22*p.getZ(i));
  const glint=.76*light**7;
  c.push(.046+.33*light+glint,.065+.31*light+glint,.098+.29*light+glint);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;
}
// The batch transform points local -Z along the trajectory. A rounded
// steel nose, dark shoulder and copper driving band catch separate light.
function bridgeRound(){
 const pos=[],rgb=[],ix=[],n=14;
 const profile=[[-1.43,.01,1],[-1.35,.37,.85],[-1.09,.71,.75],[-.66,.95,.72],
  [-.28,1,.63],[.56,1,.47],[.61,1.047,2],[.82,1.047,2],[.87,.985,.42],[1.11,.93,.38],[1.12,0,.29]];
 for(const [j,[z,r,k]] of profile.entries())for(let i=0;i<n;i++){
  const a=TAU*i/n,u=Math.cos(a),v=Math.sin(a),index=j*n+i;
  const value=.061+.49*Math.max(0,.24+.7*v-.25*u-.26*z)**3;
  pos.push(r*u,r*v,z);
  if(k===2)rgb.push(value+.18,.53*value+.077,.19*value+.024);
  else rgb.push(k*value,k*(value+.026),k*(value+.058));
  if(j){
   const next=j*n+(i+1)%n;
   ix.push(index-n,next-n,index,next-n,next,index);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(ix);return g;
}
const tint=new T.Color(),matrix=new T.Matrix4(),fireSeam=[0,-.27,.19,.36];
// Erode the edge of the existing geometry in its own moving frame. No
// simulation or wall-clock history, including on a paused replay.
function breakSurface(mat,flame){
 const clock={value:0},grain={value:null},amount={value:0};
 mat.customProgramCacheKey=()=>flame?'burn-2':'wash-2';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{billowTime:clock,billowMap:grain,billowGain:amount});
  s.vertexShader='varying vec3 plume;varying float eddyPhase;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   plume=position;
   eddyPhase=dot(instanceMatrix[3].xz,vec2(.137,.073));`);
  s.fragmentShader='varying vec3 plume;varying float eddyPhase;uniform sampler2D billowMap;uniform float billowGain,billowTime;\n'+
   s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(billowGain>0.){
     vec2 flow=vec2(plume.x-.62*plume.z,plume.y*1.54+.21*plume.z);
     float vapor=texture2D(billowMap,flow*.29+eddyPhase-vec2(.035,${flame?'.57':'.34'})*billowTime).b;
     float cut=smoothstep(.06,.67,vapor+.29-.49*plume.y);
     diffuseColor.a*=mix(1.,.09+.91*cut,billowGain);
     diffuseColor.rgb*=1.+(.61*vapor-.31)*billowGain;
     ${flame?'diffuseColor.g*=1.+(vapor-.35)*billowGain;':''}
    }`);
 };
 return (view,t)=>{
  clock.value=t;grain.value=view.noise??null;
  amount.value=view.noise&&view.quality!==0?1-smooth((view.distance-580)/250):0;
 };
}
class Batch{
 constructor(scene,name,geometry,capacity,order){
  const soft=!!order;
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:soft,depthWrite:!soft,depthTest:true});
  if(soft)this.animate=breakSurface(mat,order===436);
  const m=this.mesh=new T.InstancedMesh(geometry,mat,capacity);
  m.name=name;m.count=0;m.frustumCulled=false;m.renderOrder=order;
  m.setColorAt(0,tint.setRGB(1,1,1));
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage);
  m.onAfterRender=()=>{this.primed=true};
  scene.add(m);
 }
 put(x,y,z,r,h,dx,dz,a,red=1,green=1,blue=1,wide=1,slope=0){
  const m=this.mesh;
  if(m.count>=m.instanceMatrix.count||r<.003||h<.003)return;
  const c=Math.cos(a)*r,s=Math.sin(a)*r;
  // Shear the column in the apparent wind, without rotating its foot off
  // the deck. The transform has a positive determinant even at full heel.
  matrix.set(c,dx,-s*wide,x,0,h,-r*wide*slope,y,s,dz,c*wide,z,0,0,0,1);
  m.setMatrixAt(m.count,matrix);
  m.setColorAt(m.count++,tint.setRGB(red,green,blue));
 }
 flush(){
  const m=this.mesh;
  m.visible=m.count>0||!this.primed;
  if(m.count)for(const att of [m.instanceMatrix,m.instanceColor]){
   att.clearUpdateRanges();att.addUpdateRange(0,m.count*att.itemSize);att.needsUpdate=true;
  }
 }
 dispose(){
  const m=this.mesh;
  m.removeFromParent();m.geometry.dispose();m.material.dispose();m.dispose();
 }
}

export class BattleVolumes{
 constructor(scene){
  this.scene=scene;
  this.shells=new Batch(scene,'battle · shot and fragments',iron(),832,0);
  this.spray=new Batch(scene,'battle · breaking water',column(false),512,434);
  this.fire=new Batch(scene,'battle · deck flames',column(true),232,436);
  this.batches=[this.shells,this.spray,this.fire];
 }
 begin(view,t,wx,wz){
  for(const b of this.batches){b.mesh.count=0;b.animate?.(view,t)}
  this.low=view.quality===0||view.distance>1280;
  const frame=view.battleFrame,scale=clamp(view.distance*.00138,.51,2.63);
  this.far=smooth((view.distance-390)/530);
  for(const q of frame.shots){
   const torp=q.kind==='torpedo',hot=q.kind==='rocket'||q.kind==='hot'||q.lit;
   const h=scale*(q.kind==='mortar'?1.29:torp?.82:q.kind==='grape'?.58:.85);
   const slope=torp||!q.range?0:clamp(((1-2*q.travel/q.range)*4*q.height+1.34-q.startY)/q.range,-1.7,1.7);
   if(view.eye?.ship&&view.camera&&!torp&&q.kind!=='rocket'&&q.kind!=='grape'&&
      view.camera.position.distanceToSquared(q)<96*96&&(!this.rounds||this.rounds.mesh.count<96)){
    if(!this.rounds){
     this.rounds=new Batch(this.scene,'battle · bridge steel',bridgeRound(),96,0);
     this.batches.push(this.rounds);
    }
    const r=h*(view.quality===0?.87:.79);
    this.rounds.put(q.x,q.y,q.z,r,r,0,0,q.h+Math.PI/2,
     hot?3.32:q.team?1.61:1.05,hot?.72:1.07,hot?.17:q.team?.61:1.28,q.kind==='lance'?1.73:1,slope||0);
    continue;
   }
   this.shells.put(q.x,q.y,q.z,h,h,0,0,q.h+Math.PI/2,hot?4.2:q.team?2.25:1.44,hot?.96:1.31,hot?.21:q.team?.74:1.78,
    torp?3.94:q.kind==='rocket'||q.kind==='lance'?2.34:1.22,slope||0);
  }
  const events=frame.w.events;
  for(let i=events.length-1;i>=0;i--){
   const e=events[i],age=t-frame.eventTime(e);
   if(t-e.t>2.38)break;
   if(age<0)continue;
   if(e.kind==='gun'){
    if(age<.155&&frame.visibleEvent(e)){
     const f=age/.155,a=e.dir??0;
     const bore=view.ships.get(e.owner)?.s.bore??9;
     const r=clamp(Math.sqrt(bore/9),.69,1.53)*(1-f*f);
     const reach=r*(6+6*f);
     this.fire.put(e.x,e.y??4,e.z,1.54*r,.96*r,reach*Math.cos(a),reach*Math.sin(a),a,1.53,1.89,1.41);
    }
    continue;
   }
   if(e.kind==='hit'){
    if(age<.54&&!frame.reduced&&e.amount>0){
     const target=view.ships.get(e.target);
     if(target?.model.visible&&frame.visibleEvent(e)){
      const normal=this.chips(target,e,age);
      const hot=e.roundKind==='hot',grape=e.roundKind==='grape';
      const life=hot?.31:grape?.095:.145;
      if(age>=life)continue;
      const r=clamp(Math.sqrt(e.amount/18),.45,1.6)*(1-age/life);
      const a=Number.isFinite(e.dir)?e.dir:normal+Math.PI;
      const y=Math.max(e.y??0,target.model.position.y+target.s.deck*.66);
      const reach=(grape?.7:2.4)*r;
      this.fire.put(e.x-reach*Math.cos(a),y,e.z-reach*Math.sin(a),r,hot?3*r:r,
       reach*Math.cos(a),reach*Math.sin(a),a,1.1,hot?.65:1.04,.54);
     }
    }
    continue;
   }
   if(e.kind!=='splash'&&e.kind!=='mine'&&e.kind!=='crash'||!frame.visibleEvent(e))continue;
   const y=view.ocean?.surface?.height(e.x,e.z)??0;
   const crash=e.kind==='crash';
   const lift=e.roundKind==='torpedo'?1.39:e.roundKind==='grape'?.69:e.roundKind==='lance'?1.18:1;
   const size=crash?clamp((e.closing??10)/12,.68,1.74):e.kind==='mine'?1.73:
    (e.round||frame.w.rules<9?lift:.51)*(.92+.21*Math.sin(e.id*15));
   const jet=e.round?7.8:0,h=e.dir||0;
   const struck=crash&&e.a?view.ships.get(e.a):null;
   const rim=struck?.model.visible?struck.s.deck:0;
   if(crash&&e.a&&Number.isFinite(e.normal)){
    this.collision(e,y,age,wx,wz,size,rim,frame.reduced);
    continue;
   }
   this.impact(e.x,y,e.z,age,wx+jet*Math.cos(h),wz+jet*Math.sin(h),e.id,size,crash?e.normal??0:null,rim);
  }
 }
 // Show a low hit on the visible rail even when the hull hides the flash
 // at the waterline. The fan follows the hull normal, never the bearing of
 // a shooter hidden by smoke. It uses the existing solid-fragment batch.
 chips(ship,e,age){
  const ca=Math.cos(ship.h),sa=Math.sin(ship.h),x=e.x-ship.x,z=e.z-ship.z;
  const normal=ship.h+Math.atan2(ca*z-sa*x,(ca*x+sa*z)*(ship.beam/ship.length)**2);
  const rim=Math.max(e.y||0,ship.model.position.y+ship.s.deck*.88);
  const u=age/.54,glow=(1-u)**2,power=clamp(Math.sqrt(e.amount/21),.47,1.17);
  const count=this.low?2:4;
  const glance=Number.isFinite(e.dir)?Math.sin(e.dir-normal):0;
  for(let i=0;i<count;i++){
   const n=Math.sin(e.id*5.194+i*3.67);
   const a=normal+.54*glance+(i/(count-1)-.5)*(e.roundKind==='grape'?1.94:1.13)+n*.22;
   const d=(.28+age*(11+4*n))*power;
   const up=(8-3*n)*age*power-4.9*age*age;
   const r=(.235+.068*n)*(1+.48*this.far)*power*(1-u*u);
   this.shells.put(e.x+d*Math.cos(a),rim+up,e.z+d*Math.sin(a),r,r,0,0,a+1.57+age*(i-1.6),
    .87+5*glow,.42+2.5*glow,.12+.6*glow,i%2?2.3:4.2);
  }
  return normal;
 }
 // A hull squeezes water out along the contact tangent. At bridge scale
 // the central column alone disappears behind the two gunwales. Break
 // each sheet into a raised lip, detached drops and low spreading foam.
 // Reuse exactly the old 19/9 water and 10/4 fragment instance budgets.
 collision(e,y,age,wx,wz,size,rim,reduced){
  if(age<0||age>=1.92)return;
  const {x,z,normal,id}=e;
  const power=Math.min(size,1.44)*(1+.19*this.far);
  const spread=power*(reduced?.7:1),lift=power*(reduced?.74:1);
  const rise=1-(1-clamp(age/.96))**4,fall=1-smooth((age-.37)/.94);
  const crest=rise*fall,reach=spread*rise*(7.5+6.8*age);
  const wind=age*.14,thick=power*fall;
  // At a steep fleet angle the two hulls hide the lower sheet. Give
  // the sparse preset a higher central jet instead of adding instances.
  const jet=lift*crest*(1+this.far*(this.low?.72:.14));
  this.spray.put(x,y-.46,z,1.7*thick,10.6*jet,wx*wind,wz*wind,id+age);
  for(const side of [-1,1]){
   const tangent=normal+side*Math.PI/2;
   for(let i=0;i<(this.low?2:4);i++){
    const n=Math.sin(id*2.43+side+i*4.21);
    const a=tangent+(i%2?-.26:.18)+n*.12;
    const dx=Math.cos(a),dz=Math.sin(a),base=reach*(.15+.086*i);
    const lean=reach*(.88-.14*i+.09*n),r=thick*(1.18+.18*n);
    this.spray.put(x+dx*base,y-.35,z+dz*base,r,(8.5+2*n-i*.68)*jet,
     dx*lean+wx*wind,dz*lean+wz*wind,a,1.08,1.18,1.2,1.32);
   }
   for(let i=0;i<(this.low?1:2);i++){
    const a=tangent+.41*Math.cos(id+2.7*i+side);
    const dx=Math.cos(a),dz=Math.sin(a),d=reach*(1.11+.23*i);
    const arc=lift*Math.max(0,age*(22-3*i-22*age));
    const r=.62*power*smooth(age/.15)*(1-smooth((age-.62)/.42));
    this.spray.put(x+dx*d+wx*wind,y+arc,z+dz*d+wz*wind,r,r*2.25,dx*r*2,dz*r*2,a,1.4,1.42,1.37);
   }
   for(let i=0;i<(this.low?1:3);i++){
    const a=tangent+.39*Math.sin(id*7.1+side*2+i*4);
    const d=reach*(.72-.21*i),wash=power*smooth(age/.23)*(1-smooth((age-.44)/1.48));
    this.spray.put(x+Math.cos(a)*d,y-.12,z+Math.sin(a)*d,2.43*wash,1.23*wash,
     .61*wash*Math.cos(a),.61*wash*Math.sin(a),a,1.46,1.41,1.26,.48);
   }
   // Solid slivers clear the rail, tumble beyond the spray and fall back.
   for(let i=0;i<(this.low?2:5);i++){
    const n=Math.sin(1.43*id+side*1.7+i*4.33),a=tangent+.66*n;
    const up=.86*rim+age*(lift*(10.3+3*n)-14*age);
    if(up<=0)continue;
    const d=spread*age*(19+6.4*Math.cos(id+side+i*2.4));
    const r=power*(.37+.077*n)*(1-smooth((age-1.01)/.4));
    this.shells.put(x+Math.cos(a)*d,y+up,z+Math.sin(a)*d,r,r*.9,0,0,
     a+1.57+age*side*(reduced?1:3+i),2.67+.57*n,1.15+.41*n,.34,3.8);
   }
  }
 }
 impact(x,y,z,age,wx,wz,seed,size,normal=null,rim=0){
  const crash=normal!=null;
  const life=crash?1.34:1.58;
  if(age<0||age>life+.58)return;
  const f=clamp(age/life),rise=1-(1-f)**4,fall=1-smooth((f-.28)/.72);
  const radius=size*(.69+.73*rise)*fall*(1+.26*this.far);
  const high=size*(crash?9:12.7)*rise*fall*(1+.09*this.far);
  // A dense centre, then a broken crown whose jets move out while falling.
  const n=this.low?3:7;
  const driftX=wx*age*.158,driftZ=wz*age*.158;
  this.spray.put(x,y-.5,z,1.54*radius,high,driftX,driftZ,seed+age);
  for(let j=0;j<n;j++){
   const a=crash?normal+Math.PI*(.5+(j%2))+.55*Math.sin(j*2.9+seed):seed+TAU*j/n+.21*Math.sin(seed+j*14.5);
   const dx=Math.cos(a),dz=Math.sin(a),r=rise*(1.36+.86*age)*size;
   const spray=2.8+1.66*Math.sin(seed+j*7.2),d=rise*spray*size;
   const breakUp=1-smooth((f-.37-.14*Math.sin(a*3))/.54);
   this.spray.put(x+dx*r,y-.37,z+dz*r,radius*(.41+.17*Math.sin(a*2+j)),high*breakUp*(.58+.34*Math.cos(a*4+seed)),
    driftX+dx*d,driftZ+dz*d,a,.92,1.06,1.09);
  }
  // Low, discontinuous foam at the waterline. The rim lives a little
  // longer than the falling water. Keep the arcs in the lowest preset.
  const edge=clamp(age/(life+.58)),wash=size*(1-edge)*smooth(age/.31);
  const spread=size*(2.1+8.87*Math.sqrt(edge));
  for(let i=0;i<(this.low?5:11);i++){
   const a=i*2.4+seed,d=spread*(1+.104*Math.cos(i+seed));
   this.spray.put(x+Math.cos(a)*d,y-.09,z+Math.sin(a)*d,.95*wash,.88*wash,0,0,a,1.46,1.25,1.21,2.84);
  }
  if(crash)for(let j=0;j<(this.low?4:10);j++){
   const a=normal+seed+j*2.401,s=Math.sin(j+seed);
   const up=rim*.78+(7+3.1*s)*age-6.8*age*age;
   if(up<0)continue;
   const d=age*(5.5+2.1*s),r=(.25+.112*s)*size*(1+.27*this.far)*(1-smooth((age-.88)/.48));
   this.shells.put(x+d*Math.cos(a),y+up,z+d*Math.sin(a),r,r,0,0,a+age*(3+j),1.69,.78,.24,3.84);
  }
 }
 tongue(x,y,z,r,dx,dz,seed,time,heat){
  // A short uneven seam of burning timber runs with the draught. Keep
  // its roots fixed, and let the tips shear and peel across the wind.
  const height=r*(.78+.52*heat),speed=Math.hypot(dx,dz);
  const ux=speed>.15?dx/speed:Math.cos(seed),uz=speed>.15?dz/speed:Math.sin(seed);
  const lean=.76*speed/(speed+3.6);
  const count=this.low?2:4;
  for(let i=0;i<count;i++){
   const phase=seed+i*3.71,along=r*fireSeam[i],across=r*.14*Math.sin(phase*1.47);
   const wave=.5+.32*Math.sin((6.8+i*.67)*time+phase)+.18*Math.sin(time*12.9+phase*1.64);
   const h=height*(i===0?.72+.35*wave:i===1?.31+.33*wave:.13+.57*wave*wave);
   const drift=h*lean*(.96+.44*wave),curl=h*.19*Math.sin(time*5.8+phase);
   const width=r*(i===0?.19:.127)*(.54+.58*wave);
   this.fire.put(x+along*ux-across*uz,y-.095*r,z+along*uz+across*ux,
    width,h,drift*ux-curl*uz,drift*uz+curl*ux,
    phase+wave*1.48,.6+.42*wave,.34+.46*wave,.46+.17*wave,.65+.33*wave);
  }
 }
 finish(){for(const b of this.batches)b.flush()}
 dispose(){for(const b of this.batches)b.dispose()}
}
