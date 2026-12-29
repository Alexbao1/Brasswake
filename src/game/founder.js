import {HULLS,PAINTS,vessel} from './hulls.js';
import {workPaint} from './workboat.js';
import {certificate,issue,details,milling} from './keel.js';
import {addShip,stamp,entry,refit} from './company.js';
import {invoice,planOf,swap,trial} from './loadout.js';
import {hash} from '../math.js';

// One small or medium flagship and a single small salvage boat.
// The choices alter the original builder's paper, not a parallel upgrade tree.
export const FOUNDERS=['kite','freight','winch','swift'];
export const KEELS=[0,1,2,4];
// Optional fittings have the usual shipyard bill. None are exclusive to
// a starting hull. Owners can later remove, swap or reinstall them in port.
export const STARTER_FITS=[
 {name:'高桅轻帆',slot:1,index:3,note:'养护省 32%，迎风仍要换舷'},
 {name:'加长货舱',slot:2,index:2,note:'至少多 25 箱，舷甲 −8 点'},
 {name:'短膛重炮',slot:0,index:2,note:'威力升 32%，射程短 26%'}
];
export const startingFunds=free=>free?{credits:9600,steel:12,cores:2,renown:1}:{credits:6500,steel:8,cores:1,renown:1};

export function founderPaper(seed,{lead,paint,flag,tune}={}){
 const s=HULLS[FOUNDERS.includes(lead)?lead:FOUNDERS[0]];
 const q=certificate(seed,s,'founder');
 q.fit[1]=0;q.drivetrain='sail';
 if(Number.isInteger(paint)&&PAINTS[paint])q.paint=paint;
 if(Number.isInteger(flag)&&details[flag])q.flag=flag;
 if(KEELS.includes(tune))q.tune=tune;
 // Owner portrait caches use the stamp; a different pennant must not reuse
 // another rendering of the same keel. Keep weathering and shipyard stable.
 q.stamp=hash([q.stamp,q.flag].join('.'));
 return q;
}

// Hull identity survives engine installation. Switching back to the stock
// fitting later restores the sails on either starting ship.
const sailboat=v=>{v.drivetrain='sail';return v};

// The same specification is used for the contract drawing and handover.
function launchSpec(seed,o){
 const type=FOUNDERS.includes(o.lead)?o.lead:FOUNDERS[0];
 const name=typeof o.name==='string'?o.name.trim().slice(0,14):'';
 const bare=sailboat(issue(vessel(type,1,name),founderPaper(seed,o)));
 bare.keel.firstName=bare.name;
 let plan=planOf(bare);
 for(const [key,{slot,index}] of STARTER_FITS.entries()){
  if(Array.isArray(o.parts)&&o.parts.includes(key))plan=swap(plan,slot,index);
 }
 return {bare,plan};
}

function tenderPaper(seed,flagship){
 const q=certificate(seed,HULLS.swift,'partner',1);
 // Keep the two Swifts legible even if the player picks the tender's colours.
 q.fit[1]=0;q.drivetrain='sail';q.paint=flagship.paint===1?2:1;q.flag=flagship.keel.flag===3?1:3;
 q.stamp=hash([q.stamp,q.flag].join('.'));
 return q;
}
export const tenderName=flagName=>flagName==='拾潮'?'拾潮艇':'拾潮';
const rigTender=v=>{
 v.mount=1;v.mounts=3;v.division=2;return sailboat(v);
};

export function founderPreview(seed,o={},free=false){
 const {bare,plan}=launchSpec(seed,o);
 const bill=invoice(bare,plan),funds=startingFunds(free);
 for(const k of ['credits','steel','cores'])funds[k]-=bill[k];
 const flagship=trial(bare,plan);
 for(const {slot,i} of bill.items)flagship.owned[slot]|=1<<i;
 const tender=rigTender(issue(vessel('swift',4,tenderName(bare.name)),tenderPaper(seed,flagship)));
 return {flagship,tender,funds,bill};
}

export function createFounders(c,o={}){
 if(c.ships.length||c.nextShip!==1)throw new Error('商会已有船籍');
 const {bare,plan}=launchSpec(c.birthSeed,o);
 Object.assign(c,startingFunds(c.bonus));
 const f=sailboat(addShip(c,bare.type,'创始旗舰',{name:bare.name,paper:bare.keel}));
 stamp(c,f,'船台签字 · '+milling[f.keel.tune].name+' · '+workPaint(f).name+' · '+details[f.keel.flag]);
 const err=refit(c,f,plan);
 if(err)throw new Error(err);
 // Keep the salvage boat's familiar number. #2 and #3 belong to older
 // opening rosters. Never instantiate them or grant their collection entries.
 c.nextShip=4;
 if(!c.firstRun)registerTender(c,f);
 return f;
}

export function registerTender(c,f){
 const b=rigTender(addShip(c,'swift','湾岸打捞队',{name:tenderName(f.name),paper:tenderPaper(c.birthSeed,f)}));
 stamp(c,b,'装设侧锚绞盘 · 腾出六箱舱位用于打捞作业');
 return b;
}

export function foundersLog(c){
 const [f,t]=c.ships;
 if(!t)return entry(c,'商会成立 · '+c.company,'你接过了「'+f.name+'」的舵。第一趟，先去白鲸湾外找货。','航行');
 entry(c,'商会成立 · '+c.company,'你掌舵「'+f.name+'」，梅芙驾驶「'+t.name+'」跟船打捞。严海在港里等你派船。','航行');
}
