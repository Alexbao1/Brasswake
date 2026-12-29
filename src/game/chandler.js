import {PORTS,nameOf} from './atlas.js';
import {assigned,bulkPrice,materials,payment,shortage,stamp} from './company.js';
import {fitPrice,fitSpec} from './loadout.js';

// Only ordinary battery, hull and deck fittings. No machinery, rare gear,
// commissioned tools or parts from a ship's fitted loadout change hands.
const stock=[
 ['湾口帆具行','22','31','21'],
 ['三号轧钢房','21','02','23'],
 ['灯塔巷船具','32','01','23'],
 ['花冠木行','22','23','31'],
 ['铁棘军械所','02','33','21'],
 ['测绘院工场','01','31','32'],
 ['候潮杂货铺','22','02','32'],
 ['鲸门船具行','23','01','33']
];
export function chandler(c,id){
 const list=stock[c.at],ship=c.ships.find(v=>v.id===id);
 if(!ship||!list||!Number.isInteger(c.at))return null;
 const parts=list.slice(1).map(key=>{
  const slot=Number(key[0]),part=Number(key[1]);
  const bill=fitPrice(ship,slot,part);
  return {...bill,key,slot,part,kind:'part',detail:fitSpec(ship,slot,part)[1]};
 });
 const supplies=['steel','cores'].map(key=>({key,kind:'supply',name:nameOf(key),credits:bulkPrice(c,key)}));
 return {name:list[0],ship,items:[...parts,...supplies]};
}
export function counterQuote(c,id,key,n=1){
 const shop=chandler(c,id),item=shop?.items.find(x=>x.key===key);
 if(!item||!Number.isInteger(n)||n<1||n>99||item.kind==='part'&&n!==1)return null;
 const cost={credits:item.credits*n,steel:item.steel||0,cores:item.cores||0};
 const missing=shortage(c,cost);
 const error=c.cruise?.underway||c.battle||c.encounter?'靠港后再采购':
  item.owned?'本船已有':item.kind==='part'&&assigned(c,id)?'请先召回这艘船':missing?'还差 '+missing:'';
 // Bind the button to the displayed port, ship, quantity and balance. Replaying
 // the same click after spending money cannot buy another batch.
 const ticket=[c.at,id,key,n,c.credits,c.steel,c.cores,cost.credits].join('.');
 return {item,cost,error,ticket};
}
export function buyChandler(c,id,key,n,ticket){
 const q=counterQuote(c,id,key,n);
 if(!q||q.ticket!==ticket)return '订单已变，请重新选购';
 if(q.error)return q.error;
 if(q.item.kind==='supply')return materials(c,key,n);
 const v=c.ships.find(s=>s.id===id),{slot,part,name}=q.item;
 payment(c,q.cost,PORTS[c.at].name+' · '+v.id+' 号 '+v.name+' · '+name,'船坞');
 v.owned[slot]|=1<<part;
 stamp(c,v,PORTS[c.at].name+'购入备件 · '+name);
 return '';
}
