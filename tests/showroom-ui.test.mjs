import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {vessel,TYPES,stats} from '../src/game/hulls.js';
import {berth} from '../src/game/shipyard.js';
import {ORIGINS,ORIGIN_KEYS} from '../src/game/shipOrigins.js';
import {Anchorage} from '../src/ui/harbor.js';
import {showroom,dockAction,dock,welcomeCard} from '../src/ui/dock.js';

const app=()=>({page:'showroom',demo:vessel('swift',0),anchor:{},showTab:'overview',render(){}});
test('独立演练保留每艘船，生涯只开放已入籍的舰型',()=>{
 const c=newCampaign({bonus:true}),a=app();
 for(const k of TYPES)for(a.c of [null,c]){
  a.demo=vessel(k,0);
  const html=showroom(a);
  if(a.c&&!a.c.collection.includes(k)){
   assert.match(html,/shipSilhouette/);
   assert.doesNotMatch(html,/yardStory|trial|cycleType|showTab|showOrigin:|photo|data-print=/);
   continue;
  }
  assert.match(html,/yardStory/);
  assert.doesNotMatch(html.split('<aside')[0],/「/);
  if(k==='kite')assert.match(html,/·　中型<\/div><h1>杏帆·鸢尾型/);
  assert.doesNotMatch(html,/undefined|NaN|shipNumbers|装填时间/);
  for(const act of ['trial','cycleType:-1','cycleType:1','showTab:compare','showTab:colors','showTab:memo','photo','camReset','orbit','actionPreview'])assert.ok(html.includes('data-act="'+act+'"'));
 }
});
test('All marks preview the same hull, use actual stats and retain colour and trial actions',()=>{
 const a=app();
 a.c=newCampaign({bonus:true});
 a.demo=a.c.ships[0];
 const before=JSON.stringify(a.c);
 dockAction(a,'tryPaint','2');
 dockAction(a,'trySkin','1');
 dockAction(a,'showTab','compare');
 for(const id of ORIGIN_KEYS){
  dockAction(a,'showOrigin',id);
  const html=showroom(a),s=stats(a.demo);
  assert.equal(a.demo.faction,id);
  assert.equal(a.demo.paint,2);
  assert.equal(a.demo.skin,1);
  assert.equal(html.match(/aria-pressed="true"/g).length,1);
  assert.equal(html.match(/data-act="showOrigin:/g).length,ORIGIN_KEYS.length);
  assert.ok(html.includes('<b>'+Number((s.speed*1.943844).toFixed(1))+'</b><b>'+s.cargo+'</b><b>'+s.hp+'</b>'));
  assert.ok(html.includes(ORIGINS[id].trade));
  assert.match(html,/shipNumbers/);
  a.tryBattle=v=>assert.equal(v.faction,id);
  dockAction(a,'trial');
 }
 dockAction(a,'showOrigin','__proto__');
 assert.equal(a.demo.faction,ORIGIN_KEYS.at(-1));
 dockAction(a,'showTab','colors');assert.match(showroom(a),/tryPaint:2/);
 dockAction(a,'showTab','memo');assert.match(showroom(a),/船匠手记/);
 assert.equal(JSON.stringify(a.c),before);
});
test('雨燕舰谱 · 舰型标题不混用展船名和自有船名，试航仍传展示副本',()=>{
 const a=app();
 a.c=newCampaign({bonus:true});
 a.c.ships=[{...vessel('swift',901,'夜渡'),faction:'blackflag'}];
 a.c.fleet=[901];
 for(const id of ['blackflag','court']){
  dockAction(a,'showOrigin',id);
  for(const tab of ['overview','memo','colors','compare']){
   dockAction(a,'showTab',tab);
   const html=showroom(a);
   assert.match(html,/舰型 01　·　小型<\/div><h1>白湾·雨燕型/);
   assert.doesNotMatch(html,/「追风」/);
   assert.equal(html.includes('「夜渡」'),id==='blackflag'&&['overview','memo'].includes(tab));
  }
  let trial;
  a.tryBattle=v=>{trial=v};
  dockAction(a,'trial');
  assert.equal(trial,a.demo);
  assert.equal(trial.faction,id);
  assert.notEqual(trial.name,'夜渡');
 }
});
test('Signed contracts show the actual builder and stay immutable',()=>{
 const a=app();
 a.c=newCampaign({bonus:true});
 a.demo={...berth(a.c,'swift',0),faction:'court'};
 a.offer={kind:'berth',slot:0,v:a.demo};
 const before=JSON.stringify(a.demo),html=showroom(a);
 assert.match(html,/王庭海军/);
 assert.match(html,/orderHull:swift/);
 assert.doesNotMatch(html,/showOrigin:|tryPaint:|trySkin:/);
 for(const [k,v] of [['showOrigin','forge'],['tryPaint','4'],['trySkin','2']])dockAction(a,k,v);
 assert.equal(a.demo,a.offer.v);
 assert.equal(JSON.stringify(a.demo),before);
});
test('Changing origin rebuilds the model once and leaves camera controls in place',()=>{
 for(const [W,H] of [[1280,720],[1440,900]]){
  const scale=Math.min(W/1536,H/876),a=app(),calls=[];
  a.W=W/scale;a.H=H/scale;
  a.view={canvas:{style:{}},center:{set(...args){assert.ok(args.every(Number.isFinite))}},ships:new Map(),
   clearAll(){this.ships.clear()},landscape(){this.harbor=true},setWeather(){},
   setShip(v){calls.push(v.faction);this.ships.set(v.id,v);return {v,length:70,model:{userData:{highest:31}}}}};
  const cam=a.anchor=new Anchorage(a);
  cam.setup();
  const pose={yaw:2,pitch:.2,pan:.08,zoom:.91};
  Object.assign(cam,pose);
  dockAction(a,'showOrigin','survey');
  cam.setup();cam.setup();
  dockAction(a,'showTab','memo');cam.setup();
  assert.deepEqual(calls,[undefined,'survey']);
  for(const [key,value] of Object.entries(pose))assert.equal(cam[key],value);
  assert.ok(a.view.distance>0);
 }
});

test('同型异厂 · 已有来历跳到匹配实船，缺少的版本只列出已有来历',()=>{
 const a=app();
 a.c=newCampaign({bonus:true});
 const first=a.c.ships[0];
 delete first.faction;
 const sister={...structuredClone(first),id:901,name:'海燕',faction:'blackflag'};
 a.c.ships.push(sister,{...sister,id:902,name:'暮燕'});
 a.demo=vessel(first.type,0);
 a.tab={dock:'status'};a.go=page=>a.page=page;
 a.focus=first.id;
 assert.ok(showroom(a).includes('data-act="manage:'+first.id+'"'));
 dockAction(a,'showOrigin','court');
 const missing=showroom(a);
 assert.match(missing,/仅有其他来历/);
 assert.doesNotMatch(missing,/已拥有|data-act="manage:/);
 const lead=missing.split('class="yardLead"')[1];
 assert.equal(lead.match(/showOrigin:blackflag/g).length,1);
 assert.match(lead,/通用船型/);
 dockAction(a,'showTab','memo');
 assert.doesNotMatch(showroom(a),/data-act="manage:/);
 dockAction(a,'showOrigin','blackflag');
 assert.match(showroom(a),/manage:901/);
 dockAction(a,'showTab','overview');
 assert.match(showroom(a),/「海燕」 · 黑旗同盟/);
 a.focus=902;
 assert.match(showroom(a),/manage:902/);
 const prev=globalThis.document;
 globalThis.document={querySelector:q=>{assert.equal(q,'[data-berth="902"]');return null}};
 try{dockAction(a,'manage','902')}finally{
  if(prev===undefined)delete globalThis.document;else globalThis.document=prev;
 }
 assert.equal(a.focus,902);
 assert.match(dock(a),/class="realBuilder"[^>]*>[\s\S]*?<\/svg>黑旗同盟/);
 assert.match(welcomeCard(a,sister),/class="realBuilder"[^>]*>[\s\S]*?<\/svg>黑旗同盟/);
});


