import {typeName} from '../game/shipNames.js';
import {regions} from '../game/world/coasts.js';
import {seaward} from '../game/coastJournal.js';
import {islands,berths} from '../game/archipelago.js';
import {placeInspection} from '../view/inspection.js';
import {placeAtBerth,markBerth} from './harbourCamera.js';
import {alongside} from '../game/pilotage.js';
import {skyPosition} from '../game/reckoning.js';
import {socketAt} from '../game/auxiliary.js';
import {viewBank} from '../game/battery.js';
import {gunLayout} from '../game/hulls.js';
import {PI,esc,clamp,mod,comma,percent,sum,ease,cardinal} from '../math.js';
import {HULLS,stats,TYPES,vessel} from '../game/hulls.js';
import {PORTS,seasonName,windAt,skyAt,nameOf} from '../game/atlas.js';
import {YARD,yardGoal as yardNeed} from '../game/yardAccess.js';
import {edition,editionOf} from '../game/keel.js';
import {ship,group,capacity,weight,upkeep,assigned,repairPrice,service} from '../game/company.js';
import {lighter,layover,layoverFee} from '../game/calendar.js';
import {NESTS,PRIZE_PORTS,PERMITS,AWARDS,collectionLead,claimable} from '../game/collection.js';
import {currentScene} from '../game/campaign.js';
import {WEATHER_NAME} from '../sim/world.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,hint,flag,count,bn,ribbon,gauge,stat,row,price,portName,money,pad2} from './kit.js';

import {harborCourse,taskPin} from './journey.js';
import {portPaper} from './portChart.js';
import {relicCamera} from './heirlooms.js';
export const pages=[
 ['port','港湾','home','Port'],['chart','海图','chart','Atlas'],['market','市集','market','Exchange'],
 ['works','工坊','workshop','Workshop'],['routes','商队','route','Routes'],['dock','船坞','fleet','Fleet'],
 ['album','舰谱','ship','Collection'],['operations','海事','battle','Admiralty'],['log','航海记','book','Journal']
];
export const chapterName=n=>['序章','第一章','第二章','第三章','第四章','第五章','第六章','第七章','第八章','尾声'][n]||'第 '+n+' 章';
export const atShip=a=>ship(a.c,a.focus)||ship(a.c,a.c.fleet[0]);
// A ship's class and the rumour which brought it to the catalogue are
// public. An unconfirmed home quay is not a destination on the chart.
export const portNames=c=>new Map(portPaper(c).ports.map(p=>[p.id,p.name]));
export const leadPort=k=>NESTS[k]?.at??PRIZE_PORTS[k]??PERMITS[k];
// Imported designs can share a port's concession with an existing hull.
const portTrades=['船坞','轧钢厂','守灯人','种植园','修械厂','测绘院','票号','航标工'];
export const permitRumour=id=>'外港传闻 · '+(portTrades[id]||'当地工坊')+'在找出资人';
export {yardNeed};
function knownLead(c,k,id){
 const s=HULLS[k],lead=collectionLead(c,k);
 if(c.collection.includes(k)){
  const stock={line:'同型不限',capital:'姊妹舰需大型船台',heritage:'唯一船契'};
  return lead.replace(editionOf(s).stock+'。',stock[edition(s)]).replace('。',' · ');
 }
 if(c.permits.includes(k))return lead;
 if(k in AWARDS)return c.collection.length>=AWARDS[k]?yardNeed(c,YARD.offshore)||'典藏馆 · 可领取':
  (s.trait.source==='story'?'剧情赠舰 / ':'')+'典藏馆 · 入籍 '+AWARDS[k]+' 型';
 if(k in PERMITS)return c.ports[id].built?yardNeed(c,YARD.offshore)||'造舰许可 · 可领取':'投资'+PORTS[id].name+' · '+PORTS[id].project;
 if(k in PRIZE_PORTS)return PORTS[id].name+' · 猎旗限定 · 俘获首舰并获胜';
 if(NESTS[k])return PORTS[id].name+'外海 · '+(c.seen[k]?'已标记 · '+(yardNeed(c,YARD.offshore)||'远洋勘探'):NESTS[k].title);
 if(s.trait.source==='auction')return lead.replace('。可追踪提醒。','');
 return lead;
}
export function hullLead(c,k,names=portNames(c)){
 const id=leadPort(k);
 if(id==null||names.has(id)||c.collection.includes(k)||c.permits.includes(k)||
    k in PERMITS&&c.ports[id].built)return knownLead(c,k,id);
 if(NESTS[k])return '外港传闻 · '+NESTS[k].title;
 if(k in PRIZE_PORTS)return '外港猎旗 · 俘获首舰并获胜';
 return permitRumour(id)+' · 造舰许可';
}
export const knownHere=c=>Object.keys(NESTS).filter(k=>NESTS[k].at===c.at&&!c.collection.includes(k));
export const localPrize=c=>Object.keys(PRIZE_PORTS).find(k=>PRIZE_PORTS[k]===c.at);
export function resourceBar(c){
 return `<div class="resourceBar hflex">${['credits','steel','cores','renown','lore'].map((k,i)=>`<button ${act(['go:log:ledger','material:steel','material:cores','go:album','go:market:auction'][i])} class="hflex" ${hint(['商会账本','钢材','机芯','舰谱','拍卖厅'][i])}>${ico(k,21)}<span>${comma(c[k])}</span><small>${nameOf(k)}</small></button>`).join('')}</div>`;
}
export function top(a){
 const c=a.c,port=PORTS[c.at];
 return `<div class="captainBar solid hflex">
 <button ${act('go:port')} class="companyBrand hflex gap">${emblem(55)}<div><h3 class="ellipsis">${esc(c.company)}</h3><small>${port.name}　·　${seasonName(c.day)}　第 ${c.day} 天</small></div></button>
 ${a.page==='port'?taskPin():''}
 ${a.options.fullHUD||a.page!=='port'?resourceBar(c):`<div class="resourceBar hflex briefResources">
  <button ${act('go:log:ledger')} class="hflex" ${hint('商会账本')}>${ico('credits',20)}<span>${comma(c.credits)}</span><small>银铢</small></button>
  <button ${act('portServices')} class="hflex">${ico('cargo',19)}商会物资</button>
 </div>`}
 <div class="actions push">
 ${btn('wait',bn('停泊','clock'),'ghost','停泊 · N')+iconBtn('archive','save','存档与备份','ghost')+iconBtn('guide','info','按键表 · F1','ghost')+iconBtn('menu','gear','菜单 · Esc','ghost')}
 </div></div>`;
}
const primary=['port','market','dock','chart'];
const secondary=pages.filter(([p])=>!primary.includes(p));
const ping=(a,p)=>p==='log'&&currentScene(a.c,a.pack)?.ready||
 p==='album'&&TYPES.some(k=>claimable(a.c,k))||
 p==='market'&&(a.c.contracts.some(q=>q.at===a.c.at)||a.c.auctions.some(u=>!u.sold&&a.c.track===u.type))||p==='operations'&&knownHere(a.c).some(k=>a.c.seen[k]);
export function navbar(a){
 const main=primary.map(key=>pages.find(p=>p[0]===key));
 const more=secondary.find(([p])=>p===a.page);
 return `<nav class="barLower solid">${main.map(([p,title,ic],i)=>
  `<button ${act('go:'+p)} ${hint(title+' · '+(pages.findIndex(q=>q[0]===p)+1))} class="${p===a.page?'current':''} ${ping(a,p)?'ping':''}">${ico(ic,26)}<span>${p==='dock'?'舰队船坞':title}</span></button>`).join('')}
  <button ${act('portServices')} class="${more?'current':''} ${secondary.some(([p])=>ping(a,p))?'ping':''}">${ico('more',25)}<span>${more?more[1]+' · 更多':'更多港务'}</span></button>
  ${a.page==='port'?'':`<button ${act('castOff')} class="navDepart">${ico('compass',26)}掌舵出海</button>`}</nav>`;
}
export function services(a){
 return `<h2>更多港务</h2><div class="portVault">${resourceBar(a.c)}</div><div class="extraServices"><button ${act('crew:open')}>${ico('person',25)}<b>旗舰与船长</b></button>${secondary.map(([p,title,ic])=>
  `<button ${act('go:'+p)}>${ico(ic,25)}<b>${title}</b>${ping(a,p)?flag('有更新','gold'):''}${keycap(pages.findIndex(q=>q[0]===p)+1)}</button>`).join('')}</div>
  <div class="actions">${btn('drill:start',bn('精靠练习','compass'))+btn('back','返回港务','primary push')}</div>`;
}
export function portShell(a,content){
 const p=a.page,flat=!['port','dock'].includes(p);
 return `<div class="fill coreSpace ${flat?'flatPage solid':'openSea'} page-${p}">
 ${flat?'<div class="seaTexture fill"></div>':''}
 ${top(a)}<div class="coreRoom">${content}</div>${navbar(a)}</div>`;
}
export const head=(p,sub='',el='')=>{
 const [,name,ic]=pages.find(s=>s[0]===p);
 return `<header class="roomHead hflex gap"><div class="roomLabel hflex gap">${ico(ic,26)}<h2>${name}</h2></div>${sub?`<p class="sub">${sub}</p>`:''}<div class="push actions">${el}</div></header>`;
};
export function storyPin(a,names=portNames(a.c)){
 const c=a.c,q=currentScene(c,a.pack);
 if(!q||q.requires&&!q.ready)return '';
 // The chapter can explicitly name a town before anyone has found its
 // anchorage. Keep that line; never infer an extra name from the node id.
 const t=q.ready?(c.story?.at==='burial'&&!c.story.index?'读序章':'读主线'):names.get(q.where?.[0])||'尚未上图';
 const chapter=q.chapter==null?'':'　·　'+chapterName(q.chapter);
 return `<button class="storyPin" ${act('story')}>
 <div class="hflex gap">${ico('story',22)}<span>${esc(a.pack.title)}${esc(chapter)}</span>${flag(t,q.ready?'gold':'')}</div>
 <p>${esc(q.goal)}</p>${ico('next',24)}</button>`;
}
const quickLink=(a,ic,title,copy,tag='')=>`<button class="quickLink" ${act(a)}><div class="hflex gap">${ico(ic,21)}<b>${title}</b>${tag?flag(tag,'good'):''}</div><small>${copy}</small>${ico('next',22)}</button>`;
export function harbor(a){
 const c=a.c,v=atShip(a),port=PORTS[c.at],s=stats(v),r=c.ports[c.at],cost=sum(group(c),u=>repairPrice(c,u));
 const track=c.track&&HULLS[c.track],wild=knownHere(c);
 const opening=c.trips===0&&c.autoTrips===0&&!c.routes.length;
 const alerts=[],course=harborCourse(c),names=portNames(c);
 const mate=course?.mate?`<aside class="portMate">
  <div class="mateTalk"><i class="mateFace face-${course.mate}"></i><div><b>方小满</b><p>${esc(course.note)}</p></div></div>
  ${btn(course.key,bn(course.title,'next',18),'wide sml aqua')}
 </aside>`:'';
 const recommendation=course&&!mate?quickLink(course.key,course.icon,course.title,course.key==='go:market:requests'?
  c.contracts.filter(o=>o.at===c.at).map(o=>nameOf(o.k)+' × '+o.left).join(' · '):course.note):'';
 const repair=cost>0?quickLink('service:all','repair','整备主队',comma(cost)+' 银铢'):'';
 const important=recommendation||repair;
 const continueStory=important&&currentScene(c,a.pack)?.ready?btn('story',bn(c.story?.at==='burial'&&!c.story.index?'读序章':'读主线','story',17),'sml shortStory'):'';
 if(repair)alerts.push(repair);
 if(track)alerts.push(quickLink('viewType:'+track.key,'glass',typeName(track)+'　·　追踪中',esc(hullLead(c,track.key,names))));
 if(opening)alerts.push(quickLink('station:open','formation','出港阵位',c.fleet.length>1?'旗舰 1 艘　·　僚舰 '+(c.fleet.length-1)+' 艘':'旗舰独航'));
 else if(wild.length)alerts.push(quickLink('go:operations:survey','compass',c.seen[wild[0]]?'旧日相约':'远洋传闻',esc(NESTS[wild[0]].trace)));
 else if(c.routes.length){
  const moving=c.routes.filter(q=>q.run).length;
  alerts.push(quickLink('go:routes:list','route','商队','已完成 '+c.autoTrips+' 趟','在航 '+moving+' / '+c.routes.length+' 队'));
 }
 const f=c.fleet.indexOf(v.id);
 const multiple=c.fleet.length>1&&f>=0;
 const focus=multiple?btn('berthFocus',
  '<span>'+bn(f===0?'看旗舰':'看这艘','target',18)+'</span><span>'+bn('看全队','fleet',18)+'</span>',
  'sml berthFocus','选船 · ← →',false,'aria-pressed="'+!!a.anchor?.berthClose+'"'):'';
 const sky=c.cruise&&skyPosition(c.cruise,berths[c.at],null);
 const light=sky?(sky.night?'夜间':sky.clock<9?'清晨':sky.clock>16?'傍晚':'白昼'):WEATHER_NAME[skyAt(c.day,c.at)];
 return `<div class="portStage fill">
  <div class="portShade fill"></div>
  ${mate}
  <div class="portIdentity">
   <div class="eyebrow">${regions[c.at].name}海区　·　${pad2(c.at+1)}</div>
   <h1>${port.name}</h1>
   <div class="portWeather hflex gap">${ico('compass',19)} ${light}　风往${cardinal(windAt(c.day))}　<span></span>　繁荣 ${r.prosperity|0}</div>
   ${btn('portInfo','港务情报 '+ico('next',17),'sml ghost')+btn('station:open',bn('航行阵位','formation',16),'sml ghost')}
  </div>
  <div class="dockPins stack gap">${a.options.fullHUD?recommendation+storyPin(a,names)+alerts.slice(0,recommendation?1:2).join(''):
    important?important+continueStory:storyPin(a,names)||alerts[0]||''}</div>
  ${multiple?'<div class="berthTag pass '+(f===0?'flagship':'')+'" aria-hidden="true"><span class="ellipsis">'+(f===0?'旗舰':pad2(f+1))+' · '+esc(v.name)+'</span></div>':''}
  <div class="currentVessel">
   <div class="hflex gap">${flag(f===0?'商会旗舰':f<0?'预备队':'主队　'+pad2(f+1),'gold')}<span>${typeName(s)}　${s.role}</span></div>
   <div class="hflex gapLg"><h1 class="ellipsis">${esc(v.name)}</h1>${focus}</div>
   <div class="hflex gap currentQuick">
    ${iconBtn('prevShip:-1','prev','上一艘 · ←','round',20)+iconBtn('prevShip:1','next','下一艘 · →','round',20)}
    ${btn('manage:'+v.id,bn('管理舰船','gear',19),'')+btn('crew:open:'+v.id,bn('旗舰与船长','person',18),'')+iconBtn('photo','photo','鉴赏模式 · F9','',20)}
   </div>
  </div>

  <div class="departure">
   <div class="hflex gapLg">
     ${stat('主队',c.fleet.length+' 艘')+stat('货舱',weight(c.cargo)+' / '+capacity(c))+stat('日养护',comma(upkeep(c)))}
   </div>
   <div class="actions">${btn('loadCargo',bn('装货','cargo'),'big')+btn('castOff',bn('掌舵出海','compass',23)+ico('right',21),'big primary grow','掌舵出海 · W')}</div>
  </div>
 </div>`;
}
export function portInfo(a){
 const c=a.c,p=PORTS[c.at],r=c.ports[c.at];
 const list=bag=>Object.entries(bag).map(([k,n])=>flag(nameOf(k)+' '+n)).join(' ');
 return `<div class="hflex gap mb"><h2>${p.name}</h2></div>
 <p class="sub">${esc(seaward(c).detail)}</p>
 ${ribbon('每日吞吐','cargo')+row('本港产出',list(p.raw))+row('基本需求',list(p.burn))}
 ${ribbon(p.project,'workshop',flag(r.built?'已投入使用':'等待投资',r.built?'good':''))}
 <p>${p.bonus}</p>
 <div class="actions">${btn('drill:start','精靠练习')+btn('go:works','前往工坊')+btn('go:operations:survey','勘探附近海域','primary')}</div>`;
}
export function waitCard(a){
 const c=a.c,fee=layoverFee(c),n=a.restDays;
 return `<h2>停泊与短驳</h2><p class="dialogText">${ico('repair')} 重损船基础修复${c.routes.some(q=>q.run)?'　'+ico('ship')+' 商队在航':''}</p>
 ${ribbon('停泊天数','clock',flag('今天 · 第 '+c.day+' 天'))}
 <div class="actions stretch" style="margin:8px 0 18px">${[1,2,3,5,7,14,30].map(x=>btn('rest:'+x,x+' 天',n===x?'active':'')).join('')}</div>
 ${row('预计离港日期','第 '+(c.day+n)+' 天')+row('停泊费　'+fee+' / 天',count(n*fee,'credits',true))}
 <p class="sub mt">拍卖截止　第 ${c.auctionEnd} 天${c.contracts.length?'　·　未结委托 '+c.contracts.length+' 份 · 计时中':''}</p>
 <div class="tint mt">短驳　1 天　·　免停泊费</div>
 <div class="actions">${btn('lighter','承接短驳','aqua','周转困难 · 额外津贴')+btn('layover','停泊 '+n+' 天','primary')}</div>`;
}
// Harbor camera framing is model-dependent but has no authority over ship identity or costs.
export class Anchorage{
 constructor(a){
  this.a=a;this.relicCamera=true;this.t=3.7;this.tag='';this.port=-1;this.photo=false;this.yaw=1.084;this.pitch=.14;
  this.zoom=1;this.pan=0;this.drag=null;this.active=false;this.drill=false;this.reel=false;this.reelStart=0;this.spin=false;
 }
 faceBattery(f=1){
  this.pitch=.193;this.yaw=f*.929;this.spin=false;this.pan=0;this.zoom=1;this.showSide=f;
 }
 setBerthFocus(close){
  this.berthClose=close;
  this.a.screen?.querySelector('.berthFocus')?.setAttribute('aria-pressed',String(close));
 }
 toggleBerth(){
  const a=this.a;
  if(a.page!=='port'||this.photo||a.modal||a.c.fleet.length<2)return;
  const close=!this.berthClose;
  this.reset();this.setBerthFocus(close);
  this.place(0,true);
 }
 reset(){
  if(this.berthClose)this.setBerthFocus(false);
  if(this.inspect){this.faceBattery(this.inspect===2?this.a.reelSide||1:this.a.fitSide||1);if(this.inspect===2)this.pitch=.428;return}
  this.pitch=.159;this.yaw=1.116;this.zoom=1;this.pan=0;this.spin=false;
 }
 setup(){
  const {a}=this,view=a.view,p=a.page,c=a.c;
  const port=c?.at??0;
  const inHarbour=p==='port';
  if(this.port!==port||!view.harbor||inHarbour!==(view.dockedPort!=null)){
   view.clearAll();view.landscape(true,port,inHarbour?islands:[],inHarbour);
   this.port=port;this.tag='';this.weather='';this.reset();
  }
  // The arrows select a view. Only a real flagship change moves the mooring.
  const v=p==='showroom'?a.demo:p==='dock'?a.trialShip():inHarbour?ship(c,c.fleet[0]):atShip(a);
  if(!v)return;
  const weather=this.weather||(!c?'sunset':skyAt(c.day,port));
  if(inHarbour&&c.cruise)view.sailingSky(skyPosition(c.cruise,berths[c.at],null),'');
  else view.setWeather(weather);
  view.wind=inHarbour?windAt(c.day):-2.74;
  const key=[v.id,v.type,v.faction||'common',v.drivetrain||'stock',v.keel?.stamp,v.strain,v.skin,v.paint,v.mount,v.work,v.starFit,...v.fit,...(v.relics||[])].join('.');
  if(this.tag!==key||!view.ships.size){
   view.clearAll();
   if(this.type!==v.type||this.tag===''){this.reset();this.active=false}
   this.type=v.type;this.tag=key;
   const hull=HULLS[v.type];
   const pier=inHarbour?{...alongside(port,hull),anchor:true,anchorDepth:1,canvas:0,telegraph:0,shaft:0,speed:0,moored:true,
    length:hull.length,beam:hull.beam,deck:hull.deck}:{};
   this.item=view.setShip({...v,...pier,active:this.active?1:0});
   if(inHarbour)view.quayShip=this.item.v;
   const high=this.item.model.userData.highest;
   const length=this.item.length;
   this.ratio=high/length;
   this.lift=0;
   this.height=clamp(high*(this.ratio>.62?.491:.439),length*.098,length*.519);
  }
  this.gunBench=p==='dock'&&a.tab.dock==='fit'&&!a.fitSlot;
  this.reelBench=p==='dock'&&a.tab.dock==='fit'&&a.fitSlot===4;
  const inspect=a.fullHull?0:this.gunBench?1:this.reelBench?2:0;
  if(inspect!==this.inspect){
   this.inspect=inspect;this.reset();
   if(!inspect&&p==='dock'&&a.tab.dock==='fit'&&a.fitSide<0)this.yaw=-1.116;
  }
  if(inspect===2){
   const f=a.reelSide||1,{pivot,A}=socketAt(stats(v),f);
   this.muzzle={x:pivot[0],y:pivot[1]+.66*A,lateral:pivot[2]*f+A*1.04,throw:0};this.gunSide=f;
  }else if(inspect){
   const f=a.fitSide||1,guns=gunLayout(viewBank(stats(v),f));
   const id=mod(Math.floor((guns.length/HULLS[v.type].rows-1)/2)+a.sightBay,guns.length);
   this.muzzle=guns[id];this.gunSide=f;
  }
  view.canvas.style.cursor='grab';
  this.place(0,true);
 }
 place(dt,instant=false){
  const {a,item}=this,v=a.view;
  if(this.spin&&!this.drag)this.yaw+=dt*.16;
  item.v.active=this.gunBench||this.reelBench&&item.v.mount?0:this.active?1:0;
  item.v.reelDemo=this.reelBench&&this.reel?{t:this.t-this.reelStart,side:a.reelSide||1}:null;
  item.v.drill=this.gunBench&&this.drill;
  if(this.inspect){
   const g=this.muzzle,f=this.gunSide;
   const orbit=this.spin?f*(1.49+.843*Math.sin(this.t*.493)):this.yaw;
   const m=clamp(item.length/69,.74,1.28);
   const d=(this.photo?7.343:this.inspect===2?12.37:10.665)*m*Math.max(1,a.H/(a.W-816)*.763)*this.zoom;
   const offs=(this.photo?0:79)*d*.743/a.H;
   const z=f*(g.lateral-(g.throw??2.1*m)*.636);
   const y=g.y+this.pan*6*m+.217*m;
   v.distance=instant?d:ease(v.distance,d,14,dt);
   v.yaw=orbit;v.pitch=this.pitch;
   v.center.set(g.x+offs*Math.sin(orbit),y,z-offs*Math.cos(orbit));
   return;
  }
  const look=this.photo?'photo':a.page,ship=item.length;
  if(look==='dock'&&a.tab.dock==='relics'&&relicCamera(a,item))return;
  if(v.dockedPort!=null){
   placeAtBerth(this,dt,instant);
   return;
  }
  if(placeInspection(this,dt,instant))return;
  const width=a.W,height=a.H,side=look==='dock'?89:look==='showroom'?(a.offer?222:200):0;
  const windowW=look==='showroom'?width-(a.offer?537:478):look==='dock'?width-807:width;
  const xScale=height/windowW;
  this.lift=ease(this.lift||0,item.rise||0,6.871,dt);
  const target=ship*Math.max(look==='photo'?1.15:look==='port'?1.42:1.18,
    xScale*(look==='dock'?1.78:look==='showroom'?1.86:1.87),(this.ratio+this.lift)*2.091)*this.zoom;
  v.distance=instant?target:ease(v.distance,target,13,dt);
  v.yaw=this.yaw;v.pitch=this.pitch;
  const y=this.height+this.lift*ship*.5+(look==='port'?-.016:look==='photo'?0:.021)*ship+this.pan*ship;
  const offs=side/height*v.distance*.688;
  v.center.set(offs*Math.sin(v.yaw),y,-offs*Math.cos(v.yaw));
 }
 frame(dt){
  if(!this.item)return;
  this.place(dt);this.t+=dt;
  this.a.view.render(this.t,dt);
  if(this.a.page==='port'&&!this.photo&&this.a.c.fleet.length>1)markBerth(this);
 }
 pointerDown(e,p){this.drag={p,pitch:this.pitch,yaw:this.yaw,pan:this.pan,panMode:e.button!==0||e.shiftKey};this.a.view.canvas.style.cursor='grabbing'}
 pointerMove(e,p){
  const d=this.drag;
  if(!d)return;
  const speed=this.a.options.sensitivity*.005;
  if(d.panMode)this.pan=clamp(d.pan+(p.y-d.p.y)*.0012,-.23,.69);
  else {this.yaw=d.yaw+(p.x-d.p.x)*speed;
   if(this.inspect)this.yaw=this.gunSide*clamp(this.yaw*this.gunSide,.249,PI-.249);
   this.pitch=clamp(d.pitch+(p.y-d.p.y)*speed,.021,1.529)}
 }
 pointerUp(){this.drag=null;this.a.view.canvas.style.cursor='grab'}
 wheel(d){this.zoom=clamp(this.zoom*Math.exp(clamp(d,-370,370)*.00113*this.a.options.sensitivity),.38,2.38)}
}
