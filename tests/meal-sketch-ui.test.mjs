import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {bargeSearch} from '../src/game/bargeRumour.js';
import {journeyAction,journeyCard} from '../src/ui/journey.js';
import {seaMap,mountPlotter,mapHit} from '../src/ui/seaChart.js';

function scene(){
 const convoy=new Convoy(newCampaign({bonus:true})),{c,n}=convoy;
 Object.assign(n,{underway:true,coastBook:{bargeTip:true},coastNotes:[{key:'bargeTip',day:1,text:'青白棚'}]});
 const calls=[];
 const nav={convoy,action:key=>calls.push(key)};
 return {c,n,nav,calls,modal:{kind:'journey',arg:{coast:true}},back:()=>calls.push('back')};
}
test('沿岸见闻 · 只从饭驳记录主动进入，点击时复查作业、练习和接敌',()=>{
 const a=scene(),{n,nav,calls}=a;
 assert.match(journeyCard(a),/journey:barge/);
 for(const [obj,k] of [[nav,'drill'],[nav.convoy,'contact'],[nav.convoy,'threat'],[n,'job'],[n,'report'],[n,'approach']]){
  const before=obj[k];obj[k]=true;
  assert.doesNotMatch(journeyCard(a),/journey:barge/);
  journeyAction(a,'barge');obj[k]=before;
 }
 assert.deepEqual(calls,[]);
 journeyAction(a,'barge');
 assert.deepEqual(calls,['back','bargeMap']);
 n.coastNotes=[];assert.doesNotMatch(journeyCard(a),/journey:barge/);
});
test('纸图 · 关闭标记仅出现在主动开启的罗经定向页',()=>{
 const {c,n}=scene();
 const html=(on,mode='course',book=false)=>seaMap(c,mode,true,book,null,false,null,on);
 assert.match(html(true),/nav:forgetBarge/);
 for(const s of [html(false),html(true,'pilot'),html(true,'auto'),html(true,'course',true)])assert.doesNotMatch(s,/nav:forgetBarge/);
 n.mess={packed:true};assert.doesNotMatch(html(true),/nav:forgetBarge/);
});
test('草图 · 全图与放大均只增加笔迹，不改命中、尺脚、测风与探索记录',t=>{
 const {c,n}=scene(),old=globalThis.document,path=globalThis.Path2D;
 const log=[],ctx=new Proxy({measureText:s=>({width:s.length*14}),createImageData:()=>({data:[]}),
  createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
  arc(x,y,r){this.r=r},fill(){if(this.fillStyle==='rgba(76,204,183,.16)')log.push(this.r)}},
  {get:(o,k)=>o[k]??(()=>{})});
 const make=()=>({width:1530,height:1200,dataset:{method:'course'},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:1530,height:1200})});
 const display={},canvas=make();
 globalThis.Path2D=class {};globalThis.document={createElement:make,getElementById:()=>display};
 t.after(()=>{globalThis.document=old;globalThis.Path2D=path});
 const foot={x:3300,z:-3456},before=structuredClone(n.survey),rumour=bargeSearch(c);
 const draw=(level,on)=>{
  log.length=0;
  mountPlotter(canvas,c,null,true,level,()=>{},()=>{},null,false,foot,null,null,null,on);
  assert.equal(canvas._paper.foot,foot);
  const e={clientX:812,clientY:478};canvas.onmousemove(e);
  return structuredClone([canvas._labels,canvas._points,mapHit(canvas,e,c),display.textContent]);
 };
 for(const level of [0,1,2,3]){
  const plain=draw(level,false);assert.equal(log.length,0);
  assert.deepEqual(draw(level,true),plain);
  assert.equal(log.length,1);
  if(level)assert.ok(Math.abs(log[0]-1530*rumour.radius/[0,48000,8500,2750][level])<.001);
  draw(level,false);assert.equal(log.length,0);
 }
 canvas.dataset.method='pilot';draw(1,true);assert.equal(log.length,0);
 assert.deepEqual(n.survey,before);
});
