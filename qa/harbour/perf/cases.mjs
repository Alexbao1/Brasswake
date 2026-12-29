import {newCampaign,engagePatrol} from '../../../src/game/campaign.js';
import {Convoy,berths,targetOf,sailTo} from '../../../src/game/voyage.js';
import {acknowledge} from '../../../src/game/lookout.js';
import {practiceSpec} from '../../../src/game/battleRules.js';
import {SCENARIOS} from '../../../src/sim/battle.js';
import {readFileSync} from 'node:fs';
const pack=JSON.parse(readFileSync(new URL('../../../src/story/lowtide.json',import.meta.url)));
const fresh=()=>newCampaign({seed:42,lead:'kite',name:'青鸟',founder:{},pack});
export function sea(key){
 const c=fresh(),v=new Convoy(c),n=v.n;
 if(key==='first'){
  n.route='e0';sailTo(n,targetOf(c,'e0'));
  for(let i=0;i<2000;i++){
   const p=targetOf(c,'e0');
   if(Math.hypot(v.lead.x-p.x,v.lead.z-p.z)<348||v.forced!=null)break;
   v.step(.5);
   if(n.report)acknowledge(n);
  }
  const err=engagePatrol(c,0,true);if(err)throw Error(err);
  return c;
 }
 const port=key==='open'?1:0;
 if(!port){
  const close=JSON.parse(readFileSync(new URL('../wood/gate.json',import.meta.url)));
  const hold=new Convoy(close);hold.step(73);return close;
 }
 n.guide=false;n.route='p1';sailTo(n,berths[1],false);
 for(let i=0;i<1570;i++){
  v.step(1);
  if(n.report)acknowledge(n);
 }
 return c;
}
const fleet=practiceSpec(SCENARIOS.find(q=>q.setup==='trafalgar'));
export function groupSpec(){return structuredClone(fleet)}
