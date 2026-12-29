import {GUIDE,GUN_STEEL,GUN_BRONZE,BORE,STRAKE} from './shipSurface.js';
import { D,PI,TAU,clamp,lerp,smooth } from '../math.js';
import {cycleOf,batteryPose} from '../game/battery.js';
import { Forge,blend,shade,add,mix,sub,unit,GOLD,IVORY,IRON,WOOD,BRUSHED,PLANK,LACQUER,BIOLUM,LAMP,GLASS,CORD } from './forge.js';
import { FOLIO } from './inlay.js';
import { surface,bezier } from './sculpt.js';
import { welt,blade,thread,band } from './scrollwork.js';
const wave=t=>Math.max(0,Math.sin(t*PI));
const black=0x110f16,iron=0x273344,patina=0x5d341e,heart=0x952a19;
const sides=[-1,1];
const scale=k=>clamp(k.L/71,.718,1.04);

// Open a bay in the loft rather than laying a false port over an unbroken wall.
// All decks in a class share frames. The cut, liner and lid sample the same seams.
function bay(k,g){
 const M=scale(k),h=1.012*M,w=1.798*M,u=g.x/k.L;
 const mid=x=>k.sheer(x)-k.root-g.row*k.width;
 return {M,h,w,u,mid,lo:u-w/k.L,hi:u+w/k.L,bottom:x=>mid(x)-h*.844,top:x=>mid(x)+h};
}
export function gallerySkin(k,f,detail,layers){
 const {b,s,guns,section,sheer,paint}=k;
 const cols=s.guns/s.rows;
 const floor=()=>-.51;
 function pane(a,z,min,max){
  if(z<=a)return;
  const u=t=>lerp(a,z,t);
  const v=(x,r)=>clamp((lerp(min(x),max(x),r)+.51)/(sheer(x)+.51));
  const sample=(t,r)=>section(u(t),f,v(u(t),r));
  const tone=(t,r)=>{
   const y=v(u(t),r);
   return shade(paint,.334+.548*y+.083*Math.cos(11*y)+.118*wave(u(t)+.5));
  };
  const nx=Math.max(2,Math.ceil((z-a)*detail*1.34)),ny=Math.max(2,Math.ceil((v(u(.5),1)-v(u(.5),0))*layers));
  surface(b,nx,ny,sample,tone,STRAKE);
 }
 let left=-.5;
 for(let i=0;i<cols;i++){
  const first=bay(k,guns[i]);
  pane(left,first.lo,floor,sheer);
  let top=sheer;
  for(let row=0;row<s.rows;row++){
   const opening=bay(k,guns[i+row*cols]);
   pane(first.lo,first.hi,opening.top,top);top=opening.bottom;
  }
  pane(first.lo,first.hi,floor,top);
  left=first.hi;
 }
 pane(left,.5,floor,sheer);
}

// Mitred reveal built on the actual curved opening. Positive margins
// extend onto the hull, never into the barrel's swept aperture.
function rebate(b,face,M,f,trim){
 const corners=[[0,0],[1,0],[1,1],[0,1]];
 const point=(i,t,margin,depth)=>{
  const a=corners[i],d=corners[(i+1)%4],u=lerp(a[0],d[0],t),v=lerp(a[1],d[1],t);
  return add(face(u,v,depth),[(2*u-1)*margin*M,(2*v-1)*margin*M,0]);
 };
 const profile=[[.044,.024],[.044,.161],[.081,.204],[.177,.204],[.221,.153],[.221,-.043]];
 for(let i=0;i<4;i++){
  const n=i%2?3:6;
  for(let j=1;j<profile.length;j++){
   const prev=profile[j-1],next=profile[j];
   const color=j===1?0x271d1b:j===4?0x865132:j===2?0xb68654:j===3?trim:0x503127;
   for(let a=0;a<n;a++){
    const at=(t,p)=>point(i,t/n,...p);
    b.quad(at(a,prev),at(a+1,prev),at(a+1,next),at(a,next),color,j===3?IRON:WOOD);
   }
  }
  for(const t of [.16,.84]){
   const p=point(i,t,.129,.2);
   b.tube(p,add(p,[0,0,f*.039*M]),.043*M,0xc59358,GOLD,6,.029*M);
  }
 }
}

// Local fittings in units of one half-port. +z points outboard on either side.
function surround(k,f,g,index){
 const {b,gold,near,mid,skin,pale,trim,dark,s,paint}=k;
 const {M,h,w,u,bottom,top}=bay(k,g);
 const p=(x,y,z)=>[g.x+M*x,g.y+M*y,f*(g.side+M*z)];
 const face=(t,r,off=0)=>{
  const x=u+(t*2-1)*w/k.L;
  return skin(x,f,lerp(bottom(x),top(x),r),M*off);
 };
 const bulk=(t,r)=>p((t-.5)*w*2/M,lerp(-.844,1,r),-1.811);
 const N=near?8:3;
 // Keep all curved skin samples. Each reveal runs straight back to the
 // planar bulkhead, with linear colour falloff and straight inner trim.
 surface(b,1,1,bulk,0x130e13,IRON);
 if(near)rebate(b,face,M,f,blend(iron,trim,.16));
 for(const d of [0,1]){
  const stock=(t,v)=>mix(face(d,t,.027),bulk(d,t),v);
  const ledge=(t,v)=>mix(face(t,d,.027),bulk(t,d),v);
  surface(b,N,1,stock,(u,v)=>blend(patina,black,.383+.617*v),WOOD);
  surface(b,N,1,ledge,(u,v)=>blend(iron,black,.621+.379*v),IRON);
  if(mid){
   band(b,N,t=>face(d,t,.054),M*.1,patina,IRON);
   band(b,N,t=>face(t,d,.063),M*.113,patina,IRON);
   band(b,N,t=>face(d,t,.13),M*.046,gold);
   band(b,N,t=>face(t,d,.151),M*.051,gold);
  }
 }
 const box=(x,y,z,l,j,q,c,t=PLANK)=>b.box(...p(x,y,z),l*M,j*M,q*M,c,t);
 box(0,-.834,-.562,3.888,.192,2.628,mid?0x6a311c:gold,PLANK);
 if(!mid)return {M,p};
 box(0,-.781,.746,3.946,.14,.191,gold,GOLD);
 box(0,-.911,.663,3.763,.073,.264,dark,IRON);
 // A short coaming seals the gap between the straight sill and the curved skin.
 for(const j of sides){
  const d=j>0?1:0;
  const liner=(u,v)=>mix(face(d,u,.043),p(j*1.742,lerp(-.811,.96,u),.042),v);
  surface(b,7,1,liner,(u,v)=>blend(0x452a27,trim,.61*v),WOOD);
  band(b,1,u=>liner(u,1),.057*M,gold);
  if(near){
   const web=(u,t)=>mix(face(d,t,.127),p(j*1.763,lerp(-.733,.965,t),.079),u);
   surface(b,1,6,web,trim,LACQUER);
  }
 }
 const cap=(u,v)=>mix(face(u,1,.066),p((u-.5)*3.604,.97,.112),v);
 surface(b,N,1,cap,patina,PLANK);
 band(b,1,u=>cap(u,1),.09*M,gold);
 const block=s.barrel===2;
 const at=q=>p(q*1.204,.539,-.578);
 for(const j of sides){
  const x=j*.51;
  box(x,-.65,-.372,.171,.167,2.32,iron,IRON);
  box(x,-.554,-.377,.142,.059,2.31,gold,GOLD);
  box(x,-.679,.672,.253,.274,.23,gold,GOLD);
  b.tube(p(x,-.69,.757),p(x,-.69,.861),.061*M,dark,IRON,7);
  const hook=j*1.691;
  box(hook,-.72,.462,.167,.188,.58,patina,IRON);
  b.tube(p(hook,-.729,.421),p(hook,-.531,.421),M*.102,gold,GOLD,9);
  if(!near)continue;
  for(let n=0;n<3;n++){
   const x=j*(.722+.363*n);
   box(x,.884,-.797,.142,.133,1.963,patina);
   b.oval(...p(x,-.78,.843),M*.041,M*.035,M*.027,iron,IRON,6,3);
  }
  if(j!==(index%2?1:-1))continue;
  for(let i=0;i<4;i++){
   const x=j*(.34+i*.446);
   box(x,.071,-1.766,.417,1.813,.123,i%2?0x412624:0x251721);
  }
  box(j*1.262,.025,-1.494,.132,1.737,.259,patina);
  b.tube(p(j*1.204,.633,-.578),p(j*1.204,.919,-.578),.042*M,gold,GOLD,6);
  const lamp=at(j);
  b.cyl(...lamp,M*.11,M*.313,0xff8928,LAMP,9);
  for(const y of [.368,.712])b.cyl(...p(j*1.204,y,-.578),M*.136,M*.061,gold,GOLD,8);
  for(const d of sides)b.tube(p(j*1.204+.074*d,.369,-.5),p(j*1.204+.074*d,.705,-.5),.016*M,gold,GOLD,4);
 }
 if(block){
  b.cyl(...p(0,-.713,.149),1.038*M,.143*M,dark,IRON,near?28:12);
  b.cyl(...p(0,-.636,.149),1.029*M,.037*M,gold,GOLD,near?29:12);
  if(near)for(let i=-8;i<=8;i++){
   const a=PI*i/17;
   b.tube(p(.931*Math.sin(a),-.714,.149+.933*Math.cos(a)),p(1.049*Math.sin(a),-.714,.149+1.049*Math.cos(a)),M*.052,gold,GOLD,5);
  }
 }
 return {M,p};
}

function canopy(k,f,g,M,p){
 const {b,gold,near,mid,pale,trim,paint,s}=k;
 if(!mid)return;
 const code=s.barrel,bronze=blend(gold,patina,.311);
 for(const j of sides){
  const tab=j>0?1:0;
  if(code!==1) {
   const wall=(u,t)=>p(j*(1.719+.366*u+.129*u*wave(t)),lerp(-.73,.94,t)+.14*wave(u),.037+.096*wave(t)+.171*u);
   surface(b,4,7,wall,blend(trim,paint,.36),LACQUER,{stamp:FOLIO.branch});
   for(const v of [0,1])band(b,7,t=>wall(v,t),M*.052,gold);
  }
  if(code===2||code===1){
   const scarlet=code===2;
   const vane=(u,t)=>{
    const root=scarlet?.971:.761;
    const rise=scarlet?.923:.729;
    const xx=j*(root+u*(scarlet?.754:1.212)+.139*wave(t));
    const yy=lerp(-.673+(scarlet?.062:.497)*u**2.611,-.138+rise*u**1.613,t)+.157*wave(t);
    const z=.614-.443*u**1.531+.133*wave(t)+.267*wave(u);
    return p(xx,yy,z);
   };
   const c=scarlet?0xb31625:0xffecc4;
   surface(b,near?14:6,near?8:4,vane,(u,t)=>blend(c,scarlet?0xff6c24:0xfff3cd,.626*wave(u)*t),scarlet?LACQUER:IVORY,
    {stamp:scarlet?FOLIO.ginkgo:FOLIO.feather,remap:(u,t)=>[tab?u:1-u,1-t]});
   for(const v of [0,1])welt(b,10,u=>vane(u,v),u=>M*(.047+.034*wave(u)),gold,GOLD,6);
   band(b,5,t=>vane(1,t),.057*M,gold);
   if(near&&!scarlet)for(let i=0;i<3;i++){
    const tip=add(vane(.906,.737),[j*(.49-.086*i)*M,M*(.39-.163*i),.041*M*f]);
    blade(b,[vane(.27,.46),vane(.713,.21+.13*i),tip],.148*M,0xffebc6,IVORY,11,6,.008,.46);
    thread(b,[vane(.31,.36),vane(.597,.39),tip],.039*M,gold);
   }
   b.tube(p(j*1.093,-.486,.376),p(j*1.095,-.486,.723),M*.158,bronze,GOLD,near?11:7);
   b.oval(...p(j*1.095,-.486,.717),M*.111,M*.111,M*.067,gold,GOLD,8,4);
  }
  if(code===3){
   const a=y=>p(j*1.296,y,.066);
   b.cyl(...a(-.627),M*.209,M*.253,iron,IRON,10);
   b.tube(p(j*1.286,.611,.066),p(j*1.286,.611,-.598),.068*M,bronze,GOLD,7);
   b.tube(a(-.421),a(.59),M*.172,0x1f9adc,GUIDE,10);
   for(const y of [-.481,-.361,.481,.621])b.cyl(...a(y),M*.214,M*.117,bronze,GOLD,10);
   if(near){
    for(const e of sides)b.line(p(j*1.296+e*.165,-.351,.14),p(j*1.296+e*.165,.483,.14),M*.021,gold,GOLD);
    for(const y of [-.062,.003,.274])b.cyl(...a(y),M*.18,M*.043,0xaffafa,LAMP,11);
    b.pipe([a(.576),a(.731),p(j*1.181,.84,.066),p(j*.867,.84,.066),p(j*.746,.769,-.127),p(j*.746,.793,-.764)],.063*M,bronze,GOLD,7);
   }
  }
 }
 if(code===2)return;
 const bright=code===0,wide=code===1;
 for(const leaf of wide?sides:[0]){
  const crest=(u,t)=>{
   const x=(2*u-1)*(wide?.719:bright?1.674:1.044);
   const d=leaf*(1.019+.17*t);
   const y=1.017+t*(wide?.211:bright?.491:.534)*(.624+.376*wave(u))-.114*wave(t)-.029*x*x;
   return p(d+x*(1-.064*t),y,.024+t*(wide?1.039:bright?.946:.636)+.13*wave(u));
  };
  const glaze=blend(trim,bright?0x077974:0x13428d,bright?.462:.719);
  surface(b,near?14:7,5,crest,(u,t)=>blend(paint,glaze,.49+.491*wave(u)),LACQUER,
   {stamp:bright?FOLIO.ginkgo:wide?FOLIO.branch:FOLIO.wings,remap:(u,t)=>[u,t]});
  for(const q of [0,1]){
   band(b,10,t=>crest(t,q),.062*M,gold);
   band(b,6,t=>crest(q,t),.061*M,gold);
  }
  for(const j of leaf?[leaf]:sides){
   const a=crest(j<0?.037:.963,.82);
   const end=bright?p(j*1.691,-.532,.421):p(j*(wide?1.737:1.296),wide?.354:.583,wide?.112:.066);
   if(wide){
    b.tube(end,add(end,[j*.03*M,0,-.728*f*M]),M*.121,gold,GOLD,8);
    b.oval(...end,M*.123,M*.11,M*.119,bronze,GOLD,8,5);
   }
   b.tube(a,end,(bright?.033:.064)*M,bright?0xdbaf7c:gold,bright?CORD:GOLD,6);
   if(near)b.oval(...a,.091*M,.077*M,.081*M,gold,GOLD,7,4);
  }
 }
}

export function casting(k,forge,f,g,m,index,local=true,contour=0){
 const {s,gold,near,mid,light}=k;
 const code=s.barrel,n=near?22:mid?11:7;
 const r=contour||m*[.257,.218,.368,.217][code]*clamp(.88+s.bore*.00764,.916,1.066);
 const origin=local?[0,0,0]:[g.x,g.y,f*(g.lateral-(g.base||0)-g.throw)];
 const pos=(x,y,z)=>add(origin,[m*x,m*y,f*z]);
 const p=u=>pos(0,0,u*g.throw);
 const tube=(a,z,x,y,c,t=GOLD,cap=false)=>forge.tube(p(a),p(z),r*x,c,t,n,r*y,cap);
 const bronze=code===0&&!k.C.working;
 const metal=bronze?0xaf642c:code===1?0x132944:code===2?0x3d2930:iron;
 const trim=code===2?0xe57237:gold;
 const flare=code===2?1.184:1.152;
 const mm=bronze?GUN_BRONZE:GUN_STEEL;
 if(!mid){
  tube(-.45,1,1.644,1,metal,mm,true);
  tube(.891,.995,1.111,1.212,trim,GOLD,true);tube(.996,1.01,.729,.729,black,BORE,true);return;
 }
 tube(-.581,-.214,1.032,1.518,shade(metal,.61),mm,true);
 if(near)tube(-.58,-.547,1.084,1.097,shade(trim,.731));
 tube(-.219,.157,1.52,1.398,metal,mm);
 tube(.156,.847,1.391,.979,metal,mm);
 tube(.843,.963,.977,flare,trim);
 if(near){
  tube(.961,.989,flare,1.148,trim);
  tube(.989,1,1.148,1.12,shade(trim,1.15));
 }else tube(.961,1,flare,1.12,trim);
 const bore=code===2?.851:.731;
 tube(1,1,bore,1.12,trim,GOLD);
 tube(.927,1,bore,bore,code===2?0x90311a:0x5a2716,BORE);
 tube(.568,.927,.64,bore,0x120809,BORE);
 tube(.562,.577,.68,.7,0x080510,BORE,true);
 for(const [t,size] of [[-.299,1.569],[-.122,1.651],[.124,1.467],[.249,1.442],[.821,1.108],[.931,flare+.061]]){
  tube(t-.021,t+.012,size,size,trim);
  if(near)tube(t-.03,t-.016,size-.044,size-.063,patina);
 }
 if(near){
  const relief=(u,v)=>{
   const a=TAU*u,z=.29+.493*v;
   return add(p(z),[Math.cos(a),Math.sin(a),0],r*(1.335-.283*v));
  };
  surface(forge,23,6,relief,metal,mm,{stamp:code===2?FOLIO.wings:code===0?FOLIO.ginkgo:FOLIO.branch,remap:(u,v)=>[u<.5?u*2:2-2*u,v]});
 }
 if(code===3)for(let i=0;i<9;i++){
  const theta=TAU*i/9;
  const point=(t,d)=>add(p(t),[Math.cos(theta),Math.sin(theta),0],r*d);
  forge.tube(point(.24,1.303),point(.838,1.029),.114*r,i%3===0?0x46edff:trim,i%3===0?GUIDE:GOLD,5);
 }
 if(contour)return;
 // Both cheeks take the thrust at the same height as the centreline of the bore.
 for(const j of sides){
  const foot=code===2?.629:.514;
  const panel=(t,v)=>pos(j*(foot+.034),lerp(-.503,-.278+.421*wave(t),v),lerp(-.638,.359,t)*m);
  surface(forge,near?9:5,2,panel,0x7e3c24,WOOD);
  band(forge,6,t=>panel(t,1),m*.057,trim);
  const timber=[j*foot*m+origin[0],origin[1]-.472*m,origin[2]-.256*f*m];
  forge.box(...timber,.239*m,.194*m,1.49*m,0x78381e,WOOD);
  forge.box(timber[0],timber[1],timber[2]+f*.734*m,m*.263,m*.201,m*.098,trim,GOLD);
  if(near)forge.oval(timber[0],timber[1],timber[2]+f*.787*m,m*.054,m*.054,m*.034,black,IRON,6,3);
  forge.box(j*m*foot+origin[0],origin[1]-.339*m,origin[2]-.403*f*m,.197*m,.096*m,1.579*m,trim,GOLD);
  const pts=[pos(j*foot,-.427,-.472*m),pos(j*foot,-.043,0),pos(j*foot,-.425,.268*m)];
  forge.pipe(pts,.098*m,trim,GOLD,7);
  const x=foot*(code===2?1.13:1.17);
  forge.tube(pos(j*.1,0,0),pos(j*x,0,0),m*.193,metal,mm,n);
  forge.tube(pos(j*x,0,0),pos(j*(x+.094),0,0),m*.207,trim,GOLD,n,m*.148);
  if(near){
   forge.oval(...pos(j*(x+.103),0,0),m*.029,m*.088,m*.088,metal,BRUSHED,7,5);
   if(code===3)forge.tube(pos(j*foot,-.21,-m*.96),pos(j*foot,-.21,m*.321),m*.067,gold,GOLD,8);
  }
 }
}

// The strength strake dips between neighbouring ports. A folded scroll grows
// from each lintel to meet it, keeping a continuous line even with mixed guns.
function spandrel(k,f,g,i,M){
 const {s,guns,L,b,skin,sheer,root,width,gold,trim,paint,near,pale}=k;
 const count=s.guns/s.rows;
 for(const j of sides){
  const edge=j<0?i%count===0:i%count===count-1;
  const gap=edge?Math.min(.361,Math.abs(g.x)/L+2.822*M/L)*L-M*1.781-Math.abs(g.x):
    Math.min(.071*L,Math.abs(guns[i+j].x-g.x)*.5)-M*1.765;
  if(gap<.359*M)continue;
  const path=(t,v,q=0)=>{
   const x=(g.x+j*(M*1.763+gap*t))/L,y=sheer(x)-root-width*g.row;
   const d=1-t,h=lerp(-.661,.837,Math.pow(Math.cos(.5*PI*t),1.513));
   return skin(x,f,y+M*lerp(h,g.row?1.073:1.076,v),M*(.041+q+.144*d*(1-v)));
  };
  surface(b,12,6,path,(t,v)=>blend(paint,trim,.368*wave(t)*(1-v)),LACQUER);
  welt(b,11,t=>path(t,0,.037),t=>M*(.06+.029*wave(t)),gold,GOLD,6);
  if(near){
   const tip=path(.83,.031,.053);
   thread(b,[tip,path(.636,.186,.141),path(.371,.881,.113),path(.061,.71,.088)],M*.057,gold);
   b.oval(...tip,M*.046,M*.063,M*.044,pale,GOLD,7,4);
   band(b,10,t=>path(t,1,.018),M*.031,blend(0x794018,gold,.53));
   if(!edge&&j>0){
    const center=path(1,.023,.094);
    b.oval(...center,M*.168,M*.216,M*.101,gold,GOLD,9,5);
    b.oval(...add(center,[0,0,f],M*.076),M*.121,M*.156,M*.102,trim,LACQUER,9,5);
   }
  }
 }
}
export function galleryGuns(k,f){
 const {b,guns,moving,s,near,mid}=k;
 const unit=new Forge(97,k.lod);
 for(const [i,g] of guns.entries()){
  const {M,p}=surround(k,f,g,i);
  if(!k.C.working){
   if(mid)spandrel(k,f,g,i,M);
   canopy(k,f,g,M,p);
  }
  const parts=mid?new Forge(i+1,k.lod):unit;
  casting(k,parts,f,g,M,i,mid);
  if(mid)moving(parts,[g.x,g.y,f*(g.side+g.pivot)],{type:'trunnion',side:f,index:i,barrel:s.barrel,arc:s.arc,length:g.throw,M});
 }
 if(!mid)moving(unit,[0,0,0],{type:'broadside',side:f,travel:.458*scale(k)});
}

export function trainGun(item,part,preview,t){
 const {action:o,p,mesh}=part,a=item.v;
 const cycle=cycleOf(o.barrel),bank=o.side<0?'port':'star';
 const rec=a.galleries?.[bank]?.[o.index];
 const show=preview&&(a.drill??a.active);
 if(show)part.since??=t;else part.since=null;
 const time=show?((t-part.since)%4.67)-.886-o.index*.089:rec?(item.clock??t)-rec.due:-10;
 part.discharge=!!(show&&time>=0&&part.previous<0);
 part.previous=time;
 const target=show?o.side*o.arc*D*.82:rec?.yaw??0;
 const {yaw,kick}=batteryPose(cycle,time,target);
 mesh.rotation.y=-yaw;
 const back=o.M*kick;
 mesh.position.set(p[0]+o.side*Math.sin(yaw)*back,p[1],p[2]-o.side*Math.cos(yaw)*back);
}
