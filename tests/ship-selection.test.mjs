import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,startCareer,moor,validateState} from '../src/game/campaign.js';
import {launchFleet,berths,Convoy,toggleAnchor,drive} from '../src/game/voyage.js';
import {seaDevice,deckOrder} from '../src/game/watchDeck.js';
import {evade} from '../src/game/calendar.js';
import {adopt,auctionList} from '../src/game/collection.js';
import {FOUNDERS,founderPreview} from '../src/game/founder.js';
import {TYPES,vessel,stats} from '../src/game/hulls.js';
import {berth} from '../src/game/shipyard.js';
import {hullQuote,group,addShip} from '../src/game/company.js';
import {ORIGIN_KEYS} from '../src/game/shipOrigins.js';
import {fixShip} from '../src/game/reckoning.js';
import {yardTrial} from '../src/game/yardTrial.js';
import {createBattle} from '../src/sim/battle.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {bridgePlan} from '../src/ui/bridge.js';
import {Anchorage} from '../src/ui/harbor.js';
import {makeShip} from '../src/view/ships.js';
import {coastRun,turnRadius} from '../src/game/maneuver.js';
import {gearFraction} from '../src/sim/navalMotion.js';
import {logSeaPractice,handsSummary} from '../src/game/deckCrew.js';
import {sailSkill,canFollowSail} from '../src/game/sailLink.js';
import {newVoyage,founderComparison,founderChoice} from '../src/ui/landing.js';
import {album,albumPreview,albumComparison,albumAction} from '../src/ui/album.js';
import {coastTip,compareShips,mountComparisons,stopping,turnTip} from '../src/ui/shipCompare.js';
import {showroom,dock,canExhibit,gallerySample,showHullLead,dockAction,dockComparison,trialShip,resetTrial} from '../src/ui/dock.js';

const start=()=>startCareer({lead:'kite',seed:42});
function arrive(c,port){
 const n=launchFleet(c),{x,z}=berths[port];Object.assign(n.fleet[0],{x,z});
 assert.equal(moor(c,port),'');
 if(c.encounter?.kind==='wild')assert.equal(adopt(c,'wait'),'');
 else if(c.encounter)assert.equal(evade(c,c.encounter.kind==='intercept'?'dodge':'ignore'),'');
 assert.equal(validateState(c),true);
}
function app(c=start()){
 const a={c,page:'album',focus:c.fleet[0],tab:{album:'all',dock:'status'},auction:0,filterDock:-1,
  source:'',yardFamily:-1,regFilter:'all',anchor:{reset(){},faceBattery(){}},
  trialShip(){return trialShip(this)},
  render(){this.redraws=(this.redraws||0)+1},
  go(page,tab){this.page=page;if(tab)this.tab[page]=tab},
  say(t){this.notice=t},
  tryBattle(v){this.tested=v},
  run(action,_,after){assert.ok(!action());after?.()},
  confirm(title,body,action,label,off){this.ask={title,body,action,label,off}},
  exhibit(k,offer=null){
   if(!canExhibit(this,k,offer))return showHullLead(this,k);
   if(this.page!=='showroom'){this.fromShow=this.page;this.showTab='overview'}
   this.offer=offer;this.demo=offer?.v||gallerySample(this,k);this.go('showroom');
  }
 };
 resetTrial(a);return a;
}
const funded=c=>Object.assign(c,{credits:1000000,steel:100,cores:25,renown:30});
function order(a,k){
 const c=a.c;
 a.go('album','yard');
 albumAction(a,'yardPick',k);
 const candidate=albumPreview(a),price=hullQuote(c,k);
 assert.equal(candidate.type,k);
 const before=c.credits;
 albumAction(a,'yardContract',k);
 assert.equal(a.page,'showroom');assert.deepEqual(a.demo,candidate);
 assert.match(showroom(a),/data-act="trial"/);
 const offer=a.offer;
 dockAction(a,'orderHull',k);
 assert.equal(a.ask.off,false);assert.equal(c.credits,before);
 a.ask.action();
 assert.equal(c.credits,before-price.credits);
 const ship=c.ships.at(-1);
 assert.deepEqual(stats(ship),stats(candidate));
 assert.deepEqual(ship.keel,offer.v.keel);
 assert.equal(canExhibit(a,k,offer),false,'同一张船契不能重复验船');
 assert.equal(validateState(c),true);
 return ship;
}

test('四船船契常显单位和回转半径，换船、选龙骨、加装和拆件都只比较下一步',()=>{
 for(const lead of FOUNDERS){
  const a={page:'new',founder:{seed:46,parts:[],tune:0},startType:lead,free:true,name:'',company:'',render(){}};
  const ship=()=>founderPreview(a.founder.seed,{...a.founder,lead:a.startType},true).flagship;
  const v=ship(),s=stats(v),html=newVoyage(a);
  for(const label of ['转弯半径',turnRadius(s)+' 米','日养护',s.wage+' 银铢','货舱容量',s.cargo+' 箱','data-metric-rule','舷侧装甲',s.armor+' 点','data-starter-view','data-type="'+lead+'"','data-act="hullSection"','龙骨剖面']){
   assert.ok(html.includes(label),label);
  }
  const next=FOUNDERS.find(k=>k!==lead),d=structuredClone(a.founder);
  const replacement=founderComparison(a,v,'lead',next);
  assert.equal(replacement[1].type,next);
  assert.match(compareShips(...replacement),/全长/);
  const fitting=founderComparison(a,v,'founder','part','1');
  assert.match(compareShips(...fitting),/货舱容量[\s\S]+舷侧装甲[\s\S]+-8/);
  assert.deepEqual(a.founder,d,'仅悬停不消费配件');
  founderChoice(a,'part','1');assert.deepEqual(ship(),fitting[1]);
  const takeOff=founderComparison(a,ship(),'founder','part','1');
  assert.match(compareShips(...takeOff),/拆下加长货舱[\s\S]+\+8/);
  const keel=founderComparison(a,ship(),'founder','tune','2');
  const extra=stats(keel[1]).cargo-stats(keel[0]).cargo;
  assert.ok(extra>=6);assert.ok(compareShips(...keel).includes('>+'+extra+'</strong>'));
  founderChoice(a,'page','keel');founderChoice(a,'tune','2');
  assert.deepEqual(ship(),keel[1]);assert.match(newVoyage(a),/data-section="on"/);
  founderChoice(a,'lead',next);assert.equal(ship().keel.tune,2);assert.deepEqual(a.founder.parts,[1]);
  founderChoice(a,'page','hull');assert.match(newVoyage(a),/data-section="off"/);
 }
});

test('船坞半速滑行取实际第二挡，半径与滑行提示说明相同的中挡速度',()=>{
 const a=app();a.go('dock','status');
 const html=dock(a);
 for(const hint of [turnTip,coastTip]){
  assert.ok(hint.includes('中挡 · 标称航速 '+Math.round(gearFraction(2)*100)+'%'));
  assert.ok(html.includes('data-tip="'+hint+'"'));
 }
 assert.match(turnTip,/横风.*满舵/);
 assert.match(coastTip,/收帆.*收车.*停推.*0\.25 米\/秒.*未抛锚.*倒车/);
 assert.match(html,/半速滑行<b>\d+ 米/);
 for(const v of [a.c.ships[0],vessel('swift',0),vessel('citadel',0)]){
  const s=stats(v);
  assert.equal(stopping(s),Math.round(coastRun(s,s.speed*gearFraction(2)).distance));
 }
});

test('悬停和键盘焦点打开浮窗，滚动或点击收起，同帧多次重绘只绑定末次页面',async t=>{
 const old=globalThis.document;
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old});
 const cards=new Set(),root=new EventTarget(),screen={firstElementChild:root,appendChild(card){cards.add(card)}};
 globalThis.document={createElement:()=>({style:{},offsetWidth:396,offsetHeight:320,setAttribute(k,v){this[k]=v},remove(){cards.delete(this)}})};
 const a=app();a.go('dock','fit');Object.assign(a,{screen,scale:.82,W:1560,H:878});
 const button={dataset:{act:'fitOption:1'},contains:v=>v===button,getBoundingClientRect:()=>({left:950,right:1250,top:600,bottom:640})};
 root.closest=()=>button;
 mountComparisons(a,()=>assert.fail('上一帧不再接收事件'));mountComparisons(a,(...args)=>dockComparison(a,...args));
 await Promise.resolve();
 for(const [open,close] of [['pointerover','pointerout'],['focusin','focusout'],['pointerover','scroll'],['focusin','click']]){
  root.dispatchEvent(new Event(open));assert.equal(cards.size,1);
  const [card]=cards;assert.equal(card.role,'tooltip');assert.match(card.innerHTML,/白鹤[\s\S]+射程/);
  assert.ok(parseFloat(card.style.left)+396<a.W);assert.ok(parseFloat(card.style.top)+320<a.H);
  root.dispatchEvent(new Event(close));assert.equal(cards.size,0);
 }
 a.modal={kind:'confirm'};root.dispatchEvent(new Event('pointerover'));assert.equal(cards.size,0);
});

test('两档创角和拍卖悬浮优先八项，Shift 可先按或后按，切页、失焦和少量配件差异均不残留',async t=>{
 const old=globalThis.document;
 t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old});
 const rowCount=card=>(card.innerHTML.match(/class="diffRow\b/g)||[]).length;
 for(const [width,height] of [[1440,900],[1280,720]]){
  const scale=Math.min(width/1536,height/876),W=width/scale,H=height/scale;
  const host=new EventTarget(),panels=new Map();
  let card;
  const screen={ownerDocument:{defaultView:host},appendChild(node){assert.ok(!card);card=node},
   querySelector(name){return name==='.shipCompare'?card:panels.get(name)}};
  globalThis.document={createElement:()=>({style:{},offsetWidth:396,
   get offsetHeight(){
    const preview=panels.has('.auctionFeature [data-starter-view]')||panels.has('.yardFeatured [data-starter-view]');
    // 16px type, row heights rounded up. The market has a shorter full table.
    return 150+rowCount(this)*(this['data-mode']==='full'?(preview?22:25):28);
   },
   setAttribute(k,v){this[k]=v},remove(){card=null}})};
  const a=app(newCampaign({lead:'kite',founder:{},seed:42}));
  Object.assign(a,{screen,scale,W,H,page:'new',founder:{seed:42,parts:[],tune:0},startType:'kite'});
  const v=founderPreview(42,{...a.founder,lead:'kite'},false).flagship;
  const draft=structuredClone(a.founder),career=structuredClone(a.c);
  const rect=(x,y,r,b)=>({getBoundingClientRect:()=>({left:x*scale,top:y*scale,right:r*scale,bottom:b*scale})});
  const shift=down=>assert.ok(host.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),
   {key:'Shift',code:'ShiftLeft',shiftKey:down})));
  async function mount(resolve){
   const root=screen.firstElementChild=new EventTarget();
   mountComparisons(a,resolve);await Promise.resolve();
   return (act,box,shiftKey=false)=>{
    const button={...box,dataset:{act},contains:v=>v===button};
    root.closest=()=>button;
    root.dispatchEvent(Object.assign(new Event('pointerover'),{shiftKey}));
    return ()=>{root.dispatchEvent(new Event('pointerout'));assert.ok(!card)};
   };
  }
  function check(mode,n){
   assert.equal(card['data-mode'],mode);assert.equal(rowCount(card),n);
   assert.equal(card.innerHTML.includes('Shift · 全部'),mode==='summary');
   assert.equal(card.innerHTML.includes('Shift · 展开中'),mode==='full');
   const x=parseFloat(card.style.left),y=parseFloat(card.style.top);
   assert.ok(x>=0&&y>=0&&x+card.offsetWidth<=W&&y+card.offsetHeight<=H);
   return {x,y,right:x+card.offsetWidth,bottom:y+card.offsetHeight};
  }
  panels.set('.charterSheet',rect(60,112,476,H-30));
  panels.set('.starterSpec',rect(90,H-424,446,H-215));
  panels.set('.departurePurse',rect(90,H-154,446,H-120));
  panels.set('.shipOptions',rect(504,H-158,W-12,H-16));
  const starter=await mount((...args)=>founderComparison(a,v,...args));
  const choice=rect(756,H-158,985,H-46);
  const close=starter('lead:freight',choice);
  const compact=check('summary',8);assert.ok(compact.x>=488&&compact.bottom<H-158);
  for(const field of ['标称帆速','转弯半径','日养护','货舱容量','舷侧装甲','单舷炮','普通技能'])assert.ok(card.innerHTML.includes(field));
  assert.doesNotMatch(card.innerHTML,/半射界|装填|初速/);
  shift(true);assert.ok(check('full',15).x>=488);assert.match(card.innerHTML,/射程[\s\S]*?初速/);
  shift(false);assert.deepEqual(check('summary',8),compact);close();
  for(const [act,n] of [['founder:part:0',1],['founder:tune:2',3]]){
   const end=starter(act,choice);assert.ok(check('all',n).x>=488);
   shift(true);check('all',n);shift(false);end();
  }
  assert.deepEqual(a.founder,draft);
  a.go('album','auction');panels.clear();
  panels.set('.auctionRoom > aside',rect(W-385,160,W-40,H-110));
  const lot=await mount((...args)=>albumComparison(a,...args));
  const bid=rect(40,440,324,655);
  shift(true);
  const leave=lot('lot:1',bid);
  assert.ok(check('full',21).right<W-385);
  assert.match(card.innerHTML,/左舷射程[\s\S]*?左舷初速[\s\S]*?右舷射程[\s\S]*?右舷初速/);
  shift(false);const reduced=check('summary',8);
  assert.ok(reduced.right<W-385);assert.doesNotMatch(card.innerHTML,/左舷射程|右舷初速/);
  assert.match(card.innerHTML,/动力[\s\S]*?普通技能/);leave();
  const leaveHeld=lot('lot:1',bid,true);check('full',21);
  host.dispatchEvent(new Event('blur'));assert.deepEqual(check('summary',8),reduced);leaveHeld();
  shift(true);shift(false);assert.ok(!card);assert.deepEqual(a.c,career);
  // Real auction geometry. The bidder column is available, the central hull is not.
  panels.set('.auctionFeature [data-starter-view]',rect(346,220,W-407,H-370));
  panels.set('.auctionRoom > .scroll',rect(40,160,323,H-110));
  panels.set('.auctionName',rect(346,160,W-407,220));
  panels.set('.auctionOffer',rect(346,H-370,W-407,H-110));
  panels.set('.barLower',rect(0,H-80,W,H));
  panels.set('.roomHead',rect(0,78,W,145));
  screen.querySelectorAll=()=>[rect(W-192,178,W-68,220),rect(W-166,246,W-68,287),rect(366,H-164,W-424,H-130)];
  const leaveLot=lot('lot:1',rect(40,498,323,738));
  const short=check('summary',8);
  assert.ok(short.x>=W-430&&short.y>=287&&short.bottom<=H-80,JSON.stringify(short));
  shift(true);const expanded=check('full',21);
  assert.ok(expanded.x>=W-430&&expanded.bottom<=H-80,JSON.stringify(expanded));
  shift(false);assert.deepEqual(check('summary',8),short);leaveLot();
  panels.delete('.auctionFeature [data-starter-view]');
  panels.delete('.auctionRoom > aside');panels.delete('.auctionRoom > .scroll');
  panels.delete('.auctionName');panels.delete('.auctionOffer');
  panels.set('.yardFeatured [data-starter-view]',rect(560,235,W-44,H-234));
  panels.set('.yardRoom > .scroll',rect(40,205,534,H-110));
  screen.querySelectorAll=()=>[rect(W-180,H-199,W-62,H-124)];
  const leaveYard=lot('lot:1',rect(40,209,549,321));
  const yard=check('summary',8);
  assert.ok(yard.right<560&&yard.y>321&&yard.bottom<=H-80,JSON.stringify(yard));
  leaveYard();
 }
});

test('船坞试装先比较单舷，累加船体改动后和原配对账，确认前保留原船',()=>{
 const a=app(funded(start())),v=a.c.ships[0];
 arrive(a.c,1);
 a.go('dock','status');dockAction(a,'dockTab','fit');dockAction(a,'fitSide','1');
 const original=structuredClone(v),before=a.c.credits;
 const right=dockComparison(a,'fitOption','1');
 const tip=compareShips(...right);
 assert.match(tip,/右舷射程/);assert.doesNotMatch(tip,/左舷射程/);
 dockAction(a,'fitOption','1');assert.deepEqual(a.trialShip(),right[1]);
 dockAction(a,'slot','2');
 const armor=dockComparison(a,'fitOption','1');
 const next=compareShips(...armor);
 assert.match(next,/转弯半径[\s\S]*舷侧装甲[\s\S]+\+18/);assert.doesNotMatch(next,/右舷射程/);
 dockAction(a,'fitOption','1');
 const all=compareShips(...dockComparison(a,'equip'));
 assert.match(all,/舷侧装甲[\s\S]+右舷射程/);assert.deepEqual(v,original);assert.equal(a.c.credits,before);
 dockAction(a,'trial');assert.deepEqual(a.tested,a.trialShip());assert.equal(a.c.credits,before);
 dockAction(a,'resetPlan');assert.deepEqual(stats(a.trialShip()),stats(v));
 dockAction(a,'fitOption','1');dockAction(a,'equip');assert.ok(a.c.credits<before);
 assert.equal(v.fit[2],1);assert.equal(v.starFit,undefined);
 assert.equal(validateState(a.c),true);
});

test('新档万舰志只显示已入籍船只并给其余船留剪影和获取线索，翻页与试航均受限',()=>{
 const a=app(),{c}=a;
 const html=album(a);
 assert.equal((html.match(/class="shipSilhouette"/g)||[]).length,TYPES.length-c.collection.length);
 const plates=[...html.matchAll(/class="shipSilhouette"[^>]*style="mask-image:url\('([^']+)'\)"/g)].map(m=>m[1]);
 assert.deepEqual(plates,TYPES.filter(k=>!c.collection.includes(k)).map(k=>'/game/ships/'+k+'.webp'));
 for(const src of plates){
  const target='https://brasswake.example'+src;
  for(const from of ['/index.html','/game/brasswake.css'])assert.equal(new URL(src,'https://brasswake.example'+from).href,target);
 }
 assert.equal((html.match(/<img /g)||[]).length,c.collection.length);
 assert.match(html,/张侧帆/);assert.doesNotMatch(html,/鼓风冲程/);
 for(const k of TYPES){
  if(c.collection.includes(k))continue;
  assert.equal(canExhibit(a,k),false);assert.equal(albumComparison(a,'viewType',k),undefined);
  dockAction(a,'viewType',k);assert.equal(a.page,'album');
  assert.match(a.ask.body,/shipSilhouette[\s\S]+dialogText/);
  assert.ok(a.ask.body.includes("mask-image:url('/game/ships/"+k+".webp')"));
  assert.doesNotMatch(a.ask.body,/<img |data-print|data-act="trial"|showOrigin|tryPaint/);
 }
 dockAction(a,'viewType','citadel');a.ask.action();assert.equal(c.track,'citadel');
 assert.equal(canExhibit(a,'citadel'),false);assert.equal(gallerySample(a,'citadel'),null);
 a.tab.album='museum';assert.match(album(a),/shipSilhouette/);
 dockAction(a,'viewType','kite');assert.equal(a.page,'showroom');
 assert.match(showroom(a),/张侧帆/);assert.notEqual(a.demo,c.ships[0]);assert.deepEqual(a.demo,c.ships[0]);
 assert.equal(sailSkill(gallerySample({...a,page:'scenario'},'kite')),'');
 dockAction(a,'cycleType','1');assert.equal(a.demo.type,'kite');
 dockAction(a,'cycleType','-1');assert.equal(a.demo.type,'kite');
 a.demo=vessel('citadel',0);
 for(const key of ['cycleType','tryPaint','showOrigin','photo','trial'])dockAction(a,key,'1');
 assert.equal(a.tested,undefined);assert.equal(a.demo.type,'citadel');
 assert.doesNotMatch(showroom(a),/data-act="trial"|data-act="showOrigin:|<img /);
 assert.equal(canExhibit({...a,page:'scenario'},'citadel'),true);
 assert.equal(canExhibit({...a,c:null,page:'scenario'},'citadel'),true);
 assert.equal(canExhibit(a,'constructor'),false);
});

test('万舰志从原船配装比较来历，拾潮和夜渡可互换，港内模型、试航和驾驶台动力一致',()=>{
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 Object.assign(c,{at:1,visited:[0,1,2],trips:4,renown:7,credits:50000,steel:180,cores:23});
 addShip(c,'swift','登舰俘获',{name:'夜渡',join:false,channel:'prize',faction:'blackflag'});
 const {n}=new Convoy(c);
 Object.assign(n,{time:1125,guide:false,underway:false});fixShip(n);
 const a=app(parseArchive(serialized(c))),before=structuredClone(a.c);
 const [tender,prize]=a.c.ships.filter(x=>x.type==='swift');
 assert.deepEqual(gallerySample({...a,focus:prize.id},'swift'),prize);
 a.W=1536;a.H=960;a.anchor=new Anchorage(a);
 a.view={canvas:{style:{}},center:{set(...p){assert.ok(p.every(Number.isFinite))}},ships:new Map(),
  clearAll(){this.ships.clear()},landscape(){this.harbor=true},setWeather(){},
  setShip(v){this.ships.set(v.id,v);return {v,length:stats(v).length,model:makeShip(v,undefined,0)}}};
 function verifyTrial(source,drive,preview=true){
  a.anchor.setup();
  dockAction(a,'trial');
  const v=a.tested,s=stats(v),sail=drive==='sail',spec=yardTrial(v,'fair',preview);
  assert.equal(spec.name,'试航 · '+(preview?'雨燕型':source.name));
  assert.equal(v.id,source.id);assert.equal(v.drivetrain,source.drivetrain);
  assert.deepEqual(v.fit,source.fit);assert.deepEqual(v.keel,source.keel);
  const w=createBattle(spec),u=w.ships[0];
  assert.equal(u.name,source.name);assert.equal(u.faction,v.faction);
  assert.equal(s.drive,drive);assert.equal(bridgePlan(w,u).drive,drive);
  for(const k of ['drive','speed','hp','cargo','wage','turn'])assert.equal(u.s[k],s[k],k);
  assert.equal(u.s.trait.action,sail?'调帆过风':'差动明轮');
  for(const model of [a.anchor.item.model,makeShip(u,undefined,1)]){
   const m=model.userData;
   assert.equal(m.drive,drive);assert.equal(m.sailOnly,sail);
   assert.equal(m.smokestacks.length,sail?0:1);
   assert.equal(m.mechanics.filter(x=>x.action.type==='differential').length,sail?0:2);
  }
 }
 dockAction(a,'viewType','swift');assert.deepEqual(a.demo,tender);assert.notEqual(a.demo,tender);
 assert.match(showroom(a),/试航配置[\s\S]*?拾潮[\s\S]*?纯帆/);
 for(const id of ORIGIN_KEYS){
  dockAction(a,'showOrigin',id);
  assert.deepEqual(a.demo,{...tender,faction:id});
 }
 dockAction(a,'showOrigin','blackflag');
 assert.match(showroom(a),/同来历实船[\s\S]*?夜渡[\s\S]*?独立明轮[\s\S]*?换看这艘实船/);
 dockAction(a,'showTab','colors');dockAction(a,'tryPaint','3');dockAction(a,'trySkin','5');
 dockAction(a,'tryPaint',String(tender.keel.paint));dockAction(a,'showTab','compare');
 assert.match(showroom(a),/yardCompare[\s\S]*?帆速 \/ 节/);
 dockAction(a,'showOrigin','forge');verifyTrial(tender,'sail');
 const diffs=compareShips(...dockComparison(a,'galleryHull',String(prize.id)));
 assert.match(diffs,/纯帆[\s\S]*?独立明轮[\s\S]*?调帆过风[\s\S]*?差动明轮/);
 for(const id of [a.c.fleet[0],999]){
  const demo=a.demo;
  assert.equal(dockComparison(a,'galleryHull',String(id)),undefined);
  dockAction(a,'galleryHull',String(id));assert.equal(a.demo,demo);
 }
 dockAction(a,'galleryHull',String(prize.id));assert.deepEqual(a.demo,prize);
 assert.notEqual(a.demo,prize);assert.match(showroom(a),/试航配置[\s\S]*?夜渡[\s\S]*?独立明轮/);
 verifyTrial(prize,'paddle');
 dockAction(a,'showOrigin','forge');verifyTrial(prize,'paddle');
 dockAction(a,'galleryHull',String(tender.id));assert.deepEqual(a.demo,tender);verifyTrial(tender,'sail');
 assert.deepEqual(a.c,before);assert.equal(a.focus,a.c.fleet[0]);
 a.go('album','yard');dockAction(a,'viewBerth','swift');
 const quote=a.demo;assert.equal(a.offer.kind,'berth');
 dockAction(a,'galleryHull',String(prize.id));assert.equal(a.demo,quote);
 a.offer=null;a.go('dock','status');resetTrial(a,prize);verifyTrial(prize,'paddle',false);
 assert.deepEqual(a.c,before);
});

test('拍卖本期和下期实际样船可验可试，只读当前船契，不把预展记为入籍',()=>{
 const a=app(),c=a.c,before=structuredClone(c);a.tab.album='auction';
 for(const [i,lot] of c.auctions.entries()){
  albumAction(a,'lot',String(i));
  const v=albumPreview(a);
  assert.equal(v.type,lot.type);assert.deepEqual(v.keel,lot.paper);
  assert.ok(album(a).includes('data-type="'+lot.type+'" data-scale="fleet"'));
  assert.deepEqual(albumComparison(a,'viewSale',String(i))[1],v);
 }
 for(const key of ['viewSale','viewNext']){
  a.go('album','auction');const expected=key==='viewSale'?c.auctions:auctionList(c,c.round+1);
  dockAction(a,key,'0');assert.deepEqual(a.demo.keel,expected[0].paper);
  const {demo,offer}=a;
  for(const [op,arg] of [['cycleType','1'],['showOrigin','league'],['trySkin','3']])dockAction(a,op,arg);
  assert.equal(a.demo,demo);assert.equal(a.offer,offer);
  dockAction(a,'trial');assert.equal(a.tested,demo);
  const wrong=structuredClone(offer);wrong.v.keel.stamp++;
  assert.equal(canExhibit(a,demo.type,wrong),false);
  assert.equal(canExhibit(a,demo.type,{...offer,slot:999}),false);
  assert.equal(canExhibit(a,demo.type),false);
 }
 assert.deepEqual(c,before);
});

test('跨港实购两艘同势力帆船，任旗舰可带动同技僚舰，换轮机即失效。船员练习随船籍显示',()=>{
 const a=app(),c=a.c;
 a.tab.album='yard';assert.equal(albumPreview(a),group(c)[0]);
 albumAction(a,'yardPick','winch');assert.equal(a.yardPick,undefined);
 dockAction(a,'viewBerth','winch');assert.ok(a.notice);assert.equal(a.page,'album');
 arrive(c,1);funded(c);
 const candidate=albumComparison(a,'yardPick','winch')[1];
 assert.deepEqual(candidate,berth(c,'winch'));
 const first=order(a,'kite'),second=order(a,'kite'),tender=order(a,'swift'),newType=order(a,'winch');
 assert.equal(first.faction,'forge');assert.equal(sailSkill(first),'kite');
 assert.equal(canFollowSail(first,first),false);assert.equal(canFollowSail(first,second),true);
 assert.equal(canFollowSail(first,{...second,faction:'league'}),false);
 assert.equal(canFollowSail({...first,faction:'common'},{...second,faction:'common'}),false);
 assert.equal(canFollowSail(first,tender),false);assert.equal(canFollowSail(first,newType),false);
 a.tab.album='all';assert.equal(canExhibit(a,'winch'),true);
 assert.match(album(a),/data-act="viewType:winch"[^>]*ownedHull[\s\S]+<img [^>]*data-print="winch-/);
 resetTrial(a,first);a.go('dock','status');dockAction(a,'roster',String(first.id),'flag');
 const main=dock(a);
 for(const phrase of ['普通技能 · 张侧帆','帆力最高 +24%','战斗 9 秒','旗舰技能 · 认旗跟帆','350 米','独立冷却','仅航行','响应僚舰','「'+second.name+'」','航务技能','船员经验','战斗联动 · 掩护旗舰冲撞','360 米','Shift + E','换链弹','恢复原弹种']){
  assert.ok(main.includes(phrase),phrase);
 }
 assert.equal(logSeaPractice(second,'fire'),20);
 resetTrial(a,second);assert.match(dock(a),/可响应旗令[\s\S]+炮术　20 \/ 1000/);
 dockAction(a,'dockTab','record');
 const log=dock(a),summary=handsSummary(second);
 for(const row of summary.rows)for(const text of [row.post,({seamanship:'拖带除外',gunnery:'试射上限 10%',repair:'锚泊抢修上限 10%',signals:'战时旗令'})[row.key],row.effect])assert.ok(log.includes(text),text);
 dockAction(a,'dockTab','fit');dockAction(a,'slot','1');dockAction(a,'fitOption','1');
 assert.equal(sailSkill(a.trialShip()),'');assert.equal(canFollowSail(first,a.trialShip()),false);
 dockAction(a,'slot','5');assert.doesNotMatch(dock(a),/认旗跟帆|张侧帆/);
 resetTrial(a,tender);dockAction(a,'dockTab','status');
 assert.match(dock(a),/普通技能 · 调帆过风[\s\S]+&lt;51°[\s\S]+前帆反推 9 秒/);
 resetTrial(a,newType);assert.match(dock(a),/锚泊 · F 打捞 · G 收索 ×2 \/ 9 秒/);
 resetTrial(a,c.ships[0]);assert.doesNotMatch(dock(a),/认旗跟帆|掩护旗舰冲撞/);
 assert.equal(validateState(c),true);
 const freight=app(startCareer({lead:'freight',seed:12}));freight.go('dock','status');
 assert.match(dock(freight),/<kbd>G<\/kbd>[\s\S]+浮桶诱敌[\s\S]+8 秒[\s\S]+仍会接战/);
});

test('港内点名的同厂同帆僚舰出海后才收到旗号，跟帆和独立冷却符合船坞说明',()=>{
 const a=app(),c=a.c;arrive(c,1);funded(c);
 const first=order(a,'kite'),second=order(a,'kite'),other=order(a,'swift');
 a.go('dock','status');resetTrial(a,first);
 dockAction(a,'roster',String(first.id),'flag');
 while(c.fleet.indexOf(second.id)>1)dockAction(a,'roster',String(second.id),'up');
 const text=dock(a).split('响应僚舰')[1].split('</p>')[0];
 assert.ok(text.includes('「'+second.name+'」'));assert.ok(!text.includes('「'+other.name+'」'));
 const boat=new Convoy(c),n=boat.n;
 assert.equal(toggleAnchor(n),'');boat.step(6);assert.equal(drive(n,1),'');
 boat.wind=boat.lead.h+Math.PI/2;
 const response=seaDevice(boat);
 assert.equal(response.name,'张侧帆');assert.ok(response.note.includes(second.name));
 assert.deepEqual(n.sailSignals.map(q=>q.id),[second.id]);
 const [signal]=n.sailSignals,orderNow={speed:4,wind:boat.wind};
 assert.ok(signal.delay>0);assert.equal(signal.cool,0);
 assert.equal(deckOrder(boat,1,orderNow,.01),orderNow);
 const changed=deckOrder(boat,1,orderNow,signal.delay);
 assert.equal(orderNow.speed,4);assert.equal(changed.speed,4*1.24);
 assert.equal(signal.active,9);assert.equal(signal.cool,stats(second).trait.cool);
 assert.equal(boat.n.deck.active,9);assert.equal(seaDevice(boat).name,'收侧帆');
 assert.equal(signal.active,0);assert.match(seaDevice(boat).error,/还要等/);
});
