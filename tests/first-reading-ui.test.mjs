import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bypassLesson,hailSalvors,takeOnPartner} from '../src/game/firstRun.js';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {mateOnPaper} from '../src/game/companion.js';
import {newVoyage,readyShip} from '../src/ui/landing.js';
import {journeyCard} from '../src/ui/journey.js';
import {handbook} from '../src/ui/handbook.js';

test('初读 · 四船同时可选，分批到图、失败或已有缓存时不混排线稿',async()=>{
 const old=globalThis.requestAnimationFrame;
 globalThis.requestAnimationFrame=()=>0;
 try{
  const pending=()=>({src:'data:image/svg+xml,plate',complete:true,naturalWidth:240,hasAttribute:()=>true});
  const done=()=>({src:'data:image/webp,print',complete:true,naturalWidth:240,hasAttribute:()=>false});
  const prints=[done(),done(),pending(),pending()];
  const mount=async()=>{
   let loaded;
   const classes=new Set();
   const row={querySelectorAll:()=>prints,classList:classes,
    addEventListener:(type,fn,capture)=>{assert.equal(type,'load');assert.equal(capture,true);loaded=fn},
    removeEventListener:()=>{loaded=null}};
   const screen={querySelector:s=>s==='.shipOptions.edit-hull'?row:null};
   const html=newVoyage({free:true,screen,page:'new',view:{},startType:'kite',name:'青鸟',company:'潮汐',founder:{seed:55}});
   const profiles=html.match(/<svg class="starterProfile".*?<\/svg>/gs);
   assert.equal(new Set(profiles).size,4);
   const cards=html.match(/<button [^>]*data-act="lead:[^>]*>/g);
   assert.equal(cards.length,4);
   assert.ok(cards.every(b=>!b.includes('disabled')));
   assert.equal(cards.filter(b=>b.includes('aria-pressed="true"')).length,1);
   await Promise.resolve();
   return {ready:()=>classes.has('printsReady'),notify:()=>loaded()};
  };
  const group=await mount();
  assert.equal(group.ready(),false);
  Object.assign(prints[2],done());
  prints[3].hasAttribute=()=>false;
  group.notify();
  assert.equal(group.ready(),false);
  Object.assign(prints[3],done(),{complete:false,naturalWidth:0});
  group.notify();
  assert.equal(group.ready(),false);
  Object.assign(prints[3],done());
  group.notify();
  assert.equal(group.ready(),true);
  assert.equal((await mount()).ready(),true);
 }finally{
  if(old===undefined)delete globalThis.requestAnimationFrame;
  else globalThis.requestAnimationFrame=old;
 }
});

test('重练 · 刚跳过可从头练，按进度续学，旧档和忙碌时隐藏',()=>{
 const c=startCareer({seed:42}),v=new Convoy(c),n=v.n;
 const nav={lead:v.lead,goal:()=>null,convoy:v};
 const a={c,nav,modal:{arg:{book:true}}};
 const hidden=()=>assert.doesNotMatch(journeyCard(a),/journey:relearn/);
 bypassLesson(c);
 assert.match(journeyCard(a),/journey:relearn.*再练一遍/s);
 assert.match(handbook(a,'start'),/打开任务，查看首航进度和可练习的项目。/);
 assert.doesNotMatch(handbook(a,'start'),/再练一遍|再练迎风/);
 assert.equal(c.firstRun.lesson,'skip');
 a.modal.arg.book=false;hidden();a.modal.arg.book=true;
 for(const alt of [null,{...nav,drill:'sail'},{...nav,review:true},{...nav,waterWatch:true},{...nav,convoy:{threat:true}}]){
  a.nav=alt;hidden();
 }
 a.nav=nav;
 a.c={...c,battle:{}};hidden();
 a.c={...c,firstRun:undefined};hidden();
 a.c=c;
 for(const state of [{job:{kind:'lift'}},{report:{}},{approach:{stage:'helm'}},{underway:false}]){
  a.c={...c,cruise:{...n,...state}};hidden();
 }
 a.c=c;
 n.hold=0;
 assert.match(journeyCard(a),/继续学换舷/);
 n.anchor='up';
 assert.match(journeyCard(a),/继续学操船/);
 n.survey.finds.push(0);
 assert.match(journeyCard(a),/继续学打捞/);
 c.trips=1;
 assert.match(journeyCard(a),/再练迎风/);
});

test('重练 · 见面至落旗前隐藏，已接船只重练纸船迎风',()=>{
 const c=startCareer({seed:42}),v=new Convoy(c);
 const a={c,nav:{lead:v.lead,goal:()=>null,convoy:v},modal:{arg:{book:true}}};
 v.n.collected.push(0);
 c.firstRun.v=1; // A pre-1.7 invitation may still be pending in a saved game.
 assert.ok(hailSalvors(c));
 assert.doesNotMatch(journeyCard(a),/journey:relearn/);
 assert.ok(takeOnPartner(c));
 for(const crew of ['post','place','hoist','reply']){
  c.firstRun.crew=crew;
  assert.doesNotMatch(journeyCard(a),/journey:relearn/);
 }
 bypassLesson(c);
 const before=structuredClone(c.firstRun);
 assert.match(journeyCard(a),/journey:relearn.*再练迎风/s);
 assert.doesNotMatch(journeyCard(a),/再练一遍/);
 assert.deepEqual(c.firstRun,before);
});

test('初读 · 选船过场与四个页签只有一个真船窗口，名字可改',()=>{
 globalThis.document={createElement:()=>({setAttribute(){}})};
 try {
  const loading=readyShip('choose').innerHTML;
  assert.match(loading,/看看船/);
  assert.doesNotMatch(loading,/起锚|展帆|undefined/);
 } finally {delete globalThis.document}
 for(const page of ['hull','colors','parts','keel']){
  const html=newVoyage({free:true,startType:'swift',company:'新港',name:'长风<一>',founder:{seed:23,page}});
  assert.equal(html.match(/data-starter-view/g)?.length,1);
  assert.match(html,/data-starter-view data-type="swift"[^>]*><\/div>/);
  assert.match(html,/长风&lt;一&gt;/);
  assert.match(html,/data-input="company"/);
  assert.match(html,/data-act="start"/);
  assert.doesNotMatch(html,/undefined|NaN|未知船型|配船|僚舰|换舷|梅芙|start:port/);
 }
});

test('初读 · 玩家先打开 L 也能认识老许，单船不展示旗令，未发现货箱不能领航',()=>{
 const c=newCampaign({lead:'kite',founder:{},openingLetter:true});
 c.fleet=c.fleet.slice(0,1);
 const v=new Convoy(c),a={c,nav:{lead:v.lead,goal:()=>null},modal:{arg:{}}};
 const chat=journeyCard(a);
 assert.match(chat,/方小满.*记账学徒.*打鱼的老许.*货箱/s);
 assert.match(chat,/老许的口信.*航次日志.*白鲸湾外锚地.*114°.*0\.7 海里/s);
 const wind=mateOnPaper(c,'wind');
 assert.match(wind.text,/船头.*帆都瘪了.*斜着走/);
 assert.match(wind.cue.label,/P 看帆形.*W 展帆.*K 换舷/);
 assert.doesNotMatch(chat,/ask:fleet|journey:plot:c0/);
 assert.notEqual(mateOnPaper(c,'fleet').id,'fleet');
 a.modal.arg.book=true;
 const book=journeyCard(a);
 assert.equal(book.match(/class="here"/g)?.length,1);
 assert.equal(book.match(/<details>/g)?.length,4);
 assert.match(book,/journey:read/);
 assert.doesNotMatch(book,/journey:plot:c0/);
 v.n.passage.logged=true;
 v.n.hold=0;
 v.n.anchor='down';
 assert.match(journeyCard(a),/Z 起锚.*W 展帆.*保向只管方向/);
 assert.match(mateOnPaper(c).cue.label,/Z 起锚.*W 展帆/);
 const previous=c.firstRun;
 c.firstRun={lesson:'wind',crew:'away'};
 assert.match(journeyCard(a),/先练纸船/);
 assert.doesNotMatch(journeyCard(a),/journey:read|Z 起锚/);
 assert.equal(mateOnPaper(c).id,'paperWind');
 c.firstRun=previous;
 v.n.anchor='up';v.n.gear=1;
 assert.match(journeyCard(a),/海流会把船带偏/);
 assert.match(mateOnPaper(c).text,/海流会把咱们带偏/);
 v.n.sailed=16;
 v.n.survey.finds.push(0);
 const seen=journeyCard(a);
 assert.equal(mateOnPaper(c).id,'crates');
 v.n.collected.push(0);
 assert.equal(mateOnPaper(c).id,'invoice');
 assert.match(seen,/按 F 打捞/);
 assert.doesNotMatch(seen,/量太阳|老许的口信|右偏约 11/);
});

test('初读 · 海葬和来访先交代人物，两条线索仍可进入交割',()=>{
 const {nodes:{burial,bill,invoice}}=JSON.parse(readFileSync(new URL('../src/story/lowtide.json',import.meta.url)));
 for(const [node,who,name,next] of [[burial,'s','姐姐林见潮','bill'],[bill,'h','收契官贺砚','invoice']]){
  const i=node.lines.findIndex(l=>l[0]===who);
  assert.ok(i>0&&node.lines.slice(0,i).some(l=>typeof l==='string'&&l.includes(name)));
  assert.deepEqual(node.choices.map(q=>q.go),[next,next]);
 }
 assert.deepEqual(burial.choices.flatMap(q=>q.set),['scarf','called']);
 assert.deepEqual(bill.choices.flatMap(q=>q.set),['paid','test']);
 assert.equal(invoice.choices[0].go,'dock');
});
