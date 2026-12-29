import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {gallery} from './exposition.js';
import {letterHead,WRIT} from '../game/dispatch.js';

export function treasury(v,mat,lod){
 const k=prepare(v,mat,lod,[0x064331,0x038372,0xfff1cf,0x58fff0,0xfff7d6,0x008170,0xf8b538,0xffbe5f]);
 const {s,b,L,B,H,A,near,mid,vane,paint,trim,pale,gold,light,glow,deck}=k;
 for(const f of sides){
  plating(k,f,{edge:pale,white:true,under:paint,mantlet:trim,boat:-.248,shaft:-.419,walk:[.365,.634],dim:1.047});
  scallop(k,f,{start:.495,end:.162,ht:.939,sink:.044,rake:4.163,accent:paint,base:trim,stamp:FOLIO.ginkgo,scale:1.43});
  scallop(k,f,{start:-.497,end:-.231,ht:.953,rake:3.411,sink:.036,accent:trim,base:pale,stamp:FOLIO.wings});
  strongbox(k,f);
  flourish(k,f);
 }
 ends(k);
 const top=gallery(k,{x:-.352*L,end:.247*L,w:B*.501,h:.073*L,depth:.097*L,cells:10,
  crown:.123,pointed:.26,clear:false,roof:trim,border:pale,front:paint,stamp:FOLIO.ginkgo});
 const stern=deck(-.391,0,-.221*A);
 const back=crownGallery(k,stern,.088*L,.352*B,4.822*A,2);
 lantern(b,back,.457*A,gold,glow,near);
 const fore=deck(.304);
 const hatch=deckhouse(k,fore,L*.089,B*.339,L*.041,{cap:.231,windows:17,roof:trim,skirt:.121});
 const inlay=add(hatch,[0,-A*.41,0]);
 b.cyl(...inlay,2.871*A,.427*A,gold,GOLD,mid?24:12);
 b.cyl(...add(inlay,[0,.223*A,0]),2.69*A,.49*A,paint,LACQUER,mid?26:12);
 const home=top.top(.348,.5);
 const main=crownGallery(k,add(home,[0,-1.238*A,0]),.153*L,.359*B,.056*L,2);
 const tower=deckhouse(k,add(main,[L*.008,-.97*A,0]),.071*L,B*.204,.037*L,{cap:.581,roof:paint,windows:11});
 const flag=add(tower,[0,A*(k.outfit.drive===3?13.469:9.349),0]);
 pennantStaff(k,tower,flag,.283,.249,vane);
 pennon(k,add(flag,[0,-2.181*A,0]),.243*L,1.049*A,paint);
 pennon(k,add(flag,[0,-3.674*A,0]),.175*L,1.029*A,vane);
 for(const f of sides){
  const foot=add(home,[-.071*L,1.162*A,.327*B*f]);
  stack(k,foot,.094*L,.864*A,.432,{color:paint});
  stay(k,add(main,[-.057*L,0,f*.296*B]),add(flag,[0,-4.526*A,0]),.051,.213,true);
 }
 weigh(k);
 return k.finish();
}

function flourish(k,f){
 const {L,A,H,deck,rim,b,trim,gold,pale,paint,mid,near,glow}=k;
 const tip=add(deck(.498,.317*f),[.029*L,.048*L,0]);
 const heel=deck(.119,f);
 const wafer=(u,v)=>{
  const a=bezier([heel,deck(.341,f),add(tip,[-.047*L,-A*3.614,f*1.987]),tip],u);
  const c=bezier([heel,add(deck(.316,f),[0,3.343*A,0]),add(tip,[-.117*L,1.823*A,f*2.67]),tip],u);
  return add(mix(a,c,v),[0,0,f*.603*A*wave(v)*wave(u)]);
 };
 surface(b,29,9,wafer,pale,IVORY,{stamp:FOLIO.ginkgo});
 for(const t of [0,1])welt(b,29,u=>wafer(u,t),.148*A,gold,GOLD);
 if(mid){
  deckRail(b,t=>wafer(t*.879,1),L*.339,gold,paint,near,.739*A,15);
  for(const j of [.364,.834])lantern(b,add(wafer(j,1),[0,.684*A,0]),.337*A,gold,glow,near);
 }
 const strut=[k.skin(.449,f,.626),add(deck(.464,f),[.077*L,-.061*L,-.861*A*f]),tip];
 const brow=(u,t)=>{
  const toe=k.section(.409+u*.091,f,t);
  const arch=bezier(strut,t);
  return add(mix(toe,arch,u**.749),[0,0,f*(.158*A+.439*A*wave(u)*wave(t))]);
 };
 surface(b,mid?18:9,13,brow,(u,t)=>blend(paint,trim,.19+.472*wave(t)),LACQUER,{stamp:FOLIO.ginkgo});
 for(const d of [.136,.719,.844,1])welt(b,18,t=>brow(t,d),.107*A,gold,GOLD);
 const shield=(u,t)=>mix(wafer(.662+.338*u,0),brow(u,1),t);
 surface(b,18,4,shield,trim,LACQUER);
 blade(b,strut,.219*A,trim,LACQUER,18,7,.081*A);
 thread(b,strut.map(p=>add(p,[0,0,f*.311])),.159*A,gold,GOLD,near);
}
function strongbox(k,f){
 const {s,L,B,b,A,H,gold,trim,paint,dark,near,mid}=k;
 const R=.109*L;
 const p=[0,H+.033*L,B*f*.548];
 const center=v=>add(p,[0,0,v*A*f]);
 const bearing=(a,r,v=0)=>add(center(v),[Math.cos(a)*R*r,Math.sin(a)*R*r,0]);
 b.tube(center(-2.918),center(1.082),R*1.066,paint,LACQUER,near?49:21,R);
 const ledge=(t,u)=>bearing(t*TAU,1.002+.043*wave(u),-1.67+2.641*u);
 surface(b,mid?44:21,6,ledge,trim,LACQUER,{wrapU:true,stamp:FOLIO.ginkgo});
 for(const d of [0,.831,1])welt(b,45,u=>ledge(u,d),.162*A,gold,GOLD);
 b.tube(center(1.073),center(1.37),R*.941,gold,GOLD,near?53:24,R*.878);
 b.tube(center(1.37),center(1.391),R*.847,dark,IRON,near?46:23);
 for(let i=0;i<(mid?32:16);i++){
  const t=TAU*i/(mid?32:16);
  const a=bearing(t,.961,1.169),q=bearing(t,.908,1.413);
  b.tube(a,q,.087*A,paint,IRON,6);
  if(near) b.oval(...q,.094*A,.094*A,.117*A,dark,IRON,6);
 }
 const hub=center(1.566);
 k.joint(k,hub,{type:'vault',f},q=>{
  const at=t=>[0,0,f*t*A];
  q.b.tube(at(-.147),at(.429),R*.817,trim,LACQUER,mid?33:19,R*.801);
  q.b.tube(at(.428),at(.481),R*.728,0x643510,IRON,mid?31:13);
  wheel(q.b,at(.552),R*.714,k,near,mid,{sectors:7,broad:.091,cap:.293,tyre:.169,spoke:.126,geared:true,lantern:false,rake:.023});
  const dial=(t,r,y)=>add(at(y),[Math.cos(t*TAU)*r*R,Math.sin(t*TAU)*r*R,0]);
  q.b.tube(at(.991),at(1.321),R*.438,0xbb6618,GOLD,mid?31:16,R*.384);
  for(const r of [.432,.526,.687])welt(q.b,mid?31:16,t=>dial(t,r,1.17),A*.077,0x321b1a,IRON);
  if(mid)for(let j=0;j<36;j++)q.b.tube(dial(j/36,.733,1.283),dial(j/36,j%3===0?.623:.686,1.27),j%3===0?.086*A:.05*A,0x4b210b,IRON,5);
  q.b.tube(at(1.224),at(1.619),R*.311,gold,GOLD,16,R*.282);
  q.b.tube(at(1.551),at(2.021),R*.239,paint,LACQUER,mid?16:9,R*.212);
  q.b.tube(at(2.019),at(2.236),R*.209,gold,GOLD,mid?23:12);
  q.b.oval(...add(at(2.281),[0,.394*A,0]),.48*A,.48*A,.115*A,dark,IRON,14);
  q.b.box(0,-.261*A,f*2.296*A,.543*A,1.13*A,.109*A,dark,IRON);
  for(const v of [-1,1]){
   const p=[R*.449*v,0,f*A*1.432];
   q.b.tube(add(at(2.137),[v*1.173*A,0,0]),p,A*.187,paint,IRON,9);
   q.b.tube(p,add(p,[0,0,f*A*1.117]),.219*A,gold,GOLD,8);
  }
 });
 for(const i of [-1,1]){
  const root=bearing(i*PI*.766,.94,1.771);
  const tip=bearing(i*PI*.766,.941,2.629);
  b.tube(root,tip,.557*A,gold,GOLD,9);
 }
 for(let i=0;i<6;i++){
  const a=TAU*(i+.5)/6,d=[Math.cos(a),Math.sin(a),0];
  const bar=new Forge('latch',k.lod);
  const at=t=>vec(d,t*R);
  bar.tube(at(-.113),at(.151),.534*A,dark,IRON,9);
  bar.tube(at(.057),at(.192),.441*A,gold,GOLD,11);
  bar.tube(at(-.099),at(-.027),.566*A,gold,GOLD,10);
  const q=bearing(a,.914,2.066);
  k.moving(bar,q,{type:'deadbolt',travel:vec(d,-1.396*A)});
 }
}

function weigh(k){
 const {b,s,L,B,A,H,gold,paint,pale,dark,trim,glow,near,mid}=k;
 const head=letterHead(s);
 const base=[L*.104,H+L*.121,0];
 const hub=add(base,[0,L*.123,0]);
 const cap=add(head,[0,L*.069,0]);
 const crown=[add(base,[-.042*L,0,0]),add(hub,[-.081*L,.124*L,0]),add(cap,[-.061*L,.05*L,0]),cap];
 const chin=[add(base,[.043*L,0,0]),add(hub,[.059*L,.008*L,0]),add(cap,[-.092*L,-.031*L,0]),cap];
 goose(k,null,crown,chin,{depth:1.352*A,stamp:FOLIO.ginkgo,base:paint,painted:trim});
 for(const f of sides){
  const foot=add(base,[0,-.022*L,f*.276*B]);
  const joint=add(hub,[0,0,1.543*A*f]);
  const strut=[foot,add(foot,[.032*L,L*.064,-1.918*A*f]),joint];
  blade(b,strut,.821*A,paint,LACQUER,16,8,.616*A);
  thread(b,strut.map(p=>add(p,[0,0,f*.589*A])),.184*A,gold,GOLD);
  b.tube(hub,joint,.697*A,gold,GOLD,10);
  wheel(b,joint,2.169*A,k,near,mid,{cap:.237,flower:true,lantern:false});
  const pulley=add(cap,[0,0,.739*A*f]);
  b.tube(cap,pulley,.666*A,paint,IRON,11);
  wheel(b,pulley,.859*A,k,near,mid,{lantern:false,sectors:6});
  stay(k,pulley,add(joint,[0,.053*L,0]),.047,.381,true);
 }
 const length=cap[1]-head[1];
 const cable=new Forge('counterweight',k.lod);
 for(const f of sides){
  const line=t=>[0,-length*t,f*A*(.438-.293*t)];
  cable.tube(line(0),line(1),.083*A,dark,CORD,7);
  if(near)for(let j=0;j<9;j++)cable.tube(line(j/9),line((j+.309)/9),.124*A,gold,GOLD,6);
 }
 k.moving(cable,cap,{type:'scaleCable',length,s});
 k.joint(k,head,{type:'scale',s},q=>{
  const plate=(u,t)=>{
   const a=u*TAU,r=L*.066*t;
   return [Math.cos(a)*r,L*(-.102+.021*t**3),Math.sin(a)*r];
  };
  surface(q.b,mid?36:19,7,plate,gold,GOLD,{wrapU:true,stamp:FOLIO.wreath});
  for(const t of [.691,.873,1])welt(q.b,27,u=>plate(u,t),.121*A,paint,LACQUER);
  q.b.cyl(0,-.084*L,0,.061*L,.007*L,paint,LACQUER,mid?27:14);
  q.b.tube([0,0,0],[0,-1.148*A,0],.438*A,trim,LACQUER,8);
  q.b.oval(0,-.617*A,0,.673*A,.667*A,.571*A,gold,GOLD,11);
  for(let i=0;i<3;i++){
   const ankle=plate(i/3,1);
   const origin=[0,-1.017*A,0];
   q.b.tube(origin,ankle,.127*A,gold,GOLD,7);
   if(near)for(let j=0;j<13;j++){
    const c=mix(origin,ankle,(j+.5)/13);
    q.b.oval(...c,.178*A,.296*A,.157*A,0x7c411a,GOLD,7,4);
   }
   q.b.oval(...ankle,.379*A,.45*A,.357*A,gold,GOLD,9);
  }
  const tray=q.b;
  for(let j=0;j<2;j++){
   for(let i=0;i<3-j;i++){
    const x=(i-1+j*.5)*.026*L,y=(-.069+j*.019)*L;
    tray.box(x,y,0,L*.026,L*.017,L*.039,gold,GOLD);
    tray.box(x,y,0,L*.011,L*.018,L*.041,0x9b3612,IRON);
    tray.oval(x,y+.01*L,0,.294*A,.083*A,.281*A,gold,GOLD,7);
   }
  }
  const letter=new Forge('writ',k.lod);
  letter.tube([-1.87*A,0,0],[1.87*A,0,0],.481*A,k.pale,IVORY,10);
  letter.tube([-.531*A,0,0],[.531*A,0,0],.564*A,0x9f2312,LACQUER,11);
  for(const j of sides)letter.tube([j*1.71*A,0,0],[j*1.918*A,0,0],.517*A,gold,GOLD,10);
  q.moving(letter,[0,-.033*L,0],{type:'seal',s});
 });
}

export function balance(item,part,t,preview,active){
 const {p,action:a,mesh}=part,{v}=item;
 if(!active)part.start=null;
 if(preview&&active)part.start??=t;
 const age=active?(preview?(t-part.start)%(WRIT.end+.774):v.castAge||0):-1;
 const retreat=smooth((age-.011)/.591)*(1-smooth((age-3.381)/.621));
 const twist=smooth((age-.471)/1.071)*(1-smooth((age-2.427)/1.117));
 const fall=(1-smooth((age-.384)/1.443))*smooth((age+.481)/.461)+smooth((age-2.436)/1.627);
 const pay=1.236*(active?fall:1)+.427*Math.sin(t*1.661)*(1-twist);
 switch(a.type){
  case 'deadbolt':mesh.position.set(...add(p,a.travel,retreat));break;
  case 'vault':mesh.rotation.z=twist*1.779*a.f;break;
  case 'scaleCable':mesh.scale.y=1+pay/a.length;break;
  case 'scale':mesh.position.y=p[1]-pay;mesh.rotation.y=.196*Math.sin(1.33*t);break;
  case 'seal':{
   const rise=smooth((age-1.496)/.361);
   mesh.visible=age<WRIT.release;
   mesh.position.y=p[1]*(1-rise);
   mesh.scale.setScalar(1-.416*rise);
   break;
  }
 }
}
