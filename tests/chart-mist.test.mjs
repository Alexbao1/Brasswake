import test from 'node:test';
import assert from 'node:assert/strict';
import {PORTS} from '../src/game/atlas.js';
import {newCampaign} from '../src/game/campaign.js';
import {chart,chartAction,chartArtwork} from '../src/ui/chart.js';
import {portPaper} from '../src/ui/portChart.js';
import {Convoy} from '../src/game/voyage.js';
import {logSight} from '../src/game/reckoning.js';
import {cols,rows,percentMapped,updateSurvey} from '../src/game/survey.js';
import {paperMist} from '../src/ui/seaMist.js';

const pack={id:'chart',start:'first',nodes:{first:{lines:['海图'],choices:[],where:[1],goal:'把信捎到港里'}}};
const start=()=>({c:newCampaign({pack,founder:{},seed:42}),pack,to:1,sailStyle:'normal',render(){}});
const match=(s,re)=>[...s.matchAll(re)].length;

test('旧港名录沿用八港的报价、订单、主线和领航，移除示意岛与穿陆直线',()=>{
 const a=start(),{c}=a;
 c.contracts.push({at:1,k:'grain',left:3,due:17});
 const before=structuredClone(c);
 const html=chart(a);
 assert.match(html,/断瓷海.*已绘/);
 assert.match(html,/<canvas [^>]*id="portMap"/);
 assert.doesNotMatch(html,/商路图|mapEngraving|merchantMist|routesSvg|class="road /);
 assert.equal(match(html,/class="chartLocation unvisited/g),PORTS.length-1);
 assert.equal(match(html,/class="chartLocation visited here/g),1);
 assert.match(html,/aria-label="未到访 · 赤炉港[^"]*待交付商约 1 份[^"]*主线目标/);
 assert.match(html,/把信捎到港里/);assert.match(html,/交付 麦粮 ×3/);
 assert.match(html,/data-act="buyBag:/);assert.match(html,/data-act="sail"/);
 assert.deepEqual(c,before);
 for(const p of PORTS.slice(1)){
  assert.ok(chartAction(a,'choosePort',String(p.id)));
  assert.equal(a.to,p.id);
  const markup=chartArtwork(a);
  assert.ok(markup.includes('data-act="choosePort:'+p.id+'" aria-label="未到访 · '+p.name));
  assert.match(markup,/目的港 · 未到访/);
  assert.deepEqual(c.visited,[0]);
 }
 let cast=-1;
 a.confirm=(title,text,fn)=>fn();
 a.castOff=to=>{cast=to};
 assert.ok(chartAction(a,'sail'));
 assert.equal(cast,PORTS.length-1);
 assert.deepEqual(c,before);
});

test('到访只揭开相应港口周边，切存档不继承迷雾状态或海上侦察记录',()=>{
 const a=start(),old=chartArtwork(a),startCount=portPaper(a.c).paper.cruise.survey.count;
 a.c.visited=[0,1,2,6];
 const partial=chartArtwork(a);
 const partialBook=portPaper(a.c);
 assert.equal(partialBook.paper.cruise.survey.count,4*startCount);
 assert.equal(partialBook.filed.echoes.length,0);
 assert.equal(match(partial,/class="chartLocation unvisited/g),4);
 assert.match(partial,/aria-label="已到访 · 赤炉港/);
 assert.equal(partialBook.ports.length,PORTS.length);
 a.c.visited=PORTS.map(v=>v.id);
 const complete=chartArtwork(a);
 assert.doesNotMatch(complete,/merchantMist|未到访/);
 assert.equal(portPaper(a.c).paper.cruise.survey.count,PORTS.length*startCount);
 assert.equal(portPaper(start().c).paper.cruise.survey.count,startCount);
 assert.equal(chartArtwork(start()),old);
});

test('自有商船在陌生航线上可点选，船名和船型分开且不会泄漏为 HTML',()=>{
 const a=start(),{c}=a;
 c.ships[1].name='<潮&风>';
 c.routes.push({boat:4,id:71,run:{from:0,to:1,depart:1,days:3,due:4}});
 const html=chartArtwork(a);
 assert.match(html,/data-act="convoy:71"/);
 assert.match(html,/&lt;潮&amp;风&gt; · 雨燕型/);
 assert.doesNotMatch(html,/<潮&风>/);
 assert.match(html,/第 4 天到赤炉港/);
 assert.doesNotMatch(html,/class="road convoy"|left:|top:/);
 assert.match(html,/aria-label="未到访 · 赤炉港/);
 assert.deepEqual(c.visited,[0]);
});

test('同样的推算船位、不同的真实海域，未校位的海雾纹理、视圈和已绘百分比一致',()=>{
 const {c}=start(),v=new Convoy(c),n=v.n,ink=[],rings=[],textures=[];
 const original=globalThis.document;
 const mock={
  createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)}},
  putImageData({data}){
   if(data.length===cols*rows*4){
    const cells=[];for(let i=3;i<data.length;i+=4)if(data[i])cells.push(i>>2);
    ink.push(cells);
   }
  },
  canvas:{width:960,height:540},save(){},restore(){},drawImage(image){textures.push(image)},fillRect(){},setLineDash(){},
  createRadialGradient(){return {addColorStop(){}}},beginPath(){},arc(x,z){rings.push([x,z])},stroke(){}
 };
 const draw=()=>paperMist(mock,c,{at:p=>[p.x,p.z],k:.002},{fog:false});
 const before=percentMapped(n.survey);
 try{
  globalThis.document={createElement:()=>({getContext:()=>mock})};
  Object.assign(n.plot,{x:71200,z:39000});
  for(const [x,z] of [[65000,42000],[80500,28500]]){
   n.fleet.forEach((u,i)=>Object.assign(u,{x:x-i*50,z}));
   n.time+=2;updateSurvey(v,2);draw();
   assert.equal(percentMapped(n.survey),before);
  }
  assert.deepEqual(ink,[]);assert.equal(textures[0],textures[1]);
  assert.deepEqual(rings,[],'雾层不再画精确的船位视圈');
  logSight(n,v.lead);draw();
  assert.deepEqual(ink,[],'已校位的测绘格也不得构成定位光圈');
  assert.equal(textures.length,3);assert.equal(textures[0],textures[2]);
  assert.deepEqual(rings,[]);
  assert.notEqual(percentMapped(n.survey),before);
 }finally{
  if(original===undefined)delete globalThis.document;else globalThis.document=original;
 }
});
