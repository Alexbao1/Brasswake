// This plate is printed in port, before a voyage starts. Nothing in it
// accepts a ship, target, survey, ink centre or measured position.
import {bounds} from '../game/archipelago.js';

const inks={
 // interior, foothill, high ground, engraved shore, shoal, open-water wash
 forge:['#334953','#597681','#9caea6','#c8dbcc','#649d9e','#338996'],
 sky:  ['#413b50','#765c64','#c29476','#e3b98e','#66798b','#3d587f'],
 sail: ['#203f3c','#466756','#829157','#c7cd8a','#499686','#1a9476'],
 whale:['#5d4b42','#a16e4e','#cba467','#f8d993','#47a79b','#167f87'],
 ring: ['#593e39','#89573d','#b88350','#f5c68b','#658d87','#427f90']
};
const water=[
 ['sail',-39,43,72],['forge',-16,-79,88],['sky',126,-57,74],['whale',93,56,70],['ring',48,-24,53]
];
export const watchFill=b=>b.form==='dyke'?'#7d7460':inks[b.province][1];
export function seaWash(ctx,at,k,w,h){
 if(k>=.055)return;
 ctx.save();
 for(const [id,x,z,r] of water){
  const [u,v]=at({x:x*1000,z:z*1000}),d=k*r*1000;
  if(u+d<0||v+d<0||u-d>w||v-d>h)continue;
  const ink=inks[id][5],wash=ctx.createRadialGradient(u,v,0,u,v,d);
  if(!wash?.addColorStop)continue;
  wash.addColorStop(0,ink+'79');wash.addColorStop(.59,ink+'40');wash.addColorStop(1,ink+'00');
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
 }
 ctx.restore();
}

// The cliff edge itself stays exactly on the surveyed contour. Relief
// dashes are printed inside the cut, never across an open channel.
function hachures(ctx,b,at,k,w,h){
 const points=b.points,n=points.length;
 const inc=Math.max(1,Math.round(7/(640*k)));
 const sign=Math.sign(points.reduce((s,a,i)=>s+points.at(i-1).x*a.z-a.x*points.at(i-1).z,0));
 const rugged=b.province==='sky'||b.province==='ring';
 ctx.lineWidth=1.2;
 for(let row=0;row<2;row++){
  ctx.beginPath();
  for(let i=0;i<n;i+=inc){
   const a=points[i],u=at(a);
   if(a.x<bounds.left||a.z<bounds.top||a.x>bounds.right||a.z>bounds.bottom)continue;
   if(u[0]<-55||u[1]<-55||u[0]>w+55||u[1]>h+55)continue;
   const v=points[(i+inc)%n],d=Math.hypot(v.x-a.x,v.z-a.z);
   if(!d)continue;
   const tx=(v.x-a.x)/d,tz=(v.z-a.z)/d;
   const length=.61+.24*Math.sin(i*.58)+.15*Math.cos(i*2.36);
   const l=(rugged?23:15)*length,skew=(rugged?.37:.57)*l;
   const du=u[0]+tx*(row*2.2+1.3)-sign*tz*4.2;
   const dv=u[1]+tz*(row*2.2+1.3)+sign*tx*4.2;
   ctx.moveTo(du,dv);ctx.lineTo(du-sign*tz*l+skew*tx,dv+sign*tx*l+skew*tz);
  }
  ctx.strokeStyle=row?'#fff1be42':'#10292d50';ctx.stroke();
 }
}

// Etch peaks, flat scarps and tree crowns along the landward watershed.
// These marks are clipped by the coast and retire on the sounding sheets.
const folds={
 瓷背:[[16,-30,4],[14,-37,3],[21,-46,5],[32,-50,4]],
 折脊:[[55,-55,3],[68,-54,5],[81,-48,4],[92,-40,3],[99,-30,4],[103,-18,2]],
 沉边:[[29,19,3],[40,24,4],[53,21,5],[67,19,4],[82,13,3]],
 内唇:[[25,-3,3],[34,0,4]],釉舌:[[59,-7,3]],
 盐阶:[[-65,-85,4],[-63,-73,3],[-66,-60,3],[-68,-48,2],[-9,-98,4],[23,-94,4],[43,-93,4]],
 鲸梳:[[112,-90,4],[131,-88,5],[143,-78,3],[139,-68,4],[146,-51,2],[144,-8,3]],
 岚柱:[[85,-90,2]],石炭坪:[[64,-85,3]],铁棘:[[129,-28,2]],
 根河:[[-66,18,4],[-62,37,6],[-66,55,6],[-55,74,6],[-39,74,5]],
 鳐床:[[68,77,5],[86,73,4],[118,77,5],[143,66,4],[146,54,4]]
};
function interior(g,b,at,k,w,h){
 if(k>.043||!folds[b.name])return;
 const sky=b.province==='sky',flat=b.province==='forge',grove=b.province==='sail';
 const size=Math.min(1.9,k/.0065);
 g.save();g.globalAlpha=.6;g.lineWidth=1;g.strokeStyle='#122934b3';
 for(const [x,z,count] of folds[b.name]){
  const [u,v]=at({x:x*1000,z:z*1000});
  if(u<-140||u>w+140||v<-80||v>h+80)continue;
  for(let i=0;i<count;i++){
   const q=.5+.5*Math.sin(i*71+x*2.3-z*2.7);
   const p=u+size*(i-(count-1)/2)*(grove?8:15),y=v+size*(7*q-2+4*(i%2));
   const r=(grove?6:13)*size*(.68+q*.7),high=sky?r*1.87:grove?r*1.58:flat?r*.67:r*1.18;
   if(b.province==='whale'){
    g.beginPath();g.moveTo(p-r,y);g.quadraticCurveTo(p,y-r*.7,p+r,y+2);g.stroke();continue;
   }
   const f=flat?r*.42:0;
   g.fillStyle=inks[b.province][0];g.beginPath();g.moveTo(p-r,y);g.lineTo(p-f,y-high);
   g.lineTo(p+f,y-high);g.lineTo(p+r,y+1);g.closePath();g.stroke();g.fill();
   g.fillStyle=inks[b.province][2];g.beginPath();g.moveTo(p-r,y);g.lineTo(p-f,y-high);
   g.lineTo(p+f,y-high);g.lineTo(p-r*.23,y-high*.36);g.lineTo(p-r*.08,y-high*.4);g.lineTo(p-r*.34,y);g.fill();
   g.strokeStyle=inks[b.province][3]+'ae';g.beginPath();
   g.moveTo(p-r,y);g.lineTo(p-f,y-high);g.lineTo(p+f,y-high);
   for(let j=1;j<4;j++){
    g.moveTo(p+r*j*.16,y-high*(.82-j*.15));g.lineTo(p+r*(.25+j*.16),y-1);
   }
   g.stroke();g.strokeStyle='#122934b3';
  }
 }
 g.restore();
}

function trace(g,b,at,wet=false){
 g.beginPath();g.moveTo(...at(b.points.at(-1)));
 for(const p of b.points){
  if(wet&&(p.x<bounds.left||p.x>bounds.right||p.z<bounds.top||p.z>bounds.bottom))g.moveTo(...at(p));
  else g.lineTo(...at(p));
 }
 if(!wet)g.closePath();
}

// Retaining walls have two load paths and stone ties. The missing spans
// are left completely blank, including on the largest harbour sheets.
function ties(ctx,b,at,k){
 const {road:d,span}=b;
 const p=at(d.root),len=(span.b-span.a)*k,wide=d.width*k;
 ctx.translate(...p);ctx.rotate(Math.atan2(d.uz,d.ux));
 ctx.translate(span.a*k,0);
 ctx.fillStyle='#533f36';ctx.fillRect(0,-wide*.47,len,wide*.94);
 ctx.fillStyle='#dcb777';ctx.fillRect(0,-wide*.35,len,wide*.7);
 if(k<.014)return;
 ctx.fillStyle='#77564a';
 for(let s=130;s<span.b-span.a;s+=185)ctx.fillRect(s*k,-wide*.67,Math.max(1.3,k*21),wide*1.34);
 if(span!==d.spans.at(-1))return;
 ctx.translate(len,0);ctx.fillStyle='#f8e5b6';ctx.fillRect(-103*k,-116*k,206*k,232*k);
 ctx.fillStyle='#5c4940';ctx.fillRect(-75*k,-87*k,150*k,174*k);
}
export function printBank(ctx,b,at,k,w,h,large){
 const [base,tint,top,shore,swell]=inks[b.province];
 if(!large){ctx.fillStyle=watchFill(b);ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=shore;ctx.stroke();return}
 const made=b.form==='dyke';
 const stroke=(width,col)=>{ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke()};
 if(k<.052){
  if(!b.form){
   stroke(25,swell+'26');stroke(15,swell+'44');
   stroke(11,swell+'4d');stroke(8,'#142a31a1');
  }else stroke(6,'#0a2c36a6');
 }
 ctx.fillStyle=made?'#887a61':tint;ctx.fill();
 ctx.save();ctx.clip();
 if(made)ties(ctx,b,at,k);
 else{
  trace(ctx,b,at,true);
  stroke(81,base+'53');stroke(36,top+'69');stroke(16,top+'b2');stroke(7,base+'67');
  if(!b.form&&k<.05){hachures(ctx,b,at,k,w,h);interior(ctx,b,at,k,w,h)}
 }
 ctx.restore();
 // Hachures replace the current canvas path. Retrace the real metre edge.
 trace(ctx,b,at);
 stroke(k<.05?(made?1.65:b.form?1.25:2.25):1.8,made?'#ffdb95':shore);
}

// Small engravings in the open areas of the world sheet. They belong to
// the type, not the hit index. No axis, radial continuation or city name.
const captions=[
 ['forge',-20,-57,'北炉海岸'],['sky',125,-82,'驭风群峰'],
 ['sail',-28,11,'织帆河口'],['whale',128,27,'浮鲸浅海'],['ring',68,-24,'断瓷内海']
];
function device(g,id){
 const stroke=(...points)=>{
  g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.stroke();
 };
 const fill=(...points)=>{
  g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();g.fill();
 };
 if(id==='sail'){
  fill([-31,0],[-6,1],[27,-2],[19,4],[-21,5]);
  stroke([-11,0],[-6,-32],[0,-1],[18,-23],[18,0]);
  fill([-24,-5],[-8,-29],[-11,-5]);fill([-4,-22],[8,-8],[0,-4]);
  fill([11,-6],[17,-21],[16,-6]);
 }else if(id==='forge'){
  fill([-30,4],[-30,-9],[-15,-16],[-15,-8],[1,-15],[1,-8],[19,-14],[29,-9],[29,4]);
  for(const [x,y] of [[5,-26],[17,-32]]){
   fill([x-4,-7],[x-2,y],[x+2,y],[x+4,-7]);stroke([x-4,y],[x+4,y]);
  }
  g.beginPath();g.moveTo(16,-36);g.bezierCurveTo(6,-42,-11,-32,-31,-35);g.stroke();
  g.fillStyle='#23424b';for(let x=-25;x<=22;x+=8)g.fillRect(x,-5,4,5);
 }else if(id==='sky'){
  g.beginPath();g.moveTo(-36,-16);g.bezierCurveTo(-13,-43,23,-33,38,-18);
  g.bezierCurveTo(13,-10,-13,-5,-36,-16);g.fill();
  stroke([-36,-16],[-44,-24],[-44,-9],[-35,-15]);stroke([-14,-12],[-7,-4],[6,-5],[13,-14]);
  stroke([-29,-2],[-17,-3]);stroke([-25,4],[-4,2]);stroke([11,0],[28,-3]);
 }else if(id==='whale'){
  g.beginPath();g.moveTo(-39,-6);g.bezierCurveTo(-34,-19,-17,-23,5,-14);
  g.bezierCurveTo(16,-9,28,-11,27,-27);g.lineTo(18,-33);g.lineTo(30,-31);g.lineTo(38,-38);
  g.bezierCurveTo(34,-29,35,-6,18,-2);g.bezierCurveTo(0,4,-35,4,-39,-6);g.fill();
  fill([-2,-2],[16,5],[1,-9]);
  g.fillStyle='#214550';g.fillRect(-27,-11,3,3);
  stroke([-25,-25],[-28,-32],[-34,-34]);stroke([-22,-24],[-20,-31],[-15,-35]);
 }
 if(id!=='ring'){
  stroke([-28,10],[-12,10]);stroke([-7,10],[22,10]);stroke([-16,14],[8,14]);
 }
}
export function printNames(ctx,at,k,w,h){
 if(k>.011)return;
 for(const [id,x,z,label] of captions){
  const [u,v]=at({x:x*1000,z:z*1000});
  if(u<88||u>w-88||v<61||v>h-21)continue;
  ctx.save();ctx.translate(u,v);ctx.globalAlpha=Math.min(.9,Math.max(0,(.011-k)*245));
  ctx.strokeStyle=ctx.fillStyle=inks[id][3];ctx.lineWidth=1.75;
  ctx.save();ctx.translate(0,-35);ctx.scale(.84,.84);device(ctx,id);ctx.restore();
  ctx.font='bold 23px "STKaiti","KaiTi","Microsoft YaHei"';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.strokeStyle='#102f3acf';ctx.lineWidth=5;
  for(let j=0;j<label.length;j++){
   const x=(j-(label.length-1)/2)*30;ctx.strokeText(label[j],x,0);ctx.fillText(label[j],x,0);
  }
  ctx.restore();
 }
}
