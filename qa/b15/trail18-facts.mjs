// Metric samples of the simulation's water inputs. No UI, saves or running game.
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {boat,advance,draw,ink} from './water17/probe.mjs';
import * as current from '../../src/view/wake.js';
import {WakeWater,closePixels} from '../../src/view/wakeWater.js';
import {washSpan} from '../../src/view/wakeFoam.js';

export function straight(speed=13.5,api=current,seconds=80,hz=30){
 const s=boat();
 for(let i=0;i<seconds*hz;i++)advance(s,1/hz,speed,0,api.recordWake);
 return s;
}
export function fieldOf(s,fine=true,focal=16,center=s){
 const f=new WakeWater(fine);
 f.begin(center,washSpan(focal,false));
 f.add(s,s.t);
 return f;
}
// Linear sampling at texel centres, as in passageAt. World -Z is row 0.
export function read(f,x,z,c=2){
 const n=f.size,dx=(x-f.x)*f.scale,dz=(z-f.z)*f.scale;
 const u=dx+n*.5-.5,v=dz+n*.5-.5;
 const i=Math.floor(u),j=Math.floor(v);
 if(!f.active||i<0||j<0||i>=n-1||j>=n-1)return 0;
 const k=4*(j*n+i)+c,b=f.bytes,tx=u-i,tz=v-j;
 const a=Math.max(0,Math.min(1,(Math.max(Math.abs(dx),Math.abs(dz))/n-.43)/.069));
 return ((b[k]*(1-tx)+b[k+4]*tx)*(1-tz)+(b[k+n*4]*(1-tx)+b[k+n*4+4]*tx)*tz)
  *(1-a*a*(3-2*a))/255;
}
export const lift=(f,x,z)=>.43*(read(f,x,z,1)-read(f,x,z,3))-.063*read(f,x,z)+.045*read(f,x,z,0);
export const stern=s=>s.x-s.length*.432;
const rounded=value=>Number(value.toFixed(4));
function ranges(sample){
 const last=[0,0,0];
 for(let d=1;d<=690;d++){
  const b=sample(d);
  if(b>.25)last[0]=d;
  if(b>.08)last[1]=d;
  if(b>.002)last[2]=d;
 }
 return last;
}
function shape(s,fine){
 const field=fieldOf(s,fine),x=stern(s);
 const profile=[6,54,130,250,350,450,550].map(d=>{
  let width=0;
  for(let i=-280;i<=280;i++)if(read(field,x-d,i/4)>.08)width+=.25;
  return {m:d,width08:width,bubbles:rounded(read(field,x-d,0)),breaking:rounded(read(field,x-d,0,0))};
 });
 let lower=0,upper=0;
 for(let a=-36;a<191;a+=1)for(let b=9;b<=84;b+=1){
  const h=lift(field,x-a,b);lower=Math.min(lower,h);upper=Math.max(upper,h);
 }
 return {last:ranges(d=>read(field,x-d,0)),profile,sideLift:[rounded(lower),rounded(upper)],
  points:s.trail.length,nearStrokes:draw(s,fine).length};
}
function cost(count,fine,old){
 const fleet=Array.from({length:count},(_,i)=>{
  const s=boat();s.x=-(i%3)*86;s.z=(Math.floor(i/3)-Math.floor(count/6))*46;
  for(let j=0;j<1500;j++)advance(s,1/30,13.5,0,(old||current).recordWake);
  return s;
 });
 const f=new WakeWater(fine),span=old?420:washSpan(16,false),origin=fleet[0];
 const noop=()=>{},c={save:noop,restore:noop,translate:noop,rotate:noop,
  beginPath:noop,moveTo:noop,lineTo:noop,bezierCurveTo:noop,quadraticCurveTo:noop,stroke:noop};
 const samples=[];
 for(let i=0;i<33;i++){
  const start=performance.now();
  if(!old)f.begin(origin,span);
  for(const s of fleet){
   if(!old)f.add(s,s.t);
   (old||current).paintWake(c,s,s.t,(old?1024:closePixels)/span,null,fine);
  }
  if(i>=9)samples.push(performance.now()-start);
 }
 samples.sort((a,b)=>a-b);
 return {medianMs:rounded(samples[12]),p90Ms:rounded(samples[21])};
}
async function facts(){
 const old=await import('../../../.coordination/ref18/view/wake.js');
 const out={fixture:'64 x 11.5 m sail, still water, 80 s at 30 Hz, distances from stern, thresholds .25/.08/.002',
  caveat:'1.7 blue strokes, 1.8 bilinear B water field. Not perceived visibility or FPS.',speed:{},stopped:{},timings:{}};
 for(const speed of [3,6,10,13.5]){
  const was=straight(speed,old),s=straight(speed),lines=draw(was,true,old);
  out.speed[speed]={old:ranges(d=>ink(lines,stern(was)-d,0,'#00f')),fine:shape(s,true),base:shape(s,false)};
 }
 const was=straight(13.5,old),s=straight();
 let prev=0;
 for(const stop of [0,3,10,20,30,44]){
  for(let i=0;i<(stop-prev)*30;i++){
   advance(s,1/30,0);advance(was,1/30,0,0,old.recordWake);
  }
  prev=stop;
  const lines=draw(was,true,old),field=fieldOf(s);
  out.stopped[stop]={old:ranges(d=>ink(lines,stern(was)-d,0,'#00f')),
   last:ranges(d=>read(field,stern(s)-d,0)),b54:rounded(read(field,stern(s)-54,0)),
   foam54:rounded(read(field,stern(s)-54,0,0)),points:s.trail.length};
 }
 for(const count of [1,12,22]){
  out.timings[count]={old:cost(count,true,old),fine:cost(count,true),base:cost(count,false)};
 }
 return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await facts(),null,2));
