import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {D,PI,angle,xy} from '../src/math.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {createBattle,SCENARIOS} from '../src/sim/battle.js';
import {Command} from '../src/ui/command.js';
import {chartFrame,chartOrder,followYaw,onGlass,onWater,overview,sternYaw,watchPlot} from '../src/ui/battleFrame.js';
import {relativeBearing} from '../src/ui/battleIntel.js';
import {HELM_FOV,HELM_PITCH,closeFraming,closeRange,rimPoint} from '../src/ui/bridgeFraming.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';
import {nearRange} from '../src/ui/freeLook.js';

const close=(x,y,e=1e-8)=>assert(Math.abs(x-y)<e,x+' != '+y);
function station(){
 const w=createBattle(practiceSpec({...SCENARIOS[0],friends:['kite','swift'],enemies:['freight']}));
 const u=w.ships[0];u.h=.79;
 const view={yaw:sternYaw(u.h),pitch:HELM_PITCH,distance:1200,center:new Vector3(u.x,4,u.z),
  ground:(x,z)=>({x,z}),canvas:{style:{}}};
 return Object.assign(Object.create(Command.prototype),{w,view,pressed:new Set(),selection:[1],follow:1,targetId:0,
  hud:{hit(){return null}},a:{W:1536,H:876,options:{sensitivity:1},scale:1,say(){},audio:{play(){}}},
  bridge:true,paused:true,distance:1200,layout(){},updatePanel(){}});
}
test('舰首视角 · 三维投影、舷侧、图上航点和逆变换在任意航向保持同向',()=>{
 const camera=new PerspectiveCamera(HELM_FOV,16/9,.2,15000);
 for(let i=0;i<32;i++){
  const u={x:-219,z:74,h:i*PI/16};
  for(const offset of [0,-.93,2.12]){
   const yaw=sternYaw(u.h)+offset,r=1000*Math.cos(HELM_PITCH);
   camera.position.set(u.x+r*Math.cos(yaw),4+1000*Math.sin(HELM_PITCH),u.z+r*Math.sin(yaw));
   camera.lookAt(u.x,4,u.z);camera.updateMatrixWorld(true);
   for(const p of [xy(u,155),xy(u,0,230),xy(u,-57,-83)]){
    const local=onGlass(p,yaw,u),frame=chartFrame(u,yaw,[p]);
    const q=new Vector3(p.x,4,p.z).project(camera);
    assert(q.x*local.x>=-1e-6&&q.y*local.z<=1e-6);
    const v=chartOrder(frame,local.x*frame.sx,local.z*frame.sz);
    close(v.x,p.x);close(v.z,p.z);
   }
  }
  close(onGlass(xy(u,90),sternYaw(u.h),u).z,-90);
  close(onGlass(xy(u,0,52),sternYaw(u.h),u).x,52);
  assert.equal(relativeBearing(u,xy(u,0,-50)),'左舷');
  assert.equal(relativeBearing(u,xy(u,-140,125)),'右后方');
 }
});

test('舰首视角 · 跨零沿最短角转，交接旗舰不甩镜，环顾与全图不改车舵',()=>{
 for(const a of [-PI,-PI/2,0,PI/2,PI]){
  const old=sternYaw(a-D),h=angle(a+D);
  let yaw=followYaw(old,h,.05);
  assert(yaw>old&&yaw<old+2*D);
  for(let i=0;i<60;i++)yaw=followYaw(yaw,h,1/60);
  close(angle(yaw-sternYaw(h)),0,.0001);
  assert(Math.abs(followYaw(old,h+PI,.01)-old)<.037);
 }
 const d=station(),v=d.view,start=v.yaw,before=structuredClone(d.w);
 d.down({button:1},{x:100,y:100});d.move({},{x:360,y:110});d.up({},{x:360,y:110});
 const glance=v.yaw;assert(Math.abs(start-glance)>1);d.camera(.6);close(v.yaw,glance);
 for(const code of ['KeyM','KeyM','Tab','Tab']){
  d.keydown({code,preventDefault(){}});close(v.yaw,glance);
 }
 d.command(['follow']);d.camera(.04);assert(v.yaw<glance&&v.yaw>start);
 for(let i=0;i<90;i++)d.camera(1/60);
 close(v.yaw,start,.001);assert.deepEqual(d.w,before);
 d.resumeView=[0,0,PI/2,1,900];v.yaw=PI/2;d.camera(1/60);close(v.yaw,start);
});

test('舰首视角 · 拖选期间冻结投影，恢复旧档或转入战术不强制朝北',()=>{
 const d=station(),v=d.view;d.command(['bridge']);d.follow=1;
 const pose=v.center.clone(),yaw=v.yaw;
 d.hud.contact=[{u:d.w.ships[0],q:{x:40,y:55}},{u:d.w.ships[1],q:{x:85,y:110}}];
 d.down({button:0},{x:60,y:80});d.w.ships[0].h+=1;d.w.ships[0].x+=17;d.camera(.15);
 assert.deepEqual(v.center,pose);close(v.yaw,yaw);
 d.up({button:0},{x:119,y:133});assert.deepEqual(d.selection,[2]);
 d.follow=0;d.resumeView=[0,0,yaw,1,900];d.camera(.1);close(v.yaw,yaw);
 assert.equal(d.w.commands.length,0);
});

test('舰首视角 · 远敌不影响全图，模糊目标只画粗定位，突破线与撤离点沿真实方向',()=>{
 const d=station(),w=d.w,t=w.ships[2],u=d.leader;
 w.reefs=[];t.x=3400;t.z=2350;t.flash=0;
 w.gate={x:685,z:80,r:181};w.withdrawal={auto:true,destination:xy(u,-430,84)};
 const before=watchPlot(w),yaw=d.view.yaw;
 assert.equal(before.visible.length,2);assert.equal(before.gate[1].z,261);
 assert.equal(relativeBearing(u,before.course),'正后方');
 t.x=-2700;
 assert.deepEqual(overview(watchPlot(w).marks,yaw,1.8),overview(before.marks,yaw,1.8));
 t.flash=1;
 const p=watchPlot(w).visible.at(-1);
 assert.equal(p.level,'silhouette');assert.notEqual(p.x,t.x);
 const exit=onGlass(before.course,yaw,u),back=onWater(exit,yaw,u);
 close(back.x,before.course.x);close(back.z,before.course.z);
 const arrow=rimPoint(0,exit.z,1536,876,[{x:768,y:800,w:770,h:220}]);
 close(arrow.angle,PI/2);assert(arrow.y>438&&arrow.y<670);
 assert.equal(rimPoint(0,0,1536,876,[]),null);
});

// Reproduce the normal bridge geometry of the 37.4 s repair checkpoint:
// a port-forward target, the sail cutter's mast, and an ordinary wheel zoom.
function closeOrbit(width,height){
 const d=station(),v=d.view,u=d.leader,t=d.w.ships.find(q=>q.team);
 d.w.reefs=[];Object.assign(t,xy(u,109.8,-72.87));d.targetId=t.id;
 const scale=Math.min(width/1536,height/876),W=width/scale,H=height/scale;
 Object.assign(d.a,{scale,W,H});
 v.ships=new Map([[u.id,{model:{userData:{highest:33.2,extent:[69.6,38,30.4]}}}]]);
 v.pitch=.76;d.distance=v.distance=167;
 const c=onWater({x:-72.87*.34,z:-167*.14},v.yaw,u);
 v.center.set(c.x,4,c.z);d.resumeView=[c.x,c.z,v.yaw,v.pitch,d.distance];
 const camera=new PerspectiveCamera(HELM_FOV,width/height,.12,15000);
 const frame=()=>{
  const {pitch:p,yaw:y,distance:r}=v;
  camera.position.set(Math.cos(y)*Math.cos(p),Math.sin(p),Math.sin(y)*Math.cos(p)).multiplyScalar(r).add(v.center);
  camera.lookAt(v.center);camera.updateMatrixWorld(true);
 };
 v.screen=(x,y,z)=>{
  const p=new Vector3(x,y,z).project(camera);
  return {x:(1+p.x)*width/2,y:(1-p.y)*height/2,visible:Math.abs(p.z)<1};
 };
 const hud=Object.assign(Object.create(OceanHUD.prototype),{p:d});
 return {d,v,hud,u,t,W,H,frame};
}

test('近景 · 读档首帧和滚轮拉近都让出炮钮，船首方向标与敌舰仍在画面内',()=>{
 for(const [width,height] of [[1024,768],[1280,720],[1440,900],[2560,1080]]){
  const {d,v,hud,u,t,W,H,frame}=closeOrbit(width,height),before=structuredClone(d.w);
  const stern=()=>hud.project(xy(u,-.51*u.s.length),.2);
  frame();assert.ok(stern().y>H-264);
  d.camera(0);frame();
  assert.ok(stern().y<H-280);
  const mark=hud.closeBow(u),bow=hud.project(xy(u,.55*u.s.length),14);
  assert.ok(mark&&mark.w<=24&&mark.h<=24&&mark.y<bow.y);
  const contact=hud.project(t,4);
  assert.ok(contact.y>90&&contact.y<H-264&&contact.x>376&&contact.x<W-65);
  close(d.distance,167);close(v.pitch,.76);close(v.yaw,sternYaw(u.h));
  const settled=v.center.clone(),range=v.distance;
  for(let i=0;i<60;i++)d.camera(1/60);
  close(v.center.distanceTo(settled),0);close(v.distance,range);
  d.distance=v.distance=1260;d.trackLead(0,true);
  assert.equal(hud.closeBow(u),null);
  for(let j=0;j<10;j++){
   const from=v.distance;
   d.wheel(-120);
   for(let i=0;i<24;i++)d.camera(1/60);
   assert.ok(v.distance<from);frame();assert.ok(stern().y<H-264);
  }
  assert.deepEqual(d.w,before);
 }
});

test('近景 · 环视到船首或舷侧不裁掉高帆，转回远景和 V 后不使用近景标记',()=>{
 const {d,v,u,hud,frame,W,H}=closeOrbit(1024,768);
 for(const off of [0,1.57,2.4,PI,4.71,5.11])for(const pitch of [.12,.49,.76,.91,1.54]){
  d.distance=v.distance=nearRange(u.s.length);v.pitch=pitch;v.yaw=sternYaw(u.h)+off;
  d.trackLead(0,true,true);frame();
  for(const [f,r,h] of [[-32,2,2],[-30,0,27],[0,0,33],[30,-3,5],[35,0,14]]){
   const p=hud.project(xy(u,f,r),h);
   assert.ok(p.x>10&&p.x<W-10&&p.y>64&&p.y<H-264,JSON.stringify({off,pitch,p}));
  }
  close(v.pitch,pitch);close(v.yaw,sternYaw(u.h)+off);
 }
 d.mode='bow';assert.equal(hud.closeBow(u),null);
 d.mode='chart';d.bridge=false;assert.equal(hud.closeBow(u),null);
});

test('近景 · 逐步推远没有反向缩放，远处的目标不会改变缩放比例',()=>{
 const {d,v,u,W,H}=closeOrbit(1280,720);
 for(const pitch of [.13,.76,1.54])for(const off of [0,.42,1.57]){
  v.pitch=pitch;v.yaw=sternYaw(u.h)+off;
  let last=0;
  for(let r=121;r<closeRange(u.s.length)+10;r+=2){
   v.distance=r;
   const lens=p=>closeFraming(u,v,p,r,W,H)?.distance??r;
   const next=lens({x:-120,z:-160});
   assert.ok(next>last);last=next;
   close(lens({x:0,z:0}),lens({x:0,z:-1400}));
   if(r>=closeRange(u.s.length))close(next,r);
  }
 }
});
