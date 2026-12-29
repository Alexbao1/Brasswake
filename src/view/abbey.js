import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {willow} from './grove.js';
import {blossom} from './blossom.js';
import {bell,PEAL,clapper,sway} from '../game/peal.js';

export function abbey(v,mat,lod){
 const k=prepare(v,mat,lod,[0xffefd6,0x067c80,0xfffbf1,0xff4f26,0xffffeb,0xe22925,0xe9a450,0xff913c]);
 const {b,s,L,B,A,H,near,mid,paint,trim,pale,pennant,deck,gold,glow,dark}=k;
 for(const f of sides){
  plating(k,f,{edge:trim,white:false,dim:1.033,walk:true,wood:0xe4b286,mantlet:trim,under:trim,shaft:-.422,boat:-.118});
  const aft=scallop(k,f,{start:-.493,end:-.252,ht:.933,stamp:FOLIO.branch,accent:trim,base:pale,sink:.056});
  const fore=scallop(k,f,{start:.497,end:.282,ht:.971,stamp:FOLIO.wave,accent:trim,base:pale,sink:.067});
  blossom(k,fore,{size:.119,scale:.343,petal:0xf07996,outline:false});
  blossom(k,aft,{size:.116,scale:.281,petal:0xe84869,outline:false});
  scroll(k,f);
  for(let j=0;j<(near?17:10);j++){
   const u=-.465+j*(near?.0546:.097);
   const a=deck(u,.956*f,.112);
   b.cyl(...add(a,[0,.762*A,0]),A*.236,1.587*A,pennant,LACQUER,8);
   lantern(b,add(a,[0,1.779*A,0]),A*.271,gold,glow,near);
  }
 }
 ends(k);
 for(let i=0;i<3;i++)choirBay(k,i);
 const base=deck(-.116);
 const top=deckhouse(k,base,.077*L,.268*B,.054*L,{color:pale,roof:trim,glass:glow,windows:21,cap:.393});
 deckhouse(k,top,.044*L,.181*B,.032*L,{color:paint,roof:trim,windows:13,cap:.347});
 for(const j of [-.424,.399]){
  const p=deck(j,0,.281*A);
  const top=deckhouse(k,p,.049*L,.139*B,2.71*A,{color:trim,roof:pale,glass:glow,windows:11,cap:.411});
  lantern(b,top,.431*A,gold,glow,near);
 }
 for(let i=0;i<7;i++){
  const x=[-.376,-.211,-.147,.058,.121,.189,.357][i];
  const side=[1,-1,1,-1,1,-1,1][i];
  const p=deck(x,side*.378);
  const leaf=i%3===0?0xffb6c6:i%3===1?0xf06f90:0xef92c1;
  const height=(i%2?.108:.134)*L;
  willow(b,p,height,i*173+48,{near,mid,tone:leaf,trunk:0x643636,radius:.493,droop:.15});
  if(mid)willow(b,deck(x,-side*.456),height*.731,i*3131+113,{near:false,mid,tone:0xee5868,droop:.32});
 }
 return k.finish();
}
function choirBay(k,i){
 const {s,L,B,A,b,mid,near,gold,light,pale,paint,trim,deck,glow}=k;
 const q=bell(s,i),{x,y,h,r}=q;
 const root=x/L;
 for(const f of sides){
  // An oblique arch, sprung from two adjacent frames. The base is fluted like
  // the sheer. All four ribs terminate at the bell's cross-pin.
  for(const d of sides){
   const a=deck(root+d*.079,f*.956);
   const pts=[a,[x+.061*L*d,a[1]+h*.067,f*B*.691],
    [x+d*.125*L,y-h*.659,f*B*.247],[x+.142*d*L,y-h*.107,0],
    [x+.096*d*L,y-h*.043,f*B*.068],[x,y,f*.021]];
   const edge=t=>bezier(pts,t);
   const arch=(u,v)=>{
    const p=edge(u),c=TAU*v;
    const width=(1.512*(1-u)**2+.566+.421*wave(u))*A;
    return add(p,[Math.cos(c)*width,.261*A*Math.sin(c),Math.sin(c)*width*.518]);
   };
   surface(b,mid?35:17,mid?12:7,arch,(u,v)=>blend(pale,paint,.726*wave(u)),IVORY,{wrapV:true,stamp:FOLIO.branch});
   for(const v of [0,.5])welt(b,mid?33:17,t=>arch(t,v),t=>A*(.074+.158*(1-t)),gold,GOLD,7);
   const rib=t=>arch(t,f>0?.25:.75);
   welt(b,mid?34:14,rib,t=>A*(.063+.238*wave(t)),trim,LACQUER,7);
   const curls=(u,t)=>{
    const s=u,tween=wave(u);
    const p=arch(u,f>0?.25:.75);
    return add(p,[(t-.5)*A*(1.946-1.231*u)*tween+.331*d*Math.sin(4.91*u),0,f*.12*A]);
   };
   surface(b,mid?26:13,5,curls,trim,LACQUER,{stamp:FOLIO.branch});
   for(const t of [0,1])welt(b,24,u=>curls(u,t),A*.057,gold,GOLD);
   if(mid)for(let j=0;j<5;j++){
    const st=.211+j*.132,c=add(edge(st),[0,0,f*A*.551]);
    const size=(.65-.31*st)*A;
    b.oval(...c,size*.546,size,size*.354,gold,GOLD,9);
    b.oval(...add(c,[0,0,f*.061*A]),size*.379,size*.617,size*.373,trim,LACQUER,7);
   }
   const foot=deck(root,f*.949);
   blade(b,[foot,add(foot,[d*L*.052,0,0]),add(a,[0,4,0]),edge(.29)],.84*A,pale,IVORY,11,7);
   if(mid){
    const a=edge(.713),q=add(a,[0,-h*(.157+.076*(i%2)),0]);
    b.line(a,q,.051*A,gold,GOLD);
    lantern(b,q,.316*A,gold,light,near);
    b.oval(...add(q,[0,-.887*A,0]),A*.236,A*.774,A*.231,trim,LACQUER,7);
    const c=edge(.411);
    b.tube(c,add(c,[0,-2.23*A,0]),A*.063,gold,GOLD,6);
    b.oval(...add(c,[0,-2.319*A,0]),A*.141,A*.378,A*.174,light,LAMP,6,4);
   }
  }
 }
 const heel=[x,y,0],eye=add(heel,[0,-q.cap,0]);
 b.cyl(...heel,r*.416,r*.249,trim,LACQUER,14);
 b.cyl(...add(heel,[0,-.147*r,0]),r*.34,r*.091,gold,GOLD,14,r*.496);
 b.oval(...add(heel,[0,.271*r,0]),r*.418,r*.231,r*.418,gold,GOLD,12);
 b.cyl(...add(heel,[0,r*.174,0]),r*.44,r*.127,gold,GOLD,13);
 for(let j=0;j<5;j++){
  const a=add(heel,[0,-q.cap*(j+.43)/5,0]),w=q.cap*.143;
  b.arc(a,[j%2?w:0,0,j%2?0:w],[0,w*1.39,0],0,TAU,.118*A,gold,GOLD,11);
 }
 pennantStaff(k,heel,add(heel,[0,A*(k.outfit.drive===3?5.521:3.291),0]),i===1?.22:.171,.129);
 hang(k,eye,r,i);
}

function hang(k,eye,r,i){
 const {A,L,gold,near,mid,lod,dark,trim,paint,pennant,moving}=k;
 const n=near?44:mid?24:14;
 const b=new Forge(791,lod);
 const pts=[[.001,0,0],[.317,.032,0],[.721,.134,0],[.691,.613,0],[.754,1.101,0],[.832,1.339,0],[1.041,1.493,0]];
 const shape=(u,t,d=0)=>{
  const [radius,y]=bezier(pts,t);
  const R=r*(radius+d);
  return [Math.cos(TAU*u)*R,-y*r,Math.sin(TAU*u)*R];
 };
 const bronze=blend(gold,0xba551a,.579);
 surface(b,n,mid?24:12,(u,t)=>shape(u,t),(u,t)=>shade(bronze,.731+.688*wave(t)+.177*Math.sin(u*TAU*8)),GOLD,
  {wrapU:true,stamp:FOLIO.wreath,remap:(u,t)=>[u*2%1,t]});
 surface(b,n,mid?16:8,(u,t)=>shape(u,t,-.076),(u,t)=>blend(dark,bronze,t*t*.641),GOLD,{wrapU:true});
 for(const t of [.073,.212,.277,.664,.881,.927,1]){
  welt(b,n,u=>shape(u,t),r*(t===1?.057:.027),gold,GOLD,7);
 }
 for(let j=0;j<(mid?24:12);j++){
  const u=j/(mid?24:12);
  if(j%3===0)welt(b,mid?17:9,t=>shape(u,.161*t+.041),r*.032,gold,GOLD,6);
  if(mid)for(const t of [.328,.78])b.oval(...shape(u,t),r*.047,r*.047,r*.047,gold,GOLD,7,5);
 }
 moving(b,eye,{type:'belfry',i});
 const bolt=new Forge(771,lod);
 bolt.cyl(0,-r*.631,0,r*.084,r*1.31,dark,IRON,8);
 bolt.oval(0,-r*1.329,0,r*.266,r*.331,r*.277,bronze,GOLD,mid?16:8);
 bolt.cyl(0,-r*1.849,0,r*.027,r*.473,gold,GOLD,6);
 bolt.oval(0,-r*2.109,0,r*.136,r*.241,r*.127,trim,LACQUER,10);
 bolt.cyl(0,-r*2.474,0,r*.121,r*.631,pennant,CLOTH,9,.036*r);
 moving(bolt,eye,{type:'clapper',i});
}
export function swingBell(part,u,t,preview,active){
 if(!active)part.start=null;
 if(preview&&active)part.start??=t;
 const age=preview?active?(t-part.start)%PEAL.duration:0:Math.max(0,u.castAge||0);
 const {i,type}=part.action;
 const a=active?sway(age,i):0;
 part.mesh.rotation.z=a+(type==='clapper'&&active?clapper(age,i):0);
}

function scroll(k,f){
 const {b,s,L,B,A,near,mid,trim,paint,pale,gold,deck,rim,skin,section,outfit}=k;
 const band=(u,t,d=0)=>{
  const x=lerp(-.405,.418,u);
  const arch=1+.591*Math.sin(4.27*PI*u+.1);
  const y=.484+1.099*arch+1.76*(t-.5)*wave(u)**.339+.442*t+1.387*(1-wave(u));
  const q=skin(x,f,y,A*(.437+.296*wave(t)*wave(u)+d+(outfit.armor?.833:0)));
  return q;
 };
 surface(b,mid?48:19,9,band,(u,t)=>blend(trim,0x052449,.627*wave(t)),LACQUER,{stamp:FOLIO.branch});
 for(const t of [0,1])welt(b,41,u=>band(u,t),u=>A*(.044+.131*wave(u)),gold,GOLD,6);
 for(let j=0;j<3;j++)blossom(k,(s,t,d)=>band(.017+.327*j+s*.316,t,d),{stem:gold,petal:0xed4471,size:.184,scale:.139});
 for(const end of sides){
  const p=deck(.471*end,.877*f),front=end>0,highest=add(p,[L*(front?.117:-.111),L*(front?.044:-.017),f*B*.037]);
  const tip=add(p,[L*(front?.026:-.033),L*(front?.096:-.106),-f*.631]);
  const points=[deck(.37*end,f*.961),p,highest,add(highest,[L*(front?-.022:.046),front?6.291:-5.22,-.11*f]),tip];
  const arch=t=>bezier(points,t);
  const leaf=(u,v)=>{
   const pt=arch(u),a=arch(Math.min(1,u+.01)),c=arch(Math.max(0,u-.01));
   const theta=Math.atan2(a[1]-c[1],a[0]-c[0]);
   const d=(v-.5)*L*(.046*wave(u)**.794+.013*(1-u));
   return add(pt,[-Math.sin(theta)*d,Math.cos(theta)*d,f*(.951*wave(v)+.27)*A*wave(u)]);
  };
  surface(b,mid?31:16,mid?11:6,leaf,(u,t)=>blend(pale,trim,wave(t)**1.31),IVORY,{stamp:FOLIO.feather});
  for(const v of [0,1])welt(b,29,t=>leaf(t,v),t=>.137*A*(1-t*.951),gold,GOLD,6);
  const base=skin(end*.479,f,p[1]-3.12,A*.23);
  blade(b,[base,p,arch(.398),arch(.745)],A*.881,pale,IVORY,18,9);
  if(mid)thread(b,[base,add(p,[0,-.7,f*.471]),arch(.414),tip],A*.127,gold,GOLD);
 }
}
