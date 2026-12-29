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
  ${rumor?`<blockquote>传闻　${esc(rumor)}</blockquote>`:''}
  ${entries||(!rumor?'<p>暂无记录</p>':'')}</details>`;
}
export const hasEmber=a=>a?.c?.emberKit===true||!!(a?.c?.cruise?.ember||a?.nav?.n?.ember);

export function bayRecord(t){
 if(t.paid)return `<details class="bayBook"><summary>日志已送回白鲸湾</summary>
  <p>酬金 340 银铢${t.sight==='white'?'　·　核对灯位另得 120 银铢':''}</p>
  ${t.courier?'<p>水道公文已送达　·　2,400 银铢</p>':''}</details>`;
 if(!t.lifted)return '';
 return t.sight?`<p class="bayAside">箱边记下的灯　·　${t.sight==='white'?'白顶':'黄顶'}</p>`:
  '<p class="bayAside">可选 · 箱边哪盏灯后面两根断桥柱重合？</p>';
}
