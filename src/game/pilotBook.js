// A bounded log, one endorsement per harbour, no repeat cash or stats.
import {berths} from './archipelago.js';
import {group,stamp} from './company.js';

export function deliveryBook(c){
 return c.cruise?.deliveries||{trips:0,metres:0,hand:0,paid:0,clear:0,berths:0,ports:{}};
}
export function logPassage(c,grade,bonus){
 const book=c.cruise.deliveries=deliveryBook(c),port=c.at;
 const ship=group(c)[0];
 book.trips++;book.metres+=grade.metres;book.hand+=grade.handMetres;book.paid+=bonus;
 if(grade.clean)book.clear++;
 if(grade.tied)book.berths++;
 if(!grade.tied||!grade.clean||!grade.cargo)return '';
 const first=!book.ports[port];
 const note=book.ports[port]??={day:c.day,flag:ship.id,name:ship.name,count:0,offset:grade.offset};
 note.count++;
 note.offset=Math.min(note.offset,grade.offset);
 const size=Object.keys(book.ports).length;
 if(!ship.awards.includes('稳舵')){
  ship.awards.push('稳舵');
  stamp(c,ship,'获颁「稳舵」 · '+berths[port].name+'首次无碰撞载货带缆');
 }
 if(!first)return '';
 stamp(c,ship,'港务签章 · '+berths[port].name+'　'+size+' / '+berths.length);
 return size===berths.length?'八港签章已集齐':'新签章 · '+berths[port].name+'　'+size+' / '+berths.length;
}
export const lengthText=m=>m<1000?m+' 米':(m/1000).toFixed(1)+' 千米';
export function gradeText(g){
 const control=g.handMetres?'手航 '+lengthText(g.handMetres)+(g.manual?'（'+g.manual+'%）':''):'全程领航';
 return [g.tied?'双缆靠泊':'外锚地接驳',g.clean?'全程无碰撞':'擦碰 '+g.impacts+' 次',control].join(' · ');
}
export function checkBook(b){
 if(b==null)return true;
 const good=v=>Number.isSafeInteger(v)&&v>=0;
 if(!['trips','metres','hand','paid','clear','berths'].every(k=>good(b[k]))||
    b.hand>b.metres||b.clear>b.trips||b.berths>b.trips||!b.ports||typeof b.ports!=='object'||Array.isArray(b.ports))return false;
 let count=0;
 for(const [id,r] of Object.entries(b.ports)){
  if(!good(+id)||+id>=berths.length||String(+id)!==id||!r||!good(r.day)||!good(r.flag)||
     typeof r.name!=='string'||!good(r.count)||r.count<1||!Number.isFinite(r.offset)||r.offset<0||r.offset>40)return false;
  count+=r.count;
 }
 return count<=b.clear&&count<=b.berths;
}
