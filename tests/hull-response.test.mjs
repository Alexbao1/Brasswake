import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {vessel,stats} from '../src/game/hulls.js';
import {newCampaign} from '../src/game/campaign.js';
import {hullResponse,shipSize} from '../src/game/shipSize.js';
import {advanceDrive} from '../src/sim/navalMotion.js';

const types=['swift','kite','winch','freight','regent','citadel'];
const hulls=types.map((t,i)=>stats(i<4?newCampaign({lead:t,founder:{}}).ships[0]:vessel(t,1)));
const wind=Math.PI/2;
function trial(s,lading,dt=.05){
 s={...s,lading};
 const accelerating={speed:0,h:0},turning={speed:6,h:0},sliding={speed:6,h:0};
 let launch=0,coast=0,helm=0,first=0,turn=0,distance=0;
 for(let j=1;j<100/dt;j++){
  advanceDrive(accelerating,s,{speed:s.speed,wind},dt);
  advanceDrive(sliding,s,{speed:0,wind},dt);
  advanceDrive(turning,s,{speed:6,wind,helm:1},dt);
  const time=j*dt;
  coast+=sliding.speed*dt;distance+=turning.speed*dt;
  if(!launch&&accelerating.speed>=6)launch=time;
  if(!helm&&turning.wheel===1)helm=time;
  if(j===Math.round(3/dt))first=turning.h;
  if(turning.h>=wind){turn=time;break}
 }
 assert.ok(helm&&launch&&turn&&first>0&&sliding.speed===0);
 return {launch,coast,first,helm,turn,radius:distance/wind};
}

test('同一艘鸢尾只改变尺寸，小艇更快起步、早有舵效、短滑行，重舰转弯更宽',()=>{
 const sizes=[hulls[0],hulls[1],hulls[4]];
 assert.deepEqual(sizes.map(shipSize),['小型','中型','大型']);
 for(const dt of [1/30,.05,.15])for(const load of [0,1]){
  const [small,medium,large]=sizes.map(({length,beam})=>trial({...hulls[1],length,beam},load,dt));
  for(const key of ['launch','coast','helm','turn','radius']){
   assert.ok(small[key]<medium[key]&&medium[key]<large[key],key);
  }
  assert.ok(small.first>medium.first*1.15&&medium.first>large.first*1.18);
  assert.ok(large.coast>small.coast*2);
 }
});

test('四款首船和两款重舰 · 满载增加加速、滑行和转弯用时，操作舵轮本身没有延迟',()=>{
 const actual=[];
 for(const s of hulls){
  const empty=trial(s,0),full=trial(s,1);
  assert.ok(full.launch>empty.launch*1.22&&full.coast>empty.coast*1.28,s.frame);
  assert.ok(full.turn>empty.turn*1.04&&full.radius>empty.radius*1.04,s.frame);
  assert.ok(full.first<empty.first*.96,s.frame);
  assert.equal(full.helm,empty.helm);
  actual.push(empty);
 }
 assert.ok(actual[0].coast<actual[1].coast&&actual[1].coast<actual[4].coast);
 assert.ok(actual[0].turn<actual[1].turn&&actual[1].turn<actual[4].turn);
});

test('同长船加宽也影响惯性，尺寸标签边界不造成操控突变',()=>{
 const base=hulls[1];
 assert.ok(hullResponse({...base,beam:9})<hullResponse({...base,beam:15}));
 for(const threshold of [55,80]){
  const a={...base,length:threshold-.001},b={...base,length:threshold+.001};
  assert.notEqual(shipSize(a),shipSize(b));
  assert.ok(Math.abs(hullResponse(a)-hullResponse(b))<.0001);
 }
});

test('旧存档无风参数 · 六种尺寸和载货条件的 36 组固定动作与调整前快照一致',()=>{
 const tape=JSON.parse(readFileSync(new URL('../qa/navigation/handling/legacy-no-wind.json',import.meta.url)));
 for(const {s,snapshots} of tape.profiles){
  const u={h:0,speed:0,shaft:0,wheel:0,rudder:0};
  for(const [i,[ticks,speed,helm]] of tape.orders.entries()){
   for(let j=0;j<ticks;j++)advanceDrive(u,s,{speed,helm},tape.dt);
   for(const k of tape.keys)assert.ok(Math.abs(u[k]-snapshots[i][k])<1e-11,k);
  }
 }
 assert.equal(tape.profiles.length*tape.orders.length,36);
});
