import * as T from 'three';
import {stats,vessel} from '../src/game/hulls.js';
import {bowSeat,bowTip} from '../src/game/bow.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';

const args=process.argv.slice(2),mat=new T.MeshBasicMaterial({side:T.DoubleSide});
let count=0,bad=0;
for(const type of args.includes('manta')?['manta']:args.includes('lance')?['lance']:['manta','lance']){
 const v=vessel(type,1),s=stats(v),model=makeShip(v,mat,args.includes('--fine')?0:1);
 const group=model.userData.mechanics.find(p=>p.action.type==='chaser');
 if(!group){console.error('Missing mount',type);continue}
 const casings=model.userData.main;
 const targets=[casings];
 const TUBE=args.includes('--tube');
 for(const i of type==='manta'?[0,1]:[0]){
  const seat=bowSeat(s,i);
  const r=seat.radius;
  for(const a of [-1,-.75,-.33,0,.33,.75,1])for(const pitch of seat.twin?[-.04,.081]:[-.009,.031]){
   const yaw=seat.arc*a;
   const [x,y,z]=seat.pivot;
   const p=new T.Vector3(x,y,z),q=new T.Vector3(...bowTip(seat,yaw,pitch));
   const dir=q.clone().sub(p).normalize();
   const e=new T.Vector3(-Math.sin(yaw),0,Math.cos(yaw));
   const up=dir.clone().cross(e);
   const gun=model.userData.mechanics.find(d=>d.action.type==='chaser'&&d.action.index===i);
   v.x=0;v.chase={age:seat.delay,guns:[{yaw,pitch},{yaw,pitch}]};
   updateMachines({v,model},0,0);model.updateMatrixWorld(true);
   const meshTip=gun.mesh.localToWorld(new T.Vector3(seat.length,0,0));
   if(meshTip.distanceTo(q)>.00001)throw Error('Gun and projectile disagree');
   let earliest;
   for(let j=-1;j<(TUBE?12:0);j++){
    const rad=j<0?0:.926*r,b=j*Math.PI/6;
    const from=p.clone().addScaledVector(e,Math.cos(b)*rad).addScaledVector(up,Math.sin(b)*rad);
    const ray=new T.Raycaster(from,dir,seat.length*.169,j<0?seat.length+34:seat.length);
    const [hit]=ray.intersectObjects(targets);
    count++;
    if(!hit)continue;
    bad++;
    if(!earliest||hit.distance<earliest.distance)earliest={...hit,j};
   }
   if(earliest){
    const p=earliest.point.toArray().map(x=>x.toFixed(2));
    console.log(type,i,'bearing',a,pitch,'ray',earliest.j,'hit',p.join(', '),earliest.object.geometry.attributes.kind.getX(earliest.face.a));
   }
  }
 }
}
console.log(bad,'blocked of',count);
if(bad&&args.includes('--strict'))process.exitCode=1;
