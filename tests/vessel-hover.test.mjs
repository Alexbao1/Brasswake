import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,Mesh,BoxGeometry,PerspectiveCamera,Vector3} from 'three';
import {SailShadows} from '../src/view/sailShadow.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {captainOf} from '../src/game/captains.js';
import {HULLS} from '../src/game/hulls.js';
import {VesselHover,hoverPosition,pickVessel,vesselReadout} from '../src/ui/vesselHover.js';

const base=121000; // exercise the expanded chart at full world coordinates
function item(type,x,y,z,h=0){
 const s=HULLS[type],model=new Group();
 model.position.set(x,y,z);model.rotation.y=-h;model.updateMatrixWorld(true);
 return {s,model,x,z,h,length:s.length,beam:s.beam};
}
function voyage(){
 const c=newCampaign({lead:'kite',founder:{},seed:42}),convoy=new Convoy(c);
 const camera=new PerspectiveCamera(45,16/9,.1,3000);
 camera.position.set(base,300,base+100);camera.lookAt(base,0,base);camera.updateMatrixWorld(true);
 const friends=[item('kite',base,0,base),item('swift',base+92,0,base,Math.PI/2)];
 return {c,convoy,n:convoy.n,lead:convoy.lead,friends,view:{camera,width:1280,height:720},
  mode:'chart',enemies:new Map(),intel:new Map()};
}
function pick(v,x,y,z){
 const q=new Vector3(x,y,z).project(v.view.camera);
 return pickVessel(v,(1+q.x)*640,(1-q.y)*360);
}
test('航行悬停以真实三维船位判定，旋转后船首仍命中，空水、隐藏物、视锥外和镜后均不命中',()=>{
 const v=voyage();
 assert.equal(pick(v,base,3,base).index,0);
 assert.equal(pick(v,base+92,2,base+21).index,1);
 assert.equal(pick(v,base+113,2,base),null);
 assert.equal(pickVessel(v,-12,0),null);
 v.friends[0].model.visible=false;assert.equal(pick(v,base,3,base),null);
 v.view.camera.lookAt(base,600,base+200);v.view.camera.updateMatrixWorld(true);
 assert.equal(pickVessel(v,640,360),null);
});
test('操作台和船首不让自船占满鼠标命中区，重叠时取最近船，张帆与收起的帆面命中不同',()=>{
 const v=voyage(),cam=v.view.camera;
 cam.position.set(base,7,base+80);cam.lookAt(base,5,base);cam.updateMatrixWorld(true);
 v.friends[1]=item('swift',base,0,base-27);
 assert.equal(pick(v,base,2,base).index,0);
 for(const mode of ['bow','pilot']){
  v.mode=mode;assert.equal(pick(v,base,2,base-27).index,1);
 }
 const wing=v.friends[1],sail=new Mesh(new BoxGeometry(18,14,2));
 sail.position.set(0,18,0);sail.geometry.computeBoundingBox();
 wing.model.add(sail);wing.model.updateMatrixWorld(true);
 wing.model.userData.mechanics=[{action:{type:'canvas'},p:[0,25,0],mesh:sail}];
 assert.equal(pick(v,base+7,21,base-27).index,1);
 sail.morphTargetInfluences=[1];
 assert.equal(pick(v,base+7,21,base-27),null);
 sail.geometry.dispose();sail.material.dispose();
});
test('未知帆影和估测轮廓的前桅、主帆上缘均可辨认，模型没有实舰资料也能读取瞭望信息',()=>{
 const v=voyage(),cam=v.view.camera,shadows=new SailShadows(new Scene());
 v.mode='bow';
 cam.position.set(base-140,22,base);cam.lookAt(base,22,base);cam.updateMatrixWorld(true);
 for(const [tier,length] of [[1,60],[2,46],[2,92]]){
  const ship=shadows.create(length,tier),k=length/60;
  shadows.locate(ship,{x:base,z:base,h:0},0);ship.model.updateMatrixWorld(true);
  v.enemies.set(0,[ship]);v.intel.set('e0',{tier,title:'帆影',detail:'目视',signal:'留神'});
  const hit=pick(v,base-7*k,24*k,base+8*k);
  assert.equal(hit?.enemy,0);assert.equal(vesselReadout(v,hit).title,'帆影');
  assert.equal(pick(v,base,42*k,base),null);
  shadows.drop(ship);
 }
 shadows.dispose();
});
test('驾驶台的窗柱挡住鼠标时，不从木框看穿远处帆影',()=>{
 const v=voyage(),camera=v.view.camera;
 v.mode='pilot';
 camera.position.set(base,18,base+140);camera.lookAt(base,18,base);camera.updateMatrixWorld(true);
 const silhouette=item('swift',base,0,base);silhouette.model.userData.highest=24;
 v.enemies.set(0,[silhouette]);v.intel.set('e0',{tier:1});
 assert.equal(pickVessel(v,640,360).enemy,0);
 const root=new Group(),post=new Mesh(new BoxGeometry(.1,1.2,.05));
 post.position.set(base,18,base+139);root.add(post);root.updateMatrixWorld(true);
 v.view.pilothouse={root};assert.equal(pickVessel(v,640,360),null);
 post.visible=false;assert.equal(pickVessel(v,640,360).enemy,0);
 post.material.dispose();post.geometry.dispose();
});
test('以实际序号查船长和状态，显示节、锚、回旗、绞缆和打捞，不修改航程',()=>{
 const v=voyage(),[lead,escort]=v.n.fleet;
 const read=i=>vesselReadout(v,{ship:v.friends[i],index:i,enemy:null});
 const before=JSON.stringify(v.c);
 const a=read(0),b=read(1);
 assert.match(a.detail,/鸢尾型 · 中型/);assert.equal(a.role,'旗舰');assert.equal(a.state,'锚泊');
 assert.match(b.detail,/雨燕型 · 小型/);assert.equal(b.role,'僚舰');assert.ok(b.note.includes(captainOf('maeve').name));
 assert.equal(JSON.stringify(v.c),before);
 v.n.anchor='up';v.n.gear=3;lead.speed=6;
 assert.equal(read(0).value,'11.7 节');assert.match(read(0).state,/满帆/);
 v.n.form='screen';escort.anchored=false;
 v.n.signal={form:'wake',at:v.n.time,replies:[2]};
 assert.equal(read(1).state,'环护 · 纵列待回旗');v.n.time+=2.1;assert.equal(read(1).state,'环护 · 纵列已回旗');
 v.n.signal=null;escort.warp=2;assert.equal(read(1).state,'绞缆移船');
 v.n.job={kind:'lift',worker:1};assert.equal(read(1).state,'打捞中');
});
test('巡逻船的卡片仅读取当帧可见情报和相对方位距离，tier 0、失联、从未发现不命中',()=>{
 const v=voyage(),ship=item('kite',base,0,base+55);
 v.enemies.set(0,[ship]);v.lead={x:base-90,z:base+55};
 Object.defineProperty(ship,'v',{get(){throw Error('不应读敌舰武器、船长或血量')}});
 const hit=()=>pick(v,base,2,base+55);
 assert.equal(hit(),null);
 const info={tier:1,title:'远处的帆影',detail:'还看不清',signal:'别靠太近'};
 v.intel.set('e0',info);
 const target=hit();assert.equal(target.enemy,0);
 assert.deepEqual(vesselReadout(v,target),{role:'瞭望',title:info.title,detail:info.detail,note:info.signal,
  value:'方位 090°',state:'距离 90 米'});
 v.intel.set('e0',{...info,tier:3,title:'会合处的黑旗船队'});assert.match(vesselReadout(v,target).title,/黑旗/);
 v.intel.set('e0',{...info,tier:0});assert.equal(hit(),null);assert.equal(vesselReadout(v,target),null);
 v.intel.clear();assert.equal(hit(),null);
});
test('卡片适应四角、避开仪表和船体，光标不被遮挡',()=>{
 const W=1536,H=876,w=328,h=195;
 for(const x of [0,15,200,765,1320,1535])for(const y of [0,20,150,451,792,875]){
  const {left,top}=hoverPosition(x,y,w,h,W,H);
  assert.ok(left>=0&&top>=0&&left+w<=W&&top+h<=H);
  assert.ok(x<left||x>left+w||y<top||y>top+h);
 }
 const hud={left:850,top:100,right:1480,bottom:640},hull={left:530,top:330,right:850,bottom:520};
 const q=hoverPosition(690,420,w,h,W,H,[hud],hull);
 assert.ok(q.left+w<=hull.left||q.top+h<=hull.top||q.top>=hull.bottom);
 const r=hoverPosition(680,430,w,h,W,H,[hud],hull,q);
 assert.ok(Math.abs(q.left-r.left)<25&&Math.abs(q.top-r.top)<25);
});
test('原地悬停先等待，失去情报或更换目标模型时当帧收起，旧船型不能多显示一帧',()=>{
 const v=voyage(),ship=item('swift',base,0,base+50);v.a={scale:1};
 v.enemies.set(0,[ship]);v.intel.set('e0',{tier:3,title:'已确认船型',detail:'小型',signal:''});
 const q=new Vector3(base,3,base+50).project(v.view.camera);
 const h=Object.assign(Object.create(VesselHover.prototype),{voyage:v,pointer:{x:(q.x+1)*640,y:(1-q.y)*360},
  card:{hidden:true},position(){},show(data){this.card.hidden=false;this.card.title=data.title}});
 h.update();assert.ok(h.card.hidden);assert.equal(h.target.enemy,0);
 h.checkAt=h.showAt=0;h.update();assert.equal(h.card.title,'已确认船型');assert.equal(h.card.hidden,false);
 h.checkAt=Infinity;
 v.intel.set('e0',{tier:1,title:'远处的帆影',detail:'仅见帆影',signal:''});
 h.update();assert.equal(h.card.title,'远处的帆影');
 h.checkAt=Infinity;v.intel.delete('e0');h.update();assert.ok(h.card.hidden);assert.equal(h.target,null);
 v.intel.set('e0',{tier:1,title:'帆影',detail:'',signal:''});h.checkAt=0;h.update();
 h.checkAt=h.showAt=0;h.update();assert.equal(h.card.hidden,false);
 h.checkAt=Infinity;v.enemies.set(0,[item('swift',base,0,base+50)]);h.update();assert.ok(h.card.hidden);
});
test('1280×720 巡逻标记、货箱、舵盘和海图靠近时仍能找到不重叠位置',()=>{
 const s=720/876;
 const box=([l,t,r,b])=>({left:l/s,top:t/s,right:r/s,bottom:b/s});
 const cases=[
  [920,386,172,[880,360,967,402],[[850,325,1002,355],[848,260,971,324],[1130,325,1232,355],[572,323,684,382],[720,210,807,259]]],
  [1012,370,150,[977,348,1043,386],[[961,396,1068,434],[978,303,1054,339],[892,314,993,351]]],
  [1034,363,150,[1001,346,1067,380],[[976,306,1092,334],[776,307,877,346]]]
 ];
 for(const [x,y,h,ship,extra] of cases){
  const fixed=[[1045,469,1258,703],[372,535,906,703],[27,580,290,705],[511,90,766,154],...extra].map(box);
  const {left,top}=hoverPosition(x/s,y/s,328,h,1280/s,876,fixed,box(ship));
  for(const q of [...fixed,box(ship)])assert.ok(left>=q.right||left+328<=q.left||top>=q.bottom||top+h<=q.top);
 }
});
