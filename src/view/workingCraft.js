// Working boats use the ship convention (+X forward, +Z starboard).
// Their turns and the sweep of their bows stay inside the four pier fingers.
import {Group} from 'three';
import {PI,TAU} from '../math.js';
import {Forge,shade,WOOD,PLANK,IRON,CORD,GOLD,CLOTH,SAIL,LAMP,GLASS} from './forge.js';
import {packingCase,cask,portColors,liftX} from './harbourWorks.js';
const caulk=0x2b2823,trim=0xf1dca9,hull=0x16434f,red=0xbe4024,bronze=0xd59248;
const oak=0x89583c,tar=0x18303b,night=0x172831,hemp=0xb98653,glass=0x416b73;
function workHull(b,length,beam,deck,color,barge=false){
 const half=beam/2,sections=barge?[
  [-.5,.79,1.07],[-.412,.985,1],[-.09,1,1],[.367,.98,1],[.5,.697,1.17]
 ]:[
  [-.5,.57,1.12],[-.428,.794,1.04],[-.215,.988,1],[.111,1,.982],
  [.282,.83,1.05],[.416,.513,1.14],[.504,.021,1.325]
 ];
 const station=([u,v,h],s)=>{
  const a=length*u,z=half*s*v,y=deck*h;
  return [[a,y,z],[a*.99,y-.213,z*.995],[a*.96,.338,z*.87],[a*.92,-.481,z*.724],[a*.91,-1.17,z*.37]];
 };
 for(const sign of [-1,1]){
  for(let j=1;j<sections.length;j++){
   const A=station(sections[j-1],sign),B=station(sections[j],sign);
   const colors=[trim,color,red,caulk];
   for(let k=0;k<4;k++)b.quad(A[k],B[k],B[k+1],A[k+1],colors[k],WOOD);
   const [a,y,z]=A[0],[d,q,l]=B[0];
   b.quad([a,deck-.121,0],[a,y-.122,z],[d,q-.122,l],[d,deck-.121,0],oak,PLANK);
   b.line([a,y,z],[d,q,l],.104,trim,WOOD);
   if(!barge&&j%2){
    const top=[a,y-.15,z],toe=[a*.96,.28,z*.91];
    b.line(top,toe,.17,caulk,WOOD);
   }
  }
 }
 for(const j of [0,sections.length-1]){
  const L=station(sections[j],-1),R=station(sections[j],1);
  for(let q=0;q<4;q++)b.quad(L[q],R[q],R[q+1],L[q+1],q===0?trim:q===1?color:red,WOOD);
 }
}
function capstan(b,x,y,z,size=.61){
 b.cyl(x,y+size*.49,z,size*.51,size,tar,IRON,7);
 b.cyl(x,y+size,z,size*.69,size*.21,bronze,GOLD,7);
}
function cabin(b,x,y,w,d,h,col=trim){
 b.box(x,y+h*.5,0,w,h,d,col,WOOD);
 b.box(x,y+h*.47,0,w+.09,.18,d+.11,hull,WOOD);
 b.box(x,y+h*.72,0,w+.075,h*.331,d+.07,glass,GLASS);
 for(const side of [-1,1]){
  for(let i=-1;i<=1;i++)b.box(x+i*w*.48,y+h*.697,side*d*.5,.071,h*.48,.168,trim,WOOD);
  for(const u of [-1,1])b.box(x+side*w*.5,y+h*.716,u*d*.187,.13,h*.461,.08,trim,WOOD);
 }
 b.box(x,y+h+.118,0,w+.5,.249,d+.525,col===trim?red:trim,WOOD);
 b.cyl(x+.39,y+h+.59,0,.217,.84,bronze,GOLD,7);
 b.cyl(x+.39,y+h+.86,0,.276,.51,0xffca56,LAMP,7);
}
function funnel(b,x,y,s,col){
 b.cyl(x,y+s*.436,0,s*.148,s*.87,col,IRON,8,s*.122);
 b.cyl(x,y+s*.611,0,s*.137,s*.137,trim,WOOD,9);
 b.cyl(x,y+s*.817,0,s*.142,s*.16,tar,IRON,9);
 b.cyl(x,y+s*.88,0,s*.162,s*.067,bronze,GOLD,9);
 b.cyl(x,y+s*.918,0,s*.121,.06,night,IRON,9);
 b.line([x+s*.133,y,0],[x+s*.133,y+s*.89,0],s*.024,bronze,GOLD);
}
function staff(b,x,y,z,h,col){
 b.cyl(x,y+h*.5,z,.084,h,oak,WOOD,6,.058);
 const top=[x,y+h-.06,z],point=[x-2.45,y+h-.41,z+.32],toe=[x,y+h-1.02,z];
 b.tri(top,point,toe,col,CLOTH);
 b.line(top,[x,y+h+.17,z],.074,bronze,GOLD);
}
function coxswain(b,x,y,z,col,coat){
 b.tube([x,y+.42,z],[x+.09,y+.81,z],.257,tar,CLOTH,5,.238);
 b.tube([x,y+.793,z],[x+.076,y+1.413,z],.231,coat,CLOTH,6,.284);
 for(const s of [-1,1]){
  const hip=[x,y+.72,z+s*.13],knee=[x+.41,y+.65,z+s*.159];
  b.tube(hip,knee,.132,tar,CLOTH,5,.11);
  b.tube(knee,[x+.42,y+.08,z+s*.163],.12,tar,CLOTH,5,.082);
  b.tube([x+.083,y+1.36,z+s*.246],[x+.42,y+1.08,z+s*.31],.091,coat,CLOTH,5);
  b.tube([x+.42,y+1.08,z+s*.31],[x+.66,y+1.186,z+s*.14],.078,col,WOOD,5);
 }
 b.oval(x+.15,y+1.639,z,.2,.228,.183,col,WOOD,6,4);
 b.cyl(x+.14,y+1.788,z,.239,.167,red,CLOTH,7);
 b.cyl(x+.2,y+1.737,z,.26,.047,caulk,WOOD,6);
}
function lighter(b,color,full){
 workHull(b,23.1,7.14,2.19,color,true);
 cabin(b,-7.161,2.1,5.24,5.4,3.26,trim);
 funnel(b,-9.02,4.88,4.75,color);
 staff(b,-5.38,5.61,-1.99,3.86,red);
 for(const f of [-1,1]){
  b.box(2.62,2.252,f*2.73,13,.41,.223,tar,WOOD);
  for(const x of [-9.7,-4,2,8]){
   capstan(b,x,2.021,3.18*f);
   b.oval(x,1.361,f*3.49,.437,.661,.291,hemp,CORD,6,3);
  }
  for(let k=0;k<3;k++){
   const x=4.4+k*1.63;
   if(f===1&&full)cask(b,x,2.09,1.25,1.73);
   else packingCase(b,x,2.09,1.43*f,1.513,full?bronze:oak);
  }
  if(full)packingCase(b,-1.7,2.09,1.27*f,1.65,red);
 }
 capstan(b,9.25,2.12,0,.973);
 b.box(1,2.055,0,4,.23,4.71,timberColor(color),PLANK);
 for(const side of [-1,1])b.box(1,2.183,side*2.22,4,.22,.131,bronze,GOLD);
}
const timberColor=col=>col===red?oak:0xb7844b;
function sailboat(b,color){
 workHull(b,16.15,4.67,1.65,color);
 for(const x of [-5,-2.3,1.9,4.62])b.box(x,1.806,0,1.06,.27,3.59,trim,WOOD);
 b.cyl(.275,8.32,0,.157,13.48,oak,WOOD,7,.12);
 b.line([.19,14.84,0],[7.65,1.92,0],.069,caulk,CORD);
 b.line([.19,14.84,0],[-7.81,1.84,0],.065,caulk,CORD);
 b.line([.22,4.26,.28],[-6.79,3.751,.23],.14,oak,WOOD);
 b.tri([.084,13.91,.23],[-6.65,4.09,.21],[.087,4.56,.21],trim,SAIL);
 b.tri([.41,12.78,-.09],[.517,3.88,-.17],[6.79,3.18,-.24],shade(color,1.51),SAIL);
 staff(b,.243,12.26,0,3.5,color);
 for(const s of [-1,1]){
  b.line([.287,13,0],[-1.48,1.97,s*2.03],.052,trim,CORD);
  for(const x of [-3.49,2.81])capstan(b,x,1.64,s*1.72);
 }
}
function workboat(b,color,tug){
 const y=tug?1.29:1.04;
 workHull(b,tug?13.1:10.8,tug?4.4:3.8,y,color);
 if(tug){
  cabin(b,.67,y-.09,3.52,3.27,2.48);
  funnel(b,-1.91,y,5.61,0xc97422);
  for(const s of [-1,1]){
   b.arc([-.65,2.21,s*1.716],[.481,0,0],[0,.481,0],0,TAU,.107,red,CLOTH,10,3);
   for(const q of [-1,1])b.box(-.65+q*.482,2.21,s*1.716,.211,.304,.209,trim,CLOTH);
   b.line([-3.2,y+.42,s*1.55],[-5.01,y+.42,s*1.51],.084,bronze,GOLD);
   for(const x of [-3.2,-5.01])b.cyl(x,y+.18,s*1.51,.097,.47,tar,WOOD,5);
  }
  capstan(b,-4.23,y-.08,0,.914);
  capstan(b,4.1,y,0,.78);
 }else{
  b.box(-2.488,y+.17,0,1.21,.443,3.08,bronze,WOOD);
  coxswain(b,-2.575,y-.31,0,0xb57445,trim);
  b.line([-2.001,y+.48,0],[-1.81,y+1.163,0],.058,tar,IRON);
  cask(b,2.17,y-.12,-.58,1.38);
  packingCase(b,.37,y-.16,.59,1.32,red,true);
  for(const f of [-1,1])b.cyl(-3.4,y+.714,f*1.05,.089,1.39,oak,WOOD,5);
 }
 staff(b,tug?-5.03:-3.92,y,0,tug?3.16:2.73,tug?red:trim);
 for(const s of [-1,1])for(const x of [-2.92,.19,2.63]){
  b.cyl(x,y-.34,s*(tug?2.1:1.79),.19,.71,hemp,CORD,5);
 }
}

export function channelPose(t,land,side){
 const phase=side*(t*(side<0?.153:.192)+.8)+land.port*.613;
 const c=Math.cos(phase),s=Math.sin(phase);
 return {
  x:side*24+8.61*c,z:land.r+11.43+10.25*s,
  h:Math.atan2(side*10.25*c,-side*8.61*s),
  bob:Math.sin(t*1.491+side)*.129,roll:-.027*side+Math.cos(t*1.53)*.021
 };
}
export function workingCraft(root,land,mat){
 const id=land.port,r=land.r,col=portColors[id],moving=[];
 const moored=new Group();moored.name='Inner harbour';
 for(const s of [-1,1]){
  const load=new Forge('lighter'+s,1),fisher=new Forge('fisher'+s,1);
  lighter(load,s<0?col:hull,s>0);
  sailboat(fisher,s<0?red:col);
  for(const [b,x,z] of [[fisher,85*s,4],[load,liftX*s,8.4]]){
   const o=b.mesh(mat);o.position.set(x,0,r+z);o.rotation.y=-PI/2;
   o.name=b===load?'Lighter':'Fishing smack';moored.add(o);
  }
  const tug=new Forge('steam launch'+s,1);
  workboat(tug,s>0?red:col,s<0);
  const o=tug.mesh(mat);root.add(o);moving.push({o,s});o.name=s<0?'Working tug':'Stores launch';
 }
 root.add(moored);
 const ropes=new Forge('tow ropes',1);
 for(const sign of [-1,1]){
  for(const x of [liftX,85]){
   const end=x===85?91.51:53.67;
   const edge=x===85?x+1.81:x-3.21;
   for(const z of [1.24,9.31])ropes.sag([sign*edge,x===85?1.86:2.27,r+z],[sign*end,3.6,r+(z<5?-1.76:13.16)],.25,.076,hemp,CORD,7);
  }
 }
 root.add(ropes.mesh(mat,false));
 return time=>{
  moored.position.y=.092*Math.sin(time*1.376+id);
  for(const {o,s} of moving){
   const p=channelPose(time,land,s);
   o.position.set(p.x,p.bob,p.z);o.rotation.order='YXZ';
   o.rotation.set(p.roll,-p.h,.025*Math.sin(time*1.46+s));
  }
  return moored.position.y;
 };
}
export function harborFerry(material,id){
 const b=new Forge('harborFerry'+id,1);
 workboat(b,portColors[id],true);
 return b.mesh(material,false);
}

// Open pulling boat carried by a merchant ship. Each pair of oars pivots
// about its own rowlock. The bow is kept clear for the returning sling.
export function salvageLaunch(material){
 const b=new Forge('salvage launch',1);
 workHull(b,9.34,3.34,1.16,0x13566a);
 for(const x of [-2.77,-.61,1.8])b.box(x,1.176,0,.877,.189,2.857,oak,WOOD);
 b.box(2.04,1.295,0,2.491,.158,2.239,trim,PLANK);
 b.box(-.03,1.093,0,.498,.39,1.65,bronze,WOOD);
 coxswain(b,-2.78,.553,0,0x975032,trim);
 coxswain(b,-.74,.551,0,0xc28347,red);
 staff(b,-3.84,1.147,0,2.38,red);
 const boat=b.mesh(material,true),oars=[];
 boat.name='Salvage launch';
 for(const side of [-1,1]){
  const o=new Forge('oar',2);
  o.line([0,0,-1.433*side],[0,0,3.871*side],.096,oak,WOOD);
  o.box(0,.007,3.699*side,.459,.126,1.176,trim,WOOD);
  o.box(0,.007,4.061*side,.473,.141,.181,red,WOOD);
  o.cyl(0,.069,0,.124,.376,bronze,GOLD,5);
  const m=o.mesh(material,true);m.position.set(-.16,1.562,side*1.565);
  boat.add(m);oars.push({side,m});
 }
 boat.userData.row=(age,speed)=>{
  const p=age*4.6;
  for(const {side,m} of oars){
   const pitch=.323+.135*speed*Math.sin(p);
   m.rotation.set(side*pitch,side*(.475*Math.cos(p)*speed+.32*(1-speed)),0,'YXZ');
  }
 };
 return boat;
}
