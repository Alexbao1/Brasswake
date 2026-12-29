import {HULLS,FITS,SLOTS,stats} from '../game/hulls.js';
import {workPaint} from '../game/workboat.js';
import {originOf} from '../game/shipOrigins.js';
import {yardPalette} from '../view/shipOrigins.js';
import {shipSize} from '../game/shipSize.js';
import {typeName} from '../game/shipNames.js';
import {driveNames,driveOption,canRigSails} from '../game/propulsion.js';
import {editionOf,edition,tuning,condition,paperWear,stateOf,yards,details,finishes,bequest,offersWindow,fouling} from '../game/keel.js';
import {berth,inspect} from '../game/shipyard.js';
import {YARD,yardStage,SAIL_SLIP} from '../game/yardAccess.js';
import {hullQuote,blueprint} from '../game/company.js';
import {auctionList,lotPaper} from '../game/collection.js';
import {esc,percent,comma} from '../math.js';
import {ico,btn,iconBtn,flag,stat,row,count,price,pad2,ribbon,hint} from './kit.js';

const label=(i,j)=>FITS[SLOTS[i]][j][0].split(' · ')[0];
const wear=q=>paperWear(q).toFixed(6);
const enamelNames={court:'象牙蓝边',league:'碧海金边',forge:'赤炉锈红',blackflag:'墨黑绯边',survey:'晴蓝雪白',harbor:'松绿橘边'};
const hex=n=>'#'+n.toString(16).padStart(6,'0');
export function paintSample(v){
 const factory=!v.skin&&v.paint===(v.keel?.paint??HULLS[v.type].trait.paint)&&yardPalette(v);
 if(factory){
  const {field,edge,metal}=factory;
  return {yard:true,name:enamelNames[originOf(v).id],fill:`linear-gradient(125deg,${hex(field)} 57%,${hex(metal)} 58% 67%,${hex(edge)} 68%)`};
 }
 const p=workPaint(v);
 return {name:p.name,fill:`linear-gradient(125deg,${hex(p.hull)} 40%,${hex(p.accent)} 42% 47%,${hex(p.trim)} 49% 70%,${hex(p.canvas)} 71%)`};
}
export function bill(v,full=false){
 const s=HULLS[v.type],q=v.keel;
 if(!q)return '';
 const item=editionOf(s),old=paperWear(q),setting=tuning(v),name=condition(old);
 const guns=q.fit[0]===q.star?label(0,q.star)+' · 双舷':'左 '+label(0,q.fit[0])+' / 右 '+label(0,q.star);
 const index=String(q.pattern).padStart(4,'0');
 // A later engine installation changes this ship's working rig but cannot
 // turn the sails printed on her original builder's certificate into a boiler.
 const sailborn=v.drivetrain==='sail';
 const driveName=i=>driveOption(v,i,FITS.engine[i])[0];
 const stockEquipment=q.fit.slice(1).map((n,i)=>sailborn&&i===0?driveName(n):label(i+1,n)).join(' / ');
 const paint=paintSample({...v,paint:q.paint,skin:0});
 return `<div class="keelBill role-${edition(s)}">
   <div class="hflex between"><strong>${ico('hull',19)} ${yards[q.yard]}</strong><span class="serial">${q.monogram}</span></div>
   <div class="row"><span>${flag(item.name,'gold')}　${shipSize(s)}</span><span>${name}</span></div>
   <div class="varnish"><b style="left:${old*100}%"></b></div>
   <div class="folioLine"><span>${setting.name}</span><span>${setting.spec}</span></div>
   ${full?`<div class="folioFine">
   ${row('船型',typeName(s)+' · '+s.length+' 米')}
   ${q.source==='founder'&&typeof q.firstName==='string'?row('首航船名',esc(q.firstName.slice(0,14))):''}
   ${row('下水原漆',`<i class="paintChip" style="background:${paint.fill}"></i>${paint.name}`)+row('原装炮架',guns)}
   ${row(sailborn?'随船配件':'原装配件',stockEquipment)}
   ${sailborn?row('当前动力',driveNames[stats(v).drive]+' · '+driveName(v.fit[1])):''}
   <details class="paintGrade"><summary>漆面鉴定</summary>
   ${row('交付时漆面磨损',`<span class="folioWear" ${hint('数值越小，接船时的漆面越新。')}>${wear(q)}</span>`)}
   ${row('花纹 № '+index,finishes[q.tone]+' · '+details[q.flag])}
   </details>
   </div>`:''}
 </div>`;
}
export function wearRow(v){
 const q=v.keel;if(!q)return '';
 const e=editionOf(HULLS[v.type]);
 return `<button class="careLink row" data-act="dockTab:record" ${hint(e.stock+'。到港修船能消除磨损，原来的漆面成色不变。磨损超过 25% 后，每天的养护费会涨，最多增加 28%。')}>
  <span>${flag(e.name,'gold')}　${tuning(v).name}</span>
  <span class="${fouling(v)?'gold':''}">磨损 ${stateOf(v)} ${ico('next',14)}</span>
 </button>`;
}

export function inspectOffer(a,type,kind,slot=0){
 const c=a.c,yard=kind==='berth';
 const limit=yard&&blueprint(c,type,slot);
 if(limit)return a.say(limit,true);
 const lot=yard?null:kind==='sale'?c.auctions[slot]:auctionList(c,c.round+1)[slot];
 const v=yard?berth(c,type,slot):lot?inspect(lot.type,lot.paper||lotPaper(c,lot.type,c.round)):null;
 if(!v)return a.say('这艘船已经卖出去了',true);
 if(kind==='sale')a.auction=slot;
 a.exhibit(v.type,{kind,slot,lot,v});
}
export function selection(a){
 const {kind,slot,lot}=a.offer,c=a.c,k=a.demo.type,yard=kind==='berth';
 const s=HULLS[k],sail=yard&&a.offer.v.drivetrain==='sail';
 const title=yard?sail?'新造帆船':['本期新造','海试改装','旧船寄售'][slot]:kind==='sale'?'正在拍卖':'下期预展';
 const heading=yard?sail?'纯帆 · 不用机芯':edition(s)==='line'?'第 '+(Math.ceil(c.day/offersWindow)*offersWindow)+' 天换新船':'大型船台':kind==='sale'?'第 '+c.auctionEnd+' 天落槌':'第 '+(c.auctionEnd+1)+' 天开拍';
 const choices=canRigSails(k)?['轮机','海试','寄售','纯帆']:['新造','海试','寄售'];
 return `<div class="row mb"><h3>${title}</h3><small class="sub">${heading}</small></div>
 ${yard&&edition(s)==='line'&&yardStage(c)>=YARD.steam?`<div class="actions stretch slipTabs">${choices.map((n,i)=>{
   const open=berth(c,k,i);
   return btn('slip:'+i,open?n:'已交付','sml '+(slot===i?'active':''),open?condition(paperWear(open.keel)):'下一批再来看看',!open);
 }).join('')}</div>`:''}`;
}
export function offerTerms(a){
 const {kind,slot,lot}=a.offer,c=a.c,k=a.demo.type;
 const yard=kind==='berth',sale=kind==='sale',value=yard?hullQuote(c,k,slot):lot.current;
 return `<div class="offerTerms">
 ${row(yard?'含原装配件':sale?lot.sold?'成交价':'当前价':'预计起拍价',yard?price(value,c):count(value))}
 ${!yard&&lot.prior?row('前任船主',esc(lot.prior)):''}
 </div>
 <div class="showAction actions">
 ${yard?btn('material','船材')+btn('orderHull:'+k,slot===0||slot===SAIL_SLIP?'请船厂建造':'买下这艘船','primary grow'):
 btn('back',sale?'返回拍卖厅':'返回预展','primary grow')}
 ${btn('trial','试航','aqua','先试着开一圈。不会花钱，也不会耽误行程。')}
 </div>`;
}
export function saleTag(v){
 const q=v.keel;
 return q?`<div class="saleTag"><span>${editionOf(HULLS[v.type]).name}　·　${q.monogram}</span><span>${tuning(v).name}　${condition(paperWear(q))}</span></div>`:'';
}
