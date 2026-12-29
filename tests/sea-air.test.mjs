import test from 'node:test';
import assert from 'node:assert/strict';
import {waterWeather,seaWind,fronts,movingFront} from '../src/game/weather.js';
import {createBattle,step,replay} from '../src/sim/battle.js';
import {contactAir,validAir,tacticalSky} from '../src/sim/seaWeather.js';
import {localFlow} from '../src/game/voyage.js';

const time=5062.5,point=movingFront(fronts.at(-1),1,time);
const skyOrigin=contactAir({time,fleet:[point],day:1});
const spec={friends:['swift'],enemies:['kite'],rules:8,seaTrack:true,cruise:true,skyOrigin,wind:seaWind(1,time,1)};

test('海战沿用航海的雨云、阵风、夜色和船钟，战术坐标变换不改变天气',()=>{
 const w=createBattle(spec),flag=w.ships[0],at=w.atSea;
 assert.ok(validAir(w.skyOrigin));
 assert.deepEqual(w.skyOrigin,skyOrigin);
 assert.equal(w.weather,'squall');assert.equal(w.wind,spec.wind);
 for(const offset of [0,1480,1940,2130,4100]){
  const p={x:point.x+offset,z:point.z},q={x:flag.x+offset,z:flag.z};
  const air=tacticalSky(skyOrigin,0,q,at);
  const weather=waterWeather(p,time,1,null,true);
  assert.deepEqual(air.p,p);
  assert.equal(air.wind,localFlow(p,time,1,weather).wind);
  assert.equal(air.front,weather.zone?.kind||'');
  assert.equal(air.bank?.id,weather.bank?.id);
  if(offset===4100){
   assert.equal(air.weather,'moon');
   assert.equal(tacticalSky({...skyOrigin,time:120},0,q,at).weather,'fair');
  }
 }
 step(w,155);
 assert.notEqual(w.wind,spec.wind);
 const r=replay(spec,w.commands,w.tick);
 assert.equal(r.wind,w.wind);assert.equal(r.weather,w.weather);
 assert.deepEqual(r.ships.map(u=>[u.x,u.z,u.speed,u.h]),w.ships.map(u=>[u.x,u.z,u.speed,u.h]));
});

test('无接战天象的旧海战保留自己的风向，异常或无效的观测不进入战术天空',()=>{
 for(const air of [undefined,{...skyOrigin,day:0},{...skyOrigin,time:-1},{...skyOrigin,x:NaN}]){
  const w=createBattle({...spec,skyOrigin:air,weather:'mist',wind:.1});
  step(w,15);assert.equal(w.wind,.1);assert.equal(w.weather,'mist');assert.equal(w.skyOrigin,undefined);
 }
});
