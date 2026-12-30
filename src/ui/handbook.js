import {btn,emblem,keycap,ribbon} from './kit.js';
import {hasEmber} from './bayBook.js';

const section=(title,icon,bindings)=>`<article>${ribbon(title,icon)}
 <div class="manualKeys">${Object.entries(bindings).map(([key,label])=>
  `<div>${keycap(key)}<span>${label}</span></div>`).join('')}</div></article>`;
const instrument=a=>hasEmber(a)?'烬镜':'六分仪';
const scenes={helm:'操船',look:'视角与甲板',plot:'测位与海图',land:'港口与剧情',fight:'海战'};
const bindings={
 helm:a=>section('操船','ship',{
  'Z':'起锚 / 抛锚 / 待命','W / S / X':'加挡 / 减挡 / 停车','A / D　← / →':'左舵 / 右舵',
  'B':'保向',', / .':'航向 ±1°','Shift + , / .':'航向 ±5°','K':'迎风换舷','P':'帆装与动力',
  '1 / 2':'左车 − / ＋','3 / 4':'右车 − / ＋','Shift + A / D':'左移 / 右移','空格':'暂停 / 继续'
 })+section('航行','compass',{
  'F':'互动 / 接战','H':'观察 / 接战','J':'精靠引航','U':'放艇 / 收缆','Shift + U':'艏向拖离','I':'鸣笛',
  'G':'旗舰舰技','Shift + G':'领航','Shift + Q':'齐射瞄准','Tab':'舰队','C':'舰队指令 / 落旗','R':instrument(a)
 }),
 look:()=>section('视角','eye',{
  '左键 / 中键拖动':'环视','双击':'回正','滚轮':'远近','V':'切换视角','Q / E':'左看 / 右看','↑ / ↓':'抬头 / 低头',
  'Y':'雨雾','F9':'隐藏界面','O':'望远镜','镜内滚轮':'倍率','N':'手记','L':'任务'
 })+section('甲板','ship',{
  'Shift + V':'离舵','WASD':'移动','Shift':'快走','方向键':'环视','F':'使用 / 接舵','V / Esc':'找舵 / 返回','长按 Esc':'脱困','空格':'暂停 / 继续'
 }),
 plot:a=>hasEmber(a)?section('烬镜 · 六分仪','compass',{
  'R':'入镜 / 收镜','拖动 / 方向键':'转镜','滚轮 / 右拖':'调角','1 · 2 · 3':'度 / 分 / 秒','Shift':'微调',
  'H':'水平棱镜','V':'退镜 / 贴镜','Z':'倍率','0':'平置','G':'装膜 / 卸膜','Enter':'开闸','T':'读片 / 观星','B':'历书'
 })+section('断瓷海图','chart',{
  'M':'海图','拖动 / 滚轮':'平移 / 缩放','1':'落点','2 / 3':'横线 / 纵线','4':'量向','5':'橡皮','L':'烬镜簿','Ctrl + Z':'撤销'
 }):section(instrument(a),'compass',{
  'R':'举镜 / 对齐 / 记数','N':'切换目标','拖动 / 方向键':'转镜','滚轮 / ↑ ↓':'调角','Shift':'微调',
  'Shift + R':'航海士代测','Esc':'收镜'
 })+section('海图','chart',{
  'M':'海图','左键':'落点','右键':'圆规','Shift + 左键':'标记船位','滚轮':'缩放','拖动':'平移','Enter':'确认','R':'测位'
 }),
 land:()=>section('港口','home',{
  'W':'出航','N':'停泊','M':'海图','L':'任务','1 / 2 / 3':'港湾 / 海图 / 市集','4 / 5 / 6':'工坊 / 商队 / 船坞',
  '7 / 8 / 9':'舰谱 / 海事 / 航海记','← / →':'切换舰船','Home / 0':'本港 / 全图'
 })+section('剧情与窗口','book',{
  'Enter / 空格':'继续','← / →':'上句 / 下句','数字键':'选择','F5 / F9':'快存 / 快读','F1':'按键表','Esc':'返回 / 菜单','F11':'全屏'
 }),
 fight:a=>{
  const rules=a?.d?.w?.rules??a?.c?.battle?.spec?.rules??a?.c?.battle?.rules??13;
  return section('舰桥','battle',{
   'W / S / X':'加挡 / 减挡 / 停车','A / D':'左舵 / 右舵','左键':rules===12?'开炮 / 航点':'选舰 / 航点',
   'Q':rules>=13?'齐射瞄准':'齐射',...(rules>=13?{'瞄准 · 左键':'开炮','右键 / Esc':'取消瞄准'}:{}),
   'C':'自动开火','G / U':'舰技 / 装置',...(rules>=12?{'J':'绝技'}:{}),'T':'抢修',
   'E / B':'追击 / 接舷',...(rules>=10?{'Shift + E':'冲撞'}:{}),'Shift + N':'烟幕','Y':'自主接敌','Shift + O':'舰令'
  })+section('指挥','formation',{
   'Tab':rules>=12?'旗令海图 / 指挥':'旗令 / 指挥','Shift + 左键':'加选','右键':'航点','Ctrl + A':'全选','1 — 4':'分队',
   'H / Shift + R':'驻停 / 保向','[ / ]':'减速 / 加速','空格':'暂停 / 继续','V / Shift + V':'视角 / 射界',
   'F / Shift + M':'跟随 / 俯视','O / N':'望远镜 / 手记','R / M':instrument(a)+' / 海图','F9':'隐藏界面'
  });
 }
};

export function handbook(a,mode){
 // Old page links still resolve to the corresponding controls.
 const scene=Object.hasOwn(scenes,mode)?mode:
  a?.d||mode==='battle'?'fight':mode==='sailing'?'helm':a?.nav?.instrument||['map','cross','atlas','almanac'].includes(a?.nav?.panel)?'plot':
  a?.nav?.foot?'look':a?.nav||mode==='sail'?'helm':'land';
 return `<div class="manualShell">
  <header>${emblem(41)}<h2>按键表</h2></header>
  <nav class="manualScenes" aria-label="场景">${Object.entries(scenes).map(([id,label])=>
   btn('readGuide:'+id,label,scene===id?'active':'ghost','',false,'aria-pressed="'+(scene===id)+'"')).join('')}</nav>
  <div class="scroll grow" data-scroll="manual-${scene}">${bindings[scene](a)}</div>
 </div>`;
}
