import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Triangle} from 'three';
import {ITEMS} from '../src/game/atlas.js';
import {newCampaign,moor} from '../src/game/campaign.js';
import {qty,weight,deposit} from '../src/game/company.js';
import {quote,sign} from '../src/game/market.js';
import {firstOffer,sellFirst} from '../src/game/journey.js';
import {launchFleet,berths,caches,startSalvage} from '../src/game/voyage.js';
import {workDeck} from '../src/game/roadstead.js';
import {freightPlan,freightFrame,supplyLots} from '../src/game/freightHandling.js';
import {liftFreight,freightStage,freightView} from '../src/view/freightHoist.js';
import {bazaarAction} from '../src/ui/bazaar.js';
import {journeyAction} from '../src/ui/journey.js';
import {handleFreight} from '../src/ui/cargoHandling.js';
import {parseArchive,serialized} from '../src/ui/archive.js';

const lot=(n=1,from='market',to='ship',key='grain')=>({key,n,from,to});
const plan=(...args)=>freightPlan([lot(...args)]);
function port(){
 const c=newCampaign({seed:42}),n=launchFleet(c);
 const move=p=>Object.assign(n.fleet[0],{x:p.x,z:p.z});
 move(caches[0]);assert.equal(startSalvage(c,0),'');
 assert.equal(workDeck(c,n.job.total).count,12);
 move(berths[1]);n.cleared=true;assert.equal(moor(c,1),'');
 return c;
}

// A native dialog is the only DOM surface the timed command touches.
// Advance requestAnimationFrame explicitly, including a stale callback.
function harness(t,c=newCampaign({seed:42})){
 const frames=new Map();let id=0,time=0;
 class Card{
  constructor(){this.nodes=new Map()}
  setAttribute(){} focus(){}
  showModal(){this.open=true}
  close(){this.open=false}
  remove(){this.isConnected=false}
  querySelector(key){
   if(!this.nodes.has(key))this.nodes.set(key,{setAttribute(){},getContext:()=>host.canvasContext,width:576,height:288});
   return this.nodes.get(key);
  }
 }
 const host={append(dialog){this.dialog=dialog;dialog.isConnected=true}};
 const env={document:{createElement(){return new Card()},getElementById(){return host},hidden:false},
  HTMLDialogElement:Card,requestAnimationFrame(fn){frames.set(++id,fn);return id},
  cancelAnimationFrame(i){frames.delete(i)}};
 for(const [k,value] of Object.entries(env)){
  const old=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,k,{configurable:true,value});
  t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
 }
 return {c,page:'market',tab:{market:'spot'},screen:host,options:{},saves:[],messages:[],
  item:'grain',amount:10,buy:true,storage:false,render(){},
  get dialog(){return host.dialog},
  click(code){assert.ok(bazaarAction(this,...code.split(':')))},
  say(note){this.messages.push(note)},
  run(fn,note,after){
   const err=fn();
   if(err){this.say(err);return false}
   this.saves.push(serialized(c));this.say(note);after?.();return true;
  },
  frame(n=1){
   let fired;
   while(n--){
    for(const [i,fn] of [...frames]){frames.delete(i);fn(time);fired=fn}
    time+=100;
   }
   return fired;
  }
 };
}

test('装卸实秒随货量增长，私人仓库、货舱与市集往返各走同一条实物路径',()=>{
 assert.ok(plan(1).seconds>1&&plan(1).seconds<plan(12).seconds&&plan(12).seconds<plan(100).seconds);
 assert.ok(plan(500).seconds<3);
 assert.equal(plan(0),null);
 for(const [from,to] of [['market','ship'],['market','vault'],['vault','ship'],['ship','shop']]){
  const a=plan(12,from,to).batches[0],b=plan(12,to,from).batches[0];
  assert.deepEqual([a.left,a.right],[b.left,b.right]);
  for(const heave of [-.055,0,.055]){
   const start=liftFreight(a,0,heave),end=liftFreight(a,1,heave);
   assert.equal(start.x,liftFreight(b,1,heave).x);
   assert.equal(start.floor,from==='ship'?.447+heave:0);
   assert.equal(end.floor,to==='ship'?.447+heave:0);
   assert.equal(end.x,liftFreight(b,0,heave).x);
   assert.ok(start.x*end.x<0);
   for(let i=0;i<=100;i++){
    const p=liftFreight(a,i/100,heave);
    if(Math.abs(p.x)<3.65)assert.ok(Math.abs(p.floor-1.558)<1e-9);
    assert.ok(p.wire>0&&p.wireY>p.floor+2);
   }
  }
 }
});

test('十四种货物按批起吊，共用同种货样，转场处置一次并恢复渲染目标',()=>{
 const lots=ITEMS.map((key,i)=>lot(i+1,'ship','vault',key));
 const plan=freightPlan(lots),stage=freightStage(plan,3);
 assert.equal(plan.total,105);assert.equal(plan.batches.length,5);
 const freed=new Set(),parts=new Set();
 for(const b of plan.batches){
  const state=freightFrame(plan,b.start+b.seconds/2);
  stage.set(state,b.start);
  const loads=[];
  stage.scene.traverseVisible(o=>{
   if(ITEMS.includes(o.name)){
    loads.push(o.name);
    assert.ok(o.geometry.attributes.color&&o.geometry.attributes.normal);
    assert.ok(Math.abs(o.geometry.boundingBox.min.y)<1e-6);
   }
  });
  assert.deepEqual(loads,b.lots.map(l=>l.key));
 }
 stage.scene.traverse(o=>{if(o.geometry)parts.add(o.geometry)});
 for(const g of parts)g.addEventListener('dispose',()=>{assert.ok(!freed.has(g));freed.add(g)});
 stage.dispose();assert.equal(freed.size,parts.size);
 const old={},ctx={createImageData(){return {data:new Uint8ClampedArray(8*4*4)}}};
 let target=old;
 const renderer={getRenderTarget(){return target},setRenderTarget(t){target=t},
  render(){assert.notEqual(target,old)},readRenderTargetPixels(){throw Error('断开')}};
 const view=freightView(renderer,{width:8,height:4,getContext:()=>ctx},plan,3);
 assert.throws(()=>view.show(freightFrame(plan,.7),.7),/断开/);
 assert.equal(target,old);view.dispose();
});

test('三样混货从两端起吊，整段扫过的空间都能避开旗尖、舷缆、斜撑和货棚',()=>{
 const keys=['copper','silk','dye'];
 for(const [from,to] of [['ship','vault'],['vault','ship'],['market','ship'],['shop','market'],['vault','shop']]){
  const plan=freightPlan(keys.map((key,i)=>lot(3+i,from,to,key)));
  const batch=plan.batches[0],stage=freightStage(plan);
  const object=name=>stage.scene.getObjectByName(name);
  const sling=object('Cargo sling'),water=object('Basin');
  assert.equal(plan.total,12);
  assert.equal(plan.seconds,1.13+.146*Math.sqrt(12));
  // Both endpoints at the two limits of ship heave, plus the traverse.
  for(const t of [Math.PI/2/2.78,Math.PI*1.5/2.78]){
   const boxes=[];
   for(const u of [0,.5,1]){
    stage.set({batch,u},t);
    stage.scene.updateMatrixWorld(true);
    const bounds=new Box3().setFromObject(sling,true);
    const delta=liftFreight(batch,u,.054*Math.sin(t*2.78));
    assert.ok(Math.abs(bounds.min.y-delta.floor)<1e-6);
    assert.ok(Math.abs(sling.position.x-delta.x)<1e-6);
    assert.deepEqual(sling.children.find(o=>o.visible).children.map(o=>o.name),keys);
    boxes.push(bounds);
   }
   const [a,m,b]=boxes;
   a.max.y=b.max.y=m.max.y;
   m.min.x=Math.min(a.min.x,b.min.x);m.max.x=Math.max(a.max.x,b.max.x);
   // Only flush contact with the two load surfaces is intentional.
   for(const box of [a,b])box.min.y+=.001;
   const tri=new Triangle();
   for(const name of [batch.left+'-1',batch.right+'1','Gantry']){
    const o=object(name),pos=o.geometry.attributes.position;
    for(let j=0;j<pos.count;j+=3){
     tri.a.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld);
     tri.b.fromBufferAttribute(pos,j+1).applyMatrix4(o.matrixWorld);
     tri.c.fromBufferAttribute(pos,j+2).applyMatrix4(o.matrixWorld);
     assert.ok(!boxes.some(box=>box.intersectsTriangle(tri)),name+' intrudes at '+j);
    }
   }
  }
  const mats=new Set();let backgroundTriangles=0,meshes=0;
  stage.scene.traverseVisible(o=>{
   if(!o.isMesh)return;
   meshes++;mats.add(o.material);
   if(!keys.includes(o.name))backgroundTriangles+=o.geometry.attributes.position.count/3;
  });
  assert.equal(meshes,10);assert.equal(mats.size,1);
  assert.ok(backgroundTriangles<7700&&water.geometry.attributes.position.count/3<1300);
  const pose=()=>[water.position.toArray(),sling.position.toArray(),object('ship1')?.position.y];
  stage.set({batch,u:0},.31);const moving=pose();
  stage.set({batch,u:1},.98);assert.notDeepEqual(moving[0],pose()[0]);
  stage.set({batch,u:0},.31,true);const still=pose();
  stage.set({batch,u:1},.98,true);assert.deepEqual(still,pose());
  assert.ok(Math.abs(still[1][0])<.12);
  stage.dispose();
 }
});

test('普通与低画质共用装卸目标，减弱动态每批只绘一次，撤回不遗漏模型或目标',t=>{
 const a=harness(t),c=a.c;
 for(const [key,n] of [['copper',3],['silk',4],['dye',5]])deposit(c.cargo,key,n,60*n);
 const before=structuredClone(c),prior={};
 const ctx={createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};
 a.screen.canvasContext=ctx;
 for(const quality of [0,2])for(const reduced of [false,true]){
  let active=prior,draws=0,disposed=0;
  const resources=new Set();
  const watch=obj=>{
   if(resources.has(obj))return;
   resources.add(obj);obj.addEventListener('dispose',()=>{disposed++;assert.ok(resources.delete(obj))});
  };
  const renderer={getRenderTarget:()=>active,setRenderTarget(target){active=target},
   render(scene){
    assert.notEqual(active,prior);watch(active);
    assert.equal(active.width,576);assert.equal(active.height,288);
    scene.traverse(o=>{if(o.isMesh){watch(o.geometry);watch(o.material)}});
    draws++;
   },readRenderTargetPixels(){}};
  a.options={quality,reduced};a.view={quality,renderer};
  a.click('unload');const stale=a.frame(7);
  assert.equal(active,prior);
  assert.equal(draws,reduced?1:7);assert.equal(resources.size,12);
  a.click('freightCancel');a.click('freightFinish');stale(6000);
  assert.equal(active,prior);assert.equal(resources.size,0);assert.equal(disposed,12);
  assert.equal(a.saves.length,0);assert.deepEqual(c,before);
 }
});

test('市集待成交不扣款，连续按键和最后一帧竞态只结一笔，报价、随船货与档案一致',t=>{
 const a=harness(t),c=a.c,at=c.at,was=c.credits,price=quote(c,at,'grain',10,true),day=c.day;
 const before=structuredClone(c);
 a.click('trade');a.click('trade');const last=a.frame(8);
 assert.deepEqual(c,before);assert.equal(a.saves.length,0);
 assert.match(a.dialog.innerHTML,/立即搬完/);assert.match(a.dialog.querySelector('.freightStatus b').textContent,/麦粮 10 箱/);
 const pending=parseArchive(serialized(c));
 assert.equal(pending.credits,was);assert.equal(weight(pending.cargo),0);
 a.amount=1;a.item='wood';a.storage=true;
 a.click('freightFinish');a.click('freightFinish');last(6000);
 assert.equal(c.credits,was-price);assert.equal(c.day,day);assert.equal(c.transactions,before.transactions+1);
 assert.equal(qty(c.cargo,'grain'),10);assert.equal(qty(c.ports[at].hold,'grain'),0);
 assert.equal(a.saves.length,1);assert.equal(parseArchive(a.saves[0]).credits,c.credits);
 a.click('trade');a.frame(32);assert.equal(qty(c.ports[at].hold,'wood'),1);
 assert.equal(a.saves.length,2);assert.equal(c.day,day);
});

test('撤回、Esc、切页、载入、弹层消失和行情改变均不可补成交',t=>{
 const a=harness(t);
 for(const reason of ['cancel','escape','leave','restore','remove','quote']){
  const c=a.c;a.page='market';a.click('trade');a.frame(7);
  if(reason==='cancel')a.click('freightCancel');
  if(reason==='escape')a.dialog.onkeydown({code:'Escape',stopPropagation(){},preventDefault(){}});
  if(reason==='leave')a.page='port';
  if(reason==='restore')a.c=structuredClone(c);
  if(reason==='remove')a.dialog.remove();
  if(reason==='quote')c.ports[c.at].stock.grain--;
  const before=structuredClone(c);
  a.frame(42);a.click('freightFinish');
  assert.equal(a.dialog.open,false);assert.deepEqual(c,before);assert.equal(a.saves.length,0);
 }
 assert.match(a.messages.at(-1),/行情/);
});

test('整舱混合卸货、单货回装和仓内转售保留箱数与成本，首航不凭仓货生回执',t=>{
 const c=port(),a=harness(t,c),vault=c.ports[c.at].hold;
 deposit(c.cargo,'wood',3,201);deposit(c.cargo,'dye',5,1370);deposit(c.cargo,'cloth',4,378);
 const total=weight(c.cargo),day=c.day;
 a.click('unload');a.frame(18);assert.equal(weight(c.cargo),total);assert.equal(weight(vault),0);
 a.frame(42);assert.equal(weight(vault),total);assert.equal(weight(c.cargo),0);
 assert.equal(vault.wood.cost,201);
 a.click('move:wood:0:2');a.click('freightFinish');
 assert.equal(c.cargo.wood.cost,134);assert.equal(vault.wood.cost,67);
 Object.assign(a,{item:'grain',buy:false,storage:true,amount:2});
 a.click('trade');a.frame(30);
 assert.equal(qty(vault,'grain'),10);assert.ok(!c.cruise.receipt);
 a.click('move:grain:0:10');a.frame(30);
 a.storage=false;a.amount=10;a.click('trade');a.frame(30);
 assert.equal(c.cruise.receipt.n,10);assert.equal(c.day,day);assert.equal(a.saves.length,5);
});

test('首航确认仍由原报价保护，抢签订单时撤回，履约先私仓再主队且只发一份实收',t=>{
 const c=port(),a=harness(t,c),offer=firstOffer(c),o=c.requests.find(o=>o.at===1);
 a.modal={kind:'firstSale',arg:offer};
 const before=c.credits;
 handleFreight(a,[lot(offer.n,'ship','market')],()=>sellFirst(c,offer));
 a.frame(3);assert.equal(sign(c,o.id),'');a.frame(30);
 assert.equal(c.credits,before);assert.equal(a.saves.length,0);assert.ok(!c.cruise.receipt);
 a.modal=null;
 deposit(c.ports[1].hold,'grain',2,44);
 const amount=Math.min(o.left,14);
 assert.deepEqual(supplyLots(c,{grain:amount},'market'),[lot(2,'vault','market'),lot(amount-2,'ship','market')]);
 a.click('deliver:'+o.id);a.frame(20);
 assert.equal(c.credits,before);assert.ok(!c.cruise.receipt);
 a.frame(32);
 assert.equal(c.cruise.receipt.source,'contract');assert.equal(c.cruise.receipt.value,c.credits-before);
 assert.equal(c.cruise.receipt.n,amount);assert.equal(a.saves.length,1);
});

test('首航弹窗撤回仍停在原报价，确认和连续点击只打开一张回执',t=>{
 const c=port(),a=harness(t,c),offer=firstOffer(c),before=structuredClone(c),receipts=[];
 a.page='port';a.modal={kind:'firstSale',arg:offer};a.show=kind=>receipts.push(kind);
 journeyAction(a,'sell');a.frame(5);
 assert.ok(a.dialog.open);assert.deepEqual(c,before);
 a.dialog.onclick({stopPropagation(){},target:{closest:()=>({dataset:{act:'freightCancel'}})}});
 assert.deepEqual(c,before);assert.equal(a.modal.arg,offer);
 journeyAction(a,'sell');journeyAction(a,'sell');a.frame(7);
 const click=a.dialog.onclick;
 for(let i=0;i<2;i++)click({stopPropagation(){},target:{closest:()=>({dataset:{act:'freightFinish'}})}});
 assert.deepEqual(receipts,['receipt']);assert.equal(a.saves.length,1);
 assert.equal(c.cruise.receipt.n,offer.n);assert.equal(c.credits,before.credits+offer.value);
});
