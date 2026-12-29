import test from 'node:test';
import assert from 'node:assert/strict';
import {meridianChapter as p} from '../src/game/meridianChapter.js';
import {startCareer,actStory,currentScene} from '../src/game/campaign.js';
import {chapterDue,markPresented,read} from '../src/game/story.js';
import {historyLines} from '../src/ui/novel.js';
import {startBayPassage,liftLog,compareLights,landTide,logSkirmish} from '../src/game/firstTide.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {mateOnPaper} from '../src/game/companion.js';
import {bellIntro,nextBell} from '../src/ui/prologue.js';
import {firstWatch} from '../src/ui/firstWatch.js';
import {teachNow} from '../src/ui/firstSail.js';
import legacy from '../src/story/lowtide.json' with {type:'json'};
const text=c=>currentScene(c,p).lines.map(l=>l.text).join('');
function finish(c,i=0){
 assert.ok(currentScene(c,p).ready);
 read(p,c.story,0,999);assert.equal(actStory(c,p,i),'');
}
test('断钟夜 · 先说明谁掩护谁，再给玩家指挥权',()=>{
 const a={page:'bell',preWatch:{line:0},render(){},launch(s){this.spec=s}};
 for(const re of [/西堤.*掩护.*满仓/,/东口.*幼鲸/,/投网机.*螺旋桨/]){
  const s=bellIntro(a);assert.match(s,re);assert.match(s,/bellSkip/);nextBell(a);
 }
 assert.equal(a.spec.id,'bell');
});
for(const [bell,result,sight,duel] of [[{saved:true,nets:1},'saved','white','beat'],[{saved:false,nets:0},'lost','yellow','evaded'],[null,'unseen','','']]){
 for(const branch of [0,1])test(result+' · '+(branch?'夜航':'停航')+' · 略过、手动续读、箱前后与追溯',()=>{
  const c=startCareer({pack:p,seed:42,bell});
  assert.ok(markPresented(c,p));assert.equal(chapterDue(c,p),false);
  assert.match(text(c),/十七年前.*十七年后/);
  assert.equal(text(c).includes('幼鲸也平安'),result==='saved');
  assert.equal(text(c).includes('没等到'),result==='lost');
  assert.equal(text(c).includes('记录到这里就断了'),result==='unseen');
  assert.equal(text(c).includes('投下的网'),!!bell?.nets);
  finish(c);assert.match(text(c),/零点城.*一百年前.*烬藻.*气囊.*小满/);
  finish(c);assert.match(text(c),/我爹.*撞了礁.*赔.*日志.*许叔.*白布/);
  assert.doesNotMatch(text(c),/贺砚|黄顶|白顶/);
  assert.equal(currentScene(c,p).choices[0].sail,true);finish(c);
  assert.equal(currentScene(c,p).ready,false);
  assert.notEqual(actStory(c,p,0),'');
  assert.match(mateOnPaper(c).text,/爹.*运粮.*日志/);
  const convoy=new Convoy(c),n=convoy.n;
  startBayPassage(c);assert.ok(liftLog(c,0,1));
  assert.equal(currentScene(c,p).ready,false);
  const v={c,n,convoy,lead:convoy.lead,a:{}};n.guide=true;n.anchor='down';
  assert.match(firstWatch(v,{key:'p0'}).q.text,/两根断桥柱/);
  if(sight){assert.ok(compareLights(c,sight));assert.equal(firstWatch(v),null)}
  if(duel)logSkirmish(c,duel);
  n.underway=false;assert.equal(landTide(c,0),sight==='white'?460:340);
  assert.equal(landTide(c,0),0);
  const lines=text(c);
  assert.equal(lines.includes('你在箱边认出'),sight==='white');
  assert.equal(lines.includes('你指的是黄顶灯'),sight==='yellow');
  assert.equal(lines.includes('打退'),duel==='beat');
  assert.equal(lines.includes('甩掉'),duel==='evaded');
  assert.match(lines,/许叔.*贺砚.*告示压下.*停夜航/);
  finish(c,branch);
  assert.match(text(c),branch?/照常开航.*垫.*还记在她父亲名下/:/免了.*赔款.*暂停夜航/);
  assert.match(text(c),/梅芙.*钟牌.*东南.*断桥/);
  finish(c);assert.equal(c.story.ending,branch?'lanterns':'morning');
  assert.ok(c.story.letters.includes(branch?'tide':'warrant'));
  const before=structuredClone(c.story);
  for(const h of c.story.history){
   const rows=historyLines(p,h);
   assert.equal(rows.length,h.lines.length+Number(h.id==='t_bill'));
   if(h.id==='t_bill')assert.deepEqual(rows.at(-1),{name:'你',text:h.answer});
  }
  assert.deepEqual(c.story,before);
 });
}
test('首课对白与动作分栏，旧档仍听到老许的口信',()=>{
 for(const pack of [p,legacy]){
  const c=startCareer({pack,seed:22,lead:'freight'}),convoy=new Convoy(c);
  if(pack===p)startBayPassage(c);
  const host={dataset:{}},root={classList:{toggle(){}},dataset:{},querySelector:()=>null};
  const original=globalThis.document;
  try{
   globalThis.document={getElementById:id=>id==='firstSail'?host:root};
   teachNow({c,n:convoy.n,convoy,lead:convoy.lead,a:{options:{}},goal:()=>targetOf(c,'c0')});
   assert.match(host.innerHTML,pack===p?/爹.*日志.*白布/:/老许.*木箱/);
   assert.match(host.innerHTML,/<footer>.*114°.*试测船位/s);
   assert.doesNotMatch(host.innerHTML.split('<footer>')[0],/按 B|按 R|114°/);
  }finally{if(original)globalThis.document=original;else delete globalThis.document}
 }
});
