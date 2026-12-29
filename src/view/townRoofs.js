import {PI} from '../math.js';
import {blend,shade,WOOD,STONE,IRON,ROOF,GLASS,CLOTH,GOLD,LAMP} from './forge.js';
import {trades} from './townLots.js';

const chalk=0xf9e7bf,tar=0x382f2d,brick=0xa05039;

// One continuous skin per slope. The roof and its overhang use the same
// plane, so the gable always meets the tiles along the entire rafter.
function pitched(b,q,low){
 const {x,y,z,w,h,d,rise,tile,form}=q;
 const across=form==='pitch',a=(across?d:w)*.5,c=(across?w:d)*.5;
 const p=(i,j,k)=>across?[x+k,y+h+j,z+i]:[x+i,y+h+j,z+k];
 const end=a+.71,outer=c+.68,drop=-.71*rise/a;
 const {trim}=trades[q.id],wall=q.render;
 for(const s of [-1,1]){
  const left=p(-a,0,s*c),right=p(a,0,s*c),tip=p(0,rise,s*c);
  b.tri(left,right,tip,wall,STONE,wall,shade(wall,.67));
  const side=t=>p(s*end,drop,t*outer),ridge=t=>p(0,rise,t*outer);
  b.quad(side(-1),ridge(-1),ridge(1),side(1),shade(tile,.68),ROOF,tile,shade(tile,1.19),tile);
  if(low)continue;
  const apron=t=>p(s*end,drop-.37,t*outer);
  b.quad(side(-1),apron(-1),apron(1),side(1),trim,WOOD);
  for(const f of [-1,1]){
   const r=ridge(f);
   b.quad(side(f),r,p(0,rise-.37,f*outer),apron(f),chalk,WOOD);
  }
  for(let j=1;j<4;j++){
   const edge=s*end*j*.25,H=rise+(drop-rise)*j*.25;
   b.quad(p(edge,H+.08,-outer),p(edge,H+.08,outer),
    p(edge+s*.18,H+.08,outer),p(edge+s*.18,H+.08,-outer),shade(tile,.54),ROOF);
  }
 }
 if(low)return;
 if(!across&&q.row<2){
  for(const s of [-1,1]){
   // Lapped wooden struts on the seaward gable. The diagonal follows
   // the actual span so it never projects through the slope.
   const u=s*a*.31;
   b.line(p(u,.15,c+.125),p(u,rise*.67,c+.125),.14,trim,WOOD);
   b.line(p(u,.24,c+.115),p(s*a*.64,rise*.32,c+.115),.124,trim,WOOD);
  }
 }
 b.line(p(0,rise,-outer),p(0,rise,outer),.27,shade(tile,1.48),ROOF);
 const r=Math.min(1.04,rise*.26);
 for(const [rad,k,tint,m] of [[r,c+.04,trim,WOOD],[r*.74,c+.09,0x263c44,GLASS]]){
  const pt=i=>p(Math.cos(i*PI/4)*rad,rise*.396+Math.sin(i*PI/4)*rad,k);
  for(let i=1;i<=6;i++)b.tri(pt(0),pt(i),pt(i+1),tint,m);
 }
 b.line(p(-r,rise*.396,c+.13),p(r,rise*.396,c+.13),.105,chalk,WOOD);
 // The stack enters the roof well below the tiles on its lower side.
 if(q.use==='kiln'){
  // The smokehouse's unequal flues belong to a single brick shaft.
  const [X,Y,Z]=p(-a*.23,rise*.48,-c*.46);
  b.box(X,Y+rise*.42,Z,3.98,rise+.61,2.07,brick,STONE);
  b.box(X,Y+rise*.93,Z,4.41,.52,2.28,chalk,STONE);
  for(const s of [-1,1]){
   const width=s<0?1.39:1.16,T=Y+rise*.96,H=s<0?3.38:1.95;
   b.box(X+s,T+H*.5,Z,width,H,width,brick,STONE);
   b.box(X+s,T+H,Z,width+.41,.46,width+.41,tar,IRON);
  }
  return;
 }
 if(q.use==='cloth'||q.row===3&&q.lit<.46)return;
 const [X,Y,Z]=p(-a*.48,rise*.22,-c*.39),thick=q.shop?1.72:1.36;
 b.box(X,Y+rise*.38,Z,thick,rise*.76+.3,thick,brick,STONE);
 b.box(X,Y+rise*.76+.18,Z,thick+.43,.53,thick+.43,chalk,STONE);
 const v=thick*.36,H=Y+rise*.76+.46;
 b.quad([X-v,H,Z-v],[X-v,H,Z+v],[X+v,H,Z+v],[X+v,H,Z-v],tar,STONE);
}

// A saw-toothed foundry roof. The near-vertical side admits light above
// the forges. Split glass and shaded metal are visible from the channel.
function sawtooth(b,q,low){
 const {x,y,z,w,h,d,rise,tile}=q,a=w*.5+.42;
 const p=(s,j,k)=>[x+s*a,y+h+j,z+d*k];
 for(const k of [-.5,0]){
  const crest=s=>p(s,rise,k+.37);
  b.quad(p(-1,0,k),p(1,0,k),crest(1),crest(-1),shade(tile,.64),ROOF,tile,shade(tile,1.25),tile);
  b.quad(crest(-1),crest(1),p(1,0,k+.5),p(-1,0,k+.5),0x88aaac,GLASS,0x659396,0x334e5a,0x384b57);
  for(const s of [-1,1])b.tri(p(s,0,k),crest(s),p(s,0,k+.5),brick,STONE);
  if(low)continue;
  b.line(crest(-1),crest(1),.24,0x47464a,IRON);
  for(let i=-2;i<=2;i++)b.line(crest(i*.5),p(i*.5,0,k+.50),.16,0x52433b,IRON);
 }
 if(!low){
  const X=x-.3*w,Z=z-.43*d;
  b.cyl(X,y+h+rise*.86,Z,1.16,rise*1.8,brick,STONE,7,.86);
  b.cyl(X,y+h+rise*1.71,Z,1.06,.71,tar,IRON,7);
 }
}

function flat(b,q,low){
 const {x,y,z,w,h,d,tile,form}=q;
 const Y=y+h,a=w*.5,c=d*.5;
 b.box(x,Y+.29,z,w+.94,.8,d+.81,tile,ROOF);
 if(form==='fort'){
  // Battered parapet above a band of gun slits.
  for(const s of [-1,1]){
   b.box(x,Y+1.03,z+s*c,w+.65,.85,.69,0x414548,STONE);
   if(!low)for(let i=-2;i<=2;i++)b.box(x+w*.21*i,Y+1.95,z+s*c,w*.119,1.09,.73,0x686463,STONE);
  }
  if(!low)for(const s of [-1,1])b.box(x+s*a,Y+1.13,z,.66,.95,d-.7,0x58585a,STONE);
 }else if(form==='salt'){
  // White crystallisation beds split by removable timber dividers.
  const X=a-.45,Z=c-.46,T=Y+.71;
  b.quad([x-X,T,z-Z],[x-X,T,z+Z],[x+X,T,z+Z],[x+X,T,z-Z],0xa9cbc9,STONE,0xeef3e4,0xe5e9dd,0xc3d3c9);
  if(!low){
   for(const s of [-1,0,1])b.line([x-X,T,z+s*Z],[x+X,T,z+s*Z],.25,chalk,WOOD);
   for(let i=-2;i<=2;i++)b.line([x+X*i*.5,T,z-Z],[x+X*i*.5,T,z+Z],.22,0x8c7459,WOOD);
  }
 }else{
  // A polished, sky-facing inclined mirror on a blue timber stand.
  const pt=(s,t)=>[x+w*.32*s,Y+2.13-1.45*t,z+d*.296*t];
  b.quad(pt(-1,-1),pt(-1,1),pt(1,1),pt(1,-1),0xb5e5e4,GLASS,0x45739b,0x8ab9c9,0xc7e6eb);
  for(const s of [-1,1]){
   const foot=[x+w*.32*s,Y+.64,z-d*.296];
   b.tri(foot,pt(s,-1),pt(s,1),tile,WOOD);
   if(!low)b.line(pt(-1,s),pt(1,s),.23,chalk,STONE);
  }
  if(!low)for(const s of [-1,0,1])b.line(pt(s,-1),pt(s,1),.161,0xc09850,WOOD);
 }
}

function canopies(b,q,low){
 const {x,y,z,w,h,d,rise,tile}=q;
 const tent=q.form==='tent',Y=y+h;
 if(!low)b.box(x,Y-.19,z,w+1.17,.38,d+1.17,trades[q.id].trim,WOOD);
 const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
 const pt=(i,k)=>{
  const [u,v]=corners[i%4],r=[1,.58,tent?.085:.25][k];
  return [x+u*r*(w/2+1.03),Y+[-.61,rise*.19,rise][k],z+v*r*(d/2+1.03)];
 };
 for(let i=0;i<4;i++){
  for(let j=0;j<2;j++){
   const col=tent&&i%2?blend(tile,chalk,.49):tile;
   b.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),shade(col,.67),tent?CLOTH:ROOF,col,shade(col,1.19),col);
   if(!low)b.line(pt(i,j),pt(i,j+1),.16,tent?chalk:0xe3ac4c,WOOD);
  }
  if(!low)b.line(pt(i,0),pt(i+1,0),.227,tent?tile:0x834c32,WOOD);
 }
 b.quad(pt(0,2),pt(1,2),pt(2,2),pt(3,2),tile,ROOF);
 if(low)return;
 if(tent){
  b.line([x,Y+rise,z],[x,Y+rise+3,z],.14,tar,WOOD);
  b.tri([x,Y+rise+3,z],[x+3.33,Y+rise+2.37,z+.46],[x,Y+rise+1,z],tile,CLOTH);
 }else{
  b.box(x,Y+rise+.55,z,w*.24,1.21,d*.263,0x588689,GLASS);
  b.box(x,Y+rise+1.23,z,w*.33,.36,d*.31,0x376259,ROOF);
 }
}

function whalebone(b,q,low){
 const {x,y,z,w,h,d,rise,tile}=q,n=low?4:8;
 if(!low)b.box(x,y+h,z,w+.89,.47,d+1.03,chalk,STONE);
 const pt=(i,t,dr=0)=>[x+(w*.5+.36+dr)*Math.cos(i*PI/n),y+h+(rise+dr)*Math.sin(i*PI/n),z+(d*.5+.47)*t];
 for(let i=0;i<n;i++){
  b.quad(pt(i,-1),pt(i,1),pt(i+1,1),pt(i+1,-1),tile,ROOF);
  for(const s of [-1,1])b.tri(pt(i,s),pt(i+1,s),[x,y+h,z+(d*.5+.47)*s],0x405865,GLASS);
  if(!low)for(const t of [-.929,0,1]){
   b.quad(pt(i,t,.079),pt(i+1,t,.079),pt(i+1,t-.071,.079),pt(i,t-.071,.079),chalk,STONE);
  }
 }
 if(!low)for(const s of [-1,1])b.line(pt(n/2,s),[x,y+h,z+s*(d*.5+.47)],.173,chalk,STONE);
}
// Hipped inns present a long horizontal ridge to the harbour. On watch
// houses all four slopes rise to a compact lantern room instead.
function hipped(b,q,low){
 const {x,y,z,w,d,h,rise,tile,form}=q,Y=y+h;
 const apex=form==='turret',T=apex?3.58:rise;
 const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
 const eave=i=>[x+corners[i%4][0]*(w*.5+.65),Y-.44,z+corners[i%4][1]*(d*.5+.65)];
 const rim=i=>[x+corners[i%4][0]*(apex?3.16:w*.269),Y+T,z+corners[i%4][1]*(apex?3.16:0)];
 const edge=shade(tile,.69),sun=shade(tile,1.29);
 for(let i=0;i<4;i++){
  if(!apex&&!(i%2))b.tri(eave(i),eave(i+1),rim(i),edge,ROOF,tile,sun);
  else b.quad(eave(i),eave(i+1),rim(i+1),rim(i),edge,ROOF,tile,sun,tile);
  if(!low){
   b.line(eave(i),rim(i),.18,shade(tile,1.65),ROOF);
   b.line(eave(i),eave(i+1),.238,tar,WOOD);
  }
 }
 if(!apex){
  if(!low)b.line(rim(1),rim(2),.31,chalk,STONE);
  return;
 }
 const H=Y+T,tall=q.rise>11,top=Y+rise;
 if(!tall){
  b.cyl(x,H+.96,z,3.28,2.12,tar,WOOD,8);
  b.cyl(x,H+2.03,z,3.65,.59,chalk,STONE,8);
  b.cyl(x,H+3.03,z,3.61,1.83,tile,ROOF,8,2.73);
  b.cyl(x,H+4.57,z,2.8,1.51,tile,ROOF,8,.67);
 }else{
  b.box(x,H+1.91,z,5.94,3.97,5.94,0x344c53,GLASS);
  b.box(x,H+3.93,z,7.56,.51,7.56,chalk,STONE);
  const P=i=>[x+corners[i%4][0]*4.39,H+4.11,z+corners[i%4][1]*4.39];
  for(let i=0;i<4;i++){
   b.tri(P(i),P(i+1),[x,top,z],edge,ROOF,tile,sun);
   if(!low)b.line(P(i),[x,top,z],.17,0xc49c59,GOLD);
  }
 }
 if(low)return;
 for(let i=0;i<4;i++){
  const [a,c]=corners[i],A=tall?2.97:2.24;
  b.line([x+a*A,H-.23,z+c*A],[x+a*A,H+(tall?3.93:2.04),z+c*A],.251,chalk,STONE);
 }
 if(tall){
  b.box(x,H+1.99,z+3.01,3.43,2.17,.094,0xe6aa48,LAMP);
  b.line([x,H+.71,z+3.09],[x,H+3.21,z+3.09],.173,tar,WOOD);
  b.line([x,top-.35,z],[x,top+5.69,z],.183,tar,WOOD);
  b.quad([x,top+5.52,z],[x,top+2.74,z],[x-5.1,top+2.17,z+.61],[x-5.18,top+4.93,z+.51],0xb4482c,CLOTH);
 }
}
export function dwellingRoof(b,q,low){
 switch(q.form){
  case 'turret':case 'hip':return hipped(b,q,low);
  case 'works':return sawtooth(b,q,low);
  case 'mirror':case 'salt':case 'fort':return flat(b,q,low);
  case 'pavilion':case 'tent':return canopies(b,q,low);
  case 'ribs':return whalebone(b,q,low);
  default:return pitched(b,q,low);
 }
}
