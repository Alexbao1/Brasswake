// Fixed before the v7 propulsion change. Use only recorded synthetic drills
// and disposable browser runs. Dynamic state includes physics, events, RNG,
// projectiles, orders, withdrawal and the complete outcome.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {replay} from '../src/sim/battle.js';

test('旧战斗 6 · 12 种舰型和三种实际接战，在 145 个时点按原指令重放',()=>{
 const rows=JSON.parse(readFileSync(new URL('../qa/b15/legacy6.json',import.meta.url)));
 assert.equal(rows.length,15);
 let checks=0;
 for(const {spec,commands,checks:samples} of rows){
  assert.equal(spec.rules,6);
  for(const row of samples){
   const w=replay(spec,commands.slice(0,row.n),row.tick);
   const {ships,...rest}=w;
   const dynamic={...rest,ships:ships.map(({s,points,rightPoints,...u})=>u)};
   const digest=createHash('sha256').update(JSON.stringify(dynamic)).digest('hex');
   assert.equal(w.seed,row.seed);
   assert.equal(digest,row.digest,'规则 6 · '+(spec.friends[0]?.type||spec.friends[0])+' @ '+row.tick);
   checks++;
  }
 }
 assert.equal(checks,145);
});
