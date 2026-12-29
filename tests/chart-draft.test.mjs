import test from 'node:test';
import assert from 'node:assert/strict';
import {Voyage} from '../src/ui/voyage.js';
import {passagePaper,mountRulers} from '../src/ui/routeLetter.js';
import {sheetOrigin,markOrigin,paperLog,departureBuoy} from '../src/game/paperLog.js';
import {plotSpace,zoomSheet,mountPlotter,seaMap,drawMap} from '../src/ui/seaChart.js';
import {paperUnder} from '../src/ui/paperScale.js';
import {berths,bounds} from '../src/game/archipelago.js';
import {logView} from '../src/ui/logGrid.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {markSlip,logPin,paperOffset,mile,paperPoint,homeBuoy} from '../src/game/openingPassage.js';
import {heading,direction,dist} from '../src/math.js';
import {exerciseSight} from './fixtures/manual-sight.mjs';
import {logSight,traverse} from '../src/game/reckoning.js';
import {useBattleSight} from '../src/game/battleNavigation.js';

test('未开图过岸标，存读后仍取原实测，手标只在本航次内优先，新测位替换',()=>{
 const v=new Convoy(newCampaign({founder:{},openingLetter:true})),{n}=v;
 const first=paperPoint(2,-1),second=paperPoint(-2,1);
 n.time=120;logSight(n,first,{kind:'sun'});
 n.time+=510;traverse(v,1);
 assert.equal(n.plot.at,n.time);assert.notEqual(n.plot.at,n.lastFix.at);
 assert.deepEqual(n.lastFix.paper,first);
 const save=JSON.stringify(n),copy=JSON.parse(save);
 for(const book of [n,copy]){
  assert.ok(dist(sheetOrigin(book),first)<1e-7);
  const before=JSON.stringify(book);
  markOrigin(book,{x:550,z:130});
  assert.deepEqual(sheetOrigin(book),{x:550,z:130});
  assert.equal(JSON.stringify(book),before);
  assert.ok(dist(sheetOrigin(JSON.parse(before)),first)<1e-7);
  book.time++;logSight(book,second,{kind:'sun'});
  assert.ok(dist(sheetOrigin(book),second)<1e-7);
 }
 const old=JSON.parse(save);delete old.lastFix.paper;
 assert.equal(sheetOrigin(old),homeBuoy);
 const legacy=JSON.parse(save);delete legacy.lastFix.paper;
 Object.assign(legacy.plot,{at:legacy.lastFix.at,fixX:first.x,fixZ:first.z});
 assert.ok(dist(sheetOrigin(legacy),first)<1e-7);
});

test('战时实测副本优先于后来改写的岸标，即使重载',()=>{
 const n={time:300,home:0},p=paperPoint(4,3);
 useBattleSight(n,{...p,kind:'star',run:5,turn:0,seconds:18},20,{run:8,turn:0});
 Object.assign(n.plot,{at:370,fixX:0,fixZ:0});
 assert.ok(dist(sheetOrigin(JSON.parse(JSON.stringify(n))),p)<1e-7);
});

test('旧货单 · 仅在尚需找箱时附渔船口信，移除后量图与返回控件不变',()=>{
 const n={home:0,passage:{logged:true},survey:{finds:[2]},collected:[1]};
 const before=passagePaper(n);
 assert.match(before,/渔船口信.*0\.7 海里/);
 assert.match(before,/旧货单背面.*29\.5.*19 海里.*nav:ink.*nav:ports.*nav:close/s);
 assert.match(before,/白鲸湾外锚地起算/);
 assert.match(before,/<details><summary>双黄旗.*旧货单背面/);
 assert.doesNotMatch(before,/赤炉港|nav:(?:plot|pilot|bearingTo):p1/);
 assert.match(before,/理论航向 · 直线里程/);
 for(const stage of [{survey:{finds:[0]}},{job:{kind:'lift',id:0}},{cacheRest:{0:3}},
  {collected:[0]},{receipt:{day:2}},{passage:{pin:{x:1,z:2}}},{passage:{port:true}},{home:2}]){
  const html=passagePaper({...n,...stage});
  assert.doesNotMatch(html,/fisherLine|渔船口信|0\.7 海里/);
  assert.match(html,/外锚地起算.*理论航向 · 直线里程.*nav:ink.*nav:ports.*nav:close/s);
  if(stage.passage?.port||stage.home===2)assert.doesNotMatch(html,/旧货单背面|29\.5|赤炉港/);
  else if(stage.collected||stage.cacheRest||stage.receipt)assert.match(html,/<details open><summary>赤炉港.*旧货单背面/);
  else {assert.match(html,/旧货单背面/);assert.doesNotMatch(html,/赤炉港/)}
  if(stage.home===2)assert.match(html,new RegExp(berths[2].name+'外锚地起算'));
 }
});

function desk(t){
 const noop=()=>{},ctx=new Proxy({
  measureText:s=>({width:s.length*14}),createImageData:()=>({data:[]}),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
 },{get:(obj,k)=>obj[k]??noop});
 const el=()=>({dataset:{},style:{},classList:{remove:noop,toggle:noop},width:1530,height:1200,
  getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:1530,height:1200})});
 const nodes={navPanel:{set innerHTML(html){nodes.navMap=html.includes('id="navMap"')?el():null}}};
 const old=globalThis.document,path=globalThis.Path2D;
 globalThis.Path2D=class {};
 globalThis.document={getElementById:id=>nodes[id]??=el(),createElement:el,
  querySelector:s=>s==='[data-print]'?null:el(),querySelectorAll:()=>[el(),el()]};
 t.after(()=>{globalThis.document=old;globalThis.Path2D=path});
 const c=newCampaign({founder:{},openingLetter:true}),convoy=new Convoy(c),{n,lead}=convoy;
 const v=Object.assign(Object.create(Voyage.prototype),{c,n,convoy,lead,panel:'',mode:'bow',sheet:0,
  a:{say:noop,persist:noop,audio:{play:noop}},view:{canvas:el()},objects:[],method:'course',
  releaseMark:noop,resetInput:noop,goal:()=>null,lightBook:false,lampHint:null});
 const key=code=>v.keydown({code,preventDefault:noop});
 const survey=()=>{
  key('KeyR');
  assert.ok(v.instrument);
  exerciseSight(v);
  key('KeyR');key('KeyM');
 };
 const pointer={clientX:1110,clientY:376,preventDefault:noop,stopPropagation:noop};
 return {v,n,c,nodes,pointer,key,survey};
}

test('航次日志 · 实线从纸位指向记号，量距线只作投影，反向与短程不盖点',t=>{
 const {n,nodes}=desk(t);
 const canvas=document.createElement('canvas');
 canvas._paper={x:homeBuoy.x+18*mile,z:homeBuoy.z-11*mile,level:1,letter:true};
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:612,height:480});
 const projection=plotSpace(canvas),{at}=projection;
 const draw=(from,to,projectionForTest=projection)=>{
  Object.assign(n.plot,from);markOrigin(n,from);
  const strokes=[],texts=[],stack=[];
  let dash=[],path=[];
  const ctx=Object.assign(document.createElement('canvas').getContext('2d'),{
   save(){stack.push([this.lineWidth,this.strokeStyle,dash])},
   restore(){[this.lineWidth,this.strokeStyle,dash]=stack.pop()},
   beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},
   setLineDash(d){dash=d},fillText(s){texts.push(s)},
   stroke(){strokes.push({path,dash,color:this.strokeStyle,width:this.lineWidth})}
  });
  canvas.getContext=()=>ctx;
  mountRulers(canvas,n,projectionForTest,to);
  const course=strokes.find(s=>s.color==='#fff7cf');
  return {course,legs:strokes.filter(s=>s.dash.length),texts};
 };
 const pin=paperPoint(29.5,19),from=paperPoint(3,1);
 const {course,legs,texts}=draw(from,pin);
 assert.match(passagePaper(n),/┄ 锚地距离.*➜ 纸位航向/);
 assert.ok(texts.includes('东 29.5')&&texts.includes('北 19.0'));
 assert.equal(legs.length,2);
 assert.notDeepEqual(legs[0].dash,legs[1].dash);
 assert.deepEqual(legs.map(l=>l.color),['#ffce7799','#88ead899']);
 assert.ok(legs.every(l=>l.width*3<=course.width));
 assert.equal(course.dash.length,0);
 const [a,b]=at(homeBuoy),[x,y]=at(pin);
 assert.deepEqual(legs.map(l=>l.path),[[[a,b],[x,b]],[[x,b],[x,y]]]);
 function arrow(stroke,dest){
  const [u,v]=at(sheetOrigin(n)),[x,y]=at(dest);
  const len=Math.hypot(x-u,y-v),dx=(x-u)/len,dy=(y-v)/len;
  const along=stroke.path.map(([i,j])=>(i-u)*dx+(j-v)*dy);
  assert.equal(along.length,5);
  assert.ok(along.every(d=>d>28&&d<len-32));
  assert.ok(along[3]>along[2]&&along[3]>along[4]);
  for(const k of [0,1,3]){
   const [i,j]=stroke.path[k];
   assert.ok(Math.abs((i-u)*dy-(j-v)*dx)<1e-6);
  }
 }
 arrow(course,pin);
 n.fleet[0].x+=mile;n.fleet[0].h+=1;
 assert.deepEqual(draw(from,pin).course,course);
 arrow(draw(pin,from).course,from);
 assert.equal(draw(pin,paperPoint(27,19)).course.path.length,2);
 assert.equal(draw(pin,paperPoint(29.4,19)).course,undefined);
 assert.equal(draw(pin,pin).course,undefined);
 assert.equal(nodes.inkRun.disabled,true);
 assert.equal(draw(from,homeBuoy).course.path.length,2);
 arrow(draw(pin,homeBuoy).course,homeBuoy);
 assert.equal(nodes.inkRun.disabled,false);
 assert.equal(draw(homeBuoy,homeBuoy).course,undefined);
 assert.equal(nodes.inkRun.disabled,true);

 // A clipped dimension cannot be labelled as if the whole distance
 // were on this sheet. Test both axes and each end of a long diagonal.
 for(const to of [pin,paperPoint(29.5,0),paperPoint(0,19)]){
  for(const center of [homeBuoy,paperPoint(to.x/(mile*2),-to.z/(mile*2)),to]){
   const near=plotSpace({...canvas,_paper:{x:center.x,z:center.z,span:5*mile,letter:true,level:2}});
   const {course,texts}=draw(homeBuoy,to,near);
   assert.equal(course.path.length,5);
   assert.ok(course.path.slice(2).every(([x,y])=>x>0&&x<canvas.width&&y>0&&y<canvas.height));
   assert.ok(!texts.includes('东 29.5')&&!texts.includes('北 19.0'));
  }
 }
});

test('先在锚地打开 M，再手动打捞，第一次 M 直接接上新货单',t=>{
 const {v,n,key}=desk(t);
 assert.equal(v.opensLog(),false);
 key('KeyM');assert.equal(v.letter,false);
 key('KeyM');assert.equal(v.panel,'');
 n.collected.push(0);
 assert.equal(v.opensLog(),true);
 key('KeyM');assert.equal(v.letter,true);
 v.action('ports');assert.equal(v.letter,false);
 assert.equal(v.opensLog(),false);
 key('KeyM');key('KeyM');assert.equal(v.letter,false);
});

test('旧货单 · 试量不覆盖草稿，两次 R 测位重算推算航程，Enter 才确认',t=>{
 const {v,n,nodes,pointer,key,survey}=desk(t);
 n.plot.x+=3*mile;markOrigin(n,n.plot);
 const before=JSON.stringify(n),hold=n.hold;
 v.openLetter();
 const map=nodes.navMap;
 map.onclick(pointer);key('ArrowRight');
 const ink={...map._ink},oldRun=nodes.paperRun.textContent;
 map.onmousemove({...pointer,clientX:560});
 assert.equal(JSON.stringify(n),before);
 for(let i=0;i<2;i++){
  survey();
  assert.notEqual(nodes.navMap,map);
  assert.deepEqual(nodes.navMap._ink,ink);
  assert.ok(!n.passage.pin);
  assert.equal(n.hold,hold);
  assert.equal(n.path.length,0);
  const reading=markSlip(n,ink);
  assert.notEqual(nodes.paperRun.textContent,oldRun);
  assert.equal(nodes.paperRun.textContent,'从纸位　'+heading(reading.course)+' · '+(reading.range/mile).toFixed(1)+' 海里');
 }
 const slip=markSlip(n,ink);
 key('Enter');
 assert.deepEqual(n.passage.pin,slip.pin);
 assert.ok(Math.abs(n.hold-slip.course)<1e-9);
 assert.equal(v.paperDraft,null);
});

test('群岛海图 · 尺脚跨 R 和缩放保留，货单不借尺，右键收尺不会复现',t=>{
 const {v,n,nodes,pointer,key,survey}=desk(t);
 n.collected.push(0);key('KeyM');v.action('ports');
 nodes.navMap.oncontextmenu(pointer);
 const foot={...nodes.navMap._paper.foot};
 v.action('zoom','in');survey();
 assert.deepEqual(nodes.navMap._paper.foot,foot);
 assert.equal(nodes.navMap._paper.level,zoomSheet(0,'in'));
 v.openLetter();assert.equal(v.divider,null);
 nodes.navMap.onclick(pointer);
 const ink=paperOffset(nodes.navMap._ink);
 v.action('ports');
 assert.deepEqual(nodes.navMap._paper.foot,foot);
 nodes.navMap.oncontextmenu(pointer);survey();
 assert.equal(nodes.navMap._paper.foot,null);
 v.openLetter();assert.deepEqual(paperOffset(nodes.navMap._ink),ink);
});

test('草稿只属于当前目标和航段，不随存档恢复',t=>{
 const {v,n,c,nodes,pointer,key}=desk(t);
 for(const change of [()=>n.route='p0',()=>n.mark={x:3,z:2},()=>c.trips++,()=>v.n={...n}]){
  v.openLetter();nodes.navMap.onclick(pointer);
  v.action('ports');nodes.navMap.oncontextmenu(pointer);
  assert.ok(v.paperDraft.ink&&v.paperDraft.foot);
  key('KeyM');change();key('KeyM');
  assert.equal(v.paperDraft.ink,null);
  assert.equal(v.paperDraft.foot,null);
  key('KeyM');
 }
});

test('群岛海图 · 旧货单只合并重叠记号，认出赤炉后仍保留本航次的新落笔',t=>{
 const {c,n}=desk(t),canvas=document.createElement('canvas');
 canvas._paper={level:2,x:homeBuoy.x,z:homeBuoy.z};
 const old=paperPoint(.5,1),next=paperPoint(-.7,1.3),{at}=plotSpace(canvas);
 n.passage.pin=old;n.route='';
 const marks=[];
 canvas.getContext('2d').arc=(x,y,r)=>{if(r===18)marks.push([x,y])};
 const read=()=>{
  marks.length=0;drawMap(canvas,c,null,true);
  return marks.filter(([x,y])=>[old,next].some(p=>at(p)[0]===x&&at(p)[1]===y));
 };
 n.mark={...old};
 assert.deepEqual(read(),[at(old)]);
 n.mark={...next};
 assert.deepEqual(read(),[at(old),at(next)]);
 n.passage.port=true;
 assert.deepEqual(read(),[at(next)]);
 assert.deepEqual(n.passage.pin,old);
 assert.deepEqual(n.mark,next);
});

test('各港独立起算，东西和南北均可量，理论航向只读取整纸位',()=>{
 for(const base of berths){
  const n={home:base.id,time:100,plot:{...paperPoint(-.6,.9,base),at:100,miles:0,fixX:base.x,fixZ:base.z}};
  markOrigin(n,n.plot);
  Object.defineProperty(n,'fleet',{get(){throw Error('读取真船位')}});
  assert.equal(departureBuoy(n),base);
  for(const [e,z] of [[1.3,2.5],[-1.3,2.5],[-1.3,-2.5],[1.3,-2.5],[0,0]]){
   const pin=paperPoint(e,z,base),leg=markSlip(n,pin),from=sheetOrigin(n);
   assert.deepEqual(paperOffset(pin,base),{east:e,north:z});
   assert.deepEqual(leg.pin,pin);
   assert.equal(leg.course,direction(from,pin));
   assert.equal(leg.range,dist(from,pin));
  }
  assert.equal(markSlip(n,null),null);
  assert.equal(markSlip(n,{x:0,z:NaN}),null);
  Object.assign(n.plot,{x:base.x,z:base.z});markOrigin(n,null);
  assert.equal(markSlip(n,base),null,base.name+'起点不生成虚假返航令');
  assert.ok(markSlip(n,paperPoint(.2,0,base)));
 }
});

test('八港的航段全景同时容纳锚地、纸位和边界长航的完整记号，放大十二档不改落笔',()=>{
 const {left,right,top,bottom}=bounds;
 const canvas={width:1530,height:1200};
 for(const base of berths){
  for(const from of [...berths,{x:left,z:top},{x:right,z:bottom}]){
   const n={home:base.id,time:0,plot:{x:from.x,z:from.z,at:0,fixX:base.x,fixZ:base.z,miles:0}};
   markOrigin(n,from);
   for(const x of [left,0,right])for(const z of [top,0,bottom]){
    const pin=logPin(n,{x,z});
    assert.deepEqual(logPin(n,pin),pin);
    const view=logView(canvas,n,pin,base.id===0,false);
    assert.ok(view.change('fit',pin));
    canvas._paper=view.sheet();
    const {at}=plotSpace(canvas);
    for(const p of [base,sheetOrigin(n),pin]){
     const [i,j]=at(p);
     assert.ok(Math.min(i,j,canvas.width-i,canvas.height-j)>=32,base.name+'的完整记号');
    }
   }
   const pin=logPin(n,{x:right,z:top}),copy={...pin};
   const view=logView(canvas,n,pin,false,false);
   view.change('all',pin);
   const scales=[view.sheet().span];
   while(view.change('in',pin))scales.push(view.sheet().span);
   assert.deepEqual(pin,copy);
   assert.equal(scales.length,12);
   assert.ok(scales.every((x,i)=>!i||x<scales[i-1]));
   assert.equal(scales.at(-1),1.4*mile);
   assert.ok(view.min());
  }
 }
});

test('旧信的港名只作任务线索，首航、异港误入、回港和已识港均遵从纸图权限',t=>{
 const {c,n}=desk(t);
 const pages=()=>[seaMap(c,'course',true,false,null,true),seaMap(c,'course'),seaMap(c,'auto'),seaMap(c,'pilot')];
 for(const stage of ['找箱','目击','打捞中','捞起','离开白鲸湾','回港','认出卸货口']){
  if(stage==='目击')n.survey.finds.push(0);
  if(stage==='打捞中')n.job={kind:'lift',id:0};
  if(stage==='捞起'){n.job=null;n.collected.push(0)}
  if(stage==='离开白鲸湾'){c.at=n.home=2;c.trips=1;c.visited.push(2)}
  if(stage==='回港'){c.at=n.home=0;c.trips=2}
  if(stage==='认出卸货口')n.passage.port=true;
  const before=structuredClone(c);
  const [log,...charts]=pages();
  if(stage==='认出卸货口'){
   assert.doesNotMatch(log,/旧货单|29\.5/);
   assert.ok(charts.every(html=>html.includes('赤炉港')));
   assert.match(charts[0],/nav:bearingTo:p1/);
  }else{
   if(stage==='离开白鲸湾')assert.doesNotMatch(log,/赤炉港|旧货单|29\.5/);
   else if(['捞起','回港'].includes(stage))assert.match(log,/赤炉港.*旧货单背面.*白鲸湾外锚地/s);
   else assert.doesNotMatch(log,/赤炉港/);
   assert.doesNotMatch(log,/nav:(?:plot|pilot|bearingTo):p1/);
   for(const html of charts)assert.doesNotMatch(html,/赤炉港|nav:(?:plot|pilot|bearingTo):p1/);
   const canvas=document.createElement('canvas');
   mountPlotter(canvas,c,berths[1],true,0,()=>assert.fail('不应给出赤炉港目标'),null,null,true);
   assert.ok(!canvas._points.some(p=>p.id===1));
   assert.ok(!canvas._labels.some(p=>p.point.id===1));
   const hasInvoice=['捞起','回港'].includes(stage);
   assert.deepEqual(canvas._ink,hasInvoice?paperPoint(29.5,19):null);
   assert.equal(log.includes('nav:ink:invoice'),hasInvoice);
  }
  assert.deepEqual(c,before);
 }
});

test('取得货单后首开日志，按 Enter 即取旧单方向，不要求点图或授权赤炉',t=>{
 const {c,n,v,nodes,key}=desk(t);
 n.collected.push(0);
 const origin=markOrigin(n,{x:980,z:355}),target=paperPoint(29.5,19);
 key('KeyM');
 assert.equal(v.letter,true);
 assert.deepEqual(nodes.navMap.invoicePin,target);
 assert.deepEqual(nodes.navMap._ink,target);
 assert.equal(n.hold,null);
 key('Enter');
 assert.deepEqual(n.mark,target);
 assert.ok(Math.abs(n.hold-direction(origin,target))<1e-8);
 assert.equal(n.route,'');assert.equal(n.path.length,0);
 assert.ok(!n.passage.port&&!c.visited.includes(1));
});

test('换页沿用手标，能擦除，测位替换手标，旧单保向不被另量的一段改掉',t=>{
 const {n,c,v,nodes,pointer}=desk(t),clear={},panel={
  querySelectorAll:()=>[],querySelector:k=>k==='[data-clear-origin]'?clear:null};
 const canvas=document.createElement('canvas');canvas.closest=()=>panel;
 n.collected.push(0);
 const initial=structuredClone(n);
 const mount=letter=>mountPlotter(canvas,c,null,true,2,()=>assert.fail('手标不得下令'),null,null,letter);
 mount(false);
 canvas.onclick({...pointer,shiftKey:true});
 const p=sheetOrigin(n);assert.ok(dist(p,berths[0])>400);
 assert.deepEqual(n,initial);
 n.time+=30;n.plot.x+=560;n.plot.z-=280;n.plot.fixX+=55;
 assert.deepEqual(sheetOrigin(n),p);
 mount(true);assert.deepEqual(sheetOrigin(n),p);clear.onclick();
 assert.equal(sheetOrigin(n),berths[0]);
 canvas.onclick({...pointer,shiftKey:true});
 assert.notEqual(sheetOrigin(n),berths[0]);
 n.lastFix={kind:'sun',at:n.time,precision:75};
 Object.assign(n.plot,{fixX:1852,fixZ:0,at:n.time});
 assert.ok(dist(sheetOrigin(n),{x:1852,z:0})<1e-8);
 const copy=structuredClone(n);
 Object.assign(n.plot,{x:3000,z:1777,at:n.time+5,fixX:3000,fixZ:1777});
 assert.ok(dist(sheetOrigin(n),{x:1852,z:0})<1e-8);
 assert.ok(dist(sheetOrigin(copy),{x:1852,z:0})<1e-8);
 v.openLetter();const log=nodes.navMap;
 log.onclick(pointer);assert.notDeepEqual(log._ink,log.invoicePin);
 v.action('ink','invoice');
 assert.deepEqual(n.mark,paperPoint(29.5,19));
 assert.ok(Math.abs(n.hold-direction({x:1852,z:0},n.mark))<1e-8);
});

test('旧货单只给夹页线索，初见前不吸附赤炉，29.5 和 19 的起点留在白鲸湾',t=>{
 const {v,c,n,nodes}=desk(t);
 Object.assign(n.plot,{x:.53*mile,z:.21*mile});markOrigin(n,paperPoint(.5,-.2));
 n.collected.push(0);
 const log=seaMap(c,'course',true,false,null,true);
 assert.match(log,/航次日志.*赤炉港.*旧货单背面.*白鲸湾外锚地.*29\.5.*19 海里/s);
 assert.match(log,/白鲸湾外锚地起算.*纸位.*东0\.5、南0\.2.*理论航向 · 直线里程/s);
 assert.doesNotMatch(log,/nav:(?:bearingTo|plot|pilot):p1/);
 n.route='p1';
 v.openLetter();
 const canvas=nodes.navMap;
 assert.deepEqual(canvas._ink,paperPoint(29.5,19));assert.ok(!nodes.inkRun.disabled);
 assert.ok(!canvas._points.some(p=>p.id===1));
 assert.ok(!canvas._labels.some(p=>p.point.id===1));
 const target=paperPoint(29.5,19);
 const [clientX,clientY]=plotSpace(canvas).at(target);
 const before=structuredClone(n);
 canvas.onmousemove({clientX,clientY});
 assert.deepEqual(canvas._ink,paperPoint(29.5,19));assert.ok(!nodes.inkRun.disabled);
 canvas.onclick({clientX,clientY});
 assert.deepEqual(canvas._ink,target);
 assert.notDeepEqual(target,{x:berths[1].x,z:berths[1].z});
 assert.equal(nodes.paperRun.textContent,'从纸位　056° · 34.8 海里');
 canvas.onmousemove({clientX:600,clientY:130});
 assert.equal(nodes.paperRun.textContent,'从纸位　056° · 34.8 海里');
 assert.deepEqual(n,before);
});

test('无旧信的港档和已认港的航次都能开日志、独立缩放、画图、微调及保向',t=>{
 const {c,n,v,nodes,key}=desk(t);
 c.trips=5;c.visited=[0,1,2];c.at=n.home=2;
 const base=berths[2],oldPin=paperPoint(29.5,19);
 n.passage={port:true,pin:oldPin};
 n.route='p1';
 Object.assign(n.plot,{...paperPoint(3.6,-2.1,base),fixX:base.x,fixZ:base.z});markOrigin(n,n.plot);
 assert.match(seaMap(c),/nav:letter.{0,1200}航次日志/s);
 const html=seaMap(c,'course',true,false,null,true);
 assert.match(html,new RegExp(base.name+'外锚地起算'));
 assert.doesNotMatch(html,/旧货单|29\.5|0\.7 海里/);
 v.openLetter();const canvas=nodes.navMap;
 assert.deepEqual(canvas._ink,logPin(n,berths[1]));
 const mark={...canvas._ink},w=plotSpace(canvas).k;
 key('Equal');assert.ok(plotSpace(canvas).k>w);
 key('Minus');assert.equal(plotSpace(canvas).k,w);
 key('Digit0');assert.equal(plotSpace(canvas).k,w);
 assert.deepEqual(canvas._ink,mark);
 const target=paperPoint(-7.9,-5.3,base);
 canvas.logZoom('all');
 const [clientX,clientY]=plotSpace(canvas).at(target);
 canvas.onclick({clientX,clientY});
 assert.deepEqual(canvas._ink,target);assert.equal(v.sheet,0);
 assert.equal(nodes.paperRun.textContent,'从纸位　'+heading(direction(sheetOrigin(n),target))+' · 11.9 海里');
 canvas.logZoom('fit');
 const point=[616,431],anchored=paperUnder(canvas,point);
 canvas.onwheel({clientX:616,clientY:431,deltaY:-1,stopPropagation(){},preventDefault(){}});
 assert.ok(dist(anchored,paperUnder(canvas,point))<1e-7);
 canvas.onpointerdown({clientX:616,clientY:431,button:0,pointerId:1});
 const end={clientX:776,clientY:511,pointerId:1};
 canvas.onpointerup(end);canvas.onclick(end);
 assert.ok(dist(anchored,paperUnder(canvas,[776,511]))<1e-7);
 assert.deepEqual(canvas._ink,target);
 key('ArrowLeft');canvas.nudge('n+',true);
 assert.deepEqual(paperOffset(canvas._ink,base),{east:-8,north:-4.3});
 const leg=markSlip(n,canvas._ink);
 key('Enter');
 assert.deepEqual(n.mark,leg.pin);
 assert.ok(Math.abs(n.hold-leg.course)<1e-9);
 assert.deepEqual(n.passage.pin,oldPin);
 assert.equal(n.path.length,0);
 delete n.passage;
 v.openLetter();assert.equal(v.letter,true);
 assert.deepEqual(nodes.navMap._ink,leg.pin);
 key('ArrowDown');key('Enter');
 assert.ok(!n.passage);
 assert.deepEqual(paperOffset(n.mark,base),{east:-8,north:-4.4});
});

test('战时海图和日志只量距，不查实船或敌情，不下航令，战时实测优先于接战前的记录',t=>{
 const {c,n,nodes}=desk(t);
 c.battle={};n.plot.battleAt=0;
 Object.defineProperty(n,'fleet',{get(){throw Error('试量读取了实船')}});
 Object.defineProperty(n,'pursuit',{get(){throw Error('试量读取了追兵')}});
 const html=log=>seaMap(c,'auto',false,false,null,log);
 assert.match(html(false),/接战前的航行记录/);
 assert.equal(paperLog(n).source,'接战前的记录');
 c.battle.observation={at:16};n.lastFix={at:16,precision:65,combat:true};
 assert.match(html(false),/战时测位记录/);
 assert.equal(paperLog(n).source,'战时测位记录');
 const original=structuredClone([n.mark,n.plot,n.survey,n.passage,n.path,n.hold,n.route,n.lastFix]);
 for(const log of [false,true]){
  const page=html(log);
  assert.match(page,/战时只读/);
  assert.doesNotMatch(page,/nav:(?:ink|bearingTo|method|remeasure|pilot|plot|guide)\b/);
  const canvas=document.createElement('canvas'),event={clientX:908,clientY:504,preventDefault(){},stopPropagation(){}};
  const fail=()=>assert.fail('战时下达了航令');
  mountPlotter(canvas,c,berths[1],false,2,fail,null,null,log);
  const u=plotSpace(canvas).k;
  if(!log){
   canvas.oncontextmenu(event);assert.ok(canvas._paper.foot);
   canvas.onmousemove({...event,clientX:1010});assert.match(nodes.scaleReading.textContent,/从尺脚/);
  }
  const base=sheetOrigin(n);
  canvas.onclick({...event,shiftKey:true});assert.deepEqual(sheetOrigin(n),base);
  canvas.onclick(event);
  assert.ok(canvas._points.every(p=>p.kind==='port'&&p.id===0));
  if(log){
   assert.ok(canvas._ink);
   assert.match(nodes.paperRun.textContent,/从纸位/);
   assert.ok(canvas.logZoom('in'));assert.ok(plotSpace(canvas).k>u);
  }
 }
 assert.deepEqual([n.mark,n.plot,n.survey,n.passage,n.path,n.hold,n.route,n.lastFix],original);
});
