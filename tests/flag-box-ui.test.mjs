import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {cacheAt} from '../src/game/pilotage.js';
import {flagCard} from '../src/ui/seaWatch.js';
import {handbook} from '../src/ui/handbook.js';

function underway(){
 const c=newCampaign({seed:42}),{n}=new Convoy(c);
 n.anchor='up';
 return {c,n};
}
test('旗箱保留五阵，航行令仅在起锚且有僚舰时可用',()=>{
 const {c,n}=underway(),box=flagCard(c);
 assert.equal(box.match(/nav:form:/g)?.length,5);
 for(const k of ['press','retire']){
  const tag=box.match(new RegExp('data-act="nav:dispatch:'+k+'"[^>]*>'))[0];
  assert.doesNotMatch(tag,/disabled/);
 }
 assert.equal(box.match(/90 秒/g)?.length,2);
 assert.doesNotMatch(box,/nav:dispatch:lift|nav:withdraw/);
 n.signal={form:'wake',at:n.time,replies:[3]};
 assert.match(flagCard(c),/nav:dispatch:press"[^>]*disabled.*nav:recall/s);
 delete n.signal;n.fleet.length=1;
 assert.match(flagCard(c),/仅旗舰/);
 assert.doesNotMatch(flagCard(c),/nav:dispatch:|nav:form:/);
});
test('打捞只列可见近货，按在航顺序点名，旗舰立即动手',()=>{
 const {c,n}=underway(),p=cacheAt(n,0);
 n.anchor='down';n.survey.finds=[];
 Object.assign(n.fleet[0],{x:p.x,z:p.z,speed:0});
 assert.doesNotMatch(flagCard(c),/nav:dispatch:lift/);
 n.survey.finds.push(0);
 n.fleet[0].speed=1;
 assert.doesNotMatch(flagCard(c),/nav:dispatch:lift/);
 n.fleet[0].speed=0;n.fleet[0].x=p.x+85;
 assert.doesNotMatch(flagCard(c),/nav:dispatch:lift/);
 n.fleet[0].x=p.x+83;
 while(n.fleet.length<12){
  const id=100+n.fleet.length;
  n.fleet.push({...n.fleet[0],id});
  c.ships.unshift({...c.ships[0],id,name:'<船'+id+'>'});c.fleet.push(id);
 }
 const before=structuredClone(c),box=flagCard(c);
 assert.equal(box.match(/nav:dispatch:lift:/g)?.length,12);
 assert.match(box,/lift:0".*旗舰.*立即.*lift:11".*&lt;船111&gt;/s);
 assert.doesNotMatch(box,/<船111>/);
 assert.deepEqual(c,before);
});
test('待回旗、可落旗和已执行都能撤回，不能重复派船',()=>{
 const {c,n}=underway();
 n.detail={kind:'lift',worker:1,id:0,at:n.time,delay:3,go:null};
 assert.match(flagCard(c),/等候回旗.*nav:withdraw/s);
 n.time+=3;
 assert.match(flagCard(c),/已回旗.*落旗.*nav:withdraw/s);
 n.detail.go=n.time;n.job={kind:'lift',worker:1,id:0};
 const html=flagCard(c);
 assert.match(html,/nav:dispatch:press"[^>]*disabled.*靠近打捞.*执行中.*nav:withdraw.*召回/s);
 assert.doesNotMatch(html,/nav:dispatch:lift:/);
 assert.match(handbook({},'sailing'),/(?:信号旗箱|舰队指令).*加速跟上.*撤回护航.*90 秒.*84 米.*回旗.*旗舰就立即/s);
});
