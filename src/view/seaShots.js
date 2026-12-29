import {clamp,lerp,smooth} from '../math.js';
import {BattleVolumes} from './battleVolumes.js';
import {repairWork} from './battleTraces.js';
import {Forge,WOOD,GOLD,SAIL} from './forge.js';
import {Vector3,InstancedBufferAttribute,DynamicDrawUsage} from 'three';

const flash=[4,2.15,.57],powder=[.54,.51,.45],dust=[.33,.21,.13],foam=[.72,.87,.95];
const soot=[.068,.051,.044],ember=[3.1,.64,.085],glint=[1.9,1.38,.75];

// Only the practice battery owns these meshes. Keep battle colours, debris
// and distant shot on the original material path. Local +Z faces the gun.
function practiceVolumes(scene){
 const v=new BattleVolumes(scene),mesh=v.shells.mesh;
 const shade=new InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count*2),2);
 mesh.geometry.setAttribute('ironShade',shade.setUsage(DynamicDrawUsage));
 mesh.material.customProgramCacheKey=()=>'practice-iron-1';
 mesh.material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 ironShade;\n'+shader.vertexShader.replace('#include <color_vertex>',`
   #include <color_vertex>
   if(ironShade.x>0.){
    float sky=max(0.,position.y-.18*position.x);
    float shine=smoothstep(.74,1.,sky);
    float rear=max(0.,position.z+.18*position.y);
    vec3 iron=vec3(.012,.016,.021)+vec3(.068,.088,.114)*sky*sky;
    iron+=vec3(.29,.33,.37)*shine*shine;
    iron+=vec3(1.46,.33,.044)*ironShade.y*rear*rear;
    vColor.rgb=mix(vColor.rgb,iron,ironShade.x);
   }`);
 };
 // Break up the outer flame rings and fade their tips before they
 // converge. Keep all triangles and the base at the gun unchanged.
 const {position:p,color:c}=v.fire.mesh.geometry.attributes;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),tip=smooth((y-.26)/.74);
  const noise=Math.sin(i*2.37+.6);
  p.setY(i,y*(1+tip*(.19*noise-.13)));
  p.setX(i,p.getX(i)+tip*noise*.39);
  c.setW(i,c.getW(i)*(1-tip*.94)*(.87+.13*noise));
 }
 v.fire.mesh.renderOrder=445;
 return v;
}

// Match the friendly battle decoy. One mesh, with its pennant along local +X.
function floatBarrel(view){
 const b=new Forge('watch-decoy',1);
 b.cyl(0,.12,0,2.72,3.97,0x6b4832,WOOD,12);
 for(const h of [-1.33,1.741])b.cyl(0,h,0,2.84,.317,0xe1aa52,GOLD,12);
 b.cyl(0,5,0,.178,8,0xe1aa52,GOLD,7);
 b.tri([0,8.6,0],[0,6.1,0],[9,7.34,1.81],0x197991,SAIL);
 const mesh=b.mesh(view.material,false);
 view.scene.add(mesh);
 return mesh;
}

// View-only samples. In particular no synthetic events enter a battle,
// and a paused frame can be redrawn without emitting another smoke puff.
export class SeaShots{
 constructor(view){
  this.view=view;
  this.rounds=[];
  this.serial=0;
  this.frame={shots:[],w:{events:[]}};
 }
 fire(salvo){
  if(!this.view)return;
  const {id,side,rounds,caliber=9}=salvo;
  const born=salvo.t??this.view.hoistVoyage?.time??this.last;
  for(const [index,r] of rounds.entries()){
   const {x,y,z,tx,ty,tz,flight,land}=r;
   if(!(flight>0)||![x,y,z,tx,ty,tz,flight].every(Number.isFinite))continue;
   const range=Math.hypot(tx-x,tz-z),h=Math.atan2(tz-z,tx-x);
   const dx=Math.cos(h),dz=Math.sin(h);
   const size=clamp(Math.sqrt((caliber||9)/9),.68,1.65);
   const seed=++this.serial;
   const delay=index*.03+(index>0 ? .005*Math.sin(seed*2.4) : 0);
   this.rounds.push({id,side,index,born,delay,flight,land:!!land,tx,ty,tz,size,seed,
    gun:{x,y,z},
    // Battle traces use a 1.34 m end datum. Translate the baseline so
    // their relative slope and the sampled head both match the shore.
    shot:{team:0,kind:'solid',range,h,dx,dz,startY:y+1.34-ty,
     height:clamp(range*.034,.82,26),speed:range/flight}});
  }
 }
 watch(t){
  const view=this.view,n=view.hoistVoyage,d=n?.decoy,p=n?.patch;
  const now=n?.time??t;
  if(d&&now<d.until){
   const mesh=this.barrel??=floatBarrel(view);
   const {x,z}=d,h=view.wind??0;
   const pose=view.ocean.surface.ride(this.ride??={},x,z,h,5.5,5.5);
   const sink=clamp(1-(d.until-now)/.9);
   mesh.visible=true;
   mesh.position.set(x,pose.y-10*sink*sink,z);
   mesh.rotation.set(pose.roll,-h,pose.pitch,'YXZ');
   if(sink>0)view.effects.mist.put(x,pose.y+.3,z,5+6*sink,1.6,0,1,foam,.65*Math.sin(Math.PI*sink));
  }else if(this.barrel)this.barrel.visible=false;
  if(p&&p.elapsed>=0&&p.elapsed<p.total){
   const ship=view.ships.get(p.id),low=view.quality===0||view.distance>650;
   if(ship?.model.visible&&!ship.v.disabled){
    repairWork(ship,p.elapsed,view.effects,false,low);
    // Hull plating can hide the low weld from a steep overhead camera.
    // Throw a few hot chips above the rail at each alternating strike.
    const point=this.strike??=new Vector3();
    for(const sign of [-1,1]){
     const f=(p.elapsed*1.48+(sign+1)*.23)%1;
     if(f>.83)continue;
     const u=f/.83;
     point.set(.07*ship.length+f*.86,ship.s.deck+1.27,sign*(ship.beam*.5+.48))
      .applyQuaternion(ship.model.quaternion).add(ship.model.position);
     const {x,y,z}=point;
     view.effects.mist.put(x,y,z,5+3*u,4+2*u,sign+u,0,soot,.78*(1-u));
     view.effects.flare.put(x,y,z,7.3,6.2,0,2,flash,.98*(1-u)**2);
     for(let i=0;i<(low?2:4);i++){
      const a=ship.h+sign*(.51+.64*i);
      const d=u*(3.8+.84*Math.sin(2*i));
      const px=x+Math.cos(a)*d,py=y+u*(6+i*.65-8*u),pz=z+Math.sin(a)*d;
      view.effects.mist.put(px,py,pz,1.12,2.05,a,3,soot,.85*(1-u*u));
      view.effects.flare.put(px,py,pz,.76,1.53,a,3,ember,1-u*u);
     }
    }
   }
  }
 }
 update(t,dt){
  const view=this.view,arrivals=[];
  if(!view)return arrivals;
  if(t<this.last){
   this.rounds.length=0;
   for(const b of this.volumes?.batches??[])b.mesh.count=0;
  }
  this.last=t;
  this.watch(t);
  if(!this.rounds.length)return arrivals;
  const v=this.volumes??=practiceVolumes(view.scene);
  const frame=this.frame;
  frame.shots.length=0;
  const wind=view.wind??0,strength=view.windSpeed??7;
  const wx=Math.cos(wind)*strength,wz=Math.sin(wind)*strength;
  const clock=t%1000;
  const distance=view.cameraMoving?view.helmCamera.distance:view.distance;
  const shade=v.shells.mesh.geometry.attributes.ironShade;
  for(const r of this.rounds){
   r.born??=t-Math.max(0,dt);
   const age=r.age=t-r.born-r.delay;
   if(age<0)continue;
   const {shot:q,gun:g,flight}=r;
   if(age+1e-8>=flight){
    if(!r.arrived){
     r.arrived=true;
     arrivals.push({id:r.id,side:r.side,index:r.index,x:r.tx,y:r.ty,z:r.tz,land:r.land});
    }
    continue;
   }
   const f=age/flight;
   q.travel=q.range*f;
   q.x=lerp(g.x,r.tx,f);q.z=lerp(g.z,r.tz,f);
   q.y=lerp(g.y,r.ty,f)+4*q.height*f*(1-f);
   tracer(view,r,f,distance);
   const i=frame.shots.length;
   if(i<shade.count)shade.setXY(i,q.near,1-smooth(q.travel/58));
   frame.shots.push(q);
  }
  v.begin({battleFrame:frame,ships:view.ships,noise:view.noise,quality:view.quality,distance},clock,wx,wz);
  const far=smooth((distance-120)/180);
  let kept=0;
  for(const r of this.rounds){
   if(r.age>=0&&r.age<2.1)muzzle(view.effects,r,wx,wz,v,far);
   if(r.arrived)impact(v,view.effects,r,wx,wz);
   if(r.age<Math.max(2.1,r.flight+2.16))this.rounds[kept++]=r;
  }
  this.rounds.length=kept;
  // Fragments follow live shot in the shared instance batch. Clear
  // previous shot slots when they get reused by a shore impact.
  const count=v.shells.mesh.count,live=Math.min(frame.shots.length,count);
  if(count>live)shade.array.fill(0,live*2,count*2);
  if(count){
   shade.clearUpdateRanges();shade.addUpdateRange(0,count*2);shade.needsUpdate=true;
  }
  v.finish();
  return arrivals;
 }
 dispose(){
  if(this.barrel){
   this.barrel.removeFromParent();
   this.barrel.geometry.dispose();
   this.barrel=null;
  }
  this.volumes?.dispose();this.volumes=null;
  this.rounds.length=this.frame.shots.length=this.frame.w.events.length=0;
  this.view=null;
 }
}

// Keep the solid iron instance as the leading edge. Sample a short,
// fading wake along its actual parabola, never a full-bright line.
function tracer(view,r,f,distance){
 const {shot:q,gun:g,seed}=r;
 const {camera,effects:fx}=view;
 // Only small silhouettes need a locator. On a close iron ball the
 // depth-tested centre disappears, leaving a conspicuous luminous ring.
 const e=camera?.matrixWorldInverse?.elements;
 const depth=e?-(e[2]*q.x+e[6]*q.y+e[10]*q.z+e[14]):distance;
 const projected=depth*2.9/(camera?.projectionMatrix?.elements[5]||2.9);
 const far=smooth((projected-185)/185),scale=clamp(projected/350,.64,2.7);
 q.near=1-smooth((projected-116)/184);
 if(far>.01)fx.flare.put(q.x,q.y,q.z,2*scale,2*scale,0,2,glint,.68*far);
 const length=Math.min(q.travel,q.speed*(.024+.005*Math.sin(seed)));
 if(length<=0)return;
 // Project the tangent into the sprite plane. Elongate overlapping wisps
 // along the track, collapsing them when the gun fires towards the camera.
 const slope=(r.ty-g.y+4*q.height*(1-2*f))/q.range;
 const dx=e?e[0]*q.dx+e[4]*slope+e[8]*q.dz:q.dx;
 const dy=e?e[1]*q.dx+e[5]*slope+e[9]*q.dz:q.dz;
 const angle=-Math.atan2(dy,dx),span=Math.min(1,Math.hypot(dx,dy));
 const steps=view.quality===0?2:3;
 for(let j=1;j<=steps;j++){
  const u=(j-.5)/steps,d=length*u,b=f-d/q.range;
  const y=lerp(g.y,r.ty,b)+4*q.height*b*(1-b),w=scale*(.68+.43*u+.55*far);
  const extent=w+2.35*length*span/steps;
  fx.flare.put(q.x-q.dx*d,y,q.z-q.dz*d,extent,w,angle,4,glint,
   (.19+.12*far)*(1-u)*span);
 }
}

function muzzle(fx,r,wx,wz,v,far){
 const {age:a,size,gun:g,shot:q,seed}=r;
 const f=a/2.1,s=size*(1+.12*Math.sin(seed*3.79)),rise=Math.sqrt(f);
 const push=1-Math.exp(-a*6),drift=a*(.19+.61*push);
 const x=g.x+wx*drift,z=g.z+wz*drift,y=g.y+rise*2.6*s;
 const d=push*9.4*s,w=(3.7+12*rise)*s;
 const roll=seed*2.4+f,skew=2.2*Math.sin(roll)*push;
 // The dark heel lingers at the muzzle while the pale pressure front
 // outruns it. Their edges overlap between neighbouring gun ports.
 fx.mist.put(x+q.dx*d-q.dz*skew,y+rise,z+q.dz*d+q.dx*skew,
  w*1.17,w,roll-a,0,powder,.51*(1-f));
 if(!v.low)fx.mist.put(x+q.dx*d*.85+q.dz*skew,y+2*rise,z+q.dz*d*.85-q.dx*skew,
  w,w*.79,roll+a,1,powder,.34*(1-f));
 fx.mist.put(g.x+(x-g.x)*.63+q.dx*d*.44,y,g.z+(z-g.z)*.63+q.dz*d*.44,
  w*1.16,w*.94,roll,0,soot,.95*(1-f)**1.6);
 const duration=.246+.028*Math.sin(seed*1.71);
 if(a<duration){
  const u=a/duration,k=s*(1-u*u);
  const reach=(5+6*Math.sin(Math.PI*u))*k;
  const curl=.53*Math.sin(roll+5*u)*k;
  v.fire.put(g.x,g.y,g.z,1.83*k,(1.57+.38*Math.cos(roll))*k,
   q.dx*reach-q.dz*curl,q.dz*reach+q.dx*curl,q.h+seed*2.4,1.48,.72+.37*far,.44+.30*far);
  fx.flare.put(g.x+q.dx*reach*.42,g.y+.54*k,g.z+q.dz*reach*.42,
   6.6*k,5.1*k,roll,2,flash,(.56+.39*far)*(1-u));
 }
 if(a<.47){
  const heat=1-a/.47;
  fx.flare.put(g.x+q.dx*d*.78,g.y+.76*s,g.z+q.dz*d*.78,6*s,5*s,roll,5,ember,.84*heat);
 }
}

function impact(v,fx,r,wx,wz){
 const {tx:x,ty:y,tz:z,size,seed,shot:q}=r;
 const a=Math.max(0,r.age-r.flight);
 if(a>=2.16)return;
 if(!r.land){
  v.impact(x,y,z,a,wx+7.8*q.dx,wz+7.8*q.dz,seed,size);
  if(a<.65)fx.mist.put(x,y+3*a,z,6*size,8*size,seed,1,foam,.8*(1-a/.65));
  return;
 }
 const f=a/2.16,w=size*(3+10*Math.sqrt(f));
 fx.mist.put(x+wx*a*.31,y+.4+3.4*size*Math.sqrt(f),z+wz*a*.31,w,w*.85,seed+f,0,dust,.78*(1-f));
 if(a<.25){
  const k=size*(1-a/.25);
  v.fire.put(x,y,z,1.6*k,3.4*k,q.dx*k,q.dz*k,seed);
  fx.flare.put(x,y+.5,z,8*k,6*k,0,2,flash,.73*(1-a/.25));
 }
 if(a>.94)return;
 for(let i=0;i<(v.low?3:7);i++){
  const dir=seed+i*2.4,d=a*(4+2*Math.sin(dir)),h=a*(6.7+2.2*Math.cos(dir)-9.8*a);
  if(h<=0)continue;
  const k=.21*size*(1-a);
  v.shells.put(x+d*Math.cos(dir),y+h,z+d*Math.sin(dir),k,k,0,0,dir+a*6,1.4,.71,.32,2.3);
 }
}
