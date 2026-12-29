// Keep B's baseline, code, and measurements untouched. Run their independent
// acceptance suite and include the original 16 + 64 reserve parking cases.
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {turns,SEEDS} from './tactics-review.mjs';
const test=spawnSync(process.execPath,['--test','tests/tactics-review.test.mjs','tests/contact.test.mjs'],{
 stdio:'inherit',env:{...process.env,BRASSWAKE_TACTICS_ACCEPT:'1'}
});
if(test.status!==0)process.exit(test.status??1);
const samples=[];
let n=0,failed=0,worst=0,near=0;
const fleets={light:Array(4).fill('kite'),mixed:['swift','heron','bastion','regent'],slowHead:['regent','heron','bastion','swift'],heavy:['crown','crown','bastion','crown']};
for(const [kind,ships] of Object.entries(fleets))for(const mirror of [false,true]){
 if(!mirror&&['slowHead','heavy'].includes(kind))continue;
 for(let wind=mirror?22.5:0;wind<360;wind+=45)for(const transfer of (mirror?[false,true]:[false])){
  const r=turns(SEEDS[mirror?1:0],ships,wind*Math.PI/180,transfer,mirror?{seconds:330,route:[[120,101],[120,610],[655,610]]}:undefined);
  const late=r.samples.filter(x=>x.time>=r.time+40);
  const peak=late.length&&r.time?Math.max(...late.map(x=>x.gap)):9999;
  if(peak>32){failed++;console.log(kind,wind,transfer,peak,r.time,late.slice(0,1),late.at(-1))}
  samples.push({kind,wind,mirror,transfer,peak,near:r.near,arrival:r.time,after40:late.length});
  near+=r.near;worst=Math.max(peak,worst);n++;
 }
}

const summary={failed,n,worst,near};
mkdirSync('qa',{recursive:true});
writeFileSync('qa/follow-check.json',JSON.stringify({summary,samples},null,2)+'\n');
console.log('Mixed-speed line tests',summary);
assert.equal(n,80);assert.equal(failed,0);assert.equal(near,0);
