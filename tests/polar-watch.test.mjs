import {test} from 'node:test';
import assert from 'node:assert/strict';
import {D,angle,dist} from '../src/math.js';
import {startCareer} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {Convoy} from '../src/game/voyage.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {markOrigin,sheetOrigin} from '../src/game/paperLog.js';
import {polarAngles,dialStamp,meridianX,northStar,northDegree,eastDegree,ringOffset,ringReference,isRing,inMirror,
 takeRing,observePole,watchSeconds,ringPrints,turnHair,paperCopy} from '../src/game/polarSight.js';
import {freshLens,lensOK,lastPlate,expose,enterCross} from '../src/game/emberLens.js';
import {openGlass,closeGlass,glassAim,drawGlass,glassKeys,adjustGlass} from '../src/ui/skyGlass.js';
import {refreshBench,sightValues,tripShutter,handAngle,annotate,setHair,useSight,setPlate} from '../src/ui/meridianWatch/mechanism.js';
import {lever,grasp,pull,settleDial,releaseKey} from '../src/ui/meridianWatch/controls.js';
import {mountPage} from '../src/ui/meridianWatch/pages.js';
import {circleText} from '../src/ui/meridianWatch/display.js';
import {walkKeys} from '../src/ui/walkDeck.js';
import {Voyage} from '../src/ui/voyage.js';

const exact=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
function rig(t){
 const prev=Object.getOwnPropertyDescriptor(globalThis,'document');
 const node={dataset:{},classList:{toggle(){},remove(){},add(){}},replaceChildren(){}};
 globalThis.document={getElementById:()=>node};
 t.after(()=>prev?Object.defineProperty(globalThis,'document',prev):delete globalThis.document);
 const c=startCareer({seed:47,lead:'freight',pack:meridianChapter,emberKit:true});
 const convoy=new Convoy(c),{n,lead}=convoy;
 c.firstRun.lesson='skip';
 const display=[];
 const meridian={layers(){return {draw(q){display.push([q.mode,q.film,q.alt])},dispose(){display.push(null)}}},
  chart(root,state,actions){this.chartPage={state,actions};return ()=>this.chartClose=true},
  book(root,state,actions){this.bookPage={state,actions};return ()=>this.bookClose=true}};
 const a={c,meridian,W:1440,H:900,scale:1,options:{reduced:false},say(msg){this.msg=msg},persist(){this.saved=serialized(c)},audio:{play(){}}};
 const view={cameraMoving:false};
 const tool={key:'glass',yaw:.31,pivot:[3,2,4],bench:{visible:true},head:{rotation:{y:0}}};
 const v={a,view,c,n,lead,convoy,display,mode:'pilot',look:.2,tilt:.01,keys:new Set(),panel:'',
  friends:[{model:{userData:{helmSeat:{walk:{tools:[tool]}}}}}],
  releaseMark(){},resetInput(){this.keys.clear();this.drag=null},
  openMeridian(name,index){this.next=[name,index]},
  action(key){this.last=key;if(key==='sight')openGlass(this);if(key==='foldGlass')closeGlass(this)}};
 return Object.assign(v,{node,tool,meridian});
}
function key(v,code,shiftKey=false){
 const e={code,shiftKey,preventDefault(){this.stop=true}};
 assert.ok(glassKeys(v,e));assert.ok(e.stop);
 releaseKey(v,code);
}
function render(v,count=1){
 for(let i=0;i<count;i++){
  glassAim(v,.05);sightValues(v,v.instrument);drawGlass(v);
 }
}
function issue(v){
 openGlass(v);
 const q=v.instrument;
 q.az=northStar-v.lead.h;
 q.alt=35;
 key(v,'KeyG');render(v,16);
 assert.equal(q.ready,true);
 return q;
}
test('the navigation sphere and the printed meridian use one time convention including carried days',()=>{
 const t=13*3600+40*60;
 assert.equal(circleText(ringReference(t)),'60° 03′ 41″');
 assert.equal(dialStamp(t),'第1日 13:40:00.0');
 assert.equal(dialStamp(86399.98),'第2日 00:00:00.0');
 assert.equal(watchSeconds({day:2,time:4500}),86400+19.5*3600);
 const a=polarAngles({x:meridianX-eastDegree*(10*60+57)/3600,z:-northDegree*8/60},t);
 assert.equal(circleText(a.ring),'59° 52′ 44″');assert.equal(circleText(a.height),'35° 08′ 00″');
 for(const x of [-79000,0,39000,140000])for(const z of [-79000,0,55000])for(const clock of [0,1,26999,84527,900000]){
  const {ring,height}=polarAngles({x,z},clock);
  exact(meridianX+ringOffset(ring,ringReference(clock))*eastDegree,x,.001);
  exact((35-height)*northDegree,z,.001);
  exact(ringOffset(ring+180,ringReference(clock)),ringOffset(ring,ringReference(clock)));
 }
});
test('the measured ray is free, the hinge is fixed and the original stance is restored',t=>{
 const v=rig(t);
 openGlass(v);const q=v.instrument;
 assert.deepEqual(q.tool.pivot,[3,2,4]);assert.equal(q.az,.31);
 v.view.cameraMoving=true;render(v,25);
 assert.equal(q.ready,false);assert.equal(v.display.length,0);
 v.view.cameraMoving=false;render(v,13);
 assert.equal(q.ready,true);assert.equal(v.tool.bench.visible,false);
 const now=q.az;
 grasp(v,{clientX:720,clientY:405,button:0});pull(v,{clientX:822,clientY:365});settleDial(v);render(v);
 assert.ok(q.az>now+.25&&q.pitch>0);
 assert.equal(v.tool.head.rotation.y,-(q.az-.31));
 key(v,'KeyV');render(v,16);assert.equal(q.mount,0);assert.ok(v.tool.bench.visible);
 key(v,'KeyV');render(v,16);assert.equal(q.mount,1);
 const saved=q.az;key(v,'KeyR');
 assert.equal(v.instrument,null);assert.equal(v.view.sextant,null);
 assert.equal(v.display.at(-1),null);assert.ok(v.tool.bench.visible);assert.equal(v.tool.head.rotation.y,0);
 assert.equal(v.look,.2);assert.equal(v.tilt,.01);
 openGlass(v);assert.equal(v.instrument.az,saved);
});
test('an eyepiece can be used before installing a film, during a storm or with no sheets left',t=>{
 const v=rig(t);
 openGlass(v);render(v,14);const q=v.instrument;
 const before=structuredClone(v.n.ember);
 key(v,'Enter');key(v,'KeyG');render(v,15);key(v,'Enter');
 assert.deepEqual(v.n.ember,before);
 key(v,'KeyG');render(v,9);assert.equal(q.film,0);
 key(v,'KeyG');q.az=northStar-v.lead.h;q.alt=35;
 for(const weather of ['fog','wind']){
  v.convoy.weather=weather;render(v,10);assert.ok(tripShutter(v,q));assert.deepEqual(v.n.ember,before);
 }
 v.convoy.weather='';q.az+=.02;q.alt=34.20;
 render(v);key(v,'Enter');assert.equal(v.n.ember.left,2);
 assert.equal(q.mode,'glow');assert.equal(q.plate.alt,34.2);
 key(v,'Enter');key(v,'Enter');assert.equal(v.n.ember.left,2);
 const p=structuredClone(q.plate);
 assert.ok(!('x' in p)&&!('z' in p)&&!('thread' in p));
 const copy=paperCopy(p);assert.deepEqual(Object.keys(copy).sort(),['alt','clock','combat','thread']);
 key(v,'KeyT');assert.equal(q.mode,'plate');
 key(v,'Digit3');adjustGlass(v,1);exact(q.thread,1/3600);
 key(v,'Period');exact(q.thread,2/3600);
 key(v,'KeyZ');assert.equal(q.zoom,4);
 key(v,'KeyZ');assert.equal(q.zoom,16);
 setHair(q,-1,-1);annotate(v,q);assert.equal(q.plate.thread,45);
 const saved=parseArchive(v.a.saved).campaign??parseArchive(v.a.saved);
 assert.equal(saved.cruise.ember.prints[0].thread,45);
 exact(handAngle(-1,0),90);exact(handAngle(1,0),270);
 delete q.plate.thread;assert.deepEqual(q.plate,p);
 key(v,'KeyT');key(v,'KeyG');render(v,10);assert.ok(tripShutter(v,q));assert.equal(v.n.ember.left,2);
 for(let i=1;i<=2;i++){
  v.n.time=i;render(v);assert.equal(tripShutter(v,q),'');
  useSight(v,q);key(v,'KeyG');render(v,10);
 }
 assert.equal(v.n.ember.left,0);assert.ok(!q.loaded);
 key(v,'KeyT');key(v,'BracketLeft');assert.equal(q.plate.at,1);
 key(v,'BracketLeft');assert.equal(q.plate.at,0);
 key(v,'KeyT');render(v);assert.equal(q.mode,'sight');assert.ok(q.ready);
});
test('a careful sight is repeatable, with small, persistent watch and calibration errors',t=>{
 const v=rig(t),n=v.n,p=n.fleet[0];
 const error=s=>Math.hypot((s.height-35)*northDegree+p.z,meridianX+ringOffset(s.ring,ringReference(s.clock))*eastDegree-p.x);
 for(const time of [0,13,18,600,840,3600,8999]){
  n.time=time;
  const coarse=observePole(n,'',null),fine=observePole(n,'',null,true);
  assert.deepEqual(observePole(n,'',null),coarse);
  assert.ok(error(coarse)<160);
  assert.ok(error(fine)<55);
  assert.ok(Math.abs(fine.height-(35-p.z/northDegree))<Math.abs(coarse.height-(35-p.z/northDegree)));
 }
 const s=observePole(n,'',null);s.visible=true;
 assert.ok(inMirror(northStar,0,s.height+2,s,24));
 assert.ok(!inMirror(northStar,0,s.height+2,s,1.5));
 assert.ok(!inMirror(northStar+Math.PI,0,s.height,s,24));
});
test('the paper gets public readings only, free marks survive small and large mistakes',t=>{
 const v=rig(t),q=issue(v);
 key(v,'Enter');key(v,'KeyT');q.thread=60;lever(v,'ink');
 const original=structuredClone(v.n.fleet);
 const n=v.n,p={x:13411,z:24019},b=v.meridian;
 let end=null;
 const dispose=mountPage(v,v.node,'atlas',()=>{},(a,f)=>end=[a,f]);
 const {state,actions}=b.chartPage;
 assert.equal(state.pencil,null);assert.deepEqual(Object.keys(state.key),[]);
 assert.deepEqual(Object.keys(state).sort(),['key','pencil','ports','readOnly','sites']);
 assert.equal(actions.mark({x:NaN,z:0}),false);
 assert.ok(actions.mark(p));assert.deepEqual(sheetOrigin(n),p);
 assert.deepEqual(parseArchive(v.a.saved).cruise.ember.pencil,p);
 assert.equal(actions.steer({x:0,z:0},p).length,2);assert.deepEqual(end,[{x:0,z:0},p]);
 const prior=structuredClone(n.plot);
 n.time+=90;const off={x:52000,z:42500};
 assert.ok(actions.mark(off));assert.deepEqual(n.plot,prior);
 assert.deepEqual(n.fleet,original);assert.deepEqual(sheetOrigin(n),off);
 assert.ok(actions.mark(null));assert.ok(!n.ember.pencil);dispose();
 assert.equal(actions.mark(p),false);
 const release=mountPage(v,v.node,'almanac',()=>{});
 const page=b.bookPage;
 assert.equal(page.state.plates[0].thread,60);assert.ok(!('ring' in page.state.plates[0]));
 assert.equal(page.actions.reference(q.plate.clock),ringReference(q.plate.clock));
 page.actions.read(5);assert.equal(v.next,undefined);
 page.actions.read(0);assert.deepEqual(v.next,['plate',0]);release();
 assert.equal(b.chartClose,true);assert.equal(b.bookClose,true);
 v.tactical=true;v.n=structuredClone(n);mountPage(v,v.node,'atlas',()=>{});
 assert.equal(b.chartPage.state.readOnly,true);
 assert.notEqual(b.chartPage.state.key,state.key);
 for(const write of ['mark','steer','glass'])assert.equal(typeof b.chartPage.actions[write],'undefined');
});
test('a legacy double impression and a singlestar plate can coexist without corrupting navigation',t=>{
 const {n}=rig(t),e=n.ember=freshLens();
 const legacy={at:0,t:0,pair:[{body:'sun',name:'太阳',alt:35},{body:'moon',name:'月亮',alt:45}]};
 assert.ok(expose(e,legacy));
 n.time=5;
 const p=takeRing(n,observePole(n,'',null),34);
 assert.ok(expose(e,p,true));assert.deepEqual(lastPlate(n),legacy);
 const [plate]=ringPrints(n);assert.equal(plate.combat,true);
 assert.equal(turnHair(e,p,50),false);assert.equal(turnHair(e,plate,Infinity),false);
 assert.ok(turnHair(e,plate,180));assert.ok(lensOK(e));
 for(const changes of [{at:-1},{clock:Infinity},{alt:91},{thread:360},{ring:-1},{x:1},{z:0},{combat:'1'}]){
  assert.equal(isRing({...plate,...changes}),false);
 }
 assert.equal(lensOK({...e,setAt:-1}),false);
 markOrigin(n,null);assert.ok(enterCross(n,{x:0,z:0},plate));
 assert.deepEqual(sheetOrigin(n),{x:0,z:0});
});
test('the case, the observation glass and the stores follow the same sheet in both views',t=>{
 const v=rig(t),seen=[];
 v.tool.setLens=(x,n,a)=>seen.push([x,n,a]);
 refreshBench(v);refreshBench(v);assert.deepEqual(seen,[[0,3,30]]);
 openGlass(v);key(v,'KeyV');render(v,8);key(v,'KeyG');render(v,13);
 assert.deepEqual(seen.at(-1),[1,3,30]);
 key(v,'Period');render(v,3);assert.deepEqual(seen.at(-1),[1,3,31]);
 key(v,'KeyR');refreshBench(v);assert.deepEqual(seen.at(-1),[1,3,31]);
 openGlass(v);const q=v.instrument;
 assert.equal(q.loaded,true);assert.equal(q.film,1);
 q.az=northStar-v.lead.h;q.alt=35;render(v,25);
 key(v,'Enter');assert.equal(v.n.ember.left,2);
 key(v,'KeyR');refreshBench(v);assert.deepEqual(seen.at(-1),[0,2,35]);
 v.n.ember.left=3;refreshBench(v);assert.deepEqual(seen.at(-1),[0,3,35]);
});
test('the physical shutter uses the displayed frame, with occlusion separate from bad angular readings',t=>{
 const v=rig(t),q=issue(v),{n}=v;
 const shots=()=>n.ember.prints.length;
 q.layers.canExpose=()=>false;
 assert.equal(tripShutter(v,q),'星光被遮');assert.equal(shots(),0);assert.equal(n.ember.left,3);
 q.layers.canExpose=()=>true;
 key(v,'KeyH');render(v);
 assert.equal(q.prism,90);
 key(v,'KeyH');render(v);
 assert.equal(q.prism,180);
 const presented=q.presented;
 const {az,pitch}=presented;
 assert.ok(Math.abs(angle(az-northStar))<1e-8);
 key(v,'Period');render(v);const previous=q.alt;
 key(v,'Period');assert.equal(q.alt,previous+1);
 assert.equal(presented.az,az);assert.equal(presented.pitch,pitch);
 assert.equal(tripShutter(v,q),'');assert.equal(q.plate.alt,previous);
 const after=q.plate.clock,dir=q.plate.ring;
 assert.equal(shots(),1);assert.equal(n.ember.left,2);
 mountPage(v,v.node,'almanac',()=>{});
 assert.equal(v.meridian.bookPage.state.clock,after);
 assert.equal(v.meridian.bookPage.state.plates[0].clock,after);
 n.time+=30;v.lead.h+=.29;render(v,40);
 assert.equal(q.clock,after);assert.equal(q.ring,dir);assert.equal(q.glow,1);
 key(v,'KeyT');key(v,'Period',true);render(v);
 const saved=parseArchive(v.a.saved);
 assert.equal(ringPrints(saved.cruise)[0].thread,1/3600);
 assert.equal(q.clock,after);assert.equal(q.ring,dir);
});
test('R and M work off the wheel and never leak movement into the helm',t=>{
 for(const [code,expected] of [['KeyR','sight'],['KeyM','map']]){
  const v=rig(t);v.foot={pose:[4,5,6]};const w=v.foot;
  assert.equal(walkKeys(v,{code,preventDefault(){}}),true);
  assert.equal(v.foot,null);assert.equal(v.awayStep,w);assert.equal(v.last,expected);
 }
 const a={x:-100,z:-200},b={x:200,z:200};
 const v=rig(t);v.recordPoint=p=>v.point=p;
 assert.equal(Voyage.prototype.steerSheet.call(v,b,a),true);
 exact(angle(v.n.hold-Math.atan2(400,300)),0);
 assert.equal(dist(v.point,b),0);v.awayStep={};
 assert.equal(Voyage.prototype.steerSheet.call(v,b,a),false);
});
