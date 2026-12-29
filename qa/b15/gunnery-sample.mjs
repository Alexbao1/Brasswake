// One real patrol encounter, five paused checkpoints. Import from the
// Windows QA host and use serialized(gunnerySample('fire')). No disk saves.
// Restored at 1/4 speed, times in ms from Q, Space or T (not from launch).
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {newCampaign,engagePatrol} from '../../src/game/campaign.js';
import {Convoy,sailTo} from '../../src/game/voyage.js';
import {targetOf,radius} from '../../src/game/pilotage.js';
import {acknowledge} from '../../src/game/lookout.js';
import {dist} from '../../src/math.js';
import {createBattle,replay,step} from '../../src/sim/battle.js';
import {STEP,sideOf} from '../../src/sim/world.js';
import {gunWindow} from '../../src/sim/guns.js';
import {intelLevel} from '../../src/sim/battleIntel.js';
import {Command} from '../../src/ui/command.js';
import {sternYaw} from '../../src/ui/battleFrame.js';
import {serialized,parseArchive} from '../../src/ui/archive.js';

const plans={
 hit:   {at:718, pitch:.72,distance:175,key:'Space',ms:2250},  // 3 incoming hot shots
 burn:  {at:748, pitch:.76,distance:167,key:'KeyT',ms:0},      // photograph BEFORE T
 splash:{at:810, pitch:.49,distance:225,key:'Space',ms:3800},  // also try V, V before Space
 fire:  {at:1000,pitch:.76,distance:298,key:'KeyQ',ms:1950},   // 7 left guns, hits at ~5180
 strike:{at:1014,pitch:.69,distance:351,key:'Space',ms:2450}   // same outgoing volley aloft
};
const restore=({battle:{spec,record}})=>replay(spec,record.commands,record.at);

function helm(c,w){
 const target=c.battle.record?.target||0;
 return Object.assign(Object.create(Command.prototype),{
  w,spec:c.battle.spec,selection:[w.flag],targetId:target,bridge:true,mode:'chart',paused:true,
  pressed:new Set(),rate:.25,updatePanel(){},ordersOpen:false,lessonDismissed:true,
  a:{c,options:{},audio:{play(){}},say(text,error){if(error)assert.fail(text)}}
 });
}
function press(d,code){
 let taken=false;
 d.keydown({code,preventDefault(){taken=true}});
 assert.ok(taken,code+' not handled');
}

export function gunnerySample(name='fire'){
 assert.ok(Object.hasOwn(plans,name),'expected fire / hit / burn / splash / strike');
 const {at,pitch,distance}=plans[name];
 const c=newCampaign({lead:'kite',founder:{},seed:47});
 const v=new Convoy(c),{n,lead}=v;
 const patrol=targetOf(c,'e0'),reach=radius(patrol);
 assert.ok(sailTo(n,patrol));
 for(let i=0;i<1600&&n.time<640&&v.forced==null&&dist(lead,targetOf(c,'e0'))>reach;i++){
  v.step(.45);
  if(n.report)acknowledge(n);
 }
 // Decline the training layout. Use the real intercept and standard crews.
 assert.equal(engagePatrol(c,0,false),'');
 // Keep this historical, frame-numbered volley on its original rules.
 c.battle.spec.rules=10;
 const w=createBattle(c.battle.spec),d=helm(c,w),u=d.leader,t=w.ships.find(q=>q.team&&q.type==='freight');
 assert.ok(w.marine&&w.rules===10&&t&&u.fireAtWill);
 press(d,'KeyC');assert.ok(!u.fireAtWill);
 press(d,'Space');assert.ok(!d.paused);
 const advance=to=>{step(w,to-w.tick);assert.equal(w.tick,to);assert.ok(!w.outcome)};
 advance(680);
 assert.equal(intelLevel(w,t),'identified');
 d.aim(t.id);
 if(at>plans.burn.at){advance(plans.burn.at);press(d,'KeyT')}
 if(at>plans.fire.at){advance(plans.fire.at);press(d,'KeyQ')}
 advance(at);
 assert.ok(!u.disabled&&!t.disabled&&d.target===t&&u.focus===t.id);
 assert.equal(intelLevel(w,t),'identified');
 assert.ok(dist(u,t)>100&&dist(u,t)<200);
 if(name==='fire'){
  assert.equal(sideOf(u,t),-1);assert.equal(gunWindow(w,u,t,-1).ready,7);
  assert.equal(u.fire,0);
 }
 if(name==='burn')assert.ok(u.fire>0&&u.kits>0&&!u.repair);
 // An ordinary saved orbit, already centred by the real follow controller.
 // A non-zero azimuth offset would settle back towards the stern on load.
 const yaw=sternYaw(u.h);
 d.view={center:{},distance,yaw,pitch};d.trackLead(0,true);
 const {x,z}=d.view.center;
 c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[u.id],target:t.id,
  bridge:true,rate:d.rate,view:[x,z,yaw,pitch,distance]};
 const saved=parseArchive(serialized(c));
 assert.deepEqual(restore(saved),w);
 return saved;
}

// CLI only. Use the normal key handler, fixed steps and sub-frame event
// times. Project the instanced volumes through the bridge and bow cameras
// without a renderer. This does not measure texture opacity or final light.
async function verify(){
 const T=await import('three');
 const {BattleFrames}=await import('../../src/view/battleFrames.js');
 const {Effects}=await import('../../src/view/effects.js');
 const {SeaState}=await import('../../src/view/seaState.js');
 const {makeShip}=await import('../../src/view/ships.js');
 const {destroySeats}=await import('../../src/ui/battleCamera.js');
 const {fallReport}=await import('../../src/ui/battleGunnery.js');
 const {HELM_FOV}=await import('../../src/ui/bridgeFraming.js');
 const all=Object.entries(plans).map(([name,p])=>({name,...p,c:gunnerySample(name)}));
 const end=all.find(q=>q.name==='strike').c.battle;
 for(const {c,name,at,pitch,distance,key,ms} of all){
  const {spec,record}=c.battle;
  assert.deepEqual(spec,end.spec);
  // The hotkey for each action belongs just AFTER its paused checkpoint.
  assert.deepEqual(record.commands,end.record.commands.filter(e=>e.tick<at));
  const check=restore(c),d=helm(c,check),u=d.leader,t=check.ships.find(q=>q.id===record.target);
  const range=dist(u,t);
  assert.equal(d.target,t);assert.equal(record.rate,.25);
  if(name==='fire')press(d,key);
  if(name==='fire'||name==='strike'){
   step(check,1027-check.tick);
   const group=u.fireControl.groups.at(-1);
   assert.equal(group.slot,'port');assert.equal(group.aim,t.id);
   assert.equal(group.rounds.filter(q=>q.result==='hit').length,7);
   assert.equal(fallReport(u,check.time).text,'左舷 命中 7/7');
  }
  console.log(name,'step',at,'t',at*STEP,'range',range.toFixed(2),
   'pitch',Math.round(pitch*180/Math.PI),'distance',distance,key,ms);
  for(const [W,H,quality] of [[1440,900,2],[1280,720,0]]){
   const w=restore(c),d=helm(c,w),surface=new SeaState();
   const [x,z,yaw]=record.view,scene=new T.Scene(),ships=new Map();
   const camera=new T.PerspectiveCamera(HELM_FOV,W/H,distance*.002,15000);
   scene.fog=new T.FogExp2(0x91aabb,.0002);
   const material=new T.MeshStandardMaterial(),fx=new Effects(scene,null);
   for(const v of w.ships){
    const model=makeShip(v,material,1),s=v.s;
    ships.set(v.id,{model,v,s,length:s.length,beam:s.beam,x:v.x,z:v.z,h:v.h,speed:v.speed});
    scene.add(model);
   }
   const view={center:new T.Vector3(x,4,z),distance,yaw,pitch,wind:w.wind,windSpeed:7,quality,
    camera,ships,scene,material,picture:{w},ocean:{surface},render(){},sailingSky(){},ground:()=>null};
   const frames=view.battleFrame=new BattleFrames(w,view);
   Object.assign(d,{view,frames,acc:0,refresh:0,shake:0,syncConsole(){},hud:{draw(){},hit:()=>null},distance});
   Object.assign(d.a,{W,H,scale:1});
   const place=()=>{
    surface.update(frames.time,w.wind,.84,view.center.x,view.center.z,w.reefs,false);
    for(const s of ships.values()){
     const v=s.pose,r=surface.hull({},v,s.length,s.beam,s.model.userData.sailOnly);
     s.h=v.h;s.x=v.x;s.z=v.z;s.speed=v.speed;
     s.model.visible=intelLevel(w,s.v)==='identified';
     s.model.position.set(v.x,r.y,v.z);
     s.model.rotation.set(r.roll,-v.h,r.pitch,'YXZ');
     s.model.updateMatrixWorld(true);
    }
   };
   const shoot=(label,mesh)=>{
    const m=new T.Matrix4(),box=new T.Box2(),p=new T.Vector3();
    const bodies=[];
    for(const s of ships.values())s.model.traverseVisible(o=>{if(o.isMesh)bodies.push(o)});
    const ray=new T.Raycaster();
    let clear=0;
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,m);
     p.set(0,.54,0).applyMatrix4(m);
     ray.set(camera.position,p.clone().sub(camera.position).normalize());
     ray.far=camera.position.distanceTo(p)-.1;
     const inView=Math.abs(p.project(camera).x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1;
     if(!inView)continue;
     box.expandByPoint(new T.Vector2((1+p.x)*W/2,(1-p.y)*H/2));
     if(!ray.intersectObjects(bodies,false).length)clear++;
    }
    const pixel=p=>p.toArray().map(Math.round);
    console.log(' ',W,label,'t',+frames.time.toFixed(3),'clear centres',clear,'/',mesh.count,pixel(box.min),pixel(box.max));
    assert.ok(!box.isEmpty()&&clear>0,label+' effect blocked or out of frame');
   };
   function photo(label=name){
    place();
    if(d.mode==='bow'){
     assert.equal(d.mode,'bow');
     view.helmCamera.update(view,performance.now()+1200);
    }else{
     camera.position.set(Math.cos(view.yaw)*Math.cos(view.pitch),Math.sin(view.pitch),Math.sin(view.yaw)*Math.cos(view.pitch)).multiplyScalar(view.distance).add(view.center);
     camera.lookAt(view.center);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    fx.update(frames.time,0,view);fx.finish();
    const b=frames.volumes;
    shoot(label,(name==='splash'?b.spray:b.fire).mesh);
   }
   d.frame(0);
   assert.equal(w.tick,at);assert.ok(d.paused);
   if(name==='burn'){
    photo();const before=frames.volumes.fire.mesh.count,kits=d.lead.kits;
    press(d,key);d.frame(0);fx.update(frames.time,0,view);fx.finish();
    assert.equal(d.lead.kits,kits-1);assert.equal(d.lead.fire,0);
    assert.ok(frames.volumes.fire.mesh.count<before);
   }else{
    press(d,key);assert.ok(!d.paused);
    const seen=[];
    for(let frame=0;frame<Math.round(ms*.06);frame++){
     d.frame(1/60);
     seen.push(...frames.arrived);
    }
    const relevant=seen.filter(e=>name==='splash'?e.kind==='splash'&&e.roundKind==='solid':
      name==='fire'?e.kind==='gun'&&e.owner===w.flag:e.kind==='hit'&&e.target===(name==='hit'?w.flag:t.id));
    assert.equal(relevant.length,({fire:5,hit:3,splash:4,strike:7})[name]);
    photo();
    if(name==='splash'){
     press(d,'Space');press(d,'KeyV');press(d,'KeyV');
     assert.equal(d.mode,'bow');d.frame(0);view.helmCamera.update(view);photo('bow');
    }
    if(name==='fire'){
     // Freeze the same volley to compare the normal and close orbits.
     press(d,'Space');d.wheel(-120);d.wheel(-120);
     for(let i=0;i<60;i++)d.frame(1/60);
     assert.equal(d.mode,'chart');assert.equal(Math.round(view.distance),188);
     photo('zoom');
     d.down({button:0},{x:470,y:310});d.up({button:0},{x:610,y:310});
     for(let i=0;i<60;i++)d.frame(1/60);
     assert.ok(Math.abs(d.sweep-.588)<1e-6&&d.paused);
     photo('port quarter');
    }
   }
   assert.deepEqual(w,replay(spec,w.commands,w.tick));
   destroySeats(d);frames.dispose();
   scene.traverse(m=>m.geometry?.dispose());material.dispose();
  }
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await verify();
