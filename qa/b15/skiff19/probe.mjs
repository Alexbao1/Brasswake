import {readFileSync} from 'node:fs';
import {createBattle,order,tick} from '../../../src/sim/battle.js';
import {sideOf} from '../../../src/sim/world.js';
import {gunWindow} from '../../../src/sim/guns.js';
import {bankOpening} from '../../../src/sim/navalBattery.js';
import {D,angle,dist,direction} from '../../../src/math.js';

const f=JSON.parse(readFileSync(new URL('../../Windows-1.9/inlet/skiffs.json',import.meta.url)));
const round=n=>Math.round(n*10)/10;
export function run(s,mode,flags={}){
 const w=createBattle(s),[p,t]=w.ships;
 const issue=(cmd,args={})=>order(w,[p.id],cmd,args);
 const manual=mode.startsWith('fire')||mode==='silent';
 if(manual&&p.fireAtWill)issue('toggle',{value:false});
 if(mode==='auto')issue('auto',{value:true});
 if(mode==='battery')issue('toggle',{value:true});
 if(mode==='run')issue('retreat');
 if(mode==='sail')issue('gear',{value:3});
 if(mode==='smoke'){issue('smoke');issue('retreat')}
 if(mode==='decoy'){issue('skill');issue('retreat')}
 let first=null,firstEnemy=null,open=null,crash=0,range=Infinity,shots=0;
 const commanded=[],hits=[],change=[];
 let last,previous=p.lastVolley,available=0;
 for(let i=0;i<Math.ceil((flags.limit||420)/.05)&&!w.outcome;i++){
  const d=dist(p,t);
  range=Math.min(d,range);
  const can=gunWindow(w,p,t);
  if(can.ready&&!bankOpening(w,p,sideOf(p,t))){
   open??=w.time;
   if(mode.startsWith('fire')&&commanded.length<Number(mode.slice(4)||99)&&available++>=(flags.delay||0)*20){
    if(!issue('fire',{target:t.id})){commanded.push(round(w.time));available=0}
   }
  }else available=0;
  if(last!==t.intent)change.push([round(w.time),last=t.intent]);
  if(flags.detail&&i%100===0)console.log(round(w.time),round(d),round(angle(direction(p,t)-p.h)/D),round(angle(direction(t,p)-t.h)/D),[p,t].map(v=>[round(v.h/D),round(v.speed),round(v.hull),v.score.hits].join('/')).join(' '),t.intent,w.withdrawal?.reason||'');
  const old=p.score.hits;
  tick(w);
  if(p.score.hits!==old)hits.push([round(w.time),p.score.hits,round(t.hull)]);
  if(p.lastVolley!==previous){first??=p.lastVolley;previous=p.lastVolley;shots++}
  if(t.lastVolley>=0)firstEnemy??=t.lastVolley;
  for(const e of w.events)if(e.t===w.time){
   if(e.kind==='crash')crash++;
  }
 }
 const result=w.outcome;
 const out={mode,duel:result?.bayRun?.duel||(result?.won?'won':result?.reason),time:round(w.time),p:round(p.hull),t:round(t.hull),near:round(range),dist:round(dist(p,t)),crash,open:open===null?'-':round(open),first:first===null?'-':round(first),enemy:firstEnemy===null?'-':round(firstEnemy),volleys:shots,hits:p.score.hits,foeHits:t.score.hits};
 if(flags.audit)Object.assign(out,{second:commanded[1]??'-',breakAt:w.bayRun?.departed?round(w.bayRun.departed*.05):'-',
  moved:w.bayRun?.from?round(dist(t,w.bayRun.from)):'-',count:result?.bayRun?.rounds??'-'});
 if(flags.detail)console.log(out,commanded,hits,change.slice(-13),result?.bayRun);
 return out;
}
const key=process.argv[2];
if(key==='detail')run(f[+process.argv[3]],process.argv[4],{detail:true,limit:+process.argv[5]});
if(['table','original'].includes(key))for(const [i,s] of f.entries())for(const mode of (process.argv.slice(3).length?process.argv.slice(3):['idle','run','fire2','silent'])){
 const spec={...s};
 if(key==='original')delete spec.bayRun;
 const result=run(spec,mode);if(i===0&&mode===(process.argv[3]||'idle'))console.log('id',...Object.keys(result));
 console.log(i,...Object.values(result));
}
if(key==='audit'){
 for(const [i,s] of f.entries())for(const [mode,delay] of [['fire2',0],['fire2',3],['fire1',0],['battery',0],['idle',0],['run',0],['sail',0],['smoke',0]]){
  const v=run(s,mode,{audit:true,delay});
  if(!i&&!delay&&mode==='fire2')console.log('id delay',...Object.keys(v));
  console.log(i,delay,...Object.values(v));
 }
}
if(key==='wind'){
 for(const [i,s] of f.entries())for(const turn of [0,90,180,-90])for(const m of ['fire2','run']){
  const fixed={...s,wind:s.approach.heading+turn*D};delete fixed.skyOrigin;
  const v=run(fixed,m,{audit:true});
  if(!i&&!turn&&m==='fire2')console.log('id wind',...Object.keys(v));
  console.log(i,turn,...Object.values(v));
 }
}
