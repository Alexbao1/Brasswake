import {vessel} from './hulls.js';
import {canRigSails} from './propulsion.js';
import {patrolOrigin} from './shipOrigins.js';

export const PATROLS=[
 {name:'盐滩私掠者',setup:'cross',tip:'两艘轻型私掠船抢收渔网。先让炮手占到上风。',enemies:['swift','freight'],ai:'line',reward:1530,steel:3,cores:0},
 {name:'受阻的邮路',setup:'reef',tip:'对方躲在岛链后。用火箭弹和照明弹支援穿插。',enemies:['weaver','manta','kite','swift'],goal:'flag',reward:3270,steel:5,cores:1},
 {name:'孤灯值守',setup:'meeting',tip:'保护自己的旗舰 145 秒，或提前击溃来敌。',enemies:['regent','layer','hive','crown','choir'],goal:'survive',limit:145,weather:'mist',reward:5350,steel:7,cores:2},
 {name:'破晓前的王庭',setup:'trafalgar',tip:'敌方王庭携授时旗舰全速南下。建议主队至少两列，每列四艘。',enemies:['citadel','clock','osprey','vigil','organ','bastion','lance','regent','regent','prism'],ai:'line',weather:'dusk',reward:10600,steel:13,cores:4}
];

// Actual hulls by station, not a skin on top of a steam engine. Keep the
// old mission templates for practice, old careers and archived battles.
// Each replacement fits inside the old station's patrol clearance and
// can keep its prescribed speed. Unlisted stations keep their specialists.
const sailStations=[
 {0:'swift',1:'freight'},                    // net tender and its picket
 {0:'swift',1:'winch'},                      // southern boarding party
 {1:'winch',2:'kite',3:'swift'},             // fog: grapple the mail ship
 {2:'kite',3:'swift'},                       // keep the manta on the south run
 {2:'kite',4:'swift'},                       // flanking the layer and crown
 {2:'swift',4:'kite',7:'winch',8:'freight'}  // advance screen and rear train
];
export function sailingPatrol(p){
 const changes=sailStations[p.id];
 if(!changes)return p;
 const types=p.types.map((type,i)=>changes[i]??type);
 return {...p,types,sailSlots:Object.keys(changes).map(Number)};
}

function patrolHull(type,id,faction,sail){
 const hull=vessel(type,id);
 if(faction)hull.faction=faction;
 if(sail)hull.drivetrain='sail';
 return hull;
}
export function patrolBoat(p,i){
 return patrolHull(p.types[i],-10-p.id*20-i,patrolOrigin(p.id),p.sailSlots?.includes(i));
}
// Keep enemies as type keys for prize checks. Save a detached list of
// station numbers: replay must never consult today's sailing roster.
export function freezePatrol(spec,p){
 if(!p.sailSlots?.length)return;
 spec.enemies=p.types.slice();
 spec.enemySails=p.sailSlots.slice();
}
export function validEnemySails(spec){
 const slots=spec.enemySails;
 if(slots===undefined)return true;
 if(spec.cruise!==true||!Number.isInteger(spec.rules)||spec.rules<10||
    !Array.isArray(spec.enemies)||!Array.isArray(slots)||
    !slots.length||slots.length>spec.enemies.length)return false;
 let last=-1;
 for(const i of slots){
  if(!Number.isInteger(i)||i<=last||!canRigSails(spec.enemies[i]))return false;
  last=i;
 }
 return true;
}
export function battlePatrolBoat(spec,i,id){
 const type=spec.enemies[i];
 return spec.enemySails.includes(i)?patrolHull(type,id,spec.enemyFaction,true):type;
}
