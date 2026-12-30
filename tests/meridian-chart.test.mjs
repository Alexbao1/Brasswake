import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountMeridian} from '../src/ui/meridianChart/index.js';
import {WindowOnPaper,station,degrees,dialLabel,entry,readEntry,stepEntry,pageFor,leg} from '../src/ui/meridianChart/paper.js';
import {layout} from '../src/ui/meridianChart/face.js';
import {ticks} from '../src/ui/meridianChart/marks.js';
import {bounds,berths,islets} from '../src/game/archipelago.js';
import {baySites} from '../src/game/world/baySites.js';
import {roadsteads} from '../src/game/world/roadsteads.js';
import {lights} from '../src/game/lights.js';
import {beaconGlass} from '../src/game/beaconGeometry.js';

const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b);
const at=(p,q)=>{near(p.x,q.x);near(p.z,q.z)};
const sample={x:39000-657/3600*91024.175,z:-14816};
const guarded=()=>new Proxy({},{
 get(_,prop){throw Error('航次不允许读取 '+String(prop))},
 set(){throw Error('航次不可写')},
 ownKeys(){throw Error('航次不可展开')}
});

// Run the same pointer, key, DOM and paint paths without a window or a
// graphics driver. A native Canvas2D factory can also replay this fixture.
function canvasStub(){
 const canvas={width:300,height:150,labels:[],strokes:0};
 const c=new Proxy({canvas,clearRect(){canvas.labels=[]},
  fillText(s,x,y){canvas.labels.push({s,x,y})},stroke(){canvas.strokes++},
  createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
  createLinearGradient(){return {addColorStop(){}}},createPattern(){return '#000'}
 },{get:(t,k)=>t[k]??(()=>{})});
 canvas.getContext=()=>c;
 return canvas;
}
export function chartBench(w=1280,h=720,options={}){
 const {make=canvasStub,ratio=1}=options;
 const state=options.state??{key:guarded(),pencil:null,sites:[],ports:[0],readOnly:false};
 const rect={left:17,top:29,width:w,height:h},calls=[],jobs=new Map(),listeners=new Set();
 let id=0,desk,sheet,coast,buttons,output;
 const flush=()=>{for(const [i,job] of jobs){jobs.delete(i);job()}};
 const doc={createElement(){return make(192,192)}};
 function target(node={}){
  const handlers=new Map(),capture=new Set();
  return Object.assign(node,{style:{},dataset:{},ownerDocument:doc,attrs:{},value:'',textContent:'',
   setAttribute(k,v){this.attrs[k]=v},
   getBoundingClientRect:()=>({...rect}),
   focus(){doc.activeElement=this},select(){},
   setPointerCapture(i){capture.add(i)},hasPointerCapture:i=>capture.has(i),releasePointerCapture(i){capture.delete(i)},
   remove(){this.detached=true},
   addEventListener(k,f){handlers.set(k,f);listeners.add(f)},
   removeEventListener(k,f){assert.equal(handlers.get(k),f);handlers.delete(k);listeners.delete(f)},
   emit(k,e={}){const event={target:this,preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true},...e};
    handlers.get(k)?.(event);flush();return event}
  });
 }
 const win=doc.defaultView=target({devicePixelRatio:ratio,requestAnimationFrame(f){jobs.set(++id,f);return id},
  cancelAnimationFrame:i=>jobs.delete(i),ResizeObserver:class{
   constructor(cb){this.cb=cb}
   observe(){listeners.add(this.cb)}
   disconnect(){listeners.delete(this.cb)}
  }});
 const root={
  set innerHTML(v){
   this.markup=v;
   buttons=Object.fromEntries([...v.matchAll(/data-paper="(\w+)"/g)].map(([,key])=>{
    const node=target();node.hidden=true;node.dataset.paper=key;return [key,node];
   }));
   sheet=target(make(300,150));coast=target(make(300,150));output=target();
   desk=target({querySelector:q=>q==='#meridianSheet'?sheet:q==='#meridianCoast'?coast:q==='output'?output:
    buttons[q.match(/"(\w+)"/)[1]]});
  },
  querySelector:q=>q==='#meridianDesk'?desk:null
 };
 const actions={
  mark(p){calls.push(['mark',p]);if(options.refuse)return false;state.pencil=p},
  steer(q,p){calls.push(['steer',q,p])},close(){calls.push(['close'])},book(){calls.push(['book'])},
  glass(){calls.push(['glass'])},legacy(){calls.push(['legacy'])},...options.actions
 };
 const off=mountMeridian(root,state,actions);
 const page=pageFor(state);
 const fire=(k,p,props={})=>sheet.emit(k,{clientX:p.x+rect.left,clientY:p.y+rect.top,
  button:0,pointerId:1,isTrusted:true,...props});
 const click=(p,props={})=>{fire('pointerdown',p,props);fire('pointerup',p,props)};
 const drag=(a,b,props={})=>{fire('pointerdown',a,props);fire('pointerup',b,props)};
 const key=(code,props={})=>desk.emit('keydown',{target:doc.activeElement,code,...props});
 const press=id=>{
  const el=buttons[id];
  assert.ok(el&&!el.hidden&&!el.disabled,id+' 不可用');
  el.focus();return el.emit('click');
 };
 const type=(id,v)=>{
  const el=buttons[id];assert.equal(el.hidden,false);
  el.focus();el.value=String(v);el.emit('input');
 };
 const line=(tool,d,m,s,side)=>{
  press(tool);if(side)press(side);
  type('deg',d);type('min',m);type('sec',s);key('Enter');
 };
 return {root,desk,win,sheet,coast,doc,press,fire,click,drag,key,line,type,buttons,output,off,rect,calls,state,
  page,view:page.view,flush,listeners,labels:()=>sheet.labels.map(l=>l.s),
  resize(width,height){Object.assign(rect,{width,height});win.emit('resize')}
 };
}

test('两把独立的边尺在全图、伸缩与两端都服从同一地理，刻度过零与进位',()=>{
 const v=new WindowOnPaper(1440,900);
 near(station('lat',35+8/60),sample.z);near(station('mer',-657/3600),sample.x);
 near(station('lat',35),0);near(station('mer',0),39000);
 assert.equal(dialLabel('lat',sample.z),'35°08′00″');
 assert.equal(dialLabel('mer',sample.x),'西 10′57″');
 assert.equal(dialLabel('mer',39000),'旧都');
 for(const [t,limits] of [['lat',[bounds.top,bounds.bottom]],['mer',[bounds.left,bounds.right]]]){
  for(let i=0;i<=200;i++){
   const x=limits[0]+(limits[1]-limits[0])*i/200;
   near(station(t,degrees(t,x)),x);
   near(readEntry(t,entry(t,x)).v,x,i>0&&i<200 ? .16 : .31);
  }
  for(const k of [v.max,.045,.008,v.min]){
   v.move(39000,0,k);
   const labels=ticks(v,t).filter(p=>p.caption);
   assert.ok(labels.length>1);
   for(const {caption,pos} of labels){
    const p=v.world({x:pos,y:pos});
    assert.equal(caption,dialLabel(t,t==='lat'?p.z:p.x,true));
   }
  }
 }
 assert.deepEqual(stepEntry('mer',{digits:['0','0','1'],side:-1},2),{digits:['0','00','01'],side:1});
 assert.deepEqual(stepEntry('lat',{digits:['34','59','59.9'],side:1},.1),{digits:['35','00','00'],side:1});
 assert.equal(readEntry('lat',{digits:['35','60',''],side:1}).error,'刻度无效');
 assert.equal(readEntry('mer',{digits:['09','',''],side:1}).error,'图外');
});
test('先落任意一线，错标、改线和擦线都不代填或纠正纸位，两点量向才可发令',()=>{
 const b=chartBench();
 assert.equal(b.page.marks.length,0);assert.deepEqual(b.calls,[]);
 assert.ok(b.labels().includes(berths[0].name)&&b.labels().includes(berths[1].name));
 b.line('mer',0,10,57,'west');
 assert.equal(b.page.marks.length,1);near(b.page.marks[0].v,sample.x);
 b.line('lat',35,8,0);
 assert.equal(b.page.marks.length,2);near(b.page.marks[1].v,sample.z);
 assert.deepEqual(b.calls,[]);
 const wrong={x:sample.x+14.73,z:sample.z-27.8};
 b.key('Digit1');b.click(b.view.project(wrong));
 at(b.calls[0][1],wrong);
 b.press('lat');b.click(b.view.project(sample));
 assert.equal(b.buttons.deg.value,'35');
 b.key('BracketRight');b.key('Enter');
 near(b.page.marks[1].v,sample.z-111120/3600);
 assert.equal(b.calls.length,1);
 b.press('del');b.click(b.view.project({...sample,x:sample.x+2500}));
 assert.equal(b.page.marks.length,2);
 b.key('KeyZ',{ctrlKey:true});assert.equal(b.page.marks.length,3);at(b.state.pencil,wrong);
 b.press('rule');b.click(b.view.project(sample));
 assert.ok(b.buttons.steer.hidden);
 b.click(b.view.project(berths[1]));
 assert.ok(b.labels().includes('058°   20.6 海里'));
 assert.equal(b.calls.length,1);
 b.press('steer');assert.equal(b.calls[1][0],'steer');at(b.calls[1][1],berths[1]);at(b.calls[1][2],sample);
 b.calls[1][2].x=0;at(b.page.selected.p,sample);
 b.off();
});
test('度分秒独立输入、无效值、空值、重开与改线撤销，键盘不穿透',()=>{
 const b=chartBench();b.press('lat');
 assert.ok(b.buttons.apply.disabled);
 for(const i of ['deg','min','sec'])assert.equal(b.buttons[i].value,'');
 b.type('deg','35');b.type('sec','60');
 assert.ok(b.buttons.apply.disabled);assert.equal(b.output.textContent,'刻度无效');
 b.key('Enter');assert.equal(b.page.marks.length,0);
 b.type('sec','59.90');
 const typed=b.key('Digit1');
 assert.ok(typed.stopped&&!typed.prevented);assert.equal(b.page.tool,'lat');
 b.key('ArrowUp',{shiftKey:true});
 assert.equal(b.buttons.min.value,'01');assert.equal(b.buttons.sec.value,'00');
 b.key('Enter');near(b.page.marks[0].v,-1852);
 b.press('more');b.press('apply');near(b.page.marks[0].v,-1852-111120/3600);
 b.press('undo');near(b.page.marks[0].v,-1852);
 b.press('fresh');assert.equal(b.page.selected,null);
 b.type('deg',35);b.type('min',31);
 b.off();assert.equal(b.listeners.size,0);
 const n=chartBench(1440,900,{state:b.state});
 assert.equal(n.page.tool,'lat');assert.equal(n.buttons.min.value,'31');
 n.press('apply');near(n.page.marks[1].v,-31*1852);
 assert.ok(Math.abs(n.view.project({x:0,z:-31*1852}).y-450)<1);
 n.press('undo');assert.equal(n.page.marks.length,1);
 n.key('Tab');assert.equal(n.doc.activeElement,n.buttons.close);
 n.key('KeyR');n.key('KeyL');n.press('legacy');n.key('KeyM');
 assert.deepEqual(n.calls,[['glass'],['book'],['legacy'],['close']]);
 assert.ok(n.desk.emit('keyup').stopped);
 n.off();n.off();assert.equal(n.listeners.size,0);
});

test('空处拖图、双指与滚轮以指针为轴，松手时收笔，临时尺与拖动可取消',()=>{
 const b=chartBench(1440,900,{ratio:1.5});
 const a={x:615,y:409},q={x:878,y:481},v=b.view;
 assert.equal(b.sheet.width,2160);
 const world=v.world(a),k=v.k;
 b.fire('wheel',a,{deltaY:-140});assert.ok(v.k>k);at(v.world(a),world);
 b.drag(a,q);at(v.world(q),world);
 b.click(q);at(b.state.pencil,world);
 const first=b.state.pencil;
 b.fire('pointerdown',q);b.fire('pointermove',a);assert.equal(b.calls.length,1);
 b.fire('lostpointercapture',a);assert.equal(b.calls.length,1);at(b.state.pencil,first);
 b.drag(q,a);
 at(b.state.pencil,v.world(a));assert.equal(b.calls.length,2);
 b.press('undo');at(b.state.pencil,world);
 b.drag(q,a,{shiftKey:true});at(v.world(a),world);at(b.state.pencil,world);
 const gap=v.world({x:(a.x+q.x)/2,y:(a.y+q.y)/2});
 const prior=v.k;
 b.fire('pointerdown',a);b.fire('pointerdown',q,{pointerId:2});
 const tip={x:q.x+82,y:q.y};
 b.fire('pointermove',tip,{pointerId:2});
 b.fire('pointerup',tip,{pointerId:2});b.fire('pointerup',a);
 at(v.world({x:(a.x+tip.x)/2,y:(a.y+tip.y)/2}),gap);
 assert.ok(v.k>prior);assert.equal(b.calls.length,3);
 b.key('Digit4');b.click(a);assert.ok(b.page.temp);
 b.click(q,{button:2});assert.equal(b.page.temp,null);
 b.click(a);b.key('Escape');assert.equal(b.page.temp,null);assert.equal(b.calls.length,3);
 b.click(a);b.click(q);const firstEnd=b.page.selected.q;
 b.drag(q,tip);at(b.page.selected.q,v.world(tip));
 b.press('undo');at(b.page.selected.q,firstEnd);
 b.press('del');b.click({x:(a.x+q.x)/2,y:(a.y+q.y)/2});
 assert.ok(!b.page.marks.some(m=>m.kind==='rule'));
 b.off();
});
test('多圈纸位与撤销、拒绝落点、宿主换纸位、跨航次隔离',()=>{
 const b=chartBench(),u={x:508,y:192},v={x:803,y:339};
 b.click(u);b.click(v);b.key('Digit5');b.click(v);at(b.state.pencil,b.view.world(u));
 b.click(u);assert.equal(b.state.pencil,null);assert.equal(b.calls.at(-1)[1],null);
 b.press('undo');at(b.state.pencil,b.view.world(u));
 b.line('lat',35,2,0);b.key('Equal');b.off();
 const n=chartBench(1280,720,{state:b.state});
 assert.equal(n.page.marks.length,2);assert.ok(n.page.history.length);
 n.key('Digit1');n.click(v);const previous=n.state.pencil;
 n.off();
 const reject=chartBench(1280,720,{state:n.state,refuse:true});
 reject.click(u);at(reject.page.marks.at(-1).p,previous);at(reject.state.pencil,previous);
 reject.off();
 n.state.pencil={x:-123,z:743};
 const after=chartBench(1280,720,{state:n.state});
 assert.deepEqual(after.page.marks.map(a=>a.kind),['lat','pin']);
 assert.deepEqual(after.page.marks[1].p,n.state.pencil);
 assert.equal(after.page.history.length,0);after.off();
 const clean=chartBench();assert.equal(clean.page.marks.length,0);clean.off();
});
test('战时另纸可量、可擦、可查历书，不能落入航次、发令或开仪器',()=>{
 const b=chartBench(),p={x:618,y:312},q={x:786,y:471};
 b.click(p);b.line('lat',35,20,0);b.off();
 const state=Object.freeze({...b.state,readOnly:true});
 const t=chartBench(1280,720,{state});
 assert.ok(!t.buttons.glass&&!t.buttons.steer);assert.ok(t.labels().includes('战时试画'));
 t.press('del');t.click(t.view.project(state.pencil));assert.deepEqual(t.page.marks.map(m=>m.kind),['lat']);
 t.press('pin');t.click(q);
 t.line('mer',0,22,58,'east');
 t.key('KeyR');t.press('rule');t.click(q);t.click(p);
 t.press('book');t.press('legacy');
 assert.deepEqual(t.calls,[['book'],['legacy']]);t.off();
 const again=chartBench(1280,720,{state});
 assert.equal(again.page.marks.length,4);at(again.page.selected.q,t.view.world(p));again.off();
 const normal=chartBench(1280,720,{state:b.state});
 assert.deepEqual(normal.page.marks.map(a=>a.kind),['pin','lat']);
 at(normal.page.marks[0].p,b.calls[0][1]);normal.off();
});
test('不读航次，八港公开，近湾仅已见纸标，既有灯港与独立岛可见',()=>{
 const b=chartBench();
 b.key('Home');
 for(const port of berths)assert.ok(b.labels().includes(port.name),'漏印'+port.name);
 const names=new Set(baySites.map(p=>p.name));
 const bay=baySites.find(p=>p.key==='white');
 b.view.move(bay.x,bay.z,.33);b.key('ArrowLeft');
 assert.ok(!b.labels().some(name=>names.has(name)));
 b.off();
 const state={...b.state,sites:[bay.key]};
 const n=chartBench(1280,720,{state});
 assert.deepEqual(n.labels().filter(name=>names.has(name)),[bay.name]);
 const dots=[];
 n.sheet.getContext('2d').arc=(x,y,r)=>dots.push([x,y,r]);
 const centred=(p,scale)=>{
  dots.length=0;n.view.move(p.x,p.z,scale);n.key('ArrowLeft');
  const {x,y}=n.view.project(p);
  assert.ok(dots.some(([u,v])=>Math.hypot(x-u,y-v)<1e-6),JSON.stringify(p));
 };
 for(const p of berths)centred(p,.2);
 for(const light of lights)centred(beaconGlass(light),.2);
 for(const port of roadsteads){
  centred(port,.06);
  assert.ok(n.labels().includes(port.name),port.name);
  assert.ok(islets[port.islet]);
  centred(port.lamp,.2);
 }
 n.off();
 assert.deepEqual(leg({x:0,z:0},{x:-100,z:0}),{range:100,direction:270,label:'270°   100 米'});
});
test('连续移线不改变独立纸标，新线与橡皮各可单步撤回，四边不会误报图外',()=>{
 const b=chartBench(),p={x:430,y:371},q={x:620,y:347};
 b.press('lat');b.click(p);
 const original=b.page.selected;
 b.drag(p,q);near(b.page.selected.v,b.view.world(q).z);
 b.press('undo');assert.equal(b.page.selected,original);
 b.press('fresh');b.type('deg','35');b.type('min','20');b.type('sec','11.25');b.press('apply');
 assert.equal(b.page.marks.length,2);near(b.page.selected.v,-20*1852-11.25*111120/3600);
 b.press('undo');assert.equal(b.page.marks.length,1);
 for(const [tool,a] of [['lat',bounds.top],['lat',bounds.bottom],['mer',bounds.left],['mer',bounds.right]]){
  b.press(tool);
  const lat=tool==='lat';
  b.view.move(lat?0:a,lat?a:0,b.view.max);
  b.click({x:640,y:360});
  assert.equal(b.page.selected.v,a);assert.equal(b.output.textContent,'');
  assert.equal(b.buttons.sec.attrs['aria-invalid'],'false');
  b.key('Enter');assert.equal(b.page.selected.v,a);
  b.press('undo');
 }
 assert.equal(b.calls.length,0);
 b.off();
});
test('1280×720、1440×900、宽屏及缩放的图面刻度与控件同源、不交叠，清图并重挂释放',()=>{
 for(const [w,h] of [[1280,720],[1440,900],[1920,1080],[2560,1080],[1024,576],[960,540]]){
  const b=chartBench(w,h),allowed=new Set(['glass','steer','legacy','book']);
  b.key('Home');
  for(const p of berths)assert.ok(b.labels().includes(p.name),w+'/'+p.name);
  b.press('local');
  for(const tool of ['pin','lat','mer','del','rule']){
   b.press(tool);
   const panel=layout(b.view,b.page,{allowed});
   for(const [i,a] of panel.items.entries()){
    assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=panel.w&&a.y+a.h<=panel.h,a.id);
    for(const z of panel.items.slice(i+1))assert.ok(a.x+a.w<=z.x||z.x+z.w<=a.x||a.y+a.h<=z.y||z.y+z.h<=a.y,a.id+z.id);
    near(parseFloat(b.buttons[a.id].style.width)*w/100,a.w*panel.scale);
    near(parseFloat(b.buttons[a.id].style.top)*h/100,a.y*panel.scale);
   }
  }
  b.key('KeyH');b.click({x:430,y:290});assert.equal(b.page.temp,null);
  assert.ok(Object.values(b.buttons).every(el=>el.hidden));
  b.key('KeyH');b.key('Digit1');b.resize(w+54,h+32);
  b.click({x:(w+54)/2,y:(h+32)/2});at(b.state.pencil,b.view);
  const fresh=mountMeridian(b.root,b.state,{});
  assert.ok(b.desk.detached);assert.equal(b.sheet.width,1);assert.equal(b.coast.height,1);
  b.off();fresh();assert.equal(b.listeners.size,0);
 }
});
