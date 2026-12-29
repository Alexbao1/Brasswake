import test from 'node:test';
import assert from 'node:assert/strict';
import {esc} from '../src/math.js';
import {newCampaign} from '../src/game/campaign.js';
import {CAPTAINS,assignCaptain,recruit,watchAt} from '../src/game/captains.js';
import {ship} from '../src/game/company.js';
import {crewLine} from '../src/game/crewVoices.js';
import {quaysideTalk} from '../src/game/quayside.js';
import {logService,shipmateLine} from '../src/game/shipmates.js';
import {launchFleet} from '../src/game/voyage.js';
import {watchAction,watchViews} from '../src/ui/officers.js';

function signedCrew(){
 const c=newCampaign({founder:{}});
 Object.assign(c,{victories:1,batches:3,ordersDone:1,autoTrips:4,freightTrips:4,visited:[0,1,2,3,4,5,6,7]});
 const sea=launchFleet(c);
 sea.collected.push(0);sea.won.push(2,4,5);sea.underway=false;
 for(const key of Object.keys(CAPTAINS))if(!c.watch.names.includes(key))assert.equal(recruit(c,key,0),'',key);
 assert.equal(c.watch.names.length,20);
 return c;
}

// Only the open profile owns conversation state. No game or DOM is required.
function openProfile(c,key,id=c.fleet[1]){
 const app={c,modal:{kind:'profile',arg:{key,id}},storeScroll(){},
  renderModal(){this.html=watchViews.profile(this,this.modal.arg)}};
 app.renderModal();
 return app;
}
const questions=html=>Array.from(html.matchAll(/data-act="crew:chat:([^"]+)"/g),m=>m[1]);
function onlyVoice(html,key,text){
 assert.deepEqual(Array.from(html.matchAll(/data-speaker="([^"]+)"/g),m=>m[1]),[key]);
 assert.deepEqual(Array.from(html.matchAll(/data-speaker="[^"]+"[^>]*>([^<]+)</g),m=>m[1]),[text]);
}
function conversation(c,key,past=false){
 const original=structuredClone(c),app=openProfile(c,key);
 const turn=past?String(c.fleet[1]):'port';
 const {ask,say}=quaysideTalk(key,past),opening=past?shipmateLine(key):crewLine(key,'port');
 assert.ok(ask.trim()&&say.trim()&&opening.trim(),key);
 const initial=app.html;
 assert.deepEqual(questions(initial),[key+':'+turn]);
 assert.ok(initial.includes(esc(ask))&&!initial.includes(esc(say)),key);
 onlyVoice(initial,key,past?esc(opening):'「'+esc(opening)+'」');
 watchAction(app,'chat',key,turn);
 assert.equal(app.modal.arg.chat,turn);
 assert.ok(app.html.includes(esc(ask))&&app.html.includes(esc(opening)),key);
 onlyVoice(app.html,key,'「'+esc(say)+'」');
 assert.deepEqual(c,original,key);
 watchAction(app,'chat',key,turn);
 assert.equal(app.html,initial,key);
 assert.deepEqual(c,original,key);
}

test('20 位已签约船长都能接上港口问候，只朗读当前答话，不改存档或任命',()=>{
 const c=signedCrew();
 for(const key of c.watch.names)conversation(c,key);
});

test('同一位船长在同一条船打满三战，才可追问旧事，换船或提前追问均无效',()=>{
 const base=signedCrew();
 for(const key of base.watch.names){
  const c=structuredClone(base),[flag,id]=c.fleet,v=ship(c,id);
  assert.equal(assignCaptain(c,id,key,'rear',2),'',key);
  const record=()=>{v.battles++;logService(v,watchAt(c,id),null,c.day,true)};
  record();record();
  const app=openProfile(c,key);
  watchAction(app,'chat',key,String(id));
  assert.equal(app.modal.arg.chat,undefined);
  assert.deepEqual(questions(app.html),[key+':port']);
  record();
  assert.notDeepEqual(quaysideTalk(key,true),quaysideTalk(key,false));
  const after=openProfile(c,key);
  watchAction(after,'chat',key,String(flag));
  assert.equal(after.modal.arg.chat,undefined);
  conversation(c,key,true);
 }
});

test('未签约、未知名字、串到别人的问话或已经出海时，不能接话',()=>{
 const c=newCampaign({founder:{}}),original=structuredClone(c);
 for(const key of ['lin','luis','missing','__proto__']){
  const app=openProfile(c,key);
  assert.deepEqual(questions(app.html),[]);
  watchAction(app,'chat',key,'port');
  assert.equal(app.modal.arg.chat,undefined);
  if(!Object.hasOwn(CAPTAINS,key)){
   assert.equal(app.html,'');
   assert.equal(quaysideTalk(key),null);
   watchAction(app,'profile',key,String(c.fleet[1]));
  }
 }
 const app=openProfile(c,'maeve'),first=app.html;
 watchAction(app,'chat','yan','port');
 assert.equal(app.modal.arg.chat,undefined);
 assert.equal(app.html,first);
 assert.deepEqual(c,original);
 launchFleet(c);
 const atSea=openProfile(c,'maeve');
 assert.deepEqual(questions(atSea.html),[]);
 watchAction(atSea,'chat','maeve','port');
 assert.equal(atSea.modal.arg.chat,undefined);
});
