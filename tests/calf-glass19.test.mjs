import test from 'node:test';
import assert from 'node:assert/strict';
import {beginning} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {lookAtCalf,noteWake} from '../src/ui/coveWatch.js';
import {setGlass} from '../src/ui/watchTools.js';
import {angle,direction} from '../src/math.js';

function afloat(t){
 const {n,c}=beginning(),lead=n.fleet[0],eye={x:lead.x-14,z:lead.z+3,y:12};
 const button={hidden:true,firstElementChild:{textContent:''}};
 const doc=globalThis.document;
 globalThis.document={getElementById:id=>id==='calfCall'?button:null};
 t.after(()=>{if(!doc)delete globalThis.document;else globalThis.document=doc});
 const q={x:lead.x+133,z:lead.z-41,distance:140,phase:'glide'};
 const msgs=[],v={c,n,lead,view:{camera:{position:eye},eye:{},ocean:{life:{calfSight:q}}},clock:10,
  a:{audio:{play(){}},persist(){},say(m){msgs.push(m)}},convoy:{},mode:'pilot',look:.18,tilt:-.093,
  rate:1,releaseMark(){},resetInput(){},changeView(mode){this.mode=mode}};
 return {v,q,button,msgs,eye};
}

test('幼鲸露背后只招呼一次，镜筒从舵位指向最后可见的水面，收镜恢复视角',t=>{
 const {v,q,button,msgs,eye}=afloat(t),before=structuredClone(v.n);
 noteWake(v);noteWake(v);
 assert.equal(msgs.length,1);assert.match(msgs[0],/气囊/);
 assert.equal(button.hidden,false);assert.match(button.firstElementChild.textContent,/幼鲸/);
 assert.equal(v.look,.18);assert.equal(v.scope,undefined);
 q.x+=5;noteWake(v);
 const expected=angle(direction(eye,q)-v.lead.h);
 v.view.ocean.life.calfSight=null;q.x+=230;q.z-=132;noteWake(v);
 lookAtCalf(v);noteWake(v);
 assert.equal(v.look,expected);assert.equal(v.scope.power,3);assert.ok(button.hidden);
 setGlass(v);noteWake(v);
 assert.equal(v.look,.18);assert.equal(v.tilt,-.093);assert.ok(button.hidden);
 assert.deepEqual(v.n,before);assert.equal(msgs.length,1);
});
test('拖镜、接战、起货、测天和走动时礼让，逾时点击不举镜也不发舵令',t=>{
 const {v,button,msgs}=afloat(t);
 for(const [obj,k] of [[v,'drag'],[v,'foot'],[v,'instrument'],[v.convoy,'contact'],[v,'panel'],[v.n,'report'],[v.n,'job']]){
  obj[k]={};noteWake(v);lookAtCalf(v);
  assert.ok(button.hidden);assert.equal(msgs.length,0);assert.equal(v.scope,undefined);delete obj[k];
 }
 noteWake(v);assert.ok(!button.hidden);
 v.convoy.threat={};lookAtCalf(v);noteWake(v);assert.equal(v.scope,undefined);assert.ok(button.hidden);
 delete v.convoy.threat;v.clock+=11;noteWake(v);lookAtCalf(v);assert.equal(v.scope,undefined);assert.ok(button.hidden);
});
test('航程倍速拉开距离后不再指旧方向，旧档不产生发现',t=>{
 const {v,button,msgs}=afloat(t),tide=v.c.tide;
 delete v.c.tide;noteWake(v);assert.equal(msgs.length,0);assert.ok(button.hidden);
 v.c.tide=tide;noteWake(v);assert.equal(msgs.length,1);
 v.n.time+=13;noteWake(v);lookAtCalf(v);
 assert.equal(v.scope,undefined);assert.ok(button.hidden);
});
