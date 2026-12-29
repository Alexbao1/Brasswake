// Explicit ship identities make an old three-ship departure replayable
// after the first-campaign roster changed to the flagship and tender.
import {newCampaign} from '../src/game/campaign.js';
import {HULLS} from '../src/game/hulls.js';
import {certificate} from '../src/game/keel.js';
import {addShip} from '../src/game/company.js';

export function escortCampaign(lead='winch',count=3,seed=8723945){
 const c=newCampaign({lead,founder:{},seed});
 if(count===3&&!c.ships.some(p=>p.id===2)){
  const paper=certificate(c.birthSeed,HULLS.swift,'partner',0);
  paper.fit[1]=0;paper.paint=2;paper.flag=1;
  const next=c.nextShip;c.nextShip=2;
  const p=addShip(c,'swift','白湾领港人',{name:'追风',paper});
  p.drivetrain='sail';c.nextShip=next;
  if(!c.watch.names.includes('yan'))c.watch.names.push('yan');
  c.watch.posts[2]={captain:'yan',tactic:'guard'};
  c.watch.posts[4]={captain:'maeve',tactic:'strike'};
 }
 if(count===2&&c.ships.some(p=>p.id===2)){
  c.ships=c.ships.filter(p=>p.id!==2);delete c.watch.posts[2];
  c.watch.posts[4]={captain:'yan',tactic:'guard'};
 }
 c.ships.sort((a,b)=>a.id-b.id);
 c.fleet=count===3?[1,2,4]:[1,4];
 if(c.ships.length!==count||c.ships.at(-1).mount!==1)throw Error('Invalid sea-trial roster');
 return c;
}
