import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {readFile} from 'node:fs/promises';
import {dipperChart} from '../src/ui/northCard.js';
import {starsFrom} from '../src/view/starAtlas.js';
import {skyUniforms,moveSky} from '../src/view/skyVolume.js';
import {airColumn,skyDepth,side,levels,vapour} from '../src/game/cloudField.js';
import {watchSky,reduceSight,polaris,siderealDay,horizontal} from '../src/game/almanac.js';
import {skyPosition,beginSight,traverse} from '../src/game/reckoning.js';
import {instruments,sightLine} from '../src/game/sextant.js';
import {D,dist,angle} from '../src/math.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';

const catalog=JSON.parse(await readFile(new URL('../assets/night-sky.json',import.meta.url),'utf8'));
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
test('星表 · 全部可见恒星用同一坐标架，含北辰，天狼星最亮',()=>{
 const g=starsFrom(catalog),p=g.attributes.position,u=Object.fromEntries(Object.entries(skyUniforms()).map(([k,value])=>[k,{value}]));
 assert.equal(g.userData.bear.length,7);
 assert.equal(g.userData.bear[0],catalog.stars[catalog.polaris]);
 const charts=new Set();
 for(let hour=0;hour<24;hour++){
  const svg=dipperChart(watchSky(hour*375,{x:50345,z:-13800}),g.userData.bear);
  assert.doesNotMatch(svg,/NaN|Infinity/);
  assert.equal(svg.match(/<circle /g)?.length,8);
  charts.add(svg);
 }
 assert.equal(charts.size,24);
 assert.equal(p.count,8920);assert.equal(g.attributes.photometry.count,p.count);
 assert.deepEqual(catalog.stars[catalog.polaris].slice(0,2),[polaris.ra,polaris.dec]);
 assert.equal(g.attributes.photometry.getX(0).toFixed(2),'-1.44');
 assert.equal(vapour().length,side*side*levels);
 const d=new Vector3();
 for(const time of [0,5062.5,7499.1,42015]){
  for(const point of [{x:-72000,z:-82000},{x:0,z:0},{x:134000,z:79350}]){
   const sky=watchSky(time,point),air=airColumn(time,point,.16);
   moveSky(u,sky,air);
   close(u.starFrame.value.determinant(),1);
   for(const i of [0,1,8,103,240,5307,8919,catalog.polaris]){
    d.fromBufferAttribute(p,i).applyMatrix3(u.starFrame.value);
    const sight=horizontal(sky.lat,sky.sidereal,...catalog.stars[i]);
    close(angle(Math.atan2(d.z,d.x)-sight.bearing),0,1e-6);
    close(Math.asin(d.y/d.length()),sight.altitude);
   }
  }
 }
 g.dispose();u.vapour.value.dispose();
});
test('天穹 · 一恒星日回到相同方位，北辰有约 0.74° 极距，夜间月星联测解算纬度',()=>{
 const p={x:45690,z:-41007};
 const a=watchSky(5200,p),b=watchSky(5200+siderealDay,p),c=watchSky(5200+9000,p);
 close(a.star.bearing,b.star.bearing);close(a.star.altitude,b.star.altitude);
 close(angle(c.sidereal-a.sidereal)/D,.985647366,.000001);
 close(90-polaris.dec/D,.735891,.0001);
 for(let t=4210;t<8220;t+=67){
  const watch=watchSky(t,p),q=reduceSight(watch,watch.star.altitude,true);
  assert.ok(dist(q,p)<.00001);
 }
});
test('云量 · 与视角、船头和读档无关，按风移动，厚云会挡住正在进行的读数',()=>{
 const v=new Convoy(newCampaign({founder:{}})),{n,lead}=v;
 Object.assign(lead,{x:-42600,z:-86355,speed:0,h:0});n.time=500;
 const a=skyPosition(n,lead);
 assert.ok(a.masked);assert.equal(sightLine(n,'','sun'),null);
 assert.match(beginSight(v),/云/);
 n.sight=2;traverse(v,.05);assert.equal(n.sight,0);assert.match(v.hail,/云/);
 lead.h=1.21;
 assert.deepEqual(a.air,skyPosition(n,lead).air);
 const loaded=JSON.parse(JSON.stringify(n));
 assert.deepEqual(skyPosition(loaded,loaded.fleet[0]).air,a.air);
 for(let i=0;i<350&&!instruments(n,'').length;i++)n.time+=1;
 assert.ok(sightLine(n,'','sun'));
 Object.assign(lead,{x:119400,z:-72355});n.time=4650;
 assert.ok(skyPosition(n,lead).star.masked);
 assert.deepEqual(instruments(n,''),['moon']);
 assert.deepEqual(instruments(n,'wind'),[]);
 const u=airColumn(0,null,0,null),m=airColumn(30,null,0,null);
 assert.notEqual(u.flow[0],m.flow[0]);close(u.flow[1],m.flow[1]);
 const vector=airColumn(30,{x:204,z:0},0,null);
 close(u.flow[0],vector.flow[0]);assert.notEqual(u.flow[2],vector.flow[2]);
});
test('雨帘 · 同一雨墙迎船升高，后方云隙保留，移出五公里后融回背景',()=>{
 const bearing=.228,view={bearing,altitude:12*D},back={bearing:bearing+Math.PI,altitude:view.altitude};
 const p={x:0,z:0},t=562.5;
 const at=range=>airColumn(t,p,-45*D,{kind:'wind',range,bearing,r:1850});
 const clear=airColumn(t,p,-45*D,null);
 assert.ok(skyDepth(at(2300),view)>5+skyDepth(clear,view));
 close(skyDepth(at(2300),back),skyDepth(clear,back));
 close(skyDepth(at(5000),view),skyDepth(clear,view));
 close(skyDepth(at(2300),view),skyDepth(at(2300.01),view),.01);
})
