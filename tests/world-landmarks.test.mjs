import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Raycaster} from 'three';
import {heading,direction,dist} from '../src/math.js';
import {open,clear,planCourse} from '../src/game/pilotage.js';
import {berths} from '../src/game/archipelago.js';
import {coasts,coastClearance} from '../src/game/world/coasts.js';
import {inland} from '../src/game/world/geometry.js';
import {headmarks,shorePoint,cliffProfile,reliefBanks,strandlines} from '../src/game/world/cliffRelief.js';
import {porcelain} from '../src/view/porcelain.js';
import {foldBanks,drawBanks} from '../src/view/coastBanks.js';

const views={
 lift:[[21440,-12459,'170°'],[21520,-12008,'170°'],[23620,-14900,'210°']],
 eye:[[97107,-6280,'256°'],[96650,-6170,'256°']],
 window:[[51550,27200,'002°'],[51556,25162,'007°']]
};
const from={lift:0,eye:4,window:6};
function heldView(m,p){
 // Each frame brings in at most one additional section of scree.
 for(let i=0;i<14;i++)m.userData.visibility(p,'fair');
 m.updateMatrixWorld(true);
 const meshes=[];
 m.traverseVisible(o=>{if(o.isMesh)meshes.push(o)});
 return meshes;
}
function release(m){
 m.traverse(o=>o.geometry?.dispose());
 m.material.dispose();
}

test('实机七个观察点从港口可达，测向与地标锚点吻合，末段无遮挡',()=>{
 for(const site of headmarks){
  const target=shorePoint(site,0,45);
  assert.ok(!inland(target)&&inland(shorePoint(site,0,-1)));
  for(const [x,z,bearing] of views[site.id]){
   const p={x,z};
   assert.ok(open(p,60)&&clear(p,target,16),site.id);
   assert.equal(heading(direction(p,site)),bearing);
   let q=berths[from[site.id]];
   for(const step of planCourse(q,p)){
    assert.ok(clear(q,step,40),site.id);q=step;
   }
   assert.equal(dist(q,p),0);
  }
 }
});

test('三处交叉岬角只分绘制环，岸线总长不变，涨落带与山肩均在陆侧',()=>{
 const length=points=>points.reduce((sum,p,i)=>sum+dist(p,points.at(i-1)),0);
 for(const [i,coast] of coasts.entries()){
  const banks=reliefBanks.filter(s=>s.bank===i);
  assert.ok(Math.abs(banks.reduce((n,s)=>n+length(s.points),0)-length(coast.points))<1e-6);
  for(const {points} of banks){
   const {sections}=cliffProfile(i,points);
   for(const [j,s] of sections.entries()){
    const a=s.points,b=sections[(j+1)%sections.length].points;
    assert.deepEqual(a[1],[s.x,0,s.z]);
    for(let k=2;k<=5;k++){
     const [x,y,z]=a[k];
     assert.ok(y>a[k-1][1]&&Number.isFinite(y));
     if(x!==s.x||z!==s.z)assert.ok(inland({x,z}),coast.name);
     // The diagonal of the mesh is high A to low B. Check the two
     // triangle centres, not just the edge of each pointed cape.
     for(const [l,r,t] of [[a[k-1],a[k],b[k-1]],[b[k-1],a[k],b[k]]]){
      const p={x:(l[0]+r[0]+t[0])/3,z:(l[2]+r[2]+t[2])/3};
      assert.ok(inland(p)||Math.abs(coastClearance(p,1))<1e-6,coast.name+' '+j+' '+k);
     }
    }
   }
  }
 }
});

test('船首射线能见升降机和旗、穿透船环中心和石拱，三道旧潮线均有露面',()=>{
 const m=porcelain();
 const ray=new Raycaster();
 for(const site of headmarks){
  for(const [x,z] of views[site.id]){
   const meshes=heldView(m,{x,z});
   const work=meshes.find(o=>o.name==='Headmark '+site.id);
   assert.ok(work);
   const origin=new Vector3(x,13,z);
   const first=(u,y,d)=>{
    const aim=new Vector3(u,y,d).applyMatrix4(work.matrixWorld);
    ray.set(origin,aim.sub(origin).normalize());
    return ray.intersectObjects(meshes,false)[0];
   };
   if(site.id==='lift'){
    for(const p of [[0,109,-11],[-37,132,-11],[-55,80,-19],[0,47,-10]])assert.ok(first(...p)?.object===work);
   }else if(site.id==='eye'){
    for(const u of [-28,28])assert.ok(first(u,121,-29+u*.12)?.object===work);
    assert.ok(first(0,121,-29)?.object===m);
    assert.ok(first(0,91,-29)?.object===work);
   }else{
    for(const p of [[0,178,-60],[142,100,-42],[-145,100,-42]])assert.ok(first(...p)?.object===work);
    assert.ok((first(0,91,-45)?.distance??Infinity)>dist(site,origin)+6000);
    assert.ok(!open(shorePoint(site,0,-18)),'天窗下是实岸');
   }
   const u={lift:-102,eye:-55,window:200}[site.id];
   for(const y of strandlines){
    const hit=first(u,y,-.57*(y-4));
    assert.ok(hit&&Math.abs(hit.point.y-y)<13);
    assert.ok(hit.object.geometry.attributes.chalk.getX(hit.face.a)>0);
   }
  }
 }
 release(m);
});

test('远处仅裁水下崖脚，视距内的整条水线、坡面与山脊都在绘制批次内',()=>{
 const m=porcelain(),g=m.geometry,P=g.attributes.position;
 // At the historical 62 km range a large part of the seabed must be
 // culled. The current 14.8 km leaves only 800 m beyond the 14 km
 // underwater cutoff. Retain the original wide-range stress check too.
 const build=foldBanks(reliefBanks);
 let result;do{result=build.next()}while(!result.done);
 const legacy=result.value;
 for(const p of [berths[1],{x:44500,z:-28500},shorePoint(headmarks[0],0,552)]){
  m.userData.visibility(p,'fair');
  const seen=new Set(g.index.array.subarray(0,g.drawRange.count));
  const reach=m.material.uniforms.reach.value;
  let skipped=0,surface=0;
  drawBanks(g,[legacy],p,62000);
  const wide=new Set(g.index.array.subarray(0,g.drawRange.count));
  for(let j=0;j<P.count;j++){
   const r=Math.hypot(P.getX(j)-p.x,P.getZ(j)-p.z);
   if(r<=62000){
    if(P.getY(j)>=0||P.getY(j)<-2&&r<10000)assert.ok(wide.has(j));
    if(P.getY(j)<-2&&!wide.has(j))skipped++;
   }
   if(r>reach)continue;
   if(P.getY(j)>=0)surface++;
   if(P.getY(j)>=0||P.getY(j)<-2&&r<10000)assert.ok(seen.has(j));
  }
  assert.equal(surface>0,p!==berths[1]);
  assert.ok(skipped>200);
 }
 legacy.g.dispose();
 release(m);
});

test('东岸两座环托从脚到顶都嵌进真实坡面，斜撑从两侧伸到销轴',()=>{
 const m=porcelain(),site=headmarks.find(s=>s.id==='eye');
 const work=heldView(m,shorePoint(site,0,540)).find(o=>o.name==='Headmark eye');
 const ray=new Raycaster(),axis=new Vector3(-site.nx,0,-site.nz);
 const depths=(x,y)=>{
  ray.set(new Vector3(x,y,10).applyMatrix4(work.matrixWorld),axis);
  const depth=hit=>work.worldToLocal(hit.point.clone()).z;
  const face=depth(ray.intersectObject(m,false)[0]);
  const points=ray.intersectObject(work,false).map(depth);
  return {back:face-Math.min(...points),front:Math.max(...points)-face};
 };
 for(const side of [-1,1]){
  for(const u of [11,19,27])for(const y of [129.1,139,140.2,156,168.9,171.9,175.9]){
   const {back,front}=depths(side*u,y);
   assert.ok(back>8.9&&front>4,'环托 '+side*u+' m / '+y+' m');
  }
  for(const t of [.32,.52,.7,.92]){
   const {front}=depths(side*(49-25*t),125+34*t);
   assert.ok(front>10);
  }
 }
 release(m);
});

test('嵌崖构件和碎石不外伸，近景逐段载入，离岸释放，雾外整批关闭',()=>{
 const m=porcelain();
 for(const site of headmarks){
  const p=shorePoint(site,0,575);
  const meshes=heldView(m,p);
  const geo=meshes.find(o=>o.name==='Headmark '+site.id).geometry;
  const P=geo.attributes.position;
  for(let k=0;k<P.count;k++)assert.ok(P.getZ(k)<-.25&&P.getY(k)>0);
  const near=meshes.filter(o=>o.name==='Wave-cut shelf');
  assert.ok(near.length>0&&near.length<11);
  let released=0,wet=0,triangles=0;
  for(const o of near){
   const g=o.geometry,p=g.attributes.position,n=g.attributes.normal;
   g.addEventListener('dispose',()=>released++);
   triangles+=g.index.count/3;
   for(let i=0;i<p.count;i++){
    assert.ok(inland({x:p.getX(i),z:p.getZ(i)}));
    assert.ok(Number.isFinite(n.getX(i)+n.getY(i)+n.getZ(i)));
    if(p.getY(i)<3)wet++;
   }
  }
  assert.ok(wet>80&&triangles<60000);
  m.userData.visibility(berths[0],'mist');
  assert.equal(released,near.length);assert.equal(m.visible,false);
  assert.equal(m.geometry.drawRange.count,0);
  assert.equal(m.children.length,headmarks.length);
 }
 release(m);
});
