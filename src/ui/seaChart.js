import {heading,clamp,esc,dist,percent,comma,cardinal,direction} from '../math.js';
import {legInfo} from '../game/routes.js';
import {rivalAt,TACTICS,watchAt,watchBook,captainOf} from '../game/captains.js';
import {likenessOf} from './marinerArt.js';
import {HULLS} from '../game/hulls.js';
import {driveNames,windAngle,CLOSE_HAUL} from '../game/propulsion.js';
import {chartSightings,readContact} from '../game/sightings.js';
import {coasts} from '../game/world/coasts.js';
import {seaWash,printBank,printNames,watchFill} from './meridianMap.js';
import {charted,percentMapped} from '../game/survey.js';
import {lampPassage,offing} from '../game/lampPassage.js';
import {bargeSearch} from '../game/bargeRumour.js';
import {handChart,sheetOrigin,markOrigin,sheetSource,paperLog,logRange,approximateRange,gridOffset,gridWords,gridCross,paperSession,departureBuoy} from '../game/paperLog.js';
import {drawPaperMark,plotNote,rulerStart,receiptCard,handCaption} from './paperPosition.js';
import {drawRoadsteads} from './roadsteadChart.js';
import {drawBaySites} from './bayAtlas.js';
import {countGrid,guideCross} from './plotChart.js';
import {lights,knownLight} from '../game/lights.js';
import {paperMist} from './seaMist.js';
import {bankColour,islandColour,rockCrosses,watchInk} from './paperShelf.js';
import {typeName} from '../game/shipNames.js';
import {shipSize} from '../game/shipSize.js';
import {likeness} from './portraits.js';
import {group,capacity,weight} from '../game/company.js';
import {nameOf,windAt} from '../game/atlas.js';
import {berths,bounds,islands,formations} from '../game/voyage.js';
import {stationAt,flagState} from '../game/seaOrders.js';
import {canName,unknownFurnace,onPencil} from '../game/openingPassage.js';
import {originButtons,originPen} from './plotLetter.js';
import {passagePaper,mountRulers,logTools} from './routeLetter.js';
import {localFrame} from './bowView.js';
import {plotSpace,sheetGrid,zoomSheet,paperPixel,paperUnder,zoomCenter,panSheet} from './paperScale.js';
export {plotSpace,zoomSheet} from './paperScale.js';
import {act,bn,btn,ico,iconBtn,keycap,pic,gauge,flag} from './kit.js';

const colors={cache:'#ffdc8d',enemy:'#ff8e72',port:'#acded1'};
const symbol={port:'home',cache:'cargo',enemy:'battle'};
export function distance(a,b){
 const r=dist(a,b);
 return r>=1000?(r/1000).toFixed(1)+' 千米':Math.round(r)+' 米';
}
// These are the lookout's left and right, never axes on a north-up chart.
const motions={closing:'朝这边驶来',away:'正在驶离',port:'向左横过',starboard:'向右横过'};
export function contactMotion(brief){
 return brief?.tier>0&&Object.hasOwn(motions,brief.motion)?motions[brief.motion]:'';
}
export function contactReading(p){
 if(p.kind==='trace'){
  if(p.beacon!=null)return p.note?.split('。')[0]||p.name;
  if(p.key?.startsWith('tip'))return '巡航传闻';
  if(p.key?.startsWith('shoal'))return '漂流物线索';
  return p.lastId==null?p.note:(p.note||'上次目击')+' · 非实时';
 }
 const b=p.intel;
 if(!b?.tier)return '失去目视';
 const motion=contactMotion(b);
 return [b.title,motion,b.tier===3&&b.origin,b.tier===1?'数量不明':b.detail].filter(Boolean).join(' · ');
}
export function passageText(c,p){
 if(p.kind==='barge')return c.cruise?.mess?.packed?'已接过热饭':'缺口饭驳 · 热饭';
 if(p.kind==='trace')return contactReading(p);
 if(p.kind==='enemy'){
  const info=p.intel||readContact(c,p);
  if(!info.tier)return '失去目视';
  if(info.tier===1)return '数量不明';
  // Only a fully recognised patrol carries a risk rating. The trailing
  // lookout's advice is not a chart reading.
  const risk=info.tier===3?info.signal?.split(' · ',1)[0]:'';
  return [info.detail,risk].filter(Boolean).join(' · ');
 }
 if(p.kind==='cache')return nameOf(p.k)+' × '+p.n;
 if(p.id===c.at)return '出发港 · 免费靠岸';
 const r=legInfo(c,c.at,p.id,c.fleet,c.cruise.style);
 return r.days+' 天 · '+comma(r.cost)+' 银铢';
}
export const frame=(title,ic,body,tab,tools='',readOnly=false)=>`<div class="navCurtain solid">
 <section class="deckPanel ${tab}"><header class="hflex gap">${ico(ic,27)}<h2>${title}</h2>
 <span class="sub">${readOnly?'战时只读':'航行暂停'}</span><span class="push"></span>${tools}${iconBtn('nav:close','x',readOnly?'回到战斗 · Esc':'回到海面 · Esc')}</header>
 ${body}</section></div>`;
export function manifest(c){
 const n=c.cruise;
 const sail=n.fleet.filter(p=>p.drive==='sail').length;
 const pace=sail===n.fleet.length?'全帆船队':sail?'机帆混编':driveNames[n.fleet[0].drive];
 return frame('随行舰队','fleet',`<div class="fleetForms hflex gap">${ico('formation',24)}航行阵位 · ${formations[n.form]}
 ${btn('nav:flags',flagState(n)?'查看回旗':'升旗变阵','primary')}
 <span class="push sub">${watchBook(c).manual?'全舰手动':'旗舰委任'}</span></div>
 <div class="seaRoster scroll">${group(c).map((v,i)=>`<div>${likeness(v)}<div class="grow"><h3>${esc(v.name)}</h3>${shipSize(HULLS[v.type])} · ${typeName(v)} · ${driveNames[n.fleet[i].drive]}　${flag(!i?'旗舰':'距阵位 '+Math.round(dist(n.fleet[i],stationAt(n,i)))+' 米',!i?'gold':'')}</div>
 <div class="seaOfficer">${i?likenessOf(captainOf(watchAt(c,v.id).captain))+`<span>${captainOf(watchAt(c,v.id).captain).name}<small>${v.division} 队 · ${TACTICS[watchAt(c,v.id).tactic].short}</small></span>`:'你掌舵'}</div>
 <div class="seaCondition">船体　${percent(v.health)}${gauge(v.health)}</div></div>`).join('')}</div>
 <div class="cargoLine">${ico('cargo')}货舱　${weight(c.cargo)} / ${capacity(c)}　　${Object.entries(c.cargo).map(([k,v])=>nameOf(k)+' × '+v.q).join('　')}</div>
 <footer><span class="fleetPace">${ico('fleet')} ${n.fleet.length} 艘　·　${pace}</span>${btn('nav:close','继续掌舵','primary')}</footer>`,'logPanel');
}
// Legacy campaigns already own a printed gazetteer. On a fresh voyage
// only the home port, confirmed surveys and landfalls are actionable.
export function printedPort(c,p){
 const n=c.cruise;
 if(n?.plotByHand===true&&p.id!==0){
  return c.at===p.id||c.visited?.includes(p.id)||n.passage?.coasts?.includes(p.id)||
   p.id===1&&n.passage?.port===true||charted(n.survey,p);
 }
 return canName(c,p.key);
}
export function publicHint(c,i){
 return Number.isInteger(i)&&lights[i]&&printedPort(c,berths[lights[i].origin]);
}
function lightPages(c,from,manual,selected){
 const n=c.cruise,unmapped=[];
 const rows=lights.map((t,i)=>{
  const known=knownLight(n,t.key);
  if(!known&&!publicHint(c,i)){unmapped.push(t.tale);return ''}
  if(!known)return `<button ${act('nav:lightHint:'+i)} aria-pressed="${selected===i}" class="unseenLamp ${selected===i?'station':''}">${ico('lighthouse')}<span>传闻 · ${t.tale}<small>${t.clue}</small></span></button>`;
  return `<button class="station filedLamp" ${act((manual?'nav:bearingTo:':'nav:plot:')+t.key)}>
   ${ico('lighthouse')}<span>${t.name}<small>第 ${n.survey.lights[i]} 天 · ${distance(from,known)}</small></span>
   <b>${heading(direction(from,known))}</b>${ico('next',18)}</button>`;
 }).join('');
 return rows+(unmapped.length?`<aside class="unseenLamp"><small>海岸未测绘</small>
  ${unmapped.map(tale=>'<div>'+esc(tale)+'</div>').join('')}</aside>`:'');
}
// A page kept by the crew. It carries no action, bearing, or map coordinate.
export function fishersNote(c,count){
 if(count>4)return '';
 const b=c.cruise.coastBook||{};
 const caption=b.south?'那边连人家都没有，白杠倒是一道没少。':
  b.forge?'饭棚的柳婶说，白杠是旧栈桥。那山背后有没有？':
  '昨晚进湾的船，两头都装了舵。你猜它打哪儿来的？';
 return `<aside style="margin:24px 6px 0;color:#d8c79d;pointer-events:none">
 <svg viewBox="0 0 320 156" width="100%" role="img" aria-label="渔人手绘的断崖和双头驳船" style="display:block">
 <defs><linearGradient id="fishersHaze" x2="0" y2="1"><stop stop-color="#c1b992" stop-opacity="0"/>
 <stop offset="1" stop-color="#9ab7aa" stop-opacity=".22"/></linearGradient></defs>
 <path d="M4 8H316V118H4Z" fill="url(#fishersHaze)"/>
 <g stroke="#b4c0a7" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <path opacity=".53" d="M11 63L62 56 121 77 160 65 165 57 202 49 239 56 268 28 283 33 313 27M104 47L130 45M115 41H159M193 32H228"/>
 <path d="M6 25L34 32 47 18 62 21 84 49 101 41 113 78 140 101 49 103 6 93M314 51L298 48 284 50 277 39 257 63 234 54 216 88 196 101 313 104" fill="#18363b" stroke="#a69b74"/>
 <path stroke-width="2" d="M12 59L42 65 61 62 82 67 107 64M12 74L29 76 72 74 110 79M8 86L65 89 87 85 123 88M314 64L291 68 249 65 231 69M312 76L260 75 221 80M312 90L284 86 254 91 218 89"/>
 <path opacity=".65" d="M46 26L35 50 31 61M54 27L42 58M102 49L94 59M239 60L233 65M303 57L297 64M8 98L41 106M284 111H311M9 109H70M7 116L38 118"/>
 <path d="M133 22q10-4 16 3 5-8 15-7M180 36q6-3 11 1 6-6 13-6" stroke="#e1d4ae" stroke-width="1.6"/>
 <path d="M71 107Q128 115 231 106L216 123H87Z" fill="#102b32" stroke-width="2.2" stroke="#edc68a"/>
 <path d="M77 113L157 117 224 112M68 100L81 121 74 127 65 111ZM237 99L225 121 233 126 242 110ZM111 107V61M207 107V52M110 67L92 106M207 61L225 106" stroke="#d6ad73" stroke-width="2"/>
 <path fill="#ffc548" stroke="#f9d78b" d="M111 62L83 56 89 65 79 72 111 76ZM207 54L170 48 181 58 169 65 207 69Z"/>
 <path d="M130 108V95H194V107M123 94L142 87H186L201 94ZM148 97V106M173 98V106" fill="#132f35" stroke="#e8c084" stroke-width="1.8"/>
 <path d="M21 128L111 126 139 129 186 127 208 129 244 126 299 128M45 135L139 134M174 135L235 134M82 141H117M126 144L180 141M224 143H256"/>
 </g></svg>
 <div style="font-size:16px;letter-spacing:.14em;color:#c1ad82;margin:12px 0 7px">湾口旧画　·　小满</div>
 <p style="margin:0;color:#ede2c4;font-size:18px;line-height:1.6;text-align:left">“${caption}”</p></aside>`;
}
function mouseKey(right,label){
 return `<span class="chartKey" role="img" aria-label="${right?'右键':'左键'} ${label}"><svg width="20" height="26" viewBox="0 0 20 26" fill="none" aria-hidden="true">
 <rect x="1" y="1" width="18" height="24" rx="9" stroke="currentColor" stroke-width="1.6"/>
 <path d="M10 1V12H1V10Q1 1 10 1" fill="currentColor" transform="${right?'translate(20 0) scale(-1 1)':''}"/>
 <path d="M1 12H19" stroke="currentColor"/></svg>${label}</span>`;
}
function seaTools(sketch=false){
 return `${sketch?btn('nav:forgetBarge','青白棚　×','sml aqua','',false,'aria-label="收起饭驳草图"'):''}<output id="scaleReading" aria-live="off"></output><div class="paperTools">
  ${btn('nav:zoom:out','−','sml','缩小 · −')+btn('nav:zoom:all','全图','sml','0')+btn('nav:zoom:region','海区','sml')+btn('nav:zoom:local','纸位','sml')+btn('nav:zoom:in','＋','sml','放大 · ＋')}</div>`;
}
const logButton=()=>btn('nav:letter',ico('story',19)+'航次日志','aqua');
function lampLeg(clue){
 switch(clue.stage){
  case 'out':return (clue.pinched?'拖带 · ':'')+'出港 '+offing/1000+' 千米';
  case 'cape':return '绕岬　'+heading(clue.course);
  case 'tack':return (clue.inside?'传闻海域':'逆风')+'　'+(clue.change?keycap('K')+'换舷 ':'')+heading(clue.course);
  case 'search':return '传闻海域';
  default:return keycap('B')+'保向';
 }
}
function battleSheet(c,foot){
 const n=c.cruise,hand=handChart(n);
 const {source,radius,run}=hand?{}:paperLog(n);
 const measured=!!c.battle?.observation;
 return frame('断瓷海','chart',`<div class="seaMapGrid"><div>
  <canvas width="1530" height="1200" id="navMap" class="interactive" data-method="measure" aria-label="战时海图"></canvas>
  <div class="navLegend"><span>● 已识港</span><span>浅滩　✣ 暗礁</span><span>已绘 ${percentMapped(n.survey)}</span></div>
 </div><aside class="paperSlip voyageLog">
  ${hand?receiptCard(n,true)+'<p class="handOrigin">'+handCaption(n)+'</p>':`<section class="paperBearing"><b>${measured?'战时测位记录':'接战前的航行记录'}</b>
   <p>${measured?'最近实测':source}　·　计程 ${run.toFixed(1)} 海里</p><p>推算误差约 ${logRange(radius)}</p>
  </section>`}${fishersNote(c,berths.filter(p=>printedPort(c,p)).length)}
 </aside></div>
 <footer><span class="chartKeys">${mouseKey(true,foot?'收尺':'落尺')}</span>
 ${logButton()}${btn('nav:close','回到战斗')}</footer>`,'mapPanel',seaTools(),true);
}
export function seaMap(c,method='course',estimated=false,book=false,selected=null,letter=false,foot=null,mealSketch=false,readOnly=false){
 readOnly=!!(readOnly||c.battle);
 const hand=handChart(c.cruise);
 if(letter)return frame('航次日志','story',passagePaper(c.cruise,{readOnly,oldNote:!hand&&unknownFurnace(c)}),'mapPanel',logTools(),readOnly);
 if(readOnly)return battleSheet(c,foot);
 const p0=foot||sheetOrigin(c.cruise);
 const manual=method==='course',precise=method==='pilot';
 const sketch=mealSketch&&manual&&!book&&!letter&&bargeSearch(c);
 const publicPorts=berths.filter(p=>printedPort(c,p));
 const ports=publicPorts.map(p=>`<button ${act((manual?'nav:bearingTo:':precise?'nav:pilot:':'nav:plot:')+p.key)} class="${p.id===c.at?'station':''}">${ico('home',20)}<span>${p.name}<small>${passageText(c,p)}</small></span>
 <b>${manual?'定向':precise?'精靠':'领航'}</b>${ico('next',18)}</button>`).join('');
 const lamps=Object.keys(c.cruise.survey?.lights||{}).length;
 const clue=book&&publicHint(c,selected)&&lampPassage(c.cruise,selected,true,p0);
 return frame(book?'灯塔簿':'断瓷海',book?'lighthouse':'chart',`<div class="seaMapGrid"><div><canvas width="1530" height="1200" id="navMap" class="interactive" data-method="${manual?'course':precise?'pilot':'auto'}" aria-label="断瓷海海图"></canvas>
 <div class="navLegend">${originButtons}<span>● 已识港</span><span>■ 货箱</span><span>▲ 目视</span><span>◌ 线索</span><span>○ 印刷港名</span><span>浅滩　✣ 暗礁</span><span>已绘 ${percentMapped(c.cruise.survey)}</span></div>
 </div><div class="navPorts"><div class="mapModes">${btn('nav:method:course','罗经定向',manual?'primary':'')+btn('nav:method:auto',book?'领航至塔外':'外锚地',method==='auto'?'primary':'')+(book?'':btn('nav:method:pilot','精靠',precise?'primary':'','手动靠泊 420 米 · 载货系缆最高减免 30% 航费'))}</div>${plotNote(c.cruise)}${book?lightPages(c,p0,manual,selected):ports+fishersNote(c,publicPorts.length)}</div></div>
 <footer><span class="chartKeys">
 ${book&&clue?lampLeg(clue):mouseKey(true,foot?'收尺':'落尺')+mouseKey(false,manual?'定向':precise?'精靠':'领航')+
 (book?keycap('B')+'保向':precise?'双灯标　420 米':manual?'':keycap('A / D')+'接管')}</span>${logButton()}${btn('nav:lights',ico(book?'home':'lighthouse',18)+(book?'港口':'灯塔簿　'+lamps+' / '+lights.length),'ghost')}${btn('nav:close','回到海面')}</footer>`,'mapPanel',seaTools(sketch));
}
// A chart symbol uses the chosen origin at every magnification.
// Cache only the symbol and its public description. Echoes are already
// filed in paper coordinates and never go through this projection again.
function paperSymbol(n,p){
 if(p.kind!=='enemy')return p;
 const {kind,id,key,name,intel}=p;
 // The lookout knows a relative bearing. Put it on the captain's
 // fixed reference, never on a concealed moving estimate.
 const from=sheetOrigin(n),lead=n.fleet[0];
 return {kind,id,key,name,intel,x:from.x+(p.x-lead.x),z:from.z+(p.z-lead.z)};
}
export function mapHit(canvas,e,c,symbolsOnly=false){
 const {k,x,y}=plotSpace(canvas),r=canvas.getBoundingClientRect();
 const a={x:((e.clientX-r.left)/r.width*canvas.width-x)/k,z:((e.clientY-r.top)/r.height*canvas.height-y)/k};
 const hit=(canvas._labels||[]).find(t=>a.x>=t.x0&&a.x<=t.x1&&Math.abs(a.z-t.z)<(t.halfHeight??91));
 const shown=canvas._points||chartSightings(c).visible
  .filter(p=>p.kind==='port'?printedPort(c,p):canName(c,p.key)).map(p=>paperSymbol(c.cruise,p));
 const contact=shown.filter(p=>p.kind!=='barge'&&(p.id||p.kind==='port'||p.kind==='trace'&&p.lastId!==0||canvas._paper?.level>=2)&&dist(a,p)<17/k).sort((p,q)=>dist(a,p)-dist(a,q))[0];
 if(!contact&&hit)return hit.point;
 const land=islands.find(s=>s.port!=null&&dist(s,a)<s.r);
 if(!symbolsOnly&&land&&!contact&&printedPort(c,berths[land.port])&&charted(c.cruise.survey,a))return berths[land.port];
 if(contact)return contact;
 return {x:clamp(a.x,bounds.left,bounds.right),z:clamp(a.z,bounds.top,bounds.bottom)};
}
// A fixed compass and rhumb lines are printed on the cached underlay.
// Port labels, route and encounter markers retain their exact world coordinates.
function compass(ctx){
 ctx.save();ctx.translate(120,114);ctx.scale(.77,.77);
 const mark=(r,d,c)=>{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.lineWidth=d;ctx.strokeStyle=c;ctx.stroke()};
 for(let i=0;i<32;i++){
  ctx.rotate(Math.PI/16);
  ctx.lineWidth=1.4;ctx.strokeStyle=i%2?'#efcf8d1b':'#77e4d81a';
  ctx.beginPath();ctx.moveTo(0,84);ctx.lineTo(0,i%4?122:152);ctx.stroke();
 }
 ctx.fillStyle='#0b2935a8';ctx.beginPath();ctx.arc(0,0,88,0,2*Math.PI);ctx.fill();
 mark(84,2,'#efd098a1');mark(79,1.5,'#eac97ca8');mark(67,1.5,'#c69d58ab');mark(38,1,'#e4c488a4');
 for(let i=0;i<64;i++){
  ctx.rotate(Math.PI/32);ctx.fillStyle=i%4?'#c59455':'#ffe4ac';
  ctx.fillRect(-1,-78,2,i%4?5:10);
 }
 for(let j=0;j<2;j++){
  ctx.save();ctx.rotate(j?0:Math.PI/8);
  for(let i=0;i<8;i++){
   const s=j?(i%2?68:94):46;
   ctx.fillStyle=j?'#e6c182':'#7aa89e';ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(0,-s);ctx.lineTo(11,0);ctx.closePath();ctx.fill();
   ctx.fillStyle=j?'#795634':'#326161';ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(11,0);ctx.lineTo(0,0);ctx.fill();
   ctx.rotate(Math.PI/4);
  }
  ctx.restore();
 }
 ctx.fillStyle='#0b2634';ctx.beginPath();ctx.arc(0,0,13,0,2*Math.PI);ctx.fill();mark(13,3,'#e8c98a');
 ctx.fillStyle='#f6d295';ctx.font='bold 29px Georgia';ctx.textAlign='center';ctx.fillText('N',0,-99);
 ctx.restore();
}
function ridges(ctx,at,k,log){
 for(const [i,b] of islands.entries()){
  if(b.jetty||b.r<100)continue;
  const [x,y]=at(b),r=Math.max(5,b.r*k);
  ctx.save();ctx.translate(x-r*.07,y-r*.06);
  ctx.scale(r/40,r/40);
  ctx.fillStyle='#163e49aa';ctx.strokeStyle='#bbad73a6';ctx.lineWidth=1.3;
  ctx.beginPath();ctx.moveTo(-24,9);ctx.lineTo(-12,-5);ctx.lineTo(-6,1);
  ctx.lineTo(4,-15-i%5);ctx.lineTo(14,-1);ctx.lineTo(19,-6);ctx.lineTo(26,10);
  ctx.stroke();ctx.fill();
  ctx.fillStyle='#a8b28a';ctx.beginPath();ctx.moveTo(-12,9);ctx.lineTo(4,-15-i%5);ctx.lineTo(0,-1);ctx.lineTo(6,-3);ctx.lineTo(-4,6);ctx.fill();
  ctx.strokeStyle='#ead19d79';ctx.beginPath();ctx.moveTo(-15,14);ctx.lineTo(16,14);ctx.moveTo(-6,18);ctx.lineTo(9,18);ctx.stroke();
  ctx.restore();
 }
}
// The upper contour joins adjacent headlands, leaving one coastal outline.
function relief(canvas,large,log){
 const base=document.createElement('canvas');base.width=canvas.width;base.height=canvas.height;
 base._paper=canvas._paper;
 const ctx=base.getContext('2d'),{at,k}=plotSpace(base);
 // Published shorelines do not follow the survey.
 ctx.save();ctx.lineJoin='round';
 const w=base.width,h=base.height;
 const corner=at({x:bounds.left,z:bounds.top});
 const edge=at({x:bounds.right,z:bounds.bottom});
 if(corner[0]>0||corner[1]>0||edge[0]<w||edge[1]<h){
  // Clip only at the published sheet boundary. Local sheets inside it
  // never have a mask, including when the crew's surveyed area changes.
  ctx.beginPath();ctx.moveTo(...corner);ctx.lineTo(edge[0],corner[1]);
  ctx.lineTo(...edge);ctx.lineTo(corner[0],edge[1]);ctx.closePath();ctx.clip();
 }
 if(large)seaWash(ctx,at,k,w,h);
 for(const coast of coasts){
  const {points}=coast;
  const [l,t]=at({x:coast.left-60,z:coast.top-60});
  const [r,b]=at({x:coast.right+60,z:coast.bottom+60});
  if(l>w||r<0||t>h||b<0)continue;
  ctx.beginPath();ctx.moveTo(...at(points[0]));
  for(let i=1;i<points.length;i++)ctx.lineTo(...at(points[i]));
  ctx.closePath();
  bankColour(ctx,coast,k);
  printBank(ctx,coast,at,k,w,h,large);
 }
 const visibleIslands=islands.filter(b=>{
  if(b.jetty)return false;
  const [x,y]=at(b),edge=(b.r+60)*k+16;
  return x>=-edge&&y>=-edge&&x<w+edge&&y<h+edge;
 });
 islandColour(ctx,at,k,visibleIslands,w,h);
 const layers=large?[[1,'#efd49d'],[.925,'#a58e56'],[.87,'#7c9b72'],[.72,'#55806b'],[.52,'#39665d']]:
  [[1,'#c5bf89'],[.78,'#578270'],[.52,'#244f51']];
 const span=large?44:21;
 for(const [size,col] of layers){
  ctx.beginPath();ctx.fillStyle=col;
  for(const b of visibleIslands){
   const [x,y]=at(b),baseRadius=b.r*k;
   // The drying edge follows the collision circle. Relief strokes vary
   // inside it only. Keep a small symbol at atlas scale for distant rocks.
   const radius=Math.max(large?3.2:1.8,baseRadius);
   if(size===1){
    ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2);continue;
   }
   const seed=b.id??(b.port+b.r);
   for(let i=0;i<span;i++){
    const a=i*2*Math.PI/span;
    const delta=.22*Math.sin(7*a+seed)+.27*Math.cos(a*5-seed)+.17*Math.sin(12*a+seed+size);
    const r=radius*(size+(1-size)*delta);
    const u=x+Math.cos(a)*r-(1-size)*radius*.11,v=y+Math.sin(a)*r-(1-size)*radius*.19;
    if(!i)ctx.moveTo(u,v);else ctx.lineTo(u,v);
   }
   ctx.closePath();
  }
  ctx.fill();
 }
 if(large){
  ridges(ctx,at,k,log);
  rockCrosses(ctx,at,k,log,w,h);
  if(!canvas._paper?.letter)printNames(ctx,at,k,w,h);
 }
 ctx.restore();
 if(large&&!canvas._paper?.letter&&k<.03)compass(ctx);
 return base;
}
// A margin drawing, never a chart symbol. Keep the uncertainty radius
// in chart units and the pencil strokes legible even on the whole sheet.
function sketchMeal(ctx,at,k,{center,radius,gate}){
 const [x,y]=at(center),[u,v]=at(gate),r=k*radius;
 const len=Math.hypot(x-u,y-v)-r-7;
 ctx.save();
 ctx.lineJoin='round';ctx.lineCap='round';
 ctx.strokeStyle='#b5f6e7';ctx.lineWidth=3.4;
 ctx.shadowColor='#032929';ctx.shadowBlur=4;
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 ctx.fillStyle='rgba(76,204,183,.16)';ctx.fill();
 const dash=clamp(r*.5,5,16);
 ctx.setLineDash([dash,dash*.64]);ctx.stroke();ctx.setLineDash([]);
 ctx.save();ctx.translate(u,v);ctx.rotate(Math.atan2(y-v,x-u));
 ctx.strokeStyle='#ffdda0';ctx.lineWidth=3;
 const tip=Math.min(17,len*.3);
 ctx.beginPath();ctx.moveTo(0,0);
 ctx.quadraticCurveTo(len*.56,Math.min(9,len*.12),len,0);
 ctx.lineTo(len-tip,-tip*.43);ctx.moveTo(len,0);ctx.lineTo(len-tip,tip*.68);
 ctx.stroke();ctx.restore();
 // Place the striped awning outside the ring, never on its centre.
 ctx.translate(x+r*.8+32,y-r*.6-16);ctx.rotate(-.08);
 ctx.strokeStyle='#173e41';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(-20,12);ctx.lineTo(-20,-6);ctx.lineTo(20,-6);ctx.lineTo(20,12);
 ctx.fillStyle='#f8e9c9';ctx.fill();ctx.stroke();
 for(let i=0;i<5;i++){
  const a=-20+i*8,b=-28+i*11.2;
  ctx.beginPath();ctx.moveTo(a,-14);ctx.lineTo(a+8,-14);ctx.lineTo(b+11.2,1);
  ctx.quadraticCurveTo(b+6,9,b,1);ctx.closePath();
  ctx.fillStyle=i%2?'#fff4d5':'#258f8f';ctx.fill();ctx.stroke();
 }
 ctx.strokeStyle='#f9e1ac';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(-26,15);ctx.quadraticCurveTo(0,18,27,14);ctx.stroke();
 ctx.restore();
}
// A port desk supplies only filed symbols. It shares the projection, ink,
// coast masks and labels with the sea sheet, never the live lookout.
export function drawMap(canvas,c,dest,large=false,estimated=false,filed=null){
 if(!canvas)return;
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
 const {at,k,x,y}=plotSpace(canvas);
 const n=c.cruise,t=large?2:1;
 ctx.clearRect(0,0,w,h);
 // A paused log or wartime ruler has no live lookout. Use the recorded
 // ports and surveyed towers, never an enemy transform or a pilot route.
 const restricted=canvas._paper?.letter||canvas._paper?.readOnly;
 const sight=filed??(restricted?{visible:berths.filter(p=>printedPort(c,p)),echoes:[]}:chartSightings(c));
 if(large)paperMist(ctx,c,{at,k});
 const line=(a,b)=>{ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()};
 const circle=(x,y,r,color,fill=true)=>{
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
 };
 ctx.lineWidth=t;ctx.strokeStyle='#91d7cd20';
 const sheet=canvas._paper?.level||0,grid=large?sheetGrid(sheet):20000;
 if(!canvas._paper?.letter){
  const space=k*grid;
  for(let u=(x%space+space)%space;u<w;u+=space)line([u,0],[u,h]);
  for(let v=(y%space+space)%space;v<h;v+=space)line([0,v],[w,v]);
 }
 ctx.strokeStyle='#84b8bb60';ctx.strokeRect(x+bounds.left*k,y+bounds.top*k,(bounds.right-bounds.left)*k,(bounds.bottom-bounds.top)*k);
 const revision=n.survey?.count||0;
 const paperKey=[large,sheet,!!canvas._paper?.letter,x,y,k,w,h].join('/');
 if(!canvas._relief||canvas._revision!==revision||canvas._log!==n.survey||canvas._paperKey!==paperKey){
  canvas._paperKey=paperKey;
  canvas._relief=relief(canvas,large,n.survey);canvas._log=n.survey;canvas._revision=revision;
 }
 ctx.drawImage(canvas._relief,0,0);
 const room=[];
 if(large&&!canvas._paper?.letter){
  // The atlas projects only discoveries. Never move a public caption
  // around an unseen site, even if the player has heard its rumour.
  drawBaySites(ctx,p=>{
   const pos=at(p);room.push([...pos,k>=.072?126:16,k>=.072?52:16]);return pos;
  },c,k);
  room.push(...drawRoadsteads(ctx,at,k));
 }
 canvas._labels=[];
 if(large){
  if(canvas._paper?.mealSketch)sketchMeal(ctx,at,k,canvas._paper.mealSketch);
  // Weather is a visual report, never a set of printed boundaries.
  ctx.save();ctx.setLineDash([]);ctx.fillStyle='#ecc78c';ctx.font='25px "Microsoft YaHei"';ctx.textAlign='left';
  const spacing=handChart(n)?'图线间距 ':'每格 ';
  if(!canvas._paper?.letter)ctx.fillText(spacing+(grid>=1000?grid/1000+' 千米':grid+' 米'),42,h-36);
  if(!filed&&!canvas._paper?.letter){
   if(handChart(n))for(const p of [...berths,...lights])room.push([...at(p),143,37]);
   drawPaperMark(ctx,n,at,room);
  }
  ctx.restore();
 }
 // A rumour gives a broad bearing and a few kilometres of uncertainty.
 // Drawing it must not create a waypoint, a click target or new chart ink.
 const hint=!restricted&&publicHint(c,canvas._paper?.search)&&lights[canvas._paper.search];
 if(large&&hint&&!knownLight(n,hint.key)){
  const [u,v]=at(berths[hint.origin]),h0=hint.bearing;
  const r=hint.km*k*1000,spread=.111,near=r-4350*k,far=r+4350*k;
  ctx.save();ctx.translate(u,v);ctx.rotate(h0);ctx.strokeStyle='#ffe4a0';ctx.lineWidth=3.4;
  ctx.setLineDash([8,10]);ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(near-5,0);ctx.stroke();
  ctx.setLineDash([]);ctx.fillStyle='#ffce6944';
  ctx.beginPath();ctx.arc(0,0,far,-spread,spread);ctx.arc(0,0,near,spread,-spread,true);
  ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  ctx.save();ctx.textAlign='center';ctx.font='bold 27px "Microsoft YaHei"';ctx.strokeStyle='#122836';
  ctx.fillStyle='#ffe4a0';ctx.lineWidth=7;
  const txt='约 '+heading(h0)+' · '+hint.km+' 千米',a=clamp(u+r*Math.cos(h0),132,w-132),b=clamp(v+r*Math.sin(h0)-58,43,h-32);
  ctx.strokeText(txt,a,b);ctx.fillText(txt,a,b);ctx.restore();
 }
 if(restricted||dest?.kind==='barge'||dest?.kind==='port'&&!printedPort(c,dest))dest=null;
 // Only the captain's own pencil marks belong here. The retired merchant
 // mark may still exist on an older voyage and must not hide a new mark.
 const letterPin=n.plotByHand!==true&&n.passage?.pin&&unknownFurnace(c)?n.passage.pin:null;
 // A printed name is not part of the hit index.
 const printedName=(p,u,v,colour)=>{
  if(u<0||v<0||u>w||v>h)return;
  ctx.save();ctx.font='bold 26px "Microsoft YaHei"';ctx.lineWidth=6;
  ctx.strokeStyle='#092638';ctx.fillStyle=colour;
  const left=u>w-174,tx=u+(left?-23:23);
  ctx.textAlign=left?'right':'left';
  ctx.strokeText(p.name,tx,v+8);ctx.fillText(p.name,tx,v+8);ctx.restore();
 };
 if(large)for(const p of berths){
  if(printedPort(c,p))continue;
  const [u,v]=at(p);
  if(u< -20||v< -20||u>w+20||v>h+20)continue;
  ctx.save();ctx.lineWidth=3;circle(u,v,10,'#b9cdca',false);ctx.restore();
  printedName(p,u,v,'#c0d9d8');
 }
 canvas._points=[];
 if(large)for(const tower of lights){
  const mark=knownLight(n,tower.key);
  const [cx,cy]=at(tower);
  const chosen=mark&&dest?.key===mark.key;
  if(cx< -50||cx>w+50||cy< -50||cy>h+50)continue;
  ctx.save();ctx.translate(cx,cy);
  ctx.strokeStyle='#132836';ctx.fillStyle='#f6d087';ctx.lineWidth=4;
  ctx.beginPath();ctx.moveTo(-8,14);ctx.lineTo(-5,-5);ctx.lineTo(0,-13);ctx.lineTo(5,-5);ctx.lineTo(8,14);
  ctx.closePath();ctx.stroke();ctx.fill();
  ctx.beginPath();ctx.moveTo(-22,-13);ctx.lineTo(-9,-6);ctx.lineTo(-22,-2);ctx.closePath();
  ctx.moveTo(22,-13);ctx.lineTo(9,-6);ctx.lineTo(22,-2);ctx.closePath();ctx.fill();
  ctx.fillStyle='#264a53';ctx.fillRect(-3,-4,6,5);
  if(chosen)circle(0,0,26,'#ffd489',false);
  ctx.restore();
  if(k>=.012||!canvas._paper?.letter)printedName(tower,cx,cy-18,'#f6d087');
  if(!mark)continue;
  // At a desk the ruler touches the tower, not the pilot's offshore stop.
  const point=filed||restricted?{kind:'light',name:tower.name,x:tower.x,z:tower.z}:mark;
  canvas._labels.push({point,x0:tower.x-23/k,x1:tower.x+23/k,z:tower.z,halfHeight:22/k});
 }
 const marks=[...sight.visible.filter(p=>p.kind!=='port'||printedPort(c,p)),...sight.echoes];
 if(dest?.kind==='trace'&&dest.beacon==null&&dest.lastId==null)marks.push(dest);
 for(const raw of marks){
  if(raw.kind==='barge')continue;
  const p=large?paperSymbol(n,raw):raw;
  // The home exercise buoy and patrol are too close for this scale.
  // The local watch window picks them up in true metres.
  if((p.id===0||p.lastId===0)&&p.kind!=='port'&&sheet<2)continue;
  const [u,v]=at(p),color=colors[p.kind],q=t*(large?6.5:5);
  if(u< -220||u>w+220||v< -118||v>h+118)continue;
  // A filed sighting may share a symbol with a lookout's contact, but
  // the port ruler only needs the old mark, never the patrol identifier.
  canvas._points.push(filed&&p.kind==='trace'?{kind:p.kind,name:p.name,note:p.note,x:p.x,z:p.z}:p);
  if(p.key&&dest?.key===p.key)circle(u,v,q*2.35,'#ffdc8e',false);
  ctx.fillStyle=color;
  if(p.kind==='trace'){
   ctx.save();ctx.setLineDash([6,6]);ctx.lineWidth=3;
   const clue=p.lastId==null,ink=clue?'#ffdf97':'#f7c69b';
   circle(u,v,q*1.34,ink,false);
   ctx.fillStyle=ink;ctx.font='bold 24px Georgia';ctx.textAlign='center';ctx.beginPath();ctx.moveTo(u-q*.72,v+1);
   ctx.quadraticCurveTo(u-q*.42,v-q*.5,u,v);ctx.quadraticCurveTo(u+q*.42,v+q*.5,u+q*.72,v-1);ctx.stroke();
   if(!clue){
    // An empty sail in the broken ring marks the old observation only.
    ctx.setLineDash([]);ctx.lineWidth=2.4;ctx.beginPath();
    ctx.moveTo(u,v-q*.92);ctx.lineTo(u,v-3);ctx.lineTo(u-q*.56,v-3);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.moveTo(u+4,v-q*.75);ctx.lineTo(u+q*.61,v-3);ctx.lineTo(u+4,v-3);ctx.closePath();ctx.stroke();
   }
   if(clue&&large){
    const name=p.key==='e0'?'盐滩':p.key?.startsWith('tip')?'巡航传闻':'漂流物线索';
    ctx.setLineDash([]);ctx.font='bold 26px "Microsoft YaHei"';ctx.strokeStyle='#102432';ctx.lineWidth=6;
    const half=ctx.measureText(name).width/2;
    const left=clamp(u,half+10,w-half-10),base=v<68?v+60:v-43;
    ctx.strokeText(name,left,base);ctx.fillText(name,left,base);
    canvas._labels.push({point:p,x0:(left-half-5-x)/k,x1:(left+half+5-x)/k,z:(base-10-y)/k,halfHeight:20/k});
   }
   ctx.restore();
  }else if(p.kind==='cache')ctx.fillRect(u-q*.72,v-q*.72,q*1.44,q*1.44);
  else if(p.kind==='enemy'){
   ctx.beginPath();ctx.moveTo(u,v-q);ctx.lineTo(u+q,v+q);ctx.lineTo(u-q,v+q);ctx.fill();
   const rival=p.intel?.tier===3&&rivalAt(c,p.id);
   if(rival){
    ctx.lineWidth=t*2;circle(u,v,q*1.75,'#ffe69f',false);
    if(large){
     const name=rival.name;
     ctx.font='bold 26px "Microsoft YaHei"';ctx.textAlign='center';ctx.lineWidth=7;ctx.strokeStyle='#2d1621';
     const half=ctx.measureText(name).width/2+9;
     canvas._labels.push({point:p,x0:(u-half-x)/k,x1:(u+half-x)/k,z:(v-43-y)/k,halfHeight:23/k});
     ctx.strokeText(name,u,v-32);ctx.fillStyle='#ffd7a1';ctx.fillText(name,u,v-32);
    }
   }
  }else{
   if(filed&&p.id===c.at){
    ctx.save();ctx.lineWidth=4;circle(u,v,q*1.56,'#8ffff0',false);ctx.restore();
   }
   circle(u,v,q*1.05,color,c.visited.includes(p.id));circle(u,v,q*.46,'#0c2232');
   if(large&&!(canvas._paper?.letter&&p.id===(n.home??0))){
    ctx.font='bold 33px "Microsoft YaHei"';ctx.textAlign='left';ctx.lineWidth=8;ctx.strokeStyle='#051b2b';
    const farRight=u>canvas.width-169;
    const tx=p.id===0&&!farRight&&u<143?u+30:p.id===0||farRight?u-35-ctx.measureText(p.name).width:u+22;
    canvas._labels.push({point:p,x0:(tx-x-6)/k,x1:(tx+ctx.measureText(p.name).width+6-x)/k,z:p.z,halfHeight:23/k});
    const ty=v+10;
    ctx.strokeText(p.name,tx,ty);ctx.fillStyle='#ffe7b7';ctx.fillText(p.name,tx,ty);
   }
  }
 }
 if(large&&!canvas._paper?.letter){
  const pencil=p=>{
   const [u,v]=at(p);
   if(u< -26||u>w+26||v< -26||v>h+26)return;
   ctx.save();ctx.lineWidth=3;
   circle(u,v,18,'#fad483',false);line([u-23,v],[u+23,v]);line([u,v-23],[u,v+23]);ctx.restore();
  };
  if(letterPin)pencil(letterPin);
  if(!filed&&n.mark&&!n.route&&!(letterPin&&onPencil(n,n.mark)))pencil(n.mark);
 }
 // The bearing ruler is the captain's own removable tool.
 if(canvas._paper?.foot)rulerStart(ctx,at,canvas._paper.foot);
}

// Close water is drawn on a different scale from the passage chart. This is
// a local lookout sketch only. It never displays a distant GPS target.
export function drawWatch(canvas,v){
 if(!canvas)return;
 const {n,lead:o}=v,{width:w,height:h}=canvas,g=canvas.getContext('2d');
 g.clearRect(0,0,w,h);
 const harbour=berths.some(b=>dist(o,b)<360);
 const k=harbour?.66:.217;
 const facing=localFrame(o,v.mode==='chart'&&Number.isFinite(v.view?.yaw)?v.view.yaw-Math.PI:o.h);
 const x=p=>w*.5+facing.right(p)*k,y=p=>h*.5+facing.down(p)*k;
 const dot=(u,t,r,c,line=false)=>{
  g.beginPath();g.arc(u,t,r,0,Math.PI*2);
  if(line){g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
 };
 g.lineWidth=1.5;
 for(const r of [1,2,3])dot(w/2,h/2,k*r*(harbour?100:300),'#95cabb63',true);
 const reach=Math.hypot(w,h)*.5/k+60,at=p=>[x(p),y(p)];
 const banks=coasts.filter(b=>o.x>=b.left-reach&&o.x<=b.right+reach&&o.z>=b.top-reach&&o.z<=b.bottom+reach);
 const local=islands.filter(b=>Math.abs(o.x-b.x)<=b.r+reach&&Math.abs(o.z-b.z)<=b.r+reach);
 g.save();
 if((banks.length||local.length)&&watchInk(g,n.survey,o,k,facing.heading(0),w,h)){
  g.lineJoin='round';
  for(const bank of banks){
   g.beginPath();g.moveTo(...at(bank.points.at(-1)));
   for(const b of bank.points)g.lineTo(...at(b));
   g.closePath();bankColour(g,bank,k);
   g.fillStyle=watchFill(bank);g.fill();g.strokeStyle='#e7cb91';g.lineWidth=3;g.stroke();
  }
  islandColour(g,at,k,local.filter(b=>!b.jetty),w,h);
  for(const b of local)dot(x(b),y(b),b.r*k,b.jetty?'#dbb479':'#567e66');
  rockCrosses(g,at,k,n.survey,w,h,true);
 }
 g.restore();
 g.save();g.strokeStyle='#f8e5a092';g.setLineDash([6,8]);g.beginPath();g.moveTo(x(o),y(o));g.lineTo(x(o)+w*Math.cos(facing.heading(o.h)),y(o)+w*Math.sin(facing.heading(o.h)));g.stroke();g.restore();
 for(const p of v.objects){
  if(p.kind==='barge'){dot(x(p),y(p),7,'#ffdc8e',true);continue}
  if(p.kind==='enemy'&&!p.intel?.tier)continue;
  const u=x(p),t=y(p);
  if(u<0||t<0||u>w||t>h)continue;
  if(p.kind==='port'){dot(u,t,14,colors.port,true);continue}
  const r=p.kind==='cache'?7:8;
  if(p.kind==='cache'){g.fillStyle=colors.cache;g.fillRect(u-r,t-r,r*2,r*2)}
  else dot(u,t,r,colors.enemy);
 }
 for(let i=1;i<n.fleet.length;i++){
  const mark=stationAt(n,i);
  dot(x(mark),y(mark),9,'#92fff2b9',true);
 }
 for(const [i,p] of n.fleet.entries()){
  g.save();g.translate(x(p),y(p));g.rotate(facing.heading(p.h));
  const l=Math.max(12,v.convoy.info[i].length*k*.5);
  g.beginPath();g.moveTo(l,0);g.lineTo(-l,-6);g.lineTo(-l,6);g.closePath();
  g.fillStyle=i?(v.convoy.call?.i===i&&n.time<v.convoy.call.until?'#ff865c':'#9aefe6'):'#ffedb2';g.strokeStyle='#011827';g.lineWidth=2;g.stroke();g.fill();g.restore();
 }
 g.font='bold 20px "Microsoft YaHei"';g.fillStyle='#e9d4a2';g.fillText(v.mode==='chart'?'随视野':'船首 ↑',w-78,29);g.fillText(harbour?'100 米 / 环':'300 米 / 环',12,h-11);
}

// Only the paused reader's paper centre survives a panel redraw. In
// particular a wheel event replaces the canvas in the sea UI. Never keep
// the canvas, observations, or projection in the voyage or in a save.
const seaViews=new WeakMap();
const openSheets=new WeakMap();
function readerView(canvas,n,level,origin){
 const last=seaViews.get(n);
 let center=origin;
 if(level&&last?.time===n.time&&last.home===n.home&&last.leg===paperSession(n)){
  if(last.next?.level===level)center=last.next.center;
  else if(level===last.level)center=last.center;
  else if(Math.abs(level-last.level)===.25)center=zoomCenter({
   width:canvas.width,height:canvas.height,_paper:{...last.center,level:last.level}
  },level);
  else if(level===1)center=last.center;
 }
 const view={level,center,time:n.time,home:n.home,leg:paperSession(n)};
 seaViews.set(n,view);
 return view;
}

// Measurements live only on this paused paper sheet. They cannot steer the
// ship or change the ship's log until the captain deliberately clicks.
export function mountPlotter(canvas,c,dest,estimated,level,select,resize,search,letter=false,foot=null,stake=null,ink=null,onDraft=null,mealSketch=false,readOnly=false){
 readOnly=!!(readOnly||c.battle);
 const sheet={},leg=paperSession(c.cruise);
 openSheets.set(c.cruise,sheet);
 const current=()=>openSheets.get(c.cruise)===sheet&&canvas.isConnected!==false&&
  (!handChart(c.cruise)||leg===paperSession(c.cruise));
 if(letter){
  const n=c.cruise,hand=handChart(n),first=!hand&&unknownFurnace(c)&&(n.home??0)===0;
  // Reopen only an explicit mark, the captain's previous pencil cross,
  // or a selected public port. A suggested goal can be a moving contact.
  const named=berths.find(p=>p.key===n.route&&printedPort(c,p));
  const point=hand?ink:ink||named||(!n.route&&(n.mark||first&&n.passage.pin))||null;
  mountRulers(canvas,n,null,point,onDraft,{first,readOnly,current,
   draw:()=>drawMap(canvas,c,null,true,estimated),
   pick:e=>mapHit(canvas,e,c,true)
  });
  return;
 }
 if(readOnly){dest=null;mealSketch=false;search=null}
 let center=sheetOrigin(c.cruise);
 let origin=foot||center;
 const display=document.getElementById('scaleReading');
 const sail=!readOnly&&c.cruise.fleet.some(p=>p.drive==='sail');
 const note=publicHint(c,search)&&lampPassage(c.cruise,search,true,origin);
 const normal=()=>note?note.meter.replace(/^先出港/,'出港'):foot?'尺脚已定':'';
 const view=readerView(canvas,c.cruise,level,center);
 const ctx=canvas.getContext('2d');
 const paper=document.createElement('canvas');
 paper.width=canvas.width;paper.height=canvas.height;
 const source=paper.getContext('2d');
 let at,drag=null,discard=false;
 const paint=()=>{
  canvas._paper={...view.center,level,search,foot,readOnly};
  if(mealSketch&&search==null&&canvas.dataset.method==='course')canvas._paper.mealSketch=bargeSearch(c);
  drawMap(canvas,c,dest,true,estimated);
  at=plotSpace(canvas).at;
  source.clearRect(0,0,paper.width,paper.height);
  source.drawImage(canvas,0,0);
  display.textContent=normal();
 };
 paint();
 const reset=(dx=0,dy=0)=>{
  ctx.clearRect(0,0,paper.width,paper.height);ctx.drawImage(paper,dx,dy);
  display.textContent=normal();
 };
 // A nearby shortcut must also work when already at that scale and
 // scrolled away. Ordinary zoom buttons retain the centre of the sheet.
 const tools=canvas.closest?.('.mapPanel');
 const pen=originPen(canvas,readOnly,current,reset);
 const setOrigin=p=>{
  if(readOnly||!current())return;
  pen.reset();
  center=markOrigin(c.cruise,p);origin=foot||center;
  const caption=tools?.querySelector?.('[data-paper-source]');
  if(caption)caption.textContent=handChart(c.cruise)?handCaption(c.cruise):sheetSource(c.cruise);
  paint();
 };
 const clear=tools?.querySelector?.('[data-clear-origin]');
 if(clear)clear.onclick=()=>setOrigin(null);
 const all=tools?.querySelector?.('[data-act="nav:zoom:all"]');
 if(all)all.onclick=()=>{if(!level){view.center=center;paint()}};
 const local=tools?.querySelector?.('[data-act="nav:zoom:local"]');
 if(local)local.onclick=()=>{
  if(level===2){view.center=center;paint()}
  else view.next={level:2,center};
 };
 for(const order of ['in','out']){
  const button=tools?.querySelector?.('[data-act="nav:zoom:'+order+'"]');
  if(button)button.disabled=zoomSheet(level,order)===level;
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0||!current())return;
  discard=false;
  drag={id:e.pointerId,start:paperPixel(canvas,e),pan:panSheet(canvas,p=>{
   if(current()){view.center={...p,panned:true};paint()}
  })};
  canvas.setPointerCapture?.(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const [u,v]=paperPixel(canvas,e),dx=u-drag.start[0],dy=v-drag.start[1];
  if(Math.hypot(dx,dy)>8)discard=true;
  if(discard)drag.pan(dx,dy);
 };
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const [u,v]=paperPixel(canvas,e),[x,y]=drag.start,{pan}=drag;
  drag=null;
  if(Math.hypot(u-x,v-y)>8)discard=true;
  if(discard)pan(u-x,v-y,true);
 };
 canvas.onpointercancel=()=>{drag?.pan(0,0,true);drag=null;discard=true;reset()};
 canvas.onmouseleave=()=>{if(!drag)reset()};
 canvas.onmousemove=e=>{
  if(drag||!current())return;
  reset();
  if(handChart(c.cruise)&&!readOnly&&(e.shiftKey||pen.active)){
   const raw=paperUnder(canvas,paperPixel(canvas,e)),p=c.cruise.ember?raw:gridCross(c.cruise,raw);
   countGrid(ctx,canvas,plotSpace(canvas),departureBuoy(c.cruise),true);
   guideCross(ctx,canvas,at,p,true);
   display.textContent='标纸位　'+gridWords(gridOffset(c.cruise,p));
   return;
  }
  const point=mapHit(canvas,e,c),[x,y]=at(point),[u,v]=at(origin);
  ctx.save();ctx.strokeStyle='#f1e7cc';ctx.lineWidth=2.4;ctx.setLineDash([15,10]);
  if(foot){
   ctx.strokeStyle='#89efda';ctx.lineWidth=3;
   ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,y);ctx.stroke();
   const a=Math.atan2(y-v,x-u);
   ctx.save();ctx.translate(u,v);ctx.rotate(a);ctx.setLineDash([]);
   for(let i=48;i<Math.hypot(x-u,y-v)-24;i+=48){
    const d=i%240?5:11;
    ctx.beginPath();ctx.moveTo(i,-d);ctx.lineTo(i,d);ctx.stroke();
   }
   ctx.restore();
  }
  ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(x,y,21,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#fae5bb';ctx.fillRect(x-2,y-2,4,4);ctx.restore();
  const h=direction(origin,point),pinched=sail&&Math.abs(windAngle(h,c.cruise.wind??windAt(c.day)))<CLOSE_HAUL;
  const scout=point.intel;
  display.textContent=scout||point.kind==='trace'?contactReading(point):
   point.kind==='cache'?point.name+' · '+approximateRange(origin,point):
   (foot?'从尺脚　':'约　')+heading(h)+'　'+ (foot?distance(origin,point):approximateRange(origin,point))+(pinched?'　逆风':'');
 };
 canvas.onwheel=e=>{
  e.preventDefault();e.stopPropagation();
  if(!e.deltaY||drag||!resize||!current())return;
  const order=e.deltaY>0?'out':'in',next=zoomSheet(level,order);
  if(level===next)return;
  view.next={level:next,center:zoomCenter(canvas,next,paperPixel(canvas,e))};
  resize(order);
 };
 canvas.oncontextmenu=e=>{
  e.preventDefault();e.stopPropagation();
  if(!current())return;
  const point=foot?null:paperUnder(canvas,paperPixel(canvas,e));
  if(stake)stake(point);
  else if(readOnly){foot=point;origin=foot||center;paint()}
 };
 canvas.onclick=e=>{
  if(readOnly||discard||drag||e.button!=null&&e.button!==0||!current()){discard=false;return}
  if(e.shiftKey||pen.active){setOrigin(paperUnder(canvas,paperPixel(canvas,e)));return}
  const point=mapHit(canvas,e,c);
  if(point.kind!=='enemy')return select(point);
  // A symbol is not a pilot destination. Resolve its key only against the
  // current visible list. A stale click cannot acquire an unseen patrol.
  const live=chartSightings(c).visible.find(p=>p.key===point.key&&p.kind==='enemy');
  if(!live)return;
  if(canvas.dataset?.method==='auto'||canvas.dataset?.method==='pilot')return select(live);
  if(foot)return select(point);
  // Voyage measures from the fixed paper origin. At the pier the chart
  // need not be displaced, but the sight is still relative to our bow.
  const n=c.cruise,lead=n.fleet[0],from=sheetOrigin(n);
  select({...point,x:from.x+(live.x-lead.x),z:from.z+(live.z-lead.z)});
 };
}

