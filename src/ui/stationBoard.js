// The chart is a draft until its owner signs. Esc, an outside click, or the
// close button discard the draft without touching the voyage or the save.
import {esc} from '../math.js';
import {group} from '../game/company.js';
import {HULLS,stats} from '../game/hulls.js';
import {shipSize} from '../game/shipSize.js';
import {typeName,shipTitle} from '../game/shipNames.js';
import {inPort,watchAt,captainOf} from '../game/captains.js';
import {GRID,CENTER,stationPitch,validCell,board,setStation,formations,formationUse,hoist,flagState} from '../game/seaOrders.js';
import {act,btn,bn,ico,hint} from './kit.js';
import {likeness} from './portraits.js';
import {liftingTeam} from '../game/roadstead.js';

const side=Math.floor(GRID/2);
const gridForm=form=>Object.hasOwn(formations,form)?form:'screen';
const ready=c=>!!c?.cruise&&inPort(c);
function draft(c,arg){
 const wanted=Number(arg?.id??arg);
 return {
  id:c.fleet.slice(1).includes(wanted)?wanted:c.fleet[1]||0,
  form:gridForm(arg?.form??c.cruise?.form),custom:arg?.custom??board(c),
  cursor:arg?.cursor,history:arg?.history??[]
 };
}
const display=(c,d)=>({fleet:c.fleet,cruise:{form:d.form,custom:d.custom}});
const snapshot=d=>({id:d.id,form:d.form,custom:d.custom,cursor:d.cursor});
const cells=(c,d)=>board(display(c,d),d.form);
const indexOf=(c,d)=>c.fleet.indexOf(d.id);
const visibleCell=(c,d,map)=>d.form==='wake'&&indexOf(c,d)>side?null:map[d.id];
const current=(c,d,map)=>validCell(d.cursor)?d.cursor:visibleCell(c,d,map)??CENTER+GRID;
const mapTo=(c,d,cell)=>{
 const trial=display(c,d);
 if(!setStation(trial,d.id,cell))return false;
 d.custom=trial.cruise.custom;
 d.form='custom';d.cursor=cell;
 return true;
};
export function stationAction(a,action,value){
 const c=a.c;
 if(!ready(c)){a.say?.('请靠港后再排阵。',true);return false}
 if(action==='open'){
  a.show('stations',draft(c,{id:value}));return true;
 }
 if(a.modal?.kind!=='stations')return false;
 const d=draft(c,a.modal.arg),before=snapshot(d);
 if(action==='drop'){
  if(!c.fleet.slice(1).includes(value?.id))return false;
  d.id=value.id;action='cell';value=value.cell;
 }
 const k=+value;
 let changed=false;
 if(action==='apply'){
  c.cruise.custom=board(display(c,d));
  c.cruise.form=d.form;
  a.persist();a.back();
  a.say?.('出港阵位 · '+formations[d.form]);
  return true;
 }
 if(action==='pick'&&c.fleet.slice(1).includes(k)){
  d.id=k;d.cursor=undefined;
 }else if(action==='preset'&&Object.hasOwn(formations,value)){
  if(value===d.form)return false;
  d.form=value;d.cursor=undefined;changed=true;
 }else if(action==='cell'&&validCell(k)){
  if(!d.id||extended(c,d))return false;
  const map=cells(c,d);
  if(visibleCell(c,d,map)===k)return false;
  if(!mapTo(c,d,k))return false;
  changed=true;
 }else if(action==='fold'&&extended(c,d)){
  d.custom=cells(c,d);d.form='custom';d.cursor=undefined;changed=true;
 }else if(action==='undo'&&d.history.length){
  Object.assign(d,d.history.at(-1));d.history=d.history.slice(0,-1);
 }else return false;
 if(changed)d.history=[...d.history.slice(-23),before];
 a.modal.arg=d;
 a.storeScroll?.();a.renderModal();
 if(action==='pick'&&typeof document!=='undefined'){
  const target=extended(c,d)?'[data-act="station:fold"]':'[data-station-cell][tabindex="0"]';
  document.querySelector('.modal-stations '+target)?.focus({preventScroll:true});
 }
 return true;
}
export function stationKey(a,e){
 if(a.modal?.kind!=='stations'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return false;
 const el=e.target?.closest?.('[data-station-cell]');
 if(!el)return false;
 const i=+el.dataset.stationCell,x=i%GRID;
 let next;
 switch(e.code){
  case 'ArrowLeft':next=x?i-1:i;break;
  case 'ArrowRight':next=x<GRID-1?i+1:i;break;
  case 'ArrowUp':next=i>=GRID?i-GRID:i;break;
  case 'ArrowDown':next=i<GRID*(GRID-1)?i+GRID:i;break;
  case 'Home':next=i-x;break;
  case 'End':next=i-x+GRID-1;break;
  default:return false;
 }
 e.preventDefault();
 const grid=el.closest('.stationGrid');
 const button=grid?.querySelector('[data-station-cell="'+next+'"]');
 if(!button)return true;
 grid.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1');
 button.tabIndex=0;button.focus({preventScroll:true});
 if(!a.modal.arg||typeof a.modal.arg!=='object')a.modal.arg=draft(a.c,a.modal.arg);
 a.modal.arg.cursor=next;
 return true;
}
// Render the chart in metres throughout. A fresh pitch comes from the
// current port roster, which can differ from the previous sea passage.
function position(c,d,map,id){
 const i=c.fleet.indexOf(id);
 if(d.form==='wake')return {front:-i*d.pitch,right:0,cell:i>side?null:CENTER+i*GRID};
 const cell=i===0?CENTER:map[id];
 return {front:(side-Math.floor(cell/GRID))*d.pitch,right:(cell%GRID-side)*d.pitch,cell};
}
const extended=(c,d)=>d.form==='wake'&&c.fleet.length>side+1;
const shipNo=id=>'№ '+String(id).padStart(2,'0');
const offsetLabel=(n,positive,negative)=>!n?'':(n>0?positive:negative)+' '+Math.abs(n)+' 米';
const location=(front,right)=>[offsetLabel(front,'前方','后方'),offsetLabel(right,'右舷','左舷')].filter(Boolean).join(' · ')||'旗舰中心';
// This is a relative bearing plot, so the rose carries no north marker.
const rose=`<svg class="stationRose" viewBox="-150 -150 300 300" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".7">
 <circle r="130"/><circle r="124"/><circle r="82" opacity=".77"/>
 <circle r="127" stroke-width="4" stroke-dasharray=".65 4.337" opacity=".79"/>
 ${Array.from({length:8},(_,i)=>`<g transform="rotate(${45*i}) scale(${i%2?.74:1})">
  <path d="M0 0 -14 -21 0 -120 14 -21Z"/><path d="M0 -120 -14 -21 0 0Z" fill="currentColor" opacity=".6"/>
 </g>`).join('')}
 <circle r="32" fill="#093342"/><circle r="29"/>
</svg>`;
const miniature=(v,flagship=false)=>{
 const shape={'小型':'small','中型':'medium','大型':'large'}[shipSize(HULLS[v.type])];
 return `<i aria-hidden="true" class="stationToken ${shape} ${flagship?'admiral':''}">
  <svg viewBox="0 0 36 48" fill="none" stroke="currentColor" stroke-width="1.3">
   <path d="M18 2Q30 11 30 25L28 41Q26 46 18 46Q10 46 8 41L6 25Q6 11 18 2Z" fill="var(--hull)"/>
   <path d="M12 14 18 7 24 14 M11 36Q18 42 25 36" opacity=".75"/>
   ${flagship?'<path d="M18 10v9m-4-9h8l-2-3 2-3h-8z" fill="currentColor"/>':''}
  </svg><b class="${v.id>=100?'compact':''}">${v.id}</b>
 </i>`;
};
function rosterLine(c,d,map,v){
 const active=v.id===d.id,f=v.id===c.fleet[0],h=stats(v);
 const place=position(c,d,map,v.id);
 const text=`<span class="stationSerial">${shipNo(v.id)}</span>${likeness(v)}<span class="stationIdentity"><b>${esc(v.name)}</b>
  <small>${typeName(h)} · ${f?'旗舰':place.cell==null?'纵列后方':captainOf(watchAt(c,v.id).captain).name}</small></span>`;
 if(f)return `<div class="stationLead" title="${esc(shipTitle(v))}">${text}</div>`;
 return `<button type="button" class="stationRosterLine" ${act('station:pick:'+v.id)}
  aria-pressed="${active}" ${active?'data-reveal="station-'+v.id+'"':''} data-vessel="${v.id}" draggable="${!extended(c,d)}"
  ${hint(shipTitle(v)+' · '+h.role+' · '+location(place.front,place.right))}>${text}</button>`;
}
function gridView(c,d,map,ships){
 const fixed=extended(c,d)||!d.id;
 const occupied=new Map();
 for(const v of ships){
  const {cell}=position(c,d,map,v.id);
  if(cell!=null)occupied.set(cell,v);
 }
 const cursor=current(c,d,map);
 const rows=Array.from({length:GRID},(_,row)=>{
  const line=Array.from({length:GRID},(_,column)=>{
   const i=row*GRID+column,v=occupied.get(i),lead=i===CENTER,on=v?.id===d.id;
   const where=location((side-row)*d.pitch,(column-side)*d.pitch);
   const name=v?shipNo(v.id)+' '+v.name:'空位';
   const action=lead?'旗舰固定':fixed?'暂时不能移船':on?'已选':v?'互换阵位':'移至此处';
   return `<button type="button" role="gridcell" tabindex="${i===cursor?0:-1}" class="stationCell${lead?' lead':''}${v?' occupied':''}${on?' chosen':''}"
    data-station-cell="${i}" ${act('station:cell:'+i)} aria-label="${esc(where+'，'+name+'，'+action)}"
    ${v?'data-vessel="'+v.id+'"':''} draggable="${!!v&&!lead&&!fixed}" aria-disabled="${lead||fixed}" aria-selected="${on}"
    ${v?hint(name+' · '+where+' · '+action):''}>${v?miniature(v,lead):''}</button>`;
  }).join('');
  return `<div role="row">${line}</div>`;
 }).join('');
 const under=extended(c,d)?'↓ 其余 '+(ships.length-side-1)+' 艘沿舰尾继续单列跟进':'舰尾';
 return `<section class="stationChart">
  <div class="stationBow">↑　舰首　↑</div>
  <div class="stationSea">
   <span class="portHand">左舷</span>
   <div class="stationGrid" role="grid" aria-label="九行九列阵位图，舰首朝上，方向键移动光标，回车确认">${rose}${rows}</div>
   <span class="starboardHand">右舷</span>
  </div>
  <div class="stationStern">${under}</div>
 </section>`;
}
function separation(c,d,map,v,ships){
 const start=position(c,d,map,v.id);
 let nearest=Infinity,relative;
 for(const other of ships){
  if(other===v)continue;
  const p=position(c,d,map,other.id),front=p.front-start.front,right=p.right-start.right;
  const dist=Math.hypot(front,right);
  const a=HULLS[v.type],b=HULLS[other.type];
  const gap=dist-(!right?(a.length+b.length)/2:!front?(a.beam+b.beam)/2:0);
  if(gap<nearest){nearest=gap;relative={other,front,right,dist}}
 }
 const {other,front,right,dist}=relative;
 if(!right){
  const room=Math.floor(nearest);
  return `<b>与 ${shipNo(other.id)} 首尾净距约 ${room} 米</b>
   <p>${room<55?'间距紧 · 留意前船减速':stats(front>0?other:v).drive==='sail'?'收帆后仍有余程':'留足制动距离'}</p>`;
 }
 if(!front){
  const room=Math.floor(nearest);
  return `<b>与 ${shipNo(other.id)} 舷间净距约 ${room} 米</b><p>并航 · 转弯防擦碰</p>`;
 }
 return `<b>距 ${shipNo(other.id)} 船心约 ${Math.round(dist)} 米</b><p>急转 · 内侧拥挤，外侧易掉队</p>`;
}
// Project a stationary fleet at its plotted offsets. Ask the same crew and
// flag logic as actual sea play, without touching the real order or cargo.
function forecast(c,d,map,ships){
 const fleet=ships.map(({id})=>{
  const {front,right}=position(c,d,map,id);
  return {id,x:right,z:-front,speed:0};
 });
 const sample={fleet:c.fleet,ships,watch:c.watch,cruise:{underway:true,time:0,form:'screen',pitch:d.pitch,fleet}};
 const wait=fog=>hoist(sample,'custom',fog)?'—':flagState(sample.cruise).left.toFixed(1);
 const readback='全队回旗约 '+wait(false)+' 秒，雾中 '+wait(true)+' 秒。';
 const lift=liftingTeam(sample,fleet[0]);
 const recovery=`<section class="stationLift" data-tip="预演条件为全队停稳，货箱位于旗舰旁。">
  <b>${ico('cargo',19)}打捞预演 · ${lift.kind}</b>
  <p>旗舰旁　<strong>${shipNo(fleet[lift.worker].id)}</strong> 约 ${lift.time.toFixed(1)} 秒</p>
 </section>`;
 return {readback,recovery};
}
function stationNotes(c,d,map,ships,readback){
 const v=ships.find(u=>u.id===d.id);
 if(!v)return `<aside class="stationNotes"><h3>单舰出港</h3><p>暂无僚舰</p></aside>`;
 const {front,right}=position(c,d,map,v.id);
 const h=HULLS[v.type],p=captainOf(watchAt(c,v.id).captain);
 const warning=extended(c,d)
  ?`<p>队尾超出棋盘</p>${btn('station:fold','收拢到棋盘','sml','将队尾分到两侧，再手动调整')}`
  :separation(c,d,map,v,ships);
 return `<aside class="stationNotes">
  <section class="stationInspection">
   <header><span>${shipNo(v.id)}</span><h3>${esc(v.name)}</h3></header>
   <p>${typeName(h)} · ${h.length} 米${stats(v).drive==='sail'?' · 纯帆':''}　${p.name}掌舵</p>
   <div class="stationPlate">${likeness(v,true)}</div>
   <div class="stationPosition" aria-live="polite">${location(front,right)}</div>
  </section>
  <section class="stationRisk">${warning}</section>
  <section class="stationFlagNote">
   <b data-tip="按 C 选阵升旗，等各舰回旗确认，再落旗换阵。">${ico('flag',20)} 海上换阵　C</b>
   <p>${readback}</p>
  </section>
 </aside>`;
}
function enableDrag(a){
 if(typeof document==='undefined')return;
 const modal=a.modal;
 queueMicrotask(()=>{
  if(!modal||a.modal!==modal)return;
  const panel=document.querySelector('.modal-stations .stationSheet');
  if(!panel||panel.ondragstart)return;
  let source,hover;
  const reset=()=>{
   hover?.classList.remove('hoverCell');source?.classList.remove('lifting');
   source=hover=null;
  };
  panel.ondragstart=e=>{
   const item=e.target.closest?.('[data-vessel][draggable="true"]');
   if(!item||!panel.contains(item))return;
   source=item;
   e.dataTransfer.effectAllowed='move';
   e.dataTransfer.setData('text/plain',item.dataset.vessel);
   item.classList.add('lifting');
  };
  panel.ondragover=e=>{
   if(!source)return;
   const cell=e.target.closest?.('[data-station-cell][aria-disabled="false"]');
   if(hover!==cell){
    hover?.classList.remove('hoverCell');hover=cell;hover?.classList.add('hoverCell');
   }
   if(hover){e.preventDefault();e.dataTransfer.dropEffect='move'}
  };
  panel.ondrop=e=>{
   if(!source)return;
   e.preventDefault();
   const cell=e.target.closest?.('[data-station-cell][aria-disabled="false"]');
   const id=+source.dataset.vessel;
   reset();
   if(cell&&a.modal===modal)stationAction(a,'drop',{id,cell:+cell.dataset.stationCell});
  };
  panel.ondragend=reset;
 });
}
export function showStations(a,arg={}){
 if(!ready(a.c))return '<h2>出港阵位</h2><p>请靠港后再排阵。</p>'+btn('back','返回');
 const c=a.c,d=draft(c,arg),map=cells(c,d),ships=group(c),info=ships.map(stats);
 d.pitch=stationPitch(info);
 const presets=Object.entries(formations).map(([id,name])=>
  `<button type="button" ${act('station:preset:'+id)} aria-pressed="${d.form===id}" ${hint(formationUse[id])}>${name}</button>`).join('');
 const rows=ships.map(v=>rosterLine(c,d,map,v));
 const sailors=info.filter(s=>s.drive==='sail').length;
 const windNote=!sailors?'':sailors===ships.length?'迎风转弯前，先让船跑起来。':'逆风时，开轮机的船要等等帆船。';
 const {readback,recovery}=d.id?forecast(c,d,map,ships):{recovery:''};
 const manual=!d.id?'旗舰固定在中央':extended(c,d)?'先把队尾收回棋盘，就能自己排阵。':'先选船，再点空位移船或点另一艘换位。也能拖动，或用方向键和回车。';
 enableDrag(a);
 return `<div class="stationSheet">
  <header class="stationHeading">
   <h2>${ico('compass',30)}出港阵位</h2>
   <nav aria-label="队形预设">${presets}</nav>
   <span ${hint('一格有多远，按主队最长的两艘船来算。距离从两船的中心量起。')}>${ships.length} 艘 · 每格 ${d.pitch} 米</span>
  </header>
  <p class="stationUse" ${hint(formationUse[d.form]+windNote)}>${ico('formation',18)} ${formations[d.form]}　·　${sailors===ships.length?'纯帆':sailors?'机帆混编':'机动'}　·　${ships.length-1} 艘僚舰</p>
  <div class="stationColumns">
   <aside class="stationRoster">
    ${rows.shift()}
    <h3>僚舰</h3>
    <div class="scroll" data-scroll="station-roster">${rows.join('')}</div>
    ${recovery}
   </aside>
   ${gridView(c,d,map,ships)}
   ${stationNotes(c,d,map,ships,readback)}
  </div>
  <footer class="stationFooter">
   <p ${hint(manual)}>${!d.id?'':extended(c,d)?'纵列延伸中':'拖动换位　·　方向键 / 回车'}</p>
   ${btn('station:undo',bn('撤回','restart',17),'ghost','撤回上一次调整',!d.history.length)}
   ${btn('back','取消','', '返回，不保存修改')}
   ${btn('station:apply','采用此阵 · '+formations[d.form],'primary','保存阵位并返回')}
  </footer>
 </div>`;
}
