import {esc} from '../math.js';
import {stats} from '../game/hulls.js';
import {BONDS,RESONANT} from '../game/bonds.js';
import {fittingLinks} from './bondNotes.js';
import {ship} from '../game/company.js';
import {RELICS,RELIC_KEYS,RELIC_BUDGET,integralPart,relicOwner,relicSlots,quoteRelic,changeRelic} from '../game/heirlooms.js';
import {act,btn,hint,ico} from './kit.js';

// A selection is local to this dock bench, never to the save or a regular fit plan.
const trials=new WeakMap(),receipts=new WeakMap();
const serial=v=>(v.relics||[]).join(',');
function selected(a,v){
 const t=trials.get(a);
 return t&&t.ship===v&&t.plan===a.plan&&t.before===serial(v)?t:null;
}
function choice(a,v,t){
 if(!t||t.core)return null;
 const here=v.relics?.includes(t.key);
 return here?quoteRelic(a.c,v.id,'',t.key):quoteRelic(a.c,v.id,t.key,t.replace);
}
export function relicPreview(a,v){
 const t=selected(a,v);
 if(!t||t.core||v.relics?.includes(t.key))return v;
 return choice(a,v,t)?.preview||v;
}

// For a close-up follow the actual moving pontoon. The camera only reads the
// chosen fitting's model-space location. Never move the ship to frame it.
export function relicCamera(a,item){
 const t=trials.get(a),anchor=a.anchor;
 if(!t?.close||t.plan!==a.plan||t.ship.id!==item.v.id||t.ship.id!==a.focus)return false;
 const seat=item.model.userData.relicSeats?.[t.key];
 if(!seat)return false;
 const view=a.view,{yaw,pitch,pan,zoom}=anchor;
 // Leave the title and lower camera controls clear at the default zoom.
 const [w,h,z]=seat.extent;
 const focal=a.H/(2*Math.tan(view.camera.fov*Math.PI/360));
 const d=focal*Math.max((w+.23*z)/Math.max(330,a.W-977),(h+.17*z)/Math.max(300,a.H-455))*zoom;
 view.yaw=yaw;view.pitch=pitch;view.distance=d;
 const offset=67*d/focal;
 view.center.set(...seat.point);
 seat.parent.localToWorld(view.center);
 view.center.x+=offset*Math.sin(yaw);
 view.center.z-=offset*Math.cos(yaw);
 view.center.y+=24*d/focal+pan*seat.size*.6;
 return true;
}
const icons={
 echo:'M5 28Q4 13 25 3Q15 11 12 26ZM12 26Q16 14 29 12L20 26ZM4 29H26M8 25Q10 15 19 9',
 lamp:'M10 11H22L24 22H8ZM7 11L16 4L25 11ZM11 22L13 26H19L21 22M16 26V30M16 2V5M5 15H2M27 15H30M16 12V21M12 12L11 21M20 12L21 21',
 wheel:'M16 5A11 11 0 1 0 16.01 5M16 13A3 3 0 1 1 15.99 13M16 2V13M16 19V30M2 16H13M19 16H30M6 6L14 14M18 18L26 26M6 26L14 18M18 14L26 6',
 locker:'M4 11L16 5L28 11V22L16 28L4 22ZM4 11L16 17L28 11M16 17V28M10 14V25M22 14V25M10 8L22 14M22 8L10 14',
 launch:'M2 16L8 24H24L30 16L16 18ZM6 27Q11 29 16 27Q21 29 26 27M7 16L10 6H22L25 16M16 8V15M12.5 11.5H19.5',
 still:'M5 22H27M9 22V11L13 8V4H5V8L9 11M13 9L16 12V22M20 22V14L24 11V7H16V11L20 14M25 21V15M5 26H27M8 29H24',
 scale:'M16 3L3 9L6 21L16 29L26 21L29 9ZM4 10L16 17L28 10M5 16L16 23L27 16M16 3V29M9 7L16 11L23 7',
 dial:'M3 21A14 14 0 0 0 29 21L16 4ZM7 19Q16 25 25 19M16 4V14L9 22M19 11L26 5M23 3L29 7M12 27L16 14'
};
const sigil=key=>`<svg class="relicStamp" viewBox="0 0 32 32" fill="none" aria-hidden="true" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65"><path d="${icons[key]}"/></svg>`;
const lock=`<svg class="relicLock" viewBox="0 0 20 20" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.65"><rect x="3" y="8" width="14" height="10" rx="2"/><path d="M6 8V6a4 4 0 0 1 8 0v2M10 11v4"/></svg>`;
const fmt=n=>Number(n.toFixed(2));
function changes(before,after){
 const s=stats(before),p=stats(after);
 const rows=[['speed','静风航速',' 节',1.943844],['turn','转向','°/秒'],['sail','风力占比','%',100],['wage','日养护',' 银铢'],
  ['armor','舷甲',''],['cargo','货舱',' 箱'],['smokes','烟幕',' 罐'],['kits','抢修',' 次'],
  ['arc',p.starboard?'左舷半射界':'半射界','°'],['reload',p.starboard?'左舷装填':'装填',' 秒']];
 const line=([key,label,unit,m=1],b=s,a=p)=>{
  const old=fmt(b[key]*m),next=fmt(a[key]*m);
  return old===next?'':`<div><span>${label}</span><span>${old}${unit} → <b>${next}${unit}</b></span></div>`;
 };
 const banks=p.starboard?[['arc','右舷半射界','°'],['reload','右舷装填',' 秒']].map(r=>line(r,s.starboard,p.starboard)).join(''):'';
 const other=[['split','分轴操舵'],['bulkhead','水密隔断']].map(([k,n])=>!!s[k]===!!p[k]?'':`<div><span>${n}</span><b>${p[k]?'启用':'撤下'}</b></div>`).join('');
 return `<div class="relicDeltas">${rows.map(r=>line(r)).join('')}${banks}${other}</div>`;
}
function cooperation(c,q,verbose=false){
 const notes=fittingLinks(c,q);
 if(!notes.length)return '';
 const when=q.key?'装后':'拆后';
 return notes.map(({key,from,to,status,pair})=>{
  const b=BONDS[key],native=key==='echo'&&RESONANT.includes(q.v.type);
  const lost=from&&!to;
  const note=pair+(native?'。本舰天生共鸣，传令不叠加':'')+(c.watch?.manual?'。切回旗舰委任后生效':'');
  const text=verbose?note:native&&!lost?'本舰天生共鸣':c.watch?.manual?'全舰手动中':'';
  return `<div class="relicBond${lost?' lost':''}"${hint(note+'。'+b.hint)}>${ico('fleet',17)}<span><strong>${b.name} · ${when}${status}</strong>${text?'　'+esc(text):''}</span></div>`;
 }).join('');
}
function slots(v,t,core){
 const r=v.relics||[],swap=t&&!t.core&&!r.includes(t.key)&&r.length===relicSlots(v);
 const buttons=r.map(k=>{
  const on=swap?t.replace===k:t?.key===k;
  return `<button type="button" ${act(swap?'relic:swap:'+t.key+':'+k:'relic:pick:'+k)} aria-pressed="${on}" class="relicSlot">
   ${sigil(k)}<span><small>${swap?on?'将换下':'改换这件':'在舰'}</small><b>${RELICS[k].name}</b></span></button>`;
 });
 if(core)buttons.unshift(`<button type="button" ${act('relic:core')} class="relicSlot relicFixed" aria-pressed="${!!t?.core}">${lock}<span><small>原装 · 固定</small><b>${esc(core.name)}</b></span></button>`);
 while(buttons.length<RELIC_BUDGET)buttons.push(`<div class="relicVacant"><span>＋</span>空位</div>`);
 return `<div class="relicHeading"><b>${swap?'选择要换下的配件':'本舰配件'}</b><span>${r.length+Number(!!core)} / ${RELIC_BUDGET}　${core?'典藏原装占一处':'可自由搭配'}</span></div><div class="relicGrid relicSlots">${buttons.join('')}</div>`;
}
function cabinet(c,v,t){
 const rows=RELIC_KEYS.map(key=>{
  const part=RELICS[key],owner=relicOwner(c,key),ready=part.earned(c);
  const status=owner?(v===owner?'本舰':'他舰'):ready?'可装':'';
  const tag=ready?`<i>${status}</i>`:lock;
  const tip=part.role+' · '+(owner?'在「'+owner.name+'」上':part.source);
  return `<button type="button" ${act('relic:pick:'+key)} ${hint(tip)} class="relicTile ${ready?'':'relicAwait'}" aria-pressed="${t?.key===key}">
    ${sigil(key)}<span><b>${part.name}</b><small>${part.role}</small></span>${tag}</button>`;
 });
 return `<div class="relicHeading"><b>商会珍藏</b><span>${RELIC_KEYS.filter(k=>RELICS[k].earned(c)).length} / ${RELIC_KEYS.length}　每件仅有一份</span></div><div class="relicGrid">${rows.join('')}</div>`;
}
function detail(a,v,t,core){
 if(!t){
  const note=receipts.get(a);
  if(note?.ship===v&&note.plan===a.plan)return `<p class="relicHelp" role="status">${ico('check',18)} ${esc(note.text)}</p>`;
  return `<p class="relicHelp">点选珍藏在实舰上试装。未入藏的也能预览，确认后才会更换。</p>`;
 }
 const back=btn('relic:reset','收起','sml ghost');
 if(t.core)return `<div class="relicInfo"><div class="relicHeading"><b>${esc(core.name)} · 原装</b>${back}</div>
  <p>${esc(core.action)}　${esc(core.text)}</p><small>随船入籍，占用一处位置，不可拆卸。</small></div>`;
 const c=a.c,q=choice(a,v,t),p=RELICS[t.key],b=BONDS[p.bond];
 if(!q?.preview)return `<div class="relicInfo">${esc(q?.error)} ${back}</div>`;
 const own=!q.key,locked=!p.earned(c);
 const where=q.donor?'在「'+esc(q.donor.name)+'」上':locked?'取得方式　'+esc(p.source):'';
 const action=own?'拆回':q.donor?q.replace?'移交并替换':'移交本舰':q.replace?'更换配件':'装上本舰';
 const inspect=a.anchor?.relicCamera?btn('relic:zoom',t.close?'看全舰':'看细部','sml'):'';
 const commit=q.error?'':btn('relic:apply:'+t.key+(t.replace?':'+t.replace:''),action,'primary sml');
 const extra=b?`<p>${esc(b.text)} ${esc(b.hint)}</p>`:'';
 return `<section class="relicInfo">
  <div class="relicHeading"><b>${p.name}</b><span>${own?'已装本舰':locked?'图鉴预览':'试装中 · 尚未更换'}</span></div>
  <p>${p.effect}</p>
  ${cooperation(c,q)}
  ${where?`<small class="relicWhere">${where}</small>`:''}
  ${q.error&&!locked?`<small class="relicWarn">${esc(q.error)}</small>`:''}
  <div class="relicActions">${back}${inspect}${commit}</div>
  <details><summary data-act="relic:explain">${b?'战场协作与':'用途与'}${own?'拆回':'试装'}变化</summary>
    ${extra}<p>${esc(p.use)}</p>${changes(v,q.preview)}
    ${!locked?`<small>来历　${esc(p.source)}</small>`:''}
  </details>
 </section>`;
}
export function relicRoom(a,v){
 if(!v)return '';
 const core=integralPart(v),t=selected(a,v);
 return `<section class="relicRoom" aria-label="珍藏配件">${slots(v,t,core)}${cabinet(a.c,v,t)}${detail(a,v,t,core)}</section>`;
}
function resetView(a){
 const t=trials.get(a);
 if(t?.close){a.anchor.reset();t.close=false}
 trials.delete(a);
}
function confirmFit(a,v,t,q){
 if(q.error)return a.say(q.error,true);
 const c=a.c,name=RELICS[t.key].name;
 const dest='「'+esc(v.name)+'」',source=q.donor?'从「'+esc(q.donor.name)+'」移交':'从藏柜取出';
 const lead=q.key?source+'「'+name+'」，装上'+dest+'。':'从'+dest+'拆回「'+name+'」，可再装到其他船。';
 const ret=q.key&&q.replace?'「'+RELICS[q.replace].name+'」将回到藏柜。':'';
 const other=q.donor?`<p class="dialogText">移交舰　${esc(q.donor.name)}</p>${changes(q.donor,q.other)}`:'';
 const label=q.key?q.donor?'确认移交':q.replace?'确认更换':'确认装上':'确认拆回';
 const body=`<div class="relicConfirm"><p class="dialogText">${lead}${ret}</p>${cooperation(c,q,true)}${changes(v,q.preview)}${other}<small>靠港可免费拆装。常规配装方案不受影响。</small></div>`;
 a.confirm(label+' · '+name,body,()=>{
  if(a.c!==c||a.page!=='dock'||a.tab.dock!=='relics'||a.focus!==v.id||selected(a,v)!==t)return a.say('所选舰船有变，请重新试装',true);
  a.run(current=>changeRelic(current,v.id,q.key,q.replace,q.seal),'',()=>{
   resetView(a);
   const text=q.key?'本舰已装上「'+name+'」。'+(q.replace?'换下的配件已回到藏柜。':'可在上方查看或拆回。'):'「'+name+'」已拆回，其他舰船也能使用。';
   receipts.set(a,{ship:v,plan:a.plan,text});
   a.render();
  });
 },label);
}
export function relicAction(a,verb,key,replace=''){
 if(!a.c||a.page!=='dock'||a.tab.dock!=='relics')return;
 const v=ship(a.c,a.focus);if(!v)return;
 const current=selected(a,v);
 if(verb==='explain'){
  const info=a.screen?.querySelector('.relicInfo');
  if(info)requestAnimationFrame(()=>{if(info.isConnected)info.scrollIntoView({block:'nearest'})});
  return;
 }
 if(verb==='reset')resetView(a);
 else if(verb==='core'&&integralPart(v)){
  resetView(a);trials.set(a,{ship:v,plan:a.plan,before:serial(v),core:true});
 }else if(verb==='zoom'&&a.anchor?.relicCamera&&current&&!current.core){
  current.close=!current.close;
  a.anchor.reset();
  if(current.close){a.anchor.yaw=1.304;a.anchor.pitch=.278}
 }else if((verb==='pick'||verb==='swap')&&Object.hasOwn(RELICS,key)){
  const r=v.relics||[],full=!r.includes(key)&&r.length===relicSlots(v);
  if(verb==='swap'&&(!full||!r.includes(replace)||current?.key!==key))return;
  const close=!!current?.close;
  trials.set(a,{ship:v,plan:a.plan,before:serial(v),key,replace:full?(verb==='swap'?replace:r[0]):'',close});
 }else if(verb==='apply'&&current&&current.key===key&&current.replace===replace){
  return confirmFit(a,v,current,choice(a,v,current));
 }else return;
 receipts.delete(a);
 a.render();
}
