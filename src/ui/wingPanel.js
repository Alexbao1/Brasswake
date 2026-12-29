import {btn,ico} from './kit.js';
import {addressees} from '../sim/officers.js';

const tactics={strike:'进攻',guard:'护航',rear:'后卫',focus:'集火'};
const layouts={
 wake:['纵列','M15 2h4v6h-4zM15 10h4v6h-4zM15 18h4v6h-4z'],
 abreast:['横阵','M3 10h4v7H3zM15 10h4v7h-4zM27 10h4v7h-4z'],
 wedge:['楔阵','M15 2h4v7h-4zM5 14h4v7H5zM25 14h4v7h-4z']
};
export const wingFormName=form=>layouts[form||'wedge']?.[0]||'分阵';

// Count received orders only. A new flag can replace either pending channel
// independently, and a return to standing orders can mean different tactics.
function channel(ships,form){
 const received=new Set(),waiting=new Set();
 let count=0;
 for(const {watch:p} of ships){
  const next=form?p.pendingForm:p.pending;
  received.add(form?wingFormName(p.formation):tactics[p.tactic]);
  if(next){
   waiting.add(form?wingFormName(next.form):tactics[next.tactic]);
   count++;
  }
 }
 const mixed=form?'分阵':'分令';
 const current=received.size===1?[...received][0]:mixed;
 const goal=waiting.size===1?[...waiting][0]:mixed;
 return '<span>'+current+(count?'<em> → '+goal+' · '+count+' 待收</em>':'')+'</span>';
}
export function wingReading(ships){
 return '<b>僚舰 '+ships.length+'</b>'+channel(ships,false)+channel(ships,true);
}

const send=(action,text,tip,attrs='')=>btn('b:wing:'+action,text,'',tip,false,attrs);
function controls(ships,leaving,open){
 const retreat=leaving?send('cancel','取消撤退','收回撤退令，继续战斗'):
  send('retreat','撤退','全队收拢，旗舰驶离交火区。可接舵或取消撤退');
 if(!ships.length)return retreat;
 return `<div class="wingReading">${wingReading(ships)}</div>
 <div class="wingKeys">
 ${send('strike',ico('battle',17)+'进攻','僚舰主动截击，旗舰仍由你掌舵')}
 ${send('guard',ico('shield',17)+'护航','跟随旗舰，拦截近敌')}
 ${send('form','布阵'+ico('down',14),'选择僚舰阵型','aria-controls="wingForms" aria-expanded="'+open+'"')}
 ${send('resume','按常令','各船恢复出港时的战术')}${retreat}
 </div><div id="wingForms" ${open?'':'hidden'}>
 ${Object.entries(layouts).map(([key,[name,path]])=>send(key,
  '<svg viewBox="0 0 34 26" width="30" height="23" aria-hidden="true"><path fill="currentColor" d="'+path+'"/></svg>'+name,
  '传令改为'+name)).join('')}
 </div>`;
}
export function wingPanel(d){
 const {w}=d;
 if(!(w.rules>=11&&w.officers))return '';
 const ships=addressees(w),leaving=!!w.withdrawal;
 return `<div class="wingPanel" role="group" aria-label="舰队战术" data-wing="${!!ships.length}" data-leaving="${leaving}" ${d.toolMenu||d.tools?.active?'hidden':''}>${controls(ships,leaving,!!d.wingForms)}</div>`;
}
export function updateWing(d,root){
 const panel=root.querySelector('.wingPanel');
 if(!panel)return;
 const hidden=!!(d.toolMenu||d.tools?.active);
 if(panel.hidden!==hidden)panel.hidden=hidden;
 if(hidden)return;
 const ships=addressees(d.w),wing=!!ships.length,leaving=!!d.w.withdrawal,open=!!d.wingForms;
 if(panel.dataset.wing!==String(wing)||panel.dataset.leaving!==String(leaving)){
  panel.dataset.wing=String(wing);panel.dataset.leaving=String(leaving);
  panel.innerHTML=controls(ships,leaving,open);
 }
 if(!wing)return;
 const forms=panel.querySelector('#wingForms');
 if(forms.hidden===open){
  forms.hidden=!open;
  panel.querySelector('[aria-controls="wingForms"]').setAttribute('aria-expanded',String(open));
 }
 const line=panel.querySelector('.wingReading'),html=wingReading(ships);
 if(line.innerHTML!==html)line.innerHTML=html;
}
