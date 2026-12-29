import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3,MeshBasicMaterial,DoubleSide} from 'three';
import {causeways,onDyke,zeroPoint,relayRock} from '../src/game/world/meridian.js';
import {coasts,coastClearance} from '../src/game/world/coasts.js';
import {inland} from '../src/game/world/geometry.js';
import {restoreCrossing} from '../src/game/world/story.js';
import {berths,islets} from '../src/game/archipelago.js';
import {lights} from '../src/game/lights.js';
import {open,clear,caches,cacheAt,planCourse} from '../src/game/pilotage.js';
import {PATROL_ROUTES,patrolFrame} from '../src/game/patrolRoutes.js';
import {openWaterScale} from '../src/game/world/bluewater.js';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {Convoy,sailTo} from '../src/game/voyage.js';
import {dist,direction} from '../src/math.js';
import {cruiseIslands} from '../src/view/archipelago.js';
import {cruisePorcelain} from '../src/view/porcelain.js';
import {plotSpace,drawMap,mapHit} from '../src/ui/seaChart.js';
import {escortCampaign} from './escort-fixture.mjs';

const views=causeways.map((d,i)=>[onDyke(d,d.length+730,i===0?-720:720),d.head,d.id]);
views.push([{x:39600,z:-16400},zeroPoint,'落款'],[{x:9050,z:7720},relayRock,'relay']);

test('各陆块边缘的水陆侧一致，退岸和自动导航使用的岬角都在真实轮廓上',()=>{
 for(const {points,capes,name} of coasts){
  const sign=Math.sign(points.reduce((s,p,i)=>s+points.at(i-1).x*p.z-p.x*points.at(i-1).z,0));
  const edges=new Set(points.map(p=>p.x+','+p.z));
  assert.ok(capes.every(p=>edges.has(p.x+','+p.z)),name);
  for(const [i,p] of points.entries()){
   const a=points.at(i-1),len=dist(p,a);
   assert.ok(len>0,name);
   const side=t=>({x:(p.x+a.x)*.5-t*sign*(p.z-a.z)/len,z:(p.z+a.z)*.5+t*sign*(p.x-a.x)/len});
   assert.ok(inland(side(.05))&&!inland(side(-.05)),name+' '+i);
  }
 }
});

test('四堤延长后汇于同一台座，实地堤段拦船，九处崩口、四座内弧街口和两条新水道能过船',()=>{
 assert.equal(causeways.length,4);
 let broken=0;
 for(const d of causeways){
  assert.ok(Math.abs((zeroPoint.x-d.root.x)*d.uz-(zeroPoint.z-d.root.z)*d.ux)<.01);
  assert.ok(dist(d.head,zeroPoint)<dist(d.root,zeroPoint));
  const water=r=>({x:zeroPoint.x-d.ux*r,z:zeroPoint.z-d.uz*r});
  assert.ok(clear(water(3950),water(1200),180),d.id);
  for(const [i,span] of d.spans.entries()){
   const cross=(s,pad)=>clear(onDyke(d,s,-880),onDyke(d,s,880),pad);
   const mid=(span.a+span.b)/2;
   assert.ok(inland(onDyke(d,mid)));
   assert.equal(cross(mid,20),false);
   if(i){
    const prior=d.spans[i-1];
    assert.ok(span.a-prior.b>1400);
    assert.ok(cross((span.a+prior.b)/2,110));
    broken++;
   }
  }
 }
 assert.equal(broken,9);
 assert.ok(clear({x:46000,z:-68000},{x:46000,z:-41000},200));
 assert.ok(clear({x:45000,z:-10000},{x:45000,z:10000},200));
 assert.ok(coastClearance(zeroPoint)<-500);
 assert.ok(coastClearance(berths[0])>6000);
 assert.equal(relayRock,islets[1]);
 const d=causeways[0];
 assert.ok(Math.abs((zeroPoint.x-relayRock.x)*d.uz-(zeroPoint.z-relayRock.z)*d.ux)<.01);
});

test('八港出入口、浮货和原礁石不被吞没，巡弋曲线整队净空，沉堤前已退出远海缩距',t=>{
 for(const p of [...berths,cacheAt({passage:{}},0),...caches,...lights.map(l=>l.where)])
  assert.ok(open(p,40),p.name);
 for(const b of islets)assert.ok(coastClearance(b)>b.r+100,'islet '+b.id);
 const margins=PATROL_ROUTES.map(r=>{
  let min=Infinity;
  for(let j=0;j<720;j++){
   const p=patrolFrame(r,r.period*j/720);
   assert.ok(open(p,r.pad),r.role);
   min=Math.min(min,coastClearance(p)-r.pad);
  }
  return Math.floor(min);
 });
 t.diagnostic('各巡逻区扣除编队半径后距新陆岸的最小采样距离（米） '+margins.join(' / '));
 const n={underway:true,anchor:'up',fleet:[{x:-15000,z:-80000}],time:0,path:[],collected:[]};
 const sample={n,c:{day:1},info:[{length:64}],weather:''};
 assert.equal(openWaterScale(sample),16);
 for(const [p] of views){
  n.fleet[0]=p;
  assert.ok(open(p,110));
  assert.equal(openWaterScale(sample),1);
  const path=planCourse(berths[0],p);
  assert.ok(path.length&&dist(p,path.at(-1))<1);
 }
});

test('八港互通，外锚地与双灯精靠均由正常船令规划，逐段验证 112 条航路',t=>{
 let routes=0,legs=0;
 for(const port of berths){
  const c=newCampaign({seed:107});c.at=port.id;
  const v=new Convoy(c),n=v.n;
  n.respite[0]=c.day+1;
  for(const target of berths)if(port!==target)for(const precision of [false,true]){
   let p=v.lead;
   assert.ok(sailTo(n,target,precision),port.name+' -> '+target.name);
   assert.ok(n.path.length&&n.path.length<=100);
   for(const q of n.path){
    assert.ok(clear(p,q,28),port.name+' -> '+target.name);
    legs++;p=q;
   }
   if(precision)assert.equal(p.gate,'hand');
   else assert.ok(dist(p,target)<1);
   routes++;
  }
 }
 assert.equal(routes,112);t.diagnostic(routes+' 条船令，分段 '+legs);
});

test('旧水域变堤头时回到安全水面，原船、船长、载货、旧墨与测位偏差保留，不重复迁移',()=>{
 for(const {head} of causeways){
  const c=escortCampaign('kite'),v=new Convoy(c),n=v.n;
  n.fleet.forEach((p,i)=>Object.assign(p,{x:head.x+80*i,z:head.z}));
  Object.assign(n.plot,{x:head.x+38,z:head.z-17});
  const record=()=>JSON.stringify([c.fleet,c.ships,c.cargo,c.watch,n.survey,n.fleet.map(p=>p.id)]);
  const before=record();
  assert.equal(restoreCrossing(c),true);
  assert.equal(record(),before);
  assert.ok(n.fleet.every(p=>open(p,95)&&p.speed===0));
  assert.equal(n.plot.x-n.fleet[0].x,38);assert.equal(n.plot.z-n.fleet[0].z,-17);
  assert.equal(restoreCrossing(c),false);
  validateState(c);
 }
 // Both endpoints are water. An old segment over the new wall is dropped
 // without dragging the lead, even though no hull itself was stranded.
 const d=causeways[2],s=d.length-2120,a=onDyke(d,s,920),b=onDyke(d,s,-920);
 const n={underway:true,v:2,fleet:[{...a}],path:[b]};
 assert.ok(open(a,80)&&open(b,80)&&!clear(a,b,45));
 assert.ok(restoreCrossing({cruise:n}));
 assert.deepEqual(n.fleet,[a]);assert.deepEqual(n.path,[]);
});

test('全图、近岸纸图和航次纸透过同一投影测堤，不印谜底、实时船位和自动目的地',t=>{
 const previous=globalThis.document;
 const captions=[];
 function page(paper){
  const canvas={width:1530,height:1200,_paper:paper,getBoundingClientRect:()=>({left:7,top:13,width:765,height:600})};
  const g=new Proxy({canvas,fillText:s=>captions.push(s),measureText:s=>({width:s.length*19}),
   createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>{})});
  canvas.getContext=()=>g;
  return canvas;
 }
 globalThis.document={createElement:()=>page()};
 t.after(()=>{globalThis.document=previous});
 const c=newCampaign({seed:107});const {n}=new Convoy(c),before=JSON.stringify(n.survey);
 n.passage={};
 for(const key of ['fleet','plot','pursuit','path','wind','mark','going'])
  Object.defineProperty(n,key,{get(){assert.fail('纸图窥读 '+key)}});
 for(const pos of [zeroPoint,...causeways.map(d=>d.head)]){
  for(const sheet of [{level:0},{...pos,level:1},{...pos,level:2},{...pos,level:3},{...pos,letter:true,span:32000}]){
   const canvas=page(sheet);
   drawMap(canvas,c,null,true,false,{visible:[berths[0]],echoes:[]});
   const [x,y]=plotSpace(canvas).at(pos);
   const e={clientX:x*.5+7,clientY:y*.5+13};
   const click=mapHit(canvas,e,c);
   assert.equal(click.key,undefined);assert.ok(dist(pos,click)<.001);
   assert.ok(canvas._points.every(p=>p===berths[0]));
   if(sheet.level===0)assert.deepEqual(canvas._points,[berths[0]]);
  }
 }
 assert.equal(JSON.stringify(n.survey),before);
 assert.doesNotMatch(captions.join(''),/零点|测时台|旧都|钟楼|沉城|真船位|私掠/);
});

function free(root){
 const mats=new Set();
 root.traverse(m=>{m.geometry?.dispose();if(m.material)mats.add(m.material)});
 mats.forEach(m=>m.dispose());
}

test('堤头和钟台由实景流式加载，水线与堤上建筑吻合，换区释放，观测点无遮挡',t=>{
 const atlas=cruisePorcelain(),seen=new Set();
 const empty={x:-15000,z:-80000};
 let structures=0;
 const extra=causeways.slice(2).map(d=>[onDyke(d,d.length*.42,1250)]);
 for(const [p,target,id] of [...views.slice(0,-1),...extra]){
  let i=0;
  while(!atlas.userData.visibility(p,'fair')&&i++<30){}
  assert.ok(i<30);
  atlas.updateMatrixWorld(true);
  const meshes=[],work=[];
  atlas.traverseVisible(m=>{
   if(!m.isMesh)return;
   meshes.push(m);
   if(m.name.startsWith('Meridian '))work.push(m);
  });
  if(target){
   const main=work.find(m=>m.name.startsWith('Meridian '+id)&&dist({x:m.position.x,z:m.position.z},target)<1);
   assert.ok(main,id);
   const origin=new Vector3(p.x,7,p.z),ray=new Raycaster();
   const a=direction(p,target),r=dist(p,target);
   let visible=false;
   for(const y of [98,134,162,240,265]){
    for(const delta of [-95,0,95]){
     const aim=new Vector3(target.x-delta*Math.sin(a),y,target.z+delta*Math.cos(a));
     ray.set(origin,aim.sub(origin).normalize());ray.far=r+335;
     if(ray.intersectObjects(meshes,false)[0]?.object===main){visible=true;break}
    }
    if(visible)break;
   }
   assert.ok(visible,id+' blocked');
  }
  let freed=0;
  for(const m of work){
   m.geometry.addEventListener('dispose',()=>freed++);
   if(seen.has(m.name))continue;
   const pos=m.geometry.attributes.position,v=new Vector3();
   for(let j=0;j<pos.count;j++){
    v.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld);
    assert.ok(Number.isFinite(v.x+v.y+v.z)&&inland(v),m.name);
   }
   structures+=pos.count/3;
   seen.add(m.name);
  }
  atlas.userData.visibility(empty,'mist');
  assert.equal(freed,work.length);
  assert.equal(atlas.visible,false);
 }
 assert.equal(seen.size,coasts.filter(q=>q.form).length);
 t.diagnostic('观察位覆盖 '+seen.size+' 组构件，共 '+structures+' 三角形');
 free(atlas);
});

test('白鲸湾在两档画质均能远眺钟架，雾雨或离开时不见，基座落在原离岛内',()=>{
 for(const quality of [0,1]){
  const mat=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  const root=cruiseIslands(mat);
  const show=(p,w)=>root.userData.stream(berths[5],29,1.6,5,{observer:p,weather:w,quality});
  assert.equal(root.getObjectByName('Meridian relay'),undefined);
  for(let i=0;i<80&&!root.getObjectByName('Meridian relay');i++)show(berths[0],'fair');
  const mark=root.getObjectByName('Meridian relay');
  assert.ok(mark?.visible);
  const pos=mark.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)assert.ok(Math.hypot(pos.getX(i),pos.getZ(i))<relayRock.r);
  let released=0;
  mark.geometry.addEventListener('dispose',()=>released++);
  show(berths[0],'mist');
  assert.equal(released,1);
  show(berths[0],'wind');
  assert.equal(root.getObjectByName('Meridian relay'),undefined);
  free(root);mat.dispose();
 }
});
