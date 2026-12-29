import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {bargeSearch,keepDepartureTip} from '../src/game/bargeRumour.js';
import {recordBargeTip} from '../src/game/coastJournal.js';
import {mealSite} from '../src/game/mealSite.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {dist,direction,D,angle} from '../src/math.js';

test('离港先把口信留下，忙于观测、警报和读档也不会丢失或重复',()=>{
 const {c,n}=atSea();
 Object.assign(n,{anchor:'up',legMiles:249});
 assert.equal(keepDepartureTip(c),null);
 n.legMiles=260;n.sight=1.5;
 const page=keepDepartureTip(c);
 assert.ok(page);
 assert.ok(n.mess.tip&&bargeSearch(c));
 assert.equal(n.sight,1.5);
 n.sight=0;
 const saved=parseArchive(serialized(c));
 saved.cruise.fleet[0].x-=2500;
 assert.equal(keepDepartureTip(saved),null);
 assert.ok(bargeSearch(saved));
 assert.deepEqual(saved.cruise.coastNotes,[page]);
 const old=atSea();
 old.n.mess={tip:true};
 assert.ok(keepDepartureTip(old.c));
 assert.equal(keepDepartureTip(old.c),null);
});

test('白鲸湾、没有口信的远海、停泊和练习不会凭空抄到赤炉港的饭驳',()=>{
 const {c,n}=atSea();
 n.legMiles=300;
 assert.equal(keepDepartureTip(c),null);
 n.anchor='up';n.practiceShift=0;
 assert.equal(keepDepartureTip(c),null);
 delete n.practiceShift;
 n.fleet[0].x-=2700;
 assert.equal(keepDepartureTip(c),null);
 const home=new Convoy(newCampaign({founder:{}}));
 home.n.legMiles=300;home.n.anchor='up';
 assert.equal(keepDepartureTip(home.c),null);
 assert.ok(!n.mess&&!home.n.mess);
});

function atSea(){
 const c=newCampaign({founder:{},lead:'kite',seed:42});
 Object.assign(c,{at:1,visited:[0,1]});
 return new Convoy(c);
}

test('饭驳草图属于船家的口信，未听到时不提供，读档不会添加航点或替玩家改动航向',()=>{
 const {c,n}=atSea();
 assert.equal(bargeSearch(c),null);
 assert.ok(recordBargeTip(c));
 const before=serialized(c),note=bargeSearch(c),reloaded=parseArchive(before);
 assert.deepEqual(bargeSearch(reloaded),note);
 assert.deepEqual(JSON.parse(serialized(c)).c,JSON.parse(before).c);
 assert.equal(note.radius,1852);
 assert.deepEqual(Object.keys(note).sort(),['center','gate','radius']);
 const off=dist(note.center,mealSite);
 assert.ok(off>400&&off<note.radius*.7);
 const course=direction(note.gate,note.center);
 assert.ok(Math.abs(angle(course+98*D))<3*D);
 assert.ok(Math.abs(dist(note.gate,note.center)/1852-5)<.6);
 n.plot.x+=2300;n.plot.z-=740;
 Object.assign(n.fleet[0],{x:mealSite.x+300,z:mealSite.z,h:1.8});
 n.route='b0';n.mark={x:1,z:2};n.path=[{x:140,z:700}];n.lightHint=5;
 assert.deepEqual(bargeSearch(c),note);
 note.center.x=0;
 assert.notEqual(bargeSearch(c).center.x,0);
});

test('饭驳草图在港内、作业、遇敌、练习、进港和已接饭时让位，任务标记始终保留',()=>{
 const {c,n}=atSea();
 recordBargeTip(c);
 for(const [o,k,value]of [[n,'underway',false],[n,'job',{}],[n,'report',{}],[n,'approach',{}],
  [c,'battle',{}],[c,'encounter',{}],[n,'exerciseFront',{}],[n,'practiceShift',0],[n,'mess',{packed:true}]]){
  const before=o[k];
  o[k]=value;
  assert.equal(bargeSearch(c),null,k);
  o[k]=before;
  assert.ok(bargeSearch(c),k);
 }
 assert.equal(n.coastNotes.filter(p=>p.key==='bargeTip').length,1);
});
