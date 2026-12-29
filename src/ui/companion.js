import {esc} from '../math.js';
import {driveOf} from '../game/propulsion.js';
import {justPaid,mateOnPaper,openingMemory} from '../game/companion.js';
import {typeName} from '../game/shipNames.js';
import {HULLS} from '../game/hulls.js';
import {btn,ico} from './kit.js';

// Each bust is a separate drawing. Crop in CSS so that a voice or an
// expression change never loads a new file or repeats the image in the DOM.
const face=mood=>`<i class="mateFace face-${mood}" aria-hidden="true"></i>`;
const say=q=>`<p data-speaker="xiaoman" data-voice-key="mate-${q.id}" data-mood="${q.mood}">${esc(q.text)}</p>`;
export function aside(q){
 if(!q)return '';
 return `<button data-act="journey:open" class="mateLine" data-tip="问问小满" aria-label="问问小满">${face(q.mood)}
 <span><strong>方小满</strong>${q.id==='start'?'<em>记账学徒</em>':''}${say(q)}</span></button>`;
}
export function paperSpeech(q){
 return `<div class="mateTalk">${face(q.mood)}<div><b>方小满</b>${q.id==='fisher'||q.id==='invoice'?'<em>记账学徒</em>':''}${say(q)}</div></div>`;
}
export function notebook(a,next){
 const c=a.c,topic=a.modal?.arg?.topic||'',r=justPaid(c),v=c.ships.find(s=>s.id===c.fleet[0]);
 const q=mateOnPaper(c,topic),story=openingMemory(c),port=!a.nav&&!c.cruise?.underway;
 const topics={chat:r?'钱数对了吗？':'你在写什么？',peek:r?'你确定？':'我就看一眼。',ship:'「'+typeName(HULLS[v.type])+'」是船名吗？',
  wind:driveOf(v)==='sail'?'顶着风怎么办？':'这船怎么开？',fleet:'怎么让他们换位置？',memory:'我有点想我姐了。'};
 const ask=k=>btn('journey:ask:'+k,'<i></i>'+esc(topics[k]||'说回这趟航程'),'mateReply');
 const keys=topic==='chat'?['peek']:['chat','ship','wind',...(c.fleet.length>1?['fleet']:[]),...(story?['memory']:[])];
 const prompt=q.cue?.label||(!topic&&next);
 const source={fisher:'老许的口信 · 航次日志',invoice:'航次日志'}[q.id];
 return `<section class="mateBook">
  <i class="mateFull" role="img" aria-label="抱着旧账本的方小满"></i>
  <div class="mateConversation">
   <div class="mateByline">${topic?'你　'+esc(topics[topic]||''):port?'码头边':'甲板上'}</div>
   ${paperSpeech(q)}
   ${prompt?`<div class="mateTip">${ico('compass',20)}<div>${source?'<b>'+source+'</b>':''}${esc(prompt)}</div></div>`:''}
   <div class="mateTopics">
    ${topic==='memory'?(port?btn('story','说起海葬那天','aqua'):'<small>靠港后再和小满细说。</small>'):keys.filter(k=>topic!==k).map(ask).join('')}
    ${topic?ask(''):''}
   </div>
  </div>
 </section>`;
}
