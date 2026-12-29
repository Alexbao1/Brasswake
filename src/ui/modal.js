import {esc,clamp,comma,percent,timer,sum} from '../math.js';
import {HULLS,TYPES} from '../game/hulls.js';
import {ico,btn,iconBtn,emblem,pic,keycap,act,hint,flag,count,bn,hotkeys,ribbon,gauge,stat,row,price,portName,money,pad2,tabs,select,empty,sideHead,applyArt,badge,closeX} from './kit.js';
import {desktop,preferences,slots,slotName,summary} from './archive.js';
import {journeyCard,saleCard,receiptCard} from './journey.js';
import {watchViews} from './officers.js';
import {likenessOf} from './marinerArt.js';
import {likeness} from './portraits.js';
import {captainOf} from '../game/captains.js';
import {BONDS} from '../game/bonds.js';
import {debriefPanel} from './debrief.js';
import {handbook} from './handbook.js';
import {waitCard,portInfo,services} from './harbor.js';
import {passageCard} from './chart.js';
import {materialsCard,welcomeCard} from './dock.js';

const dynamic=(label,content)=>`<div class="settingRow">${label}${content}</div>`;
export function optionsMenu(a){
 const o=a.options;
 const toggle=(key,label)=>btn('toggle:'+key,(o[key]?ico('check',17):ico('x',17))+label,o[key]?'aqua':'');
 const adjust=(key,label,min=0,max=1)=>dynamic(label,`<div class="hflex gap"><input type="range" data-input="opts:${key}" min="${min}" max="${max}" value="${Number(o[key])}" step="0.01"
  aria-label="${label}" aria-valuetext="${percent(o[key])}" style="--low:${min};--high:${max};--setting:${Number(o[key])}"><span id="num-${key}">${percent(o[key])}</span></div>`);
 return `<h2>设置</h2>
 <div class="scroll" data-scroll="settings">
 ${dynamic('远航','<div class="actions">'+toggle('autoCruise','直航自动加速')+toggle('shorterSea','远海缩距')+'</div>')}
 ${ribbon('画面','eye')}
 ${dynamic('海面与模型细节',select('quality',[[0,'轻量　·　关闭反射与后期'],[1,'均衡　·　低分辨率反射'],[2,'精细　·　推荐'],[3,'极致　·　高分辨率反射']],o.quality))}
 ${adjust('sensitivity','镜头灵敏度',.35,2)}
 ${dynamic('驾驶台、船首和望远镜',`<div class="actions">${toggle('invertLookX','反转左右拖动')+toggle('invertLookY','反转上下拖动')}</div>`)}
 <div class="actions stretch">${toggle('shake','炮击震动')+toggle('reduced','减少过渡动画')+btn('fullscreen',bn(document.fullscreenElement?'退出全屏':'进入全屏','expand',18))}</div>
 ${ribbon('声音','sound',btn('sound',o.mute?'取消静音':'静音','sml '+(o.mute?'active':'')))}
 ${adjust('music','背景音乐')+adjust('sfx','火炮、船号和操作声')+adjust('ambience','海风、海鸥和港口声')}
  ${ribbon('战场','battle',toggle('fullHUD','完整操控栏'))}
 <div class="actions stretch">${toggle('arc','默认射界')+toggle('showNames','舰名')+toggle('tips','战术提示')+toggle('slow','慢速开局')}</div>
 <p class="sub mt">精简模式按 Shift+O 展开舰令。手动与委任在港内的「旗舰与船长」另行切换。</p>
 </div>
 <div class="actions">${btn('defaultOptions','恢复默认','ghost')+btn('back','完成','primary')}</div>`;
}
function pauseScreen(a){
 const battle=a.d,career=!!a.c,sortie=!!a.c?.battle;
 return `<div class="pauseMenu stack gap">
  ${emblem(68)}
  <h2>${battle?'指挥室':career?esc(a.c.company):'航海菜单'}</h2>
  <p class="sub">${battle?esc(battle.w.name)+'　·　'+timer(battle.w.time):career?'第 '+a.c.day+' 天　·　'+(a.nav?'断瓷海':portName(a.c.at)):'BRASSWAKE'}</p>
  ${btn('back',bn('继续','play'),'wide primary')}
  ${career?btn('archive',bn('航海档案','book'),'wide'):''}
  ${btn('guide',bn('船长手册','info'),'wide')+btn('options',bn('设置','gear'),'wide')}
  ${battle?.w?.bell?btn('restart',bn('重来一遍','restart'),'wide')+btn('bellSkip',bn('跳过序章','left'),'wide'):battle&&!sortie?btn('practiceReport',bn('查看当前战报','chart'),'wide')+btn('restart',bn('重新演练','restart'),'wide')+btn('leavePractice',bn('退出试航','left'),'wide'):''}
  ${sortie?btn('retreat',bn(battle?.w.rules>=6?battle.w.withdrawal?'取消撤离':'下令撤离':'撤出战斗','flag'),'wide danger'):''}
  ${!battle||sortie?btn('mainMenu',bn('返回标题','home'),'wide ghost'):''}
  ${desktop?btn('quit',bn('退出游戏','power'),'wide ghost'):''}
 </div>`;
}
function archives(a){
 const c=a.c;
 return `<h2>航海档案</h2>
 <p class="sub mb">自动存档会在操作后更新。手动存档可长期保留，导出的文件可在另一台电脑上读取。</p>
 <div class="scroll" data-scroll="archive">
 ${slots.map(i=>{
  const info=summary(i),valid=info&&!info.corrupt;
  const label=valid?`<div class="hflex gap"><b class="ellipsis">${esc(info.company)}</b>${flag(info.pack?info.done?'已完结':'剧情':'自由',info.pack?'gold':'')}</div>
   <small>${info.previous?'备份 · ':''}第 ${info.day} 天　${esc(info.at)}　·　${info.count} 型　·　${comma(info.credits)} 银铢</small>`:`<span class="faint">${info?'无法读取':'空档'}</span>`;
  return `<div class="saveRow">
   <div class="slotNo">${slotName(i)}</div>
   <div class="slotPic">${valid?pic(info.hull):ico('book',27)}</div>
   <div class="grow">${label}</div>
   <div class="timeStamp">${valid?new Date(info.time).toLocaleString('zh-CN',{hour12:false}):''}</div>
   <div class="slotActions">
   ${i&&c?btn('save:'+i,'存入','sml'):''}
   ${btn('load:'+i,'读档','sml '+(valid?'aqua':''),'',!valid)}
   ${btn('export:'+i,ico('download',18),'sml iconOnly','导出此档',!valid)}
   ${i?btn('delete:'+i,ico('trash',17),'sml ghost iconOnly','删除此档',!info):''}
   </div>
   </div>`
 }).join('')}
 </div>
 <div class="actions archiveBottom">${btn('import',bn('导入档案','upload'))+(c?btn('export:current',bn('导出当前进度','download'),'aqua'):'')+btn('back','返回','primary push')}</div>`;
}
const ally=a=>a.log.filter(l=>!l.team);
const dataRows=(logs,portrait)=>{
 const status={prize:'降旗',safe:'仍在航',disabled:'瘫痪',escaped:'撤出'};
 return logs.map(l=>`<div class="resultGrid resultLine ${l.team?'isEnemy':''}">
  <div class="hflex gap">${portrait?.(l)||pic(l.type)}<span class="battleCrew"><strong class="ellipsis">${esc(l.name)}</strong>
  ${l.officer?`<small>${captainOf(l.officer.captain).name}${l.officer.orders?' · 回旗 '+Number(l.officer.orders):''}</small>`:''}</span></div>
  <div>${flag(status[l.status]||'—',l.status==='safe'?'':'bad')}</div>
  <div>${Math.round(l.end)} / ${Math.round(l.max)}</div><div>${l.shots}</div><div>${l.hits}</div>
  <div>${comma(l.damage)}</div><div>${l.crossed||0}</div><div>${l.casts}</div>
  <div>${Math.round(l.repairs)}</div><div>${l.kills} / ${l.boarded}</div>
  </div>`).join('');
};
function report(a,q,old=false){
 const total=ally(q),isCareer=q.income!=null;
 // The battle id is local to this engagement. Only serial is a fleet registry id.
 const portrait=l=>{
  const unit=!old&&a.d?.w?.ships?.find(u=>!u.team&&u.id===l.id&&u.serial===l.serial&&u.type===l.type);
  const v=unit||(isCareer&&!q.preview&&l.serial>0&&a.c?.ships?.find(s=>s.id===l.serial&&s.type===l.type));
  return Array.isArray(v?.fit)?likeness(v):'';
 };
 return `<div class="reportHead hflex gapLg">${emblem(66)}
  <div><div class="eyebrow">${q.preview?'DRILL':old?'AFTER ACTION REPORT':isCareer?'CAMPAIGN':'DRILL'}　/　${timer(q.time)}</div>
   <h2>${esc(q.name)}　<span class="${q.preview||q.won?'gold':'bad'}">${q.preview?'演练中':q.won?'胜利':'撤退'}</span></h2></div>
  <div class="push"><h3>${esc(q.reason)}</h3></div>
 </div>
 <div class="hflex between reportStrip">
  ${stat('造成伤害',comma(sum(total,v=>v.damage)))+stat('承受伤害',comma(sum(total,v=>v.taken)))+stat('俘获',sum(total,v=>v.boarded)+' 艘')+stat('修复',comma(sum(total,v=>v.repairs)))}
  ${isCareer?stat('银铢',money(q.income))+stat('钢材','+'+q.steel)+stat('机芯','+'+q.cores):''}
 </div>
 <div class="scroll grow" data-scroll="result">
  ${captainOf(q.meeting).key?`<div class="hflex gap tint good mb">${likenessOf(captainOf(q.meeting))}<p>相遇 · ${captainOf(q.meeting).name}　靠港后在船长名册听取「${captainOf(q.meeting).story?.title||'来信'}」。</p></div>`:''}
  ${Array.isArray(q.links)&&q.links.length?`<p class="tint mb">本战协作　${q.links.filter(l=>Object.hasOwn(BONDS,l?.key)).map(l=>BONDS[l.key].name+' × '+(Number(l.count)||0)).join('　')}</p>`:''}
  ${q.reinstate?.length?`<p class="tint good mb">${q.reinstate.map(esc).join('　')}</p>`:''}
  ${q.damages?.length?`<p class="tint mb">拖回修复　${q.damages.map(esc).join('、')}</p>`:''}
  <div class="resultGrid resultLabels">
   <div>舰名</div><div>舰况</div><div>剩余舰体</div><div>发射</div><div>命中</div><div>伤害</div>
   <div ${hint('对敌目标造成多舱贯穿的次数')}>贯穿</div><div>装置</div><div>修复</div><div>击败 / 俘获</div>
  </div>
  ${ribbon('我方舰队','fleet')+dataRows(total,portrait)}
  ${q.preview?'<p class="tint">演练中只列我方记录。交战结束后可对照敌舰。</p>':ribbon('敌舰','battle')+dataRows(q.log.filter(l=>l.team))}
 </div>
 <div class="actions">
  ${q.debrief?.version===1?btn('debrief',bn('战术复盘','chart')):''}
  ${old?btn('back','返回','primary'):q.atSea?
   btn('returnPort:home','领航回'+portName(a.c.at))+btn('returnPort:sea',q.spoils?'回海面打捞':'继续航行','primary'):isCareer?
   btn('returnPort','返回港湾',q.kind==='story'?'':'primary')+btn('returnPort:dock','船坞整备','aqua')+(q.kind==='story'?btn('returnPort:story','继续旧约','primary'):''):
   btn('restart',bn('再来一局','restart'))+btn('leavePractice','结束演练','primary')}
 </div>`;
}
export function modalBody(a){
 const {kind,arg}=a.modal;
 if(Object.hasOwn(watchViews,kind))return watchViews[kind](a,arg);
 switch(kind){
  case 'options':return optionsMenu(a);
  case 'journey':return journeyCard(a);
  case 'firstSale':return saleCard(a,arg);
  case 'receipt':return receiptCard(a);
  case 'guide':return handbook(a,arg);
  case 'archive':return archives(a);
  case 'menu':return pauseScreen(a);
  case 'confirm':return `<h2>${esc(arg.title)}</h2><div class="scroll">${arg.body}</div><div class="actions">${btn('back','返回')+btn('confirm',esc(arg.label||'确定'),arg.danger?'danger':'primary','',!!arg.off)}</div>`;
  case 'materials':return materialsCard(a);
  case 'welcome':return welcomeCard(a,arg);
  case 'rename':return `<h2>更改舰名</h2><p class="sub mb">舰名会记入舰历，舷号保持不变。</p><input type="text" data-input="rename" maxlength="14" value="${esc(a.rename)}" autofocus><div class="actions">${btn('back','取消')+btn('named','登记舰名','primary')}</div>`;
  case 'fund':return `<h2>预留周转金</h2><p class="dialogText">商队和驻港工头不会主动动用预留的钱款。仍可亲自购买材料或出航。</p><div class="hflex gap mt"><input type="number" data-input="fund" min="0" max="9999999" value="${a.fund}"> 银铢</div><div class="actions">${btn('back','取消')+btn('funded','应用','primary')}</div>`;
  case 'wait':return waitCard(a);
  case 'portInfo':return portInfo(a);
  case 'portServices':return services(a);
  case 'arrival':return passageCard(a,arg);
  case 'report':return report(a,arg,false);
  case 'oldReport':return report(a,arg,true);
  case 'debrief':return debriefPanel(arg);
 }
 return '';
}
export function dialog(a){
 const {kind}=a.modal;
 const size=Object.hasOwn(watchViews,kind)||['guide','report','archive','oldReport'].includes(kind)?'large':['rename','menu','fund'].includes(kind)?'narrow':'';
 const disallow=['report','menu'].includes(kind);
 return `<div class="modalBg"><div role="dialog" aria-modal="true" tabindex="-1" class="paper modalCard ${size} modal-${kind}">
 ${disallow?'':`<div class="topClose">${closeX()}</div>`}
 ${modalBody(a)}
 </div></div>`;
}
