import {PI} from '../math.js';
import {groundSample} from '../game/archipelago.js';
import {shade,STONE,WOOD,IRON,LAMP,CLOTH,CORD,ROOF} from './forge.js';
import {harbourTower} from './harbourMarks.js';
import {trades} from './townLots.js';
import {ridgeFloor,ridgeWalk} from './ridge.js';

const edge=0xe4cfab,stone=0x8e7c68,oak=0x785036,iron=0x324149;
const chalk=0xf7e8cc;
const paving=[0xcdb68f,0xbf9d78,0xcbc8ad,0xd4b281,0x9b9486,0xe0ccaf,0xd6b38c,0xb6aca2];

// A flight has exposed treads and risers but no hidden boxes underneath.
// Each cheek reaches the landing. The last tread is flush at the top.
function steps(b,x,z,w,from,to,run,n){
 const left=x-w/2,right=x+w/2;
 const p=(X,Y,Z)=>[X,Y,Z];
 for(let i=0;i<n;i++){
  const Z=z-i*run/n,Q=z-(i+1)*run/n;
  const Y=from+i*(to-from)/n,T=from+(i+1)*(to-from)/n;
  b.quad(p(left,Y,Z),p(right,Y,Z),p(right,T,Z),p(left,T,Z),stone,STONE,stone,edge,edge);
  b.quad(p(left,T,Z),p(right,T,Z),p(right,T,Q),p(left,T,Q),i%2?0xd4bc9a:edge,STONE);
  for(const X of [left,right])b.quad(p(X,from-.04,Z),p(X,T,Z),p(X,T,Q),p(X,from-.04,Q),stone,STONE);
 }
}

export function streetBase(b,land,street,low=false){
 const {row,y}=street,{r,port:id}=land;
 const start=[43,74,105,142][row],end=[74,105,136,157][row];
 const Z=r-(start+end)*.5,deck=shade(paving[id],.97-row*.061);
 if(row===3){
  b.box(0,y-6,Z,273,12,end-start,deck,STONE);
  if(!low){
   // Cap the exposed end of the ridge; the footing reaches through the
   // stepped cut to the original slope.
   for(const s of [-1,1]){
    b.box(s*136.41,y-.41,Z,1.21,.86,15.48,edge,STONE);
    for(const t of [-1,0,1])b.box(s*136.41,y-6.26,Z+t*6.16,1.23,11.84,1.14,stone,STONE);
   }
   b.box(0,ridgeWalk-4.3,r-139,275,8.6,6,stone,STONE);
   for(const house of street.homes){
    const X=house.x+house.door*(house.w/3);
    steps(b,X,r-140.77,3.43,ridgeWalk,ridgeFloor,1.23,4);
   }
  }
  return;
 }
 for(const s of [-1,1]){
  const inner=low?0:7.52,width=112-inner,X=s*(inner+width*.5);
  b.box(X,y-8.34,Z,width,16.68,end-start,deck,STONE);
  if(low)continue;
  // The side streets sit on dressed stone, with wide buttresses where
  // their foundations meet the beach. Keep the parapet outside doors.
  b.box(112*s,y-.34,Z,1.01,.75,end-start,edge,STONE);
  for(const j of [-1,0,1]){
   const t=Z+9.4*j;
   b.box(112*s,y-7.85,t,1.28,14.92,1.63,stone,STONE);
   b.box(112*s,y+.26,t,1.35,.51,1.76,edge,STONE);
  }
  const lintel=(a,c)=>b.box((a+c)*.5*s,y-.219,r-start-.044,c-a,.44,.51,edge,STONE);
  if(!row){lintel(7.52,54.75);lintel(61.25,112)}
  else lintel(7.52,112);
  if(!row){
   steps(b,s*58,r-40.7,6.5,9.5,y,2.3,6);
   for(const offset of [32,83]){
    const x=s*offset,z=r-44.21;
    b.cyl(x,y+.6,z,.58,1.21,iron,IRON,6,.33);
    b.cyl(x,y+3.81,z,.194,5.37,iron,IRON,5,.131,false);
    b.cyl(x,y+7,z,.61,1.32,0xffba58,LAMP,6,.69);
    b.cyl(x,y+7.87,z,.91,.66,trades[id].tile[0],ROOF,6,.16);
   }
  }else{
   const last=groundSample(land,0,r-(row===1?58:89)).height+1.61;
   steps(b,s*(row===1?18:31),r-start+3.1,5.64,last,y,3.1,7);
  }
 }
}

export function mainStair(b,land,courtY){
 const r=land.r,stoneY=z=>groundSample(land,0,z).height+2.012;
 // The port clerks walk a loop here. The central paving occupies a real
 // gap between terraces, so steps cannot emerge through the next street.
 steps(b,0,r-33.41,15.04,9.5,stoneY(r-37),3.59,7);
 for(let i=0;i<23;i++){
  const Z=r-38-2*i,Y=stoneY(Z);
  b.box(0,Y-6,Z,15.04,12,2,i%2?0xc6ae8e:0xd6be9a,STONE);
 }
 const top=stoneY(r-82);
 b.box(0,top-6,r-85.5,15.04,12,5,stone,STONE);
 steps(b,0,r-83,15.04,top,courtY,5,10);
 b.box(0,6.8,r-112,15.04,13.6,48,stone,STONE);
}

// Dark stone at the waterline changes to light, dry coping. Leave all
// five access ramps open, even the handrails at either end of the flight.
export function seawall(b,land,low=false){
 const {r,port:id}=land,tone=trades[id].tile[0],Z=r-13.3;
 // Taper the last span into the stone tower drum. Keeping the full
 // rectangular end would slice off the cylinder in the beam-on view.
 const deck=paving[id];
 b.box(0,2.5,r-28.15,210,14,29.7,deck,STONE);
 for(const s of [-1,1]){
  const A=[105*s,9.5,Z],B=[115*s,9.5,r-15.22],C=[115*s,9.5,r-32.75];
  const D=[112*s,9.5,r-43],E=[105*s,9.5,r-43];
  b.quad(A,B,C,E,deck,STONE);
  b.tri(E,C,D,deck,STONE);
  const foot=P=>[P[0],-4.5,P[2]];
  for(const [a,c] of [[A,B],[C,D],[D,E]]){
   const base=shade(deck,.75);
   b.quad(foot(a),foot(c),c,a,base,STONE,base,deck,deck);
  }
  harbourTower(b,115*s,r-24,tone,low);
 }
 if(low)return;
 for(const s of [-1,1])for(const start of [6.51,54.51]){
  const l=start*s,w=34.98*s,x=l+w*.5;
  b.box(x,4.02,Z-.29,Math.abs(w),8.27,1.5,shade(stone,.8),STONE);
  b.box(x,1.03,Z+.45,Math.abs(w),1.78,.19,0x525751,STONE);
  b.box(x,8.49,Z+.13,Math.abs(w),.93,1.24,edge,STONE);
  b.box(x,9.79,Z-.3,Math.abs(w),.64,1.03,0xb19b78,STONE);
  for(let i=0;i<6;i++){
   const X=l+w*(i+.5)/6;
   b.box(X,4.48,Z+.41,1.13,10.36,1.39,0xc0a887,STONE);
   b.box(X,9.81,Z+.38,1.49,.62,1.86,edge,STONE);
   if(i%3===1){
    b.cyl(X,10.79,Z+.33,.48,1.39,iron,IRON,7);
    b.cyl(X,11.48,Z+.33,.65,.29,0x705a3e,IRON,7);
   }
  }
  for(let j=0;j<3;j++){
   const Y=2.93+1.72*j;
   b.quad([l,Y,Z+.484],[l+w,Y,Z+.484],[l+w,Y+.105,Z+.484],[l,Y+.105,Z+.484],id===1?edge:0x665a4c,STONE);
  }
 }
}

function booth(b,x,z,id,k){
 const {tile}=trades[id],dye=id===1?0xc67728:tile[k%3];
 const a=k%2?6.6:7.1,top=k%2?16.56:17.12;
 for(const s of [-1,1])for(const t of [-1,1]){
  const X=x+s*(a-.75),Z=z+t*2.87;
  b.line([X,9.5,Z],[X,top-1.19,Z],.212,oak,WOOD);
 }
 b.line([x-a,top,z],[x,top-.32,z],.167,oak,WOOD);
 b.line([x,top-.32,z],[x+a,top,z],.167,oak,WOOD);
 const n=id===6?9:7;
 const pt=(j,t)=>[x-a+2*a*j/n,top-Math.abs(t)*1.65-.32*Math.sin(PI*j/n),z+t*3.94];
 for(let j=0;j<n;j++){
  const col=j%2===0?dye:chalk;
  for(const t of [-1,1]){
   b.quad(pt(j,0),pt(j,t),pt(j+1,t),pt(j+1,0),col,CLOTH,shade(col,.77),shade(col,.83),col);
   const mid=pt(j+.5,t);mid[1]-=k%2?.87:1.16;
   b.tri(pt(j,t),mid,pt(j+1,t),col,CLOTH);
  }
 }
 const face=z+2.17;
 b.box(x,10.28,face,10.81,1.56,1.79,oak,WOOD);
 b.box(x,11.1,face,11.26,.21,1.94,0xba8350,WOOD);
 // Traders stand at the back of this counter. Stock stays clear of both
 // the trader's feet and the walking lane immediately beyond it.
 for(let j=-2;j<=2;j++){
  const X=x+j*2.02,c=[0xb85227,0xdfac3a,0x7fa050,0x8d3e3e,0xe8c499][(j+2+k+id)%5];
  if(k%2)b.cyl(X,11.76,face,.84,1.19,c,WOOD,6,.57);
  else{
   b.box(X,11.4,face,1.92,.43,1.56,0xb88552,WOOD);
   b.cyl(X,11.79,face,.82,.74,c,WOOD,6,.32);
  }
 }
 for(const s of [-1,1])b.line([x+s*a,top-1.65,z+3.94],[x+s*(a-.75),top-1.14,z+2.87],.117,oak,WOOD);
}

export function market(b,land){
 const {r,port:id}=land,tiles=trades[id].tile;
 for(const [k,x] of [-87,-25,25,87].entries())booth(b,x,r-31.56,id,k);
 for(const s of [-1,1]){
  // Keep cloth and halyards outside both traversing crane envelopes.
  const H=20.39,Z=r-17.68;
  for(const X of [12,61])b.cyl(X*s,15,Z,.16,11.41,oak,WOOD,5);
  const pin=t=>[s*(12+49*t/13),H-Math.sin(PI*t/13)*2.82,Z];
  for(let j=0;j<13;j++){
   const m=pin(j+.5);m[1]-=id===6?2.94:2.22;m[2]+=.57;
   b.line(pin(j),pin(j+1),.084,iron,CORD);
   b.tri(pin(j),m,pin(j+1),[chalk,0xdb9239,tiles[1],tiles[0]][j%4],CLOTH);
  }
 }
}
