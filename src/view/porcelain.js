import * as T from 'three';
import {coasts,passageAt,coastClearance} from '../game/world/coasts.js';
import {headmarks,reliefBanks} from '../game/world/cliffRelief.js';
import {builtShore} from './meridian.js';
import {liftLightRange} from '../game/world/story.js';
import {coastStone,followLight} from './coastStone.js';
import {ancientWork} from './oldLocks.js';
import {waveCut} from './waveCut.js';
import {foldBanks,drawBanks,bankPages} from './coastBanks.js';

export {regionalCraft} from './strandCraft.js';

const workRange=(site,reach)=>site.id==='window'?reach+1200:site.id==='lift'?liftLightRange+500:5100;

// The survey tools need a single, complete, ray-castable atlas, including
// unvisited coasts. At sea use cruisePorcelain below, never this eager pass.
export function porcelain(){
 const build=foldBanks(reliefBanks);
 let step;
 do{step=build.next()}while(!step.done);
 const terrain=step.value,material=coastStone();
 terrain.g.setIndex(new T.BufferAttribute(terrain.all.slice(),1).setUsage(T.DynamicDrawUsage));
 const mesh=new T.Mesh(terrain.g,material);
 mesh.name='断瓷海 · 三条旧潮线';mesh.frustumCulled=false;mesh.renderOrder=-5;
 followLight(mesh);
 const works=headmarks.map(site=>{
  const bank=terrain.profiles.find(bank=>bank.sections.some(s=>s.mark===site));
  return ancientWork(site,material,bank);
 });
 mesh.add(...works);
 const masonry=reliefBanks.map(({bank},i)=>({bank:coasts[bank],profile:terrain.profiles[i]}))
  .filter(row=>row.bank.form);
 const shore=waveCut(mesh,terrain.profiles);
 // The index is refreshed at most once per km. Leave room for camera
 // changes, even when driving into a bank of fog at maximum time scale.
 let lastX=Infinity,lastZ=Infinity,lastReach=0;
 mesh.userData.visibility=(p,w)=>{
  const reach=passageAt(p,0,w).visibility;
  material.uniforms.reach.value=reach;
  material.uniforms.observerXZ.value.set(p.x,p.z);
  headmarks.forEach((site,i)=>{
   const radius=workRange(site,reach);
   works[i].visible=(p.x-site.x)**2+(p.z-site.z)**2<radius*radius;
   if(site.id==='lift')works[i].userData.weather=w;
  });
  if(lastReach===reach&&Math.hypot(p.x-lastX,p.z-lastZ)<1000)return shore(p);
  lastReach=reach;lastX=p.x;lastZ=p.z;
  mesh.visible=coastClearance(p)<reach+2200;
  for(const row of masonry){
   if(mesh.visible&&approach(row.bank.points,p)<reach+2200){
    if(!row.work){row.work=builtShore(row.bank,row.profile,material);mesh.add(row.work)}
   }else if(row.work){remove(row.work);row.work=null}
  }
  drawBanks(terrain.g,[terrain],p,mesh.visible?reach:0);
  shore(p);
 };
 return mesh;
}

// Use the survey edges themselves for admission. A bounding rectangle for
// the northern arc would also include most of the empty sea in its centre.
function approach(points,p){
 let squared=Infinity;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[j],b=points[i],x=p.x-a.x,z=p.z-a.z;
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,(dx*x+dz*z)/(dx*dx+dz*dz||1)));
  squared=Math.min(squared,(x-dx*t)**2+(z-dz*t)**2);
 }
 return Math.sqrt(squared);
}

function remove(obj){
 obj.removeFromParent();
 obj.userData.releaseLights?.();
 obj.traverse(o=>o.geometry?.dispose());
}

// waveCut seeds its rock beds by the original loop number. Leave preceding
// slots empty instead of renumbering them when a ship comes from the east.
const empty={sections:[]};
function shelves(root,row){
 const group=new T.Group();
 group.name='Wet shelves';group.material=root.material;
 const profiles=Array(row.id).fill(empty);
 profiles.push(row.profile);
 root.add(group);
 return {group,update:waveCut(group,profiles)};
}

function release(row){
 row.free();row.free=row.profile=null;
 if(row.work){remove(row.work);row.work=null}
 if(row.rocks){remove(row.rocks.group);row.rocks=null}
 for(const mark of row.marks)if(mark.mesh){remove(mark.mesh);mark.mesh=null}
}

// Keep one CPU copy of the deterministic 256² stone texture. The template
// never enters a scene. Each voyage owns its uniforms and disposable texture
// handle, so changing landscapes cannot keep a previous renderer alive.
let stoneTemplate;
function voyageStone(){
 stoneTemplate??=coastStone();
 const material=stoneTemplate.clone();
 material.addEventListener('dispose',()=>material.uniforms.strata.value.dispose());
 return material;
}

export function cruisePorcelain(){
 const root=new T.Group(),pages=bankPages(root);
 root.userData.surface=()=>root.material??=voyageStone();
 root.name='断瓷海 · 岸线';root.visible=false;
 const rows=reliefBanks.map((data,id)=>({
  data,id,marks:headmarks.filter(site=>site.bank===data.bank).map(site=>({site}))
 }));
 let lastX=Infinity,lastZ=Infinity,lastReach=0,near=[],wanted=[],pending,shoreTurn=0;
 root.userData.visibility=(p,w,deadline=Infinity)=>{
  const reach=passageAt(p,0,w).visibility;
  root.material?.uniforms.observerXZ.value.set(p.x,p.z);
  let dirty=reach!==lastReach||(p.x-lastX)**2+(p.z-lastZ)**2>=900**2;
  if(dirty){
   lastReach=reach;lastX=p.x;lastZ=p.z;
   for(const row of rows)row.range=approach(row.data.points,p);
   rows.sort((a,b)=>a.range-b.range);
   wanted=rows.filter(row=>row.range<reach+2200);
   near=wanted.filter(row=>row.range<3900);
   root.visible=wanted.length>0;
   let kept=0;
   for(const row of rows){
    if(!row.profile)continue;
    if(row.rocks&&row.range>=3900){remove(row.rocks.group);row.rocks=null}
    // Retain at most two spare rings for a turn along the visibility edge.
    if(row.range>=reach+2200&&(row.range>=reach+5100||++kept>2))release(row);
   }
   if(pending&&!wanted.includes(pending.row))pending=null;
   if(root.material)root.material.uniforms.reach.value=reach;
  }
  if(!root.visible){
   if(dirty)pages.draw(p,0);
   return true;
  }
  // A close save or a jump directly to an observation site must not give
  // the lookout a blank wall. Ordinary travel has 2.2 km of look-ahead.
  const urgent=wanted.find(row=>!row.profile&&row.marks.some(({site})=>
   (p.x-site.x)**2+(p.z-site.z)**2<7600**2))||
   wanted.find(row=>!row.profile&&row.range<2700);
  if(!root.material){
   if(!urgent&&performance.now()>=deadline)return false;
   root.userData.surface();
   root.material.uniforms.observerXZ.value.set(p.x,p.z);
   root.material.uniforms.reach.value=reach;
   if(!urgent)return false;
  }
  // Give nearby rocks the first available slice before distant mainland.
  // waveCut already limits itself to one tile. Share this across the banks.
  if(!urgent&&near.length&&performance.now()<deadline){
   const row=near[shoreTurn++%near.length];
   if(row.profile)(row.rocks??=shelves(root,row)).update(p);
  }
  const next=urgent||pending?.row||wanted.find(row=>!row.profile);
  if(next){
   if(pending?.row!==next)pending={row:next,build:foldBanks([next.data])};
   for(let n=0;urgent||(n<8&&performance.now()<deadline);n++){
    const step=pending.build.next();
    if(!step.done)continue;
    next.free=pages.insert(step.value);
    next.profile=step.value.profiles[0];
    pending=null;dirty=true;
    break;
   }
  }
  if(dirty)pages.draw(p,reach);
 // Admit one piece of ironwork at a time. Keep its bank until the next
 // sector is ready; no second silhouette to tear down during a turn.
 let ready=true;
 for(const row of wanted){
  if(!row.profile||row.work||!coasts[row.data.bank].form)continue;
  if(performance.now()>=deadline||!ready){ready=false;break}
  row.work=builtShore(coasts[row.data.bank],row.profile,root.material);
  root.add(row.work);ready=false;
 }
  for(const row of rows)if(row.profile)for(const mark of row.marks){
   const {site}=mark,range=Math.hypot(p.x-site.x,p.z-site.z);
   const radius=workRange(site,reach);
   if(range<radius){
    if(!mark.mesh){
     mark.mesh=ancientWork(site,root.material,row.profile);
     root.add(mark.mesh);
    }
    mark.mesh.visible=true;
    if(site.id==='lift')mark.mesh.userData.weather=w;
   }else if(mark.mesh){
    if(range>radius+1600){remove(mark.mesh);mark.mesh=null}
    else mark.mesh.visible=false;
   }
  }
  return ready&&wanted.every(row=>row.profile);
 };
 return root;
}
