import {fittingMaterial,lensControl} from './case.js';
import {Forge,WOOD,GOLD,IRON,GLASS,LACQUER,CLOTH} from '../forge.js';

const bronze=0x995128,brass=0xc79050,ink=0x102e56,glass=0x87c4ce,oak=0x764026;
const tau=Math.PI*2;

// Pivot is the centre of the clear opening. +X faces the bow, +Z is
// the observer's right. Keep the actual airway clear even at low detail.
export function installBench(model,k,{start,lane,low}){
 const {lod,L}=k,cargo=k.type==='freight',fine=!lod,mid=lod<2;
 const x=cargo?26.86:start+(k.type==='winch'?.71:.39),z=cargo?2.425:lane-(k.type==='swift'?.10:.22);
 let u=x/L;
 for(let i=0;cargo&&i<6;i++)u+=(x-k.deck(u)[0])/(1.46*L);
 const foot=cargo?k.deck(u,z/k.deck(u,1)[2])[1]:low;
 const y=foot+(cargo?1.67:1.59);
 const basePart=new Forge('meridian stand',lod),optics=new Forge('turning head',lod);
 let b=basePart;
 const n=fine?48:mid?16:10;
 const ring=(c,r,a,d,thick,color,kind=GOLD,segments=n)=>b.arc(c,[0,0,r],[0,r,0],a,d,thick,color,kind,segments,fine?8:4);
 const post=(h,r,length,col,kind=GOLD,end=r)=>b.cyl(0,h,0,r,length,col,kind,fine?32:8,end);
 const base=foot-y;
 post(base+.023,.226,.09,bronze,IRON,.205);
 post((base-.59)/2,.151,-base-.59,ink,LACQUER,.09);
 post(-.599,.155,.089,brass,GOLD,.19);
 b.box(0,-.523,.246,.513,.093,1.23,oak,WOOD);
 b.box(0,-.572,.213,.47,.027,1.12,bronze,IRON);
 b.tube([0,-.92,0],[0,-.58,.622],.041,bronze,IRON,8);
 post(-.444,.211,.065,bronze);
 if(fine){
  post(-.467,.229,.018,brass,GOLD,.223);
  post(-.416,.214,.012,brass,GOLD,.207);
  for(let i=0;i<8;i++){
   const t=i*tau/8;
   b.cyl(.198*Math.cos(t),-.402,.198*Math.sin(t),.013,.022,brass,GOLD,6);
  }
 }
 b=optics;
 post(-.388,.178,.065,ink,LACQUER);
 post(-.345,.159,.031,brass);
 ring([0,0,0],.318,Math.PI,tau,.044,bronze);
 ring([-.021,0,0],.317,Math.PI,tau,.032,ink,LACQUER);
 if(fine){
  for(const r of [.229,.257])ring([-.021,0,0],r,0,tau,.005,bronze);
  post(-.362,.175,.012,brass);
  post(-.408,.179,.011,brass);
 }
 // Keep the vertex range of this uncapped Forge.pipe for focus. Each
 // segment has six non-indexed vertices per side, including at low LOD.
 const lipStart=b.k.length;
 ring([0,0,0],.243,0,tau,.024,brass);
 const lip={start:lipStart,end:b.k.length,sides:fine?8:mid?4:3};
 ring([-.009,0,0],.22,0,tau,.011,glass,GLASS);
 for(const f of [-1,1]){
  b.tube([0,0,.246*f],[0,0,.377*f],.039,bronze,GOLD,fine?14:6);
  b.tube([0,0,.35*f],[0,0,.39*f],.056,brass,GOLD,fine?18:6);
  if(fine){
   b.tube([0,0,.319*f],[0,0,.345*f],.047,bronze,GOLD,20);
   b.tube([0,0,.377*f],[0,0,.388*f],.059,bronze,GOLD,24,.053);
  }
  if(mid)ring([-.059,0,0],.317+f*.021,Math.PI,tau,.005,brass);
 }
 // Index arm and reflecting prisms are offset from the direct ray.
 const arm=(t,v)=>[-.075,-.316+.444*t,.198*t+v];
 for(const f of [-1,1])b.line(arm(0,.013*f),arm(1,.013*f),.009,brass,GOLD);
 b.box(...arm(1,0),.026,.078,.059,brass,GOLD);
 b.box(-.092,.128,.198,.011,.066,.049,glass,GLASS);
 b.box(-.069,-.132,-.115,.025,.073,.127,brass,GOLD);
 b.box(-.085,-.132,-.115,.009,.061,.114,glass,GLASS);
 if(mid){
  ring([-.074,0,0],.313,-2.46,-.68,.022,0xf1ce92);
  b.tube([-.103,-.32,0],[-.046,-.32,0],.036,bronze,GOLD,12);
  for(const t of [Math.PI/2,3.67,5.76])
   b.tube([-.04,.24*Math.sin(t),.24*Math.cos(t)],[.03,.24*Math.sin(t),.24*Math.cos(t)],.017,brass,GOLD,8);
 }
 if(fine)for(let j=-24;j<=24;j++){
  const t=j*.035,at=r=>[-.097,-r*Math.cos(t),r*Math.sin(t)];
  b.line(at(.294),at(j%4?.308:.325),.0019,ink,IRON);
 }
 // A hinged circular case with a sagging pearly membrane, not a slot.
 b=basePart;
 const q=.612;
 b.cyl(0,-.441,q,.241,.071,oak,WOOD,n);
 b.cyl(0,-.406,q,.224,.01,ink,CLOTH,n);
 const lid=(x,y)=>[x,y,q];
 b.tube(lid(.355,-.217),lid(.383,-.238),.235,oak,WOOD,n);
 b.tube(lid(.346,-.210),lid(.356,-.218),.218,ink,CLOTH,n);
 b.box(-.238,-.435,q,.023,.042,.074,brass,GOLD);
 if(fine){
  for(const f of [-1,1]){
   b.box(.213,-.407,q+.103*f,.064,.04,.053,brass,GOLD);
   b.tube([.22,-.391,q+.103*f-.032],[.22,-.391,q+.103*f+.032],.012,bronze,GOLD,12);
   b.tube([-.26,-.435,q+.022*f],[-.246,-.435,q+.022*f],.007,bronze,GOLD,8);
  }
  b.arc([0,-.399,q],[.23,0,0],[0,0,.23],0,tau,.009,oak,WOOD,n,6);
  b.arc([0,-.386,q],[.202,0,0],[0,0,.202],0,tau,.009,brass,GOLD,n,6);
  b.arc(lid(.344,-.209),[.1326,.1768,0],[0,0,.221],0,tau,.009,oak,WOOD,n,6);
 }else{
  b.box(.211,-.404,q,.045,.047,.19,brass,GOLD);
  b.arc([0,-.388,q],[.202,0,0],[0,0,.202],0,tau,.006,brass,GOLD,n,3);
 }
 const mat=fine?fittingMaterial():model.userData.main.material;
 const bench=b.mesh(mat);
 bench.name='甲板观星仪';bench.position.set(x,y,z);
 const yaw=cargo?.84:k.type==='winch'?.48:0;
 bench.rotation.y=-yaw;
 const head=optics.mesh(mat);
 head.name='观星仪转架';head.userData.lip=lip;
 bench.add(head);
 model.add(bench);
 let pointer;
 if(fine){
  const pin=new Forge('limb index',lod);
  pin.tube([-.105,-.335,0],[-.105,-.284,0],.012,brass,GOLD,8,.001);
  pin.tube([-.111,-.335,0],[-.091,-.335,0],.014,bronze,GOLD,10);
  pointer=pin.mesh(mat,false);
  pointer.name='分度指针';head.add(pointer);
 }
 const setLens=lensControl(bench,head,pointer,lod);
 setLens();
 const tool={key:'glass',name:'六分仪',range:2.4,point:[x-.076*Math.cos(yaw),y-.316,z-.076*Math.sin(yaw)],yaw,pivot:[x,y,z]};
 // An optional live handle, excluded from plain-data work/inspection copies.
 Object.defineProperties(tool,{bench:{value:bench},head:{value:head},setLens:{value:setLens}});
 return tool;
}
