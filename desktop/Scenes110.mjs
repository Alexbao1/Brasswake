// QA fixtures use ordinary validated saves. No new runtime save keys.
import {newCampaign,moor} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {holdCourse,drive,toggleAnchor} from '../src/game/voyage.js';
import {roadsteads} from '../src/game/world/roadsteads.js';
import {starMenu,reading,doublePrint} from '../src/game/skyLines.js';
import {expose} from '../src/game/emberLens.js';
import {D,direction} from '../src/math.js';
import {meet} from '../qa/Windows-1.9/inlet/back.mjs';
import {raised,beginning} from '../qa/Windows-1.9/inlet/voyages.mjs';

function vessel(x=-15000,z=-80000,h=.15,mode='chart'){
 const v=beginning(32);
 const {c,n,lead}=v;
 c.firstRun.lesson='skip';
 n.guide=false;n.viewMode=mode;
 Object.assign(lead,{x,z,h});
 return v;
}
function underway(){
 const v=vessel();
 const {n}=v;
 v.lead.h=v.wind+Math.PI*.45;
 holdCourse(n,v.lead.h);
 const anchor=toggleAnchor(n);if(anchor)throw Error(anchor);
 v.step(4);const sail=drive(n,3);if(sail)throw Error(sail);v.step(65);
 if(v.lead.speed<3||n.report||!n.underway||n.hold==null)throw Error('straight run unavailable '+v.lead.speed);
 return v.c;
}
function stopAt(id,approach=0){
 const s=roadsteads.find(k=>k.id===id);
 const v=vessel(s.x+approach*Math.cos(s.h),s.z+approach*Math.sin(s.h),s.h+Math.PI,'pilot');
 const {n}=v;v.lead.h=direction(v.lead,s.lamp);
 for(let i=0;i<3;i++){
  const a=starMenu(n,'fair',null)[0],b=starMenu(n,'fair',null,a)[0];
  const angle=o=>reading(o,o.altitude/D);
  if(!expose(n.ember,doublePrint(n,angle(a),angle(b))))throw Error('missing exposure');
  n.time+=4;
 }
 return v.c;
}
function cabin(){
 const {c,n}=beginning(32);
 c.firstRun.lesson='skip';n.guide=false;
 n.viewMode='chart';
 return c;
}
function sky(){
 return vessel(1186,552,.03,'pilot').c;
}
function atHome(){
  const c=newCampaign({seed:52,bonus:true});
  new Convoy(c);moor(c,0);
  if(c.cruise.underway||c.at!==0)throw Error('fixture must start at the home market');
  return c;
}
export const inkScenes={
 'ink-shop':atHome,
 'ink-pier':atHome,
 'ink-bay':()=>{
  const v=beginning(32);
  v.step(26);
  v.n.viewMode='chart';
  if(v.n.anchor!=='down'||Math.abs(v.lead.h-.03)>1e-8||v.n.home!==0)throw Error('unexpected first anchorage');
  return v.c;
 },
 'ink-bell':()=>beginning().c,
 'ink-aim':()=>vessel().c,
 'ink-cruise':underway,
 'ink-lens':sky,
 'ink-watch':()=>{
  const v=raised(32);
  v.c.firstRun.lesson='done';
  if(!meet(v,true))throw Error('no encounter');
  return v.c;
 },
 'ink-room':cabin,
 'ink-south':()=>stopAt('r33'),
 'ink-wind':()=>stopAt('r11'),
 'ink-bellport':()=>stopAt('r36'),
 'ink-far':()=>stopAt('r36',3900)
};
