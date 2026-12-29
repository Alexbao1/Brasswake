import {cruisePorcelain,regionalCraft} from './porcelain.js';
import {relayStream} from './meridian.js';
import {relayRock} from '../game/world/meridian.js';
import {beyondArena,mainlandOutside} from '../game/battleHorizon.js';
import {Group} from 'three';
import {smooth} from '../math.js';
import {islandReach,portAppearance,portGlows,mistSkin} from './landfall.js';
import {buildReef} from './coast.js';
import {streamShoals} from './shoalMarks.js';
import {Forge,WOOD,GOLD,CORD,PLANK,LAMP,IRON,CLOTH} from './forge.js';
import {shores,islets,globalPoint} from '../game/archipelago.js';
import {headland,terrainStages,smallIsland} from './headlands.js';
import {harborLife} from './harborLife.js';
import {freightCase,packingCase,cask} from './harbourWorks.js';
import {townStages,dockStages,skyline,dockOutline} from './towns.js';

function retire(root){
 const geometry=new Set();
 root.traverse(v=>{if(v.geometry)geometry.add(v.geometry)});
 root.userData.releaseHaze?.();
 root.removeFromParent();
 for(const g of geometry)g.dispose();
}
function coastInstance(material,land){
 const root=new Group();
 root.name='Harbour '+land.port;
 root.position.set(land.x,0,land.z);
 root.rotation.y=-land.yaw;
 const horizon=new Forge('profile'+land.port,2);
 headland(horizon,land,true);
 const stone=mistSkin(material),city=mistSkin(material),lights=portGlows(land);
 const silhouette=horizon.mesh(stone,false);
 const farTown=new Forge('profile'+land.port,2);
 skyline(farTown,land);
 const houses=farTown.mesh(city,false);
 houses.name='Distant roofs';
 root.userData.releaseHaze=()=>{
  if(stone!==material)stone.dispose();
  if(city!==material)city.dispose();
  lights.material.dispose();
 };
 silhouette.name='Distant headland';
 const deck=new Forge('jetty'+land.port,2);
 dockOutline(deck,land);
 const plain=deck.mesh(city,false);
 plain.name='Distant jetty';
 root.add(silhouette,houses,plain,lights);
 let lighter;
 const shore=new Group(),port=new Group();
 shore.name='Town';port.name='Inner basin';
 shore.visible=port.visible=false;root.add(shore,port);
 // Only completed meshes are shown. The outline remains under the
 // crosshairs if a player changes view in the middle of construction.
 let ready=0,ground=true;
 function* build(){
  let b=new Forge('terrain'+land.port,1);
  yield* terrainStages(b,land);
  ground=false;yield;
  const coast=b.mesh(material,true);
  shore.add(coast);yield;
  b=new Forge('district'+land.port,1);
  yield* townStages(b,land);
  yield;
  shore.add(b.mesh(material,true));ready=1;
  b=null;yield;
  b=new Forge('quay'+land.port,1);
  yield* dockStages(b,land);
  yield;
  port.add(b.mesh(material,true));b=null;yield;
  lighter=regionalCraft(material,land);port.add(lighter);yield;
  harborLife(port,land,material);
  ready=2;
 }
 const model=build();
 let town=false,landing=false;
 return {
  root,
  update(t,d,ship,quality,deadline,range,weather,observer){
   const stage=portAppearance(land,observer,weather);
   lights.userData.show(stage);
   if(stone&&stone!==material)stone.opacity=stage.shore;
   if(city&&city!==material)city.opacity=stage.town;
   const target=d<(quality===0?708:842)?2:d<1600?1:0;
   // Pair the short terrain row strips, but keep the large mesh uploads,
   // town and dock stages individually interruptible at their yield points.
   for(let i=0;ready<target&&i<6&&(i===1&&ground||performance.now()<deadline);i++)model.next();
   // Hysteresis prevents flickering between representations in a turn.
   town=ready>0&&stage.town>=.999&&d<(town?1880:1620);
   landing=town&&ready>1&&d<(landing?920:quality===0?708:842);
   silhouette.visible=!town&&stage.shore>.001;
   houses.visible=!town&&stage.town>.001;
   shore.visible=town;
   plain.visible=!landing&&stage.town>.001;
   port.visible=landing;
   if(landing){
    lighter.userData.watch?.(t);
    port.userData.animate(t,true,ship,quality,d<(quality===0?322:536));
   }
   return ready>=target;
  }
 };
}
function rockInstance(material,land){
 const haze=mistSkin(material);
 const root=new Group(),small=smallIsland(haze,land,true);
 root.userData.releaseHaze=()=>{if(haze!==material)haze.dispose()};
 root.name='Reef '+land.id;root.add(small);
 let detail;
 return {
  root,
  update(t,d,ship,quality,deadline,range,weather){
   const margin=islandReach(weather)-(range-land.r);
   if(haze&&haze!==material)haze.opacity=smooth(margin/(islandReach(weather)*.23));
   if(!detail&&d<1020&&performance.now()<deadline){
    detail=smallIsland(material,land);
    root.add(detail);
   }
   if(detail){
    detail.visible=d<(detail.visible?1270:1020);
    small.visible=!detail.visible;
   }
   if(land.beacon)(small.visible?small:detail).userData.watchLight(t,range,weather);
   return !!detail||d>=1020;
  }
 };
}

// A low helmsman's eye can see land well outside the old top-down circle.
// The 32× chart uses world metres here but every terrain and pier is built
// around its own origin, keeping local precision even on the eastern cape.
export function cruiseIslands(material,arena=null){
 const group=new Group(),ready=new Map(),regions=[...shores,...islets].filter(land=>
  !arena||beyondArena(land,arena)&&(!land.quay||land.parts.every(p=>
   beyondArena({...globalPoint(land,p.x,p.z),r:p.r},arena))));
 const mainland=!arena||mainlandOutside(arena);
 const cliffs=cruisePorcelain();group.add(cliffs);
 const relay=(!arena||beyondArena(relayRock,arena))&&relayStream(group,cliffs.userData.surface);
 const shoals=!arena&&streamShoals(group,material);
 let opening=0;
 group.userData.stream=(at,distance,aspect,t=0,context={})=>{
  const quality=context.quality??1,yaw=context.yaw??0,pitch=context.pitch??.8;
  const start=performance.now(),budget=quality===0?3.1:4.35;
  // The view may briefly orbit a convoy or pan through a port. This
  // changes projection, not what a lookout at the rail can distinguish.
  const observer=context.observer??at;
  if(shoals)shoals(observer,t,context);
  const length=Math.cos(pitch)*distance;
  const eyeX=at.x+Math.cos(yaw)*length,eyeZ=at.z+Math.sin(yaw)*length;
  const eyeY=(at.y||0)+Math.sin(pitch)*distance;
  const reach=islandReach(context.weather);
  let next=null,best=Infinity,atPort=false;
  for(const land of regions){
   const radius=land.quay?472:land.r;
   const range=Math.hypot(observer.x-land.x,observer.z-land.z)-radius;
   const item=ready.get(land);
   if(range>reach){
    if(item&&range>Math.max(reach+860,3700)){
     retire(item.root);ready.delete(land);
    }else if(item)item.root.visible=false;
   }else if(item){
    item.root.visible=true;
    if(land.quay)atPort=true;
   }else{
    // Prefer the berth or lamp under the bow to a remote, unlit reef.
    const rank=land.quay&&land.port===context.port?-Infinity:
     land.beacon&&range+radius<(context.weather==='mist'?675:1700)?range-1700:range;
    if(rank<best){next=land;best=rank}
   }
  }
  if(next){
   const item=next.quay?coastInstance(material,next):rockInstance(material,next);
   group.add(item.root);ready.set(next,item);
  }
  // The first outline (including the flashing lantern) has its own frame.
  // In later frames both scene builders spend the same time allowance.
  // Completed meshes keep animating even when no new detail fits.
  const deadline=next?0:start+budget;
  // Until the first bank is on screen give the horizon first pick every
  // third frame. Otherwise the near port can consume every available slice.
  const early=mainland&&atPort&&!next&&cliffs.visible&&!cliffs.children.length&&opening++%3===0;
  let coastReady=early&&cliffs.userData.visibility(observer,context.weather,deadline);
  let settled=!next;
  for(const [land,item] of ready){
   if(!item.root.visible)continue;
   const target=land.quay||land;
   const d=context.observer?Math.hypot(observer.x-target.x,observer.z-target.z):
    Math.hypot(eyeX-target.x,eyeZ-target.z,eyeY);
   const ship=context.ship;
   const here=(ship?.moored||ship?.handling!=null)&&land.quay&&Math.hypot(ship.x-target.x,ship.z-target.z)<180;
   // A full fleet can push the port overview past the sailing LOD cutoff.
   // Keep the actual piles and lines under the selected hull in this port.
   const lod=here&&ship.moored&&context.port===land.port?Math.min(d,600):d;
   const done=item.update(t,lod,here?ship:null,quality,deadline,Math.hypot(observer.x-land.x,observer.z-land.z),context.weather,observer);
   if(!done)settled=false;
  }
  if(!early)coastReady=!mainland||cliffs.userData.visibility(observer,context.weather,deadline);
  if(relay&&!relay(observer,context.weather,deadline))settled=false;
  // The shader measures distance after modelMatrix, the streamer uses chart coordinates.
  if(arena)cliffs.material?.uniforms.observerXZ.value.set(observer.x-arena.x,observer.z-arena.z);
  // Ready means that the primary geometry at this distance is complete.
  // Animation and the optional wet rocks continue on subsequent calls.
  return settled&&coastReady;
 };
 return group;
}
// Only a local translation separates measured encounters from chart coordinates.
// The collision reefs are authoritative inside the battlefield. Everything
// beyond it comes from the same chart and uses the same lookout as the voyage.
export function engagementCoast(material,w){
 const group=new Group(),origin=w.skyOrigin,ref=w.atSea;
 const arena={x:origin.x-ref.x,z:origin.z-ref.z,bound:w.bound};
 const coast=cruiseIslands(material,arena);
 coast.position.set(-arena.x,0,-arena.z);group.add(coast);
 if(w.reefs.length){
  const b=new Forge(w.map+'terrain');
  w.reefs.forEach((r,i)=>buildReef(b,r,i));
  group.add(b.mesh(material,false));
 }
 const center={x:0,y:0,z:0},observer={x:0,z:0};
 group.userData.stream=(at,distance,aspect,t,context)=>{
  const flag=w.ships.find(u=>u.id===w.flag)??ref;
  observer.x=flag.x+arena.x;observer.z=flag.z+arena.z;
  center.x=at.x+arena.x;center.y=at.y;center.z=at.z+arena.z;
  return coast.userData.stream(center,distance,aspect,origin.time+t,{...context,observer});
 };
 return group;
}

export function cargoRaft(material,point){
 const b=new Forge(91,2),deck=1.846;
 for(let i=-3;i<=3;i++)b.box(0,1.1,i*2.28,21,1.46,2.08,0xa46b38,PLANK);
 for(const side of [-1,1]){
  b.box(side*8.19,.16,0,2.1,1.372,15.283,0x59392b,WOOD);
  b.box(side*9.07,1.133,0,.291,1.696,16.07,0xe8c185,CORD);
  for(let i=-1;i<=1;i++){
   const z=i*4.81;
   packingCase(b,side*5.27,deck,z,3.37,0xae6330,true);
   if(i*side===1)cask(b,side*5.27,deck+3.38,z,2.242);
  }
  b.box(0,1.789,side*7.554,21.273,.584,.438,0x453126,WOOD);
  b.cyl(side*9,2.31,side*7.34,.331,1.473,0x41353b,IRON,6);
 }
 packingCase(b,0,deck,0,3.917,0xbd7249,true);
 b.cyl(8,7.32,6,.334,14.4,0x6b4b2b,WOOD,7);
 b.tri([8,14.51,6],[8,11.6,6],[14.3,13.7,6.7],0xffc441,CLOTH);
 b.cyl(8,14.65,6,.571,1.112,0xffbb47,LAMP,7);
 b.cyl(8,15.44,6,.711,.622,0x4d4140,IRON,7,.119);
 b.line([8,13.9,6],[9,2.1,-6],.114,0x79614f,CORD);
 b.line([8,10.28,6],[0,11.2,0],.201,0xa77748,WOOD);
 b.line([8,14.1,6],[0,11.2,0],.083,0xeeb459,CORD);
 b.tube([-.41,11.2,0],[.41,11.2,0],.524,0xda9642,GOLD,7);
 const mesh=b.mesh(material,false);mesh.position.set(point.x,0,point.z);
 mesh.name='Drifting freight';mesh.userData.raftId=point.id;
 const load=freightCase(material);load.position.set(0,deck+3.917,0);
 mesh.add(load);return mesh;
}
