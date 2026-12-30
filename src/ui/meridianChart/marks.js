import {berths,islets} from '../../game/archipelago.js';
import {baySites} from '../../game/world/baySites.js';
import {roadsteads} from '../../game/world/roadsteads.js';
import {lights} from '../../game/lights.js';
import {beaconGlass} from '../../game/beaconGeometry.js';
import {navy,rust,blue,ivory,line,dot,shape,label,box} from './ink.js';
import {axisTool,clamp,leg,metres,component,degrees,station,dialLabel,inScale} from './paper.js';

const lanterns=lights.map(t=>({...beaconGlass(t),name:t.name}));
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function lamp(c,x,y,fill='#ffe9a7'){
 line(c,x,y,x,y-9,navy,1.6);
 dot(c,x,y,1.35,ivory,navy);
 for(let i=-1;i<=1;i++)line(c,x+3*i,y-14+Math.abs(i),x+5.8*i,y-18+Math.abs(i)*2,rust,1.4);
 dot(c,x,y-9,3.15,fill,'#763d20',1);
}
function anchor(c,x,y){
 c.save();c.translate(x,y);
 c.beginPath();c.moveTo(0,-5);c.lineTo(0,7);c.moveTo(-4,-2);c.lineTo(4,-2);
 c.moveTo(-6,1);c.quadraticCurveTo(-6,9,0,7);c.quadraticCurveTo(6,9,6,1);
 c.moveTo(-7,3);c.lineTo(-6,1);c.lineTo(-4,3);c.moveTo(7,3);c.lineTo(6,1);c.lineTo(4,3);
 c.lineWidth=4;c.strokeStyle=ivory;c.stroke();c.lineWidth=1.6;c.strokeStyle='#235c58';c.stroke();
 dot(c,0,-6,1.8,ivory,'#235c58',1.6);c.restore();
 // The eye of the anchor sits six pixels above the berth. Keep a
 // separate centre pip for the actual surveyed end of a ruler.
 dot(c,x,y,1.65,ivory,'#235c58',1.35);
}
// Small printed elevations. The ink pin at the base, rather than the
// tallest point of the sketch, stays on the geographical feature.
const signs={
 vane:[[-4,0,0,-8,4,0],[-6,-11,6,-5],[-6,-5,6,-11],[0,-15,0,-1]],
 station:[[-8,-3,8,-3],[-6,0,-6,-8,2,-8,2,-3],[-8,-8,-2,-13,4,-8],[7,0,7,-13,11,-11,7,-9]],
 belfry:[[-6,0,-6,-10,6,-10,6,0],[-7,-10,0,-15,7,-10],[-3,-3,-1,-7,1,-7,3,-3,-3,-3]],
 salt:[[-8,0,8,0],[-7,-1,-7,-12,-1,-3,-7,-3],[7,-1,7,-12,1,-3,7,-3]],
 nets:[[-9,0,-9,-11],[-9,-10,-5,-5,0,-10,5,-5,9,-10],[9,0,9,-11],[0,0,0,-11]],
 veil:[[-8,0,-8,-12],[-8,-10,0,-8,8,-10,5,-3,0,0,-5,-3,-8,-10],[8,0,8,-12]],
 wreck:[[-9,-3,8,-8,5,-2,-5,0,-9,-3],[0,-5,-4,-14,4,-13,-2,-10]],
 blow:[[-9,0,-6,-5,0,-3,6,-6,9,0],[0,-6,1,-14],[-2,-7,-5,-11,-8,-10],[3,-7,6,-11,9,-10]],
 dome:[[-8,0,-8,-5,-6,-10,0,-12,6,-10,8,-5,8,0],[-9,-4,9,-4],[0,-5,6,-14]],
 arch:[[-8,0,-8,-12,-5,-12,-5,-2],[8,0,8,-12,5,-12,5,-2],[-5,-10,-1,-4],[5,-10,2,-6]]
};
function engraving(c,x,y,key){
 c.beginPath();
 for(const run of signs[key]){
  c.moveTo(x+run[0],y+run[1]);
  for(let j=2;j<run.length;j+=2)c.lineTo(x+run[j],y+run[j+1]);
 }
 c.lineWidth=3.9;c.strokeStyle=ivory;c.stroke();
 c.lineWidth=1.6;c.strokeStyle='#86522a';c.stroke();
 dot(c,x,y,1.8,ivory,'#804326',1.2);
}

export function printPlaces(c,view,publicInk,avoid){
 const {w,h,k}=view;
 const size=w<1000?16:w<1350?18:21;
 const space=avoid.slice();
 const visible=(x,y)=>x>=0&&y>=0&&x<=w&&y<=h;
 const allow=(x,y,r=7)=>space.push({x:x-r,y:y-r,w:2*r,h:2*r});
 const put=(name,x,y,height,ink,side=1,dy=0)=>{
  const width=height*name.length+5,step=14;
  const left=x-width-step,right=x+step;
  for(const [u,v] of [[side<0?left:right,y+dy],[side<0?right:left,y+dy],
   [x-width/2,y-height-10],[x-width/2,y+height+10]]){
   const b={x:u-3,y:v-height*.7,w:width+6,h:height*1.4};
   if(b.x<5||b.x+b.w>w-5||b.y<5||b.y+b.h>h-5||space.some(a=>overlaps(a,b)))continue;
   label(c,name,u,v,height,ink,'left',4.5);
   space.push(b);return;
  }
 };
 c.lineCap='round';c.lineJoin='round';
 for(const p of berths){
  const {x,y}=view.project(p);
  if(!visible(x,y))continue;
  // Vermilion is the printed Whitewhale imprint on every voyage.
  const colour=p.id===0?rust:navy;
  dot(c,x,y,size*.3,ivory,colour,2);
  if(publicInk.ports.has(p.id))dot(c,x,y,2,colour);
  allow(x,y);
  put(p.name,x,y,size,colour,[0,6,7].includes(p.id)?-1:1);
 }
 for(const t of lanterns){
  const {x,y}=view.project(t);
  if(!visible(x,y))continue;
  lamp(c,x,y);allow(x,y-8,10);
  if(k>.012)put(t.name,x,y-3,Math.max(14,size-4),'#31515c');
 }
 if(k>.009)for(const s of roadsteads){
  const {x,y}=view.project(s),q=view.project(s.lamp);
  if(k>.04&&!islets[s.islet].beacon&&visible(q.x,q.y))lamp(c,q.x,q.y,s.colour==='青'?'#b6f1ee':s.colour==='白'?'white':'#ffdf81');
  if(!visible(x,y))continue;
  const closeLight=islets[s.islet].beacon&&Math.hypot(x-q.x,y-q.y)<28;
  if(closeLight)dot(c,x,y,2.4,'#fef3d4','#205f59',1.6);
  else anchor(c,x,y);
  allow(x,y);
  if(k>.012)put(s.name,x,y,Math.max(14,size-5),'#205f59',closeLight?-1:1);
 }
 // Undiscovered names do not even reserve a label box.
 for(const p of baySites){
  if(!publicInk.sites.has(p.key))continue;
  const {x,y}=view.project(p);
  if(!visible(x,y))continue;
  const r=clamp(1.5+k*52,1.8,5);
  if(k>.06&&signs[p.key])engraving(c,x,y,p.key);
  else if(k>.045&&(p.key==='white'||p.key==='yellow'))lamp(c,x,y,p.key==='white'?'#fff':'#ffc339');
  else shape(c,[[x,y-r],[x+r,y],[x,y+r],[x-r,y]],'#fff7d8','#8a4d27',1.65);
  if(k>.06)allow(x,y-6,10);else allow(x,y);
  if(k>.048)put(p.name,x,y,Math.max(14,size-5),'#7a421f',p.key==='vane'?-1:1,p.key==='white'?-12:p.key==='yellow'?12:0);
 }
}

function compass(c,x,y){
 c.save();c.translate(x,y);
 dot(c,0,0,21,'#f7efdaab','#536467');
 for(let i=0;i<4;i++){
  const l=i%2===0?26:19;
  shape(c,[[0,-l],[-4,0],[0,0]],i===0?rust:navy,navy,.8);
  shape(c,[[0,-l],[4,0],[0,0]],'#f6dfaf',navy,.8);
  c.rotate(Math.PI/2);
 }
 dot(c,0,0,2.8,ivory,navy);
 label(c,'北',0,-37,14,navy,'center',3);
 c.restore();
}
const bars=[.5,1,2,5,10,20,50,100,200,500,926,1852,3704,9260,18520,37040,92600,185200];
export function legend(c,view){
 const {w,h,k}=view;
 compass(c,w-51,66);
 const metres=bars.findLast(m=>m*k<=Math.min(148,w*.16))||.5;
 const width=metres*k,x=w<800?18:30,y=h-(w<920?98:33);
 box(c,x,y-5,width,5,ivory,navy,0);
 c.fillStyle=navy;c.fillRect(x,y-5,width/4,5);c.fillRect(x+width/2,y-5,width/4,5);
 label(c,metres>=926?metres/1852+' 海里':metres+' 米',x,y-18,15,navy,'left',4);
}

// Tick spacing is in arcseconds. Use signed offsets on both sides of the
// old capital so the zero tick stays fixed when zooming past it.
export function ticks(view,tool){
 const lat=tool==='lat',length=lat?view.h:view.w;
 const pxPerSec=metres[tool]*view.k/3600;
 const step=[1,2,5,10,15,20,30,60,120,300,600,900,1200,1800,2700,3600,7200]
  .find(v=>pxPerSec*v>=(lat?70:119))||7200;
 const center=3600*degrees(tool,lat?view.z:view.x);
 const extent=length/(2*pxPerSec),minor=step/(step%5===0?5:4),rows=[];
 const min=Math.ceil((center-extent)/minor),max=Math.floor((center+extent)/minor);
 for(let i=min;i<=max;i++){
  const sec=i*minor,v=station(tool,sec/3600);
  if(!inScale(tool,v))continue;
  rows.push({pos:length/2+(lat?-1:1)*(sec-center)*pxPerSec,
   caption:sec%step===0?dialLabel(tool,v,true):null});
 }
 return rows;
}
function scales(c,view,tool){
 const lat=tool==='lat';
 c.fillStyle='#f9efdaea';c.fillRect(0,0,lat?23:view.w,lat?view.h:24);
 for(const {pos,caption} of ticks(view,tool)){
  if(lat){
   line(c,2,pos,caption?20:10,pos,blue,caption?1.45:.95);
   if(caption&&pos>90&&pos<view.h-78)label(c,caption,27,pos,15,navy,'left',4,500);
  }else{
   line(c,pos,1,pos,caption?11:6,rust,caption?1.4:.9);
   if(caption&&pos>65&&pos<view.w-74)label(c,caption,pos,19,15,rust,'center',4,500);
  }
 }
}
function stationStroke(c,view,tool,v,colour){
 const {w,h,k}=view;
 if(tool==='lat'){
  const y=h/2+(v-view.z)*k;
  line(c,0,y,w,y,colour,1.9);
 }else{
  const x=w/2+(v-view.x)*k;
  c.setLineDash([9,6]);line(c,x,0,x,h,colour,1.9);c.setLineDash([]);
 }
}
const shade=kind=>kind==='lat'?blue:rust;
function badge(c,x,y,text,colour,width){
 box(c,x-width/2,y-16,width,32,colour,'#fcf1dc',5);
 label(c,text,x,y,16,'#fff5de','center',0,600);
}
function ruler(c,view,mark,controls,avoid){
 const a=view.project(mark.p),b=view.project(mark.q);
 const {w,h}=view;
 const dx=b.x-a.x,dy=b.y-a.y;
 line(c,a.x,a.y,b.x,b.y,navy,1.85);
 for(const t of [a,b])dot(c,t.x,t.y,5,ivory,navy,2);
 // Clip the segment parameter, not the end coordinates: the reading stays
 // on its own visible leg, and a distant ruler cannot float at the edge.
 let lo=0,hi=1;
 for(const [from,d,length] of [[a.x,dx,w],[a.y,dy,h]]){
  if(!d){if(from<0||from>length)return;continue}
  const x=-from/d,y=(length-from)/d;
  lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));
 }
 if(hi<=lo||Math.hypot(dx,dy)<3)return;
 const word=leg(mark.p,mark.q).label;
 const width=word.length>14?162:148;
 for(const f of [.5,.35,.65,.2,.8]){
  const t=lo+(hi-lo)*f;
  for(const offset of [-32,32]){
   const x=clamp(a.x+t*dx,8+width/2,w-8-width/2),y=clamp(a.y+t*dy+offset,25,h-25);
   const b={x:x-width/2,y:y-16,w:width,h:32};
   if(controls.some(q=>overlaps(b,q))||avoid.some(q=>overlaps(b,q)))continue;
   badge(c,x,y,word,navy,width);avoid.push(b);return;
  }
 }
}
export function drawMarks(c,view,page,pen,controls){
 const {w,h}=view,{tool}=page;
 const marks=page.marks.map(a=>a===pen.old&&pen.next?pen.next:a);
 const active=marks.findLast(a=>a.kind==='pin');
 const avoid=[];
 c.save();c.lineCap='butt';
 for(const m of marks)if(axisTool(m.kind))stationStroke(c,view,m.kind,m.v,shade(m.kind));
 for(const m of marks)if(m.kind==='rule')ruler(c,view,m,controls,avoid);
 for(const m of marks)if(m.kind==='pin'){
  const {x,y}=view.project(m.p),current=m===active;
  const ink=current?navy:'#735638';
  dot(c,x,y,current?2.1:1.6,ink);
  if(!current)c.setLineDash([4,3]);
  dot(c,x,y,10.5,null,'#fbf2db',3.8);
  dot(c,x,y,10.5,null,ink,1.75);c.setLineDash([]);
 }
 const cursor=pen.mouse&&view.world(pen.mouse);
 if(page.temp){
  if(cursor){
   c.save();c.globalAlpha=.75;
   ruler(c,view,{p:page.temp,q:cursor},controls,avoid);
   c.restore();
  }else{
   const {x,y}=view.project(page.temp);dot(c,x,y,5,ivory,navy,2);
  }
 }
 if(!pen.clean&&axisTool(tool)){
  scales(c,view,tool);
  const lat=tool==='lat',v=pen.next?.v??pen.preview??(cursor?component(tool,cursor):null);
  if(v!=null&&inScale(tool,v)){
   const pos=lat?h/2+(v-view.z)*view.k:w/2+(v-view.x)*view.k;
   if(!pen.next){c.globalAlpha=.48;stationStroke(c,view,tool,v,shade(tool));c.globalAlpha=1}
   if(pos>0&&pos<(lat?h:w)){
    const x=clamp(lat?(pen.mouse?.x??w/2):pos,95,w-100);
    const y=lat?clamp(pos+(pos<110?29:-29),88,h-155):103;
    badge(c,x,y,dialLabel(tool,v,false,view.k>=.3?1:0),shade(tool),134);
   }
  }
 }
 c.restore();
}
