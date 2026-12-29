import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {newCampaign,startCareer,sortie} from '../src/game/campaign.js';
import {HULLS,TYPES,vessel} from '../src/game/hulls.js';
import {Convoy} from '../src/game/voyage.js';
import {hailSalvors,takeOnPartner} from '../src/game/firstRun.js';
import {hoist,flagState,lowerFlag,cancelFlag} from '../src/game/seaOrders.js';
import {watchSnapshot,reconcileWatch} from '../src/game/captains.js';
import {addShip} from '../src/game/company.js';
import {seaDevice,runDeck,deckOrder} from '../src/game/watchDeck.js';
import {createBattle,order,step,replay} from '../src/sim/battle.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {startRange,seaPitch,QUARTER} from '../src/ui/freeLook.js';
import {makeShip,flagGeometry,updateFlag} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {updateSignalHoists} from '../src/view/signalHoists.js';

const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
const makeView=(n,w)=>({ships:new Map(),material,quality:2,wind:n?.wind??w?.wind??0,windSpeed:7,hoistVoyage:n,picture:{w}});
function mount(view,u,detail=false,lod=2){
 const s=HULLS[u.type],model=detail?makeShip(u,material,lod):new T.Group();
 const ship={v:u,model,s,lod,flags:[],speed:u.speed??0,h:u.h??0};
 view.ships.set(u.id,ship);
 if(detail){
  for(const f of model.userData.flags){
   const {geom,n,m}=flagGeometry(lod);
   const pennon=new T.Mesh(geom,material);
   pennon.userData={n,m};pennon.position.set(...f.p);
   updateFlag(f,pennon,6,1,0);
   (f.parent||model).add(pennon);ship.flags.push(pennon);
  }
  updateMachines(ship,6,.1,view.wind,view.windSpeed);
 }
 return ship;
}
function release(view){
 for(const {model} of view.ships.values())model.traverse(o=>{
  o.geometry?.dispose();
  if(o.material&&o.material!==material&&!o.material.userData.sharedSkin)o.material.dispose();
 });
 view.ships.clear();
}
function rigged(c){
 const view=makeView(c.cruise);
 for(const p of c.cruise.fleet)mount(view,{...c.ships.find(s=>s.id===p.id),...p});
 return view;
}

function sailRelay(type='kite'){
 const c=newCampaign();
 const trio=['forge','forge','league'].map(faction=>addShip(c,type,'船厂',{faction}));
 c.fleet=trio.map(s=>s.id);reconcileWatch(c);
 for(const s of trio)s.drivetrain='sail';
 const v=new Convoy(c),{n}=v;
 n.anchor='up';n.gear=2;v.wind=n.wind=v.lead.h+Math.PI*(type==='swift'?1:.5);
 n.fleet[1].h=v.lead.h;
 assert.equal(seaDevice(v).duration,9);
 assert.deepEqual(n.sailSignals.map(d=>d.id),[trio[1].id]);
 const view=rigged(c),[flag,wing,other]=view.ships.values();
 function tick(dt,anchor=false){
  n.time+=dt;runDeck(v,dt);
  deckOrder(v,1,{speed:4,wind:v.wind,anchor},dt);
  const before=structuredClone(n.sailSignals);
  updateSignalHoists(view,n.time);
  assert.deepEqual(n.sailSignals,before);
 }
 return {c,n,v,view,flag,wing,other,tick};
}

test('同派系实船跟帆先升三角小旗，成功跟帆才短暂回绿旗，异派系不回应，读档不中断',()=>{
 const {c,n,v,view,flag,wing,other,tick}=sailRelay();
 tick(.26);
 assert.equal(flag.hoist.code,'canvas');assert.ok(Math.abs(flag.hoist.lift-.5)<.001);
 assert.equal(wing.hoist.lift,0);assert.equal(other.hoist.lift,0);
 const copy=rigged(parseArchive(serialized(c)));
 updateSignalHoists(copy,n.time);
 assert.equal(copy.ships.get(flag.v.id).hoist.lift,flag.hoist.lift);
 tick(.5);assert.equal(flag.hoist.lift,1);
 const {mesh,cuts}=flag.hoist;
 const height=u=>{
  const ys=cuts.flatMap((p,i)=>p.u===u?[mesh.geometry.attributes.position.getY(i)]:[]);
  return Math.max(...ys)-Math.min(...ys);
 };
 assert.ok(height(1)<height(0)*.42);
 tick(n.sailSignals[0].delay);
 assert.equal(v.deckCall.move,'copyCanvas');
 tick(1);
 assert.equal(flag.hoist.lift,0);assert.equal(wing.hoist.code,'answer');
 assert.equal(wing.hoist.lift,1);assert.equal(other.hoist.lift,0);
 const reply=rigged(parseArchive(serialized(c)));updateSignalHoists(reply,n.time);
 assert.equal(reply.ships.get(wing.v.id).hoist.lift,1);
 tick(2.1);tick(.79);
 assert.equal(wing.hoist.lift,0);assert.ok(n.sailSignals[0].active>0);
 assert.equal(other.hoist.lift,0);
 release(view);release(copy);release(reply);
});

test('跟帆传递中普通编队旗令优先，撤回普通旗后仍在传帆令，未张帆的僚舰没有假回旗',()=>{
 const {c,n,v,view,flag,wing,other,tick}=sailRelay();
 tick(.61);assert.equal(flag.hoist.code,'canvas');
 const mesh=flag.hoist.mesh;
 assert.equal(hoist(c,'wedge'),'');
 tick(.95);
 assert.equal(flag.hoist.code,'wedge');assert.equal(flag.hoist.lift,1);
 assert.equal(flag.hoist.mesh,mesh);
 cancelFlag(n);tick(.05);
 assert.equal(flag.hoist.code,'canvas');assert.equal(flag.hoist.mesh,mesh);
 tick(n.sailSignals[0].delay,true);assert.equal(v.deckCall.move,'noCanvas');
 assert.equal(wing.hoist.lift,0);assert.equal(other.hoist.lift,0);
 tick(.83);
 assert.equal(flag.hoist.lift,0);assert.equal(wing.hoist.lift,0);
 release(view);
});

test('升旗、等待各舰回旗、C 落旗及中途存读档只看实际旗令，不替玩家换阵',()=>{
 const c=newCampaign(),{n}=new Convoy(c),view=rigged(c);
 const [flag,first,second]=view.ships.values();
 assert.equal(hoist(c,'wake'),'');
 const tick=t=>{n.time=t;updateSignalHoists(view,t)};
 tick(0);assert.equal(flag.hoist.mesh.visible,false);
 tick(.47);
 assert.ok(flag.hoist.lift>.4&&flag.hoist.lift<.6);
 assert.equal(first.hoist.lift,0);
 const saved=parseArchive(serialized(c)),copy=rigged(saved);
 updateSignalHoists(copy,.47);
 assert.deepEqual(copy.ships.get(flag.v.id).hoist.mesh.geometry.attributes.position.array,
  flag.hoist.mesh.geometry.attributes.position.array);
 assert.deepEqual(saved.cruise.signal,n.signal);
 assert.match(lowerFlag(n),/回旗未齐/);
 tick(1);assert.equal(flag.hoist.lift,1);
 const [a,b]=n.signal.replies;
 tick(Math.min(a,b)-.31);
 assert.equal(flagState(n).ready,0);
 assert.ok(Math.max(first.hoist.lift,second.hoist.lift)>.2);
 tick(Math.min(a,b));
 assert.equal([first,second].filter(s=>s.hoist.lift===1).length,flagState(n).ready);
 tick(Math.max(a,b)+.1);
 assert.ok(flagState(n).execute);
 assert.equal(n.form,'screen');
 for(const s of [first,second])assert.equal(s.hoist.code,'answer');
 const done=n.time;
 tick(done+7);
 assert.ok([flag,first,second].every(s=>s.hoist.lift===1));
 assert.equal(lowerFlag(n),'');assert.equal(n.form,'wake');
 tick(done+7);tick(done+7.39);
 assert.ok([flag,first,second].every(s=>s.hoist.lift>.4&&s.hoist.lift<.6));
 tick(done+7.78);
 assert.ok([flag,first,second].every(s=>!s.hoist.mesh.visible&&s.hoist.frame.visible));
 assert.equal(n.signal,null);
 release(view);release(copy);
});

test('召回未完成的旗令，半升的方旗落回甲板，未回旗僚舰不显示答旗',()=>{
 const c=newCampaign(),{n}=new Convoy(c),view=rigged(c);
 hoist(c,'custom',true);n.time=.42;updateSignalHoists(view,n.time);
 const [a,b]=view.ships.values();
 cancelFlag(n);updateSignalHoists(view,n.time);
 const before=a.hoist.lift;
 n.time+=.37;updateSignalHoists(view,n.time);
 assert.ok(a.hoist.lift<before&&a.hoist.lift>0);
 assert.equal(b.hoist.lift,0);
 n.time+=.42;updateSignalHoists(view,n.time);
 assert.equal(a.hoist.mesh.visible,false);assert.equal(n.form,'screen');
 release(view);
});

test('五种阵旗不同色，双绳固定旗边，迎风换侧，低画质复用网格，雾和测位不穿帮',()=>{
 const c=newCampaign(),{n}=new Convoy(c),view=rigged(c);
 const [a,b]=view.ships.values(),enemy=mount(view,{...vessel('swift',-7),team:1});
 view.quality=0;
 const colors=new Set();
 for(const form of ['screen','wake','wedge','abreast','custom']){
  n.form=form==='screen'?'wake':'screen';
  assert.equal(hoist(c,form),'');n.time+=5;
  updateSignalHoists(view,7);const {mesh}=a.hoist;
  colors.add(mesh.geometry.attributes.color.array.join(','));
  assert.equal(mesh.material.fog,true);assert.ok(mesh.material.depthTest);
  assert.equal(enemy.hoist,undefined);
  lowerFlag(n);
 }
 assert.equal(colors.size,5);
 const {mesh,foot,block,cuts}=a.hoist,g=mesh.geometry;
 assert.ok(g.attributes.position.count<=100);
 assert.equal(g.attributes.position.array.every(Number.isFinite),true);
 for(let i=0;i<cuts.length;i++)if(cuts[i].u===0){
  const p=new T.Vector3().fromBufferAttribute(g.attributes.position,i);
  const z=foot[2]+(block[2]-foot[2])*(p.y-foot[1])/(block[1]-foot[1]);
  assert.ok(Math.abs(p.z-z)<1e-5&&Math.abs(p.x-foot[0])<1e-5);
 }
 hoist(c,'wake');n.time+=5;
 const tip=cuts.findIndex(p=>p.u===1);
 for(const d of [-1,1]){
  a.runningRig={flagX:0,flagZ:7*d};
  updateSignalHoists(view,9+d);
  assert.ok((g.attributes.position.getZ(tip)-block[2])*d>2);
  assert.equal(a.hoist.mesh.geometry,g);
 }
 b.model.visible=false;view.eye={ship:a,observing:true};updateSignalHoists(view,11);
 assert.ok(!a.hoist.frame.visible&&!b.hoist.frame.visible);
 b.model.visible=true;view.eye=null;updateSignalHoists(view,11.2);
 assert.ok(a.hoist.frame.visible&&b.hoist.frame.visible);
 view.eye={ship:a,observing:true};
 lowerFlag(n);updateSignalHoists(view,11.3);n.time++;updateSignalHoists(view,12.3);
 view.eye=null;updateSignalHoists(view,12.4);
 assert.ok(a.hoist.frame.visible&&!a.hoist.mesh.visible);
 a.v.disabled=true;updateSignalHoists(view,12.5);assert.ok(!a.hoist.frame.visible);
 view.harbor=true;updateSignalHoists(view,12.7);assert.ok(!b.hoist.frame.visible);
 release(view);
});

test('战时按实际收令舰升答旗，复演前后一致，未获指令的友舰和敌舰不参与',()=>{
 const c=newCampaign();sortie(c,'patrol',0);
 const spec={...c.battle.spec,officers:watchSnapshot(c)};
 const w=createBattle(spec),view=makeView(null,w);
 for(const u of w.ships)mount(view,u);
 const [a,b,other,enemy]=view.ships.values();
 updateSignalHoists(view,0);
 assert.equal(order(w,[1],'pennant',{ship:2,tactic:'strike'}),'');
 const wait=w.ships[1].watch.pending.due;
 step(w,wait-4);const before=structuredClone(w);
 updateSignalHoists(view,w.time);
 assert.deepEqual(w,before);
 assert.equal(a.hoist.code,'strike');assert.equal(a.hoist.lift,1);
 assert.ok(b.hoist.lift>0&&b.hoist.lift<1);
 assert.equal(other.hoist.lift,0);assert.equal(enemy.hoist,undefined);
 const replayed=replay(spec,w.commands,w.tick),copy=makeView(null,replayed);
 for(const u of replayed.ships)mount(copy,u);
 updateSignalHoists(copy,replayed.time);
 assert.equal(copy.ships.get(2).hoist.lift,b.hoist.lift);
 step(w,4);updateSignalHoists(view,w.time);
 assert.equal(b.v.officerLog.orders,1);assert.equal(b.hoist.lift,1);
 step(w,21);updateSignalHoists(view,w.time);
 step(w,18);updateSignalHoists(view,w.time);
 assert.ok(!a.hoist.mesh.visible&&!b.hoist.mesh.visible);
 release(view);release(copy);
});

// Render-independent checks on the 3D signal itself. The labels and final
// exposure still need to be inspected in the desktop build.
function inspect(ship,camera,minWidth=21){
 const {model,hoist:{mesh,frame,cuts}}=ship;
 model.updateMatrixWorld(true);
 const pos=mesh.geometry.attributes.position;
 const vertices=cuts.map((_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld));
 const screen=vertices.map(p=>p.clone().project(camera));
 const x=screen.map(p=>(1+p.x)*640),y=screen.map(p=>(1-p.y)*360);
 assert.ok(Math.min(...x)>0&&Math.max(...x)<1280&&Math.min(...y)>0&&Math.max(...y)<720);
 const width=Math.max(...x)-Math.min(...x),height=Math.max(...y)-Math.min(...y);
 assert.ok(width>minWidth&&height>12,ship.v.type+' '+width+' × '+height);
 // Test the four sewn panels against the actual sails, house pennants,
 // hull and fittings. A flag hidden behind a mast still projects on screen.
 const hull=model.children.filter(m=>m!==frame);
 const ray=new T.Raycaster();
 for(let dye=0;dye<4;dye++){
  const p=new T.Vector3();let n=0;
  for(const [i,cut] of cuts.entries())if(cut.dye===dye){p.add(vertices[i]);n++}
  const d=p.multiplyScalar(1/n).sub(camera.position);
  ray.far=d.length()-.025;ray.set(camera.position,d.normalize());
  assert.equal(ray.intersectObjects(hull,true).length,0,ship.v.type+' 第 '+dye+' 片被遮住');
 }
}

function aftCamera(v){
 const h=v.lead.h,d=startRange(v.info[0].length),pitch=seaPitch(d),yaw=h+Math.PI+QUARTER;
 const camera=new T.PerspectiveCamera(38,1280/720,.18,15000);
 const center=new T.Vector3(Math.cos(h)*14,4,Math.sin(h)*14);
 camera.position.set(d*Math.cos(yaw)*Math.cos(pitch),d*Math.sin(pitch),d*Math.sin(yaw)*Math.cos(pitch)).add(center);
 camera.lookAt(center);camera.updateMatrixWorld(true);
 return camera;
}
test('横风张侧帆和迎风调前帆时，三角小旗在低配实船上露出，升旗不被帆桁遮住',()=>{
 for(const type of ['kite','swift']){
  const {v,n,flag,tick,view}=sailRelay(type);
  tick(1);
  const scene=makeView(n);scene.quality=0;
  const ship=mount(scene,flag.v,true,0);
  ship.model.rotation.y=-v.lead.h;
  updateSignalHoists(scene,n.time);
  assert.equal(ship.hoist.code,'canvas');
  inspect(ship,aftCamera(v),16);
  release(scene);release(view);
 }
});

test('四种真实首航旗舰和梅芙原地换阵，1280×720 默认俯视方旗和回旗均在屏内且露出四块旗面',()=>{
 for(const lead of ['kite','swift','freight','winch']){
  const c=startCareer({lead}),v=new Convoy(c),{n}=v;
  n.collected=[0];c.firstRun.v=1;assert.ok(hailSalvors(c));assert.ok(takeOnPartner(c));
  assert.equal(hoist(c,'custom'),'');n.time=6;
  const camera=aftCamera(v);
  const view=makeView(n);view.quality=0;
  for(const [i,p] of n.fleet.entries()){
   const ship=mount(view,{...c.ships.find(s=>s.id===p.id),...p},true,i?2:0);
   ship.model.position.set(p.x-v.lead.x,0,p.z-v.lead.z);
   ship.model.rotation.y=-p.h;
  }
  const before=structuredClone(c);
  updateSignalHoists(view,6);assert.deepEqual(c,before);
  for(const s of view.ships.values())inspect(s,camera);
  release(view);
 }
});

test('无原旗杆、活动双体船和高桅均有固定升旗索，低配不生成额外贴图',()=>{
 for(const type of ['ray','diver','dock','leviathan','auger','clock']){
  assert.ok(TYPES.includes(type));
  const n={underway:true,time:2,fleet:[{id:1},{id:2}],signal:{at:0,form:'screen',replies:[3]}};
  const view=makeView(n),s=mount(view,vessel(type,1),true);
  const flags=s.model.userData.flags.slice();
  updateSignalHoists(view,2);
  const r=s.hoist;
  assert.equal(r.frame.children.length,2);assert.equal(r.mesh.material.map,null);
  assert.ok(r.block[1]>r.foot[1]+r.width);
  assert.equal(r.mesh.geometry.attributes.position.array.every(Number.isFinite),true);
  assert.deepEqual(s.model.userData.flags,flags);
  if(type==='dock')assert.ok(flags.some(f=>f.parent===r.frame.parent));
  else assert.equal(r.frame.parent,s.model);
  if(type==='diver'){
   s.v.deployment=.7;updateSignalHoists(view,2.1);assert.ok(!r.frame.visible);
  }
  release(view);
 }
});
