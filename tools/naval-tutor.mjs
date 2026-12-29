import assert from 'node:assert/strict';
import {approach} from './naval-trials.mjs';

// First-lesson checks use real campaign snapshots. Only the voyage before
// the battle is skipped. Every key and click goes through the actual client.
export async function tutorTrial({p,r,click,press,wait,screenshot,hitTest}){
 const begin=async(lead,guide=true,full=false,light=true)=>{
  const c=approach({lead,founder:{},lesson:guide,wind:7*Math.PI/4});
  if(!light)c.cruise.lessonLight=false;
  await p.evaluate(({c,full})=>{
   const app=window.__brass;
   app.options.fullHUD=full;app.load(c);
  },{c,full});
  await p.locator('.bridgeView .navalRail').waitFor();
  await p.locator('.launchCurtain').waitFor({state:'hidden'});
  await wait(lead=>{const d=window.__brass.d;return d?.paused&&d.w.tick===0&&d.leader?.type===lead},lead);
 };
 const step=async(stage,action,key)=>{
  await wait(action=>document.querySelector('.btn.lessonSpot')?.dataset.act==='b:'+action,action);
  const info=await p.evaluate(()=>{
   const a=window.__brass,d=a.d,w=d.w;
   const box=document.querySelector('#battleLesson'),r=box.getBoundingClientRect();
   const control=document.querySelector('.btn.lessonSpot'),b=control.getBoundingClientRect();
   const q=x=>x.getBoundingClientRect(),over=x=>x.height&&x.width&&Math.min(x.right,r.right)>Math.max(x.left,r.left)+1&&Math.min(x.bottom,r.bottom)>Math.max(x.top,r.top)+1;
   const panels=[...document.querySelectorAll('.bridgeView :is(#fireSolution,.watchMap,.navBrand,.watchButtons,.combatFleet,.bridgeClock,.battleStrip,.helmBar,#bridgeOrders)')];
   const covers=d.hud.contact.filter(({q})=>q.x*a.scale>r.x&&q.x*a.scale<r.right&&q.y*a.scale>r.y&&q.y*a.scale<r.bottom);
   const ring=getComputedStyle(control,'::before'),arrow=getComputedStyle(control,'::after');
   return {rect:r.toJSON(),text:box.querySelector('p').innerText,key:box.querySelector('.lessonKey kbd').textContent,
    control:control.innerText,hit:control.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)),
    overlap:panels.filter(x=>over(q(x))).map(el=>el.id||el.className),covers:covers.map(x=>x.u.id),
    cut:box.scrollWidth>box.clientWidth+1||box.scrollHeight>box.clientHeight+1,
    blind:ring.boxShadow.includes('rgba(1, 8, 15, 0.53)'),clickThrough:ring.pointerEvents==='none'&&arrow.pointerEvents==='none',
    color:ring.borderColor,line:ring.borderWidth,cue:!!document.querySelector('.bridgeCue'),
    shots:d.leader.score.shots,cable:w.cables[0]?.phase,paused:d.paused,commands:w.commands.slice(),tick:w.tick};
  });
  r.stages.push({stage,...info});
  assert.ok(info.hit&&info.clickThrough&&!info.cut&&!info.cue,JSON.stringify(info));
  assert.doesNotMatch(info.text,/按|[A-Z]|空格/);
  assert.equal(info.blind,info.paused);assert.equal(info.color,'rgb(255, 221, 136)');assert.equal(info.line,'2px');
  assert.equal(info.key,key);assert.deepEqual(info.overlap,[]);assert.deepEqual(info.covers,[]);
  await hitTest(stage+'-actions');await screenshot(stage);
  return info;
 };
 for(const lead of ['kite','swift','freight','winch']){
  const whaler=lead==='winch',keyboard=lead==='kite'||lead==='winch',first=whaler?'skill':'fire';
  await begin(lead,true,lead==='freight');
  const initial=await step(lead+'-opening',first,whaler?'G':'Q');
  assert.equal(initial.tick,0);assert.equal(initial.commands.length,0);assert.equal(initial.paused,true);
  if(lead==='freight'){
   await wait(()=>{
    const pictures=[...document.querySelectorAll('#bridgeTeam .fleetPortrait')];
    return pictures.length===2&&pictures.every(img=>img.complete&&img.naturalWidth>0&&img.src.startsWith('data:image/webp'));
   });
   await screenshot('full-crew');
  }
  if(keyboard)await press(whaler?'g':'q');
  else await click('b:fire');
  const fired=await step(lead+'-signal','bridge','Tab');
  assert.equal(fired.paused,false);assert.deepEqual(fired.commands.map(c=>c.key),[first]);
  assert.ok(whaler?['bound','cast'].includes(fired.cable):fired.shots>0);
  if(lead==='swift'){await press('Space');await wait(()=>window.__brass.d.paused)}
  if(keyboard)await press('Tab');else await click('b:bridge');
  await p.locator('.modal-signals').waitFor();
  await screenshot(lead+'-desk');
  const order=await p.evaluate(()=>{
   const d=window.__brass.d,node=document.activeElement,rect=node.getBoundingClientRect();
   return {heading:document.querySelector('.modal-signals .watchTitle').innerText,
    focus:node.dataset.act,highlighted:node.dataset.reveal,disabled:node.disabled,
    hit:node.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)),
    scroll:node.closest('.scroll')?.scrollTop,paused:d.paused,tick:d.w.tick,commands:d.w.commands.length};
  });
  r.stages.push({stage:lead+'-choice',...order});
  assert.ok(order.hit&&!order.disabled);assert.equal(order.highlighted,'lessonFlag');
  assert.equal(order.commands,1);assert.equal(order.paused,lead==='swift');
  const cargo=lead==='freight';
  assert.equal(order.focus,whaler||cargo?'pennant:send:strike:0':'pennant:send:focus:3');
  if(whaler){
   // The whaler may decline to pull her escort off the guard station.
   await press('Tab');await wait(()=>!window.__brass.modal&&!document.querySelector('.lessonSpot'));
   const result=await p.evaluate(()=>({orders:window.__brass.d.w.commands.map(v=>v.key),paused:window.__brass.d.paused}));
   assert.deepEqual(result,{orders:['skill'],paused:false});continue;
  }
  if(keyboard)await press('Enter');else await click(order.focus);
  await wait(()=>!window.__brass.modal&&window.__brass.d.w.commands.some(q=>q.key==='pennant'));
  if(cargo){
   await wait(()=>document.querySelector('.bridgeCue')?.textContent.includes('浮桶'));
   assert.equal(await p.locator('.lessonSpot,.lessonShade').count(),0);
   const tip=await p.evaluate(()=>{
    const d=window.__brass.d,el=document.querySelector('.bridgeCue span'),btn=document.querySelector('[data-act="b:skill"]');
    const rect=btn.getBoundingClientRect();
    const line=document.createRange();line.selectNodeContents(el);
    return {text:el.textContent,lines:line.getClientRects().length,paused:d.paused,
     hit:btn.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)),ready:btn.classList.contains('primary')};
   });
   r.stages.push({stage:'freight-action',...tip});
   assert.ok(tip.hit&&tip.ready&&!tip.paused&&tip.lines===1,JSON.stringify(tip));
   await screenshot('freight-decoy');
   await press('g');
   await wait(()=>window.__brass.d.w.zones.some(q=>q.kind==='decoy'&&!q.team));
   await wait(()=>!document.querySelector('.bridgeCue')?.textContent.includes('浮桶'));
  }
  if(lead==='swift'){
   const received=await step(lead+'-paused','play','空格');
   assert.equal(received.paused,true);assert.equal(received.tick,order.tick);
   await press('Space');
  }
  await wait(()=>window.__brass.d.w.ships[1].officerLog?.orders>0);
  const received=await p.evaluate(()=>{
   const d=window.__brass.d,wing=d.w.ships[1];
   return {tactic:wing.watch.tactic,target:wing.watch.target,orders:wing.officerLog.orders,commands:d.w.commands.map(v=>v.key),
    paused:d.paused,guide:!!document.querySelector('.lessonSpot')};
  });
  r.stages.push({stage:lead+'-received',...received});
  assert.deepEqual(received,{tactic:cargo?'strike':'focus',target:cargo?0:3,orders:1,
   commands:cargo?['fire','pennant','skill']:['fire','pennant'],paused:false,guide:false});
  await screenshot(lead+'-received');
 }
 await begin('kite');
 await click('b:skipLesson');await wait(()=>!document.querySelector('.lessonSpot'));
 const skipped=await p.evaluate(()=>{
  const d=window.__brass.d;
  d.layout();d.updatePanel();
  return [d.w.tick,d.w.commands.length,d.paused,!!document.querySelector('#battleLesson:not([hidden])')];
 });
 assert.deepEqual(skipped,[0,0,true,false]);
 await press('q');await wait(()=>window.__brass.d.w.time>1.4);
 await press('Tab');await p.locator('.modal-signals').waitFor();
 assert.equal(await p.locator('[data-reveal="lessonFlag"]').count(),0);
 await press('Tab');await wait(()=>!window.__brass.modal);
 await begin('kite',true,false,false);
 assert.equal(await p.locator('.lessonSpot,.lessonShade').count(),0);
 assert.equal(await p.locator('#battleLesson .lessonKey kbd').innerText(),'Q');
 await screenshot('light-off');await press('q');
 await wait(()=>document.querySelector('#battleLesson .lessonKey kbd')?.textContent==='Tab');
 assert.equal(await p.locator('.lessonSpot,.lessonShade').count(),0);
 await press('Tab');await p.locator('.modal-signals').waitFor();
 assert.equal(await p.locator('[data-reveal="lessonFlag"]').count(),0);
 await press('Tab');await wait(()=>!window.__brass.modal);
 await begin('swift',false);
 assert.equal(await p.locator('#battleLesson,.lessonSpot').count(),0);
 await press('Tab');await p.locator('.modal-signals').waitFor();
 assert.equal(await p.locator('[data-reveal="lessonFlag"]').count(),0);
 await press('Tab');await wait(()=>!window.__brass.modal);
 r.stages.push({stage:'skip-and-free',skipped});
}
