import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial,Mesh,BoxGeometry,Group} from 'three';
import {makeShip} from '../src/view/ships.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {beginWalk,stepWalk,walkKeys,walkAction,showDeck,returnToShip} from '../src/ui/walkDeck.js';
import {fittingAt} from '../src/ui/walkFocus.js';
import {deckHeight} from '../src/ui/deckSteps.js';

function setup(type='freight'){
 const c=newCampaign({seed:42,lead:type,founder:{}}),convoy=new Convoy(c);
 const model=makeShip(c.ships[0],new MeshBasicMaterial(),0);
 const v={friends:[{model}],n:convoy.n,c,convoy,keys:new Set(),mode:'chart',rate:8,view:{canvas:{style:{}}},
  a:{options:{},audio:{play(){}}},changeView(m){this.mode=m},releaseMark(){},resetInput(){this.keys.clear()},
  used:[],useFitting(key){this.used.push(key)}};
 assert.ok(beginWalk(v));
 return v;
}
const press=(v,code)=>walkKeys(v,{code,preventDefault(){}});
function aim(w,tool){
 const [x,y,z]=tool.point.map((p,i)=>p-w.eye[i]);
 w.turn(Math.atan2(z,x),Math.atan2(y,Math.hypot(x,z)));
}
test('八件实物逐一在模型可走面上对准，F 和点击一致，移开不误点',()=>{
 const v=setup(),w=v.foot;
 assert.equal(w.walk.tools.length,8);
 for(const tool of w.walk.tools){
  let found=false;
  const [x,y,z]=tool.point;
  for(let r=1;r<=2;r+=.25){
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12,X=x+r*Math.cos(a),Z=z+r*Math.sin(a);
    for(const zone of w.walk.zones){
     if(X<zone.x0||X>zone.x1||Z<zone.z0||Z>zone.z1)continue;
     const Y=deckHeight(w.walk,X,Z,w.walk.eyeHeight+zone.y0);
     if(Y==null)continue;
     w.eye=[X,Y,Z];w.p=w.eye.slice();w.height=Y;w.bear();aim(w,tool);
     stepWalk(v,.02);
     if(v.deckFocus===tool.key){found=true;break}
    }
    if(found)break;
   }
   if(found)break;
  }
  assert.ok(found,tool.key);
  press(v,'KeyF');walkAction(v,'fit-'+tool.key);
  w.turn(w.yaw+Math.PI,0);walkAction(v,'fit-'+tool.key);
  assert.deepEqual(v.used.splice(0),[tool.key,tool.key]);
 }
});
test('舱壁遮挡、距离与背向',()=>{
 const t={point:[2,0,0],range:2.4},w={walk:{tools:[t]},eye:[0,0,0],yaw:0,pitch:0};
 const m=new Group(),wall=new Mesh(new BoxGeometry(.1,2,2),new MeshBasicMaterial());
 wall.position.x=1;m.add(wall);assert.equal(fittingAt(w,m),null);
 w.eye=[-.5,0,0];assert.equal(fittingAt(w),null);
 w.eye=[0,0,0];w.yaw=Math.PI;assert.equal(fittingAt(w),null);
 w.yaw=0;assert.equal(fittingAt(w),t);
});
test('驮鲸离舵、找路、暂停、实走接舵、遇险与脱困',()=>{
 const v=setup(),w=v.foot;
 const state=()=>{let s;showDeck(v,{dataset:{}},(_,q)=>s=q);return s};
 assert.ok(!state().guide);assert.ok(walkAction(v,'ahead'));
 press(v,'KeyV');assert.equal(v.foot,w);assert.ok(state().guide);
 press(v,'Space');press(v,'KeyW');stepWalk(v,.06);assert.deepEqual(w.p,w.walk.start);
 press(v,'Space');press(v,'KeyW');
 for(let i=0;i<500&&!w.near;i++){w.turn(w.course,-.15);stepWalk(v,.05)}
 assert.ok(w.near);press(v,'KeyF');assert.equal(v.mode,'pilot');assert.equal(v.foot,null);
 beginWalk(v);v.convoy.threat=true;stepWalk(v,.04);assert.equal(v.foot,null);assert.equal(v.deckFocus,'');
 const q=setup();press(q,'Escape');stepWalk(q,.04);assert.ok(q.foot);
 for(let i=0;i<42;i++)stepWalk(q,.05);
 assert.equal(q.foot,null);
});
test('旧船仍可直接回舵，临时工具期间不能另起步行',()=>{
 const v=setup('kite');press(v,'KeyV');assert.equal(v.foot,null);
 v.awayStep={};assert.equal(beginWalk(v),false);assert.equal(returnToShip(v),false);
});
test('从舷梯进舱使用海图，关图回原地，沿回程提示绕门上梯',()=>{
 const v=setup(),w=v.foot;
 press(v,'KeyW');
 for(const [x,z] of [[-7.68,4.66],[-7.68,-1.42],[-22.51,-1.42],[-22.51,-2.38]]){
  for(let i=0;i<400;i++){
   const dx=x-w.p[0],dz=z-w.p[2];
   if(Math.hypot(dx,dz)<.04)break;
   w.turn(Math.atan2(dz,dx),0);stepWalk(v,.03);
  }
  assert.ok(Math.hypot(x-w.p[0],z-w.p[2])<.04,JSON.stringify(w.p));
 }
 aim(w,w.walk.tools.find(t=>t.key==='chart'));
 v.useFitting=k=>{assert.equal(k,'chart');v.awayStep=w;v.foot=null};
 press(v,'KeyF');assert.equal(v.awayStep,w);assert.equal(v.deckFocus,'');assert.equal(v.keys.size,0);
 v.foot=v.awayStep;v.awayStep=null;
 press(v,'KeyV');press(v,'KeyW');
 for(let i=0;i<750&&!w.near;i++){w.turn(w.course,-.15);stepWalk(v,.03)}
 assert.ok(w.near,JSON.stringify([w.p,w.course,w.metres]));
});
