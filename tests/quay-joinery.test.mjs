import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial,DoubleSide,Raycaster,Vector3,Group,Box3} from 'three';
import {Forge} from '../src/view/forge.js';
import {shedRoofHeights} from '../src/view/quayJoinery.js';
import {shores,QUAY_EDGE} from '../src/game/archipelago.js';
import {apron,warehouse,dockMachinery,pierDeck,liftAt} from '../src/view/harbourWorks.js';
import {quayShift,workerPose} from '../src/view/stevedores.js';
import {gangwayHeight,seaWall,foot} from '../src/view/wharfTimber.js';

function surface(build){
 const b=new Forge('quay',1);
 build(b);
 const mesh=b.mesh(new MeshBasicMaterial({side:DoubleSide}));
 const ray=new Raycaster();
 return (x,y,z,dx,dy,dz)=>{
  ray.set(new Vector3(x,y,z),new Vector3(dx,dy,dz));
  const hit=ray.intersectObject(mesh,false)[0];
  assert.ok(hit,'missing surface at '+[x,y,z]);
  return hit.point;
 };
}
const close=(a,b,eps=.003)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('五条登岸坡道贴住海墙，三条主栈桥无悬空跳板，护舷不越过泊位线',()=>{
 const read=surface(b=>apron(b,0,0));
 for(const x of [-96,-48,0,48,96]){
  for(const s of [-1,1]){
   for(const z of [seaWall+.01,-11,-8,-6,foot-.01,foot+.01,1.3,12.7]){
    const p=read(x+.986*s,16,z,0,-1,0);
    close(p.y,gangwayHeight(z),.016);
   }
   if(Math.abs(x)<72)for(const z of [30.98,31.02,31.37,32.99]){
    close(read(x+.986*s,16,z,0,-1,0).y,pierDeck,.016);
   }
  }
 }
 for(const x of [-60,-12,0,12,60]){
  for(const y of [.17,1.03,2.51]){
   const contact=read(x,y,51,0,0,-1);
   assert(contact.z<=QUAY_EDGE&&contact.z>=QUAY_EDGE-.035);
  }
 }
});

test('八港两侧仓库有门洞、封闭后墙，远景屋脊取自实际挑高跨和锯齿跨',()=>{
 for(const land of shores)for(const side of [-1,1]){
  const x=58*side;
  const read=surface(b=>warehouse(b,x,0,0,land.port));
  assert(read(x,6.27,24,0,0,-1).z<7.5);
  for(const sign of [-1,1])assert(read(x+16.71*sign,6.27,24,0,0,-1).z>10.6);
  const peaks=[];
  for(const i of [-1,0,1]){
   const {ridge,eave,apex}=shedRoofHeights(side,land.port,i);
   const X=x+i*47/3;
   // Probe the back gable, the ridge cap, and the valleys shared by
   // neighbouring roofs so the port silhouette matches from both sides.
   close(read(X+apex+.19,eave+(ridge-eave)*.46,-11.05,0,0,1).z,-10.5);
   close(read(X+apex,30,.47,0,-1,0).y,ridge+.26);
   close(read(X-47/6,30,.47,0,-1,0).y,eave+.1885);
   peaks.push(ridge);
   if(side>0)assert(Math.abs(apex)>4.5);
   else assert.equal(apex,0);
  }
  if(side<0)assert(peaks[1]>Math.max(peaks[0],peaks[2])+2);
 }
});

test('箱盖净空、角爪、装卸工路线与两侧泊位助航标独立',()=>{
 const root=new Group(),land=shores[0],work=dockMachinery(root,land,new MeshBasicMaterial({side:DoubleSide}));
 work(0,null,0);
 const lift=root.getObjectByName('Cargo hoist'),crate=lift.getObjectByName('Sling crate'),plate=lift.getObjectByName('Cargo spreader');
 root.updateMatrixWorld(true);
 const box=new Box3().setFromObject(crate),top=box.max.y;
 const ray=new Raycaster();
 for(const x of [-.99,0,.99])for(const z of [-.72,0,.72]){
  ray.set(new Vector3(lift.position.x+x,top-.5,lift.position.z+z),new Vector3(0,1,0));
  const head=ray.intersectObject(plate,false)[0];
  assert(head&&head.point.y>top&&head.point.y-top<.04);
 }
 for(const shore of shores){
  const crew=quayShift(shore);
  for(let i=0;i<=250;i++){
   const t=i*.2;
   const hoists=[-1,1].map(side=>({x:side*72,...liftAt(t,shore.r,side,shore.port)}));
   for(const a of crew){
    const p=workerPose(a,t);
    assert(Math.hypot(Math.abs(p.x)-40,p.z-33.92)>1.4);
    for(const h of hoists){
     if(h.loadY>p.y+2.29)continue;
     assert(Math.abs(p.x-h.x)>2||Math.abs(p.z+shore.r-h.loadZ)>2);
    }
   }
  }
 }
});
