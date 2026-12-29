import {esc,clamp,comma,percent,pad,sum} from '../math.js';
import {HULLS,TYPES,stats} from '../game/hulls.js';
import {TRAITS,SOURCES} from '../game/registry.js';
import {GOODS,ITEMS,PORTS,nameOf} from '../game/atlas.js';

const paths={
 lighthouse:'M3 21h18M8 21l1.5-11M14.5 10 16 21M8 10h8M9 10V6l3-3 3 3v4M9 6h6m-9 1L2 5m4 5-4 2m16-5 4-2m-4 5 4 2M9 16l6-3',
 ship:'M2 15l3 4h14l3-4-9 2zM12 2v12M11 3C6 5 4 9 4 13l7-1M14 4l6 9-6-1M3 22q3-2 6 0 3-2 6 0 3-2 6 0',
 fleet:'M3 4l5-2v9l-5 1zM2 15l6-2 6 1-2 3H4zM12 6l5-3v9l-4-1zM15 14l7-1-2 4h-5M2 21q4-2 8 0 4-2 8 0l4-1',
 battle:'M4 2h3l13 16-2 2L2 5V2zM12 15l5-5M15 11l6-6V2h-4l-5 6M9 14l-5 5 2 2 5-5M5 11l7 7M17 15l5 7m-20 0 3-3',
 story:'M4 4q6-2 8 2 3-4 9-2v15q-5-2-9 2-3-4-9-2V4zm8 2v15M6 8l3 1m-3 3 3 1m6-4 3-1m-3 5 3-1',
 chart:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8-14v17M4 14l4-4 4 4 6-4m-2-2 4 4',
 home:'M3 13a9 9 0 1 0 18 0M12 3v18m-5-9h10M12 7a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM2 16l1-4 4 3m10 0 4-3 1 4',
 market:'M3 9h18l-3-6H6zM4 9v10M20 9v10M2 21h20M9 19v-6h6v6M9 3L7 9m8-6 2 6',
 trade:'M3 7h17l-5-5m5 15H3l5 5M20 7l-5 5M3 17l5-5',
 trade2:'M4 17l4-6 5 3 7-10m-6 0h6v6M3 3v18h18',
 warehouse:'M2 20V8l10-6 10 6v12zm4 0V10h12v10M6 13h12m-12 3h12',
 workshop:'M2 21V10l6 4V9l6 4 2-10h3l3 18zM6 17h2m4 0h2m4 0h2',
 route:'M3 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M15 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0M3 6l6-3-1 6m12 5-5 6h6',
 gavel:'M5 7l6-5 7 8-6 5zM7 5l7 8M2 10l7-6m1 13 9-8M15 13l7 7-2 2-8-7M2 22h11l-2-3H4z',
 book:'M6 2h14v17H6a2 2 0 1 0 0 4h14M4 21V5q0-3 2-3m6 3v8l3-2 3 2V5M8 2v16',
 credits:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 6l5 6-5 6-5-6z',
 steel:'M2 16l5-8 10-3 5 8-9 5zM7 8l6 10M2 16v3l11 2 9-5v-3M13 21v-3',
 cores:'M12 2l9 5v10l-9 5-9-5V7zm0 5 4 5-4 5-4-5zM3 7l5 4m8 0 5-4M12 17v5',
 renown:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
 lore:'M4 15l3-7 13-6-5 14-6 2-5-3zm8-4A1.4 1.4 0 1 0 12.01 11L2 22',
 gear:'M10 2h4l.7 3 2 .8 2.6-1.6 2.1 3-2 2.6.6 2.1 2.3 1.9-1.2 3.5-3.3-.1-1.6 1.6-.4 3h-7l-.7-3-2.2-1.5-3.2.1-1-3.3 2.6-2.3.6-1.6-1.7-3L5 4l2.6 2 2-.9zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
 save:'M4 2h13l4 4v16H3V2zm3 1v6h10V3M7 22v-9h10v9',
 left:'M14 4l-8 8 8 8M6 12h15',right:'M10 4l8 8-8 8m8-8H3',next:'M9 4l8 8-8 8',prev:'M15 4l-8 8 8 8',x:'M5 5l14 14M19 5L5 19',
 up:'M4 14l8-8 8 8m-8-7v15',down:'M4 10l8 8 8-8m-8 8V2',plus:'M4 12h16m-8-8v16',minus:'M4 12h16',
 sound:'M2 9h5l6-5v16l-6-5H2zM16 8q5 4 0 8m3-11q7 7 0 14',silent:'M2 9h5l6-5v16l-6-5H2zM16 9l6 6m0-6-6 6',
 info:'M12 2a10 10 0 1 0 .1 0zM9 8q.2-3 3-3c4 .2 5 5 .9 6.6l-.9 2m0 3.4v.8',
 clock:'M12 2a10 10 0 1 0 .1 0zM12 5v7l4 3',check:'M3 13l6 6L21 5',
 cargo:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7 5l10 5',
 compass:'M12 3a9 9 0 1 1-.1 0zm4 5-2 6-6 2 2-6zM12 1v3m0 16v3M1 12h3m16 0h3',
 target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0m8-11v7m11 4h-7m-4 11v-7M1 12h7',
 person:'M12 2a4 4 0 1 0 .1 0zM4 21v-4a8 6 0 0 1 16 0v4z',
 play:'M7 4l13 8-13 8z',pause:'M8 4v16m8-16v16',fast:'M3 6l9 6-9 6zM13 6l9 6-9 6z',
 pen:'M3 21l1-6L17 2l5 5L9 20zM14 5l5 5M4 15l5 5',power:'M12 2v10m-5-7a9 9 0 1 0 10 0',
 repair:'M21 5a6 6 0 0 1-7 8L6 21q-3 2-4-3l9-8a6 6 0 0 1 8-7l-5 4 3 3z',
 photo:'M3 7h5l2-3h4l2 3h5v13H3zM12 10a3.7 3.7 0 1 0 .01 0Z',
 eye:'M1 12Q12-4 23 12 12 28 1 12ZM12 8a4 4 0 1 0 .01 0Z',
 smoke:'M4 20a3 3 0 1 1 0-6h1a4 4 0 1 1 7-4 5 5 0 0 1 8 5q4 5-2 5zM6 3h9q5 1 3 3',
 hull:'M12 2l9 3v6q-1 7-9 11-8-4-9-11V5zM8 12h8m-4-4v8',
 mail:'M2 5h20v14H2zM2 5l10 8L22 5M2 19l7-8m6 0 7 8',
 wind:'M2 9h11q6-1 4-5c-3-4-6 0-5 2M5 12h14q5 0 2 5M2 15h8q6 0 4 5-3 3-5-1',
 rifle:'M12 14a4 4 0 1 0 .1 0zM5 12a3 3 0 1 0 .1 0zM19 12a3 3 0 1 0 .1 0zM12 3a4 4 0 1 0 .1 0z',
 chain:'M5 10L3 12a6 6 0 0 0 9 8l4-5m3-1 2-2a6 6 0 0 0-9-8L8 9m-1 8 10-10',
 hot:'M12 2Q20 10 20 15a8 8 0 0 1-16 0l3-6 2 3zM12 12q-7 9 0 10 7-1 0-10z',
 solid:'M12 4a8 8 0 1 0 .01 0M7 11q1-4 5-4',
 flag:'M5 22V2m0 3c5-7 9 5 16-1v10c-4 4-9-7-16 0',
 shield:'M12 2L3 5v7q1 7 9 10 8-3 9-10V5zM8 12l3 3 5-6',
 glass:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 7 7',
 mapPin:'M12 2a8 8 0 0 0-8 8q0 6 8 12 8-6 8-12a8 8 0 0 0-8-8zm0 5a3 3 0 1 0 .1 0z',
 formation:'M3 5h5l-2.5 4zM9 10h6l-3 5zM16 15h5l-2.5 4z',
 quest:'M7 4h10M4 4v17h16V4h-3M8 2h8v5H8zm0 10 3 3 5-5',
 restart:'M2 4v7h7M3 11a9 9 0 1 1 1 6',
 more:'M5 12h.1m7 0h.1m7 0h.1',download:'M12 2v14m-6-6 6 6 6-6M3 16v5h18v-5',upload:'M12 16V2m-6 6 6-6 6 6M3 16v5h18v-5',
 trash:'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 list:'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
 rhythm:'M4 12h2l3-7 5 14 3-7h3',
 bolt:'M12 2l-8 12h7l-1 8 10-13h-8z',
};
export const ico=(name,w=21)=>`<svg class="ico" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.68" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.compass}"/></svg>`;
export const emblem=w=>`<img src="assets/emblem.svg" width="${w}" height="${w}" class="crest" alt="">`;
export const act=a=>`data-act="${esc(a)}"`;
export const hint=s=>s?' data-tip="'+esc(s)+'"':'';
export const btn=(a,label,kind='',tip='',disabled=false,extra='')=>`<button type="button" ${act(a)} class="btn ${kind}"${hint(tip)} ${disabled?'disabled':''} ${extra}>${label}</button>`;
export const iconBtn=(a,ic,title,extra='',size=22)=>btn(a,ico(ic,size),'iconOnly '+extra,title,false,'aria-label="'+esc(title)+'"');
export const pic=(type,cl='',alt=HULLS[type]?.name)=>`<img src="game/ships/${TYPES.includes(type)?type:'kite'}.webp" alt="${esc(alt)}" draggable="false" class="shipPic ${cl}">`;
export const count=(n,k='credits',tag=false,cls='')=>`<span class="amount ${cls}"${hint(nameOf(k))}>${ico(k,18)}<b>${comma(n)}</b>${tag?' '+nameOf(k):''}</span>`;
export const price=({credits,steel,cores},c={})=>`<span class="bill">${Object.entries({credits,steel,cores}).filter(([k,q])=>q>0).map(([k,q])=>count(q,k,false,c[k]<q?'bad':'')).join('')||'<b>免收费用</b>'}</span>`;
export const gauge=(f,cls='')=>`<span class="gauge ${cls}"><i style="width:${clamp(f)*100}%"></i></span>`;
export const keycap=(key)=>`<kbd>${key}</kbd>`;
export const flag=(s,kind='')=>`<span class="tag ${kind}">${s}</span>`;
export const num=n=>comma(Math.round(n));
export const money=v=>`<b class="${v>=0?'good':'bad'}">${v>0?'+':''}${num(v)}</b>`;
export const signNum=v=>(v>0?'+':'')+num(v);
export const empty=(txt,ic='compass')=>`<div class="empty">${ico(ic,36)}<p>${txt}</p></div>`;
export const options=(list,key)=>list.map(([v,text])=>`<option value="${esc(v)}" ${String(v)===String(key)?'selected':''}>${esc(text)}</option>`).join('');
export const select=(act,list,key,cls='')=>`<select data-change="${act}" class="${cls}">${options(list,key)}</select>`;
export const tabs=(prefix,list,key)=>`<div class="tabs">${list.map(([k,v])=>btn(prefix+':'+k,v,k===key?'current':'')).join('')}</div>`;
export const itemName=k=>GOODS[k]?.name||'—';
export const row=(left,right,cl='')=>`<div class="row ${cl}"><span>${left}</span><span>${right}</span></div>`;
export const ribbon=(title,ic='compass',tag='')=>`<div class="ribbon">${ico(ic,19)}${title}<i></i>${tag}</div>`;
export const stat=(name,val,tip='')=>`<div class="stat" ${hint(tip)}><small>${name}</small><strong>${val}</strong></div>`;
export function applyArt(key,pos='center'){
 return 'background-image:url(assets/'+key+'.png);background-position:'+pos;
}
export const portName=id=>PORTS[id]?.name||'外海';
export const bn=(name,ic,w=20)=>ico(ic,w)+name;
export const pad2=n=>String(n).padStart(2,'0');
export function portSelect(id,a,all=true,exclude=-1){
 return select(a,PORTS.filter(p=>p.id!==exclude).map(p=>[p.id,p.name]),id);
}
export const badge=(i,size=50)=>`<div style="background-image:url(assets/cast.png);--slot-x:${i%2?100:0}%;--slot-y:${i>1?100:0}%;--dim:${size}px" class="portrait"></div>`;
export const closeX=(a='back')=>iconBtn(a,'x','返回 · Esc','closeX');
export const sideHead=(ic,name,extra='')=>`<div class="blockTitle">${ico(ic,23)}<h3>${name}</h3>${extra}</div>`;
export const sep=()=>'<div class="divider"><i></i></div>';
export const buttonLine=items=>`<div class="actions">${items.join('')}</div>`;
export const hotkeys=(map)=>Object.entries(map).map(([key,text])=>`<label class="hotkey">${keycap(key)}${text}</label>`).join('');
