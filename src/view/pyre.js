import {TAU,PI,clamp,lerp,smooth} from '../math.js';
import {fireSeat} from '../game/ordnance.js';
import {seaburr,fireSkiff} from './charges.js';
import {mineRoll,mineSeat,chainway,seaburrSize,pipes,trunnion,mortarBarrel,STOW} from '../game/ordnance.js';
import {Forge,add,mix,sub,unit,shade,blend,GOLD,IRON,WOOD,SAIL,LAMP,GLASS,PLANK,IVORY,LACQUER,VELLUM,BIOLUM,CORD,CABIN,SMOKED,LANTERN} from './forge.js';
import {surface,bezier,vec,bone,sun,night} from './sculpt.js';
import {welt,band,blade,thread} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {deckhouse,crownGallery,stack,deckRail,capstan,lantern,grate} from './deckwork.js';
import {pennantStaff,stay,pennon} from './sailmaker.js';
import {prepare,plating,scallop,ends,wave,sides} from './yard.js';
import {wheel,drum,goose} from './hoists.js';

const schemes={
 organ:[0x30134a,0xb2192d,0xffedd3,0xff5d26,0xffba5a,0xea1e24,0xedae52],
 mortar:[0x034650,0x0e9398,0xe3ede2,0x2debff,0x97e7d2,0xed3425,0xe4aa56],
 layer:[0x0d295d,0xe32926,0xffbc41,0x62deff,0xffeadb,0xe03419,0xe4a851],
 raft:[0x0b2c2b,0xb71817,0xffd563,0xff7c2d,0xe0120c,0xfc351d,0xe89e41]
};
export function pyre(v,mat,lod){
 const k=prepare(v,mat,lod,schemes[v.frame]);
 if(v.frame==='organ')organ(k);
 if(v.frame==='mortar')mortar(k);
 if(v.frame==='layer')layer(k);
 if(v.frame==='raft')dragon(k);
 return k.finish();
}

function organ(k){
 const {b,L,H,B,s,A,near,mid,dark,paint,pale,gold,glow,light,trim,deck,skin,section,outfit}=k;
 ends(k);
 for(const f of sides){
  plating(k,f,{walk:false,white:false,gunmetal:gold,main:paint,edge:trim,mantlet:paint});
  scallop(k,f,{start:.492,end:.17,sink:.011,ht:.951,accent:trim,base:paint,rake:2.496,stamp:FOLIO.branch});
  scallop(k,f,{start:-.485,end:-.196,sink:.014,ht:.886,accent:trim,base:paint,rake:2.414,stamp:FOLIO.wave});
  // Each hood arches over the bronze gun trunnions and returns to the
  // lower edge of the next one, like overlapping scales on a pine cone.
  for(let j=0;j<5;j++){
   const x=k.guns[j].station;
   const cap=(u,t)=>{
    const v=x+.063*(2*u-1);
    const bottom=lerp(.093,.912,wave(u)**.497);
    return section(v,f,lerp(bottom,1,t),A*(.184+.342*u+.593*wave(u)*wave(t)));
   };
   surface(b,mid?22:10,8,cap,(u,t)=>blend(paint,trim,.436*t+.181*wave(u)),LACQUER,{stamp:FOLIO.storm});
   welt(b,mid?25:13,t=>cap(t,0),.143*A,gold,GOLD,6);
   if(mid)welt(b,22,t=>cap(t,.127),.064*A,gold,GOLD,5);
  }
  for(const [x,r] of [[.313,.043],[-.418,.042]]){
   const base=deck(x,.642*f,.739*A);
   const dome=deckhouse(k,base,L*r,B*.19,L*.041,{windows:9,roof:paint,glassRoof:true,cap:.37});
   lantern(b,add(dome,[0,.391*A,0]),.346*A,gold,glow,near);
  }
 }
 const engine=deckhouse(k,deck(-.053),.324*L,.392*B,L*.062,{windows:36,cap:.284,roof:trim});
 // The organist's glazed aisle is the only break in the two wind chests.
 const nave=deckhouse(k,deck(-.049,0,.059*L),L*.051,B*.474,L*.087,{glassRoof:true,roof:0xa82a2c,windows:13,cap:.582});
 b.cyl(...nave,A*.421,A*.954,gold,GOLD,9);
 lantern(b,add(nave,[0,.852*A,0]),.388*A,gold,sun,near);
 for(const f of sides)chest(k,f);
 for(let i=0;i<12;i++)flue(k,i);
 const p=deck(-.417);
 const aft=crownGallery(k,add(p,[0,.018*L,0]),L*.073,B*.371,L*.044,2);
 const mast=add(aft,[-.009*L,.168*L,0]);
 pennantStaff(k,aft,mast,.197);
 const prop=add(mast,[0,-.066*L,0]);
 pennon(k,prop,.151*L,.021*L,k.pennant);
 const watch=deckhouse(k,deck(.347,0,L*.029),L*.062,B*.303,L*.056,{windows:16,cap:.516,roof:trim});
 for(const f of sides){
  const foot=deck(.323,f*.83);
  const tip=deck(.436,.631*f);
  const crest=[foot,add(foot,[.011*L,.073*L,0]),tip];
  const rim=[foot,add(foot,[.011*L,.053*L,0]),tip];
  goose(k,null,crest,rim,{depth:A*.343,painted:trim,base:paint});
  stay(k,mast,deck(-.45,.911*f),.031,.134);
 }
 capstan(b,deck(.416),.814*A,near,gold);
}
function chest(k,bank){
 const {b,L,H,B,s,A,near,mid,dark,paint,pale,gold,glow,light,trim,deck,skin,section,outfit}=k;
 const axis=bank*.177*B;
 const q=(x,h,z=0)=>[L*(x*bank-.049),H+L*h,z];
 const back=[q(.054,.129),q(.143,.127),q(.263,.173),q(.322,.331)];
 const low=[q(.046,.059),q(.141,.085),q(.244,.048),q(.302,.106)];
 for(const f of sides){
  const rim=(u,t,extra=0)=>{
   const x=mix(bezier(low,u),bezier(back,u),t);
   const z=lerp(B*f*(.449+.023*wave(u)),axis+f*B*(.157+.048*wave(u)),t**1.783);
   return add(x,[0,0,z+f*A*(.472*wave(t)+extra)]);
  };
  const n=mid?29:14,m=mid?17:8;
  surface(b,n,m,rim,(u,t)=>shade(blend(paint,trim,.168+.839*wave(t)),.68+.447*wave(u)),LACQUER,
   {stamp:k.motif||FOLIO.branch,remap:(u,t)=>[1-u,1-t]});
  for(const v of [0,.93,1])welt(b,n,u=>rim(u,v,.072),v===.93?.064*A:.179*A,gold,GOLD,7);
  for(const v of [0,1]){
   const edge=t=>rim(v,t);
   welt(b,m,edge,t=>A*(.16+.083*wave(t)),gold,GOLD,6);
   if(v===1)lantern(b,edge(1),.417*A,gold,light,near);
  }
  // The mouths of the reed valves sit in the curve of this ivory cheek.
  const petal=(u,t)=>{
   const off=.018+.945*u;
   const q=lerp(.032,.614*wave(u)**.756+.071,t);
   return rim(off,q,.114+.121*wave(t));
  };
  surface(b,n,m,petal,(u,t)=>blend(pale,trim,.173+.52*(1-t)),IVORY,{stamp:FOLIO.branch});
  welt(b,n,u=>petal(u,1),.098*A,gold,GOLD,6);
  const column=(u,t)=>{
   const a=rim(u,.013),p=deck(a[0]/L,.874*f,.167);
   return mix(p,a,t);
  };
  surface(b,n,6,column,(u,t)=>blend(0x29142e,0xf56b15,.118+.549*wave(t)+.178*Math.sin(u*TAU*9)),CABIN);
  for(let j=0;j<=7;j++){
   const a=column(j/7,0),q=column(j/7,1);
   b.tube(a,q,.173*A,gold,GOLD,6,.127*A);
   if(j<7&&mid){
    const crown=u=>column((j+u)/7,.519+.279*wave(u));
    welt(b,9,crown,.077*A,gold,GOLD,5);
    const p=column((j+.5)/7,.551);
    b.line(column((j+.5)/7,0),column((j+.5)/7,1),.051*A,dark,IRON);
    if(near)lantern(b,add(p,[0,0,.143*f]),.207*A,gold,glow,near);
   }
  }
  deckRail(b,u=>deck(rim(u,0)[0]/L,.994*f),.253*L,gold,dark,near,.651*A,10);
 }
 const joiner=(u,t)=>{
  const a=bezier(low,1);
  const start=deck(a[0]/L,.874*(2*u-1),.041);
  const top=add(a,[A*1.191*wave(u)*bank,0,.449*B*(2*u-1)]);
  return add(mix(start,top,t),[A*.527*wave(u)*wave(t)*bank,0,0]);
 };
 surface(b,18,9,joiner,(u,t)=>blend(dark,0xec7014,.167+.552*wave(t)),CABIN);
 for(const t of [0,.133,.917,1])welt(b,17,u=>joiner(u,t),A*.112,gold,GOLD,6);
 for(let j=0;j<9;j++){
  const v=j/8;
  welt(b,13,t=>joiner(v,t),.123*A,gold,GOLD,6);
  if(j<8&&mid)welt(b,11,t=>joiner(v+t/8,.457+.291*wave(t)),.097*A,dark,LACQUER,5);
 }
 const end=(u,t)=>{
  const p=mix(bezier(low,1),bezier(back,1),t);
  const z=lerp(.449*B*(2*u-1),axis+.157*B*(2*u-1),t**1.783)+A*(2*u-1)*.472*wave(t);
  return add(p,[A*1.191*wave(u)*bank,0,z]);
 };
 surface(b,18,mid?23:10,end,(u,t)=>blend(paint,trim,.611*wave(u)*wave(t)),LACQUER,{stamp:FOLIO.feather});
 for(const u of [.046,.491,.94])welt(b,21,t=>end(u,t),.149*A,gold,GOLD,6);
 const rail=u=>end(u,1);
 welt(b,19,rail,.169*A,gold,GOLD,6);
}
function flue(k,i){
 const {b,A,L,s,lod,paint,trim,glow,light,gold,pale,dark,near,mid,moving}=k;
 const {t,bank,foot,mouth,radius:r}=pipes(s,i);
 const d=unit(sub(mouth,foot));
 const h=Math.hypot(...sub(mouth,foot));
 const shaft=new Forge('flue'+i,lod);
 const pivot=v=>vec(d,h*v);
 const n=near?21:mid?14:8;
 shaft.tube(pivot(0),pivot(.947),1.218*r,gold,GOLD,n,r);
 for(const u of [.294,.564,.761]){
  const q=pivot(u),top=pivot(u+.087);
  shaft.tube(q,top,r*(1.331-.234*u),paint,LACQUER,n);
  for(const v of [u,u+.079])shaft.tube(pivot(v),pivot(v+.011),r*(1.389-.234*u),gold,GOLD,n);
 }
 const p=(u,t)=>{
  const a=TAU*u,x=r*(1+.294*t**2)*(1+.074*Math.sin(6*a));
  return add(pivot(.911+.089*t),[x*Math.cos(a),-x*Math.cos(a)*d[0],x*Math.sin(a)]);
 };
 surface(shaft,n,5,p,(u,t)=>shade(gold,.849+.182*wave(t)),GOLD,{wrapU:true});
 welt(shaft,n,u=>p(u,1),.161*r,gold,GOLD,6);
 shaft.tube(pivot(.865),pivot(.966),.944*r,dark,IRON,n);
 shaft.tube(pivot(.973),pivot(.991),r*1.074,0x160923,IRON,n);
 shaft.tube(pivot(.988),pivot(.9915),r*.751,0x300910,SMOKED,n);
 const action={type:'organ',index:i,h:A*.819,cool:s.trait.cool};
 moving(shaft,foot,action);
 const fire=new Forge('flame',lod);
 fire.oval(...pivot(.999),r*.914,A*2.113,r*.92,0xff6826,LAMP,n,7);
 moving(fire,foot,{...action,flare:true}).visible=false;
}


function mortar(k){
 const {b,L,B,A,s,H,deck,skin,section,near,mid,gold,pale,glow,light,paint,trim,dark,outfit}=k;
 ends(k,{seal:FOLIO.sun});
 const datum=trunnion(s);
 const heel=[datum[0],H+.862*A,0];
 // Flooded well below the trunnions. Its inner annulus and the outer pressure
 // skin have the same centre line as the gunnery solution.
 const n=near?61:mid?39:25;
 const well=(u,t,o=0)=>{
  const r=L*(.094+.019*(1-t)**2-.006*wave(t))+o;
  return add(heel,[Math.cos(TAU*u)*r,L*(.041*t-.025),Math.sin(TAU*u)*r]);
 };
 surface(b,n,9,well,(u,t)=>blend(dark,trim,.173+.612*wave(t)),LACQUER,{wrapU:true,stamp:FOLIO.scales});
 for(const t of [.269,.72,.886,1])welt(b,n,u=>well(u,t,.067*A),.181*A,gold,GOLD,6);
 for(let j=0;j<19;j++){
  const trace=u=>well(j/19,.203+.653*u,.121*A);
  welt(b,12,trace,.101*A,gold,GOLD,6);
  if(mid)b.oval(...well((j+.5)/19,.591,.039*A),.221*A,.225*A,.224*A,light,SMOKED,7,5);
 }
 b.cyl(datum[0],well(0,1)[1],0,.093*L,A*.164,dark,IRON,n);
 for(const f of sides){
  plating(k,f,{white:false,under:paint,main:paint,mantlet:trim,edge:trim,gunmetal:gold,walk:true,rail:.768});
  scallop(k,f,{start:-.489,end:-.203,ht:.833,sink:.002,accent:paint,base:trim,stamp:FOLIO.wave,rake:2.319});
  scallop(k,f,{start:.486,end:.241,ht:.914,sink:.006,accent:trim,base:paint,stamp:FOLIO.wings,rake:2.469});
  const plate=(u,t,q=.244)=>{
   const x=lerp(-.411,.409,u);
   const c=wave(u),j=.23+.057*Math.cos(u*5*PI);
   return section(x,f,1-j*(1-t),A*(q+.422*c+.586*c*wave(t)));
  };
  surface(b,mid?46:21,12,plate,(u,t)=>blend(0x195167,trim,.479+.517*wave(t)),LACQUER,{stamp:k.motif||FOLIO.scales});
  for(const t of [0,1])welt(b,mid?41:17,u=>plate(u,t),u=>A*(.131+.056*wave(u)),gold,GOLD,6);
  for(let i=0;i<12;i++)welt(b,12,t=>plate((i+.5)/12+.063*t*(1-i/12),t,.276),.089*A,gold,GOLD,5);
  // Vent nozzles are fitted halfway between the lower battery's ports.
  for(const x of [-.223,-.076,.067,.212]){
   const port=section(x,f,.637,A*.381);
   const q=add(port,[0,-.911*A,1.073*A*f]);
   const tube=[port,add(port,[0,.39*A,1.242*A*f]),q];
   const hood=add(port,[0,1.589*A,1.276*A*f]);
   welt(b,11,t=>bezier(tube,t),t=>A*(1.107+.363*t**2),dark,IRON,12);
   const edge=[port,hood,add(q,[0,.026*A,.723*A*f])];
   const upper=(t,v)=>add(mix(bezier(tube,v),bezier(edge,v),wave(t)),
    [A*(2*t-1)*(1.913-.521*v),.88*A,1.013*A*f]);
   surface(b,mid?17:9,9,upper,(t,u)=>blend(trim,gold,.26*wave(u)+.43*wave(t)),LACQUER,{stamp:FOLIO.branch});
   welt(b,16,t=>upper(t,1),.143*A,gold,GOLD,6);
   const back=section(x,f,.996,1.038*A);
   const face=(t,u)=>{
    const ca=wave(t),x2=x+(2*t-1)*.039;
    const crest=section(x2,f,.907+.093*ca,A*(.31+.91*ca));
    return add(mix(crest,upper(t,1),u),[.221*(t-.5),.212*ca*wave(u),A*f*wave(u)*(.247+.524*ca)]);
   };
   surface(b,mid?19:11,9,face,(u,t)=>blend(paint,trim,.228+.518*wave(t)),LACQUER,{stamp:FOLIO.wings});
   for(const v of [0,.291,1])welt(b,17,t=>face(t,v),.113*A,gold,GOLD,6);
   for(const d of sides){
    const eye=face(.5+d*.213,.532);
    b.oval(...eye,.269*A,.234*A,.227*A,gold,LACQUER,8,6);
    b.oval(...add(eye,[0,.047,A*f*.197]),.091*A,.072*A,.127*A,glow,LAMP,8,5);
    const p0=section(x+.058*d,f,1,.669*A);
    const ribbon=[face(.5+d*.347,.714),add(eye,[d*A*1.216,1,A*f*.709]),add(p0,[.541*d,.027*L,0]),p0];
    blade(b,ribbon,.231*A,gold,GOLD,13,6,.073*A);
   }
   const yoke=face(.5,0);
   const over=add(yoke,[0,1.277*A,-1.151*f*A]);
   // Pipes follow the curved edge of the well, with a cross-feed at
   // the two nearest inlets. No stand-alone deck furniture under the race.
   const station=clamp(x-.108,-.147,.147);
   const groove=add(deck(x,.762*f),[0,.883*A,0]);
   const circle=Math.atan2(f*.087,station)/TAU;
   const head=well(circle,.674);
   const halfway=mix(groove,head,.5);
   const tubeLine=[yoke,over,groove,add(halfway,[0,.137,-.313*f]),head];
   const p0=u=>bezier(tubeLine,u);
   welt(b,mid?24:12,p0,A*.412,paint,LACQUER,10);
   for(const t of [.163,.317,.729,.961]){
    b.tube(p0(t-.021),p0(t+.021),.476*A,gold,GOLD,11);
   }
   k.vents.push(q);
   const end=unit(sub(q,tube[1]));
   b.tube(add(q,end,-.248*A),add(q,end,.139*A),1.273*A,gold,GOLD,14,1.312*A);
   b.tube(add(q,end,.126*A),add(q,end,.151*A),1.237*A,dark,IRON,14);
   if(near)for(let i=0;i<4;i++){
    const start=upper(i/4,.914),end=add(start,[0,-.721*A,-.097*f]);
    b.tube(start,end,.137*A,gold,GOLD,6,.014*A);
   }
  }
  const lip=scallop(k,f,{start:.459,end:.187,ht:.853,sink:.014,base:trim,accent:paint,rake:2.772,flare:1.184,stamp:FOLIO.wave});
  const base=deck(.271,f*.912),nose=deck(.499,.711*f);
  const crown=[base,add(base,[.043*L,.119*L,.016*B*f]),add(nose,[-.071*L,.015*L,.216*B*f]),nose];
  const rim=[base,add(base,[.024*L,.073*L,.021*B*f]),nose];
  goose(k,null,crown,rim,{depth:A*.826,painted:trim,base:paint,stamp:FOLIO.ginkgo});
  const jaw=(u,t)=>mix(deck(lerp(.271,.499,u),f*.906),bezier(rim,u),t);
  surface(b,22,8,jaw,paint,LACQUER,{stamp:FOLIO.scales});
  for(let i=0;i<5;i++){
   const x=(i+.45)/5;
   const pts=[deck(lerp(.327,.491,x),f*.851),bezier(rim,x)];
   b.tube(pts[0],pts[1],.139*A,gold,GOLD,6);
  }
 }
 const crown=deckhouse(k,deck(-.229,0,L*.023),L*.162,B*.449,L*.072,{roof:trim,cap:.357,windows:24,skirt:1.111});
 const base=add(crown,[.016*L,-L*.012,0]);
 const top=deckhouse(k,base,L*.089,L*.067,L*.076,{roof:0x2a859c,glassRoof:true,cap:.481,glass:0x14688a,windows:16});
 const pilot=crownGallery(k,add(top,[0,-.012*L,0]),.043*L,.041*L,.028*L,1);
 const mast=add(pilot,[0,.113*L,0]);
 pennantStaff(k,pilot,mast,.243);
 const aft=crownGallery(k,deck(-.411,0,.046*L),.076*L,.16*B,L*.034,2);
 const small=add(aft,[-.018*L,.066*L,0]);
 pennantStaff(k,aft,small,.139);
 stay(k,small,mast,.034,.651);
 // Sight with two independently moving hands outside the glazed cylinder.
 for(const f of sides){
  const p=add(base,[0,.029*L,f*.064*L]),r=L*.041;
  const dial=t=>add(p,[r*Math.cos(t),r*Math.sin(t),0]);
  welt(b,mid?37:19,t=>dial(t*TAU),.178*A,gold,GOLD,7);
  if(mid)for(let j=0;j<24;j++){
   const end=dial(j*TAU/24);
   b.tube(mix(p,end,j%3?.903:.827),end,.063*A,gold,GOLD,5);
  }
  const hand=new Forge(377,k.lod);
  hand.tube([-.614*r,0,0],[r*.974,0,0],A*.196,gold,GOLD,8,.052*A);
  hand.oval(0,0,0,r*.126,r*.126,r*.117,sun,LAMP,8,5);
  k.moving(hand,p,{type:'turn',speed:.312*f,axis:'z'});
  const funnel=deck(-.359,.571*f,L*.056);
  stack(k,funnel,L*.078,L*.018,.084,{color:paint});
 }
 for(const f of sides){
  capstan(b,deck(.409,.367*f),A*.829,near,gold);
  const p=[L*.19,H+.561*A,f*B*.468];
  const base=deck(.28,f*.841,.337);
  const to=[p,add(p,[.068*L,.044*L,0]),base];
  const bottom=[p,add(p,[.061*L,.018*L,0]),base];
  goose(k,null,to,bottom,{depth:.916*A,base:paint,stamp:FOLIO.wings});
 }
 grate(b,deck(.341),.076*L,.124*B,gold,near);
 k.joint(k,datum,{type:'mortarYaw',s},d=>{
  const foot=t=>[0,-L*t,0];
  d.b.tube(foot(.119),foot(.056),L*.079,0x304149,IRON,mid?36:16);
  d.b.tube(foot(.083),foot(.043),L*.082,paint,LACQUER,mid?37:16);
  for(const t of [.112,.092,.073,.049])d.b.tube(foot(t),foot(t-.005),L*.085,gold,GOLD,mid?29:17);
  sextant({...d,L:L*.664,A:A*.747});
  const cradle=k.joint(d,[0,0,0],{type:'mortarTilt'},q=>{
   k.joint(q,[0,0,0],{type:'mortarSlide',travel:.027*L},mortarTube);
   const {b}=q;
   for(const f of sides){
    const z=L*.084*f;
    const collar=[0,0,z];
    const pointer=[L*.008,L*.113,z];
    b.tube(collar,pointer,.394*A,gold,GOLD,8,.139*A);
    b.tube(add(pointer,[0,0,-.022*L*f]),pointer,.243*A,gold,GOLD,6);
    b.oval(...pointer,.471*A,.475*A,.443*A,light,LAMP,9,5);
    b.tube([0,0,0],collar,.029*L,dark,IRON,15);
    wheel(b,collar,L*.038,k,near,mid,{sectors:9,cap:.226,geared:mid});
   }
  });
  cradle.rotation.z=STOW;
 });
}
function sextant(k){
 const {b,L,B,s,A,near,mid,gold,pale,dark,paint,trim,glow,light}=k;
 b.cyl(0,-L*.059,0,L*.124,L*.028,0x252036,IRON,mid?36:17);
 b.cyl(0,-L*.047,0,L*.127,L*.012,paint,LACQUER,mid?39:19);
 for(const h of [-.053,-.042]){
  b.arc([0,h*L,0],[L*.129,0,0],[0,0,L*.129],0,TAU,A*.163,gold,GOLD,mid?43:19,7);
 }
 for(let j=0;j<18;j++){
  const q=[Math.cos(TAU*j/18)*L*.117,-L*.043,Math.sin(TAU*j/18)*L*.117];
  b.cyl(...q,.237*A,.739*A,gold,GOLD,8,.126*A);
 }
 const r=.172*L;
 for(const f of sides){
  const q=(a,w=1,z=0)=>[Math.cos(a)*r*w,Math.sin(a)*r*w,f*(L*.104+z)];
  const leg=(u,t,d)=>{
   const pts=[q(.11*PI,.291),[.062*L,-.066*L,f*.061*L],[-.092*L,-.065*L,.069*L*f],q(.911*PI,.326)];
   const x=bezier(pts,u);
   const center=mix([0,.044*L,L*.104*f],x,t);
   return add(center,[0,0,d*.602*A]);
  };
  for(const d of sides)surface(b,19,8,(u,t)=>leg(u,t,d),paint,LACQUER,{stamp:FOLIO.feather});
  for(const t of [0,1])welt(b,21,v=>leg(v,1,t*2-1),.193*A,gold,GOLD,7);
  const arc=(u,w=1,d=0)=>q(lerp(PI*.541,PI*1.116,u),w,d);
  const n=mid?46:17;
  const size=.744*A;
  for(const d of sides){
   surface(b,n,6,(u,t)=>arc(u,.884+.169*t,d*size),d===f?0xd8a951:paint,d===f?GOLD:LACQUER,{stamp:FOLIO.branch});
   for(const w of [.884,1.053])welt(b,n,t=>arc(t,w,d*size),.159*A,gold,GOLD,7);
   if(mid)for(const i of [0,.2,.413,.717,.956,1]){
    const p=arc(i,.968,d*size);
    b.oval(...p,.247*A,.247*A,.317*A,gold,GOLD,9,5);
   }
  }
  for(const u of [0,1])surface(b,7,4,(t,v)=>arc(u,.884+.169*t,size*(2*v-1)),gold,GOLD);
  for(const w of [.884,1.053])surface(b,n,5,(u,t)=>arc(u,w,size*(t*2-1)),trim,LACQUER);
  for(let j=0;j<=42;j++){
   if(!mid&&j%4)continue;
   const start=arc(j/42,j%5?.956:.909,f*(size+.063));
   const end=arc(j/42,1.043,f*(size+.063));
   b.tube(start,end,A*(j%5?.049:.104),dark,IRON,6);
  }
  for(const u of [.009,.653,.929]){
   const tip=arc(u,.916,.087*f);
   b.tube([0,0,.104*L*f],tip,.236*A,gold,GOLD,6,.131*A);
  }
  const foot=arc(.983,.918,0);
  const prop=[foot,[-.142*L,-.088*L,.072*L*f],[-.073*L,-.047*L,.047*L*f]];
  blade(b,prop,1.019*A,paint,LACQUER,14,8,.574*A);
  wheel(b,arc(.021,.972,f*size),.862*A,k,near,mid,{lantern:true,geared:false,sectors:7});
 }
}
function mortarTube(k){
 const {b,A,s,L,paint,trim,gold,dark,pale,near,mid}=k;
 const h=mortarBarrel(s),r=L*.0471;
 const n=near?57:mid?38:19;
 const barrel=(u,t,q=0)=>{
  const a=t*TAU;
  const radius=r*(.912+.116*Math.cos(u*TAU)+.153*wave(u)**.451+.034*Math.cos(a*11))+q;
  return [u*h,radius*Math.cos(a),radius*Math.sin(a)];
 };
 b.oval(0,0,0,.047*L,r*.94,r*.94,paint,LACQUER,mid?29:14,13);
 surface(b,31,n,barrel,(u,t)=>shade(blend(paint,trim,.34+.51*u),.811+.189*Math.cos(t*17*TAU)),
  LACQUER,{wrapV:true,stamp:k.motif||FOLIO.scales});
 for(const u of [.073,.131,.219,.266,.788,.87,.963])welt(b,n,t=>barrel(u,t,.137*A),A*(u===.266?.327:.151),gold,GOLD,7);
 for(let j=0;j<10;j++){
  const petal=(u,t)=>barrel(.281+.554*u,(j+.5+(t-.5)*wave(u)**.592)/10,.028*r+.044*r*wave(t)*wave(u));
  surface(b,21,mid?10:5,petal,(u,t)=>blend(paint,trim,.228+.753*wave(t)),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,21,u=>petal(u,t),u=>A*(.062+.082*wave(u)),gold,GOLD,6);
 }
 const point=(u,t,w=1)=>[h*u,r*w*Math.cos(t*TAU),r*w*Math.sin(t*TAU)];
 const lip=(t,u)=>point(.877+.126*u,t,1.028+.121*smooth(u)+.036*wave(u));
 surface(b,n,8,lip,(t,u)=>shade(gold,.638+.426*wave(u)),GOLD,{wrapU:true});
 welt(b,n,t=>lip(t,1),.288*A,gold,GOLD,7);
 const top=(t,u)=>mix(lip(t,1),point(1,t,.722),u);
 surface(b,n,7,top,(t,u)=>shade(gold,.617+.42*wave(u)),GOLD,{wrapU:true});
 const bore=(u,t)=>point(.394+.606*u,t,.722);
 surface(b,mid?21:9,n,bore,(u,t)=>blend(0x110b19,0x322333,.739*u),IRON,{wrapV:true});
 b.tube([.266*h,0,0],[.433*h,0,0],r*.751,0x100815,SMOKED,n);
 for(const v of [.37,.779,.98])welt(b,n,t=>bore(v,t),A*.213,dark,IRON,6);
 for(let j=0;j<24;j++)b.oval(...top(j/24,.356),.116*A,.167*A,.17*A,j%3?0xa27641:gold,GOLD,7,5);
}


function layer(k){
 const {b,L,H,B,s,A,deck,section,skin,near,mid,gold,light,pale,paint,dark,trim,canvas,outfit}=k;
 ends(k);
 for(const f of sides){
  plating(k,f,{main:paint,edge:pale,gunmetal:gold,mantlet:paint,walk:[.011,.471],boat:.016});
  scallop(k,f,{start:.483,end:.193,sink:.009,rake:2.513,ht:.922,base:paint,accent:pale,stamp:FOLIO.wave});
  scallop(k,f,{start:-.491,end:-.154,sink:.036,rake:2.09,ht:.911,base:trim,accent:paint,stamp:FOLIO.branch});
  const quill=(u,t)=>{
   const x=lerp(-.366,.389,u);
   const q=.014+.119*wave(u);
   return section(x,f,.916+(t-.5)*q,A*(.24+.673*wave(u)+.394*wave(t)*wave(u)));
  };
  surface(b,mid?38:17,8,quill,(u,t)=>shade(trim,.768+.36*wave(u)),LACQUER);
  for(const t of [0,1])welt(b,mid?38:17,u=>quill(u,t),.113*A,gold,GOLD,6);
  const roller=deck(-.129,f*.867,.054*L);
  const width=L*.033;
  b.tube([roller[0],roller[1],0],roller,width*.514,dark,IRON,mid?19:9);
  const axle=add(roller,[0,0,A*.249*f]);
  const cog=new Forge(24,k.lod);
  wheel(cog,[0,0,0],width,k,near,mid,{geared:true,sectors:9,cap:.287,flower:true});
  k.moving(cog,axle,{type:'turn',axis:'z',speed:-.461});
  const brace=[deck(-.152,.713*f),deck(-.134,.76*f,L*.046),roller];
  blade(b,brace,.519*A,paint,LACQUER,17,8,.311*A);
  const elbow=deck(.311,f*.711);
  const tip=deck(.487,.901*f);
  const arch=[elbow,add(elbow,[.056*L,.079*L,0]),tip];
  const sole=[elbow,add(elbow,[.069*L,.047*L,0]),tip];
  goose(k,null,arch,sole,{base:trim,painted:paint,depth:A*.524});
  const fair=(u,t)=>mix(deck(lerp(.311,.487,u),.84*f),bezier(sole,u),t);
  surface(b,19,6,fair,0x631c22,SMOKED);
  for(let i=1;i<8;i++){
   const u=i/8;
   b.tube(fair(u,.031),fair(u,.981),.077*A,gold,GOLD,6);
  }
 }
 const nose=deckhouse(k,deck(.217),.166*L,.428*B,.081*L,{roof:0x5083a1,glassRoof:true,cap:.717,windows:19});
 const helm=crownGallery(k,deck(.019,0,L*.031),.123*L,B*.481,L*.071,2);
 const flag=add(helm,[-.021*L,.142*L,0]);
 pennantStaff(k,helm,flag,.21);
 for(const f of sides){
  const funnel=deck(-.081,.352*f,L*.021);
  const lip=stack(k,funnel,L*.15,L*.019,.042,{color:paint});
  stay(k,flag,lip,.064,.339);
  shellFin(k,f);
 }
 for(const f of [-1,0,1])mineslide(k,f);
 // A sprung return housing sits between the two uptake ducts. The crown
 // shades the input wheel and turns into the aft wall of the wheelhouse.
 const key=deck(-.106,0,L*.049);
 const hub=(t,u)=>{
  const a=TAU*t,d=.91+.21*wave(u)-.28*u*u;
  return add(key,[L*(.05*d*Math.cos(a)+u*u*.023),L*.067*u,.041*L*d*Math.sin(a)]);
 };
 surface(b,mid?37:16,11,hub,(t,u)=>blend(paint,0x2875a9,.82*wave(u)),LACQUER,{wrapU:true,stamp:FOLIO.wave});
 for(const u of [.084,.179,.832,.956])welt(b,mid?36:17,t=>hub(t,u),.127*A,gold,GOLD,6);
 for(let j=0;j<12;j++)welt(b,13,u=>hub(j/12,u),.079*A,gold,GOLD,5);
 b.oval(...add(key,[L*.023,L*.065,0]),L*.035,.019*L,.029*L,paint,LACQUER,mid?19:10,8);
 const axle=hub(.5,.439);
 b.tube(axle,add(axle,[-.81*A,0,0]),1.033*A,gold,GOLD,mid?17:8,.86*A);
 b.oval(...add(axle,[-.796*A,0,0]),.299*A,.696*A,.697*A,light,BIOLUM,11,7);
 for(const f of sides){
  const rail=t=>deck(-.294-.176*t,f*.971,.331*A);
  const outer=t=>add(rail(t),[-.199*A,A*(.287+1.366*wave(t)),.517*A*f*wave(t)]);
  surface(b,17,5,(u,v)=>mix(rail(u),outer(u),v),trim,LACQUER,{stamp:FOLIO.wings});
  welt(b,13,outer,.157*A,gold,GOLD);
 }
}
function shellFin(k,f){
 const {L,b,A,B,H,mid,near,deck,trim,light,dark,pale,paint,gold,canvas,outfit}=k;
 const scale=outfit.drive===3?1.111:1;
 const point=(x,y,z)=>[x*L,H+L*y*scale,z*B*f];
 const eye=point(.229,.104,.427);
 // A nacre hood pivots around the spiral lying on the window sill.
 const peak=point(-.099,.16,.501);
 const crest=[point(.286,.074,.251),point(.256,.223,.184),point(.079,.263,.214),peak];
 const sole=[point(.286,.074,.251),point(.192,.054,.459),point(.177,.063,.523),peak];
 const upper=(u,t,q=0)=>add(mix(bezier(crest,u),bezier(sole,u),t),
    [0,.221*wave(u),f*(q+B*wave(u)*wave(t)*.149)]);
 surface(b,mid?38:19,17,upper,(u,t)=>blend(0xa698d1,canvas,.36+.46*wave(u)),IVORY,{stamp:k.motif||FOLIO.branch});
 for(const t of [0,.129,.837,1])welt(b,mid?37:19,u=>upper(u,t),u=>A*(.079+.142*wave(u)),gold,GOLD,7);
 for(let j=0;j<7;j++){
  const x=.143*j;
  const q=t=>upper(x+.153*Math.sin(t*PI)*(1-x),t,.061);
  welt(b,17,q,t=>A*(.081+.112*wave(t)),gold,GOLD,6);
 }
 const center=add(eye,[0,.001*L,0]);
 const spiral=(t,h=0)=>{
  const r=L*.032*(.132+t**1.32*1.793),a=PI*(3.69*t+.833);
  return add(center,[r*Math.cos(a),r*Math.sin(a),B*f*(.101-.118*t*t)+h*f]);
 };
 const coiled=(u,t)=>{
  const core=spiral(u),a=PI*(3.69*u+.833);
  const height=L*(.003+.033*u**1.127),w=height*(t-.5)*2;
  return add(core,[w*Math.cos(a),w*Math.sin(a),f*(height*.169*wave(t)-B*.031*(1-wave(t)))]);
 };
 surface(b,near?73:mid?41:19,9,coiled,(u,t)=>shade(blend(0x167184,canvas,.394+.536*wave(t)),.47+.6*wave(t)),IVORY);
 for(const t of [0,.079,.963])welt(b,near?63:mid?41:16,u=>coiled(u,t),u=>A*(.058+.144*u),t>0?gold:paint,t>0?GOLD:LACQUER,6);
 const recede=(u,t)=>{
  const a=coiled(1,t),end=upper(.733,t*.621);
  const q=add(a,[-L*.066,L*.04*t,-B*.044*f]);
  return bezier([a,q,add(end,[.023*L,.017*L,0]),end],u);
 };
 surface(b,mid?23:11,9,recede,(u,t)=>blend(canvas,0x9fa8e6,.368*wave(u)),IVORY,{stamp:FOLIO.feather});
 for(const t of [0,.953,1])welt(b,mid?21:9,u=>recede(u,t),u=>A*(.137-.091*u),gold,GOLD,6);
 const axis=spiral(0);
 const pivot=add(axis,[0,0,.134*f*A]);
 b.tube(add(center,[0,0,-.227*B*f]),pivot,.947*A,gold,GOLD,11,.681*A);
 b.oval(...pivot,.524*A,.524*A,.436*A,light,BIOLUM,9,6);
 const wing=[upper(.98,.381),upper(.827,.116,.422),upper(.569,.177,.596),spiral(.889)];
 const lower=[upper(.98,.376),upper(.749,.639,.622),spiral(.889)];
 goose(k,null,wing,lower,{painted:trim,base:paint,depth:A*.111,stamp:FOLIO.wings});
 for(let j=0;j<3;j++){
  const p=spiral(.319+j*.294);
  const start=upper(.089+j*.097,.711,.062);
  const ribbon=[p,add(start,[0,A*.976,1.251*f]),upper(.713+j*.084,.774)];
  blade(b,ribbon,A*.176,gold,GOLD,21,6,.02*A);
 }
 // The side brace is the hinge, sitting above the last row of gunports.
 const bar=[deck(.279,.831*f),point(.206,.101,.572),point(.034,.05,.642),point(-.099,.159,.501)];
 blade(b,bar,.353*A,gold,GOLD,23,7,.117*A);
 for(let j=0;j<4;j++)b.tube(deck(.014+j*.056,.848*f),bezier(bar,.797-j*.168),.139*A,gold,GOLD,7);
}
function mineslide(k,f){
 const {s,L,A,B,H,b,mid,near,gold,trim,paint,pale,dark,light,deck}=k;
 const r=seaburrSize(s),origin=chainway(s,f,0);
 const port=deck(-.163,.706*f);
 const pedestal=add(port,[-.054*L,0,0]);
 b.tube(port,origin,1.071*A,trim,LACQUER,14,.822*A);
 b.tube(pedestal,add(origin,[-.047*L,0,0]),1.079*A,paint,LACQUER,12,.877*A);
 b.tube(origin,add(origin,[-.056*L,0,0]),.846*A,paint,IRON,11);
 const hinge=deck(-.331,.361*f,.221*A);
 for(let j=0;j<2;j++){
  const ram=new Forge('jack',k.lod);
  if(j===0){
   ram.tube([0,0,-.143],[0,0,1.21],.471*A,trim,LACQUER,11);
   ram.tube([0,0,1.071],[0,0,1.296],.496*A,gold,GOLD,11);
   ram.oval(0,0,0,.541*A,.46*A,.41*A,gold,GOLD,9);
  }else ram.tube([0,0,0],[0,0,1],.283*A,gold,GOLD,8);
  k.moving(ram,hinge,{type:'miningJack',extend:j,s,side:f});
 }
 b.tube(add(origin,[0,-.423*A,0]),origin,1.241*A,gold,GOLD,12,.921*A);
 const color=f?0xff1a10:0xffd217;
 const stern=deck(-.46,.648*f);
 // Low rollers carry the tracks alongside each other at rest. The side
 // tracks can leave their rollers and turn out while the central one rises.
 const saddle=chainway(s,f,.833);
 for(const d of sides){
  const root=add(stern,[0,0,d*r*.814]),tip=add(saddle,[0,-.531*A,r*.946*d]);
  b.tube(root,tip,.297*A,gold,GOLD,7);
 }
 b.tube(add(saddle,[0,-.586*A,r]),add(saddle,[0,-.586*A,-r]),.441*A,dark,IRON,9);
 k.joint(k,origin,{type:'burrRack',s,side:f},q=>{
  const b=q.b,n=mid?29:15;
  const track=(u,t=0,y=0)=>add(sub(chainway(s,f,u),origin),[0,y*A,t*r*.786]);
  const beam=(u,v)=>track(u,v*2-1,-.193*wave(v));
  surface(b,n,6,beam,(u,t)=>blend(dark,paint,.521*wave(t)),IRON);
  for(const d of sides){
   welt(b,n,t=>track(t,d),A*.168,gold,GOLD,7);
   const rim=(u,t)=>track(u,d*(1+.237*wave(t)),lerp(-.637,.138+.761*wave(u),t));
   surface(b,n,7,rim,trim,LACQUER,{stamp:k.motif||FOLIO.feather});
   for(const v of [0,1])welt(b,n,t=>rim(t,v),.107*A,gold,GOLD,6);
   const eye=track(.989,d);
   lantern(b,add(eye,[0,-.143*A,0]),.331*A,gold,color,near);
  }
  if(mid)for(let j=0;j<15;j++){
   const t=j/15;
   b.tube(track(t,1.197,-.387),track(t,-1.197,-.387),.111*A,gold,GOLD,5);
  }
  for(let j=0;j<(f?1:2);j++){
   const t=mineSeat(s,f)-(j+1)*.193,p=track(t);
   seaburr(b,add(p,[0,.921*r,0]),r*.921,near,mid);
  }
 });
 const shell=new Forge('burr',k.lod);
 seaburr(shell,[0,0,0],r,near,mid);
 k.moving(shell,mineRoll(s,f,0),{type:'load',s,side:f});
}


function dragon(k){
 const {b,s,L,H,B,deck,skin,section,near,mid,trim,dark,paint,pale,light,gold,A,outfit}=k;
 ends(k);
 for(const f of sides){
  plating(k,f,{walk:[.196,.517],main:paint,under:paint,edge:paint,mantlet:trim,gunmetal:gold,white:false,boat:.158});
  scallop(k,f,{start:.493,end:.267,sink:.021,ht:.963,base:paint,accent:trim,rake:2.073,stamp:FOLIO.branch});
  scallop(k,f,{start:-.486,end:-.217,sink:.076,ht:.967,base:paint,accent:trim,rake:2.179,stamp:FOLIO.wings});
  const row=(u,t)=>section(lerp(-.479,.478,u),f,lerp(.846,1,t),A*(.31+.241*wave(t)+.292*wave(u)));
  surface(b,mid?39:21,8,row,paint,LACQUER);
  // Interlocking leaves share an edge with the deck. Slots are cut out for
  // each broadside door, which always remains free of the hanging boat.
  for(let j=0;j<10;j++){
   const x=-.493+.094*j;
   const shingle=(u,t)=>{
    const y=lerp(x,x+.126,u);
    const nearNose=Math.abs(2*y)**2.717;
    const low=.948-.116*nearNose-.071*wave(u)**.59;
    return section(y,f,lerp(low,.976,t),A*(.433+.273*u+.513*wave(u)*wave(t)));
   };
   surface(b,mid?17:9,7,shingle,(u,t)=>blend(0x031e22,paint,.322+.566*t),LACQUER,{stamp:FOLIO.branch});
   welt(b,17,u=>shingle(u,0),.103*A,gold,GOLD,6);
   if(mid)welt(b,17,u=>shingle(u,.094),.057*A,trim,LACQUER,5);
  }
  for(let j=0;j<8;j++){
   const arm=(u,t)=>{
    const x=-.446+j*.086+.118*u;
    const h=.061+.116*wave(u)+.084*u;
    return section(x,f,h+.189*(1-u)*t,A*(.408+.317*wave(t)*wave(u)));
   };
   surface(b,15,6,arm,(u,t)=>blend(0x450b18,paint,.937*t),LACQUER,{stamp:FOLIO.branch});
   welt(b,17,u=>arm(u,0),u=>A*(.021+.103*wave(u)),gold,GOLD,5);
  }
  const cheek=(u,t)=>{
   const x=lerp(.269,.484,u),low=section(x,f,.056+.187*wave(u),.088*A);
   const crest=deck(x,.966*f,A*(.816+1.643*wave(u)));
   return add(mix(crest,low,t),[0,0,A*f*wave(t)*(.69+.991*wave(u))]);
  };
  surface(b,mid?24:11,13,cheek,(u,t)=>shade(blend(0x041e28,trim,.728*t),.731+.417*wave(t)),LACQUER,{stamp:k.motif||FOLIO.scales});
  for(const t of [0,.071,.972])welt(b,25,u=>cheek(u,t),.131*A,gold,GOLD,6);
  for(let j=0;j<4;j++){
   const vein=t=>cheek(.074+j*.219+.174*t,t);
   welt(b,19,vein,t=>A*(.089+.109*wave(t)),gold,GOLD,6);
  }
  dragonMask(k,f);
  davit(k,f);
 }
 const after=deckhouse(k,deck(-.369,0,.009*L),L*.128,B*.406,L*.09,{cap:.44,roof:paint,windows:23});
 const pilot=crownGallery(k,add(after,[-.021*L,-.011*L,0]),L*.078,B*.303,L*.046,1);
 const staff=add(pilot,[-.018*L,.097*L,0]);
 pennantStaff(k,pilot,staff,.203);
 pennon(k,add(staff,[0,-.041*L,0]),L*.126,L*.014);
 for(const f of sides){
  const p=deck(-.271,.487*f,L*.008);
  const room=deckhouse(k,p,L*.056,B*.183,L*.047,{cap:.41,windows:9,roof:paint});
  const top=stack(k,room,.081*L,.013*L,.161,{color:paint});
  stay(k,staff,top,.039,.296);
  const stern=deck(-.416,.854*f,.01*L);
  const lip=add(stern,[-L*.119,L*.042,.067*B*f]);
  const root=[deck(-.313,.929*f),add(stern,[-.03*L,.081*L,.181*B*f]),lip];
  const sole=[deck(-.283,.962*f),add(stern,[.034*L,.03*L,.31*B*f]),lip];
  goose(k,null,root,sole,{depth:A*.449,base:paint,painted:trim,stamp:FOLIO.wings});
 }
 const second=deckhouse(k,deck(-.061),L*.117,.363*B,.039*L,{windows:18,roof:paint,cap:.372});
 const deck0=deckhouse(k,deck(.154),L*.103,.329*B,L*.053,{glassRoof:true,windows:18,roof:0x734841,cap:.391});
 const mast=[L*.061,H,0],height=L*.341;
 const top=add(mast,[-L*.121,height,0]);
 const spine=[mast,add(mast,[-.013*L,.234*L,0]),top];
 blade(b,spine,.617*A,dark,IRON,18,9,.212*A);
 for(const t of [.184,.339,.541,.754,.934]){
  const pos=bezier(spine,t);
  b.oval(...pos,A*.739,A*.344,A*.714,gold,GOLD,9,6);
 }
 for(const f of sides){
  const primary=deck(.238,f*.631,.012*L);
  const lower=deck(-.029,f*.817,.025*L);
  const large=emberWing(k,primary,f,1,0);
  const small=emberWing(k,lower,f,.632,1);
  stay(k,top,large,.046,.443);
  stay(k,top,small,.051,.519);
  stay(k,deck(.353,.576*f),large,.05,.471);
  stay(k,deck(-.219,.831*f),small,.043,.371);
 }
 const shrine=deck(.352,0,.007*L);
 b.cyl(...shrine,L*.034,1.611*A,paint,LACQUER,13);
 lantern(b,add(shrine,[0,1.627*A,0]),.714*A,gold,light,near);
}
function davit(k,f){
 const {b,L,s,B,A,mid,near,deck,trim,gold,dark,paint}=k;
 const {p,l}=fireSeat(s,f);
 for(const d of sides){
  const q=add(p,[d*l*.287,-.031*l,0]);
  const h=deck(q[0]/L,.813*f);
  const crest=[h,add(h,[0,L*.093,.039*B*f]),q];
  const sole=[h,add(h,[0,L*.067,.061*B*f]),add(q,[0,-A*.616,0])];
  const arm=(u,t,z=0)=>add(mix(bezier(crest,u),bezier(sole,u),t),[z*A*.326,0,0]);
  for(const side of sides){
   surface(b,mid?19:9,6,(u,t)=>arm(u,t,side),trim,LACQUER);
   welt(b,mid?21:10,v=>arm(v,0,side),.103*A,gold,GOLD,6);
   welt(b,mid?21:10,v=>arm(v,1,side),.08*A,gold,GOLD,6);
  }
  for(const t of [0,1])surface(b,14,4,(u,v)=>arm(u,t,2*v-1),paint,LACQUER);
  b.tube(add(h,[0,-.351*A,0]),add(h,[0,A*2.03,0]),.736*A,gold,GOLD,11,.446*A);
  const pulley=add(h,[0,2.18*A,.411*A*f]);
  wheel(b,pulley,.984*A,k,near,mid,{sectors:5,cap:.193,geared:near});
  stay(k,pulley,q,.051,.142);
 }
 k.joint(k,p,{type:'torch',s,side:f},q=>fireSkiff(q.b,l,near,mid));
}
function dragonMask(k,f){
 const {b,L,B,H,deck,section,near,mid,paint,trim,pale,gold,light,dark,A}=k;
 const p=(x,h,z)=>[x*L,H+h*L,z*B*f];
 // The stem is carved from one laminated horn. The keel strip winds up
 // onto the brow, then splits into a pair of swept-back gold horns.
 const tip=p(.612,.162,.004);
 const crown=[deck(.299,.81*f),p(.381,.043,.477),p(.446,.216,.314),p(.527,.092,.139),tip];
 const mouth=[deck(.279,.982*f),p(.427,.071,.474),p(.549,.069,.236),tip];
 const ridge=[deck(.264,.013*f),p(.349,.089,.002),p(.423,.229,.001),p(.512,.136,.004),tip];
 const throat=[section(.304,f,.293,.096*A),section(.43,f,.04),section(.5,f,.157),tip];
 const brow=(u,t)=>add(mix(bezier(crown,u),bezier(ridge,u),t),[0,A*wave(u)*wave(t),0]);
 const bridge=(u,t)=>add(mix(bezier(mouth,u),bezier(crown,u),t),[0,0,f*A*1.167*wave(u)*wave(t)]);
 const jaw=(u,t)=>add(mix(bezier(mouth,u),bezier(throat,u),t),[0,0,f*A*1.669*wave(u)*wave(t)]);
 surface(b,mid?36:18,11,brow,(u,t)=>blend(paint,dark,wave(u)*wave(t)),LACQUER,{stamp:FOLIO.feather});
 surface(b,mid?37:17,11,bridge,(u,t)=>blend(paint,trim,.617*wave(t)),LACQUER,{stamp:FOLIO.branch});
 surface(b,mid?38:16,11,jaw,(u,t)=>blend(dark,trim,.297+.473*wave(u)),LACQUER,{stamp:FOLIO.wave});
 for(const arc of [crown,mouth,throat,ridge])blade(b,arc,.292*A,gold,GOLD,29,7,.074*A);
 const eye=bridge(.611,.774);
 const front=bridge(.723,.946),root=add(eye,[-.027*L,.013*L,.072*B*f]);
 const antler=[front,add(root,[.031*L,.037*L,0]),p(.378,.087,.477),p(.334,.163,.487),p(.266,.201,.509)];
 blade(b,antler,.811*A,gold,GOLD,28,7,.061*A);
 const split=[bezier(antler,.51),p(.364,.172,.434),p(.349,.214,.416),p(.301,.236,.431)];
 blade(b,split,.418*A,gold,GOLD,22,8,.039*A);
 const line=[bridge(.611,.831),p(.366,.071,.481),p(.352,.127,.529),p(.292,.137,.506)];
 blade(b,line,.417*A,trim,LANTERN,23,7,.077*A);
 const browLine=[bezier(antler,0),add(front,[.016*L,-.008*L,-.022*B*f]),bridge(.759,.39)];
 blade(b,browLine,.789*A,gold,GOLD,12,7,.032*A);
 const lens=(u,t)=>{
  const q=bridge(.512+.183*u,.459+.116*(1-u)+.319*(1-u)*wave(u)*t+.206*t);
  return add(q,[0,A*(.369-.461*u)+.309*A*wave(u)*wave(t),A*f*(.279+.38*wave(t)*wave(u))]);
 };
 surface(b,16,9,lens,(u,t)=>blend(0xf64c04,0xffbd54,.327+.619*wave(u)),LAMP);
 for(const t of [0,1])welt(b,17,u=>lens(u,t),u=>A*(.122+.139*wave(u)),gold,GOLD,6);
 const end=bezier(mouth,.92);
 const hook=[tip,p(.628,.136,.017),p(.591,.093,.013)];
 blade(b,hook,.318*A,gold,GOLD,14,6,.013*A);
 const lip=[front,p(.49,.063,.351),p(.409,.098,.473),p(.309,.051,.603)];
 const heel=bridge(.821,.443);
 const plume=[heel,p(.493,.117,.34),p(.387,.057,.469),p(.354,.071,.461),p(.311,.126,.48)];
 blade(b,lip,.286*A,gold,GOLD,26,7,.094*A);
 blade(b,plume,.391*A,gold,GOLD,24,7,.053*A);
 for(let j=0;j<3;j++){
  const u=.166+j*.101;
  const wave=[bezier(lip,u),p(.391-.019*j,.097,.47+.019*j),p(.318-.014*j,.126-.034*j,.512)];
  blade(b,wave,.211*A,gold,GOLD,21,6,.041*A);
 }
}


function emberWing(k,root,f,yard,step){
 const {b,A,L,B,trim,paint,pale,gold,mid,near,s,outfit}=k;
 const length=L*yard,height=L*yard*(outfit.drive===3?1.121:1);
 const p=(x,y,z=0)=>[length*x,height*y,B*f*z*yard];
 const peak=p(-.531,.331,.442),foot=p(-.386,.232,.447);
 const crest=[[0,0,0],p(.038,.237,.134),p(-.229,.418,.299),peak];
 const tail=[[0,0,0],p(-.123,.217,.096),p(-.354,.079,.441),foot];
 // Flame tips come from the actual leech of the sail. One continuous loft
 // leaves open slits to spill pressure as the boom twists in the wind.
 const field=(u,t,o=0)=>{
  const q=mix(bezier(crest,u),bezier(tail,u),t);
  const curl=wave(u);
  const tongue=Math.pow((1+Math.cos(6*PI*t))*.5,1.591);
  const edge=u**3.471*(1-.306*t);
  const flick=Math.sin(2.7*t*TAU+u*2.719);
  const fold=.018*Math.sin(16.832*u+3.167*t)*u**1.772;
  return add(q,p(.014*curl*wave(t)+edge*(.049-.138*tongue)+fold,
   .021*curl*wave(t)+.041*tongue*edge+.013*flick*u**1.611-fold,.154*curl*wave(t)+.05*edge*flick+o));
 };
 const banner=new Forge('heat',k.lod);
 const fire=blend(trim,0xa7070c,k.plain?.934:.216);
 const color=(u,t)=>shade(blend(0x4b0d27,fire,.167+.732*wave(t)+.196*wave(u)),.881+.21*Math.sin(u*18+6*t));
 const n=near?46:mid?29:19;
 surface(banner,n,near?41:mid?27:15,field,color,LANTERN,{stamp:k.motif||FOLIO.wave,fixed:true});
 for(const v of [0,.057,.937,1])welt(banner,n,u=>field(u,v),u=>A*(.033+(v===0?.283:.081)*(1-u)),gold,GOLD,6);
 for(const u of [.991,1])welt(banner,near?51:29,t=>field(u,t),.082*A,gold,GOLD,5);
 for(let j=0;j<4;j++){
  const v=j/3;
  const ridge=(u,t)=>{
   const x=.094+.906*u,y=v+(.112*wave(u*1.291)+.033*Math.sin(u*14))*Math.sin(PI*u);
   const width=(.043+.041*u)*wave(u)**.693;
   return field(x,clamp(y+width*(2*t-1),.002,.998),.007+.026*wave(t)*wave(u));
  };
  surface(banner,mid?25:11,7,ridge,(u,t)=>blend(fire,0xff670c,.691*wave(t)*u),LANTERN);
  if(j>0)welt(banner,n,u=>ridge(u,0),u=>A*(.022+.071*wave(u)),gold,GOLD,5);
  for(const v of [.261,.661]){
   const arc=t=>field(v+.041*Math.sin(t*PI),t);
   if(!j)welt(banner,mid?25:11,arc,.061*A,gold,GOLD,5);
  }
 }
 for(let j=0;j<3;j++){
  const t=(j+.5)/3;
  const tip=(u,v)=>field(.361+.629*u,clamp(t+(.073+.044*v)*Math.sin(4.071*u)+.061*wave(u)*(2*v-1)),.014+.02*wave(v)*wave(u));
  surface(banner,mid?24:12,7,tip,(u,v)=>blend(fire,0xff8519,.176+.752*wave(v)*wave(u)),LANTERN);
  for(const v of [0,1])welt(banner,n,t=>tip(t,v),u=>A*(.019+.057*wave(u)),gold,GOLD,5);
 }
 k.moving(banner,root,{type:'reef',side:f,bias:.016,phase:.861*step,amount:.037});
 const joint=add(root,p(-.016,.038,.037));
 b.tube(add(root,[0,-.049*L,0]),joint,.781*A,paint,LACQUER,13,.644*A);
 b.oval(...joint,A*.773,A*.948,A*.826,gold,GOLD,12,8);
 return add(root,field(.376,0));
}
