import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {targetOf} from '../src/game/pilotage.js';
import {contactOnPaper,markContact} from '../src/game/survey.js';
import {readContact,chartSightings} from '../src/game/sightings.js';
import {markOrigin,sheetOrigin} from '../src/game/paperLog.js';
import {direction,angle,dist} from '../src/math.js';
import {Voyage} from '../src/ui/voyage.js';
import {sightingCard,lookoutMotion} from '../src/ui/seaWatch.js';
import {contactReading,contactMotion,mapHit,mountPlotter,seaMap} from '../src/ui/seaChart.js';

function scene(id=2){
 const convoy=new Convoy(newCampaign({founder:{}})),{n,c,lead}=convoy;
 const p=targetOf(c,'e'+id);
 n.fleet.forEach((q,j)=>Object.assign(q,{x:p.x-966-j*40,z:p.z,anchored:false}));
 n.anchor='up';n.lines=false;
 Object.assign(n.plot,{x:lead.x+580,z:lead.z-420});
 return {c,n,lead,p,convoy};
}

test('瞭望 · 四个方向均随报告船视角，轮廓阶段不报船名、旗色、数量或行动目的',()=>{
 const {c,p}=scene();
 for(const [h,motion,text] of [[Math.PI,'closing','朝这边驶来'],[0,'away','正在驶离'],[-Math.PI/2,'port','向左横过'],[Math.PI/2,'starboard','向右横过']]){
  const intel=readContact(c,{...p,h,speed:3},false);
  assert.equal(intel.tier,1);assert.equal(intel.motion,motion);
  assert.equal(contactMotion(intel),text);
  assert.ok(lookoutMotion(intel).includes(text));
  const hover=contactReading({...p,intel});
  assert.ok(hover.includes(text)&&!hover.includes(p.name));
  assert.doesNotMatch(hover,/黑旗|[一二三四五六七八九十0-9] *艘|巡逻|追击|返航|据点|°|秒/);
 }
 assert.equal(lookoutMotion(readContact(c,{...p,speed:0},false)),'');
 assert.equal(contactMotion({tier:0,motion:'closing'}),'');
 assert.equal(lookoutMotion({tier:2,motion:'__proto__'}),'');
});

test('瞭望 · 六支船队保留原报告选择，失去目视不画实时方位或距离',()=>{
 for(let id=0;id<6;id++){
  const {c,n,p}=scene(id);
  n.report={id,ship:0,at:n.time};
  const brief=readContact(c,p),before=structuredClone(c);
  assert.equal(brief.tier,1);
  const card=sightingCard(c);
  if(brief.motion)assert.ok(card.includes('data-motion="'+brief.motion+'"'));
  for(const mode of ['manual','flag','chart','resume'])assert.ok(card.includes('nav:report:'+mode));
  assert.doesNotMatch(card,/黑旗|[一二三四五六七八九十0-9] *艘|追击|巡逻路线/);
  assert.deepEqual(c,before);
  n.fleet.forEach(q=>q.x-=4000);
  const lost=sightingCard(c);
  assert.match(lost,/失去目视/);
  assert.doesNotMatch(lost,/data-motion|--bearing|°|\d+ 米/);
 }
});

function sheet(t,mode='course'){
 const old=globalThis.document,prev=globalThis.Path2D;
 const ctx=new Proxy({measureText:s=>({width:s.length*14}),createImageData:()=>({data:[]}),
  createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(o,k)=>o[k]??(()=>{})});
 const make=()=>({width:1530,height:1200,dataset:{method:mode},getContext:()=>ctx,
  getBoundingClientRect:()=>({left:0,top:0,width:1530,height:1200})});
 const display={};
 globalThis.Path2D=class {};
 globalThis.document={createElement:make,getElementById:()=>display};
 t.after(()=>{globalThis.document=old;globalThis.Path2D=prev});
 const canvas=make();
 const mouse=p=>({clientX:765+(p.x-canvas._paper.x)*1530/8500,clientY:600+(p.z-canvas._paper.z)*1530/8500});
 return {canvas,display,mouse};
}

test('海图 · 目视符号仅偏移一次，点击罗经定向按视线，落尺从尺脚量，领航按键解引用',t=>{
 const {c,n,p,lead,convoy}=scene(),{canvas,mouse,display}=sheet(t);
 const here=markOrigin(n,n.plot);
 const point={x:here.x+(p.x-lead.x),z:here.z+(p.z-lead.z)};
 n.plot.x+=380;n.plot.z-=600;
 assert.ok(dist(contactOnPaper(n,p),point)>500);
 assert.ok(dist(point,p)>400);
 let selected;
 const v=Object.assign(Object.create(Voyage.prototype),{c,n,lead,convoy,panel:'map',method:'course',
  a:{say(){},audio:{play(){}},persist(){}},toggle(){},sightings:chartSightings(c)});
 const mount=foot=>mountPlotter(canvas,c,null,true,2,q=>{selected=q},null,null,false,foot);
 mount(null);
 const hit=mapHit(canvas,mouse(point),c);
 assert.equal(hit.key,p.key);assert.ok(dist(hit,point)<.001);
 assert.ok(!('speed' in hit)&&!('h' in hit)&&!('types' in hit));
 assert.notEqual(mapHit(canvas,mouse(p),c).key,p.key);
 canvas.onmousemove(mouse(point));
 assert.ok(display.textContent.includes(contactMotion(hit.intel)));
 canvas.onclick(mouse(point));v.select(selected);
 assert.ok(Math.abs(angle(n.hold-direction(lead,p)))<1e-7);
 assert.equal(n.route,p.key);assert.equal(n.path.length,0);
 const from=sheetOrigin(n);v.divider={x:from.x,z:from.z+720};
 mount(v.divider);canvas.onclick(mouse(point));v.select(selected);
 assert.ok(Math.abs(angle(n.hold-direction(v.divider,point)))<1e-7);
 assert.ok(seaMap(c,'auto',true).includes('data-method="auto"'));
 canvas.dataset.method='auto';canvas.onclick(mouse(point));
 assert.equal(selected.key,p.key);assert.ok(dist(selected,p)<.001);
 assert.equal(selected.intel.tier,1);
 n.fleet.forEach(q=>q.x-=5000);selected=null;
 canvas.onclick(mouse(point));assert.equal(selected,null);
});

test('海图 · 旧帆影固定在最后的纸面点，后续推算误差不重复平移，无法从旧点读动向',t=>{
 const {c,n,p}=scene(),{canvas,mouse,display}=sheet(t);
 const saved=contactOnPaper(n,p);
 markOrigin(n,n.plot);
 markContact(n,p);
 n.time+=10;n.plot.z+=400;
 n.fleet.forEach(q=>q.x-=5000);
 let pick;
 mountPlotter(canvas,c,null,true,2,q=>{pick=q},null,null);
 const hit=mapHit(canvas,mouse(saved),c);
 assert.equal(hit.kind,'trace');assert.equal(hit.lastId,p.id);assert.ok(dist(saved,hit)<.001);
 canvas.onmousemove(mouse(saved));canvas.onclick(mouse(saved));
 assert.match(display.textContent,/10 秒前.*可能已驶离/);
 assert.doesNotMatch(display.textContent,/横过|朝这边|正在驶离/);
 assert.ok(!pick.key&&!pick.intel&&pick.kind==='trace');
 assert.equal(contactReading({kind:'trace',note:'盐滩的传闻'}),'盐滩的传闻');
});

test('瞭望 · 只在认清船型时显示来源，旧目击不带实时识别',()=>{
 const intel={title:'帆影',origin:'王庭海军',motion:'away'};
 for(const tier of [0,1,2,3]){
  const line=contactReading({kind:'enemy',intel:{...intel,tier}});
  assert.equal(line.includes(intel.origin),tier===3);
 }
 assert.doesNotMatch(contactReading({kind:'trace',lastId:4,intel:{...intel,tier:3}}),/王庭|驶离中|正在驶离/);
});
