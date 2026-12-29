import test from 'node:test';
import assert from 'node:assert/strict';
import {checkSignals} from '../src/game/captains.js';
import {chooseGuns,lowerGuns,gunPress,gunRelease,relativeShot,battleShot} from '../src/ui/watchAim.js';
const input=(x=600,y=244,button=0)=>({button,pointerId:7,clientX:x,clientY:y});
const page=mode=>({a:{scale:.8,options:{},say(x){this.msg=x}},view:{canvas:{style:{}}},mode,tilt:0,look:0,releaseMark(){},pendingPoint:{},
 n:{anchor:'up',deck:{port:0,star:0}},rate:8});
const ray=(v,p)=>({point:{x:p.x+35,z:p.y-10},side:1,ready:6,error:''});
test('试射入镜、拖动不发炮、释放仍按最初按下的世界位置，三种镜头共用',()=>{
 for(let mode of ['chart','pilot','bow']){
  const v=page(mode),hits=[],shoot=(_,p)=>hits.push(p);
  chooseGuns(v);assert.equal(v.rate,1);assert.equal(v.pendingPoint,null);assert.equal(v.n.deck.star,0);
  gunPress(v,input(),ray);gunRelease(v,input(660),shoot);
  assert.ok(v.gunAim);assert.equal(hits.length,0);
  gunPress(v,input(),ray);gunRelease(v,input(601),shoot);
  assert.equal(hits.length,1);assert.deepEqual(hits[0].point,{x:785,z:295});
  gunPress(v,input(),ray);v.view.cameraMoving=true;gunRelease(v,input(),shoot);v.view.cameraMoving=false;
  gunPress(v,input(),ray);v.scope={};gunRelease(v,input(),shoot);v.scope=null;
  gunPress(v,input(),()=>({error:'友舰挡住炮线'}));gunRelease(v,input(),shoot);
  assert.equal(v.a.msg,'友舰挡住炮线');assert.equal(hits.length,1);
  gunPress(v,input(690,380,2),ray);assert.ok(!v.gunAim);
  assert.equal(lowerGuns(v),false);
 }
});
test('指定单侧、换舷、取消、航行转交，不用敌舰中心代填',()=>{
 const v=page('chart');
 chooseGuns(v,-1);chooseGuns(v,1);assert.equal(v.gunAim.side,1);
 chooseGuns(v,1);assert.ok(!v.gunAim);
 assert.deepEqual(battleShot({x:92,z:27},relativeShot({x:-741,z:320},{x:-665,z:433})),{point:{x:168,z:140}});
});
test('落点命令边界、船号和字段，旧版照旧重放；外阵位按真实扩展边界',()=>{
 const spec={rules:13,friends:['swift'],enemies:['swift'],bound:1150};
 const valid=(args,ids=[1],bound)=>checkSignals({spec,record:{at:1,commands:[{key:'fire',tick:1,ids,args}]}},bound);
 assert.ok(valid({point:{x:-2,z:1150}}));
 assert.ok(!valid({point:{x:0,z:1151}}));assert.ok(valid({point:{x:0,z:1151}},[1],()=>1300));
 for(let point of [{x:NaN,z:0},{x:0,z:-1150.1},{x:1},{x:1,z:0,y:0},null])assert.ok(!valid({point}));
 const arg={point:{x:22,z:31}};
 for(const extra of [{trim:0},{target:0},{right:false}])assert.ok(!valid({...arg,...extra}));
 for(const ids of [[0],[2],[1,1],[]])assert.ok(!valid(arg,ids));
 spec.rules=12;assert.ok(!valid(arg));assert.ok(valid({target:2,trim:3}));
});
