import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,newCampaign} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {PORTS} from '../src/game/atlas.js';
import {makePilotDrill} from '../src/game/pilotDrill.js';
import {stats} from '../src/game/hulls.js';
import {group} from '../src/game/company.js';
import {harbor,services,portInfo,waitCard} from '../src/ui/harbor.js';
import {market} from '../src/ui/bazaar.js';
import {album,operations} from '../src/ui/album.js';
import {works} from '../src/ui/foundry.js';
import {routes} from '../src/ui/shipping.js';
import {drillCard} from '../src/ui/practicePier.js';

const desk=(c,pack=null)=>({c,pack,options:{fullHUD:true},focus:c.fleet[0],anchor:{},tab:{},restDays:2,
 item:'grain',amount:1,buy:true,to:1,sortBy:'list',auction:0,source:'',regFilter:'all',yardFamily:-1,
 patrol:0,work:0,batch:1,autoWork:-1,autoBatch:1,selectedRoute:0});
function clean(html){
 assert.doesNotMatch(html,/undefined|NaN|拖动环视|也可拖动|试试其他筛选|点剪影|点击|先挑一艘|先看本港|看看钱|想订|怎么运货|LOT　|SIGHTING|按空格可暂停|无人跟价即成交，只在|商队和工坊继续运转|请外地师傅|先投资也行/);
 for(const [,tip] of html.matchAll(/data-tip="([^"]*)"/g))assert.doesNotMatch(tip,/你可以|再决定|按下|双击|请先|记得|想出价/);
 return html;
}
test('旧生涯八港，港务和交易入口、日期与履约成本',()=>{
 const c=newCampaign({bonus:true}),a=desk(c);
 assert.equal(PORTS.length,8);
 for(const p of PORTS){
  c.at=p.id;a.to=(p.id+1)%8;
  const before=structuredClone(c);
  assert.match(clean(harbor(a)),/data-act="loadCargo".*data-act="castOff"/s);
  assert.match(clean(services(a)),/crew:open.*go:works.*go:routes.*go:album.*drill:start/s);
  assert.match(clean(portInfo(a)),/本港产出.*基本需求.*go:operations:survey/s);
  assert.match(clean(waitCard(a)),/停泊费.*拍卖截止.*lighter.*layover/s);
  for(const [tab,proof] of Object.entries({spot:/ware:grain.*cargoLedger:1.*tradeTotal/s,local:/收件船.*shopSign.*shopBill/s,
   requests:/接单锁价.*含到期当日.*逾期.*保留已收货款/s,inventory:/主队货舱.*unload.*私仓/s,auction:/viewNext:.*viewSale:.*立即成交扣款.*bid:4.*reserveLot:/s})){
   a.tab.market=tab;assert.match(clean(market(a)),proof);
  }
  for(const t of ['make','project','sites']){
   a.tab.works=t;assert.match(clean(works(a)),/go:works:project/);
  }
  for(const t of ['patrol','hunt','survey']){
   a.tab.operations=t;assert.match(clean(operations(a)),t==='patrol'?/限时.*sortie:patrol:0.*撤退或败北 2 天/s:/主队整备/);
  }
  assert.deepEqual(c,before);
 }
});
test('故事首港锁定、实船与舰谱、商路空态',()=>{
 const a=desk(startCareer({pack:meridianChapter}),meridianChapter);
 clean(harbor(a));
 a.tab.market='auction';const lots=clean(market(a));
 assert.match(lots,/viewSale:.*航次 0 .*上拍提醒/s);
 assert.doesNotMatch(lots,/data-act="bid:/);
 for(const t of ['all','museum','yard']){
  a.tab.album=t;const html=clean(album(a));
  assert.match(html,t==='yard'?/yardRefit:.*需首靠外港.*go:chart/s:t==='museum'?/典藏移交.*产业特许/s:/registryGrid/);
 }
 a.tab.routes='new';assert.match(clean(routes(a)),/需靠过外港.*go:chart/s);
 a.tab.works='make';assert.match(clean(works(a)),/自动开工 · 需投资本港/);
});
test('抵港只列本港未交数量，停泊中和在航商队分开',()=>{
 const a=desk(newCampaign({bonus:true})),c=a.c;
 c.contracts=[{k:'grain',at:0,left:3,n:9},{k:'grain',at:1,left:7,n:12}];
 const port=clean(harbor(a));
 assert.match(port,/go:market:requests.*麦粮 × 3/s);
 assert.doesNotMatch(port,/麦粮 × 7|先留足交付/);
 c.routes=[{paused:true}];
 assert.doesNotMatch(waitCard(a),/商队在航/);
 c.routes.push({run:{due:3}});
 assert.match(waitCard(a),/商队在航.*未结委托 2 份/s);
});
test('商路风险和利润条件可查，开设与运货按钮保留',()=>{
 const a=desk(newCampaign({bonus:true}));
 a.tab.routes='new';a.c.visited=[0,1];
 const html=clean(routes(a));
 assert.match(html,/route:boat.*route:to.*route:out.mode.*route:back.mode.*allowEmpty/s);
 assert.match(html,/随队 \/ 跑商 · 粮价 −12%/);
 for(const p of PORTS)assert.doesNotMatch(p.bonus,/[。；]/);
 assert.match(PORTS[6].bonus,/20 箱封顶 210 银铢 · 补贴合计 ≤ 售价 15%/);
 assert.match(html,/被劫.*航费.*补贴上限.*routeConfirm/s);
});
test('精靠试船只留船型与动力，结束时保留实测值',()=>{
 const c=makePilotDrill(newCampaign({founder:{}}),'paddle'),n=c.cruise;
 const v={c,n,lead:n.fleet[0],convoy:{info:[stats(group(c)[0])]},tryBoats:true,drill:'paddle'};
 const list=clean(drillCard(v));
 assert.equal(list.match(/data-act="drill:choose:/g).length,7);
 assert.doesNotMatch(list,/短暂进车|留意船头|回转。/);
 v.tryBoats=false;
 assert.match(clean(drillCard(v)),/nav:hourDrill.*nav:nightDrill.*nav:drillResume/s);
 v.conclusion=true;
 assert.match(clean(drillCard(v)),/偏离中线.*离岸.*船身夹角.*碰撞.*drill:start/s);
});
