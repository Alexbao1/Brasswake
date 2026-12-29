import {baySites} from '../game/world/baySites.js';
import {esc} from '../math.js';
import {ico} from './kit.js';

// Keep discovery order. Never expose the atlas or serialize map positions.
export function bayBook(c){
 const t=c.tide;
 const seen=[...new Set(t.sites)].map(key=>baySites.find(s=>s.key===key)).filter(Boolean);
 const unknown=baySites.filter(s=>!seen.includes(s));
 const rumor=unknown.find(s=>s.rumor&&!['white','yellow'].includes(s.key)&&
  !unknown.some(other=>other.name&&s.rumor.includes(other.name)))?.rumor;
 const entries=seen.reverse().map(s=>{
  const solved=t.solved.includes(s.key);
  return `<article><b>${esc(s.name)}</b>
   ${s.find?`<p>${esc(s.find)}</p>`:''}
   ${solved?'<i aria-label="已记下">'+ico('quill',16)+' 留记</i>':''}</article>`;
 }).join('');
 return `<details class="bayBook"><summary>白鲸近湾 · 发现册</summary>
  ${rumor?`<blockquote>岸上听来的　${esc(rumor)}</blockquote>`:''}
  ${entries||(!rumor?'<p>还没看清岸上的景物。</p>':'')}</details>`;
}
export const hasEmber=a=>a?.c?.emberKit===true||!!(a?.c?.cruise?.ember||a?.nav?.n?.ember);
export function bayKeys(a){
 const v=a.nav;
 if(v?.drill||a.d||a.c.battle)return '';
 if(!v)return `<details class="bayBook"><summary>港内常用键</summary>
  <p>W 出海　·　M 港内海图　·　3 市集</p>
  <p>船具与材料、海事拍卖都在市集。</p></details>`;
 const walk=v.friends?.[0]?.model?.userData?.helmSeat?.walk;
 const tips=v.foot?(v.foot.walk?.tools?.length?'WASD 走动　·　F 使用或接舵　·　V 找舵':'WASD 走动　·　F 接舵　·　V 返回操船'):
  (walk?'Shift + V 上甲板　·　':'')+'O 望远镜　·　N 手记';
 return `<details class="bayBook"><summary>海上常用键</summary>
  <p>${tips}</p>${v.foot?'':(hasEmber(a)?'<p>R 烬镜　·　N 换目标　·　M 海图交会</p>':'<p>R 测位　·　M 海图 → 航次日志　·　Shift + 左键标纸位</p>')+
   '<p>Shift + Q 瞄准　·　左键开炮　·　右键或 Esc 退出</p>'}
  <p>空格 暂停　·　F1 船长手册</p></details>`;
}
export function bayRecord(t){
 if(t.paid)return `<details class="bayBook"><summary>日志已送回白鲸湾</summary>
  <p>酬金 340 银铢${t.sight==='white'?'　·　核对灯位另得 120 银铢':''}</p>
  ${t.courier?'<p>水道公文已送达　·　2,400 银铢</p>':''}</details>`;
 if(!t.lifted)return '';
 return t.sight?`<p class="bayAside">箱边记下的灯　·　${t.sight==='white'?'白顶':'黄顶'}</p>`:
  '<p class="bayAside">可选　·　在箱边看一看，哪盏灯后面两根断桥柱叠在一起？</p>';
}
