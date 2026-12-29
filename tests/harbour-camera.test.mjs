import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Raycaster,MeshBasicMaterial,DoubleSide,Box3} from 'three';
import {Anchorage} from '../src/ui/harbor.js';
import {cruiseIslands} from '../src/view/archipelago.js';
import {settleHarbour} from './harbour-stream.mjs';
import {localPoint,shores} from '../src/game/archipelago.js';
import {HULLS,vessel} from '../src/game/hulls.js';
import {alongside} from '../src/game/pilotage.js';
import {D,angle} from '../src/math.js';
import {makeShip} from '../src/view/ships.js';
const mat=new MeshBasicMaterial({side:DoubleSide});
const v={center:new Vector3(),islands:cruiseIslands(mat),dockedPort:0};
const a=new Anchorage({view:v,page:'port'});
function harbour(id,type='kite'){
 const land=shores[id],s=HULLS[type],ship={...vessel(type,1),...s,...alongside(id,s),moored:true};
 if(['kite','swift','freight','winch'].includes(type))ship.drivetrain='sail';
 v.dockedPort=id;
 a.item={v:ship,length:s.length,beam:s.beam,model:makeShip(ship,mat,1),s};
 const context={yaw:land.yaw+1.26,pitch:.271,quality:1,port:id,ship};
 settleHarbour(48,i=>v.islands.userData.stream(ship,148,16/9,4+i/60,context));
 v.islands.updateMatrixWorld(true);
 return v.islands.getObjectByName('Harbour '+id);
}
const eye=()=>new Vector3(v.center.x+v.distance*Math.cos(v.yaw)*Math.cos(v.pitch),v.center.y+v.distance*Math.sin(v.pitch),v.center.z+v.distance*Math.sin(v.yaw)*Math.cos(v.pitch));
function place(yaw,pitch=.021,zoom=1,pan=0,instant=true){
 Object.assign(a,{yaw,pitch,zoom,pan});a.place(1/60,instant);
}

test('八港低角环绕时，码头、吊臂与岸上建筑不遮挡旗舰首、中、尾甲板',()=>{
 const ray=new Raycaster();
 for(const land of shores){
  const root=harbour(land.port,land.port%2?'kite':'citadel'),solid=[];
  assert.ok(root.getObjectByName('Inner basin').visible);
  root.traverseVisible(o=>{if(o.isMesh&&!/Gull/.test(o.name))solid.push(o)});
  const {s,v:ship}=a.item;
  for(const [yaw,zoom] of [[-176,1.9],[-145,1],[-121,1.48],[-90,.38],[-90,1],[-90,2.38],[-61,1.48],[-45,1.48],[-31,.67],[-17,1.9],[49,.38],[110,2.38]]){
   place(yaw*D-.074,.021,zoom,-.23);
   const p=eye();
   assert.ok(Math.abs(angle(v.yaw-land.yaw-yaw*D))<1e-8);
   assert.ok(v.pitch>0&&v.pitch<Math.PI/2&&p.y>=4.6-1e-6);
   for(const f of [-.39,0,.39]){
    const t=new Vector3(ship.x+f*s.length*Math.cos(ship.h),Math.max(6.03,s.deck+1.19),ship.z+f*s.length*Math.sin(ship.h));
    const d=t.sub(p);
    ray.far=d.length()-.2;ray.set(p,d.normalize());
    const hit=ray.intersectObjects(solid,false)[0];
    assert.ok(!hit,`港 ${land.port}，水平 ${yaw}°，缩放 ${zoom}，甲板 ${f} 被 ${hit?.object.parent.name} 遮挡`);
   }
  }
 }
});

test('最近缩放从两舷、首尾转到俯视时，眼点留在船模外且不跨过垂直方向',()=>{
 const land=shores[0];
 for(const type of ['swift','freight','kite','winch','regent','citadel','leviathan','ray']){
  harbour(0,type);
  const box=new Box3().setFromObject(a.item.model,true),ship=localPoint(land,a.item.v);
  for(let i=0;i<72;i++)for(let j=0;j<=12;j++){
   const yaw=i*Math.PI/36;
   place(yaw,.021+j*(1.529-.021)/12,.38,-.23);
   const p=eye(),q=localPoint(land,p);
   assert.ok(box.distanceToPoint(new Vector3(q.x-ship.x,p.y,q.z-ship.z))>=3,`${type} @${i},${j}`);
   assert.ok(v.pitch<Math.PI/2&&v.pitch>0&&p.y>=4.6-1e-6);
   assert.ok(Math.abs(angle(v.yaw-land.yaw-yaw-.074))<1e-8);
  }
 }
});

test('港景分帧生成时可预先转身，后台采样完成后与即时采样对齐',()=>{
 const shore=-.8594;
 v.islands=cruiseIslands(mat);
 harbour(3,'citadel');
 place(shore,.021,1.48,-.23);
 const y=eye().y;
 v.islands=cruiseIslands(mat);
 harbour(3,'citadel');
 const islands=v.islands;
 v.islands=null;
 place(shore,.021,1.48,-.23);
 assert.ok(eye().y>26);
 v.islands=islands;
 for(let i=0;i<22;i++)place(1.116,.16,1,0,false);
 place(shore,.021,1.48,-.23);
 assert.ok(Math.abs(eye().y-y)<1e-6);
});

test('越过屋顶后平滑回到水侧低视角，不把避障距离写回滚轮',()=>{
 harbour(0);
 const water=1.116,land=-1.645;
 place(water);const low=eye().y,d=v.distance;
 assert.ok(Math.abs(v.pitch-.076)<1e-7);
 assert.ok(Math.abs(d-a.item.length*1.77)<1e-7);
 place(land);const high=eye().y;
 assert.ok(high>low+3);
 for(let i=0;i<180;i++)place(land,.021,1,0,false);
 assert.ok(Math.abs(eye().y-high)<1e-6);
 place(water,.021,1,0,false);
 assert.ok(eye().y<high&&eye().y>low);
 for(let i=0;i<160;i++)place(water,.021,1,0,false);
 assert.ok(Math.abs(eye().y-low)<1e-6&&Math.abs(v.distance-d)<1e-6);
 assert.equal(a.zoom,1);assert.equal(a.pitch,.021);
});
