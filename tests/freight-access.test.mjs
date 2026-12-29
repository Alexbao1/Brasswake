import test from 'node:test';
import assert from 'node:assert/strict';
import story from '../src/story/lowtide.json' with {type:'json'};
import {newCampaign,startCareer,validateState,currentScene,actStory,moor} from '../src/game/campaign.js';
import {read} from '../src/game/story.js';
import {advanceDay} from '../src/game/calendar.js';
import {sign,deliver,trade} from '../src/game/market.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {yardStage} from '../src/game/yardAccess.js';
import {Convoy,berths} from '../src/game/voyage.js';
import {freightPorts,scheduleRoute,quoteRoute,pauseRoute,recall,editRoute} from '../src/game/routes.js';
import {draft,routes,dispatchChange,shippingAction,forecast} from '../src/ui/shipping.js';
import {chart} from '../src/ui/chart.js';
import {storyPin} from '../src/ui/harbor.js';
import {portPaper} from '../src/ui/portChart.js';

function desk(c){
 return {c,to:6,tab:{routes:'new'},page:'routes',render(){},go(page,id){this.page=page;this.tab[page]=id},
  run(fn,msg,after){assert.equal(fn(),'');after?.()}};
}
function atHome(c){
 new Convoy(c);assert.equal(moor(c,0),'');
 assert.deepEqual(c.visited,[0]);assert.equal(c.trips,0);
 return desk(c);
}
function finishLeg(c){
 const run=c.routes[0].run;
 assert.ok(run);
 for(let i=0;i<24&&run.due>c.day;i++)advanceDay(c);
 assert.equal(c.day,run.due);
}
const fresh=()=>startCareer({seed:42,lead:'kite'});
const plan=to=>({boat:1,guard:0,from:0,to,style:'normal',floor:0,out:{mode:'auto'},back:{mode:'auto'}});

test('出海靠回白鲸湾取得小船后，商队不再替新手扫描全港差价或先跑外港',()=>{
 const c=fresh(),a=atHome(c);
 assert.equal(c.ships.length,2);assert.deepEqual(freightPorts(c),[]);
 const before=structuredClone(c);
 draft(a);assert.equal(a.routeDraft.to,null);assert.equal(forecast(a),'');
 for(const tab of ['new','list']){
  a.tab.routes=tab;
  const html=routes(a);
  assert.match(html,/新商路 · 需靠过外港/);assert.match(html,/go:market:requests/);
  assert.doesNotMatch(html,/routeConfirm|route:to|预计卖得|往返预计|被劫|undefined/);
  for(const p of berths.slice(1))assert.ok(!html.includes(p.name));
 }
 a.tab.routes='new';dispatchChange(a,'to','6');assert.equal(a.routeDraft.to,null);
 for(const p of berths.slice(1)){
  const q=plan(p.id);
  assert.equal(quoteRoute(c,q),null);assert.equal(quoteRoute(c,q,true),null);
  assert.match(scheduleRoute(c,q),/主队.*靠/);
 }
 a.routeDraft=plan(6);
 assert.equal(forecast(a),'');assert.ok(shippingAction(a,'routeConfirm'));
 assert.doesNotMatch(routes(a),/鳐背集市|routeConfirm/);
 assert.deepEqual(c,before);
});

test('传闻、已签订单和目视认港不等于靠岸。主队可以交货、读主线、从对岸开回程商路',()=>{
 const c=startCareer({seed:42,lead:'kite',pack:story});
 for(let i=0;i<3;i++){
  const q=currentScene(c,story);
  read(story,c.story,c.at,999);
  assert.equal(actStory(c,story,q.choices[0].order),'');
 }
 const a=atHome(c);a.pack=story;
 assert.equal(c.story.at,'dock');
 assert.match(storyPin(a),/尚未上图[^]*赤炉港/);
 assert.equal(currentScene(c,story).ready,false);
 const order=c.requests.find(o=>o.at===1);assert.equal(sign(c,order.id),'');
 const bill=c.contracts[0];assert.equal(trade(c,bill.k,bill.left),'');
 assert.equal(quoteRoute(c,plan(1)),null);
 assert.deepEqual(portPaper(c).ports.map(p=>p.id),[0]);
 c.cruise.passage.port=true;
 assert.match(chart({...a,to:1}),/赤炉港[^]*data-act="sail"/);
 assert.match(storyPin(a),/赤炉港/);assert.doesNotMatch(storyPin(a),/尚未上图/);
 assert.equal(quoteRoute(c,plan(1)),null);
 assert.deepEqual(freightPorts(c),[]);
 new Convoy(c);
 Object.assign(c.cruise.fleet[0],{x:berths[1].x,z:berths[1].z});
 assert.equal(moor(c,1),'');assert.equal(deliver(c,bill.id),'');
 assert.equal(currentScene(c,story).ready,true);assert.match(storyPin(a),/读主线/);
 assert.equal(c.trips,1);assert.deepEqual(c.visited,[0,1]);
 c.cruise.passage.coasts=[6];
 draft(a);assert.equal(a.routeDraft.to,0);
 const html=routes(a);
 assert.match(html,/白鲸湾/);assert.match(html,/routeConfirm/);
 assert.doesNotMatch(html,/鳐背集市/);
 dispatchChange(a,'to','6');assert.equal(a.routeDraft.to,0);
 assert.match(scheduleRoute(c,{...a.routeDraft,to:6}),/主队.*靠/);
 dispatchChange(a,'boat',String(c.firstRun.ship));
 assert.ok(shippingAction(a,'routeConfirm'));
 assert.equal(c.routes[0].to,0);assert.equal(c.routes[0].from,1);
 assert.equal(c.routes[0].boat,c.firstRun.ship);
 assert.equal(currentScene(c,story).ready,true);
 validateState(structuredClone(c),story);
});

test('旧港名录保留八港比选和建线，带旧商路的航海档可以调度、收款、返航、召回',()=>{
 let c=newCampaign({seed:42});const a=atHome(c);
 draft(a);
 assert.equal(freightPorts(c).length,7);
 for(const p of berths.slice(1))assert.ok(routes(a).includes(p.name));
 dispatchChange(a,'to','6');
 assert.ok(quoteRoute(c,a.routeDraft));assert.equal(scheduleRoute(c,a.routeDraft),'');
 // Restore the pre-fix combination of modern, incomplete chart and active
 // company contract. It was possible to set up this route from day one.
 c.cruise.passage={};
 const original=structuredClone(c.routes[0]);
 c=a.c=parseArchive(serialized(c));
 const q=c.routes[0],oldStage=yardStage(c);
 assert.deepEqual(q,original);
 validateState(structuredClone(c));
 assert.deepEqual(freightPorts(c),[]);assert.ok(q.run);
 assert.deepEqual(portPaper(c).ports.map(p=>p.id),[0]);
 a.tab.routes='list';assert.match(routes(a),/鳐背集市/);
 a.tab.routes='new';draft(a,q.id);
 assert.match(routes(a),/保存新安排/);assert.match(forecast(a),/鳐背集市/);
 const cloned=structuredClone(a.routeDraft);
 assert.equal(quoteRoute(c,{...cloned,to:3}),null);
 const spare=c.fleet.find(id=>id!==q.boat);
 assert.ok(spare&&c.fleet.length>1);
 assert.equal(quoteRoute(c,{...cloned,boat:spare}),null);
 assert.equal(quoteRoute(c,{...cloned,guard:spare}),null);
 assert.match(scheduleRoute(c,{...cloned,boat:spare}),/主队.*靠/);
 assert.equal(c.routes.length,1);
 dispatchChange(a,'to','3');assert.equal(a.routeDraft.to,6);
 assert.equal(editRoute(c,q.id,{...a.routeDraft,floor:-900}),'');
 assert.equal(pauseRoute(c,q.id),'');finishLeg(c);
 assert.equal(q.completed,1);assert.equal(q.paused,true);assert.ok(q.history[0].profit>0);
 assert.equal(pauseRoute(c,q.id),'');assert.equal(q.run.from,6);assert.equal(q.run.to,0);
 assert.equal(recall(c,q.id),'');finishLeg(c);
 assert.equal(c.routes.length,0);assert.deepEqual(c.visited,[0]);
 assert.equal(c.trips,0);assert.equal(c.autoTrips,2);assert.equal(yardStage(c),oldStage);
 assert.equal(forecast(a),'');assert.doesNotMatch(routes(a),/鳐背集市/);
 validateState(structuredClone(c));
});
