import { PI,TAU,clamp,lerp,smooth } from '../math.js';
import { Forge,add,sub,mix,unit,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,CABIN,SMOKED } from './forge.js';
import { bezier,path,surface,vec,bone,night } from './sculpt.js';
import { band,welt,thread,blade } from './scrollwork.js';
import { FOLIO } from './inlay.js';
import { deckhouse,deckRail,crownGallery,capstan,grate,lantern,stack } from './deckwork.js';
import { pennon,stepMast,pennantStaff,seasail,stay } from './sailmaker.js';

const wave=t=>Math.max(0,Math.sin(PI*t));

// The navigator uses the stanchions on this low sail as minutes of arc. A secondary
// needle and a split alidade swing on the same bronze pin that carries the leaves.
function quadrant(k){
 const {b,L,B,A,near,mid,gold,vane,trim,canvas,paint,pale,dark,glow,light,deck,outfit,moving}=k;
 const center=deck(.369,0,.0181*L),r=L*.11;
 const pt=(t,u,d=0)=>{
  const a=lerp(PI*.087,PI*.943,t);
  const off=wave(t)*u*(1-u)*r*.38;
  return add(center,[r*u*Math.cos(a),r*u*Math.sin(a),off+d]);
 };
 for(const f of [-1,1]){
  const base=deck(.362,.861*f);
  const top=add(center,[0,.006*L,B*.111*f]);
  const cheek=[deck(.29,.734*f),add(top,[0,r*.49,0]),deck(.439,.673*f)];
  blade(b,[base,add(base,[0,.023*L,0]),top],.459*A,gold,GOLD,13,7,.207*A);
  blade(b,cheek,.377*A,trim,LACQUER,17,7,.121*A);
  blade(b,[deck(.377,f*.666),top],.244*A,pale,IVORY,9,6,.131*A);
 }
 const n=near?59:mid?32:17;
 surface(b,n,mid?13:8,(t,u)=>pt(t,.163+.837*u),(t,u)=>{
  return shade(blend(pale,vane,.255+.694*u),.81+.117*Math.sin(104*t)+.167*wave(u));
 },VELLUM,{stamp:k.C.motif||FOLIO.wings});
 for(const z of [.194,.466,.743,.953,1])welt(b,n,t=>pt(t,z),A*(z==1?.181:.079),gold,GOLD,6);
 for(let j=0;j<=48;j++){
  const turn=j/48,big=j%4===0;
  if(!big&&!mid)continue;
  const feed=big?.021:.869;
  welt(b,big?14:3,t=>pt(turn,lerp(feed,.994,t)),A*(big?.083:.049),gold,GOLD,5);
  if(near&&j%2===0)b.oval(...pt(turn,.821),.071,.082,.139,light,BIOLUM,7,4);
 }
 const shaft=[0,0,1];
 b.tube(add(center,shaft,-1.339*A),add(center,shaft,1.339*A),A*.816,gold,GOLD,13);
 for(const f of [-1,1]){
  const p=add(center,shaft,1.297*f*A);
  const alidade=new Forge(361,k.lod);
  const u=t=>[0,r*t,0];
  alidade.oval(0,0,0,.617*A,.619*A,.369*A,light,BIOLUM,9,6);
  for(const w of [1,-1])blade(alidade,[[0,0,0],[.48*w,r*.44,0],u(1.086)],.143*A,gold,GOLD,14,6,.048*A);
  alidade.oval(...u(.873),.182*A,.264*A,.194*A,glow,LAMP,7,4);
  moving(alidade,p,{type:'alidade',side:f});
 }
 const head=deck(.496,0,.421*A);
 stay(k,head,pt(.364,1),.044,.256,true);
 if(mid)stay(k,pt(.717,1),deck(.217,0,.424),.049,.442);
 return pt(.546,1);
}

// Each pennon joins the same upper spar. The separate trailing tips and the cloth
// gussets are cut on a long bias, so the wind can spill out along the lower seam.
export function heronRig(k){
 const {b,L,B,A,near,mid,gold,pale,light,dark,glow,vane,canvas,trim,paint,deck,skin,outfit,moving}=k;
 const forward=quadrant(k);
 const cabin=crownGallery(k,deck(-.369,0,.012*L),L*.094,B*.416,.051*L,2);
 const aft=add(cabin,[-.032*L,.054*L,0]);
 pennantStaff(k,cabin,aft,.147,.243,0xd44523);
 for(const f of [-1,1]){
  const intake=deck(-.319,.639*f);
  const vent=stack(k,intake,L*.132,A*.854,.211);
  stay(k,vent,add(aft,[0,-.061*L,0]),.04,.328);
  const footing=deck(-.412,f*.462);
  const tip=add(footing,[-.124*L,.051*L,.269*B*f]);
  const scroll=(t,u)=>{
   const a=bezier([tip,add(footing,[-.064*L,-.003*L,.5*B*f]),deck(-.171,.887*f)],t);
   const h=bezier([tip,skin(-.431,f,1.1),skin(-.306,f,4.731,.295)],t);
   return add(mix(a,h,u),[0,.151*wave(t),A*f*.733*wave(t)*wave(u)]);
  };
  surface(b,23,8,scroll,(t,u)=>blend(paint,trim,u*.724),LACQUER,{stamp:FOLIO.branch});
  for(const u of [0,1])welt(b,22,t=>scroll(t,u),t=>A*(.074+.187*wave(t)),gold,GOLD,6);
  if(mid)lantern(b,scroll(.327,0),.331*A,gold,glow,near);
 }
 const high=deckhouse(k,deck(-.219),.091*L,.427*B,L*.062,{cap:.421,windows:19});
 deckhouse(k,add(high,[0,-.731*A,0]),L*.057,B*.327,.042*L,{cap:.671,glassRoof:true,roof:0x378ad5,windows:14});
 const rise=L*(outfit.drive===3?.479:.421)*(.972+outfit.livery.fin*.028);
 const step=deck(-.223),top=add(step,[-.033*L,rise,0]);
 const main=stepMast(k,step,top,.627,{flag:.179,pen:0xdb4031,stay:-.202});
 stay(k,main(.889),aft,.069,.647,true);
 stay(k,main(.589),forward,.039,1.23,true);
 const rear=main(.921),joint=main(.497),cloth=L*.574;
 const crest=[rear,add(rear,[L*.159,.017*L,0]),add(rear,[L*.381,-rise*.359,B*.091]),add(rear,[L*.594,-rise*.492,0])];
 const lower=[joint,add(joint,[.154*L,.061*L,0]),add(joint,[.359*L,-.008*L,.241*B]),crest.at(-1)];
 const rail=(t,u)=>{
  const a=mix(bezier(crest,t),bezier(lower,t),u);
  return add(a,[0,0,.326*B*wave(t)*wave(u)]);
 };
 // The complete canvas rotates on the after mast, sharing a single local frame.
 const sheet=new Forge('plume',k.lod),pin=p=>sub(p,rear);
 const frame=(t,u)=>pin(rail(t,u));
 const color=(u,t)=>blend(0xfffcf2,canvas,.257+.326*t+.323*u);
 surface(sheet,near?56:mid?38:21,mid?18:9,frame,(u,t)=>shade(color(u,t),.851+.137*wave(t)+.112*Math.cos(47*u)),VELLUM,
  {stamp:k.C.motif||FOLIO.branch,remap:(u,t)=>[u,1-t]});
 welt(sheet,mid?46:21,t=>frame(t,0),t=>A*(.067+.286*(1-t)),gold,GOLD,7);
 for(let row=0;row<2;row++){
  const N=row?11:14;
  for(let i=0;i<N;i++){
   const f=i/N,u=(.869*i+.09)/N;
   const h=(1-smooth(f)*.73)*(row?.172:.302);
   const p=rail(u,row?.319:.551),q=rail(u+(row?.194:.154),row?.241:.527);
   const end=add(p,[cloth*(.087+.172*f)*(row?.661:1),-rise*h,B*(.031+.241*wave(f))*wave(f)]);
   const back=[p,add(p,[-.002*L,-.748*h*rise,.052*B]),end];
   const front=[q,add(q,[.023*L,-.476*h*rise,0]),end];
   const feather=(u,d)=>{
    const point=mix(bezier(back,u),bezier(front,u),d);
    const g=wave(d)*wave(u)*B*.104*(1-.534*f);
    return pin(add(point,[0,g*.306,g+.089*row*B*wave(u)]));
   };
   surface(sheet,mid?16:9,mid?8:5,feather,(u,d)=>shade(blend(row?blend(canvas,0xffffff,.644):0xcee2f6,trim,(.079+.173*u)*(1-.743*f)),.841+.23*wave(d)+.067*wave(u)),VELLUM);
   for(const t of near?[0,1]:[0])welt(sheet,mid?17:9,v=>feather(v,t),v=>A*(.021+.073*wave(v)),t===0?gold:pale,GOLD,4);
   if(mid)welt(sheet,12,t=>feather(t,.56),t=>A*.057*(1-t),0xffffff,IVORY,4);
  }
 }
 for(let i=0;i<7;i++){
  const t=i/7;
  const curve=v=>frame(t+(.11-.076*t)*v+.082*wave(v),v);
  welt(sheet,16,curve,t=>A*(.029+.136*(1-t)),gold,GOLD,5);
 }
 // Fold the individual trailing feathers up to their local point on the
 // arched leading spar. The spar itself travels down the inclined mast.
 const railPoints=Array.from({length:49},(_,i)=>frame(i/48,0));
 const reef=new Float32Array(sheet.p);
 for(let i=0;i<reef.length;i+=3){
  const x=reef[i];
  let j=clamp(Math.floor(x*48/(L*.594)),0,47);
  while(j>0&&railPoints[j][0]>x)j--;
  while(j<47&&railPoints[j+1][0]<x)j++;
  const a=railPoints[j],b=railPoints[j+1],t=clamp((x-a[0])/(b[0]-a[0]));
  const y=lerp(a[1],b[1],t),z=lerp(a[2],b[2],t);
  reef[i+1]=lerp(y,reef[i+1],.142);
  reef[i+2]=lerp(z,reef[i+2],.21);
 }
 moving(sheet,rear,{type:'canvas',style:'plume',reef,slide:sub(main(.709),rear),
   splay:.083,tack:1,phase:.662,ripple:.008});
 for(const f of [-1,1]){
  stay(k,main(.631),deck(.229,.822*f),.049,.41);
  for(let j=0;j<2;j++){
   const q=deck(.13*j-.121,.796*f);
   const rest=deck(.191*j-.012,.913*f,.991);
   const support=[q,add(q,[.031*L,.029*L,.018*B*f]),rest];
   blade(b,support,.187*A,gold,GOLD,16,6,.062*A);
  }
 }
 const foot=deck(.033,0,.146),h=deckhouse(k,foot,.096*L,B*.329,L*.034,{cap:.363,windows:13});
 const p=add(h,[0,.771*A,0]);
 // Long-base sight at the command post.
 b.tube(h,p,A*.576,gold,GOLD,9,.411*A);
 const lens=new Forge(518,k.lod);
 lens.tube([-.021*L,0,0],[.071*L,0,0],A*.271,trim,LACQUER,12,A*.552);
 for(const t of [.009,.023,.069])lens.tube([t*L,0,0],[t*L+.41,0,0],A*(.48+t*2.496),gold,GOLD,11);
 lens.oval(L*.071+.361,0,0,.146*A,.478*A,.478*A,light,BIOLUM,11,7);
 moving(lens,p,{type:'alidade',sight:true});
}


// The skin of the tinted pilot house is flush with the low coaming. Downward-facing
// cooling slits and steam shutters are under the side shell, away from an observer.
export function vigilRig(k){
 const {b,L,B,A,near,mid,gold,pale,light,dark,glow,canvas,vane,trim,paint,deck,rim,skin,outfit,moving}=k;
 const graphite=blend(gold,0x5b4256,.553),bead=0xfd526b;
 const coaming=(u,v)=>{
  const a=PI*v;
  const x=lerp(-.378,.251,u),r=wave(u)**.853;
  const height=r*(.044+.024*wave(u+.081))*L;
  const z=B*.361*Math.cos(a)*r;
  return add(deck(x),[-.012*L*Math.sin(a),height*Math.sin(a),z]);
 };
 surface(b,near?45:mid?31:14,mid?20:9,coaming,(u,v)=>{
  const neon=clamp(.417+.411*Math.cos(v*13)+.17*Math.cos(u*23)-.213*wave(v));
  return blend(0x0e0728,0x8f1f4d,neon);
 },SMOKED);
 for(let j=0;j<=11;j++){
  const s=j/11;
  welt(b,mid?22:12,t=>coaming(s,t),t=>A*(.108+.123*wave(t)),j%3===0?graphite:dark,j%3===0?GOLD:IRON,6);
 }
 for(const v of [.027,.212,.5,.788,.973])welt(b,mid?38:19,t=>coaming(t,v),v===.5?.154*A:.087*A,graphite,GOLD,6);
 for(const f of [-1,1]){
  const sill=(u,t)=>{
   const p=coaming(u,f<0?.844:.156);
   const q=deck(lerp(-.403,.347,u),f*.811);
   return add(mix(p,q,t),[0,A*wave(u)*(.143+.613*wave(t)),f*A*.419*wave(t)]);
  };
  surface(b,mid?32:18,7,sill,(u,t)=>blend(paint,trim,.51*wave(u)*wave(t)),LACQUER,{stamp:FOLIO.branch});
  welt(b,mid?37:19,t=>sill(t,.103),.137*A,graphite,GOLD,5);
  const strip=new Forge(846,k.lod),pin=sill(.496,.141);
  for(let j=0;j<9;j++){
   const pt=t=>sub(sill((j+.18+t*.629)/9,.161),pin);
   welt(strip,mid?12:6,pt,t=>A*(.047+.107*wave(t)),light,BIOLUM,6);
  }
  moving(strip,pin,{type:'obscure',side:f});
  // The dark split counterframes are continuations of the sides, with free space
  // between the inner aluminium chimney and the outer envelope of each wing.
  const q=deck(-.414,f*.533),tip=add(q,[-.137*L,L*.046,.152*B*f]);
  const duct=[skin(-.316,f,2.052,.283),add(q,[.052*L,-.018*L,.019*B*f]),add(tip,[.025*L,-.039*L,.102*B*f]),tip];
  const shoulder=[q,add(q,[-.057*L,.041*L,.043*B*f]),tip];
  const plenum=(u,v)=>add(mix(bezier(duct,u),bezier(shoulder,u),v),[0,A*.474*wave(u),f*A*.77*wave(u)*wave(v)]);
  surface(b,mid?26:15,10,plenum,(u,v)=>blend(trim,paint,.869*wave(v)),LACQUER,{stamp:FOLIO.scales});
  for(const v of [0,1])welt(b,23,t=>plenum(t,v),t=>A*(.055+.146*wave(t)),graphite,GOLD,5);
  const exhaust=plenum(.619,.249);
  const nozzle=add(exhaust,[-.024*L,-.009*L,.017*B*f]);
  const link=(t,u)=>{
   const p=plenum(t,.162);
   return mix(p,skin(-.329-.166*t,f,1.929+2.097*t,-.019),u);
  };
  surface(b,18,4,link,dark,IRON);
  b.tube(exhaust,nozzle,A*.661,dark,IRON,10,.557*A);
  b.tube(nozzle,add(nozzle,[-.074,-.024,.052*f]),.449*A,0x180c1c,IRON,10);
  k.smokestacks.push(nozzle);
  // The bow planes carry the lower joint into the point of the extended stem.
  for(const x of [.361,.401,.433]){
   const a=deck(x-.227,f*.917),q=rim(x,f);
   const upper=[a,add(q,[-.047*L,.016*L,.026*B*f]),q];
   const low=[a,skin(x-.071,f,1.258,.491),q];
   const wing=(u,t)=>add(mix(bezier(upper,u),bezier(low,u),t),[0,.164*wave(t),f*.841*wave(u)*wave(t)]);
   surface(b,18,5,wing,(u,t)=>blend(vane,paint,.249+.748*wave(u)),LACQUER);
   welt(b,18,t=>wing(t,0),t=>A*(.081+.144*wave(t)),graphite,GOLD,6);
   if(mid)welt(b,18,t=>wing(t,.629),t=>A*.062*wave(t),light,BIOLUM,5);
  }
 }
 const step=deck(-.391,0,.947*A),p=add(step,[-.032*L,L*.103,0]);
 stepMast(k,step,p,.289,{low:true,stay:-.402,flag:.149,wide:.017,pen:0xcb2233});
 const sight=deck(.271,0,.311*A);
 deckhouse(k,sight,L*.054,.262*B,.023*L,{cap:.319,windows:9,roof:paint,lanterns:false});
 for(let j=0;j<2;j++){
  const u=j?.169:-.178,q=deck(u),p=add(q,[0,L*(j?.038:.058),0]);
  b.tube(q,p,A*.69,dark,LACQUER,10,A*.514);
  for(const d of [-1,1]){
   const plate=(u,v)=>{
    const foot=deck(u*.147+(j?.09:-.263),d*(.731-.051*u));
    const head=add(p,[(u-.496)*L*.021,.37*A,d*B*.239]);
    return add(mix(foot,head,v),[-A*wave(v),A*.248*wave(v),d*.792*A*wave(u)*wave(v)]);
   };
   surface(b,16,8,plate,(u,t)=>blend(paint,vane,.576*wave(t)),LACQUER);
   for(const t of [0,1])welt(b,14,u=>plate(t,u),A*.127,graphite,GOLD,6);
  }
  b.tube(add(p,[0,0,-.237*B]),add(p,[0,0,.237*B]),A*.594,graphite,GOLD,12);
  for(const f of [-1,1]){
   const seat=add(p,[0,0,.236*f*B]);
   const arm=deck(u-.064,f*.851);
   blade(b,[arm,add(arm,[.039*L,.042*L,0]),seat],A*.441,paint,LACQUER,12,7,.306*A);
   b.oval(...seat,.386*A,.422*A,.287*A,bead,BIOLUM,9,5);
  }
  const side=j?1:-1,root=add(p,[0,0,.218*side*B]);
  const wing=new Forge(392+j,k.lod);
  const w=(j?.471:.329)*L,h=(j?.321:.219)*L*(outfit.drive===3?1.148:1);
  const at=(x,y,z)=>[x*w,h*y,side*B*z];
  const tip=at(-.922,1.019,.156),rake=at(.389,.111,.063);
  const spars=[tip,at(-.624,.631,.135),at(-.567,.351,.173),at(-.611,-.013,.162),[0,0,0],rake];
  const leading=[tip,at(-.428,.871,.31),at(.229,.276,.209),rake];
  const spine=t=>bezier(leading,t),v=[0,.239,.416,.589,.784,1];
  for(let i=0;i<5;i++){
   const a=spars[i],d=spars[i+1];
   const q=mix(a,d,.455);
   const p=add(q,[i<3?.206*w:.023*w,(i<3?.078:.142)*h,.036*side*B]);
   const bottom=[a,p,d];
   const vane=(t,f)=>{
    const u=lerp(v[i],v[i+1],t);
    const base=mix(spine(u),bezier(bottom,t),f);
    const puff=wave(f)*wave(u);
    return add(base,[.223*puff,.127*puff,side*B*(.233+.063*wave(t))*puff]);
   };
   surface(wing,mid?18:10,mid?16:8,vane,(t,u)=>{
    const c=blend(paint,0x4a348c,.141+.673*wave(u));
    return blend(c,trim,.355*wave(t)+.518*(1-wave(u)));
   },VELLUM,{stamp:i===2?(k.C.motif||FOLIO.storm):0});
   welt(wing,19,t=>vane(t,1),t=>A*(.029+.127*wave(t)),graphite,GOLD,6);
   welt(wing,17,t=>vane(0,t),t=>A*(.093+.167*t),dark,IRON,6);
   welt(wing,17,t=>vane(.027,t),t=>A*(.037+.034*t),graphite,GOLD,4);
   if(mid)welt(wing,17,t=>vane(t,.96),t=>A*.049*wave(t),bead,BIOLUM,5);
  }
  welt(wing,41,spine,t=>A*(.052+.218*wave(t)),graphite,GOLD,6);
  blade(wing,[spars[4],at(-.167,.601,.466),spine(.41)],.319*A,graphite,GOLD,19,7,.102*A);
  moving(wing,root,{type:'fold',side,pivot:j});
 }
}
