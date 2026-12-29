import {esc,comma} from '../math.js';
import {PORTS,nameOf} from '../game/atlas.js';
import {prices} from '../game/market.js';
import {SLOT_NAMES} from '../game/hulls.js';
import {originOf} from '../game/shipOrigins.js';
import {nativeType} from '../game/heritage.js';
import {chandler,counterQuote,buyChandler} from '../game/chandler.js';
import {ico,btn,price} from './kit.js';
import {likeness} from './portraits.js';

const categories={all:'全部',part:'船用备件',supply:'船材',raw:'本地原料'};
const icons={'01':'target','02':'battle','21':'hull','22':'cargo','23':'ship','31':'repair','32':'wind','33':'battle'};
function shelf(a){
 const c=a.c,s=a.tab.counter?.port===c.at?a.tab.counter:{};
 const shop=chandler(c,s.id)||chandler(c,c.fleet[0]);
 const goods=Object.keys(PORTS[c.at].raw).map(key=>({key,name:nameOf(key),kind:'raw',
  stock:c.ports[c.at].stock[key],credits:prices(c,c.at,key).ask}));
 const filter=Object.hasOwn(categories,s.filter)?s.filter:'all';
 const items=[...shop.items,...goods].filter(x=>filter==='all'||filter===x.kind);
 const item=items.find(x=>x.key===s.pick)||items[0];
 const qty=item.kind==='supply'&&[1,5,10].includes(s.qty)?s.qty:1;
 const state={id:shop.ship.id,port:c.at,filter,pick:item.key,qty};
 return {state,items,item,shop,bill:counterQuote(c,state.id,item.key,qty)};
}
export function shopAction(a,verb,x,y){
 if(a.page!=='market'||a.tab.market!=='local'||a.modal)return true;
 const {state,items,item,bill}=shelf(a),c=a.c;
 if(verb==='pay'){
  if(!bill||bill.error||x!==bill.ticket)return true;
  a.run(()=>buyChandler(c,state.id,item.key,state.qty,x),item.name+' × '+state.qty+'　−'+comma(bill.cost.credits)+' 银铢',null,'money');
  return true;
 }
 if(verb==='raw'){
  if(item.kind==='raw'&&item.key===x&&+y===c.at&&item.stock>0){
   a.tab.cargoUse=null;a.tab.cargoLedger=null;
   a.buy=true;a.storage=false;a.item=x;a.amount=1;a.go('market','spot');
  }
  return true;
 }
 if(verb==='ship'&&c.ships.some(v=>v.id===+x))state.id=+x;
 else if(verb==='filter'&&Object.hasOwn(categories,x))state.filter=x;
 else if(verb==='pick'&&items.some(q=>q.key===x)){state.pick=x;state.qty=1}
 else if(verb==='qty'&&item.kind==='supply'&&[1,5,10].includes(+x))state.qty=+x;
 else return true;
 a.tab.counter=state;a.render();return true;
}

export function localShop(a,ware){
 const c=a.c,{state,items,item,shop,bill}=shelf(a),v=shop.ship;
 const choice=(verb,x,label,on,kind='')=>btn('counter:'+verb+':'+x,label,kind+(on?' active':''),'',false,'aria-pressed="'+on+'"');
 const art=(x,size)=>'<i class="shopStamp">'+(x.kind==='raw'?ware(x.key,size):ico(icons[x.key]||x.key,size))+'</i>';
 const kind=x=>x.kind==='part'?SLOT_NAMES[x.slot]:categories[x.kind];
 const card=x=>choice('pick',x.key,art(x,38)+'<span><small>'+kind(x)+'</small><b>'+esc(x.name)+'</b></span>'+
  (x.owned?'<em>已备</em>':price(x,c)),x===item,'shopItem');
 const ships=c.ships.map(u=>choice('ship',u.id,'<b>'+u.id+' 号</b><span class="ellipsis">'+esc(u.name)+'</span>',u===v,'shopShip')).join('');
 const raw=item.kind==='raw',part=item.kind==='part';
 const detail=part?item.detail:raw?'本港库存　'+item.stock+' 箱':'商会现有　'+comma(c[item.key]);
 const purchase=raw?btn('counter:raw:'+item.key+':'+c.at,item.stock?'去现货柜台':'售罄','primary wide','',!item.stock):
  btn('counter:pay:'+bill.ticket,bill.error||(part?'购入备件':'购入 × '+state.qty),'primary wide','',!!bill.error);
 return `<div class="roomBody localShop">
  <aside class="panel pad stack gap">
   <small>收件船　·　${v.id} 号</small>${likeness(v)}
   <h3 class="ellipsis">${esc(v.name)}</h3><small>${nativeType(v)}　·　${originOf(v).name}</small>
   <div class="scroll grow" data-scroll="shop-ships">${ships}</div>
   ${btn('manage:'+v.id,'去船坞','wide')}
  </aside>
  <section class="stack gap">
   <div class="shopSign"><small>${PORTS[c.at].name}</small><h3>${shop.name}</h3></div>
   <div class="tabs">${Object.entries(categories).map(([k,name])=>choice('filter',k,name,k===state.filter)).join('')}</div>
   <div class="scroll grow shopGrid" data-scroll="shop-${c.at}-${state.filter}">${items.map(card).join('')}</div>
  </section>
  <aside class="paper pad stack gap shopBill">
   <small>${kind(item)}</small>${art(item,80)}<h3>${esc(item.name)}</h3>
   <p>${esc(detail)}</p>
   <div class="grow"></div>
   ${part?'<div class="ellipsis">'+v.id+' 号 · '+esc(v.name)+'　备件箱</div>':raw?'每箱':'<div class="tabs">'+[1,5,10].map(n=>choice('qty',n,'× '+n,n===state.qty)).join('')+'</div>'}
   ${item.owned?'':price(bill?.cost||item,c)}
   ${purchase}
  </aside>
 </div>`;
}
