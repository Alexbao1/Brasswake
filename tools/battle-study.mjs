// Instrument only a verified, isolated desktop study unpack. Measurements
// stay on this one WebView. No user profile, dev server or remote inspector.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

function installBattleMeter(trial){
 const clock=()=>performance.now(),ms=n=>Math.round(10*n)/10;
 const rows=[],long=[],portraits=[];
 // Compare the former panel painting with the current build. All CSS
 // variants keep the same battle, controls, saves, audio and durations.
 const fleet='.bridgeView .combatFleet :is(#bridgeTeam,#signalState,#bridgeCrew){will-change:auto!important}';
 const dial='.bridgeView .logFace{will-change:auto!important}';
 const keys='.bridgeView .bridgePlay,.bridgeView .battleStrip .btn{transition:color .13s,background .15s,box-shadow .15s,border-color .13s,transform .18s!important}';
 const styles={before:fleet+dial+keys,'fleet-only':dial+keys,'fast-play':dial,full:''};
 if(styles[trial]){
  const rule=document.createElement('style');
  rule.textContent=styles[trial];
  document.head.append(rule);
 }
 let r,step,prev,previousPrograms=0;
 const changes=[];
 new MutationObserver(list=>{
  for(const m of list){
   if(changes.length>=14)break;
   if(!m.target.closest?.('.bridgeView'))continue;
   const host=m.target;
   const label=host.id||host.dataset.act||String(host.className).slice(0,20);
   changes.push(label+' '+host.textContent.trim().replace(/\s+/g,' ').slice(0,84));
  }
 }).observe(document.querySelector('#screen'),{childList:true,subtree:true});
 if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
  new PerformanceObserver(entries=>{
   for(const e of entries.getEntries())long.push([e.startTime,ms(e.duration),e.name]);
  }).observe({type:'longtask'});
 }
 window.__wakeBattleStages=begin=>{
  const batch=rows.filter(q=>q.at>=begin);
  const spikes=batch.filter(q=>!q.outcome&&(q.gap>=22||q.cpu>=16||q.add>0)).slice(0,12);
  const settled=batch.find(q=>q.outcome);
  if(settled)spikes.push(settled);
  const result={
   frames:batch.length,bank:batch[0]?.bank,state:batch[0]?.state,
   portraits:portraits.filter(p=>p.start>=begin).map(p=>({...p,start:ms(p.start-begin)})),
   maxCpu:Math.max(0,...batch.map(q=>q.cpu)),
   long:long.filter(([at])=>at>=begin).map(([at,...s])=>[ms(at-begin),...s]),
   spikes:spikes.map(({end,...q})=>({...q,at:ms(q.at-begin)}))
  };
  rows.length=0;long.length=0;
  return result;
 };
 return {
  begin(now,game){
   const at=clock(),d=game.d,w=d.w,renderer=d.view.renderer;
   r={at,gap:prev?ms(at-prev.end):0,late:ms(at-now),t:ms(w.time),tick:w.tick,
    rate:d.rate,programs:renderer.info.programs.length,bank:game.audio.bank?.buffers.size,state:game.audio.ctx?.state,
    prev:prev?[prev.t,prev.cpu,prev.add,prev.mirror,prev.events,prev.draw]:null};
   if(changes.length)r.changed=changes.splice(0);
   if(r.gap>=22)performance.mark('wake-gap-'+r.tick+'-'+r.gap);
   if(r.gap>=22)r.changeBefore=rows.slice(-16).filter(q=>q.changed).map(q=>[ms(at-q.at-r.gap),q.changed]);
   step=at;
  },
  print(start,ready,type){
   portraits.push({start,type,init:ms(ready-start),draw:ms(clock()-ready)});
  },
  mark(k){
   if(!r)return;
   const t=clock();
   r[k]=ms(t-step);
   step=t;
  },
  end(game){
   const at=clock(),d=game.d;
   if(!r||!d)return;
   const w=d.w,v=d.view,renderer=v.renderer,programs=renderer.info.programs.length;
   r.end=at;r.cpu=ms(at-r.at);r.add=programs-previousPrograms;
   if(w.outcome)r.outcome=true;
   r.mirror=ms(v.ocean.u.mirrorOn.value);r.events=w.events.slice(-3).map(e=>e.kind).join(',');
   previousPrograms=programs;prev=r;
   if(rows.length>4000)rows.splice(0,1000);
   rows.push(r);
   r=null;
  }
 };
}

export function battleProbe(root,trial='full'){
 if(!['before','fleet-only','fast-play','full','report-lite'].includes(trial))throw Error('无法识别实机对照');
 const edits=new Map([
  ['src/main.js',[
   ['const game=new Brasswake();','const game=new Brasswake();window.__wakeMeter=('+installBattleMeter.toString()+')('+JSON.stringify(trial)+');'],
   ['this.d.frame(dt);','window.__wakeMeter.begin(now,this);this.d.frame(dt);window.__wakeMeter.end(this);'],
   ['this.focusStack.render(this.modal,this.modal?dialog(this):\'\',this.page,()=>this.restoreScroll());',"const output=this.modal?dialog(this):'';window.__wakeMeter?.mark('compose');this.focusStack.render(this.modal,output,this.page,()=>this.restoreScroll());window.__wakeMeter?.mark('layout');"],
   ['const error=settle(c,result);', "const error=settle(c,result);window.__wakeMeter.mark('settlement');"],
   ['report=c.reportBattle;this.afterList=c.ships.slice(n);',"window.__wakeMeter.mark('checkpoint');report=c.reportBattle;this.afterList=c.ships.slice(n);"],
   ["d.afterImpact(()=>this.show('report',report));","window.__wakeMeter.mark('clearScreen');d.afterImpact(()=>this.show('report',report));window.__wakeMeter.mark('resultPanel');"]
  ]],
  ['src/game/campaign.js',[
   ['if(atSea)afterActionPlot(c,spec,result);',"window.__wakeMeter.mark('results');if(atSea)afterActionPlot(c,spec,result);window.__wakeMeter.mark('drift');"],
   ['advanceDay(c,won?1:2);',"advanceDay(c,won?1:2);window.__wakeMeter.mark('economy');"]
  ]],
  ['src/ui/archive.js',[
   ['const raw=serialized(c);',"const raw=serialized(c);window.__wakeMeter?.mark('serialize');"],
   ["return write('slot.'+i,raw)&&get('slot.'+i)===raw;","const ok=write('slot.'+i,raw);window.__wakeMeter?.mark('write');const result=ok&&get('slot.'+i)===raw;window.__wakeMeter?.mark('readBack');return result;"]
  ]],
  ['src/ui/portraits.js',[
   ['if(!target){queued=false;return}',trial==='report-lite'?"if(!target||target.closest('.modal-report')){queued=false;return}":'if(!target){queued=false;return}'],
   ['const url=await studio.draw(v,featured?0:1);',"const start=performance.now();const work=studio.draw(v,featured?0:1);window.__wakeMeter?.print(start,performance.now(),v.type);const url=await work;"]
  ]],
  ['src/ui/command.js',[
   ['this.selection=this.selection.filter(id=>live(w,id));',"window.__wakeMeter.mark('sim');this.selection=this.selection.filter(id=>live(w,id));"],
   ['this.camera(dt);this.events();',"this.camera(dt);this.events();window.__wakeMeter.mark('eventsCpu');"],
   ['v.render(presentation,this.frames?.dt??w.time-prev);',"window.__wakeMeter.mark('deck');v.render(presentation,this.frames?.dt??w.time-prev);window.__wakeMeter.mark('draw');"],
   ['  this.hud.draw(presentation);',"  this.hud.draw(presentation);window.__wakeMeter.mark('hud');"],
   ['this.a.battleEnd(w.outcome);',"window.__wakeMeter.mark('finishFrame');this.a.battleEnd(w.outcome);"]
  ]],
  ['src/view/sea.js',[
   ['this.ocean.reflect(this.renderer,this.camera);',"if(this.picture.w)window.__wakeMeter.mark('scene');this.ocean.reflect(this.renderer,this.camera);if(this.picture.w)window.__wakeMeter.mark('water');"]
  ]]
 ].map(([f,e])=>[resolve(root,f),e]));
 return {name:'desktop-battle-meter',setup(build){
  build.onLoad({filter:/[/\\](main|command|sea|campaign|archive|portraits)\.js$/},async({path})=>{
   if(!edits.has(path))return;
   let contents=await readFile(path,'utf8');
   for(const [a,b] of edits.get(path)){
    if(contents.split(a).length!==2)throw Error('请核对战斗测量位置 '+a);
    contents=contents.replace(a,()=>b);
   }
   return {contents,loader:'js'};
  });
 }};
}
