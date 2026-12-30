// Print the game's metre outlines directly. No survey mask, vessel, contact,
// automatic route or expedition is part of this layer.
import {bounds,globalPoint,shores,islets,islands,QUAY_EDGE} from '../../game/archipelago.js';
import {coasts} from '../../game/world/coasts.js';
import {isobath,cutProfile,shoalHeads} from '../../game/world/shoalField.js';
import {clamp} from './paper.js';
import {sequence,dot,line,wash,navy,tau} from './ink.js';

const coastInk='#345562';
const pigments={
 ring:['#e8cfaa','#a77b42','#815b37'],forge:['#e5caa1','#9f703a','#865a38'],
 sky:['#cbd0b6','#7d815e','#525632'],whale:['#c2cdb4','#718065','#505e43'],
 sail:['#d3d3b2','#85805b','#56552e']
};
const relief=new WeakMap();

function grain(c){
 const tile=c.canvas.ownerDocument.createElement('canvas');
 const n=192;tile.width=tile.height=n;
 const g=tile.getContext('2d'),data=g.createImageData(n,n),random=sequence(88117);
 for(let i=0;i<data.data.length;i+=4){
  const light=random()>.5;
  data.data[i]=light?255:67;data.data[i+1]=light?248:43;data.data[i+2]=light?232:26;
  data.data[i+3]=Math.round(random()*12);
 }
 g.putImageData(data,0,0);
 return c.createPattern(tile,'repeat');
}
function visible(b,r){
 return b.right>=r.l&&b.left<=r.r&&b.top<=r.b&&b.bottom>=r.t;
}
function contour(c,bank){
 c.beginPath();const p=bank.points;
 c.moveTo(p[0].x,p[0].z);
 for(let i=1;i<p.length;i++)c.lineTo(p[i].x,p[i].z);
 c.closePath();
}
function mountains(c,bank,id,k,r,colour){
 if(bank.form||k>=.083)return;
 if(!relief.has(bank)){
  const random=sequence(7317+id*7933),ridges=[];
  const x=Math.max(bank.left,bounds.left),z=Math.max(bank.top,bounds.top);
  const w=Math.min(bank.right,bounds.right)-x,h=Math.min(bank.bottom,bounds.bottom)-z;
  for(let j=0;j<w*h/29000000;j++)ridges.push({x:x+w*random(),z:z+h*random(),m:620+920*random()});
  relief.set(bank,ridges);
 }
 c.save();c.globalAlpha=.53*clamp((.083-k)/.052,0,1);
 c.beginPath();
 for(const hill of relief.get(bank)){
  const {x,z,m}=hill;
  if(x+2*m<r.l||x-2*m>r.r||z+m<r.t||z-m>r.b)continue;
  c.moveTo(x-m,z+.45*m);c.lineTo(x-.51*m,z+.15*m);c.lineTo(x-.3*m,z+.14*m);
  c.lineTo(x,z-.18*m);c.lineTo(x+.53*m,z+.2*m);c.lineTo(x+1.18*m,z+.4*m);
  for(let j=1;j<=5;j++){
   c.moveTo(x+j*m*.15,z+m*(j*.1-.18));
   c.lineTo(x+m*(j*.185-.25),z+m*(j*.072+.11));
  }
 }
 c.strokeStyle=colour;c.lineWidth=.92/k;c.stroke();c.restore();
}
function hatching(c,bank,id,k,r,colour){
 const size=bank.form==='dyke'?4:k>.011?14:9;
 const p=bank.points;
 c.beginPath();
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length];
  if(Math.min(a.x,b.x)>r.r||Math.max(a.x,b.x)<r.l||
     Math.min(a.z,b.z)>r.b||Math.max(a.z,b.z)<r.t)continue;
  const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z);
  if(len<1)continue;
  const n=Math.min(1600,Math.ceil(k*len/(bank.form==='dyke'?5:3.15)));
  const random=sequence(4365+i*2593+id*514);
  for(let j=0;j<n;j++){
   const f=(j+random())/n,u=a.x+f*x,v=a.z+f*z,s=(.27+random()*.88)*size/(k*len);
   c.moveTo(u-z*s,v+x*s);c.lineTo(u+z*s,v-x*s);
  }
 }
 c.strokeStyle=colour+'82';c.lineWidth=.82/k;c.stroke();
}
function mainland(c,k,region){
 for(let i=0;i<coasts.length;i++){
  const bank=coasts[i];
  if(!visible(bank,region))continue;
  const [base,wash,shadow]=pigments[bank.province]||pigments.ring;
  contour(c,bank);
  // The engraved coastal wash gives way to the game's depth scale at
  // close range. The dark hairline always follows the collision polygon.
  const broad=Math.max(15,k*isobath(bank,7)),middle=Math.max(9,k*isobath(bank,4));
  for(const [size,colour] of [[broad,'#73a9ad21'],[middle,'#5d9eaa34'],[Math.max(4,k*isobath(bank,2)),'#44879943'],[2,'#71aca6a8']]){
   c.lineWidth=2*size/k;c.strokeStyle=colour;c.stroke();
  }
  c.fillStyle=bank.form==='dyke'?'#c09b63':base;c.fill();
  c.strokeStyle=coastInk;c.lineWidth=(k>.011?1.65:1.3)/k;c.stroke();
  c.save();c.clip();
  c.strokeStyle=wash+'42';c.lineWidth=(k>.011?24:14)/k;c.stroke();
  c.strokeStyle=bank.form==='dyke'?'#e6c893':'#fff0ce';c.lineWidth=(bank.form==='dyke'?2:6)/k;c.stroke();
  mountains(c,bank,i,k,region,shadow);
  hatching(c,bank,i,k,region,shadow);
  c.restore();
  contour(c,bank);c.strokeStyle=coastInk;c.lineWidth=(k>.011?1.55:1.25)/k;c.stroke();
 }
}

// Overlapping circles form one island. Keep only the exposed arcs for the
// engraving, so seams between the collision bodies cannot look like channels.
function exposed(a,parts){
 let intervals=[[0,tau]];
 for(const b of parts){
  if(b===a)continue;
  const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z);
  if(d+a.r<=b.r)return [];
  if(d>=a.r+b.r||d+b.r<=a.r)continue;
  const t=Math.atan2(z,x);
  const half=Math.acos(clamp((d*d+a.r*a.r-b.r*b.r)/(2*d*a.r),-1,1));
  for(const shift of [0,tau]){
   const lo=t-half+shift,hi=t+half+shift;
   intervals=intervals.flatMap(([l,h])=>{
    if(hi<=l||lo>=h)return [[l,h]];
    const next=[];
    if(l<lo)next.push([l,lo]);
    if(hi<h)next.push([hi,h]);
    return next;
   });
  }
 }
 return intervals;
}
const ports=shores.map(land=>{
 const parts=islands.filter(b=>b.port===land.port&&!b.jetty);
 return {land,parts,edges:parts.map(p=>exposed(p,parts)),
  works:islands.filter(b=>b.port===land.port&&b.jetty)};
});
function circles(c,parts,depth=0){
 c.beginPath();
 for(const p of parts){
  const radius=p.r+(depth?isobath(p,depth):0);
  c.moveTo(p.x+radius,p.z);c.arc(p.x,p.z,radius,0,tau);
 }
}
// A thin apron, three walks and the two outer piers, in the harbour's
// local frame. The public quay edge stays fixed at every magnification.
// The pale underprint retains the slightly broader fender clearances.
function quay(c,land,works,k){
 circles(c,works);c.fillStyle='#9e713c50';c.fill();
 c.save();c.translate(land.x,land.z);c.rotate(land.yaw);c.translate(0,land.r);
 const walk=(x,y,w,h)=>{
  c.fillStyle='#bd8953';c.fillRect(x,y,w,h);
  c.strokeStyle=coastInk;c.lineWidth=1.25/k;c.strokeRect(x,y,w,h);
 };
 for(const x of [-96,-48,0,48,96]){
  const outer=Math.abs(x)>75,width=outer?9.8:11.8,end=outer?16:31;
  // The chart shows a circular shoreline, while the quay model has a
  // straight sea wall. Continue the landward lip to the printed arc.
  const depth=land.r-Math.sqrt(land.r**2-(Math.abs(x)+width/2)**2);
  const start=Math.max(13.3,depth+1);
  walk(x-width/2,-start,width,end+start);
  if(k>.4)line(c,x,1-start,x,end-1,'#f2d2a1',1.25/k);
 }
 walk(-68,31,136,QUAY_EDGE-31);
 if(k>.23){
  line(c,-67,34,67,34,'#f6d8a7',1/k);
  for(let x=-60;x<=60;x+=15)dot(c,x,41,1.4/k,coastInk);
 }
 c.restore();
}
function islandRelief(c,land,k){
 // Short survey hachures on the island's actual high lobes. Keep the
 // dredged approach and all the public anchorage marks clear.
 for(const hill of land.parts){
  const r=hill.r*.46;
  if(r*k<13)continue;
  const p=globalPoint(land,hill.x,hill.z);
  const random=sequence(755+hill.h*893+land.port),tilt=land.yaw+random()*.8;
  c.save();c.translate(p.x,p.z);c.rotate(tilt);
  c.beginPath();
  const n=Math.round(2*r*k/4);
  for(let i=0;i<n;i++){
   const t=2*(i+random()*.4)/n-1,x=t*r;
   const ridge=Math.sin(t*4)*.094*r;
   for(const side of [-1,1]){
    const h=side*r*(.28+random()*.34)*(1-t*t);
    c.moveTo(x,ridge+side*1.5/k);c.lineTo(x+h*.32,ridge+h);
   }
  }
  c.strokeStyle='#89663880';c.lineWidth=.96/k;c.stroke();c.restore();
 }
}
function harbours(c,k,r){
 if(k<.007)return;
 for(const {land,parts,edges,works} of ports){
  if(land.x<r.l-700||land.x>r.r+700||land.z<r.t-700||land.z>r.b+700)continue;
  if(k>.06){
   for(const [depth,tint] of [[7,'#88b6b776'],[4,'#5eaba876'],[2,'#b2c599a8']]){
    c.save();c.beginPath();c.rect(land.x-900,land.z-900,1800,1800);
    for(const [i,[u,v]] of cutProfile(land,depth).entries()){
     const p=globalPoint(land,u,v);
     if(i)c.lineTo(p.x,p.z);else c.moveTo(p.x,p.z);
    }
    c.closePath();c.clip('evenodd');
    circles(c,parts,depth);c.fillStyle=tint;c.fill();c.restore();
   }
  }
  for(const [width,colour] of [[15,'#73a9ad44'],[8,'#5d9eaa55'],[3,coastInk]]){
   c.beginPath();
   parts.forEach((p,i)=>{
    for(const [from,to] of edges[i]){
     c.moveTo(p.x+Math.cos(from)*p.r,p.z+Math.sin(from)*p.r);
     c.arc(p.x,p.z,p.r,from,to);
    }
   });
   c.lineWidth=width/k;c.strokeStyle=colour;c.stroke();
  }
  circles(c,parts);c.fillStyle='#e3c899';c.fill();
  if(k<.045)continue;
  c.beginPath();
  parts.forEach((p,i)=>{
   const random=sequence(3765+i);
   for(const [from,to] of edges[i]){
    const n=Math.ceil((to-from)*p.r*k/3.4);
    for(let j=0;j<n;j++){
     const a=from+(to-from)*(j+random())/n;
     const x=Math.cos(a),z=Math.sin(a),length=(3+random()*8)/k;
     c.moveTo(p.x+x*p.r,p.z+z*p.r);c.lineTo(p.x+x*(p.r-length),p.z+z*(p.r-length));
    }
   }
  });
  c.lineWidth=.8/k;c.strokeStyle='#84613190';c.stroke();
  islandRelief(c,land,k);
  quay(c,land,works,k);
 }
}
function outcrops(c,k,r){
 for(const rock of islets){
  const {x,z}=rock,a=rock.r;
  if(x+a<r.l||x-a>r.r||z+a<r.t||z-a>r.b)continue;
  const radius=Math.max(a,1.55/k);
  if(radius*k>4){
   dot(c,x,z,radius+Math.max(3/k,isobath(rock,7)),'#8cbdb971');
   dot(c,x,z,radius+Math.max(2/k,isobath(rock,4)),'#74a89f83');
  }
  dot(c,x,z,radius,'#d2b584',coastInk,1.1/k);
  if(a*k<14)continue;
  c.beginPath();const random=sequence(957+rock.id);
  for(let i=0;i<tau;i+=3.24/(a*k)){
   const len=Math.min(a*.4,(3+random()*7)/k);
   c.moveTo(x+a*Math.cos(i),z+a*Math.sin(i));
   c.lineTo(x+(a-len)*Math.cos(i),z+(a-len)*Math.sin(i));
  }
  c.strokeStyle='#85593783';c.lineWidth=.82/k;c.stroke();
 }
 // Only soundings on the marked heads are public. Unmarked offshore
 // rocks have no glyph or privileged warning on this paper.
 if(k>.25)for(const q of shoalHeads){
  if(!q.teeth[0].marked||q.x<r.l||q.x>r.r||q.z<r.t||q.z>r.b)continue;
  circles(c,q.teeth,2);c.fillStyle='#8eaa8e96';c.fill();
  circles(c,q.teeth);c.fillStyle='#816d52';c.fill();
  const a=3.8/k;
  line(c,q.x-a,q.z,q.x+a,q.z,'#72401c',1.5/k);
  line(c,q.x,q.z-a,q.x,q.z+a,'#72401c',1.5/k);
 }
}
function borders(c,view){
 const a=view.project({x:bounds.left,z:bounds.top}),b=view.project({x:bounds.right,z:bounds.bottom});
 for(const [v,sign,swapped] of [[a.x,-1,false],[a.y,-1,true],[b.x,1,false],[b.y,1,true]]){
  const length=swapped?view.h:view.w,h=swapped?view.w:view.h;
  if(sign<0?v<0:v>length)continue;
  c.save();
  if(swapped)c.transform(0,1,1,0,0,0);
  c.translate(v,0);c.scale(sign,1);
  c.fillStyle=wash(c,0,0,44,0,['#ece2ca86','#ede3cdea','#ede3ce']);
  c.fillRect(0,0,length,h);
  c.setLineDash([5,5]);line(c,0,0,0,h,'#786e557a');
  c.restore();
 }
}
export function atlas(c){
 const texture=grain(c);
 return view=>{
  const {w,h,k,x,z}=view;
  c.fillStyle=wash(c,0,0,w,h,['#eadfc7','#f8f2e4','#f5eddd','#fbf5e7','#e6dbc2']);
  c.fillRect(0,0,w,h);
  const u=(w/2+23)/k,v=(h/2+23)/k;
  const r={l:x-u,t:z-v,r:x+u,b:z+v};
  c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(-x,-z);
  c.lineJoin='round';c.lineCap='round';c.strokeStyle=navy;
  mainland(c,k,r);harbours(c,k,r);outcrops(c,k,r);
  c.restore();borders(c,view);
  c.fillStyle=texture;c.fillRect(0,0,w,h);
 };
}
