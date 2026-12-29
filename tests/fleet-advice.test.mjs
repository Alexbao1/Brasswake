import assert from 'node:assert/strict';
import test from 'node:test';
import {newCampaign} from '../src/game/campaign.js';
import {ship,addShip,group} from '../src/game/company.js';
import {recruit,assignCaptain,watchAt,watchSnapshot} from '../src/game/captains.js';
import {quoteRelic,changeRelic} from '../src/game/heirlooms.js';
import {STEP,spotted} from '../src/sim/world.js';
import {createBattle,order,step} from '../src/sim/battle.js';
import {channel,addressees} from '../src/sim/officers.js';
import {fittingLinks,crewFor} from '../src/ui/bondNotes.js';
import {signalPreview} from '../src/ui/signalPreview.js';
import {watchViews} from '../src/ui/officers.js';

test('配装确认 · 观测舰既能兼任也能分任，移交到预备队及拆回显示失去搭档',()=>{
 const c=newCampaign(),eye=addShip(c,'heron','试航',{name:'守灯'});
 const preview=(...args)=>fittingLinks(c,quoteRelic(c,...args));
 assert.deepEqual(preview(eye.id,'lamp'),[{key:'light',from:false,to:true,status:'可用',pair:'守灯 兼任掌灯与观测'}]);
 assert.equal(changeRelic(c,eye.id,'lamp'),'');
 const prior=structuredClone(c);
 assert.match(preview(1,'lamp')[0].pair,/青鸟 掌灯 · 守灯 观测/);
 assert.equal(preview(1,'lamp')[0].status,'保留');
 assert.equal(preview(3,'lamp')[0].status,'失去');
 assert.equal(preview(eye.id,'','lamp')[0].status,'失去');
 assert.deepEqual(c,prior);
});
test('配装确认 · 单件替换同时显示失去与获得，天生共鸣不叠加',()=>{
 const c=newCampaign(),whale=addShip(c,'choir','试航');
 addShip(c,'heron','试航');
 assert.equal(changeRelic(c,1,'echo'),'');
 const retained=fittingLinks(c,quoteRelic(c,2,'echo'));
 assert.equal(retained[0].status,'保留');
 assert.equal(fittingLinks(c,quoteRelic(c,whale.id,'echo'))[0].status,'失去');
 const other=fittingLinks(c,quoteRelic(c,1,'lamp','echo'));
 assert.deepEqual(other.map(q=>q.status),['失去','可用']);
 assert.equal(changeRelic(c,1,'lamp','echo'),'');
 assert.equal(fittingLinks(c,quoteRelic(c,1,'echo','lamp'))[1].status,'失去');
});
test('协作名册 · 选对人仍需改护卫，待命招募与实际任职分开，舰名按文本展示',()=>{
 const c=newCampaign(),crew=()=>crewFor('cover',group(c),v=>watchAt(c,v.id));
 assert.match(crew(),/可请林澄或米拉/);
 assert.equal(recruit(c,'mira'),'');
 assert.equal(assignCaptain(c,2,'mira','rear',1),'');
 assert.match(crew(),/米拉 · 追风 · 改为护卫/);
 assert.equal(assignCaptain(c,2,'mira','guard',1),'');
 assert.match(crew(),/护卫中/);
 ship(c,2).name='<a>换班</a>';
 const html=watchViews.bonds({c});
 assert.match(html,/米拉 · &lt;a&gt;换班&lt;\/a&gt;/);assert.doesNotMatch(html,/<a>换班/);
 assert.match(html,/拉锚 · 等待旗舰下令接舷/);
});

function fight(){
 const c=newCampaign();
 const w=createBattle({friends:group(c),enemies:['swift','freight'],officers:watchSnapshot(c),setup:'meeting',reefs:[],weather:'fair',seed:67});
 for(const [i,v] of w.ships.entries())Object.assign(v,{x:[0,-600,-70,210,230][i],z:0,speed:0,h:0,path:[]});
 return w;
}
test('旗令预览 · 已听令的远舰不延长整队时间，重复不延迟，反向改令立即重算',()=>{
 const w=fight(),wing=addressees(w),[far,near]=wing,old=JSON.stringify(w);
 const q=signalPreview(w,wing,'guard');
 assert.equal(q.time,channel(w,near,'guard').ticks*STEP);
 assert.ok(q.time<channel(w,far,'guard').ticks*STEP);
 assert.equal(q.fresh,1);assert.equal(signalPreview(w,wing,'resume').enabled,false);
 assert.equal(JSON.stringify(w),old);
 assert.equal(order(w,[1],'pennant',{tactic:'guard'}),'');
 const at=near.watch.pending.due;
 step(w,5);
 const same=signalPreview(w,wing,'guard');
 assert.equal(same.enabled,false);assert.equal(same.pending,1);assert.equal(same.time,(at-w.tick)*STEP);
 assert.equal(signalPreview(w,wing,'resume').enabled,true);
 assert.equal(near.watch.pending.due,at);
 step(w,at-w.tick);
 assert.equal(signalPreview(w,wing,'guard').label,'已执行');
});
test('旗令预览 · 分队部分在途取剩余时间，集火更换目标允许改令',()=>{
 const w=fight(),wing=addressees(w),[a]=wing;
 assert.equal(order(w,[1],'pennant',{tactic:'rear',ship:a.id}),'');
 step(w,1);
 const q=signalPreview(w,wing,'rear');
 assert.equal(q.pending,1);assert.equal(q.fresh,1);assert.equal(q.time,(a.watch.pending.due-w.tick)*STEP);
 assert.equal(signalPreview(w,wing,'focus').enabled,false);
 assert.ok(spotted(w,w.ships[3]));
 assert.equal(order(w,[1],'pennant',{tactic:'focus',target:4}),'');
 assert.equal(signalPreview(w,wing,'focus',4).enabled,false);
 assert.equal(signalPreview(w,wing,'focus',5).enabled,true);
});
