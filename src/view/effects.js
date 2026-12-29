import {windWisps} from './windWisps.js';
import {bowWashSpray} from './wetDeck.js';
import * as T from 'three';
import { clamp, lerp, rng, TAU, PI } from '../math.js';
import {span} from '../game/lofts.js';
import {Exhaust} from './exhaust.js';
import { Forge, blend, shade, WOOD,GOLD,IRON,SAIL,GLASS } from './forge.js';

const sprayTint=[.72,.94,1];
// Two exposed surfaces per hull measured on both battle meshes. Triples
// give % length from midships, metres above the waterline and % beam to
// starboard. Keep these local, including on the opening halves of a dock.
// A new hull can use the deck fallback before its fittings are surveyed.
const fireSeats={
 swift:[-16,4.9,-40,22,4.9,38],
 freight:[-14,6.8,-38,9,9.7,30],
 kite:[-14,9,-28,10,6.4,36],
 bastion:[-12,11.4,-30,16,11.7,30],
 heron:[-11,6.8,-32,20,8.1,30],
 clipper:[-14,9.5,-30,7,6.6,30],
 crown:[-12,8.8,-30,12,12.2,30],
 manta:[-12,10.7,-30,13,12.5,30],
 ark:[-13,20.4,-36,14,16.7,40],
 dawn:[-11,20.4,-32,13,24,32],
 regent:[-16,16.4,-28,9,14.6,28],
 vigil:[-10,10.1,-24,13,7.5,24],
 osprey:[-12,8.6,-30,13,8.9,30],
 hive:[-32,18.9,-42,23,14.9,40],
 lantern:[-14,6,-32,22,6.2,32],
 gull:[-6,6.2,-72,13,6.3,64],
 cyclone:[-5,7.7,-40,21,7.2,34],
 roost:[-12,14.7,-36,9,14.5,30],
 winch:[-9,6.2,-24,16,6.3,28],
 dock:[-12,6.8,-58,12,6.8,56],
 dredge:[-12,13.6,-30,13,16.1,26],
 weaver:[-11,9.4,-30,6,5.6,24],
 tug:[-12,11.8,-30,13,10.9,30],
 diver:[-32,7.7,-42,39,12.4,31],
 organ:[-6,17.7,-30,12,16.5,42],
 raft:[-12,9.7,-30,13,10.9,28],
 mortar:[-12,12.2,-30,22,6.7,30],
 layer:[-14,9,-30,13,16.3,32],
 lance:[-12,7.4,-26,22,7.5,30],
 furnace:[-12,17.7,-30,13,17.1,32],
 prism:[-12,7.1,-30,6,8.4,36],
 choir:[-12,13,-32,13,15.8,30],
 gyro:[-7,9.3,-24,8,9.3,30],
 mirror:[-12,6.7,-30,13,6.7,30],
 fog:[-11,6,-30,14,6.1,30],
 clock:[-23,27.4,-22,23,24.7,22],
 garden:[-24,15.1,-36,17,20.4,40],
 revel:[-12,13.4,-30,13,7.9,30],
 forge:[-12,10.9,-32,23,10.8,40],
 mint:[-12,25.2,-30,12,18,30],
 skiff:[-14,21.6,-54,13,8.3,54],
 abbey:[-5,8.6,-42,25,9.4,30],
 nautilus:[-29,17.6,-42,36,17.3,31],
 ray:[-12,11.1,-30,13,10.6,30],
 auger:[-16,15.3,-30,13,6.9,30],
 crab:[-17,19.4,-32,13,21.7,32],
 leviathan:[-18,36.9,-34,10,53.1,36],
 citadel:[-12,28.5,-32,14,18.1,32],
};
const fireRoot=new T.Vector3();
const ember=[1.67,.141,.012],heart=[3.16,.918,.073],tongue=[2.56,.39,.021];
const soot=[.012,.009,.008],ash=[.065,.055,.049];
const coalSpark=[2.36,.79,.095],powderFront=[.57,.53,.45],powderRoot=[.117,.104,.096],powderRoll=[.34,.32,.28];

// Sample the whole column at the battle clock, even on the first paused
// frame of a replay. No history survives repair, loss of sight or a reload.
function deckFire(fx,ship,time,wx,wz,distance,volumes,fade=1,halves=null){
 const {v,model,s,length:L,beam:B}=ship;
 const seats=fireSeats[s.frame];
 const offset=(s.frame==='dock'||s.frame==='skiff')?(span(s,v.deployment)-span(s))*.5:0;
 const dx=wx-(v.vx??0),dz=wz-(v.vz??0);
 const life=clamp(37/Math.max(.1,Math.hypot(dx,dz)),2,5.7);
 const far=volumes?.low?1:clamp((distance-430)/345);
 const heat=clamp((v.disabled?v.casualty?.fire||0:v.fire)/.8,.4,1)*fade;
 for(let j=0;j<2;j++){
  const i=j*3,side=j?1:-1,seed=v.id*1.941+j*4.38;
  fireRoot.set(
   L*(seats?seats[i]*.01:side*.12),
   seats?seats[i+1]:s.deck+B*.2,
   B*(seats?seats[i+2]*.01:side*.28)+side*offset
  );
  // A burning gunwale follows its own half when the keel opens.
  const half=halves?.[fireRoot.x<0?0:1];
  if(half)fireRoot.applyQuaternion(half.quaternion).add(half.position);
  const {x,y,z}=fireRoot.applyQuaternion(model.quaternion).add(model.position);
  const size=clamp(L*.067+B*.21,5.1,10)*(j?.78:1);
  const r=size*(1+(volumes?.24:.16)*far)*(.94+.064*Math.sin(time*6+seed)+.046*Math.sin(time*10.3-seed))*fade;
  volumes?.tongue(x,y,z,r,dx,dz,seed,time,heat);
  // A narrow bed of embers leaves dark gaps between the solid tongues.
  // Distance, independent of detail level, restores a small locator.
  const locator=clamp((distance-315)/430);
  fx.flare.put(x,y+r*.09,z,1.17*r,.42*r,.18*Math.sin(seed),4,ember,heat*(volumes?.19+.17*locator:.73));
  if(!volumes||locator>0)fx.flare.put(x,y+r*.3,z,r*.64,r*.89,.14*Math.sin(time*4+seed),4,heart,heat*(volumes?.47*locator:.91));
  for(let k=0;k<(volumes?.low?1:3);k++){
   const f=(time*1.23+seed+k/3)%1,a=seed+f*4.76+time*1.12;
   const curl=r*(.11+f*.16);
   if(volumes&&(k!==0||volumes.low)){
    // Reuse the outer glow samples as cinders carried ahead of the flame.
    const drift=f*(.67+.35*f),w=r*(.062-.035*f);
    fx.flare.put(x+dx*drift+Math.cos(a)*curl,y+r*(.48+1.22*f),z+dz*drift+Math.sin(a)*curl,
     w,w*(1.7+.9*f),.68*Math.sin(a),3,coalSpark,heat*(1-f*f)*.85);
    continue;
   }
   fx.flare.put(x+Math.cos(a)*curl+dx*f*.32,y+r*(.29+f*1.19),z+Math.sin(a)*curl+dz*f*.32,
    r*(.24-.14*f),r*(.86-.5*f),.43*Math.sin(a),5,tongue,heat*(1-f)*(volumes?.36:.91));
  }
  // Smoke rises above the superstructure and trails in the apparent wind.
  // Thin alternating puffs by birth index so zooming never resets their ages.
  const count=j?10:12,phase=time*count/life+seed;
  for(let k=count-1;k>=0;k--){
   const thin=(Math.floor(phase)+k)&1;
   if(thin&&far===1)continue;
   const f=(k+phase%1)/count,a=f*12.4+seed-time*.94;
   const drift=f*life*(.59+.41*f),curl=size*(.07+.52*f);
   const width=size*(.52+2.09*Math.sqrt(f))*(1+.128*Math.sin(a));
   fx.mist.put(x+dx*drift+curl*Math.sin(a),y+size*(.32+3.55*Math.sqrt(f)+.17*f*Math.cos(a)),
    z+dz*drift+curl*Math.cos(a*.93),width,width*(.72+.21*f),a*.68,0,f<.39?soot:ash,
    heat*(thin?1-far:1+.45*far)*.83*(1-f)*clamp(f*8,.38,1));
  }
 }
}

// Sample the same points used to build each fin, in the current hull pose.
// Only a crossing sheds spray. Leave it at the crossing as the ship moves.
const edgePoint=new T.Vector3();
export function finSpray(fx,ship,sea,dt,low){
 const {model}=ship;
 if(!sea?.height||ship.v.disabled||!model.visible)return;
 if(ship.finContactModel!==model){
  ship.finContactModel=model;
  ship.finContacts=(model.userData.mechanics||[]).flatMap(({mesh,action})=>
  (action.waterEdge||[]).map(local=>({mesh,local,age:1})));
 }
 for(const p of ship.finContacts){
  const {x,y,z}=edgePoint.fromArray(p.local).applyQuaternion(p.mesh.quaternion).add(p.mesh.position)
   .applyQuaternion(model.quaternion).add(model.position);
  const level=sea.height(x,z),gap=y-level;
  if(dt>0){
   p.age+=dt;
   if(dt<.24&&p.age>.2&&p.gap*gap<=0&&Math.abs(p.gap-gap)>.25*dt){
    const entry=gap<=0,f=p.gap/(p.gap-gap);
    p.x=lerp(p.lastX,x,f);p.z=lerp(p.lastZ,z,f);p.y=level;
    p.age=dt*(1-f);p.force=clamp(Math.abs(p.gap-gap)/(dt*14),.12,1)*(entry?1:.37);
   }
  }
  p.gap=gap;p.lastX=x;p.lastZ=z;
  if(p.age>=.56)continue;
  const u=p.age/.56,w=(1.5+4.6*u)*(.55+p.force);
  fx.mist.put(p.x,p.y+.32,p.z,w*1.45,w*.62,p.local[2],1,sprayTint,p.force*(1-u));
  if(!low)fx.mist.put(p.x,p.y+.35+6*u*(1-u)*p.force,p.z,w*.64,w*1.22,.24,1,sprayTint,p.force*(1-u)**2);
 }
}

function sprites(scene,map,capacity,additive=false){
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 g.setIndex([0,1,2,1,3,2]);
 for(const [n,j] of [['loc',3],['info',4],['colorFade',4]]){
  g.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(capacity*j),j).setUsage(T.DynamicDrawUsage));
 }
 const uniforms={noise:{value:map},time:{value:0},mist:{value:scene.fog.color},density:{value:.0007}};
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.FrontSide,
  blending:additive?T.AdditiveBlending:T.NormalBlending,
  vertexShader:`
   attribute vec3 loc;attribute vec4 info,colorFade;
   varying vec2 v; varying vec4 tone; varying float d,kind;
   void main(){
    vec4 mv=viewMatrix*vec4(loc,1.);
    float a=info.z,c=cos(a),s=sin(a);
    v=position.xy;
    mv.xy+=mat2(c,-s,s,c)*position.xy*info.xy*.5;
    gl_Position=projectionMatrix*mv;
    d=-mv.z;kind=info.w;tone=colorFade;
   }`,
  fragmentShader:`
   uniform sampler2D noise;
   uniform vec3 mist;uniform float density,time;
   varying vec2 v;varying float d,kind;varying vec4 tone;
   void main(){
    vec2 coord=v;
    float r=dot(coord,coord);
    if(r>=1.)discard;
    float alpha=1.-r;
    vec3 c=tone.rgb;
    if(kind<2.){
     vec4 a=texture2D(noise,v*.401+vec2(.077,.014)*time);
     vec4 b=texture2D(noise,v*.83-vec2(.014,.063)*time);
     float f=a.b*.62+b.b*.38;
     alpha=smoothstep(.0,.85,alpha+(f-.56)*.92)*smoothstep(0.,.28,alpha);
     if(kind>.1&&kind<.5)alpha*=smoothstep(.2,.68,b.b+.31*(a.b-.5)+.11*v.x);
     c*=(.4+f*1.05)*(.91+.18*v.y);
     c+=.063*max(0.,f+.18*v.y);
     if(kind>0.5){alpha*=smoothstep(.11,.82,b.b);c*=1.21;}
    } else if(kind<3.) alpha=pow(alpha,4.)*.4+.67*exp(-r*28.);
    else if(kind<4.) alpha=smoothstep(.21,.69,alpha);
    else if(kind>4.4&&kind<4.6){
     float arc=v.y+.36*(v.x*v.x-.38);
     alpha*=1.-smoothstep(.04,.47-.23*v.x,abs(arc));
    }else if(kind<5.)alpha=pow(alpha,2.);
    else{
     float eddy=texture2D(noise,v*vec2(.42,.29)-vec2(.08,.83)*time).b;
     float body=alpha-.22*v.y+.76*(eddy-.55);
     alpha*=smoothstep(.19,.86,body);
     c.g*=.48+eddy;
    }
    float fog=1.-exp(-pow(max(0.,d-45.)*density,1.62));
    gl_FragColor=vec4(${additive?'c':'mix(c,mist,fog)'},tone.a*alpha*(1.-fog*.89));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=additive?454:440;
 scene.add(mesh);
 // Let the first scene render compile the effect material with zero
 // instances. No fake shot, particles, clock step or random draw is needed.
 g.instanceCount=0;
 let count=0,primed=false;
 mesh.onAfterRender=()=>{primed=true};
 const {loc,info,colorFade}=g.attributes;
 return {
  put(x,y,z,w,h,a,k,c,alpha){
   if(count>=capacity||alpha<=.007)return;
   loc.setXYZ(count,x,y,z);info.setXYZW(count,w,h,a,k);colorFade.setXYZW(count,c[0],c[1],c[2],alpha);count++;
  },
  finish(t){
   if(count)for(const at of [loc,info,colorFade]){
    at.clearUpdateRanges();at.addUpdateRange(0,count*at.itemSize);at.needsUpdate=true;
   }
   uniforms.time.value=t;uniforms.density.value=scene.fog.density;
   g.instanceCount=count;mesh.visible=count>0||!primed;count=0;
  }
 };
}
export class Effects{
 constructor(scene,noise){
  this.mist=sprites(scene,noise,5200);this.flare=sprites(scene,noise,1700,true);this.queue=[];this.rand=rng(2819);
  this.plumes=[];this.permanent=[];this.trails=[];this.sparks=[];this.time=0;
  this.scene=scene;this.exhaust=new Exhaust();this.eventDetail=1;
 }
 reset(){
  this.exhaust=new Exhaust();
  this.plumes=[];this.queue=[];this.trails=[];this.sparks=[];this.time=0;this.permanent=[];
 }
 steam(x,y,z,size,t,driftX,driftZ,seed,power=.7,count=16,clean=false){
  const tint=clean?[.198,.146,.112]:[.019,.018,.019],cold=clean?[.608,.596,.538]:[.17,.16,.153];
  for(let i=count-1;i>=0;i--){
   const age=(((i+t*.97+seed*13)%count+count)%count)/count;
   const a=age*6.29+seed;
   const w=size*(1.23+Math.sqrt(age)*(clean?7.467:9.7))*(1+.137*Math.sin(10*seed-13*age+t*.7));
   const locX=x+driftX*(age*age*1.56+age*.54)+Math.sin(a+t*.88)*age*size*.88;
   const locZ=z+driftZ*(age*age*1.56+age*.54)+Math.cos(a*2-t)*age*size;
   const locY=y+size*(age*6.2+Math.sqrt(age)*3.61)+Math.cos(t*.91+seed*3-6*age)*age*size*.85;
   const col=[lerp(tint[0],cold[0],age),lerp(tint[1],cold[1],age),lerp(tint[2],cold[2],age)];
   this.mist.put(locX,locY,locZ,w,w*.77,a+t*.16,0,col,power*Math.pow(1-age,1.28));
  }
 }
 event(e){
  const R=this.rand;
  // Small droplets and sparks become subpixel before the smoke silhouette
  // does. Keep every flash and impact, thin the secondary spray at distance.
  const detail=this.eventDetail*(this.queue.length>2800||this.sparks.length>1150?.61:1);
  const samples=n=>Math.max(1,Math.round(n*detail));
  if(e.kind==='steam'){
   const c=Math.cos(e.h),s=Math.sin(e.h);
   const n=samples(8);
   for(const d of [-1,1])for(const f of [-1,1])for(let i=0;i<n;i++){
    const x=e.x+c*d*.254*e.l-s*f*.165*e.l,z=e.z+s*d*.254*e.l+c*f*.165*e.l;
    this.queue.push({kind:0,x,y:e.y,z,vx:-f*s*R(2,8),vz:f*c*R(2,8),vy:R(.7,3.59),age:0,life:R(.46,1.28),w:R(2.2,5.8),c:[.91,.873,.683],alpha:.52,seed:R(0,TAU)});
   }
  }else if(e.kind==='gun'){
   const {x,y=4,z,dir}=e;
   const n=samples(3);
   for(let i=0;i<n;i++){
    // Fast torn front, slow soot and a rolling fold. Use the existing
    // random draws so a change in smoke shape does not resample hits.
    const a=dir+R(-.34,.34),v=i?R(1.6,7.6):R(8,21),vy=R(.4,3.1);
    const life=i?R(1.72,3.3):.82,w=i?R(5.6,10.4):7,seed=R(0,TAU);
    const fold=Math.sin(seed*2.23);
    this.queue.push({kind:0,x,y,z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy,age:0,
     life:i?life:life+.15*fold,w:w*(1.1+.22*fold),c:i===0?powderFront:i===1?powderRoot:powderRoll,
     alpha:i===1?.68:.56,seed,aspect:.54-.22*fold});
   }
   this.burst(x,y,z,9,.145);this.spark(x,y,z,samples(3),12,dir);
  }else if(e.kind==='splash'||e.kind==='mine'||e.kind==='crash'){
   const {x,z}=e;
   if(e.kind==='crash')this.spark(x,3,z,samples(7),13);
   for(let i=0,n=samples(6);i<n;i++){
    const a=i*2.4,t=R(1.1,3.85);
    this.queue.push({kind:1,x,y:.52,z,vx:Math.cos(a)*t,vy:R(6,18),vz:Math.sin(a)*t,age:0,life:R(.78,1.95),w:R(2.2,5.9),c:[.61,.75,.82],alpha:.823,seed:R(-.5,.5)});
   }
  }else if(e.kind==='hit'&&Number.isFinite(e.dir)){
   const hot=e.roundKind==='hot',y=e.y??4;
   const hull=this.ships?.get(e.target);
   const along=hull?.h??e.dir+PI/2;
   this.burst(e.x,y,e.z,hot?5:3,.09);
   this.spark(e.x,y,e.z,samples(5),10,e.dir+PI);
   for(let i=0;i<samples(3);i++){
    const speed=(i%2?-1:1)*R(2,6);
    this.queue.push({kind:0,x:e.x,y:Math.max(y,(hull?.s.deck??0)*.82),z:e.z,
     vx:Math.cos(along)*speed,vy:R(1,3),vz:Math.sin(along)*speed,age:0,
     life:R(.66,1.45),w:R(4,8),c:i?ash:soot,alpha:.72,seed:R(0,TAU),aspect:R(.41,.72)});
   }
  }else if(['hit','detonate','down','rocket'].includes(e.kind)){
   const big=e.kind==='detonate',y=e.y||4;
   this.burst(e.x,y,e.z,big?31:9,big?.56:.185);
   this.spark(e.x,y,e.z,samples(big?55:9),big?24:15);
   for(let i=0,n=samples(big?22:4);i<n;i++){
    const a=i*2.4,t=R(1,3);
    const hot=i%3===0;
    this.queue.push({kind:0,x:e.x,y,z:e.z,vx:Math.cos(a)*t,vy:hot?R(4,7):R(1,3.4),vz:Math.sin(a)*t,age:0,
     life:(hot?.63:R(1.5,3))*(big?2.4:1),w:R(5,9.7)*(big?2.72:1),
     c:hot?[.71,.26,.073]:[.084,.073,.066],alpha:hot?.61:.77,seed:R(0,TAU)});
   }
  }
 }
 burst(x,y,z,size,life){
  this.sparks.push({x,y,z,size,life,age:0,flash:true});
 }
 spark(x,y,z,num,speed,dir=null){
  const R=this.rand;
  for(let i=0;i<num;i++){
   const a=dir===null?R(0,TAU):dir+R(-.4,.4),v=R(.14,1)*speed;
   this.sparks.push({x,y,z,size:R(.21,.8),life:R(.28,1.47),age:0,vx:v*Math.cos(a),vz:v*Math.sin(a),vy:R(1,speed)});
  }
 }
 update(t,dt,view){
  const {wind,ships,distance,harbor}=view;
  this.eventDetail=(view.quality===0?.7:1)*(1-.409*clamp((distance-285)/397));
  const strength=view.windSpeed??7;
  const wx=Math.cos(wind)*strength,wz=Math.sin(wind)*strength;
  this.ships=ships;
  if(view.hoistVoyage&&view.windCues!==false&&strength>1)windWisps(this,view,t,wx,wz);
  if(view.hoistVoyage&&distance<480)bowWashSpray(this,view);
  const volumes=view.battleFrame?.volumes;
  volumes?.begin(view,t,wx,wz);
  for(const s of this.permanent)this.steam(...s.p,s.size,t,wx*2,wz*2,s.p[0],.424,17);
  for(const ship of ships.values()){
   const {v,model,x,z,h,speed,length:L,beam:B}=ship;
   this.exhaust.update(ship,dt,wx,wz,this.mist,distance>600||view.quality===0,harbor);
   if(!model.visible||v.disabled&&v.defeat==='prize'||model.position.y<-9)continue;
   if(model.userData.drive==='living'&&!harbor&&distance<650&&!view.battleFrame?.reduced&&!view.ocean?.bank?.reducedMotion)
    finSpray(this,ship,view.ocean?.surface,dt,view.quality===0||distance>330);
   const sa=Math.sin(h),ca=Math.cos(h);
   const pl=([u,y,p])=>[x+ca*u-sa*p,y+model.position.y,z+sa*u+ca*p];

   if(distance<245){
    for(const pt of model.userData.lights)this.flare.put(...pl(pt),3.6,3.6,0,2,pt[2]>0?[.12,.97,.59]:[1,.22,.13],.63);
   }
   if(ship.kick>0&&!model.userData.sailOnly){
    const flow=ship.kick,number=distance>450?5:17;
    for(const pt of model.userData.vents)for(let n=0;n<number;n++){
     const u=(n/number+t*1.571)%1;
     const p=pl([pt[0]+.259*Math.sin(u*47+t),pt[1]*(1-u*u),pt[2]+Math.sign(pt[2])*u*(1.081+flow*2.717)]);
     const size=.881+.876*flow*(1+u);
     this.mist.put(...p,size,size*1.26,Math.sin(n+t)*.147,1,[.649,.85,.99],.947*flow);
    }
   }
   const rig=ship.runningRig;
   if(rig&&!harbor&&distance<410&&(rig.pivot||rig.transverse)&&!model.userData.sailOnly){
    // Differential thrust still disturbs the water at zero headway. The
    // astern wash travels up the side, the forward stream leaves the transom.
    const {drive}=model.userData,wheel=drive==='paddle',vector=drive==='vector';
    for(let f=-1;f<=1;f+=2){
     const force=vector?clamp(rig.transverse+f*rig.pivot,-1,1):clamp((f===1?rig.starboard:rig.port)/6,-1,1);
     if(Math.abs(force)<.034)continue;
     for(let i=0;i<7;i++){
      const u=(t*1.48+i/7+(f+1)*.291)%1,a=Math.abs(force);
      const size=B*(.074+.213*u)*(.547+.67*a);
      const fore=vector?f*L*.309:L*((wheel?.012:-.492)-force*(.059+.199*u));
      const out=vector?-Math.sign(force)*B*(.46+.734*u):f*B*((wheel?.661:.277)+u*(force>0?.13:.451));
      const x0=fore+B*.071*Math.cos(31*u),z0=out+B*.063*Math.sin(u*19);
      this.mist.put(x+ca*x0-sa*z0,.18+a*.32*Math.sin(u*PI),z+sa*x0+ca*z0,
       size,size*1.39,u*6,1,sprayTint,(1-u)*.78*a);
     }
    }
   }
   const moving=clamp(Math.abs(speed)/10),ahead=speed<0?-1:1;
   if(moving>.1&&!model.userData.sailOnly){
    for(let j=0;j<(distance>600?4:18);j++){
     const u=(j/9+t*.91)%1,f=j%2?1:-1;
     const size=B*(.21+u*.42);
     const fore=L*ahead*(.498-u*.199),out=f*B*(.045+u*.52);
     this.mist.put(x+ca*fore-sa*out,.34+Math.sin(PI*u)*2.5*moving+model.position.y,
      z+sa*fore+ca*out,size,size*1.49,.2*Math.sin(t+j),1,sprayTint,(1-u)*.73*moving);
    }
   }
   if(volumes&&v.disabled){
    const age=Math.max(0,view.battleFrame.clockForHull(v,t)-v.outTime);
    if(v.casualty?.fire>0&&age<2.4){
     const halves=view.battleFrame.wrecks.broken.get(v.id)?.pieces;
     deckFire(this,ship,t,wx,wz,distance,volumes,1-age/2.4,halves);
    }
    if(age<6){
     const p=pl([0,ship.s.deck,0]);
     this.steam(...p,1.89,t*2.4,wx,wz,v.id,.72*(1-age/6),distance>600?6:11);
    }
    if(ship.loss==='broken'||ship.loss==='capsize'){
     const r=ship.loss==='broken'?0:B*.49*(v.casualty?.side||1);
     const px=x-sa*r,pz=z+ca*r;
     const y=view.ocean?.surface?.height(px,pz)??0;
     volumes.impact(px,y,pz,age-(r?1.06:.43),wx,wz,v.id,clamp(B*.12,1.1,2.3),h);
    }
   }else if(v.fire>0&&!v.disabled&&view.picture?.w){
    deckFire(this,ship,t,wx,wz,distance,volumes);
   }else if(v.fire>0||v.disabled){
    for(let j=0;j<(v.disabled?4:2);j++){
     const q=pl([L*(j-.8)*.143,4.61,Math.sin(j*7)*3]);
     this.steam(...q,2.51,t*4,wx,wz,j,.94,14);
     for(let k=0;k<6;k++){
      const f=(k/6+t*.98)%1;
      this.flare.put(q[0]+Math.sin(7*k+t)*2+wx*f*.42,q[1]+f*6.31,q[2]+Math.cos(k)*1.91+wz*f*.42,7*(1-f)+2,12,.2*Math.sin(k+t),2,[2.1,.555,.102],(1-f)*1.13);
     }
    }
   }
  }
  let live=0;
  for(const p of this.queue){
   p.age+=dt;if(p.age>=p.life)continue;
   this.queue[live++]=p;
   const u=p.age/p.life,w=p.w*(.39+u*1.06);
   p.x+=(p.vx*(1-u)+(p.kind?0:wx*.39))*dt;p.z+=(p.vz*(1-u)+(p.kind?0:wz*.39))*dt;
   p.y+=p.vy*dt;if(p.kind)p.vy-=19*dt;
   const height=p.aspect?lerp(p.aspect,.81,u):p.kind===1?2.21-1.5*u:.76+.29*u;
   this.mist.put(p.x,p.y,p.z,w,w*height,p.seed+u*.45,p.aspect?.25:p.kind,p.c,p.alpha*(1-u*u)*(1-.49*u));
  }
  this.queue.length=live;live=0;
  for(const p of this.sparks){
   p.age+=dt;if(p.age>=p.life)continue;
   this.sparks[live++]=p;
   const u=p.age/p.life;
   if(p.flash){
    const w=p.size*(1+u*1.4);
    this.flare.put(p.x,p.y,p.z,w*1.34,w,0,2,[3.5,1.19,.206],1-u);
    this.flare.put(p.x,p.y,p.z,w*.5,w*.43,0,2,[4.1,3.11,1.28],1-u);
   }else{
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=14*dt;
    this.flare.put(p.x,p.y,p.z,p.size,p.size,0,3,[2.14,.93,.235],1-u);
   }
  }
  this.sparks.length=live;
  volumes?.finish();
  this.time=t;
 }
 finish(){
  this.mist.finish(this.time);this.flare.finish(this.time);
 }
}
