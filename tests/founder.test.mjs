import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OPENING,newCampaign,validateState,currentScene} from '../src/game/campaign.js';
import {FOUNDERS,KEELS,STARTER_FITS,createFounders,founderPreview,startingFunds} from '../src/game/founder.js';
import {shipSize} from '../src/game/shipSize.js';
import {HULLS,PAINTS,stats} from '../src/game/hulls.js';
import {edition,details,checkCertificate} from '../src/game/keel.js';
import {addShip,equip,capacity} from '../src/game/company.js';
import {validateGear} from '../src/game/loadout.js';
import {sail} from '../src/game/calendar.js';
import {bestFreight,trade} from '../src/game/market.js';
import {legInfo} from '../src/game/routes.js';
import {bill} from '../src/ui/certificate.js';
import {tintPick} from '../src/ui/dock.js';
import {workPaint,isWorkboat} from '../src/game/workboat.js';
import {likeness} from '../src/ui/portraits.js';
import {founderChoice,newVoyage} from '../src/ui/landing.js';

const pack=JSON.parse(readFileSync(new URL('../src/story/lowtide.json',import.meta.url),'utf8'));
const seed=249173;
const purchased=[0,1,2];
const fundsOf=({credits,steel,cores,renown})=>({credits,steel,cores,renown});
const identity=v=>[v.id,v.name,v.type,v.drivetrain,v.keel,v.paint,v.fit,v.starFit,v.owned,v.mount,v.mounts,v.division];

test('首航可挑一艘中型或小型旗舰，只送一艘带打捞绞盘的小船',()=>{
 assert.deepEqual(FOUNDERS,['kite','freight','winch','swift']);
 for(const lead of FOUNDERS){
  const c=newCampaign({seed,lead,founder:{},pack});
  assert.equal(currentScene(c,pack).id,pack.start);
  assert.deepEqual(c.fleet,[1,4]);
  assert.deepEqual(c.ships.map(v=>v.id),c.fleet);
  assert.deepEqual(c.ships.map(v=>v.type),[lead,'swift']);
  assert.deepEqual(c.ships.map(v=>shipSize(stats(v))),[lead==='swift'?'小型':'中型','小型']);
  assert.deepEqual(c.collection,lead==='swift'?['swift']:[lead,'swift']);
  for(const v of c.ships){
   assert.equal(edition(HULLS[v.type]),'line');
   assert.equal(v.drivetrain,'sail');
   assert.equal(stats(v).drive,'sail');
   assert.equal(v.fit[1],0);
   assert.equal(v.keel.fit[1],0);
   assert.equal(v.owned[1],1);
   assert.equal(v.skin,0);
   assert.ok(!v.relics?.length);
  }
  const [main,tender]=c.ships;
  assert.equal(main.name,HULLS[lead].first);
  assert.equal(main.keel.firstName,main.name);
  assert.equal(main.mount,0);
  assert.equal(tender.mount,1);
  assert.equal(stats(tender).cargo,HULLS.swift.cargo-6);
  assert.notEqual(main.paint,tender.paint);
  assert.notEqual(main.keel.flag,tender.keel.flag);
  assert.equal(c.watch.posts[2],undefined);
  assert.ok(c.watch.names.includes('yan'));
  assert.equal(c.watch.posts[4].captain,'maeve');
  assert.equal(capacity(c),{kite:71,winch:71,freight:154,swift:50}[lead]);
  assert.deepEqual(fundsOf(c),{credits:6500,steel:8,cores:1,renown:1});
  assert.doesNotMatch(c.log[0].text,/预备队/);
  assert.equal(validateState(c,pack),true);
  assert.throws(()=>createFounders(c),/已有船籍/);
  assert.equal(addShip(c,'swift','后续造舰').id,5);
  assert.equal(validateState(c,pack),true);
 }
});

test('every paint, pennant, keel and fitting combination is delivered at the displayed bill in both careers',()=>{
 let n=0;
 for(const lead of FOUNDERS)for(const tune of KEELS)for(const paint of PAINTS.keys())for(const flag of details.keys()){
  for(let mask=0;mask<1<<STARTER_FITS.length;mask++)for(const bonus of [false,true]){
   const name='晨风'+mask,parts=purchased.filter(i=>mask&(1<<i));
   const founder={paint,tune,flag,parts};
   const preview=founderPreview(seed,{lead,name,...founder},bonus);
   const story=bonus?null:pack;
   const c=newCampaign({lead,seed,name,founder,bonus,pack:story});
   assert.equal(validateState(c,story),true);
   const {flagship,tender,funds,bill:r}=preview;
   assert.equal(Object.hasOwn(preview,'patrol'),false);
   assert.deepEqual(c.ships.map(identity),[flagship,tender].map(identity));
   assert.notEqual(flagship.paint,tender.paint);
   assert.notEqual(flagship.keel.flag,tender.keel.flag);
   assert.ok(c.ships.every(v=>v.drivetrain==='sail'&&v.keel.fit[1]===0));
   assert.deepEqual(fundsOf(c),funds);
   assert.equal(r.items.length,parts.length);
   assert.equal(c.ledger.reduce((sum,item)=>sum-item.delta,0),r.credits);
   assert.equal(c.credits,startingFunds(bonus).credits-r.credits);
   assert.equal(c.steel,startingFunds(bonus).steel-r.steel);
   assert.ok(c.credits>=3380&&c.steel>=0);
   assert.ok(checkCertificate(flagship)&&validateGear(flagship));
   assert.deepEqual([flagship.keel.paint,flagship.keel.tune,flagship.keel.flag],[paint,tune,flag]);
   assert.deepEqual(flagship.fit,[mask&4?2:0,mask&1?3:0,mask&2?2:0,0]);
   n++;
  }
 }
 assert.equal(n,6144);
});

test('纯帆与装机的舰型画和船契彼此独立，轮机拆装后仍可恢复首航帆装',()=>{
 const key=v=>likeness(v).match(/data-print="([^"]+)"/)?.[1];
 for(const lead of FOUNDERS)for(const id of [1,4])for(const engine of [1,2]){
  const c=newCampaign({seed,lead,founder:{parts:[0]}});
  const v=c.ships.find(p=>p.id===id),initial=v.fit[1];
  assert.equal(stats(v).drive,'sail');
  assert.match(bill(v,true),/随船配件.*海港标准帆/);
  assert.match(bill(v,true),initial===3?/纯帆 · 高桅轻帆/:/纯帆 · 海港标准帆/);
  assert.doesNotMatch(bill(v,true),/汽机|锅炉|省煤/);
  const sailKey=key(v),legacy=structuredClone(v);delete legacy.drivetrain;
  assert.ok(sailKey);assert.notEqual(sailKey,key(legacy));
  assert.match(likeness(v),/src="data:image\/svg\+xml/);
  assert.match(likeness(legacy),/src="game\/ships\//);
  assert.equal(equip(c,v,1,engine),'');
  const after=fundsOf(c);
  assert.equal(v.drivetrain,'sail');assert.notEqual(stats(v).drive,'sail');
  assert.notEqual(key(v),sailKey);
  assert.match(bill(v,true),engine===1?/当前动力.*双胀蒸汽机/:/当前动力.*分轴舵机/);
  assert.match(bill(v,true),/随船配件.*海港标准帆/);
  assert.equal(equip(c,v,1,initial),'');
  assert.equal(key(v),sailKey);
  assert.equal(equip(c,v,1,engine),'');
  assert.equal(equip(c,v,1,0),'');
  assert.equal(stats(v).drive,'sail');
  assert.deepEqual(fundsOf(c),after);
  assert.equal(validateState(c,null),true);
 }
});

test('剧情只签白鲸湾驮鲸，切到自由航海可选四种帆装船体，按比例标船长',()=>{
 const base={startType:'kite',free:false,company:'试航',name:'初阳'};
 const story=newVoyage({...base,founder:{seed}});
 assert.match(story,/data-starter-view data-type="freight"/);
 assert.match(story,/白鲸湾造　·　左右舷各三门炮/);
 assert.match(story,/开启序章/);assert.doesNotMatch(story,/data-act="lead:/);
 const body=newVoyage({...base,free:true,founder:{seed}});
 const cards=[...body.matchAll(/data-print="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(cards.length,4);assert.equal(new Set(cards).size,4);
 assert.ok(cards.every(k=>k.includes('-sail-')));
 assert.doesNotMatch(body,/game\/ships\/|收车|静风标称|省煤/);
 assert.match(body,/标称帆速/);assert.equal(body.match(/data-starter-view/g)?.length,1);
 assert.match(body,/<div data-starter-view data-type="kite"[^>]*><\/div>/);
 assert.doesNotMatch(body,/拖动旋转/);
 assert.match(body,/data-metric-rule/);assert.match(body,/hullSection/);
 assert.match(body,/小型 · 探路/);assert.match(body,/中型 · 护航/);
 assert.doesNotMatch(body,/配船|赠送|梅芙|严海|换舷|编队|start:port|starterHero|读序章|加装轮机/);
 const lengths=[...body.matchAll(/class="hullPrint" style="--loa:([\d.]+)%"/g)].map(m=>+m[1]);
 assert.equal(lengths.length,FOUNDERS.length);
 FOUNDERS.forEach((k,i)=>assert.ok(Math.abs(lengths[i]/lengths[0]-HULLS[k].length/HULLS.kite.length)<.0001));
 assert.doesNotMatch(body,/姐姐下葬|谁签|她刚签|剧情生涯/);
 const free=body;
 assert.doesNotMatch(free,/读序章/);assert.match(free,/data-act="startMode:free" aria-pressed="true".*自由航海/s);assert.doesNotMatch(free,/开启序章/);
 const options=newVoyage({...base,founder:{seed,page:'parts'}});
 assert.match(options,/高桅轻帆/);assert.doesNotMatch(options,/省煤/);
});

test('初始原木麻帆颜色贯穿下水、船契与船坞，换漆和稀有外观保留出生记录',()=>{
 const names=['靛青舷边','砖红舷边','白帆蓝边','松绿舷边','褪红舷边','炭灰橙旗'];
 for(const lead of FOUNDERS)for(const paint of PAINTS.keys()){
  const c=newCampaign({seed,lead,founder:{paint}}),v=c.ships[0];
  assert.ok(c.ships.every(isWorkboat));
  const show=newVoyage({startType:lead,free:false,company:'黎明',name:'初阳',founder:{seed,paint,page:'colors'}});
  for(const name of names)assert.ok(show.includes('aria-label="'+name+'"'));
  assert.equal(workPaint(v).name,names[paint]);
  assert.equal(workPaint(v).flag,PAINTS[paint].flag);
  assert.ok(v.history.some(({msg})=>msg.includes(names[paint])));
  const color=u=>tintPick({c,trialShip:()=>u});
  assert.ok(color(v).includes(names[paint]+'　·　原木麻帆'));
  const special={...v,skin:1,paint:(paint+1)%6};
  assert.ok(!isWorkboat(special));
  assert.ok(color(special).includes(PAINTS[special.paint].name+'　·　极昼'));
  assert.ok(color(special).includes('原木麻帆'));
  assert.ok(bill(special,true).includes(names[paint]));
  const old={...v};delete old.drivetrain;
  assert.ok(color(old).includes(PAINTS[paint].name+'　·　原厂'));
  assert.ok(!color(old).includes('原木麻帆'));
 }
});

test('extras use shipyard stock and can be removed or put back for free',()=>{
 const c=newCampaign({seed,lead:'winch',founder:{parts:purchased}});
 const [main,tender]=c.ships,before=fundsOf(c);
 assert.deepEqual(before,{credits:3380,steel:0,cores:1,renown:1});
 assert.equal(c.ledger.length,1);
 for(const {slot,index} of STARTER_FITS){
  assert.equal(equip(c,main,slot,0),'');
  assert.equal(equip(c,main,slot,index),'');
 }
 assert.equal(equip(c,tender,4,0),'');
 assert.equal(stats(tender).cargo,28);
 assert.equal(equip(c,tender,4,1),'');
 assert.equal(stats(tender).cargo,22);
 assert.deepEqual(fundsOf(c),before);
 assert.equal(c.ledger.length,1);
 assert.equal(validateState(c,null),true);
});

test('signing and changing a name preserves the original, safely displayed on the paper',()=>{
 const name='<海风 & 潮>',company='\"><商会>';
 const c=newCampaign({seed,name,company,lead:'freight',founder:{paint:4,flag:1,tune:2}});
 c.ships[0].name='第二次远航';
 const loaded=JSON.parse(JSON.stringify(c));
 assert.equal(validateState(loaded,null),true);
 assert.equal(loaded.ships[0].name,'第二次远航');
 assert.equal(loaded.ships[0].keel.firstName,name);
 const html=bill(loaded.ships[0],true);
 assert.match(html,/首航船名/);
 assert.match(html,/&lt;海风 &amp; 潮&gt;/);
 assert.doesNotMatch(html,/<海风/);
 const page=newVoyage({startType:'freight',free:false,name,company,founder:{seed}});
 assert.doesNotMatch(page,/<商会>|<海风/);
 assert.match(page,/&lt;海风 &amp; 潮&gt;/);
 for(const taken of ['拾潮','拾潮艇','追风']){
  const n=newCampaign({seed,founder:{},name:taken});
  assert.equal(new Set(n.ships.map(v=>v.name)).size,2);
 }
});

test('invalid options cannot obtain a rare model or create out-of-range fittings and previews consume no world random numbers',()=>{
 const founder={parts:[0,0,0,-1,'1',null],paint:99,tune:3,flag:-1};
 const c=newCampaign({seed,lead:'regent',name:'  ',founder});
 const ordinary=newCampaign({seed,lead:'kite',founder:{parts:[0]}});
 assert.deepEqual(c,ordinary);
 const d=newCampaign({seed,lead:'kite',founder:{parts:[2,1],paint:5,tune:2,flag:3}});
 assert.deepEqual(c.ports,d.ports);
 assert.deepEqual(c.auctions,d.auctions);
 assert.deepEqual(c.requests,d.requests);
 assert.equal(c.seed,d.seed);
 const stamps=details.map((_,flag)=>founderPreview(seed,{flag}).flagship.keel.stamp);
 assert.equal(new Set(stamps).size,details.length);
 const [first,next]=[1,3].map(flag=>founderPreview(seed,{lead:'swift',paint:2,flag}).tender);
 assert.equal(first.paint,next.paint);
 assert.notEqual(first.keel.flag,next.keel.flag);
 assert.notEqual(likeness(first),likeness(next));
});

test('legacy campaigns keep the older reserve vessel, original captain positions and papers',()=>{
 for(const lead of OPENING){
  const c=newCampaign({seed,lead,pack});
  const old=JSON.parse(JSON.stringify(c));
  assert.equal(validateState(old,pack),true);
  assert.equal(old.ships.length,4);
  assert.equal(old.ships[0].type,lead);
  assert.equal(old.ships[2].type,'freight');
  assert.equal(old.ships[0].keel.firstName,undefined);
  assert.ok(old.ships.every(v=>v.drivetrain===undefined));
  assert.doesNotMatch(bill(old.ships[0],true),/首航船名/);
  assert.deepEqual(old.fleet,[1,2,4]);
 }
});

test('draft retains personal choices when changing hull or career and ignores extra actions off-page',()=>{
 const a={startType:'kite',free:false,company:'晨海',name:'出港钟',page:'new',founder:{seed},render(){}};
 const act=(k,v)=>founderChoice(a,k,v);
 act('tune','1');act('flag','2');act('paint','5');act('part','2');act('lead','winch');assert.notEqual(a.startType,'winch');
 act('startMode','free');act('lead','winch');act('startMode','free');assert.equal(a.startType,'winch');
 act('startMode','story');assert.equal(a.startType,'freight');act('startMode','free');
 assert.equal(a.name,'出港钟');
 assert.equal(a.free,true);
 assert.equal(a.startType,'winch');
 assert.equal(a.founder.paint,5);
 assert.equal(a.founder.flag,2);
 assert.equal(a.founder.tune,1);
 assert.deepEqual(a.founder.parts,[2]);
 act('part','2');
 assert.deepEqual(a.founder.parts,[]);
 act('name');
 assert.notEqual(a.name,'出港钟');
 act('lead','regent');
 assert.equal(a.startType,'winch');
 a.page='port';act('lead','freight');
 assert.equal(a.startType,'winch');
});

test('first commercial leg is funded after full fitting, including the cash reserve and travel costs',()=>{
 // Exercise the real market, calendar and standard leg bill. Isolate economics
 // from sailing skill and hostile encounters. Let prices move over the trip.
 let openings=0,smallest=Infinity,largest=-Infinity;
 for(const lead of FOUNDERS)for(const bonus of [false,true])for(const parts of [[],purchased]){
  for(let i=0;i<128;i++){
   const seed=Math.imul(i+13,2654435761)>>>0;
   const c=newCampaign({seed,lead,bonus,founder:{parts},pack:bonus?null:pack});
   const before=c.credits,leg=legInfo(c,0,1);
   const [load]=bestFreight(c,0,1,leg.slots,c.fleet,c.credits-c.reserve-leg.cost);
   assert.ok(load&&load.n>=1);
   assert.equal(trade(c,load.k,load.n),'');
   assert.ok(c.credits>=c.reserve+leg.cost);
   assert.equal(sail(c,1,'normal',{cleared:true}),'');
   assert.equal(trade(c,load.k,load.n,false),'');
   smallest=Math.min(smallest,c.credits-before);
   largest=Math.max(largest,c.credits-before);
   openings++;
  }
 }
 assert.equal(openings,2048);
 assert.ok(smallest>0);
 console.log('首航受控样本',openings,'净收益',smallest,'至',largest);
});
