// The simulation owns every timer and the inventory. Only moving scenery
// lives here, including the temporary hide of the crate on the source raft.
import {Group,Vector3} from 'three';
import {clamp,xy,dist,coords} from '../math.js';
import {deckRise} from './seaState.js';
import {shores,globalPoint} from '../game/archipelago.js';
import {cacheAt} from '../game/pilotage.js';
import {mooringPlan,freightCase} from './harbourWorks.js';
import {salvageLaunch} from './workingCraft.js';
import {passMeal} from './mealLaunch.js';
import {OaredTenders} from './oaredTenders.js';
import {recoveryTow} from './recoveryTow.js';
import {towOrder} from './towPath.js';
import {Rigging,anchorMesh,grappleMesh,heavingBall,shipDerrick} from './launchGear.js';
import {phase,relative,interpolate,liftMode,workPost,workingSide,planLaunch,launchPose} from './haulPath.js';

const above=(p,h)=>({...p,y:p.y+h});
const put=(m,p,yaw=0)=>{
 m.visible=true;m.position.set(p.x,p.y,p.z);m.rotation.set(0,-yaw,0,'YXZ');
};
const progress=job=>clamp(job.elapsed/Math.max(.001,job.total));
const linePoint=(land,q,base)=>relative(globalPoint(land,q[0],q[2]),base,q[1]);
const nearQuay=u=>shores.find(p=>dist(u,p.quay)<180);

export class DeckWork{
 constructor(view){
  this.view=view;
  this.root=new Group();this.root.name='Deck operations';
  this.root.visible=false;
  view.islands.add(this.root);
  this.parts={};this.cratePos=new Vector3();
 }
 part(name,create){
  if(!this.parts[name]){
   this.parts[name]=create(this.view.material);
   this.root.add(this.parts[name]);
  }
  return this.parts[name];
 }
 clearWork(){
  if(this.source)this.source.visible=true;
  if(this.whaler)this.whaler.deckTether=null;
  this.whaler=this.source=this.work=this.plan=this.cradle=null;
 }
 update(n,info,t=0){
  if(this.disposed)return;
  const base=n?.fleet?.[0],job=n?.job;
  const sea=this.sea=this.view.surfaceAt?.(t);
  // Set floating cargo before reading the sling's world position.
  if(sea)for(const m of this.view.islands.children){
   if(!m.visible||m.userData.raftId==null)continue;
   const pose=sea.ride(m.userData.ride??={},m.position.x,m.position.z,-m.rotation.y,21,16);
   m.position.y=pose.y;
   m.rotation.set(pose.roll,m.rotation.y,pose.pitch,'YXZ');
  }
  if(this.work&&this.work!==job)this.clearWork();
  const anchored=n?.anchor&&n.anchor!=='up';
  const towing=this.tenders?.active||n?.fleet?.some(towOrder);
  this.root.visible=!!(base&&info?.[0]&&(job||anchored||n.lines||towing));
  if(!this.root.visible)return;
  this.flagPose=sea?.hull(this.flagPose??={},base,info[0].length,info[0].beam,info[0].drive==='sail');
  this.root.position.set(base.x,0,base.z);
  for(const m of this.root.children)m.visible=false;
  if(towing){
   this.tenders??=new OaredTenders(this.root,this.view.material);
   this.tenders.update(this.view,n,info,t);
  }
  if(!job&&!anchored&&!n.lines){
   this.root.visible=!!this.tenders?.root.visible;
   return;
  }
  this.rig??=new Rigging(this.root,this.view.material);
  this.rig.begin();
  const land=job?.kind==='lines'?shores[job.id]:nearQuay(base);
  if(anchored)this.anchor(n,info[0],land,t);
  if(land&&(job?.kind==='lines'||n.lines)&&!this.view.quayShip?.moored){
   const p=job?.kind==='lines'?progress(job):n.anchor==='weigh'?clamp(n.chain/4.6):1;
   this.moor(land,base,info[0],p);
  }
  if(job?.kind==='barge'){
   passMeal(this,n,info,progress(job));
  }else if(job?.kind==='lift'&&n.fleet[job.worker]&&info[job.worker]&&cacheAt(n,job.id)){
   this.recover(n,info,t);
  }else if(this.work)this.clearWork();
  this.rig.end();
 }
 anchor(n,s,land,t){
  const ship=n.fleet[0],held=n.anchor==='down';
  const side=land&&Math.cos(ship.h-land.yaw)<0?-1:1;
  const extent=n.anchor==='drop'?1-n.chain/2.4:n.anchor==='weigh'?n.chain/(n.lines?4.6:3.2):held?1:0;
  if(extent<.015)return;
  const p=phase(extent,0,1);
  const at=(x,z,y)=>relative(xy(ship,x,z),ship,y);
  const fair=at(s.length*.32,s.beam*.411*side,s.deck+.411);
  const end=at(s.length*.32+1.157*p,(s.beam*.54+1.45+p*1.75)*side,s.deck+.19-(s.deck+2.79)*p);
  fair.y+=deckRise(this.flagPose,s.length*.32,s.beam*.411*side,fair.y);
  end.y+=deckRise(this.flagPose,s.length*.32,s.beam*.54*side,end.y)*(1-p);
  this.rig.run(fair,end,.218+.312*p,.106,0x4e5354,21,true);
  if(p<.965)put(this.part('anchor',anchorMesh),end,ship.h+.253*Math.cos(3*t));
 }
 moor(land,ship,s,p){
  const lines=mooringPlan(land,{...ship,length:s.length,beam:s.beam,deck:s.deck});
  for(const [i,line] of lines.entries()){
   const start=.006+(line.spring?.295:0)+(line.bow?0:.119);
   if(p<=start)continue;
   const u=phase(p,start,start+.239),pull=phase(p,start+.238,start+.55);
   const a=linePoint(land,line.origin,ship),b=linePoint(land,line.target,ship);
   const post=coords(ship,{x:ship.x+a.x,z:ship.z+a.z});
   a.y+=deckRise(this.flagPose,post.f,post.r,a.y);
   const q=interpolate(a,b,u,4.21);
   this.rig.run(a,q,(line.sag+(1-pull)*.941)*u,.124,0xe5bf84,10);
   if(u<1)put(this.part('ball'+i,heavingBall),q);
  }
 }
 recover(n,info,t){
  const job=n.job,worker=job.worker,u=n.fleet[worker],s=info[worker];
  const cache=cacheAt(n,job.id),base=n.fleet[0],p=progress(job);
  if(!this.work){
   this.work=job;
   this.mode=liftMode(job,s,u,cache);
   const raft=this.view.islands.children.find(o=>o.userData.raftId===job.id);
   this.source=raft?.getObjectByName('Sling load');
   if(this.mode==='pull')this.plan=planLaunch(n,info,worker,cache);
   if(this.mode==='whaler')this.whaler=this.view.ships?.get(u.id);
   if(s.frame==='dock')this.cradle=this.pickCradle(u,cache);
  }
  const post=this.cradle?this.cradle():workPost(u,s,this.plan?.a??cache,this.mode,p);
  const a=relative(post,base);
  const at=coords(u,post);
  const ride=this.sea?.hull(this.workerPose??={},u,s.length,s.beam,s.drive==='sail');
  this.workerRide=ride;
  a.y+=deckRise(ride,at.f,at.r,a.y);
  const source=this.source?.getWorldPosition(this.cratePos)??{...cache,y:5.763};
  const b=relative(source,base);
  const load=this.part('load',freightCase);
  // First allocation happens after the per-frame hide pass. Only put()
  // may show the transferred crate, once it has a real sling position.
  load.visible=false;
  const onRaft=p<=(this.mode==='pull'?.419:.41);
  if(this.source)this.source.visible=onRaft;
  if(this.mode==='pull')this.row(job,base,a,b,p,t,load);
  else this.reel(u,s,cache,base,a,b,post,p,t,load);
 }
 // Read the wet dock's real animated hook in ship coordinates. Its model
 // root is placed later by SeaView, so use the current physics pose for it.
 pickCradle(ship,cache){
  const model=this.view.ships?.get(ship.id)?.model;
  const moving=model?.userData?.mechanics||[];
  let selected,nearest=Infinity;
  for(const part of moving){
   if(part.action?.type!=='hoist'||part.action.fixed)continue;
   const tip=()=>{
    const p=model.worldToLocal(part.mesh.getWorldPosition(new Vector3()));
    return {...xy(ship,p.x,p.z),y:p.y};
   };
   const d=dist(cache,tip());
   if(d<nearest){nearest=d;selected=tip}
  }
  return selected;
 }
 row(job,base,post,target,p,t,load){
  const pose=launchPose(this.plan,p);
  const boat=this.part('skiff',salvageLaunch);
  const pace=phase(p,.013,.144)*(1-phase(p,.842,.967));
  const ride=this.sea?.ride(this.boatPose??={},pose.x,pose.z,pose.h,9,3);
  const bob=ride?.y??0;
  const local=relative(pose,base,bob);
  put(boat,local,pose.h);
  boat.rotation.x=ride?.roll??0;
  boat.rotation.z=ride?.pitch??0;
  boat.userData.row(job.elapsed,pace);
  const bed=relative(xy(pose,2.02,0),base,1.39+deckRise(ride,2.02,0,1.39));
  const pickup=phase(p,.419,.605),stow=phase(p,.905,.998);
  const q=interpolate(recoveryTow(this.sea,base,target,bed,pickup,3.6),post,stow,1.946);
  if(this.source&&p>.375&&pickup<1){
   const at=this.source.parent.localToWorld(new Vector3(0,11.2,0));
   const beam=relative(at,base);
   const lead=phase(p,.375,.418)*(1-phase(p,.556,.605));
   this.rig.run(beam,interpolate(beam,above(q,3),lead),.072,.092);
  }
  if(pickup>0&&stow<1)put(load,q,pose.h);
  // The haul line is paid out only while the package is off the deck.
  const head=relative(xy(pose,3.72,0),base,1.94+deckRise(ride,3.72,0,1.94));
  if(p>.328&&pickup<1){
   const pay=phase(p,.328,.417);
   const end=interpolate(head,above(q,3),pay,2.58);
   this.rig.run(head,end,.62,.091);
  }
  if(p<.16||p>.834){
   const slack=p<.16?phase(p,.024,.166):1-phase(p,.827,.914);
   const end=stow>0?above(q,2.76):relative(xy(pose,-3.76,0),base,1.423+deckRise(ride,-3.76,0,1.423));
   this.rig.run(post,end,.777+slack,.114);
  }
 }
 reel(ship,s,cache,base,a,b,post,p,t,load){
  const whale=this.mode==='whaler',heavy=this.mode==='claw';
  const from=whale?.159:.041,fired=phase(p,from,.366);
  const reel=phase(p,.41,.938);
  // Translate the crate onto the deck, not into the elevated winch socket.
  const side=workingSide(ship,cache),at=coords(ship,post);
  const forward=clamp(at.f,-.37*s.length,.37*s.length),across=side*.32*s.beam;
  const home=relative(xy(ship,forward,across),base,s.deck+deckRise(this.workerRide,forward,across,s.deck));
  const q=recoveryTow(this.sea,base,b,home,reel,whale?s.length*.2+3:s.beam*.24+3);
  const h=Math.atan2(b.z-a.z,b.x-a.x);
  if(reel>0&&reel<1)put(load,q,h);
  const point=above(q,whale?2.311:heavy?4.63:3);
  const head=interpolate(a,point,fired,(heavy?3.13:5.731));
  if(whale&&this.whaler){
   this.whaler.deckTether={
    phase:fired<=0||reel>=1?'aim':fired<1?'cast':'bound',
    yaw:post.yaw,lift:post.lift,h,dy:clamp((head.y-a.y)/Math.max(1,dist(a,head)),-.54,.54),
    // FleetPicture already runs lineTrial for this frame. Feed its normal
    // sag parameter so the physical barb and the single cable agree.
    x:head.x+base.x,y:head.y,z:head.z+base.z,distance:clamp(dist(a,head)*.011,.07,1.02)
   };
  }
  if(heavy&&!this.cradle){
   const foot=relative(xy(post,0,-side*(s.beam*.17+1.65),ship.h),base,s.deck-.6);
   put(this.part('derrick',shipDerrick),a,ship.h);
   this.rig.segment(foot,a,.389,0xb37c41);
   for(const f of [-1,1]){
    const stay={...xy(foot,f*4.17,0,ship.h),y:s.deck};
    this.rig.segment(stay,a,.131,0x674b32);
   }
  }
  if(fired<=0||reel>=1||(whale&&this.whaler))return;
  if(heavy)put(this.part('grab',grappleMesh),above(head,-1.63),h);
  else if(!whale||!this.whaler)put(this.part('kedge',mat=>anchorMesh(mat,true)),head,h);
  const slack=clamp(dist(a,head)*.029,.114,1.512)*(.512+.78*(1-fired));
  this.rig.run(a,head,slack,whale?.183:.144,whale?0xf1be5a:0xe5c281,25,whale);
 }
 dispose(){
  if(this.disposed)return;
  this.disposed=true;
  this.clearWork();
  this.root.removeFromParent();
  this.root.traverse(o=>o.geometry?.dispose());
  this.tenders?.states.clear();this.tenders=null;
  this.root.clear();this.parts={};this.view=null;
 }
}
