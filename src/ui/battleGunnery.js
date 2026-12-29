import {esc} from '../math.js';
import {gunSight} from '../sim/guns.js';
import {hint} from './kit.js';

const names={port:'左舷',star:'右舷',bow:'艏炮',mortar:'臼炮',rocket:'火箭'};
const results={hit:'命中',ally:'误中友船',other:'击中别舰',short:'偏近',long:'偏远',left:'偏左',right:'偏右',
 rock:'撞礁',wreck:'被残骸挡住',glance:'被弹开',water:'落水',unseen:'未确认',air:'在途'};

// Do not read hit points, a ship name, or even the target's present state.
// Only an observation recorded when the projectile actually arrived counts.
export function fallReport(u,time){
 const groups=u?.fireControl?.groups;
 if(!groups)return null;
 const cards=[];
 for(const g of groups){
  let count=0,last=-Infinity;
  const tally={};
  for(const r of g.rounds){
   if(time<r.fired)continue;
   const settled=time>=r.at;
   const tag=settled?r.result:'air';
   last=Math.max(last,settled?r.at:r.fired);
   tally[tag]=(tally[tag]||0)+1;count++;
  }
  if(!count||time-last>6)continue;
  const name=names[g.slot],hits=tally.hit||0;
  const detail=Object.entries(tally).map(([k,n])=>results[k]+' '+n).join(' · ');
  // An obscured hit is not a confirmed miss. Keep the remaining rounds
  // unknown even if this enemy becomes visible again during the readout.
  const label=hits?(tally.unseen||tally.air?'已确认命中 '+hits:'命中 '+hits+'/'+count):
   tally.air?count===tally.air?count+' 发在途':'在途 '+tally.air+'/'+count:
   tally.unseen?'弹着未确认':tally.ally?'误中友船':tally.other?'击中别舰':tally.glance?'被弹开':'未命中';
  const miss=Object.keys(tally).filter(k=>!['hit','air','unseen','ally','other','glance'].includes(k))
   .sort((a,b)=>tally[b]-tally[a])[0];
  const note=tally.ally&&label!=='误中友船'?'误中友船':hits&&tally.air?'在途 '+tally.air:
   hits&&tally.unseen?'未确认 '+tally.unseen:hits&&tally.other?'击中别舰 '+tally.other:
   miss?results[miss]+' '+tally[miss]:'';
  cards.push({name,slot:g.slot,last,label,note,detail,warning:!!tally.ally,hits,count});
 }
 if(!cards.length)return null;
 cards.sort((a,b)=>b.last-a.last);
 const first=cards.find(e=>e.warning&&cards[0].last-e.last<=1.2)||cards[0];
 const both=cards.find(e=>e!==first&&first.last-e.last<=1.2&&
  (first.slot==='port'&&e.slot==='star'||first.slot==='star'&&e.slot==='port'));
 const pair=both&&!first.warning&&!both.warning;
 const text=first.name+' '+first.label+(pair?' · '+both.name+' '+both.label:first.note?' · '+first.note:'');
 return {text,warning:first.warning,detail:cards.map(c=>c.name+' '+c.count+' 发 · '+c.detail).join('\n'),last:first.last};
}

export function rangingLine(w,u,t,time=w.time){
 const report=fallReport(u,time);
 if(report)return report;
 if(w.rules<10||!t)return null;
 const aim=gunSight(w,u,t);
 if(!aim)return null;
 const lag=aim.flight.toFixed(1)+' 秒';
 const advance=Math.round(aim.advance);
 const reason=aim.turn?'大幅转舵，弹着更散':aim.weather?'风浪加大了散布':advance>1?'已按当前航速预瞄':'目标近乎不动';
 return {text:'弹道 '+lag+' · '+(aim.turn?'转舵中':aim.weather?'大风偏散':advance>1?'提前 '+advance+' 米':'直瞄'),
  detail:reason+'。菱形指向预计截击点，虚线表示左右误差的参考宽度。炮弹出膛后不再追踪。\n横向随机误差约 '+aim.deviation.toFixed(1)+' 米，炮术训练可收窄误差。各炮瞄向目标船身的不同部位。'};
}
export function rangingHTML(w,u,t,time){
 const line=rangingLine(w,u,t,time);
 return line?`<div class="fallReport${line.warning?' bad':''}" ${hint(line.detail)}>${esc(line.text)}</div>`:'';
}
