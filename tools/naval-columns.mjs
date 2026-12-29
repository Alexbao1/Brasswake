// Reuse the existing 80-case acceptance grid without writing to the shared
// qa/follow-check.json. Also retain maximum step, heading-transfer and the
// worst late station sample for inspection.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {SEEDS,turns} from './tactics-review.mjs';
import {BATTLE_RULES} from '../src/game/battleRules.js';
const name=process.argv[2];
if(name)assert.match(name,/^[a-z0-9_-]+$/i);
const fleets={light:Array(4).fill('kite'),mixed:['swift','heron','bastion','regent'],
 slowHead:['regent','heron','bastion','swift'],heavy:['crown','crown','bastion','crown']};
const rows=[];
for(const [kind,ships] of Object.entries(fleets)){
 for(const mirror of [false,true]){
  if(!mirror&&(kind==='slowHead'||kind==='heavy'))continue;
  const route=mirror?{seconds:330,route:[[120,101],[120,610],[655,610]]}:undefined;
  const seed=SEEDS[+mirror];
  for(let i=0;i<8;i++)for(const transfer of mirror?[false,true]:[false]){
   const wind=45*i+(mirror?22.5:0);
   const {time,samples,near,maxMove,movingPeak,inherit,tailLag,final}=turns(seed,ships,wind*Math.PI/180,transfer,route);
   const after=samples.filter(x=>time>0&&x.time>=time+40);
   const worst=after.reduce((prev,v)=>!prev||prev.gap<v.gap?v:prev,null);
   const peak=worst?.gap??Infinity;
   const failed=near>0||peak>32||transfer&&!inherit?.copied||after.some(q=>Math.abs(q.last.speed)>.15);
   rows.push({kind,seed,mirror,wind,transfer,arrival:time,near,maxMove,movingPeak,tailLag,peak,at:worst?.time,
    tailSpeed:final.at(-1).speed,lateSpeed:Math.max(...after.map(v=>Math.abs(v.last.speed))),
    copied:inherit?.copied,count:after.length,failed,...(failed?{after,final}:{})});
  }
 }
}
const summary=Object.keys(fleets).map(kind=>{
 const a=rows.filter(r=>r.kind===kind),max=k=>Math.max(...a.map(r=>r[k]));
 return {kind,n:a.length,transfers:a.filter(r=>r.copied).length,near:a.reduce((n,r)=>n+r.near,0),
  failures:a.filter(r=>r.failed).length,worstLate:max('peak'),maxMove:max('maxMove'),maxMovingGap:max('movingPeak')};
});
console.table(summary);
if(name)writeFileSync(new URL('../qa/b15/'+name+'.json',import.meta.url),JSON.stringify({rules:BATTLE_RULES,fleets,summary,rows},null,1)+'\n',{flag:'wx'});
assert.equal(rows.length,80);
assert.deepEqual(rows.filter(r=>r.failed).map(({kind,wind,transfer,peak,near,copied})=>({kind,wind,transfer,peak,near,copied})),[]);
