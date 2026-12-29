import {islets} from '../game/archipelago.js';
import {Forge,WOOD,PLANK,ROOF,STONE,CLOTH,GLASS,IRON,GOLD,LAMP,CORD,blend,shade} from './forge.js';

// Shore is local +X. The builders put their goods above the high-water
// shelf. Even the landing steps and the crane foot lie inside the old rock.
const oak=0x805238,tar=0x3e3029,rope=0xc7985d,iron=0x334046;
const oldBrass=0xb17b40,ivory=0xf1d9ab,black=0x172428,red=0xab4331;
const livery={
 salt:[0xe5d7b0,0x996653,0x427b81],sail:[0xaf6c39,0x5d4531,0xe07038],
 forge:[0x894739,0x434c50,0xe49a3b],whale:[0x508687,0x254b5c,0xe8bd78],
 sky:[0xcdbea0,0x367576,0xc54130],bell:[0xb68a66,0x334254,0xb9dad1],
 post:[0xffdfac,0x9a3936,0xd74928]
};
const lantern={金:0xf1b45d,白:0xffebc9,青:0x64dfe1};

// Surveyed shelf heights at the chosen landing aspects. Heights clear
// both island LODs. On the narrow northern shelf the shed is one bay deep.
const floors={2:6.9,6:7.6,10:8.6,11:5.8,12:7.7,13:6.7,18:6.8,23:5.9,32:4.9,33:4.8,36:6.9,40:7.7};
function platform(b,s,r){
 const w=Math.min(s.islet===40?12:18,Math.round(r*.145)),d=r<85||s.islet===40?8:11;
 const edge=Math.floor(Math.sqrt((r-1)**2-w*w)),y=floors[s.islet];
 const bays=Math.ceil(2*w/4.25);
 const face=edge-.41;
 for(let i=0;i<=bays;i++){
  const z=-w+2*w*i/bays;
  b.cyl(face,y/2-.95,z,.33,y+2.2,tar,WOOD,7,.29);
  b.cyl(face,y-.83,z,.36,.25,iron,IRON,8);
  if(i){
   const a=z-2*w/bays;
   b.line([face,y-.85,a],[face,y*.26,z],.21,oak,WOOD);
   b.line([face,y*.26,a],[face,y-.85,z],.21,oak,WOOD);
  }
 }
 for(const sign of [-1,1])
  b.box(edge-d*.5,y*.5-1,sign*(w-.23),d-.65,y+1.7,.46,shade(oak,.74),WOOD);
 b.box(edge-d*.5,y-.56,0,d-.38,.59,w*2,tar,WOOD);
 const n=Math.ceil(d/.65);
 for(let i=0;i<n;i++)b.box(edge-d*(i+.5)/n,y-.135,0,d/n-.014,.27,w*2,
  i%3?0xad7950:0xcf9867,PLANK);
 for(const z of [-w+.6,-w*.53,w-.55]){
  b.cyl(edge-.55,y+.47,z,.29,1.65,tar,WOOD,7);
  b.cyl(edge-.55,y+1.24,z,.32,.24,ivory,STONE,8);
  for(let j=0;j<3;j++)b.cyl(edge-.55,y+.4+j*.12,z,.34,.101,rope,CORD,7);
 }
 // A flight parallel to the tidal ledge, ending at the loading step.
 const x=edge+.58,low=1.96,rise=y-low,length=Math.min(w-1,rise*1.46);
 const steps=Math.ceil(rise/.31);
 for(let i=0;i<steps;i++){
  b.box(x,low+rise*(i+1)/steps-.17,length*(i+.5)/steps,1.36,.34,
   length/steps+.03,i%3?oak:0xbf8a54,PLANK);
 }
 for(const side of [-1,1]){
  const a=x+side*.52;
  b.line([a,low-.16,0],[a,y-.23,length],.2,tar,WOOD);
  if(side>0){
   for(const t of [0,.5,1])b.cyl(a,low+rise*t+.38,length*t,.086,1.27,tar,WOOD,5);
   b.line([a,low+1,0],[a,y+1,length],.069,rope);
  }
 }
 b.box(x,low-.18,-2.5,1.41,.36,5.2,oak,PLANK);
 for(const z of [-4.6,-.5])b.cyl(x+.34,low*.5-.1,z,.18,low+2,tar,WOOD,6);
 return {w,d,edge,y};
}

// The foundry islands vent heat through stepped skylights. Each steep side
// has a run of narrow panes and a ridge cap visible above the treeline.
function foundryRoof(b,x,z,depth,span,y,wall,roof,trim){
 const f=x+depth*.5,a=x-depth*.5;
 for(const l of [z-span,z]){
  const r=l+span,h=y+2.26;
  b.quad([a-.28,y,l],[f+.32,y,l],[f+.32,h,r],[a-.28,h,r],roof,ROOF);
  for(const X of [a,f])b.tri([X,y,l],[X,y,r],[X,h,r],shade(wall,.89),STONE);
  b.box(x,h,r,depth+.74,.23,.28,iron,IRON);
  b.box(x,y+1.04,r,depth,2.1,.17,0xebaf6d,GLASS);
  for(let j=0;j<=4;j++){
   const X=a+j*depth*.25;
   b.box(X,y+1.08,r,.14,2.18,.24,iron,IRON);
   b.line([X,y+.04,l],[X,h,r],.08,trim,IRON);
  }
  b.line([f+.06,y,l],[f+.06,h,r],.13,iron,IRON);
 }
}

function shed(b,p,s){
 const {w,d,y,edge}=p,[wall,roof,trim]=livery[s.trade];
 const z=-w*.405,span=w*.47,depth=d*.58,x=edge-d+depth*.5+.5;
 const forge=s.trade==='forge',high=s.trade==='bell'||s.trade==='sky';
 const h=(d>8?5.4:4.45)+(high?1.66:forge?.85:0);
 const eave=y+h,peak=eave+(s.trade==='whale'?.85:high?3.6:1.8),X=x+depth*.5;
 b.box(x,y+h/2,z,depth,h,span*2,wall,forge?STONE:PLANK);
 const front=X+.38,back=x-.5*depth-.38;
 for(const side of [-1,1]){
  b.box(X+.055,y+h*.5,z+side*span,.28,h+.15,.29,tar,WOOD);
  b.box(X+.065,eave-.4,z+side*span*.78,.19,.58,.77,trim,WOOD);
  if(forge)continue;
  const tip=z+side*(span+.64);
  b.quad([front,eave-.18,tip],[back,eave-.18,tip],[back,peak,z],[front,peak,z],roof,ROOF);
  b.box(x,eave-.24,tip,depth+.92,.29,.28,trim,WOOD);
  for(let j=0;j<=4;j++){
   const xx=back+(front-back)*j/4;
   b.line([xx,peak+.04,z],[xx,eave-.17,tip],.108,shade(roof,1.44),IRON);
  }
  b.line([X+.11,eave,z+side*span],[X+.11,peak,z],.12,tar,WOOD);
 }
 if(forge)foundryRoof(b,x,z,depth,span,eave,wall,roof,trim);
 else{
  b.tri([X,eave,z-span],[X,eave,z+span],[X,peak,z],shade(wall,1.12),WOOD);
  b.tri([back+.38,eave,z+span],[back+.38,eave,z-span],[back+.38,peak,z],wall,WOOD);
  b.line([front+.22,peak,z],[back-.22,peak,z],.19,trim,IRON);
  if(high){
   b.tube([X,eave+1,z],[X+.21,eave+1,z],1.28,roof,IRON,12);
   b.tube([X+.21,eave+1,z],[X+.27,eave+1,z],.98,ivory,LAMP,12);
   b.box(X+.29,eave+1,z,.11,2,.17,tar,WOOD);
   b.box(X+.29,eave+1,z,.11,.17,2,tar,WOOD);
  }
 }
 // Recessed doors and a pair of shuttered clerestories.
 const bay=Math.min(1.72,span*.31);
 b.box(X+.055,y+h*.36,z,.14,h*.72,2*bay,black,WOOD);
 for(const side of [-1,1]){
  const a=z+side*bay,win=z+side*span*.65;
  b.box(X+.16,y+h*.37,a,.21,h*.74,.25,oak,WOOD);
  b.box(X+.13,y+h*.46,win,.24,h*.35,span*.33,tar,WOOD);
  b.box(X+.28,y+h*.47,win,.1,h*.245,span*.26,0xffc179,LAMP);
  b.box(X+.38,y+h*.47,win,.12,h*.27,.119,iron,IRON);
 }
 b.box(X+.24,y+h*.765,z,.46,.29,2*bay+.7,trim,WOOD);
 if(s.trade==='salt'||s.trade==='post'){
  for(let j=0;j<9;j++){
   const a=z-span+j*span*2/9,c=a+span*2/9,dye=j%2?ivory:trim;
   b.quad([X,eave-.21,a],[X,eave-.21,c],[X+1.65,eave-.69,c],[X+1.65,eave-.69,a],dye,CLOTH);
   b.tri([X+1.65,eave-.69,c],[X+1.65,eave-.69,a],[X+1.65,eave-1.04,(a+c)/2],dye,CLOTH);
  }
 }else{
  b.box(X+.18,y+h*.348,z+bay*.62,.17,h*.68,bay*.73,shade(wall,.62),WOOD);
  b.line([X+.29,y+.12,z+bay],[X+.29,y+h*.67,z+bay*.26],.106,oak,WOOD);
 }
 return {z,span};
}

function barrel(b,x,y,z,scale,col=oak){
 b.cyl(x,y+.77*scale,z,.65*scale,1.54*scale,col,WOOD,8,.63*scale);
 for(const a of [.27,1.29])b.cyl(x,y+a*scale,z,.674*scale,.135*scale,iron,IRON,8);
}

function crane(b,p,trim){
 const {w,y,edge}=p,x=edge-2.6,z=-w+.96;
 const head=[x+3.23,y+6.45,z];
 b.cyl(x,y+3.47,z,.325,7.64,oak,WOOD,8,.24);
 b.line([x-1.23,y+5.6,z],head,.22,trim,WOOD);
 b.line([x,y+2.4,z],head,.17,tar,WOOD);
 b.line([x,y+7.25,z],head,.077,rope);
 b.line(head,[head[0],y+1.4,z],.067,rope);
 b.tube([head[0],y+1.44,z-.2],[head[0],y+1.44,z+.2],.32,iron,IRON,8);
 b.box(x-.86,y+.65,z,1.24,1.3,1.07,iron,IRON);
}

// A sagging bolt of sailcloth. The cut and dye tell the river sheds
// from the rigid awnings on the salt pans.
function sail(b,x,y,z,w,h,dye){
 const peak=[x,y+h,z];
 b.cyl(x,y+h*.51,z,.19,h*1.04,tar,WOOD,6,.107);
 const clew=[x+1,y+2.1,z+w],low=[x,y+1,z];
 b.line(low,clew,.11,oak,WOOD);
 const seam=i=>[x+Math.sin(i*Math.PI)*.82+i,y+1+i*1.1,z+i*w];
 for(let i=0;i<5;i++){
  const a=seam(i/5),d=seam((i+1)/5);
  b.tri(peak,a,d,blend(dye,ivory,i===1?.7:.045*i),CLOTH);
  b.line(a,d,.056,rope);
 }
 b.line(peak,clew,.068,rope);
 b.line(clew,[x+1,y,z+w+.4],.061,rope);
}

// Two working faces on the same axle. The chain leads up over the gate
// and down to a banded water tank suspended clear of the floor.
function winch(b,x,y,z){
 const h=y+4.42;
 for(const i of [-1,1]){
  const X=x+i*1.49;
  b.arc([X,h,z],[0,3.61,0],[0,0,3.61],0,Math.PI*2,.26,oldBrass,GOLD,18,6);
  for(let n=0;n<8;n++){
   const a=n*Math.PI/4;
   b.line([X,h,z],[X,h+3.54*Math.cos(a),z+3.54*Math.sin(a)],.17,iron,IRON);
  }
  b.box(X+i*.46,y+2.3,z,.5,4.6,.54,tar,WOOD);
  b.line([X+i*.46,y,z+i*2.5],[X+i*.46,h,z],.21,oak,WOOD);
 }
 b.tube([x-2.6,h,z],[x+2.6,h,z],.57,iron,IRON,8);
 for(let j=0;j<6;j++)b.tube([x-.96+.32*j,h,z],[x-.66+.32*j,h,z],1.19,rope,CORD,9,1.19,false);
 const high=y+10.8;
 for(const i of [-1,1])b.box(x-1,y+5.4,z+i*4.69,.43,11,.51,iron,IRON);
 b.box(x-1,high,z,.71,.48,10.55,red,WOOD);
 b.line([x-.72,h,z-1.2],[x-1,high,z-1.2],.123,rope);
 b.line([x-1,high,z-1.2],[x-1,high,z-4.69],.123,rope);
 b.line([x-1,high,z-4.69],[x+3,high,z-4.69],.36,iron,IRON);
 b.line([x+3,high,z-4.69],[x+3,y+5.3,z-4.69],.105,rope);
 b.cyl(x+3,y+3.78,z-4.69,1.42,3.1,0x668e8f,IRON,10);
 for(const i of [-1,1])b.cyl(x+3,y+3.78+i*1.24,z-4.69,1.47,.19,ivory,IRON,10);
}

function industry(b,p,s,hall){
 const {w,d,edge,y}=p,[wall,,trim]=livery[s.trade];
 const x=edge-.62*d,z=.54*w,a=Math.min(2.38,w*.172);
 switch(s.trade){
  case 'sail':
   if(s.islet===32){
    for(const i of [-1,1])b.cyl(x,y+4,z+i*w*.36,.19,8.45,tar,WOOD,7);
    for(let j=0;j<6;j++){
     const line=i=>[x,y+8-Math.sin(Math.PI*i/6),z+(i-3)*w*.12];
     const a=line(j),d=line(j+1);
     b.line(a,d,.109,rope);
     const foot=([u,v,q])=>[u+.44,v-(j%2?2.93:4.59),q];
     b.quad(a,d,foot(d),foot(a),[trim,ivory,0x8a5248][j%3],CLOTH);
    }
   }else{
    sail(b,x,y,.15*w,.77*w,15,trim);
    sail(b,x+2.37,y,.32*w,.47*w,10,ivory);
   }
   for(let i=0;i<4;i++)b.tube([x-1,y+.31+i*.53,z-2],[x-1,y+.31+i*.53,z+2],.28,
    i%2?trim:ivory,CLOTH,8);
   break;
  case 'whale':{
   // Sun-bleached rib pairs with a shallow skin roof.
   const width=Math.min(w*.34,5),curve=(u,a)=>[x+u,y+.12+Math.sin(a)*6.7,z+Math.cos(a)*width];
   const left=curve.bind(null,-2.3),right=curve.bind(null,2.3);
   for(let n=1;n<9;n++){
    const a=n*Math.PI/10,k=a+Math.PI/10;
    b.quad(left(a),right(a),right(k),left(k),n%2?0x89afa8:0x4a9197,CLOTH);
   }
   for(let j=0;j<5;j++)b.pipe(Array.from({length:11},(_,i)=>curve(-2.38+1.19*j,i*Math.PI/10)),.198,ivory,STONE,5);
   const ropeX=x+2.8;
   b.line([ropeX,y+4.5,z-width],[ropeX,y+4.5,z+width],.09,tar,WOOD);
   for(const i of [-1,1]){
    b.cyl(ropeX,y+2.38,z+i*width,.126,4.76,tar,WOOD,6);
    if(s.islet===6){
     const a=[ropeX,y+4.5,z+i*width*.95],k=[ropeX+.49,y+3.11,z+i*width*.62];
     const c=[ropeX,y+.62,z+i*width],mid=[ropeX+1,y+1.97,z];
     b.quad(a,k,mid,[ropeX+.26,y+3.88,z],0xe6e7be,CLOTH);
     b.quad(k,c,[ropeX+.37,y+1.16,z],mid,0x89c3be,CLOTH);
     b.line(a,k,.086,rope);b.line(k,c,.086,rope);
    }else{
     b.line([ropeX,y+4.5,z+i*width*.42],[ropeX,y+3.49,z+i*width*.42],.07,rope);
     b.oval(ropeX,y+2.42,z+i*width*.42,.91,1.21,.86,0xea9950,CLOTH,7,5);
    }
   }
   break;
  }
  case 'forge':{
   if(s.islet===13){winch(b,x,y,z);break}
   const height=s.islet===12?14:10;
   b.cyl(x,y+height/2,z,a*.68,height,0x713f31,STONE,10,a*.44);
   for(const u of [.78,.94,1])b.cyl(x,y+height*u,z,a*(u===1?.6:.53),.47,u===1?iron:trim,IRON,10);
   for(const i of [-1,1]){
    const k=z+i*(a+1.14);
    b.cyl(x+1,y+1.9,k,1.16,3.8,0x72694f,IRON,9);
    b.cyl(x+1,y+3.96,k,1.29,.52,oldBrass,GOLD,9,.6);
    b.pipe([[x+1,y+4.12,k],[x+1,y+5,k],[x,y+5,z]],.175,iron,IRON);
   }
   break;
  }
  case 'salt':
   if(s.islet===23){
    for(const k of [-1,1])for(const i of [-1,1]){
     const v=z+i*1.89,u=x+k*1.37;
     b.box(u,y+.42,v,2.68,.84,3.7,oak,WOOD);
     b.box(u,y+.81,v,2.42,.25,3.53,ivory,STONE);
     b.cyl(u,y+1.57,v,1.31,1.51,0xfff8ec,STONE,7,.39);
    }
   }else for(const i of [-1,1]){
    const k=z+i*(a+.24);
    b.cyl(x,y+1.5,k,a*.75,3,0xc97748,STONE,10,a);
    b.cyl(x,y+3.36,k,a,.74,0xd6955a,STONE,10,a*.53);
    b.cyl(x,y+3.88,k,a*.61,.35,tar,WOOD,9);
    b.cyl(x,y+2.12,k,a*.97,.46,ivory,STONE,9);
   }
   for(const k of [-1,1])for(const u of [-1,1]){
    b.cyl(x+k*2.25,y+3,z+u*w*.36,.13,6.2,tar,WOOD,5);
   }
   for(const u of [-1,1]){
    const end=z+u*w*.39;
    b.quad([x-2.8,y+5.8,end],[x+2.8,y+5.8,end],[x+2.8,y+7,z],[x-2.8,y+7,z],ivory,CLOTH);
   }
   break;
  case 'sky':{
   const top=y+15;
   b.cyl(x,y+7.5,z,.29,15,tar,WOOD,8,.13);
   for(const k of [-1,1]){
    b.line([x,y+12,z],[x+2,y,z+k*w*.35],.083,rope);
    b.line([x,y+8,z],[x,y,z+k*w*.27],.2,oak,WOOD);
   }
   // A line of flared hoops, rather than a flat arrow painted on the island.
   for(let j=0;j<6;j++){
    const at=i=>[x-.36*i,top-i*i*.047,z-1-i*1.43];
    b.tube(at(j),at(j+1),1.14-j*.115,j%2?ivory:trim,CLOTH,9,1.025-j*.115,false);
   }
   for(const u of [-1,1])b.line([x,top,z],[x,top+u,z-1],.076,rope);
   break;
  }
  case 'bell':
   for(const k of [-1,1]){
    b.box(x,y+4,z+k*3,.65,8,.65,tar,WOOD);
    b.line([x,y+6,z+k*3],[x+2,y,z+k*3],.21,oak,WOOD);
   }
   b.box(x,y+8,z,.93,.65,7.7,red,WOOD);
   b.cyl(x,y+6.9,z,.24,2.3,iron,IRON);
   b.cyl(x,y+4.6,z,2.18,3.6,oldBrass,GOLD,14,.91);
   b.cyl(x,y+2.8,z,2.36,.39,0xd39250,GOLD,14);
   b.oval(x,y+2.2,z,.42,.6,.42,tar,IRON);
   break;
  case 'post':
   b.cyl(x,y+5.5,z,.2,11,ivory,WOOD,7);
   for(const j of [0,1,2]){
    const base=y+10.6-j*1.8;
    b.quad([x,base,z],[x-.7,base-.32,z-4],[x-.7,base-1.6,z-4],[x,base-1.2,z],j===1?ivory:red,CLOTH);
    b.box(x+1,y+.75,z+1.53*(j-1),2,1.5,1.3,0xb14436,WOOD);
    b.box(x+2.02,y+1,z+1.53*(j-1),.08,.18,.93,black,IRON);
   }
   break;
 }
 // Cargo waiting on the tide side, clear of the door and hoist.
 for(let i=0;i<(d>8?3:2);i++)barrel(b,edge-1.28,y,hall.z+hall.span*.59+i*1.45,.87,i?wall:oak);
 crane(b,p,trim);
}

// Lantern position is derived from the same summit as the sight test.
// The mail station uses the original South Post tower and adds no second one.
function lanternTower(b,s,rock){
 if(rock.beacon)return;
 const a=s.h,dx=s.lamp.x-rock.x,dz=s.lamp.z-rock.z;
 const x=dx*Math.cos(a)+dz*Math.sin(a),z=dz*Math.cos(a)-dx*Math.sin(a);
 // A lookout at the inshore limit of the berth looks steeply upward.
 // Keep the top rail below that ray and seat the glass on a raised plinth.
 const top=s.lamp.y,deck=top-2.92,y=s.summit-4.3,h=deck-y;
 const [wall,roof,trim]=livery[s.trade];
 const sparse=s.trade==='sky'||s.trade==='sail'||s.trade==='whale';
 b.cyl(x,y+.6,z,5.4,6.15,0x756d5c,STONE,12,3.7);
 if(sparse){
  b.cyl(x,y+h*.5,z,1.58,h,wall,WOOD,10,1.12);
  for(let i=0;i<4;i++){
   const k=i*Math.PI*.5,c=Math.cos(k),q=Math.sin(k);
   const low=[x+4.6*c,y,z+4.6*q],peak=[x+1.63*c,y+h,z+1.63*q];
   b.tube(low,peak,.41,ivory,WOOD,7,.24);
   b.line([x+3.9*c,y+4,z+3.9*q],[x-1.73*q,y+h-1,z+1.73*c],.132,trim,WOOD);
  }
 }else{
  for(let i=0;i<5;i++){
   const r=3.59-i*.29;
   b.cyl(x,y+h*(i+.5)/5,z,r,h/5,i===1||i===3?trim:wall,STONE,14,r-.29);
  }
  for(let j=0;j<3;j++){
   const sill=top-5-j*3.1;
   const r=3.59-1.45*(sill-y)/h;
   b.box(x+r,sill,z,.34,1.37,.76,iron,IRON);
  }
 }
 b.cyl(x,deck,z,2.73,.64,iron,IRON,15,3.51);
 b.cyl(x,top-2.05,z,1.52,1.13,oldBrass,GOLD,14,1.32);
 b.cyl(x,top,z,1.09,3.1,lantern[s.colour],GLASS,16);
 for(let j=0;j<12;j++){
  const u=j*Math.PI/6,X=Math.cos(u),Z=Math.sin(u);
  b.cyl(x+3.15*X,deck+.83,z+3.15*Z,.088,1.23,oldBrass,GOLD,5);
  if(j%2)b.cyl(x+1.24*X,top,z+1.24*Z,.092,3.33,iron,IRON,5);
 }
 b.arc([x,deck+1.42,z],[3.15,0,0],[0,0,3.15],0,Math.PI*2,.11,trim,IRON,12,4);
 b.cyl(x,top+1.7,z,2.16,.42,iron,IRON,14);
 b.cyl(x,top+2.87,z,2.06,2.1,roof,ROOF,14,.23);
 b.cyl(x,top+4.45,z,.115,2.1,oldBrass,GOLD,6);
 if(s.trade==='sky'||s.trade==='bell'){
  b.box(x,top+5.1,z,.26,.29,5.4,trim,WOOD);
  b.tri([x,top+5.35,z-1],[x,top+7,z],[x,top+5.35,z+1],ivory,WOOD);
 }
}

export function roadsteadHuts(s,material){
 const b=new Forge('anchorage'+s.islet,1),rock=islets[s.islet];
 const p=platform(b,s,rock.r),hall=shed(b,p,s);
 industry(b,p,s,hall);lanternTower(b,s,rock);
 const mesh=b.mesh(material,false);
 mesh.name='Roadstead '+s.id;
 mesh.position.set(rock.x,0,rock.z);mesh.rotation.y=-s.h;
 return mesh;
}
