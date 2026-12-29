// Static kinematics, no View, DOM, game clock, save or running application.
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import * as current from '../../../src/view/wake.js';

export function boat(){
 return {length:64,beam:11.5,speed:0,x:0,z:0,h:0,trail:[],v:{water:{x:0,z:0}},
  model:{visible:true,position:{y:0},userData:{drive:'sail',sailOnly:true}},
  runningRig:{shaft:0,pivot:0,transverse:0},ride:{y:0,pitch:0,roll:0},t:0};
}
export function advance(s,dt,speed,rate=0,record=current.recordWake){
 const h=s.h+rate*dt*.5,x=(speed*Math.cos(h)+s.v.water.x)*dt,z=(speed*Math.sin(h)+s.v.water.z)*dt;
 s.x+=x;s.z+=z;s.h+=rate*dt;s.speed=speed;s.t+=dt;
 record(s,s.t,Math.hypot(x,z),false);
}
export function sample(path='line',hz=30,api=current){
 const s=boat(),history=[];
 for(let i=0;i<24*hz;i++){
  const t=i/hz;
  const turn=path==='arc'&&t>=10&&t<20?Math.PI/20:0;
  const pace=path==='pace'?t<14?7:t<19?7+1.3*(t-14):13.5:path==='rest'?0:13.5;
  advance(s,1/hz,pace,turn,api.recordWake);
  history.push({x:s.x,z:s.z,t:s.t,h:s.h});
 }
 return {s,history};
}
// Canvas path recorder. Only strokes in world space are used in the
// stern measurements, so the local gunwale curves are kept separate.
export function recorder(){
 const stack=[];
 return {globalAlpha:1,lineCap:'round',strokeStyle:'#000',strokes:[],depth:0,
  save(){stack.push([this.globalAlpha,this.lineCap,this.strokeStyle]);this.depth++},
  restore(){[this.globalAlpha,this.lineCap,this.strokeStyle]=stack.pop();this.depth--},
  translate(){},rotate(){},beginPath(){this.path=[]},
  moveTo(x,y){this.x=x;this.y=y},lineTo(x,y){this.path.push([this.x,this.y,x,y]);this.x=x;this.y=y},
  quadraticCurveTo(a,b,x,y){this.lineTo(x,y)},bezierCurveTo(a,b,d,e,x,y){this.lineTo(x,y)},
  stroke(){this.strokes.push({lines:this.path,width:this.lineWidth,alpha:this.globalAlpha,
   ink:this.strokeStyle,round:this.lineCap==='round',local:this.depth>1})}
 };
}
export function draw(s,detail=true,api=current,sea=null){
 const c=recorder();api.paintWake(c,s,s.t,1.1,sea,detail);return c.strokes;
}
// Ideal additive deposition, before GPU filtering, sea noise and lighting.
export function ink(lines,x,z,channel){
 let value=0;
 for(const row of lines){
  if(row.local||channel&&row.ink!==channel)continue;
  for(const [a,b,c,d] of row.lines){
   const u=c-a,v=d-b,l=u*u+v*v;
   if(l<1e-10)continue;
   let t=((x-a)*u+(z-b)*v)/l;
   if((t<0||t>=1)&&!row.round)continue;
   t=Math.max(0,Math.min(1,t));
   if((x-a-t*u)**2+(z-b-t*v)**2<row.width**2*.25){value+=row.alpha;break}
  }
 }
 return Math.min(1,value);
}
export function probe(api=current){
 const out={};
 for(const name of ['line','arc','pace','rest']){
  const {s,history}=sample(name,30,api);
  const rows=out[name]={};
  for(const detail of [false,true]){
   const lines=draw(s,detail,api),density=[];
   for(let i=0;i<240;i++){
    const a=history[history.length-1-i],x=a.x-27.648*Math.cos(a.h),z=a.z-27.648*Math.sin(a.h);
    density.push(ink(lines,x,z));
   }
   let width=0;
   if(name==='line'&&ink(lines,s.x-27.648-54.2,0)>.25){
    width=.125;
    for(const sign of [-1,1])for(let i=1;i<=160;i++){
     if(ink(lines,s.x-27.648-54.2,sign*i*.125)<=.25)break;
     width+=.125;
    }
   }
   rows[detail?'fine':'base']={strokes:lines.length,points:s.trail.length,
    centreAboveQuarter:density.filter(x=>x>.25).length,centreMean:+(density.reduce((a,b)=>a+b)/240).toFixed(3),
    ...(name==='line'?{width}:{}),saturated:density.filter(x=>x>=1).length};
  }
 }
 // Pure JS command generation only. No raster, shader, driver or frame time.
 const {s}=sample('arc',30,api),noop=()=>{},c={save:noop,restore:noop,translate:noop,rotate:noop,
  beginPath:noop,moveTo:noop,lineTo:noop,bezierCurveTo:noop,quadraticCurveTo:noop,stroke:noop};
 for(const detail of [false,true]){
  const batches=[];
  for(let i=0;i<16;i++){
   const t=performance.now();
   for(let j=0;j<100;j++)api.paintWake(c,s,s.t,1.1,null,detail);
   if(i>2)batches.push((performance.now()-t)*10);
  }
  out.arc[detail?'fine':'base'].medianJsUs=+batches.sort((a,b)=>a-b)[6].toFixed(2);
 }
 return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(probe(),null,2));
