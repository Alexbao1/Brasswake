// Aggregate committed test traces. The routes and charge are paired by
// day. Do not rerun the simulation just to inspect or publish a summary.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {FOUNDERS} from '../src/game/founder.js';
const read=name=>JSON.parse(readFileSync(new URL('../qa/world/'+name+'.json',import.meta.url),'utf8').trim());
const count=(rows,fn)=>rows.filter(fn).length;
const sum=(rows,fn)=>rows.reduce((s,x)=>s+fn(x),0);
const range=(rows,fn)=>[Math.min(...rows.map(fn)),Math.max(...rows.map(fn))];
const joined=read('transit-relay');
const legs=['home','coast','lee'].map(id=>{
 const q=joined.filter(r=>r.id===id);
 assert.deepEqual(q.map(r=>r.day),Array.from({length:12},(_,i)=>i+1));
 for(const r of q){
  assert.equal(r.rate,1);assert.equal(r.step,.05);
  assert.equal(r.calls.length,id==='home'?0:id==='coast'?2:4);
  if(id==='home')continue;
  const first=r.calls[0];
  assert.equal(first.site,'A2');assert.equal(first.anchor,'down');
  assert.ok(first.bargeM<=190&&first.speedKn<.49&&first.provisions>0);
 }
 return {id,arrived:count(q,r=>r.reason==='arrived'),warnings:count(q,r=>r.reports.length),
  intercepted:q.filter(r=>r.reason==='intercepted').map(r=>r.day),contacts:sum(q,r=>r.collisions),
  day4minutes:Math.round(q[3].seconds/60)};
});
const stops=joined.flatMap(r=>r.calls).filter(p=>p.site==='A2');
const news=Object.fromEntries(['active','quiet','unknown'].map(k=>[k,count(stops,p=>p.news===k)]));
const visible=read('meal-approach-lit');
const beacon={lamp:count(visible,p=>p.at?.lamp),ladder:count(visible,p=>p.at?.ladder),trial:count(visible,p=>p.order),
 north:count(visible,p=>p.order?.[0]?.outcome==='served'),westOfNorth:count(visible,p=>p.order?.[1]?.outcome==='served')};
function summary(q){
 const ok=q.filter(r=>r.outcome==='served');
 for(const r of ok){
  assert.ok(r.actions.length>0&&r.turnAt<r.seenAt&&r.seenAt<r.seconds);
  assert.ok(r.sightGap<=1550&&r.atAnchorM<=190);
  assert.equal(r.collisions,0);
 }
 const report={runs:q.length,served:ok.length,actions:sum(q,r=>r.actions.length),asks:sum(q,r=>r.fixes.length),
  fixes:sum(q,r=>count(r.fixes,f=>f.fixed)),collisions:sum(q,r=>r.collisions),
  failures:q.filter(r=>r.outcome!=='served').map(r=>[r.ship,r.day,r.outcome])};
 if(ok.length){
  report.orders=range(ok,r=>r.actions.length);report.rangeAtAnchor=range(ok,r=>r.atAnchorM);
  report.sailing=range(ok,r=>Math.round(r.seenAt-r.turnAt));
  if(ok[0].frameSec)report.nominalSeconds=range(ok,r=>r.frameSec);
 }
 return report;
}
const groups=['meal-paper','meal-patient','meal-relaxed','meal-fast'].map(source=>{
 const boats=source==='meal-fast'?['kite','freight']:FOUNDERS;
 const rows=boats.map(k=>read(source+(source==='meal-paper'&&k==='kite'?'':'-'+k)));
 for(const q of rows)assert.deepEqual(q.map(r=>r.day),source==='meal-fast'?[1,2,3,4,6,9,12]:Array.from({length:12},(_,i)=>i+1));
 return {source,total:summary(rows.flat()),ships:rows.map(q=>({name:q[0].ship,...summary(q)}))};
});
console.log(JSON.stringify({legs,news,beacon,groups},null,2));
