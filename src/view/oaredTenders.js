import {DynamicDrawUsage,Euler,Group,InstancedMesh,Matrix4,Vector3} from 'three';
import {PI,clamp,dist,smooth} from '../math.js';
import {Forge,WOOD,PLANK,CORD,LAMP,GOLD,CLOTH,IRON} from './forge.js';
import {Rigging} from './launchGear.js';
import {towLane,towOrder,towPose,towProgress} from './towPath.js';
import {deckRise} from './seaState.js';

const cap=12,seats=[-.77,1.04],sides=[-1,1];
const ivory=0xffe3a2,blue=0x12546a,oak=0x98572d,red=0xd74b25,tar=0x192e3b;
const rope=0xedc783,brass=0xe5a33b,skin=0xbf7847,sleeve=0xffe3bb;
const spray=[.64,.911,1];

// Four sweeps and two rowers facing the stern. The tow terminates at the
// aft bollard, clear of the blades and of the small port-side pennant.
function cutter(){
 const b=new Forge('warping boat',2);
 const rows=[[-4.22,.6,1.2],[-3.66,.986,1.03],[-2.2,1.27,.91],[.2,1.34,.877],
  [1.32,1.29,.91],[2.51,.985,1.05],[3.42,.548,1.25],[4.26,.043,1.45]];
 const section=([x,w,y],side)=>[[x,y,w*side],[x,y-.14,w*side],[x*.974,.171,.88*w*side],[x*.929,-.39,.65*w*side],[x*.9,-.68,0]];
 const colors=[ivory,blue,red,tar];
 for(const side of sides){
  for(let i=1;i<rows.length;i++){
   const a=section(rows[i-1],side),c=section(rows[i],side);
   for(let j=0;j<4;j++)b.quad(a[j],c[j],c[j+1],a[j+1],colors[j],WOOD);
   b.line(a[0],c[0],.076,oak,WOOD);
   b.line(a[1],c[1],.041,brass,WOOD);
   const [x,,z]=a[1],[u,,v]=c[1];
   b.quad([x,.39,0],[x,.39,z*.96],[u,.39,v*.96],[u,.39,0],oak,PLANK);
   if(i>1&&i<6)b.line(a[0],[x*.983,.35,z*.784],.081,oak,WOOD);
  }
 }
 for(const row of [rows[0],rows.at(-1)]){
  const a=section(row,1),c=section(row,-1);
  for(let j=0;j<4;j++)b.quad(a[j],c[j],c[j+1],a[j+1],colors[j],WOOD);
 }
 for(const x of seats){
  b.box(x,.821,0,.55,.142,2.46,oak,PLANK);
  for(const side of sides){
   const a=side*.164;
   b.tube([x,.98,a],[x-.47,1.01,a],.13,tar,CLOTH,5,.102);
   b.tube([x-.47,1.01,a],[x-.715,.471,a],.105,tar,CLOTH,5,.076);
   b.box(x-.766,.446,a,.242,.137,.145,tar,WOOD);
   b.cyl(x-.4,1.017,side*1.286,.071,.41,brass,GOLD,5);
  }
 }
 b.box(-3.38,.883,0,1.26,.178,1.694,oak,PLANK);
 b.cyl(-3.679,1.13,0,.139,.713,tar,IRON,7);
 b.cyl(-3.679,1.472,0,.193,.122,brass,GOLD,7);
 for(let i=0;i<3;i++)b.cyl(-3.679,1.223+i*.079,0,.197,.065,rope,CORD,8);
 b.cyl(-3.34,1.981,-.639,.054,2.24,oak,WOOD,5);
 b.tri([-3.34,3.053,-.639],[-4.52,2.776,-.586],[-3.34,2.457,-.639],red,CLOTH);
 b.tri([-3.34,3.053,-.639],[-3.77,2.906,-.615],[-3.34,2.797,-.639],ivory,CLOTH);
 b.cyl(3.47,1.297,0,.092,.624,tar,IRON,6);
 b.cyl(3.47,1.603,0,.129,.254,0xffb338,LAMP,7);
 b.cyl(3.47,1.774,0,.177,.125,brass,GOLD,6,.06);
 return b;
}
function sweep(){
 const b=new Forge('sweep',2);
 b.line([0,0,-1.127],[0,0,3.73],.071,oak,WOOD);
 b.box(0,0,3.266,.413,.105,1.168,ivory,WOOD);
 b.box(0,0,3.69,.422,.113,.212,red,WOOD);
 b.cyl(0,0,0,.109,.213,brass,GOLD,5);
 return b;
}
function oarsman(){
 const b=new Forge('oarsman',2);
 b.tube([0,.008,0],[-.04,.63,0],.209,blue,CLOTH,6,.292);
 b.cyl(-.045,.624,0,.277,.177,sleeve,CLOTH,6,.244);
 b.cyl(-.045,.73,0,.143,.123,red,CLOTH,6);
 b.oval(-.089,.916,0,.182,.221,.185,skin,WOOD,6,4);
 b.cyl(-.059,1.008,0,.224,.121,tar,CLOTH,6);
 b.cyl(-.048,1.113,0,.219,.162,red,CLOTH,7,.185);
 return b;
}

// One draw per component for the whole fleet. All instance positions are
// relative to the flagship and no mesh or material is allocated per tick.
function batch(root,material,b,name,n){
 const m=new InstancedMesh(b.geometry(),material,n);
 m.name=name;m.instanceMatrix.setUsage(DynamicDrawUsage);m.frustumCulled=false;
 m.geometry.addEventListener('dispose',()=>m.dispose());m.count=0;
 root.add(m);return m;
}
function add(m,matrix){m.setMatrixAt(m.count++,matrix)}

export class OaredTenders{
 constructor(root,material){
  this.root=new Group();this.root.name='Sweeps and towlines';root.add(this.root);
  this.hulls=batch(this.root,material,cutter(),'Warping boats',cap);
  this.oars=batch(this.root,material,sweep(),'Paired sweeps',cap*4);
  this.crew=batch(this.root,material,oarsman(),'Oarsmen',cap*2);
  this.lines=new Rigging(this.root,material);this.lines.mesh.name='Towlines';
  this.arms=new Rigging(this.root,material);this.arms.mesh.name='Pulling crew';
  this.hull=new Matrix4();this.pose=new Matrix4();this.rot=new Euler(0,0,0,'YXZ');
  this.hand=new Vector3();this.shoulder=new Vector3();this.elbow=new Vector3();
  this.states=new Map();
 }
 get active(){return this.states.size>0}
 update(view,n,info,t){
  const dt=this.active?Math.max(0,t-(this.last??t)):0;this.last=t;
  const blocks=[],base=n.fleet[0];
  for(const {v,s} of view.ships?.values()||[])if(v?.team&&s)blocks.push({p:v,s});
  for(const key of this.states.keys())if(!n.fleet.some((u,i)=>(u.id??i)===key))this.states.delete(key);
  this.hulls.count=this.oars.count=this.crew.count=0;
  this.lines.begin();this.arms.begin();
  for(let i=0;i<Math.min(cap,n.fleet.length);i++){
   const u=n.fleet[i],key=u.id??i;
   let state=this.states.get(key);
   if(!state&&!towOrder(u))continue;
   if(!state){
    state={dir:0,p:0,route:null,after:0,free:1};
    this.states.set(key,state);
   }
   const p=towProgress(u,state,dt);
   if(!info[i]||p<=0&&!towOrder(u)||n.job?.kind==='lift'&&n.job.worker===i){this.states.delete(key);continue}
   if(t<state.after||dist(u,base)>Math.max(390,(view.distance||0)*1.13+150))continue;
   const route=towLane(n,info,i,state.dir,blocks,state.route);
   if(!route){state.route=null;state.after=t+.21;state.free=0;continue}
   // A route that has just reopened may be on the opposite side. Pay the
   // line out from the ship again instead of jumping across at full length.
   const old=state.route;
   if(!old&&state.free===0||old&&(old.dir!==route.dir||old.turn!==route.turn||old.ratio!==route.ratio)){
    state.free=.001;
   }else state.free=Math.min(1,state.free+dt/2.17);
   blocks.push(route.lane,route.tether);
   state.route=route;
   this.draw(route,Math.min(p,state.free),t,i,base,u,info[i],view);
  }
  this.lines.end();this.arms.end();
  this.root.visible=this.hulls.count>0;
  for(const m of [this.hulls,this.oars,this.crew]){
   m.visible=m.count>0;
   if(m.visible)m.instanceMatrix.needsUpdate=true;
  }
 }
 draw(route,p,t,i,base,u,s,view){
  const q=towPose(route,p),sea=view.surfaceAt?.(t);
  const distance=view.camera?.position?.distanceTo?.(this.hand.set(q.x,0,q.z))??0;
  const k=t*4.31+i*1.781,effort=smooth(p*2.32);
  const skiff=sea?.ride(this.skiffRide??={},q.x,q.z,q.h,8.5,2.7);
  const bob=(skiff?.y??0)+.046*effort*Math.sin(k);
  const {hull,pose,rot,hand,shoulder,elbow}=this;
  hull.makeRotationFromEuler(rot.set(skiff?.roll??0,-q.h,(skiff?.pitch??0)+.027*effort*Math.sin(k)));
  hull.setPosition(q.x-base.x,bob,q.z-base.z);
  add(this.hulls,hull);
  const end=hand.set(-3.679,1.326,0).applyMatrix4(hull);
  const heave=deckRise(sea?.hull(this.tugRide??={},u,s.length,s.beam,s.drive==='sail'),
   route.dir*s.length*.456,route.dir*Math.sin(route.turn)*s.beam*.245,s.deck+.34);
  const origin={x:route.post.x-base.x,z:route.post.z-base.z,y:s.deck+.34+heave};
  const tension=smooth((p-.21)/.65);
  this.lines.run(origin,end,.209+1.22*(1-tension)+.084*Math.cos(k),.124,rope,9);
  // A small loop on the return stroke lifts the blades out of the water.
  for(const x of seats){
   const stroke=k+x*.039,reach=Math.cos(stroke)*effort;
   const pitch=.166+effort*(.152+.163*Math.sin(stroke));
   const lean=.051+reach*.348;
   pose.makeRotationZ(lean).setPosition(x,.895,0).premultiply(hull);
   add(this.crew,pose);
   for(const side of sides){
    const yaw=side*(.539*reach+.491*(1-effort));
    pose.makeRotationFromEuler(rot.set(side*pitch,yaw,0));
    if(side<0)pose.multiply(this.flip??=new Matrix4().makeRotationX(PI));
    pose.setPosition(x-.4,1.211,side*1.286).premultiply(hull);
    add(this.oars,pose);
    // Use the ocean spray atlas only as a blade actually crosses the
    // local water height. Sail-powered assistance has no exhaust emitter.
    if(view.effects?.mist&&distance<290&&effort>.08){
     hand.set(0,0,3.622).applyMatrix4(pose);
     hand.x+=base.x;hand.z+=base.z;
     const surface=sea?.height(hand.x,hand.z)??0;
     const power=effort*clamp((surface-hand.y+.175)*2.4);
     if(power>.02)for(let j=0;j<3;j++){
      const age=(t*2.14+j/3)%1,lag=age*(.69+.391*power);
      const size=.51+.92*age;
      view.effects.mist.put(hand.x-Math.cos(q.h)*lag,surface+.083+power*.24*Math.sin(age*PI),
       hand.z-Math.sin(q.h)*lag,size,size*.733,stroke+j,1,spray,power*(1-age)*.933);
     }
    }
    if(distance>440)continue;
    hand.set(0,0,-1.038).applyMatrix4(pose);
    shoulder.set(x-.039-.664*Math.sin(lean),.896+.664*Math.cos(lean),side*.232).applyMatrix4(hull);
    elbow.set(x+.089-.446*reach,1.237,side*.434).applyMatrix4(hull);
    this.arms.segment(shoulder,elbow,.104,sleeve);
    this.arms.segment(elbow,hand,.082,skin);
   }
  }
 }
}
