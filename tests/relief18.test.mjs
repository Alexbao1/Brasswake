import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {model,indexFaces,align,view,site,update,profile,distances,aim,aimPoint,poses} from '../qa/b15/relief18/sample.mjs';
import {keel,occultation,transit} from '../qa/b15/relief18/keels.mjs';
import {shores,islands} from '../src/game/archipelago.js';
import {SeaState} from '../src/view/seaState.js';
import {WaveGroups} from '../src/view/waveGroups.js';
import {bands,relief} from '../src/view/seaRelief.js';

for(const tier of ['fine','low']){
 const fine=tier==='fine',mesh=model(tier),locate=indexFaces(mesh,1200);
 test(tier+' · 整片水面无翻面、断环和空洞，俯视裁去的外环在视野外',()=>{
  const {geo}=mesh,p=geo.attributes.position.array,ix=geo.index.array,rings=geo.userData.rings;
  assert.equal(ix.length/3,2*p.length/3-2-rings.at(-1).n);
  assert.ok(ix.length/3<=(fine?455000:245000));
  let total=0;
  for(let j=0;j<ix.length;j+=3){
   const a=3*ix[j],b=3*ix[j+1],c=3*ix[j+2];
   const area=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[c+2]-p[a+2])*(p[b]-p[a]);
   if(!(area>0))assert.fail('翻转或退化的三角形 '+j/3);
   total+=area;
  }
  const edge=rings.at(-1);
  assert.ok(Math.abs(total/(edge.r**2*edge.n*Math.sin(2*Math.PI/edge.n))-1)<1e-6);
  const s=update(new mesh.State(),750,true),camera=view(s,'high');
  const c=align(mesh,s,camera);
  assert.ok(c.count<ix.length*.45);
  const lens=camera.lens;
  for(const sx of [-1,1])for(const sy of [-1,1]){
   const ray=new Vector3(sx,sy,.5).unproject(lens).sub(lens.position);
   for(const y of [-16,16]){
    const eye=lens.position;
    const point=eye.clone().addScaledVector(ray,(y-eye.y)/ray.y);
    assert.ok(locate(point.x,point.z,c).k<c.count);
   }
  }
  assert.equal(align(mesh,s,view(s,'low')).count,ix.length);
 });
 test(tier+' · 船首、贴海、远景、绕船与俯视共用同一三角面，不因停表转镜抹平',()=>{
  const s=update(new mesh.State(),779.6,true),x=site.x+25.1,z=site.z-13.6;
  const face=locate(x,z,align(mesh,s,view(s,'low')));
  const a=face.at(s),base=s.hull({}, {...site,h:1.13,speed:13.1,canvas:1},64,11.5,true);
  for(const kind of ['deck','low','mid','far','high'])for(let j=0;j<8;j++){
   aim(mesh,s,aimPoint(site,Math.PI/4,13.1,Math.PI*j/4,poses[kind][0]),s.t+.016);
   const c=align(mesh,s,view(s,kind,Math.PI*j/4));
   const other=locate(x,z,c);
   assert.equal(other.k,face.k);assert.ok(other.k<c.count);
   assert.deepEqual(other.at(s),a);
   assert.deepEqual(s.hull({}, {...site,h:1.13,speed:13.1,canvas:1},64,11.5,true),base);
  }
  aim(mesh,s,{x:site.x+199,z:site.z});
  assert.equal(s.origin[0],site.x+199);
  aim(mesh,s,{x:site.x+200,z:site.z},s.t-10);
  assert.equal(s.origin[0],site.x+200);
  update(s,s.t+.05,true,site);
  assert.equal(s.origin[0],site.x);
 });
 test(tier+' · 索引三角面高度和双向坡度跟随采浪，千米处仍有长涌',()=>{
  const errorLimit=fine?[.001,.025,.048,.080,.095,.11]:[.001,.04,.08,.135,.145,.185];
  for(const storm of [false,true]){
   const rows=profile(mesh,locate,'mid',storm);
   assert.deepEqual(rows.map(q=>q.m),distances);
   for(const [i,{m,height,slope}] of rows.entries()){
    assert.ok(height.rmse<errorLimit[i],m+' m 的高度误差 '+height.rmse);
    assert.ok(height.corr>.99&&slope.corr>.90,m+' m 的浪相不连贯');
    assert.ok(height.rmsB>(storm?1:.33)&&height.rmsB/height.rmsA>.90);
   }
  }
 });
 test(tier+' · 三处水线与两舷受同组浪驱动，不同吨位仍有升沉和横纵摇差异',()=>{
  const ships=['swift','kite','regent'].map(name=>keel(mesh,locate,name,true));
  for(const [i,q] of ships.entries()){
   assert.ok(Math.max(...q.waterErrors)<(fine?.02:.032));
   assert.ok(q.level.corr>.93&&q.pitch.corr>(i<2?.84:.68)&&q.roll.corr>.8);
   assert.ok(q.stations.every(v=>v.rmse>.1&&v.rmse<1.3));
   if(i)for(const axis of ['level','pitch','roll'])assert.ok(q[axis].rmsB<ships[i-1][axis].rmsB);
  }
 });
 test(tier+' · 近水低镜头浪峰可越过三段水线，浪落会露出，眼睛不落入水中',()=>{
  const a=occultation(mesh,locate,false),b=occultation(mesh,locate,true);
  assert.ok(Math.min(a.safety,b.safety)>1.5);
  for(const [i,station] of b.track.entries()){
   assert.ok(a.track[i].crossing>0);
   assert.ok(station.crossing>a.track[i].crossing+20&&station.clear>5&&station.hits<b.steps);
   assert.ok(station.p95>1);
  }
 });
 test(tier+' · 满帆转过六十度，前置焦点没有拖着水面跳动',()=>{
  const leg=transit(mesh,locate,true);
  assert.ok(leg.pitch.corr>.85);
  assert.ok(leg.station.every(q=>q.rmse<(fine?.016:.03)));
  assert.ok(leg.jump<(fine?.06:.10));
 });
}

test('短风浪进入真实位移，长短波滤除没有跳变，码头仍能消浪',()=>{
 const a=new SeaState(),b=new SeaState(),port=shores[0],o=port.r+12;
 const berth={x:port.x-Math.sin(port.yaw)*o,z:port.z+Math.cos(port.yaw)*o};
 let short=0,quiet=0,exposed=0;
 for(let j=0;j<120;j++){
  const t=750+j*.19;
  update(a,t,false);update(b,t,false,berth,islands,true);
  const full=a.height(site.x,site.z),still=b.height(berth.x,berth.z);
  const i=a.amp[6],k=a.amp[7];a.amp[6]=a.amp[7]=0;
  short+=(full-a.height(site.x,site.z))**2;
  a.amp[6]=i;a.amp[7]=k;
  quiet+=still*still;exposed+=full*full;
 }
 assert.ok(Math.sqrt(short/120)>.035);
 assert.ok(b.bed.inlet(berth.x,berth.z)>.95&&quiet<.06*exposed);
 for(const [i,row] of bands.entries()){
  for(const r of row.slice(2,4)){
   assert.ok(Math.abs(relief(i,r-.02,1)-relief(i,r+.02,1))<.00001);
  }
  assert.equal(relief(i,row[3],1),0);
 }
});

test('长舰压过短浪边界时，船首不会因为船中先越界而跳高',()=>{
 const s=update(new SeaState(),774,true);
 for(const band of bands)for(let j=0;j<12;j++){
  const angle=j*Math.PI/6;
  const station=d=>s.ride({},site.x+d*Math.cos(angle),site.z+d*Math.sin(angle),angle+.78,104,20.2);
  const a=station(band[3]-1e-6),b=station(band[3]+1e-6);
  const gap=Math.abs(a.y-b.y)+52*Math.abs(a.pitch-b.pitch)+10*Math.abs(a.roll-b.roll);
  assert.ok(gap<5e-6,'波长 '+band[0]+' m 的水线跳变 '+gap);
 }
});

test('长涌带弯短浪后，八列浪的相位、频率和增益梯度仍与实际差分一致',()=>{
 // The packet phases sent to the GPU are Float32. A 1 ms difference
 // amplifies their rounding. Measure across two rendered 60 Hz frames.
 const group=new WaveGroups(),dt=1/60;
 function sample(x,z,t){
  group.update({direction:-.76,motion:t,origin:[-57000,-77555]},true,0,0,0);
  group.sample(x,z,true);
  return Object.fromEntries(['kx','kz','frequency','ax','az','gain','shift'].map(k=>[k,group[k].slice()]));
 }
 for(const [x,z,t] of [[0,0,750],[45,-16,772.4],[94,8,779.6]]){
  const center=sample(x,z,t);
  for(const [dx,dz,ds,axis,field] of [[1,0,0,'kx','shift'],[0,1,0,'kz','shift'],
   [0,0,-1,'frequency','shift'],[1,0,0,'ax','gain'],[0,1,0,'az','gain']]){
   const a=sample(x+dx*dt,z+dz*dt,t+ds*dt),b=sample(x-dx*dt,z-dz*dt,t-ds*dt);
   for(let i=0;i<bands.length;i++){
    const expected=(a[field][i]-b[field][i])/(2*dt);
    assert.ok(Math.abs(expected-center[axis][i])<1e-5);
   }
  }
 }
});
