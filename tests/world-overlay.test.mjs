import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {waterLayer,localGuide} from '../src/ui/worldOverlay.js';
import {drawGalleries} from '../src/ui/watchDeck.js';
import {Voyage} from '../src/ui/voyage.js';
import {OceanHUD} from '../src/ui/oceanHUD.js';
import {createBattle,SCENARIOS} from '../src/sim/battle.js';
import {practiceSpec} from '../src/game/battleRules.js';

const W=1536,H=876,a={W,H,scale:1,options:{}};
function lens(pitch=.12,yaw=0){
 const c=new PerspectiveCamera(38,W/H,.2,6000);
 c.position.set(0,10,0);c.lookAt(Math.sin(yaw),10-Math.tan(pitch),-Math.cos(yaw));c.updateMatrixWorld();
 return c;
}
function canvas(){
 const lines=[],fills=[],turns=[];let path=[],icon=false;
 const pt=(x,y)=>{
  if(icon)return; // icon vertices are in the arrow's own rotated frame
  assert.ok(x>=-1e-6&&x<=W+1e-6&&y>=-1e-6&&y<=H+1e-6);
  path.push([x,y]);
 };
 return new Proxy({lines,fills,turns,rotate(r){icon=true;turns.push(r)},restore(){icon=false},
  beginPath(){path=[]},moveTo:pt,lineTo:pt,
  stroke(){if(path.length)lines.push(path)},fill(){fills.push(path)}},
  {get:(o,k)=>o[k]??(()=>{})});
}
test('海面投影 · 背后不镜像，近裁面不封口描边，视区两端均在画外仍取中间真线段',()=>{
 const camera=lens(),g=canvas(),w=waterLayer(camera,W,H);
 const p=(x,z)=>({x,z});
 w.draw(g,[p(-100,50),p(100,50)],'yellow');
 w.draw(g,[p(-100,10),p(100,10),p(0,80)],'yellow',1,'teal');
 assert.equal(g.lines.length+g.fills.length,0);
 w.draw(g,[p(-180,-100),p(180,-100)],'blue');
 const [l,r]=g.lines[0];assert.ok(l[0]<.01&&r[0]>W-.01);
 w.draw(g,[p(-3,80),p(-3,-120),p(3,-120),p(3,80)],'gold',1,'teal');
 assert.equal(g.fills.length,1);assert.equal(g.lines[1].length,4);
 for(const yaw of [0,Math.PI*.5,Math.PI]){
  const c=lens(.12,yaw),layer=waterLayer(c,W,H);
  const behind=new Vector3(8,0,100).applyMatrix4(c.matrixWorld);
  const dir=layer.bearing(behind);assert.ok(dir.dx>0&&dir.dy>0);
  assert.equal(layer.point(behind),null);
 }
});
test('日常航行 · 背后航点不发出贯穿线，保向不常亮，候位纠偏限制在可见短段',()=>{
 const g=canvas(),lead={x:0,z:-85,h:Math.PI*.5},n={fleet:[lead],anchor:'up',hold:0,path:[]};
 const v={a,n,ctx:g,lead,view:{camera:lens()},sightings:{},goal:()=>null,convoy:{formation:{}},friends:[{length:64}]};
 Voyage.prototype.drawCourse.call(v);n.path=[{x:40,z:120}];Voyage.prototype.drawCourse.call(v);
 assert.ok(g.turns.at(-1)>0&&g.turns.at(-1)<Math.PI/2);
 assert.equal(g.lines.length,0);
 localGuide(g,{x:180,y:90},null,96);
 localGuide(g,{x:180,y:90},{x:960,y:90},96);
 assert.deepEqual(g.lines,[[[180,90],[276,90]]]);
});
test('日常与战斗 · 同一实际相机从 0.12 弧度到俯视均能裁出舷炮扇面，关射界立即消失',()=>{
 const w=createBattle(practiceSpec({...SCENARIOS[0],friends:['kite'],enemies:['freight']})),u=w.ships[0];
 const empty=()=>{};
 for(const [mode,pitch] of [...[.12,.25,.336,.338,.91,1.4].map(p=>['chart',p]),['pilot',.093],['bow',.141]]){
  const camera=lens(pitch);
  if(mode==='chart'){
   camera.position.set(u.x,4+180*Math.sin(pitch),u.z+180*Math.cos(pitch));camera.lookAt(u.x,4,u.z);
  }else camera.position.set(u.x,10,u.z);
  camera.updateMatrixWorld();
  const view={pitch,distance:180,camera},g=canvas(),n={};
  drawGalleries({a,n,view,ctx:g,mode,openDeck:true,lead:u,convoy:{lead:u,n,info:[u.s]}});
  assert.ok(g.fills.length>0);
  const c=canvas(),p={view,w,a,mode,arcs:true,leader:u,bridge:true,selection:[]};
  const hud=Object.assign(Object.create(OceanHUD.prototype),{p,c,scale:1,levels:[],contact:[],watch:{update:empty},
   collect:empty,clear:empty,labels:empty,bubbles:empty,hail:empty,edgeWatch:empty,entities:empty,
   project(point){return this.water.point(point)??{visible:false}}});
  hud.draw(0);assert.ok(c.fills.length>0);
  if(mode!=='chart'){
   assert.equal(hud.water.point({...u,z:u.z-20}),null);
   assert.ok(hud.water.point({...u,z:u.z-150}));
  }
  c.fills.length=0;p.arcs=false;hud.draw(0);assert.equal(c.fills.length,0);
 }
});
