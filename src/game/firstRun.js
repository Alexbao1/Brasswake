// Career-only milestones. The practice boat, historical careers and battle
// playback have no such record and must never acquire another partner.
import {detailTarget} from './seaDetail.js';
import {registerTender} from './founder.js';
import {entry} from './company.js';
import {addAtAnchor} from './seaLog.js';
import {STANDING} from './captains.js';
import {board,validCell} from './seaOrders.js';

export const NOTE_LIMIT=12000;
const lessons=['letter','sight','wind','weigh','sail','steer','cruise','lift','done','skip'];
const steps=['away','hail','post','place','hoist','reply','done'];
export const freshWatch=()=>({v:2,lesson:'letter',crew:'away',ship:0});

export function checkFirstRun(c){
 if(c.notebook!=null&&(typeof c.notebook!=='string'||c.notebook.length>NOTE_LIMIT))return false;
 const f=c.firstRun;
 if(f==null)return true;
 if(![1,2].includes(f.v)||f.v===2&&f.crew==='hail'||!lessons.includes(f.lesson)||!steps.includes(f.crew)||!Number.isSafeInteger(f.ship))return false;
 if(!f.ship)return ['away','hail'].includes(f.crew)&&!c.watch.names.includes('maeve')&&
  !c.ships.some(v=>v.origin==='湾岸打捞队')&&c.ships.some(v=>v.id===1&&v.keel.source==='founder');
 return !['away','hail'].includes(f.crew)&&c.watch.names.includes('maeve')&&
  c.ships.some(v=>v.id===f.ship&&v.type==='swift'&&v.origin==='湾岸打捞队');
}

const atRest=c=>c.cruise?.underway&&c.cruise.anchor==='down'&&!c.cruise.job&&
 !c.cruise.report&&!c.battle&&!c.encounter;

export function hailSalvors(c,before=false){
 const f=c.firstRun,n=c.cruise;
 if(f?.v!==1||f.crew!=='away'||!atRest(c)||!(n.collected.length||Object.keys(n.cacheRest||{}).length||before&&detailTarget(c)?.id===0))return false;
 f.crew='hail';
 if(f.lesson!=='skip')f.lesson='done';
 return true;
}

function enlist(c,atSea){
 const f=c.firstRun,lead=c.ships.find(s=>s.id===1);
 if(!f||!lead||f.ship||c.watch.names.includes('maeve')||c.ships.some(v=>v.origin==='湾岸打捞队'))return null;
 const v=registerTender(c,lead);
 f.ship=v.id;
 c.watch.names.push('maeve');
 c.watch.posts[v.id]={captain:'maeve',tactic:'guard'};
 if(atSea)addAtAnchor(c);
 entry(c,'梅芙带着「'+v.name+'」入队',atSea?'她把绞盘的铁钩挂上了舷边。要捞箱子，升旗叫她。':'湾岸打捞队正缺一条带路的大船。梅芙把船开了来，打算跟你一起出海。','航行');
 if(f.lesson!=='skip')f.lesson='done';
 f.crew=f.lesson==='skip'?'done':'post';
 return v;
}

export function takeOnPartner(c){
 if(c.firstRun?.v!==1||c.firstRun.crew!=='hail'||!atRest(c)||c.fleet.length!==1||c.cruise.fleet.length!==1)return null;
 return enlist(c,true);
}

// New careers meet Maeve here only. A failed approach grants nothing.
// Version 1 records may already have an open invitation or a serving partner.
export function harbourWelcome(c){
 const f=c.firstRun;
 if(!f||c.cruise?.underway)return;
 if(!f.ship)enlist(c,false);
 if(f.crew!=='done')f.crew='post';
}

export function postPartner(c,tactic){
 const f=c.firstRun;
 if(f?.crew!=='post'||!atRest(c)||!STANDING.includes(tactic)||c.fleet[1]!==f.ship)return false;
 const p=c.watch.posts[f.ship];
 if(!p||p.captain!=='maeve')return false;
 p.tactic=tactic;
 f.crew='place';
 return true;
}
export function placePartner(c,cell){
 const f=c.firstRun,n=c.cruise;
 if(f?.crew!=='place'||!atRest(c)||!validCell(cell)||c.fleet[1]!==f.ship||n.signal)return false;
 const grid=board(c);
 if(Object.entries(grid).some(([id,k])=>+id!==f.ship&&k===cell))return false;
 grid[f.ship]=cell;n.custom=grid;
 // Custom design and execution are separate. Until the answered signal
 // is lowered no captain changes station and no hull is moved.
 f.crew=n.form==='custom'?'done':'hoist';
 return true;
}

export function bypassLesson(c){
 const f=c.firstRun;
 if(!f)return;
 f.lesson='skip';
 if(f.crew==='hail')takeOnPartner(c);
 if(f.ship)f.crew='done';
}
