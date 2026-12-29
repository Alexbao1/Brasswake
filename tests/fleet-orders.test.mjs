import test from 'node:test';
import assert from 'node:assert/strict';
import {orderPages,wingOrder} from '../src/ui/fleetOrders.js';

const sample=()=>({time:10,fleet:[{id:91},{id:37},{id:8}],form:'screen'});
const read=(n,id)=>wingOrder(n,id,{screen:'环护',wake:'纵列'},
 {press:'加速跟上',retire:'撤回护航',lift:'靠近打捞'});
test('单舰隐藏未开放页，首课、打捞、护航各选中一个对应页',()=>{
 const n=sample(),c={cruise:n};
 const box=()=>orderPages(c,{formation:'阵形',combat:'护航',sailing:'点名'},true);
 assert.match(box(),/编队.*战斗.*航行/s);
 assert.match(box(),/order-sailing" checked/);
 c.firstRun={crew:'hoist'};
 assert.match(box(),/order-formation" checked/);
 c.firstRun.crew='done';n.detail={kind:'retire'};
 assert.match(box(),/order-combat" checked/);
 assert.equal(box().match(/checked/g).length,1);
 n.fleet.length=1;assert.doesNotMatch(box(),/input|阵形|护航|点名/);
});
test('异步回旗包含雾中延时，落旗前仍环护，落旗后交回常态栏',()=>{
 const n=sample();n.signal={form:'wake',at:6,replies:[2,5.8]};
 assert.equal(read(n,8),'环护 · 纵列待回旗');
 assert.equal(read(n,37),'环护 · 纵列已回旗');
 n.time=12;assert.equal(read(n,8),'环护 · 纵列已回旗');
 n.signal=null;n.form='wake';assert.equal(read(n,8),'');
});
test('点名仅报本船，切换不留旧状态，零秒也可开始执行',()=>{
 const n=sample();n.detail={kind:'lift',worker:2,at:9,delay:2,go:null};
 assert.equal(read(n,8),'环护 · 靠近打捞待回旗');
 n.time++;assert.equal(read(n,8),'环护 · 靠近打捞待落旗');
 n.detail.go=0;assert.equal(read(n,8),'靠近打捞');
 n.job={worker:2,kind:'lift'};assert.equal(read(n,8),'打捞中');
 for(const id of [37,91,21])assert.equal(read(n,id),'');
 n.job=null;n.detail={kind:'press',worker:0,go:10};
 assert.equal(read(n,37),'加速跟上');assert.equal(read(n,8),'加速跟上');
 n.detail.kind='retire';assert.equal(read(n,8),'撤回护航');
});
