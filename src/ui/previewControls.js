import {typeName} from '../game/shipNames.js';
import {tuning} from '../game/keel.js';
import {hasSection} from '../view/keelSection.js';
import {inspecting} from '../view/inspection.js';
import {btn} from './kit.js';

export function sectionControl(a,v){
 if(!hasSection(v))return '';
 const on=inspecting(a,v);
 return btn('hullSection',on?'看全船':'龙骨剖面','sml '+(on?'active':''),'',false,'aria-pressed="'+!!on+'"');
}
export function sectionLegend(a,v){
 if(!inspecting(a,v))return '';
 const note={1:'短浅龙骨',2:'基础货舱 +6 箱',4:'包铁龙骨'}[v.keel?.tune];
 return `<div class="sectionLegend">${tuning(v).name}${note?' · '+note:''}</div>`;
}
export function previewWindow(a,v,small=false){
 return `<div data-starter-view data-type="${v.type}" data-scale="${small?'sail':'fleet'}" data-section="${inspecting(a,v)?'on':'off'}" class="interactive" role="img" aria-label="${typeName(v)} · 实舰"></div>
 <div class="previewControls"><span data-metric-rule>10 米</span>${sectionControl(a,v)}</div>
 ${sectionLegend(a,v)}`;
}
