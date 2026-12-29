import test from 'node:test';
import assert from 'node:assert/strict';
import {runMatrix,edgeSweep,observe,prepareTrial,press} from '../tools/weapon-trials.mjs';
import {BATTLE_RULES} from '../src/game/battleRules.js';

test('单键海试报告与当前舰桥开炮流程按规则分开',()=>{
 const sample={type:'kite',bearing:'line',steps:1,retainWorld:true};
 const old=observe(sample);
 assert.equal(old.world.rules,12);
 assert.equal(observe({...sample,key:'G'}).world.rules,BATTLE_RULES);
 const now=prepareTrial(sample);
 assert.equal(now.rules,BATTLE_RULES);
 const n=now.commands.length;
 assert.throws(()=>press(now,'Q'),/water click/);
 assert.equal(now.commands.length,n);
 assert.equal(runMatrix({types:['kite'],paths:false}).length,4);
 assert.equal(edgeSweep({types:['kite']}).tested,32);
});
