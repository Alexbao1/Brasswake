import {typeName} from '../game/shipNames.js';
import {tuning} from '../game/keel.js';
import {hasSection} from '../view/keelSection.js';
import {inspecting} from '../view/inspection.js';
import {btn} from './kit.js';

export function sectionControl(a,v){
 if(!hasSection(v))return '';
 const on=inspecting(a,v);
 return btn('hullSection',on?'看全船':'龙骨剖面','sml '+(on?'active':''),'沿当前视角剖开近舷，查看水下龙骨和肋骨。',false,'aria-pressed="'+!!on+'"');
}
export function sectionLegend(a,v){
 if(!inspecting(a,v))return '';
 const note={1:'龙骨短而浅，便于转向',2:'舱底加深，基础货舱多 6 箱',4:'龙骨包铁，舷侧加固'}[v.keel?.tune];
 return `<div class="sectionLegend">${tuning(v).name}　·　${note||'龙骨沿舱底纵贯首尾，肋骨撑起两舷'}</div>`;
}
export function previewWindow(a,v,small=false){
 return `<div data-starter-view data-type="${v.type}" data-scale="${small?'sail':'fleet'}" data-section="${inspecting(a,v)?'on':'off'}" class="interactive" role="img" aria-label="${typeName(v)}，拖动旋转，滚轮缩放，双击复位"></div>
 <div class="previewControls"><span data-metric-rule>10 米</span><span>拖动旋转　滚轮缩放　双击复位</span>${sectionControl(a,v)}</div>
 ${sectionLegend(a,v)}`;
}
