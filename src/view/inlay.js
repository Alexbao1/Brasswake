import * as T from 'three';
import { TAU, PI, rng } from '../math.js';

// A single offline relief atlas, shared by all hulls. Red is metal, green the burnished
// edge, blue the recess. A loft supplies its own coordinate system, so a refit never
// has to paste a flat emblem over a curved plate.
export const FOLIO={
 ginkgo:1,branch:2,banner:3,wave:4,sun:5,wings:6,feather:7,scales:8,
 lily:9,bouquet:10,solar:11,wreath:12,lashed:13,veil:14,labyrinth:15,storm:16
};
let relief;
export function inlay(){
 if(relief)return relief;
 // Vector ornament uses Path2D only, including in the portrait worker.
 const canvas=typeof document==='undefined'?new OffscreenCanvas(2048,2048):document.createElement('canvas');
 if(canvas.width!==2048)canvas.width=2048;
 if(canvas.height!==2048)canvas.height=2048;
 const ctx=canvas.getContext('2d'),R=rng('gilding');
 if(!ctx)throw Error('无法绘制金饰图集');
 ctx.fillStyle='black';ctx.fillRect(0,0,2048,2048);
 ctx.lineJoin='round';ctx.lineCap='round';
 const gold='#ff9100',bronze='#c33810',lit='#fff402',wire='#ea7000',shade='#21129b';
 function at(x,y,angle,sizeX,sizeY,draw){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sizeX,sizeY);draw();ctx.restore();
 }
 function cell(i,draw){
  const x=(i-1)%4*512,y=Math.floor((i-1)/4)*512;
  at(x+7,y+7,0,.97265625,.97265625,()=>{
   ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip();draw();
  });
 }
 function stroke(p,color=gold,w=3,fill=null){
  const path=new Path2D(p);
  if(fill){ctx.fillStyle=fill;ctx.fill(path)}
  if(w>0){ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke(path)}
 }
 function dot(x,y,r=5,col=lit){
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
 }
 function orbit(x,y,r,c=wire,w=4){
  ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();
 }
 function vein(){
  const shape='M0 0 C-6 -88 -19 -128 -154 -190 Q-167 -206 -150 -225 Q-149 -248 -132 -252 Q-119 -272 -105 -270 Q-98 -285 -72 -285 Q-48 -307 -13 -297 L0 -257 L13 -297 Q48 -307 72 -285 Q98 -285 105 -270 Q119 -272 132 -252 Q149 -248 150 -225 Q167 -206 154 -190 C19 -128 6 -88 0 0Z';
  stroke(shape,shade,10,bronze);stroke(shape,lit,4);
  for(const f of [1,-1])at(0,0,0,f,1,()=>{
   for(let i=0;i<11;i++){
    const t=i/10,xx=11+t*131,y=-291+t*t*85;
    stroke(`M2 -24 C${4+t*25} -131 ${xx*.36} ${y+67} ${xx} ${y} L${xx-7} ${y+3} Q${xx*.32} ${y+83} 2 -24`,gold,2,i%3===1?lit:gold);
   }
   stroke('M0 -8 Q17 -122 144 -189 Q27 -111 0 -8',lit,2,gold);
  });
  dot(0,-6,8,lit);
 }
 function ivy(){
  stroke('M0 0 C0 -87 86 -121 157 -105 C222 -90 220 -13 179 -22 C143 -31 177 -65 185 -52',shade,9);
  stroke('M0 0 C0 -87 86 -121 157 -105 C222 -90 220 -13 179 -22 C143 -31 177 -65 185 -52',gold,4);
  stroke('M32 -67 Q76 -139 163 -106 Q83 -117 32 -67M104 -109 Q191 -185 207 -114 C178 -154 146 -115 104 -109',lit,2,wire);
  stroke('M43 -62 C76 -116 169 -90 129 -55 C118 -90 88 -89 43 -62',bronze,3,gold);
  stroke('M54 -121 Q67 -142 56 -170 L67 -181 Q90 -145 54 -121',gold,3,lit);
  dot(184,-51,6);dot(95,-63,8);dot(90,-140,5);dot(106,-153,3);
 }
 function fanSeal(){
  at(256,431,0,1.02,1.15,vein);
  for(const f of [1,-1])at(256,432,0,f,1,()=>{
   at(0,0,-.46,1.33,.75,ivy);
   stroke('M0 49 Q32 -57 172 -92 Q45 -46 0 49',lit,3,wire);
   stroke('M31 31 Q77 -47 226 -58',gold,4);
   stroke('M80 12 Q130 -41 226 -49 Q160 -28 80 12',wire,3,gold);
   stroke('M25 -402 Q126 -412 189 -308 Q107 -397 25 -402',bronze,3,gold);
   dot(200,-279,7);dot(211,-251,4);dot(37,54,5);
  });
  dot(256,53,11);dot(256,495,6);
 }
 cell(1,fanSeal);
 cell(2,()=>{
  stroke('M-10 461Q155 411 258 249T550 72',gold,5);
  at(246,267,1.18,.73,.63,vein);at(62,432,.17,.53,.58,vein);
  at(347,146,.92,.47,.46,vein);at(26,440,.187,1.29,.95,ivy);
  at(159,370,-.57,.75,1.2,ivy);at(385,117,2.23,1.36,.72,ivy);
  for(let i=0;i<48;i++)dot(R(4,505),R(0,506),R(1,5),R()<.6?gold:bronze);
 });
 cell(3,()=>{
  for(const f of [1,-1])at(256,256,0,f,1,()=>{
   stroke('M235 -201L235 69Q215 162 9 201M198 -240L198 -108Q233 63 0 184',gold,5);
   stroke('M92 203 Q243 159 232 62 Q233 212 92 203',lit,3,gold);
   stroke('M10 -194Q133 -196 197 -90 Q164 -167 10 -194',lit,3,wire);
   at(0,179,.19,1.17,.81,ivy);
   dot(198,-214,11);dot(133,219,9);dot(174,209,5);
  });
  at(256,323,0,.83,.72,vein);
  dot(256,211,19,lit);orbit(256,211,26);
 });
 function surf(){
  for(let i=0;i<9;i++)at(-48+i*74,415+Math.sin(i*.84)*26,-.16,1,.97,()=>{
   for(let j=0;j<5;j++)stroke(`M-99 ${j*12} Q-35 ${j*12-183} 40 ${j*12-115}Q60 ${j*12-82} 28 ${j*12-92}`,j===0?lit:j&1?bronze:gold,j===0?6:3);
   dot(21,-134,5);
  });
 }
 cell(4,()=>{
  at(-73,-54,-.13,1.26,.91,surf);
  at(-12,-177,-.09,1.25,.91,surf);
  surf();
 });
 function star(n,long,short,r){
  for(let i=0;i<n;i++)at(256,256,i*TAU/n,.99,.99,()=>{
   const q=i%2===0?long:short;
   stroke(`M0 -${q}L13 -${r}H-13Z`,gold,2,wire);
   stroke(`M0 -${q}L9 -${r}H0Z`,lit,1,lit);
  });
  for(const [d,c,w] of [[r,lit,11],[r-11,bronze,3],[r-21,gold,4]])orbit(256,256,d,c,w);
 }
 cell(5,()=>{
  star(32,223,166,107);star(8,79,35,24);dot(256,256,12,gold);
  for(let j=0;j<24;j++)at(256,256,j*TAU/24,1,1,()=>dot(0,-242,5));
 });
 cell(6,()=>{
  for(const f of [1,-1])at(256,256,0,f,1,()=>{
   for(let i=0;i<5;i++)at(0,i*41,i*.084,1-i*.052,1,()=>{
    stroke('M0 0Q53 -120 128 -128Q217 -140 245 -205C226 -68 126 -156 0 0',lit,3,bronze);
   });
   at(25,115,.1,.87,.65,ivy);
  });
  stroke('M256 60L281 261L256 487L231 261Z',gold,5,wire);
  dot(256,46,9);
 });
 cell(7,()=>{
  stroke('M274 -34Q316 156 249 520',lit,8);
  for(let i=0;i<9;i++)for(const f of [1,-1])at(276-i*i*.33,146+i*44,0,f*(.87+.17*Math.sin(i*.612)),1,()=>{
   stroke('M0 0C28 -91 146 -57 206 -168Q197 -73 103 -62 Q62 -56 0 0',gold,2,i%2?bronze:gold);
   dot(80,-51,6);
  });
 });
 cell(8,()=>{
  for(let i=-1;i<5;i++)for(let j=-1;j<8;j++)at(i*128,74*j,0,1,1,()=>{
   ctx.translate(j%2?64:0,0);
   stroke('M0 71Q51 58 64 0Q77 58 128 71Q63 69 64 98Q63 69 0 71',gold,3,bronze);
   dot(64,48,6);
  });
 });
 cell(9,()=>{
  for(let i=0;i<2;i++)for(let j=0;j<9;j++)at(256,256,j*TAU/9+i*PI/9,1-i*.35,1-i*.35,()=>{
   stroke('M0 -230Q-102 -130 0 1Q102 -130 0 -230',gold,4);
   stroke('M0 -218L-11 -110L0 -58L11 -110Z',lit,1,gold);
  });
  dot(256,256,19,gold);
 });
 cell(10,()=>{
  at(302,496,-.083,.659,1.329,vein);
  at(288,482,-.566,.466,1.091,vein);
  at(313,461,.671,.419,.977,vein);
  at(261,454,-.584,-1.237,1.047,ivy);
  at(331,391,-.121,.775,.691,ivy);
  stroke('M257 491 Q198 364 24 314 Q191 337 257 491',gold,3,lit);
  stroke('M234 477 Q167 358 33 366 Q108 329 234 477',wire,3,gold);
  for(let i=0;i<24;i++)dot(R(11,428),R(88,490),R(1,4),gold);
 });
 cell(11,()=>{
  star(12,239,162,87);
  for(let i=0;i<6;i++)at(256,256,i*PI/3,.3,.44,()=>at(-132,-259,.418,1,1,vein));
  orbit(256,256,54);dot(256,256,23);
 });
 cell(12,()=>{
  for(let f of [1,-1])at(256,256,0,f,1,()=>{
   stroke('M-25 222Q239 192 169 -132',lit,7);
   for(let i=0;i<6;i++)at(32+145*Math.sin(i*.365),215-322*(i/5)**1.33,1.1-i*.12,.21,.29,vein);
  });
  at(256,215,0,.53,.51,vein);
 });
 cell(13,()=>{
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)at(i*128,j*128,.73,1,1,()=>{
   stroke('M0 -118L35 0H12Z',gold,4,gold);dot(65,0,14);
  });
 });
 cell(14,()=>{
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)at(i*129,134+j*128,0,.66,.53,()=>{
   ctx.translate((j%2)*96-12,0);at(0,0,0,.49,.60,vein);at(5,-12,-.3,.47,.41,ivy);
  });
 });
 cell(15,()=>{
  for(let j=-1;j<5;j++)for(let i=-1;i<5;i++)at(i*128,j*128,0,1,1,()=>{
   stroke('M0 0H110V92H36V36H74V56 M0 0V128',gold,9);dot(20,110,6);
  });
 });
 cell(16,()=>{
  for(let f of [1,-1])at(256,256,0,f,1,()=>{
   stroke('M0 -231Q18 -46 249 -104Q54 -53 0 138Z',gold,3,bronze);
   at(65,-51,.73,.7,.45,vein);at(215,78,PI,.92,1.05,ivy);
  });
  at(256,123,0,.48,.54,vein);orbit(256,329,35,lit,7);dot(256,329,24,gold);
 });
 relief=new T.CanvasTexture(canvas);relief.flipY=false;relief.anisotropy=4;
 return relief;
}
