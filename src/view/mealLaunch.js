// The long row out has already happened when the watch takes the painter.
// Everything here is a pose at the saved progress, in flagship-relative metres.
import {Vector3} from 'three';
import {TAU,coords,xy,lerp} from '../math.js';
import {mealSite} from '../game/mealSite.js';
import {open} from '../game/pilotage.js';
import {viewBank} from '../game/battery.js';
import {stations} from '../game/stations.js';
import {loft} from '../game/lofts.js';
import {frameOf,marineFrame,gunMounts} from '../game/structure.js';
import {Forge,CLOTH,CORD,IRON,GOLD,WOOD} from './forge.js';
import {cask} from './harbourWorks.js';
import {salvageLaunch} from './workingCraft.js';
import {heavingBall} from './launchGear.js';
import {phase,workingSide,interpolate} from './haulPath.js';

const hemp=0xffd490,red=0xcd4924,oak=0x8a502b,brass=0xe4a145,iron=0x2c4047;
const bed=2.04,eye=2.37,reach=2.86,head=5.05,seat=1.31,home=.56;
const point=(mesh,x,y,z)=>new Vector3(x,y,z).applyQuaternion(mesh.quaternion).add(mesh.position);

function supper(mat){
 const b=new Forge('provisions',1);
 cask(b,0,0,0,1.66);
 // A lashed red cloth lid and a three-legged strop, visible from above.
 b.cyl(0,1.576,0,.594,.254,red,CLOTH,10,.543);
 b.cyl(0,1.521,0,.608,.067,hemp,CORD,10);
 b.cyl(0,1.714,0,.276,.062,brass,GOLD,9);
 for(let i=0;i<3;i++){
  const x=Math.cos(i*TAU/3),z=Math.sin(i*TAU/3);
  b.pipe([[0,.05,0],[x*.58,.054,z*.58],[x*.634,1.703,z*.634],[0,eye,0]],.061,hemp,CORD,5);
 }
 b.oval(0,eye,0,.142,.163,.142,iron,IRON,6,4);
 const m=b.mesh(mat);m.name='Meal sling';return m;
}

// A removable rail davit. The block and the bucket swing on the same arc.
function davit(mat){
 const b=new Forge('meal davit',1);
 b.cyl(0,1.87,0,.168,5.45,oak,WOOD,7,.129);
 for(const y of [.13,.72,2.34,4.27])b.cyl(0,y,0,.223,.18,brass,GOLD,7);
 b.tube([0,4.37,0],[reach,head,0],.18,oak,WOOD,7,.133);
 b.tube([0,2.34,0],[reach-.22,head-.01,0],.104,oak,WOOD,6);
 b.line([-.21,.7,0],[-.2,4.54,0],.063,hemp);
 b.line([-.2,4.54,0],[reach,head+.186,0],.063,hemp);
 b.tube([reach,head,-.17],[reach,head,.17],.245,brass,GOLD,8);
 b.tube([reach,head,-.22],[reach,head,.22],.11,iron,IRON,7);
 const m=b.mesh(mat);m.name='Provision davit';return m;
}

// Catch the load on a folding stage outside the rail. The deck behind
// it may be occupied by a line locker, a gallery gun or an organic fin.
function stage(mat){
 const b=new Forge('landing stage',1);
 for(const sign of [-1,1]){
  const end=[reach+.73,seat-.18,sign*.6];
  b.line([0,-.38,0],end,.097,iron,IRON);
  b.line([0,seat-.18,0],end,.117,oak,WOOD);
  b.box(reach,seat+.041,sign*.826,1.74,.15,.093,brass,GOLD);
 }
 for(let i=-2;i<=2;i++)b.box(reach+i*.35,seat-.071,0,.338,.142,1.7,oak,WOOD);
 const m=b.mesh(mat);m.name='Provision stage';return m;
}

function berth(n,info){
 const ship=n.fleet[0],s=info[0],near=workingSide(ship,mealSite);
 const form=frameOf(s.frame),body=form==='classic'?stations(s):form==='living'?marineFrame(s):loft(s);
 // Keep the hoist abaft the paddle shroud's projecting fairwater.
 const quarter=s.drive==='paddle'?-.332:-.245;
 let best;
 for(const side of [near,-near]){
  const ports=gunMounts(viewBank(s,side));
  for(const at of [quarter,-.177,-.303,.17,.237]){
   const f=at*s.length;
   // Classic rails, organic harnesses and twin pontoons do not share a
   // nominal half-beam. Use the same stations as their rendered sides.
   const [,y,r]=form==='classic'?[f,body.sheer(at),body.beam(at)*.9]:
    form==='living'?[f,body.skin(at,.94)[1],body.radius(at)+.2]:body.rim(at,1,body.base);
   let edge=Math.max(r,s.beam*.5),cost=(side===near?0:12)+Math.abs(at-quarter)*6;
   if(at>0&&side>0)cost+=5; // give the anchor chain room
   for(const g of ports){
    const dx=Math.abs(g.x-f);
    if(dx<7.5)edge=Math.max(edge,g.lateral);
    if(dx<1.4)cost+=1.4-dx;
   }
   const across=side*(edge+3.44),mid=xy(ship,f-bed,across);
   if(!open(mid,6.3))cost+=500;
   for(let i=1;i<n.fleet.length;i++){
    const t=info[i];if(!t)continue;
    const q=coords(n.fleet[i],mid);
    const gap=Math.hypot(Math.max(0,Math.abs(q.f)-t.length*.5),q.r)-t.beam*.6;
    cost+=40*Math.max(0,7-gap);
   }
   if(!best||cost<best.cost)best={f,side,across,r:side*(r-.32),y,cost};
  }
 }
 return best;
}

export function passMeal(deck,n,info,p){
 if(!deck.work){deck.work=n.job;deck.plan=berth(n,info)}
 const {f,side,across,r,y}=deck.plan,ship=n.fleet[0],flag=deck.flagPose;
 // Oars shipped along the rails. Only take up the painter and push off,
 // never traverse the chart distance during the seven-second handover.
 const loose=1-phase(p,0,.28)+phase(p,.88,1);
 const a=f-bed-.76*loose,b=across+side*.83*loose;
 const sea=xy(ship,a,b),skiff=deck.part('skiff',salvageLaunch);
 const ride=deck.sea?.ride(deck.boatPose??={},sea.x,sea.z,ship.h,9.34,3.34);
 skiff.visible=true;skiff.position.set(sea.x-ship.x,ride?.y??0,sea.z-ship.z);
 skiff.rotation.set(ride?.roll??0,-ship.h,ride?.pitch??0,'YXZ');
 for(const oar of skiff.children){
  const sign=Math.sign(oar.position.z);
  oar.rotation.set(sign*.041,-sign*1.49,0,'YXZ');
 }

 const lift=phase(p,.5,.768),swing=phase(p,.739,.877),land=phase(p,.869,.958);
 const arm=deck.part('mealArm',davit);
 arm.visible=true;arm.rotation.set(flag?.roll??0,-ship.h,flag?.pitch??0,'YXZ');
 arm.position.set(f-1.06,y,r).applyQuaternion(arm.quaternion);
 const tray=deck.part('mealTray',stage);
 tray.visible=true;tray.position.copy(arm.position);
 tray.quaternion.copy(arm.quaternion);tray.rotateY(-side*home);
 const fair=point(tray,reach+.65,seat-.18,side*.6),bow=point(skiff,3.74,1.386,0);
 const takeIn=phase(p,.878,.972);
 deck.rig.run(fair,interpolate(bow,fair,takeIn),(.36+.65*loose)*(1-takeIn),.083,hemp,8);
 arm.rotateY(-side*lerp(1.19,home,swing));
 const block=point(arm,reach,head,0),shelf=point(arm,reach,seat,0);
 const barrel=deck.part('mealBarrel',supper);
 barrel.visible=true;
 barrel.position.copy(point(skiff,bed,1.374,0)).lerp(shelf,lift);
 barrel.position.y+=.77*lift*(1-land);
 const sway=.075*Math.sin(16*p)*lift*(1-land);
 barrel.rotation.set(lerp(ride?.roll??0,0,lift)+(flag?.roll??0)*land+sway,-ship.h,
  (ride?.pitch??0)*(1-lift)+(flag?.pitch??0)*land,'YXZ');
 const hook=point(barrel,0,eye,0),cast=phase(p,.063,.369);
 const end=interpolate(block,hook,cast*(1-phase(p,.958,1)));
 deck.rig.run(block,end,.76*cast*(1-phase(p,.374,.5)),.096,hemp,10);
 if(cast>0&&cast<1){
  const weight=deck.part('mealWeight',heavingBall);
  weight.visible=true;weight.position.copy(end);
 }
}
