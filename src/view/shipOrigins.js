import {STRAKE,CERAMIC,FLIGHT_DECK} from './shipSurface.js';
import {frameOf} from '../game/structure.js';
import {originOf as originRecord} from '../game/shipOrigins.js';
import {rgb,GOLD,WOOD,IRON,LACQUER,SKIN,FLESH,BRUSHED,IVORY,FIN,ROOF,SAIL,CLOTH,VELLUM} from './forge.js';

// Enamel, second field, metal and swallow-tail loft (rise, arch, notch, shorter tip).
const yards={
 court:     {field:0xf2e3b6,edge:0x263c95,metal:0xe9aa3f,cut:3,fork:false,tail:[1.25,.028,.06,.09]},
 league:    {field:0x008273,edge:0xffc95b,metal:0xc08944,cut:0,fork:true,tail:[.85,.048,.037,.02]},
 forge:     {field:0xcf4316,edge:0x292b31,metal:0x64564a,cut:0,fork:false,tail:[.65,.012,.025,.13]},
 blackflag: {field:0x14131c,edge:0xb11438,metal:0x756773,cut:2,fork:true,tail:[1.03,-.032,.087,.119]},
 survey:    {field:0x418cbc,edge:0xecf8ef,metal:0xb2cbd4,cut:1,fork:false,tail:[1.37,-.012,.042,.035]},
 harbor:    {field:0x3c862f,edge:0xff9962,metal:0xd39557,cut:3,fork:true,tail:[.92,.065,.075,.072]}
};
export function originOf(v){
 return originRecord(v?.faction==null?v?.s:v).id;
}
export function yardPalette(v){
 const yard=yards[originOf(v)];
 if(!yard)return null;
 const {field,edge,metal}=yard;
 return {field,edge,metal};
}
export function yardFlag(v,crest){
 const yard=yards[originOf(v)];
 if(!yard||!crest||v.keel||v.skin)return;
 crest.cut=yard.cut;crest.fork=yard.fork;
}
export const tailLoft=v=>yards[originOf(v)]?.tail;

// A factory finish can replace the class enamel. Once the owner chooses
// another swatch or a collector's skin, keep its colours in their entirety.
export function usesYardPaint(v,s){
 return !v.skin&&v.paint===(v.keel?.paint??s.trait.paint);
}
function enamel(v,s,yard){
 if(!usesYardPaint(v,s))return null;
 return {field:rgb(yard.field),edge:rgb(yard.edge),metal:rgb(yard.metal)};
}
function dye(b,j,tint,weight){
 const c=b.c;
 const light=.76+.38*Math.min(1,c[j]+c[j+1]+c[j+2]);
 for(let i=0;i<3;i++)c[j+i]+=(tint[i]*light-c[j+i])*weight;
}

// The pigment moves with the panel. No changes to animated hinge transforms,
// reef targets, flag silk, signal lamps or gun metal.
const foils=new Set(['canvas','flap','finStroke','steeringFin','hydrofoil','tail','corona','differential']);
export function yardBand(b,id,v,s,action){
 if(!b.k.length||(!foils.has(action.type)&&!(s.frame==='ray'&&action.type==='skin'&&action.film)))return;
 const inks=enamel(v,s,yards[id]);
 if(!inks)return;
 const axis=action.type==='canvas'&&!action.crossyard?0:2;
 let reach=0;
 for(let i=axis;i<b.p.length;i+=3)reach=Math.max(reach,Math.abs(b.p[i]));
 if(!reach)return;
 for(let i=0,j=0;i<b.k.length;i++,j+=3){
  const k=b.k[i];
  if(k===GOLD){dye(b,j,inks.metal,.85);continue}
  if(k!==FIN&&k!==SAIL&&k!==LACQUER&&k!==CLOTH&&k!==VELLUM&&k!==IRON)continue;
  const u=Math.abs(b.p[j+axis])/reach,y=b.p[j+1]/reach;
  // Blend across a coarse grid interval so the boundary follows the fin.
  const distance=id==='court'?Math.abs(u-.57)-.28:
    id==='league'?.09-Math.abs(u-.61):
    id==='forge'?u-.69+.22*y:
    id==='blackflag'?.36+.14*Math.sin(9*y)-u:
    id==='survey'?Math.abs(u-.45)-.31:.31+.1*Math.cos(12*y)-u;
  const mix=Math.max(0,Math.min(1,.5+distance*6));
  const tint=mix===0?inks.field:mix===1?inks.edge:
    inks.field.map((c,i)=>c+(inks.edge[i]-c)*mix);
  dye(b,j,tint,k===FIN?.81:.982);
 }
}

// The build origin stays visible down to the coarse hull. Preserve the
// moulding relief; tint the panels on both sides of the wheel and cabin.
function shoulders(b,v,s,yard,living,outer){
 const L=s.length,B=s.beam,H=s.deck,inks=enamel(v,s,yard);
 const seats=[null,null],scores=[Infinity,Infinity];
 const front=living?.285:.365;
 for(let i=0,j=0;i<b.k.length;i++,j+=3){
  const x=b.p[j],y=b.p[j+1],z=b.p[j+2],k=b.k[i];
  if(y<0)continue;
  if(k===GOLD){
   if(inks)dye(b,j,inks.metal,.85);
   continue;
  }
  if(k!==STRAKE&&k!==CERAMIC&&k!==FLIGHT_DECK&&k!==WOOD&&k!==IRON&&k!==LACQUER&&k!==SKIN&&k!==FLESH&&
     k!==IVORY&&k!==BRUSHED&&k!==FIN&&k!==ROOF)continue;
  const u=x/L,h=y/H,side=z>0?1:0;
  if((!outer||Math.sign(z)===outer)&&Math.abs(u-front)<.1&&h<.79&&
     Math.abs(z)>B*(outer?.036:.105)&&Math.abs(z)<B*.91){
   const score=10*Math.abs(u-front)+Math.abs(h-.365)-.48*Math.abs(z)/B;
   if(score<scores[side]){scores[side]=score;seats[side]=[x,y,z]}
  }
  if(!inks)continue;
  if(h>1.35&&k!==STRAKE&&k!==CERAMIC&&k!==FLIGHT_DECK&&k!==LACQUER&&k!==ROOF&&k!==FIN&&k!==BRUSHED)continue;
  const belt=k===IVORY||k===ROOF||k===BRUSHED;
  const accent=belt||k===IRON&&h<1.3;
  dye(b,j,accent?inks.edge:inks.field,k===FLESH?.43:k===WOOD?.72:.967);
 }
 return seats;
}

// Project the strake stations onto the outer skin together. One pass
// per side over the original hull, never over newly appended fittings.
function seatStrake(p,end,points,side,limit){
 const left=points[0][0],right=points.at(-1)[0];
 for(let i=0;i<end;i+=9){
  const a=p[i],c=p[i+3],e=p[i+6];
  const lo=Math.min(a,c,e),hi=Math.max(a,c,e);
  if(hi<left||lo>right)continue;
  const d=p[i+1],h=p[i+4],f=p[i+7];
  const det=(c-a)*(f-d)-(e-a)*(h-d);
  if(Math.abs(det)<1e-8)continue;
  for(const point of points){
   const x=point[0],y=point[1];
   if(x<lo||x>hi)continue;
   const u=((x-a)*(f-d)-(y-d)*(e-a))/det,w=((c-a)*(y-d)-(h-d)*(x-a))/det;
   if(u<0||w<0||u+w>1)continue;
   const z=p[i+2]*(1-u-w)+p[i+5]*u+p[i+8]*w;
   if(side*z>side*point[2]&&side*z<limit)point[2]=z;
  }
 }
}

function guard(b,end,seat,s,side,yard,id,lod,guns){
 const L=s.length,H=s.deck,half=.071*L,x=seat[0];
 let y=.36*H;
 for(const gun of guns)if(Math.abs(gun.x-x)<half+.014*L)y=Math.min(y,gun.y-.026*L);
 if(y<.14*H)return;
 const n=lod===0?6:lod===1?4:3;
 const points=[];
 for(let i=0;i<=n;i++){
  const t=i/n,X=x+half*(2*t-1);
  const Y=y+H*(id==='blackflag'?.17*t*t:id==='court'?.105*t:id==='harbor'?.07*Math.sin(Math.PI*t):id==='league'?.075*(1-t):id==='survey'?.068*t*t:.01*t);
  points.push([X,Y,0]);
 }
 seatStrake(b.p,end,points,side,s.beam*.91);
 // A tapered shoe bedded into the flank; end grain returns into the shell.
 for(let i=1;i<points.length;i++){
  const a=points[i-1],c=points[i],r=H*(id==='forge'?.102:.076);
  if(!a[2]||!c[2])continue;
  const radius=j=>r*(.14+.86*Math.sin(Math.PI*j/(points.length-1)));
  b.tube(a,c,radius(i-1),yard.edge,IRON,6,radius(i),false);
  if(!lod){
   const cap=(p,j)=>[p[0],p[1]+radius(j)*.29,p[2]+side*radius(j)*.86];
   b.tube(cap(a,i-1),cap(c,i),radius(i-1)*.22,yard.metal,GOLD,5,radius(i)*.22,false);
  }
 }
}

// Masthead gear grows out of a tapered truck. No vertical signboards or
// fixtures on moving spars; the ship's own pennant is free to fly below.
function truck(b,p,L,yard,id,lod){
 const a=L*.036;
 const at=(x,h,z=0)=>[p[0]+x*a,p[1]+h*a,p[2]+z*a];
 const rod=(u,v,r,t,c=yard.metal)=>b.tube(at(...u),at(...v),a*r,c,IRON,lod===2?4:7,a*t,false);
 rod([0,-.12],[0,.43],.078,.14);
 b.cyl(p[0],p[1]+.4*a,p[2],.21*a,.13*a,yard.edge,LACQUER,8);
 if(id==='survey'){
  b.arc(at(0,.91),[.47*a,0,0],[0,.47*a,0],0,2*Math.PI,.053*a,yard.metal,GOLD,lod===2?8:16,5);
  rod([0,.41],[0,1.54],.063,.015);
  rod([-.64,.9],[.64,.9],.05,.05,yard.field);
 }else if(id==='league'){
  for(const f of [-1,1]){
   rod([0,.36],[f*.74,.76],.095,.065,yard.field);
   rod([f*.74,.76],[f*.74,.51],.05,.05);
  }
  rod([-.78,.78],[.78,.78],.076,.076);
 }else if(id==='forge'){
  for(const f of [-1,1]){
   rod([0,.34],[f*.26,.62],.14,.134);
   rod([f*.26,.62],[f*.26,1.05],.134,.18,yard.field);
   rod([f*.26,1.05],[f*.26,1.15],.195,.16,yard.edge);
  }
 }else if(id==='blackflag'){
  rod([0,.37],[-1.2,.81],.158,.004,yard.edge);
  rod([0,.37],[-.76,1.23],.121,.003,yard.metal);
 }else{
  for(const f of [-1,0,1]){
   const end=id==='court'?[f*.35,f?.99:1.56]:[f*.68,f?.81:1.17,f*.24];
   const knee=[end[0]*.69,.65,end[2]||0];
   rod([0,.35],knee,.105,.138,yard.edge);
   rod(knee,end,.138,.002,f?yard.metal:yard.field);
  }
 }
}

export function fitOrigin(b,v,s,data,lod,outer=0){
 const id=originOf(v);
 if(id==='common')return;
 const yard=yards[id],living=frameOf(s.frame)==='living';
 const split=s.frame==='dock'||s.frame==='gull';
 const seats=split&&!outer?[]:shoulders(b,v,s,yard,living,outer);
 const start=b.k.length,L=s.length;
 const pole=!outer&&data.flags.filter(f=>!f.parent).sort((a,b)=>b.p[1]-a.p[1])[0];
 for(const seat of seats)if(seat)guard(b,start*3,seat,s,Math.sign(seat[2]),yard,id,lod,data.guns);
 if(pole&&!living)truck(b,pole.p,L,yard,id,lod);
 data.faction=id;
 const detail=data.originDetail??={triangles:0,seats:[],mast:false};
 detail.triangles+=(b.k.length-start)/3;
 detail.seats.push(...seats.filter(Boolean));
 detail.mast||=!!pole&&!living;
}
