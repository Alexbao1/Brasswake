// A standalone, offline contact sheet and recognition exercise. Always source
// sprite positions from the live game. No fixture portraits or save access.
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {CAPTAINS} from '../src/game/captains.js';
import {RUMORS} from '../src/game/captainStories.js';
import {likenessOf} from '../src/ui/marinerArt.js';
import {esc} from '../src/math.js';

const all=Object.values(CAPTAINS);
const sheet=all.map(p=>{
 const label=p.name;
 const print=big=>likenessOf(p,big).replaceAll('assets/','../assets/');
 const about=p.rare?RUMORS[p.key]:p.bio;
 return `<button class="portrait" data-kind="${p.rare?'rare':'common'}" data-name="${esc(label)}" data-about="${esc(about)}" data-find="${esc(p.need)}" data-trait="${esc(p.rare?p.trait:'港口船长 · '+p.trait)}" type="button">
 <span class="ink" aria-hidden="true">${print(true)}</span><span class="identity" aria-hidden="true">${esc(label)}</span>
 <template>${print(false)}</template></button>`;
});
const html=`<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>烬潮 · 船长辨识册</title>
<style>
:root{color-scheme:dark;--gold:#ebc882;--muted:#a9c5c1;--light:#f8ecd3;--line:#a08a5c70;--teal:#84dfd6;--w:96px;--a:min(var(--w),13vw,17vh);--i:12px}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 47% 22%,#17424a 0,#0b2530 48%,#061720 87%);background-attachment:fixed;color:var(--light);font:15px/1.6 "Microsoft YaHei UI","PingFang SC",sans-serif;min-height:100vh}
main{max-width:1088px;margin:auto;padding:clamp(16px,4vh,48px) clamp(12px,2vw,28px) 20px}
h1,h2{font-family:"STSong","SimSun",serif;margin:0;letter-spacing:.085em;line-height:1.25}
h1{font-size:clamp(25px,3.6vw,40px)}h2{font-size:clamp(22px,3vw,34px)}
header,nav,aside,footer,.tools,.row{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header{border-bottom:1px solid var(--line);padding:0 4px 18px}
header p{color:var(--muted);max-width:410px;margin:0 0 0 auto;font-size:14px}
small{display:block;color:var(--gold);font-size:12px;letter-spacing:.16em;}
.compass{color:var(--gold);width:60px}
nav{margin:16px 0 10px;gap:10px;justify-content:space-between}
.tools,.row{gap:6px}
button,select{cursor:pointer;color:#d0e0db;background:#09232f;border:1px solid #547278;border-radius:5px;font:inherit;line-height:1.4;padding:7px 13px}
button[aria-pressed=true],button:hover,select:hover{color:var(--gold);background:#183942;border-color:#d2ac65}
button:focus-visible,select:focus-visible{outline:3px solid var(--teal);outline-offset:3px}
button:disabled,select:disabled{cursor:default;opacity:.55}
button.strong{color:#1e2b2b;border-color:var(--gold);background:#ebc882;font-weight:700}
button.strong:hover{background:#ffe3ae}
#stage{min-height:clamp(300px,60vh,532px);display:grid;align-items:center;padding:14px 0}
#deck{display:grid;grid-template-columns:repeat(6,max(calc(var(--a) + 8px),56px));justify-content:center;gap:clamp(8px,1.8vh,22px) clamp(5px,1.45vw,22px)}
#deck.common{grid-template-columns:repeat(4,max(calc(var(--a) + 8px),95px))}
.portrait{display:grid;place-items:center;background:none;border:0;padding:0;margin:0;gap:5px;max-width:100%;position:relative}
.portrait:hover{background:none;color:var(--gold)}
.ink,.marinerFace,.marinerPoster,.marinerFace i,.marinerPoster i{display:block;width:100%;height:100%;overflow:hidden}
.ink{width:var(--a);height:calc(var(--a)*2);border-radius:45% 45% 4% 4% / 22.5% 22.5% 2% 2%;box-shadow:0 0 0 2px #071a24,0 0 0 3px #b78d50,0 10px 19px #040b1480}
.portrait:hover .ink,.portrait:focus-visible .ink,.portrait.found .ink{box-shadow:0 0 0 3px #0d2933,0 0 0 5px var(--teal)}
.portrait.miss .ink{box-shadow:0 0 0 3px #0d2933,0 0 0 5px #ff877b}
.identity{min-height:23px;padding-top:2px;font-size:14px;white-space:nowrap}
.hidden .identity{visibility:hidden}
.found::after,.miss::after{position:absolute;bottom:0;background:#071c28;color:var(--teal);content:"✓";font-weight:700;line-height:1.4;width:22px;border:1px solid currentColor;border-radius:50%}
.miss::after{content:"×";color:#ffae9d}
.blocks .ink .marinerPoster{filter:blur(calc(var(--a)*.038));transform:scale(1.08)}
body:has(#exercise:not([hidden])){--a:min(var(--w),13vw,14vh)}
#exercise:not([hidden])+#stage{min-height:clamp(240px,50vh,510px);padding:12px 0 3px}
.mono .ink,.mono .marinerFace,.mono .marinerPoster{filter:grayscale(100%)}
footer{justify-content:space-between;border-top:1px solid var(--line);color:var(--muted);font-size:13px;padding-top:12px}
footer b,#prompt b,dialog small{color:var(--gold)}
aside{border-left:2px solid var(--gold);padding:8px 15px;background:#03151d59}
aside button{margin-left:auto}
.marinerFace{border:1px solid var(--gold);border-radius:50%;width:64px;height:64px;flex:none}
#prompt{display:flex;align-items:center;gap:14px;flex:1}
#prompt p{margin:0}
[hidden]{display:none!important}
dialog{color:var(--light);background:#0c2833;border:1px solid #c39e61;box-shadow:inset 0 0 0 4px #061a22,inset 0 0 0 5px var(--line),0 22px 80px #030e19;border-radius:9px;padding:24px;width:max-content;max-width:96vw;max-height:96vh}
dialog::backdrop{background:#020e15c9;backdrop-filter:blur(4px)}
.entry{display:flex;gap:30px;align-items:center}
#art{width:min(42vw,42vh,450px);aspect-ratio:1/2;flex:none;box-shadow:0 0 0 1px var(--gold)}
.detail{width:min(290px,38vw)}
.detail .marinerFace{width:94px;height:94px;margin-bottom:20px}
.detail p{color:#c7dbd5;line-height:1.85}
#find{color:var(--gold);margin:12px 0 25px}
@media (max-width:800px){header p{margin:0;max-width:none}button,select{padding:7px 10px}header{gap:6px;padding-bottom:8px}.compass{width:44px}.entry{gap:14px}}
@media (max-width:540px){:root{--a:min(var(--w),24vw)}#deck{grid-template-columns:repeat(3,max(calc(var(--a) + 8px),56px))}#deck.common{grid-template-columns:repeat(2,max(calc(var(--a) + 8px),95px))}.entry{flex-direction:column}#art{width:min(66vw,28vh)}.detail{width:min(80vw,300px)}.detail .marinerFace{float:right;width:52px;height:52px}.detail p{margin:7px 0}#find{margin:8px 0 14px}aside{gap:8px}#prompt{min-width:100%}}
/* Short exposure test. A solid backdrop prevents looking up a name in the deck. */
#glance{width:min(620px,95vw);padding:clamp(16px,3vw,30px);text-align:center}
#glance::backdrop{background:#061720;backdrop-filter:none}
#glance h2{font-size:clamp(22px,3vw,30px);text-align:left}
#glance .row{justify-content:center}
#glance .row.caption{justify-content:space-between;padding-bottom:12px;border-bottom:1px solid var(--line)}
#glance h3{font-size:17px;color:var(--gold);margin:0 0 10px}
#glance small{margin-top:14px;letter-spacing:.05em}
#glanceBody{min-height:clamp(228px,43vh,335px);display:grid;align-content:center;gap:16px;padding:10px 0}
#glanceBody p{margin:0;color:#cadfdd;font-size:14px}
#glanceBody .ink{margin:auto;border-radius:2px;box-shadow:0 0 0 1px var(--gold)}
#glanceBody .target{min-height:calc(var(--a)*2 + 12px);margin:auto;display:grid;place-items:center}
#glanceBody .target>b{font-size:24px;color:var(--gold);font-weight:400}
#glanceBody .answers{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
#glanceBody .answers button{padding:10px 3px;min-width:0;font-size:15px}
#glanceBody .answers button:hover{background:#154b53}
#glanceBody table{border-collapse:collapse;width:100%;font-size:14px;text-align:center}
#glance th{font-weight:400;color:var(--gold)}
#glance td,#glance th{padding:5px;border-bottom:1px solid #95c0b52e}
#glance tr.wrong{color:#ffb595;background:#431e1350}
#glance .tally{font-size:24px;color:var(--teal);letter-spacing:.04em;font-weight:600}
#glance .tooSlow{color:#ffce9f}
#glance .tablebox{max-height:39vh;overflow:auto}
@media (max-width:850px){#checks .strong,#checks button{padding:7px 9px}}
@media (max-width:450px){#glanceBody .answers{grid-template-columns:repeat(3,1fr);gap:6px}#glanceBody .answers button{padding:7px 3px;font-size:14px}#glance td,#glance th{padding:4px 2px;font-size:12px}}
</style>
<main>
<header>
<svg class="compass" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="currentColor">
 <circle cx="40" cy="40" r="30"/><circle cx="40" cy="40" r="26" stroke-dasharray="1 4.105"/>
 <path d="M10 10L70 70M70 10L10 70M0 40H80M40 0V80" opacity=".6"/>
 <g transform="rotate(23 40 40)"><path d="M40 2L48 40 40 78 32 40Z" fill="#103842"/><path d="M40 2L48 40 40 37 32 40Z" fill="currentColor"/><circle cx="40" cy="40" r="4"/></g>
</svg>
<div><small>烬潮　/　群岛人物志</small><h1>船长辨识册</h1></div>
<p>先记轮廓、主色和手里的物件。藏起名字，打乱顺序，再看你还能认出谁。点开任意一张可看全身像和相遇线索。</p>
</header>
<nav aria-label="查看选项">
 <div class="tools"><button id="rare" aria-pressed="true">传奇</button><button id="common" aria-pressed="false">港口</button></div>
 <div class="tools">
 <select id="size" aria-label="立绘宽度上限"><option value="32">32 像素</option><option value="56">56 像素</option><option value="96" selected>96 像素</option><option value="128">128 像素</option></select>
 <button id="names">隐藏姓名</button><button id="mono" aria-pressed="false">灰度</button><button id="blur" aria-pressed="false" title="柔化细节，单独检查主色和大形">看色块</button><button id="mix">打乱顺序</button></div>
 <div class="tools" id="checks"><button id="start">看头像找人</button><button class="strong" id="blink">一眼认人</button></div>
</nav>
<aside hidden id="exercise"><div id="prompt" aria-live="polite"></div><button id="next" hidden>下一位</button></aside>
<section id="stage"><div id="deck" aria-label="全身立绘">${sheet.join('\n')}</div></section>
<footer><span id="status"></span><span>立绘来自本地游戏资源　·　仅在当前页面计分</span></footer>
</main>
<dialog id="entry" aria-labelledby="fullName">
 <div class="entry">
  <div id="art"></div>
  <div class="detail">
   <div id="head"></div><small id="trait"></small><h2 id="fullName"></h2>
   <p id="bio"></p><p id="find"></p>
   <div class="row"><button id="prev" aria-label="上一位">←</button><button id="after" aria-label="下一位">→</button><button id="close">返回</button></div>
  </div>
 </div>
</dialog>
<dialog id="glance" aria-labelledby="glanceTitle">
 <div class="row caption"><h2 id="glanceTitle">一眼认人</h2><button id="leave">退出</button></div>
 <small id="glanceLabel"></small>
 <div id="glanceBody" tabindex="-1"></div>
</dialog>
<script>
'use strict';
const by=id=>document.getElementById(id),deck=by('deck'),entry=by('entry');
const all=[...deck.children];
let kind='rare',cards=[],showNames=true,active,round=null;
function shuffle(items){
 const r=items.slice();
 for(let i=r.length-1;i>0;--i){
  const j=Math.floor(Math.random()*(i+1));
  [r[i],r[j]]=[r[j],r[i]];
 }
 return r;
}
function layout(){
 const visible=showNames&&!round;
 deck.classList.toggle('hidden',!visible);
 deck.classList.toggle('common',kind==='common');
 by('names').textContent=visible?'隐藏姓名':'显示姓名';
 for(const card of cards)card.querySelector('.marinerPoster').setAttribute('aria-label',visible?card.dataset.name+'全身像':'船长全身像');
 deck.replaceChildren(...cards);
 cards.forEach((node,i)=>{
  node.className='portrait';
  node.setAttribute('aria-label',visible?node.dataset.name:'第 '+(i+1)+' 幅');
 });
 by('status').textContent=kind==='rare'?'12 位传奇船长，每人一幅全身像。':'8 位港口船长共用 4 种脸型，每人的全身像和当值头像各有区别。';
}
function choose(k){
 by('exercise').hidden=true;kind=k;
 for(const val of ['rare','common'])by(val).setAttribute('aria-pressed',val===kind);
 cards=all.filter(a=>a.dataset.kind===kind);
 layout();
}
function face(node){
 const f=node.querySelector('template').content.cloneNode(true);
 f.firstElementChild.setAttribute('aria-label','船长头像');
 return f;
}
function showEntry(node){
 active=node;
 const d=node.dataset;
 by('fullName').textContent=d.name;
 by('trait').textContent=d.trait;
 by('bio').textContent=d.about;
 by('find').textContent=d.find;
 by('head').replaceChildren(face(node));
 by('art').replaceChildren(node.querySelector('.marinerPoster').cloneNode(true));
 if(!entry.open)entry.showModal();
 entry.scrollTop=0;
}
function turn(delta){showEntry(cards[(cards.indexOf(active)+delta+cards.length)%cards.length])}
by('prev').onclick=()=>turn(-1);
by('after').onclick=()=>turn(1);
by('close').onclick=()=>entry.close();
entry.addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
 }
});
entry.addEventListener('close',()=>active.focus({preventScroll:true}));
for(const val of ['rare','common'])by(val).onclick=()=>choose(val);
by('mix').onclick=()=>{cards=shuffle(cards);layout()};
by('names').onclick=()=>{showNames=!showNames;layout()};
by('mono').onclick=()=>by('mono').setAttribute('aria-pressed',document.body.classList.toggle('mono'));
by('blur').onclick=()=>by('blur').setAttribute('aria-pressed',document.body.classList.toggle('blocks'));
by('size').onchange=e=>document.documentElement.style.setProperty('--w',e.target.value+'px');

function showPrompt(line){
 const p=document.createElement('p');
 const target=round.targets[round.index],b=document.createElement('b');
 b.textContent='第 '+(round.index+1)+' / '+cards.length+' 位　已认出 '+round.score+' 位';
 p.append(b,document.createElement('br'),line);
 by('prompt').replaceChildren(face(target),p);
}
function ask(){
 cards=shuffle(cards);layout();
 round.waiting=false;by('next').hidden=true;
 showPrompt('请在下方找出这位船长的全身像。');
 cards[0].focus({preventScroll:true});
}
function answer(node){
 if(round.waiting)return;
 round.waiting=true;
 const want=round.targets[round.index],hit=want===node;
 if(hit)round.score++;
 else{
  round.errors.push(want.dataset.name+' → '+node.dataset.name);
  node.classList.add('miss');
 }
 want.classList.add('found');
 showPrompt(hit?'认对了。'+want.dataset.name+'。':'你点了'+node.dataset.name+'。青框标出的是'+want.dataset.name+'。');
 const next=by('next');
 next.textContent=round.index===cards.length-1?'看结果':'下一位';
 next.hidden=false;next.focus({preventScroll:true});
}
function setRound(on){
 for(const id of ['rare','common','mix','names','blink'])by(id).disabled=on;
 by('exercise').hidden=!on;
 by('start').textContent=on?'退出辨识':'看头像找人';
 if(on){
  round={index:0,targets:shuffle(cards),score:0,errors:[]};
  ask();return;
 }
 round=null;layout();by('start').focus({preventScroll:true});
}
by('start').onclick=()=>setRound(!round);
by('next').onclick=()=>{
 if(++round.index<cards.length){ask();return}
 const {score,errors}=round;
 setRound(false);
 by('exercise').hidden=false;
 by('next').hidden=true;
 by('prompt').textContent='本轮认出 '+score+' / '+cards.length+'。'+(errors.length?'混淆记录（正确人物 → 所选人物）　'+errors.join('，'):'每幅都和头像对上了。');
};
for(const node of all)node.onclick=()=>round?answer(node):showEntry(node);

// Test recall without giving away the associated headshot, same-position
// clues or previous answers. The only persistent output is an optional CSV.
const glance=by('glance'),pane=by('glanceBody');
let trial=null,frame=0;
const button=(id,title,primary=false)=>'<button id="'+id+'"'+(primary?' class="strong"':'')+'>'+title+'</button>';
function draw(text,focus){
 pane.innerHTML=text;
 glance.scrollTop=0;
 (focus?by(focus):pane).focus({preventScroll:true});
}
function stopFrame(){cancelAnimationFrame(frame);frame=0}
function stopTrial(){
 stopFrame();trial=null;
 pane.replaceChildren();glance.close();
 by('blink').focus({preventScroll:true});
}
by('leave').onclick=stopTrial;
glance.oncancel=e=>{e.preventDefault();stopTrial()};
function launchTrial(){
 if(round||trial)return;
 const samples=all.filter(node=>node.dataset.kind===kind);
 const w=Math.round(cards[0].querySelector('.ink').getBoundingClientRect().width*10)/10;
 const mono=document.body.classList.contains('mono'),blur=document.body.classList.contains('blocks');
 const label=(kind==='rare'?'传奇':'港口')+'船长 '+cards.length+' 位　·　'+w+' 像素　·　'+(mono?'灰度':'原色')+' / '+(blur?'大色块':'完整画面');
 trial={label,samples,targets:shuffle(samples),reads:[],width:w,mono,blur,stage:'setup',duration:600};
 by('glanceLabel').textContent=label;
 glance.showModal();
 draw('<p>看一眼全身像，画面收起后选名字。不显示头像。<br>每位各出现一次。最后一起看误认记录。</p>'+
 '<div class="row"><label>每幅停留　<select id="exposure"><option value="600">0.6 秒</option><option value="1200">1.2 秒</option><option value="2000">2 秒</option></select></label></div>'+
 '<p>请先熟悉有名字的名册。随时可以按 Esc 退出。<br>抽认时没有答题时限，切换窗口会中止当题展示。</p>'+
 '<div class="row">'+button('reveal','准备好了，看第一幅',true)+'</div>','reveal');
 by('reveal').onclick=async()=>{
  const t=trial;
  if(!t||t.stage!=='setup')return;
  t.duration=Number(by('exposure').value);
  t.stage='decoding';
  draw('<p>正在准备本地立绘…</p>');
  try{
   const urls=new Set(t.samples.map(node=>node.querySelector('.marinerPoster i').style.backgroundImage.slice(5,-2)));
   t.sources=await Promise.all([...urls].map(async url=>{const img=new Image();img.src=url;await img.decode();return img}));
   if(trial===t)expose();
  }catch{
   if(t===trial)draw('<p>立绘没有读完，请检查同目录上层的 assets 资源后重试。</p>');
  }
 };
}
function nextTest(interrupted=false){
 const t=trial;
 if(!t)return;
 stopFrame();
 t.stage='ready';
 by('glanceLabel').textContent=t.label+'　·　'+(t.duration/1000)+' 秒';
 const q=t.reads.length;
 draw((interrupted?'<p class="tooSlow">窗口切换或显示延迟。这次不记分，剩下的人重新洗牌。</p>':'')+
 '<h3>第 '+(q+1)+' / '+t.targets.length+' 幅</h3><div class="row">'+button('reveal',interrupted?'继续':'看下一幅',true)+'</div>','reveal');
 by('reveal').onclick=expose;
}
function interruptTest(){
 const t=trial;
 if(!t||!['aim','show','answer'].includes(t.stage))return;
 const n=t.reads.length;
 t.targets=t.targets.slice(0,n).concat(shuffle(t.targets.slice(n)));
 nextTest(true);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptTest()});
window.addEventListener('blur',interruptTest);
window.addEventListener('resize',()=>{if(trial&&trial.stage!=='done')stopTrial()});
function expose(){
 const t=trial;
 if(!t||!['ready','decoding'].includes(t.stage))return;
 t.stage='aim';
 const q=t.reads.length;
 by('glanceLabel').textContent='第 '+(q+1)+' / '+t.targets.length+' 幅　·　'+t.label;
 draw('<div class="target"><b>＋</b></div>');
 const img=t.targets[q].querySelector('.ink').cloneNode(true);
 img.removeAttribute('aria-hidden');
 img.querySelector('[aria-label]').setAttribute('aria-label','待辨认的全身像');
 const target=pane.querySelector('.target');
 const start=performance.now();
 function tick(){
  if(trial!==t)return;
  const now=performance.now();
  if(t.stage==='aim'&&now-start>=420){
   t.stage='show';t.at=now;target.replaceChildren(img);
  }else if(t.stage==='show'&&now-t.at>=t.duration){
   t.actual=Math.round(now-t.at);
   if(t.actual>t.duration+120){interruptTest();return}
   choices(t);return;
  }
  frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
}
function choices(t){
 t.stage='answer';
 draw('<h3>刚才是哪位船长？</h3><div class="answers">'+
 t.samples.map((c,i)=>button('who'+i,c.dataset.name)).join('')+'</div><div class="row">'+button('unknown','没认出')+'</div>');
 t.answerAt=performance.now();
 for(const [i,node] of t.samples.entries())by('who'+i).onclick=()=>record(t,node);
 by('unknown').onclick=()=>record(t,null);
}
function record(t,node){
 if(t!==trial||t.stage!=='answer')return;
 const elapsed=Math.round(performance.now()-t.answerAt),who=t.targets[t.reads.length];
 t.reads.push({actual:t.actual,expected:who.dataset.name,answer:node?.dataset.name||'没认出',elapsed,hit:node===who});
 if(t.reads.length<t.targets.length)nextTest();
 else reportTest(t);
}

function reportTest(t){
 t.stage='done';
 by('glanceLabel').textContent=t.label+'　·　'+(t.duration/1000)+' 秒';
 const score=t.reads.filter(r=>r.hit).length;
 const rows=t.reads.map(r=>'<tr class="'+(r.hit?'':'wrong')+'"><td>'+r.expected+'</td><td>'+(r.hit?'✓ ':'')+r.answer+'</td><td>'+r.actual+'</td><td>'+r.elapsed+'</td></tr>').join('');
 draw('<div class="tally">认出 '+score+' / '+t.reads.length+' 位</div>'+
 '<div class="tablebox"><table><thead><tr><th>画中人</th><th>你的选择</th><th>展示毫秒</th><th>作答毫秒</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
 '<p>作答时间从出现姓名算起。显示时间按渲染帧估算。<br>退出后清空记录，导出仅保存本轮结果。</p>'+
 '<div class="row">'+button('saveResults','导出表格')+button('toDeck','回到名册',true)+'</div>','toDeck');
 by('toDeck').onclick=stopTrial;
 by('saveResults').onclick=()=>{
  const csv=['分组,图宽像素,明暗,细节,目标毫秒,展示毫秒,画中人,选择,作答毫秒,命中',
   ...t.reads.map(r=>[kind==='rare'?'传奇':'港口',t.width,t.mono?'灰度':'原色',t.blur?'色块':'完整',t.duration,r.actual,r.expected,r.answer,r.elapsed,Number(r.hit)].join(','))].join('\\r\\n');
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  a.href=url;a.download='烬潮-船长辨识-'+t.width+'px-'+t.duration+'ms.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
 };
}
by('blink').onclick=launchTrial;

choose('rare');
</script>
</html>`;
await mkdir(new URL('../qa/',import.meta.url),{recursive:true});
const output=new URL('../qa/船长辨识对照.html',import.meta.url);
await writeFile(output,html);
console.log(sheet.length+' 幅立绘已写入 '+fileURLToPath(output));
