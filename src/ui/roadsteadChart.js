// Shore pilotage marks only. They are part of the printed atlas, never
// targets, contacts or discoveries. Coordinates always pass through at().
import {roadsteads} from '../game/world/roadsteads.js';
import {berths,islets} from '../game/archipelago.js';

const dark='#0b2b35',seafoam='#94f4d7';
const colours={金:'#ffcd77',青:'#76ebff',白:'#fff4d5'};
const towers=islets.filter(p=>p.beacon);
const clash=([a,b,w,h],[x,y,r,s])=>Math.abs(a-x)<w+r&&Math.abs(b-y)<h+s;

function anchor(g,x,y,size){
 g.save();g.translate(x,y);g.scale(size,size);
 g.beginPath();
 g.arc(0,-9,3,0,2*Math.PI);
 g.moveTo(0,-6);g.lineTo(0,11);
 g.moveTo(-6,-3);g.lineTo(6,-3);
 g.moveTo(-10,3);g.quadraticCurveTo(-7,10,0,11);g.quadraticCurveTo(7,10,10,3);
 g.moveTo(-10,7);g.lineTo(-10,3);g.lineTo(-6,4);
 g.moveTo(10,7);g.lineTo(10,3);g.lineTo(6,4);
 g.lineWidth=6.8;g.strokeStyle=dark;g.stroke();
 g.lineWidth=2.65;g.strokeStyle=seafoam;g.stroke();g.restore();
}

function lens(g,x,y,ink){
 g.beginPath();
 for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
  g.moveTo(x+6*u,y+6*v);g.lineTo(x+11*u,y+11*v);
 }
 g.moveTo(x+3.4,y);g.arc(x,y,3.4,0,Math.PI*2);
 g.lineWidth=5;g.strokeStyle=dark;g.stroke();
 g.lineWidth=2.1;g.strokeStyle=ink;g.fillStyle=ink;g.stroke();g.fill();
}

export function drawRoadsteads(ctx,at,k){
 const {width,height}=ctx.canvas;
 const local=k>=.072,regional=k>=.013,ink=[];
 const reserved=[...berths,...towers].map(p=>{
  const [x,y]=at(p);
  return [x+(x>width-174?-59:59),y-(p.beacon?12:0),83,31];
 });
 const labels=[];
 ctx.save();ctx.setLineDash([]);ctx.lineJoin=ctx.lineCap='round';
 ctx.textAlign='center';ctx.textBaseline='middle';
 for(const s of roadsteads){
  const [x,y]=at(s),[u,v]=at(s.lamp),post=islets[s.islet].beacon;
  const light=colours[s.colour];
  if(local&&!post&&u>=-12&&v>=-12&&u<=width+12&&v<=height+12){
   lens(ctx,u,v,light);ink.push([u,v,14,14]);
  }
  const r=k*s.reach,margin=Math.max(r,18);
  if(x< -margin||x>width+margin||y< -margin||y>height+margin)continue;
  // The ring is the surveyed anchoring water, never the observer's range.
  if(r>=18){
   ctx.save();ctx.setLineDash([6,6]);ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
   ctx.strokeStyle='#082c38b5';ctx.lineWidth=4;ctx.stroke();
   ctx.strokeStyle=seafoam;ctx.lineWidth=1.8;ctx.stroke();ctx.restore();
  }
  // When South Post's anchor and existing tower project on top of each
  // other keep the original tower, with a combined nameplate beneath it.
  const joint=post&&Math.hypot(u-x,v-y)<42;
  if(!joint)anchor(ctx,x,y,regional?1.13:.93);
  ink.push([x,y,17,17]);
  labels.push({s,x,y,light,joint,r});
 }
 const size=regional?23:19;
 for(const {s,x,y,light,joint,r} of labels){
  const half=local?61:Math.ceil(size*s.name.length/2)+3+(joint?13:0);
  const pad=Math.max(20,r+7),edge=half+pad,tall=local?25:14,drop=tall+pad+2;
  const bottom=joint?at(islets[s.islet])[1]-y+tall+26:0;
  const places=joint?[[0,bottom],[edge,bottom],[-edge,bottom],[0,-tall-52]]:
   [[edge,0],[-edge,0],[0,drop],[0,-drop],[edge,drop],[-edge,-drop],[-edge,drop],[edge,-drop]];
  const slot=places.map(([a,b])=>[x+a,y+b,half,tall]).find(box=>
   box[0]>=half+4&&box[0]<=width-half-4&&box[1]>=tall+4&&box[1]<=height-tall-4&&
   !reserved.some(p=>clash(p,box))&&!ink.some(p=>clash(p,box)));
  if(!slot)continue;
  const [u,v]=slot;ink.push(slot);
  if(joint)anchor(ctx,u-half+11,v,.8);
  const write=(word,a,b,h,c)=>{
   ctx.font='bold '+h+'px "Microsoft YaHei"';ctx.lineWidth=5.5;
   ctx.strokeStyle=dark;ctx.strokeText(word,a,b);
   ctx.fillStyle=c;ctx.fillText(word,a,b);
  };
  write(s.name,u+(joint?11:0),v-(local?11:0),size,seafoam);
  if(local)write(s.signal,u,v+13,17,light);
 }
 ctx.restore();
 return ink;
}
