import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,PerspectiveCamera} from 'three';
import {angle,D} from '../src/math.js';
import {startCareer} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {notePaper,noteStamp,writeNote,saveNotes,stampPage,projectDesk,glassZoom} from '../src/ui/watchTools.js';
import {beginOrbit,orbit,endOrbit,finishClick,quarterView,recenter,dolly,nearRange,startRange,seaPitch,QUARTER,scopeFov} from '../src/ui/freeLook.js';
import {NOTE_LIMIT} from '../src/game/firstRun.js';

function watch(){
 const orders=[],modes=[];
 const v={a:{scale:1,options:{sensitivity:1}},mode:'chart',friends:[{length:62}],
  n:{hold:24*D,gear:2},view:{ground:(x,y)=>({x,z:y})},aft:.15,
  changeView(mode){this.mode=mode;modes.push(mode)},
  resetView(){recenter(v)},seaPoint(p,right){orders.push({p,right})}};
 recenter(v);
 return {v,orders,modes};
}
const at=(x,y,button=0,pointerId=1)=>({clientX:x,clientY:y,button,pointerId});
const tap=(v,pos)=>{beginOrbit(v,pos);endOrbit(v,pos)};

test('斜上方跟随船头，绕船、换镜、回正均不改动航向与帆位',()=>{
 for(const length of [36,62,90,149]){
  const {v,orders,modes}=watch();v.friends[0].length=length;recenter(v);
  const start=structuredClone(v.n);
  const pitch=seaPitch(startRange(length))/D;
  assert.ok(pitch>26&&pitch<40);
  const yaw=quarterView(v,.01,0);
  assert.ok(Math.abs(angle(yaw-v.aft)-QUARTER)<1e-9);
  beginOrbit(v,at(200,40));orbit(v,at(430,90));endOrbit(v,at(430,90));finishClick(v,1);
  assert.ok(v.raise>0);assert.notEqual(yaw,quarterView(v,.01,0));
  const follow=quarterView(v,.01,0);v.aft+=.8;
  assert.ok(Math.abs(quarterView(v,.01,0)-follow-.8)<1e-9);
  for(let step=0;step<16&&v.mode==='chart';step++)dolly(v,-120);
  assert.equal(v.mode,'pilot');assert.equal(v.zoom,nearRange(length));
  dolly(v,-120);dolly(v,120);dolly(v,120);
  assert.deepEqual(modes,['pilot','bow','pilot','chart']);
  assert.ok(v.zoom>nearRange(length));
  recenter(v);assert.equal(v.sweep,QUARTER);assert.deepEqual(v.n,start);assert.deepEqual(orders,[]);
 }
});
test('单击等候双击，拖动抬手、取消、触摸板尾移不误发航令',()=>{
 const {v,orders}=watch();const e=at(90,120);
 tap(v,e);finishClick(v,.12);tap(v,at(92,118));finishClick(v,1);
 assert.equal(orders.length,0);
 beginOrbit(v,e);endOrbit(v,at(100,130));finishClick(v,1);
 beginOrbit(v,e);endOrbit(v,null);finishClick(v,1);
 tap(v,at(200,50,1));tap(v,{...e,altKey:true});finishClick(v,1);
 tap(v,e);v.panel='book';finishClick(v,1);v.panel='';
 tap(v,e);dolly(v,-2);finishClick(v,.4);
 assert.deepEqual(orders,[]);
 tap(v,at(118,135));finishClick(v,.25);assert.equal(orders.length,0);finishClick(v,.1);
 tap(v,at(200,270,2));
 assert.deepEqual(orders,[{p:{x:118,z:135},right:false},{p:{x:200,z:270},right:true}]);
 v.mode='pilot';dolly(v,-10);dolly(v,9);dolly(v,Number.NaN);assert.equal(v.mode,'pilot');
});
test('望远镜保持光学放大倍率，握住工具时拖动更精细',()=>{
 const {v}=watch();
 v.mode='bow';v.scope={target:3,power:4};
 for(let i=0;i<5;i++)glassZoom(v,-400);
 assert.equal(v.scope.target,8);
 for(let i=0;i<6;i++)glassZoom(v,400);
 assert.equal(v.scope.target,2);
 assert.ok(Math.abs(Math.tan(67*D/2)/Math.tan(scopeFov(8)*D/2)-8)<1e-9);
 beginOrbit(v,at(40,60));endOrbit(v,at(140,60));
 assert.ok(Math.abs(v.look+.105)<1e-8);
});
test('桌面投影随模型平移，命中区不叠加第二次父级位置',()=>{
 const cam=new PerspectiveCamera(90,2,.1,100);cam.updateMatrixWorld();
 const deck=new Object3D(),shelf=new Object3D();deck.add(shelf);
 deck.position.set(2,-1,-10);shelf.position.set(1,0,0);deck.updateMatrixWorld(true);
 const r=projectDesk(shelf,cam,[1,1,0,4,2],1200,600);
 assert.deepEqual(Object.values(r).map(Math.round),[660,270,120,60]);
});
test('纸笔只记玩家写的字、时间和艏向，未写的定位不会自动出现',t=>{
 const c=startCareer({seed:42});new Convoy(c);
 const box=new EventTarget(),out={},calls=[];let saved=0;
 const old=globalThis.document;
 globalThis.document={getElementById:id=>id==='shipNotebook'?box:out};
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old});
 box.focus=()=>{};box.setSelectionRange=(a,b)=>{box.selectionStart=a;box.selectionEnd=b};
 box.setRangeText=(s,a,b)=>{box.value=box.value.slice(0,a)+s+box.value.slice(b);box.setSelectionRange(a+s.length,a+s.length)};
 const v={c,a:{say:s=>calls.push(s),persist:()=>saved++}};
 c.company='<船>';c.notebook='<script>五月</script>\n留在这儿';
 assert.ok(!notePaper(v).includes('<script>'));assert.ok(notePaper(v).includes('&lt;船&gt;'));
 writeNote(v);assert.equal(box.value,c.notebook);
 const line=noteStamp(c);
 assert.match(line,/^第 1 天　07:30　船头 \d{3}°$/);
 box.setSelectionRange(0,box.value.indexOf('\n')+1);stampPage(v);
 assert.equal(c.notebook,line+'\n留在这儿');
 saveNotes(v,.2);assert.equal(saved,0);saveNotes(v,.3);saveNotes(v);assert.equal(saved,1);
 box.value='甲'.repeat(NOTE_LIMIT);box.setSelectionRange(NOTE_LIMIT,NOTE_LIMIT);stampPage(v);
 assert.equal(calls.length,1);assert.equal(box.value.length,NOTE_LIMIT);
 box.dispatchEvent(new Event('input'));saveNotes(v);assert.equal(c.notebook,box.value);assert.equal(saved,2);
});
