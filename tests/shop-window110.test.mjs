import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {albumAction,albumPreview} from '../src/ui/album.js';
import {dockAction} from '../src/ui/dock.js';
import {market} from '../src/ui/bazaar.js';
import {previewPage,portPage} from '../src/ui/shopWindow.js';

test('旧入口直达市场。换拍品、验船回到同场，再购物释放预展',()=>{
 const c=newCampaign({seed:52,bonus:true});
 const a={c,page:'port',tab:{album:'all',market:'spot'},auction:0,anchor:{},render(){},sortBy:'list',storage:false,amount:1,item:'grain',buy:true,to:1,
  go(p,t){this.page=portPage(p,t);if(t)this.tab[this.page]=t},
  exhibit(k,offer){this.fromShow=this.page;this.offer=offer;this.go('showroom')}
 };
 const visible=()=>previewPage(a.page,a.tab[a.page]);
 a.go('album','auction');assert.equal(a.page,'market');assert.ok(visible());
 assert.equal(a.tab.album,'all');
 for(let i=0;i<c.auctions.length;i++){
  albumAction(a,'lot',String(i));
  const v=albumPreview(a);
  assert.equal(v.type,c.auctions[i].type);
  assert.match(market(a),new RegExp('data-starter-view data-type="'+v.type+'"'));
  dockAction(a,'viewSale',String(i));assert.equal(a.fromShow,'market');assert.ok(!visible());
  a.go(a.fromShow);assert.ok(visible());assert.equal(a.auction,i);
 }
 for(const t of ['spot','local','inventory','requests']){
  a.go('market',t);assert.ok(!visible());assert.doesNotMatch(market(a),/data-starter-view/);
 }
 assert.ok(previewPage('album','yard'));assert.ok(previewPage('new'));
});
