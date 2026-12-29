import {HOT_STEEL,FIRECLAY} from './shipSurface.js';
import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {MOLTEN} from './forge.js';
import {DRAGON,jetPose,throat} from '../game/burner.js';

export function drake(v,mat,lod){
 const k=prepare(v,mat,lod,[0x210e28,0x95143b,0xffebba,0xff4811,0xfac789,0xe02218,0xf39831,0xff8032]);
 const {s,L,B,b,H,A,deck,near,mid,trim,paint,gold,dark,light,glow}=k;
 for(const f of sides){
  plating(k,f,{edge:trim,mantlet:paint,boat:-.289,shaft:-.363,walk:false,under:0x12081c,wood:0x6e231b,dim:1.286});
  scallop(k,f,{start:.494,end:.221,accent:trim,ht:.939,sink:.04,stamp:FOLIO.scales});
  scallop(k,f,{start:-.498,end:-.225,accent:paint,ht:.953,sink:.084,stamp:FOLIO.feather});
  sternFins(k,f);
  wick(k,f);
  gorget(k,f);
 }
 ends(k);
 const hearth=deck(-.097,0,-.942*A);
 const collar=deckhouse(k,hearth,.291*L,.432*B,.082*L,{color:0x241029,roof:paint,cap:.261,windows:34});
 const flue=deckhouse(k,add(collar,[-.083*L,-.917*A,0]),.213*L,.373*B,.077*L,{color:paint,roof:trim,cap:.384,windows:25});
 for(let i=0;i<3;i++){
  const heel=add(flue,[L*(i-1)*.091,-A*2.119,0]);
  const r=L*(.031+.003*(i===1));
  stack(k,heel,L*(.129+i*.011),r,.451,{color:0x941739});
  const col=t=>add(heel,[-.451*L*(.129+i*.011)*t,t*L*(.129+i*.011),0]);
  for(const f of sides){
   const q=[add(heel,[0,0,r*.414*f]),add(col(.417),[-A*1.079,A*1.338,r*1.262*f]),add(col(.764),[-A*.416,0,r*f])];
   blade(b,q,.514*A,trim,LACQUER,14,7,.083*A);
   thread(b,q.map(p=>add(p,[0,0,f*A*.257])),.131*A,gold,GOLD);
  }
 }
 const bridge=deckhouse(k,add(collar,[.179*L,-.785*A,0]),.089*L,.312*B,5.098*A,{color:paint,roof:dark,cap:.741,windows:13});
 const ridge=add(bridge,[0,-1.262*A,0]);
 for(const f of sides){
  const tip=add(ridge,[-.279*L,A*3.33,B*.28*f]);
  const spur=[deck(.211,.281*f),add(ridge,[-.023*L,A*1.661,f*.24*B]),add(tip,[.116*L,-3.682*A,0]),tip];
  blade(b,spur,2.322*A,trim,LACQUER,26,10,.031*A,.596);
  thread(b,spur.map((p,j)=>add(p,[0,.421*A*(3-j),.211*f*(3-j)])),.247*A,gold,GOLD,near);
 }
 const neck=throat(s),low=deck(.33);
 const collar2=[neck[0],low[1],0];
 b.oval(neck[0]-A*1.677,neck[1]-A*1.339,0,6.213*A,4.441*A,5.641*A,paint,LACQUER,mid?29:16);
 b.tube(collar2,neck,A*5.029,paint,LACQUER,mid?27:14,A*3.349);
 for(const j of [.25,.41,.614,.779]){
  const p=mix(collar2,neck,j);
  const q=mix(collar2,neck,j+.077);
  b.tube(p,q,A*(5.446-1.683*j),j===.614?light:gold,j===.614?MOLTEN:GOLD,mid?24:14);
 }
 k.joint(k,neck,{type:'dragonHead'},d=>breather(d));
 return k.finish();
}

// Red-hot return pipes run under overlapping back-swept scales. Each blade
// shares a fillet with the belt above the battery. The tips stay off the gun deck.
function sternFins(k,f){
 const {s,L,B,A,b,H,deck,mid,near,gold,trim,paint,light,dark}=k;
 const cove=(t,v)=>{
  const x=lerp(-.467,.164,t);
  const p=deck(x,f*.881);
  const w=wave(t)**.647;
  return add(p,[-L*.082*v*w,A*(.126+v*w*6.916),f*A*(.291+1.494*wave(v)*w)]);
 };
 surface(b,mid?31:15,8,cove,dark,IRON);
 for(const v of [0,1])welt(b,29,t=>cove(t,v),.176*A,gold,GOLD);
 for(let i=0;i<10;i++){
  const start=.111+i*.072;
  const flare=(u,t)=>{
   const d=(u-.5)*wave(t)**.845*.037;
   const root=cove(start+d+.101*wave(t*.657),t);
   return add(root,[0,0,A*f*(.161+.242*wave(u)*wave(t))]);
  };
  surface(b,5,mid?11:6,flare,(u,t)=>blend(0xff2907,light,wave(u)*wave(t)),MOLTEN);
  for(const v of [0,1])welt(b,9,t=>flare(v,t),.107*A,gold,GOLD,5);
 }
 for(let j=0;j<4;j++){
  const x=.189-.121*j;
  const start=deck(x,.852*f);
  const reach=(.331-.037*j)*L,up=(.089+.023*j)*L;
  const tip=add(start,[-reach,up,f*(.053+.011*j)*B]);
  const low=[start,add(start,[-.096*L,A*2.449,A*f*2.112]),add(tip,[.051*L,-.019*L,-f*1.377*A]),tip];
  const high=[start,add(start,[-.021*L,.122*L,0]),add(tip,[.122*L,.012*L,-f*2.733*A]),tip];
  const fin=(u,t)=>add(mix(bezier(low,u),bezier(high,u),t),[0,0,f*A*(2.144*wave(t)*wave(u)+.407*wave(u))]);
  surface(b,mid?32:16,10,fin,(u,t)=>blend(paint,trim,.167+.743*wave(t)*wave(u)),LACQUER,{stamp:j%2?FOLIO.feather:FOLIO.scales});
  for(const t of [0,1])welt(b,25,u=>fin(u,t),u=>A*(.067+.124*wave(u)),gold,GOLD);
  if(mid)welt(b,21,u=>fin(u,.131),t=>A*.089*wave(t),gold,GOLD,5);
 }
}

function wick(k,f){
 const {s,b,L,B,A,H,near,mid,paint,gold,trim,pale,dark,light,deck,skin}=k;
 const root=deck(.028,f*.641,4.67*A),neck=throat(s);
 for(let j=0;j<3;j++){
  const out=add(neck,[-.027*L,A*(-2.477+.537*j),f*(3.128+.156*j)*A]);
  const phase=A*(j-.6)*1.374;
  const rail=[add(root,[0,phase,0]),add(root,[.177*L,A*5.915+phase,1.191*f]),add(out,[-.146*L,-A*4.617+phase,A*1.77*f]),out];
  const line=u=>bezier(rail,u);
  welt(b,mid?27:14,line,A*.703,0x7b2623,GOLD,9);
  if(mid)thread(b,rail.map(p=>add(p,[0,.119*A,.671*A*f])),.164*A,light,MOLTEN);
  for(const u of [.268,.592,.847,.967]){
   b.tube(line(u-.021),line(u+.021),A*.897,gold,GOLD,11);
  }
 }
 const tip=add(deck(.493,f*.414),[L*.057,-A*4.039,A*1.436*f]);
 const path0=[skin(.198,f,1.173),skin(.471,f,5.495,.596),add(tip,[-L*.113,-.057*L,0]),tip];
 const path1=[deck(.189,f),deck(.399,.939*f),add(tip,[-L*.094,A*4.261,2.613*f]),tip];
 const cheek=(u,t)=>add(mix(bezier(path0,u),bezier(path1,u),t),[0,0,f*A*1.627*wave(t)*wave(u)]);
 surface(b,mid?33:16,11,cheek,(u,v)=>blend(trim,paint,.871*wave(v)),LACQUER,{stamp:FOLIO.storm});
 const fold=(u,t)=>{
  const rim=cheek(u,t);
  const a=deck(lerp(.235,.497,u),f*.719);
  return mix([a[0],lerp(2.981,a[1],t),a[2]],rim,u**3);
 };
 const inset=(u,t)=>mix(fold(u,t),cheek(u,t),.161);
 surface(b,mid?32:14,7,inset,paint,LACQUER);
 for(const t of [0,1])surface(b,mid?29:14,6,(u,v)=>mix(inset(u,t),cheek(u,t),v),trim,LACQUER);
 surface(b,7,8,(a,t)=>mix(inset(0,t),cheek(0,t),a),paint,IRON);
 for(const t of [0,.223,1])welt(b,27,u=>cheek(u,t),u=>.226*A*wave(u)**.427,gold,GOLD);
}

function breather(k){
 const {s,b,L,B,A,H,paint,trim,near,mid,dark,light,gold,glow}=k;
 const cranial=(u,v)=>{
  const a=TAU*v,w=wave(u)**.472*(1.103-u*.413);
  return [L*(u*.161-.071),L*(.014+u*.061+.068*w*Math.sin(a)),L*w*.079*Math.cos(a)];
 };
 surface(b,mid?32:16,mid?21:11,cranial,(u,t)=>blend(paint,trim,.261+.604*wave(u)),LACQUER,{wrapV:true,stamp:FOLIO.scales});
 for(const f of sides){
  const cheek=(u,t)=>{
   const upper=[[.191,.077,.034],[.141,.143,.033],[.017,.113,.073],[-.216,.179,.142]];
   const lower=[[.191,.077,.034],[.126,.013,.039],[.014,-.037,.081],[-.216,.179,.142]];
   const p=mix(bezier(lower,u),bezier(upper,u),t);
   return [L*p[0],L*p[1],L*f*(p[2]+.017*wave(t)*wave(u))];
  };
  surface(b,mid?34:16,13,cheek,(u,t)=>blend(trim,paint,.296+.637*wave(u)*wave(t)),LACQUER,{stamp:FOLIO.wings});
  for(const t of [0,1])welt(b,mid?31:16,u=>cheek(u,t),u=>A*(.103+.254*wave(u)),gold,GOLD);
  const eye=add(cheek(.352,.54),[0,0,.339*A*f]);
  const lens=(u,v)=>{
   const a=2*v-1,w=wave(u)**.612;
   return add(eye,[L*(.031-.069*u),L*(.014*a*w+.023*(u-.5)),L*f*(.013*w*(1-a*a)+.011*u)]);
  };
  surface(b,22,6,lens,light,MOLTEN);
  for(const d of [0,1])welt(b,18,u=>lens(u,d),A*.146,gold,GOLD,6);
  b.oval(...add(lens(.417,.5),[0,0,.024*f]),A*.131,A*.871,A*.12,dark,IRON,9);
  const brow=[cheek(.133,.489),add(eye,[A*1.413,A*1.766,A*.629*f]),add(eye,[A*-4.337,A*2.073,A*2.447*f]),cheek(.948,.706)];
  blade(b,brow,.737*A,gold,GOLD,22,8,.049*A);
  const horn=[cheek(.466,.803),add(cheek(.58,.921),[0,3.416*A,1.152*A*f]),[-L*.118,.141*L,.121*L*f],[-L*.223,L*.211,L*.113*f]];
  blade(b,horn,1.367*A,trim,LACQUER,24,11,.029*A);
  thread(b,horn.map((p,j)=>add(p,[0,(3-j)*.343*A,f*(3-j)*.163*A])),.291*A,gold,GOLD,near);
  for(let j=0;j<3;j++){
   const low=add(cheek(.443,.196),[-.028*L*j,.319*A,-f*.394*A]);
   b.oval(...low,1.632*A,1.213*A,1.349*A,trim,LACQUER,13);
   const tip=add(low,[L*(-.171+.023*j),L*(.034-.037*j),L*f*(.086+.018*j)]);
   const vane=[low,add(low,[-L*.046,-A*1.132,A*3.997*f]),add(tip,[A*3.148,A*-3.211,0]),tip];
   blade(b,vane,A*(1.813-.395*j),j===1?gold:trim,LACQUER,21,9,.071*A,.419);
   thread(b,vane.map((p,m)=>add(p,[0,A*(3-m)*.411,A*f*(3-m)*.27])),A*.219,gold,GOLD);
  }
 }
 // A nose bridge joins both brows. A real trunnion inside supplies the
 // nozzles; all three point through the lower opening under the visor.
 const mask=(u,t)=>{
  const w=2*t-1;
  return [L*(.046+.148*u),L*(.096-.024*u+.021*wave(u)+.014*u**6-.017*w*w),
   L*w*(.067-.024*u+.01*Math.cos(TAU*u))];
 };
 surface(b,mid?28:15,13,mask,(u,t)=>blend(trim,paint,.828*wave(t)),LACQUER,{stamp:FOLIO.scales});
 for(const t of [0,.418,.582,1])welt(b,24,u=>mask(u,t),t=>A*(.099+.174*wave(t)),gold,GOLD);
 welt(b,16,t=>mask(1,t),.387*A,gold,GOLD);
 for(const f of sides){
  const nose=mask(.932,.5+f*.311);
  b.oval(...nose,.78*A,.612*A,.653*A,gold,GOLD,12);
  b.oval(...add(nose,[.359*A,.237*A,0]),.491*A,.421*A,.391*A,dark,IRON,9);
 }
 k.joint(k,[0,0,0],{type:'dragonJaw'},j=>{
  const chin=(u,t)=>{
   const d=2*t-1,w=wave(u)**.557;
   return [L*(u*.21-.05),L*(-.054-.011*w+.021*d*d+.017*u**4),L*d*(.036+.052*w)];
  };
  for(const f of sides){
   const hook=(u,v)=>{
    const from=chin(u,f>0?1:0);
    const to=add(from,[L*(-.019+.041*u),L*(.013+.071*(1-u)**2+.021*u**6),-f*A*.37]);
    return add(mix(from,to,v),[0,0,A*f*.431*wave(v)]);
   };
   surface(j.b,mid?29:14,8,hook,(u,v)=>blend(trim,paint,.367+.417*wave(v)),LACQUER,{stamp:FOLIO.wings});
   welt(j.b,23,t=>hook(t,1),A*.286,gold,GOLD);
   const hinge=hook(.191,.971);
   j.b.oval(...hinge,1.117*A,1.119*A,.761*A,gold,GOLD,13);
   j.b.oval(...add(hinge,[0,0,A*.531*f]),.776*A,.776*A,.371*A,trim,LACQUER,12);
   for(const u of [.281,.571,.737,.897]){
    const p=hook(u,.904);
    const q=add(p,[A*.519,A*.991,.143*A*f]);
    j.b.tube(p,q,.337*A,gold,GOLD,8,.041*A);
   }
  }
  surface(j.b,mid?25:13,9,chin,(u,t)=>blend(trim,paint,.177+.722*wave(t)),LACQUER,{stamp:FOLIO.feather});
  for(const d of [0,1])welt(j.b,23,u=>chin(u,d),.347*A,gold,GOLD);
  for(const d of [0,1])welt(j.b,13,u=>chin(d,u),.29*A,gold,GOLD);
 });
 for(let i=0;i<DRAGON.nozzles;i++){
  const length=(i===1?.208:.186)*L;
  const radius=i===1?L*.016:L*.013;
  k.joint(k,[0,0,(i-1)*L*.026],{type:'oilTap',i},j=>{
   const q=t=>[t*length,0,0];
   j.b.tube(q(-.137),q(.987),radius*1.118,dark,HOT_STEEL,16,radius*.926);
   for(const d of [.236,.522,.717,.943])j.b.tube(q(d-.041),q(d+.043),radius*1.163,gold,GOLD,16);
   j.b.tube(q(.983),q(1),radius*1.041,paint,FIRECLAY,14);
   j.b.tube(q(1),q(1.006),radius*.78,light,MOLTEN,16);
   j.b.tube(q(1.006),q(1.008),radius*.591,dark,IRON,15);
  });
 }
}
export function yawHead(item,part,t,preview,active){
 const {mesh,action:a}=part,v=item.v;
 if(!active)part.start=null;
 if(preview&&active)part.start??=t;
 const elapsed=preview&&active?t-part.start:0;
 const age=active?(preview?elapsed%5.661:v.castAge||0):-1;
 const plan=preview?{barrier:Math.floor(elapsed/5.661)%2,aim:0}:v.valve;
 const p=jetPose(plan,age);
 if(a.type==='dragonHead'){
  mesh.rotation.y=-p.yaw;
  item.breathAge=age;item.trialPlan=plan;
 }else if(a.type==='dragonJaw')mesh.rotation.z=-p.open*.196;
 else mesh.rotation.set(0,-p.spread*(a.i-1),p.tilt,'YXZ');
}

function gorget(k,f){
 const {s,L,A,H,B,b,mid,deck,paint,trim,light,gold}=k;
 const neck=throat(s);
 const root=deck(.023,.677*f,2.041*A);
 const tail=add(deck(.496,.321*f),[.017*L,-2.687*A,A*.237*f]);
 // The swept coaming joins the armour to the slewing ring, leaving a circular
 // opening between the fixed pipes and the moving jaw.
 const brace=(u,t)=>{
  const toe=[root,deck(.321,f*.911),add(tail,[-.091*L,A*3.761,2.092*f]),tail];
  const rim=[root,add(neck,[L*-.118,A*1.672,4.669*A*f]),add(neck,[A*1.441,A*1.362,6.419*A*f]),tail];
  const p=mix(bezier(toe,u),bezier(rim,u),t);
  return add(p,[0,0,f*A*(1.027*wave(t)+.527)*wave(u)]);
 };
 surface(b,mid?33:18,12,brace,(u,v)=>blend(paint,trim,.19+.599*wave(v)),LACQUER,{stamp:FOLIO.feather});
 for(const v of [0,.827,1])welt(b,31,t=>brace(t,v),t=>A*.24*wave(t)**.647,gold,GOLD);
 const tail2=[k.skin(.468,f,.446),add(k.skin(.493,f,3.166),[L*.051,-3.271*A,1.793*f]),tail];
 const rim2=(u,t)=>mix(k.section(.456+.043*u,f,t),bezier(tail2,t),u);
 surface(b,13,12,rim2,paint,LACQUER,{stamp:FOLIO.scales});
 welt(b,14,t=>rim2(1,t),A*.191,gold,GOLD);
 for(let i=0;i<3;i++){
  const base=add(brace(.723-.083*i,.418),[A*.091,.672*A,f*.023]);
  const point=add(base,[-A*(10.123+i*.883),A*(3.426+i*.931),A*(3.229+i*.337)*f]);
  const skirt=[base,add(base,[A*1.382,4.836*A,1.961*f]),add(point,[A*5.423,-1.662*A,0]),point];
  blade(b,skirt,A*(2.559-i*.314),trim,LACQUER,19,9,.037*A,.48);
  thread(b,skirt.map((p,j)=>add(p,[0,(3-j)*.396*A,(3-j)*.331*A*f])),.214*A,gold,GOLD);
 }
}
