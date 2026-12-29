import { PI,TAU,lerp,clamp } from '../math.js';
import {Forge,add,sub,mix,unit,shade,blend,GOLD,IRON,WOOD,LAMP,GLASS,IVORY,LACQUER,CORD,CABIN,BIOLUM,PLANK} from './forge.js';
import {path,bezier,surface,vec,bone,night,sun} from './sculpt.js';
import {band,thread,welt,blade} from './scrollwork.js';
import {sides,wave,plating,ends,scallop} from './yard.js';
import {wheel,drum,goose} from './hoists.js';
import {deckRail,lantern,capstan,grate,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,pennantStaff} from './sailmaker.js';
import {FOLIO} from './inlay.js';

// The four telescoping bottom braces are always below the keel of a ship entering
// the wet berth. Hull slides, gun origins and fittings retain the same local axes.
export function floatingDock(k){
 const {b,A,B,L,dark,trim,gold,light,base,extension,joint}=k;
 for(const x of [-.377,-.11,.111,.377]){
  const p=x*L,y=-6.12;
  b.box(p,y,0,2.761*A,.873*A,base*1.626,dark,IRON);
  for(const j of [-1,1]){
   b.tube([p+1.406*j,y,-.792*base],[p+1.406*j,y,.792*base],.487*A,gold,GOLD,9);
  }
 }
 for(const f of sides){
  joint(k,[0,0,f*base],{type:'spread',span:f*extension,angle:0},d=>{
   const {b,paint,trim,pale,skin,deck,section,rim,near,mid,outfit,glow}=d;
   for(const x of [-.377,-.11,.111,.377]){
    const y=-6.12;
    b.box(x*L,y,-.542*base*f,1.821*A,.671*A,base*1.311,trim,LACQUER);
    b.cyl(x*L,y+.834,0,.92*A,3.626,dark,IRON,8);
   }
   plating(d,f,{white:false,wood:0x7c5141,edge:trim,rail:.763,mantlet:trim,gunmetal:gold,under:0x165356,boat:-.202});
   plating(d,-f,{inside:true,white:false,under:0x153b3c,main:0x21535e,edge:dark,rail:.589,walk:true});
   ends(d,{seal:FOLIO.ginkgo});
   scallop(d,f,{end:.236,start:.497,sink:.032,ht:.969,rake:1.716,flare:.904,base:trim,accent:0x107979,material:LACQUER});
   scallop(d,f,{start:-.496,end:-.308,sink:.057,ht:.956,base:trim,accent:paint,material:LACQUER});
   // The fan-shaped braces below each crane run uninterrupted to a waterline saddle.
   const brackets=[-.228,-.012,.192];
   for(const [i,x] of brackets.entries()){
    const w=i===1?.094:.077;
    const fan=(u,t)=>{
     const breadth=w*(.704+.296*t**.726);
     const a=x+(u-.5)*2*breadth+.024*t;
     const y=.067+t*(.848+.107*Math.abs(Math.cos(u*PI*4)))+.087*(1-t)*(1-wave(u));
     return section(a,f,y,A*(.183+.504*wave(t)+.371*wave(u)+.071*Math.sin(11*u)*wave(t)));
    };
    if(i===1){
     surface(b,mid?33:15,mid?15:7,fan,(t,u)=>blend(0x106d65,trim,.196+.419*wave(u)),LACQUER,{stamp:FOLIO.ginkgo,remap:(u,t)=>[u,1-t]});
     for(const v of [0,1])welt(b,mid?33:17,t=>fan(t,v),t=>A*(.082+.141*wave(t)),gold,GOLD,6);
     if(mid)for(let j=0;j<=8;j++)welt(b,13,t=>fan(j/8,t),.066*A,gold,GOLD,5);
    }
    const p=deck(x,0,.063);
    const crank=craneRail(d,x,f,i);
    const heel=add(crank,[0,1.133*A,0]);
    b.tube(crank,heel,2.414*A,trim,LACQUER,16,2.031*A);
    b.tube(add(heel,[0,-.513*A,0]),heel,2.47*A,gold,GOLD,12,2.237*A);
    crane(d,heel,f,i);
    if(mid)for(const side of sides)capstan(b,deck(x+.065*i*.38+.034,f*side*.822),.489*A,near,gold);
   }
   const end=deck(.389,0,.046);
   deckhouse(d,end,L*.079,B*.407,L*.033,{cap:.582,windows:12,glassRoof:true,roof:0x42b4bb});
   const high=deck(-.367,0,.014*L);
   const p0=deckhouse(d,high,L*.101,B*.393,L*.051,{cap:.687,windows:15,glassRoof:true,roof:0x69a796});
   const tower=crownGallery(d,add(p0,[-.011*L,-.019*L,0]),L*.058,B*.287,L*.041,f>0?2:1);
   const top=add(tower,[-1.12,.059*L,0]);
   pennantStaff(d,tower,top,.151,.177);
   stay(d,top,deck(-.472,-.672*f),.051,.217);
   // A shallow intake on the outside keeps smoke off the patients.
   if(mid){
    const p=deck(-.314,f*.533,.12);
    const duct=add(p,[-.027*L,.102*L,.121*B*f]);
    const ctrl=[p,add(p,[-.008*L,.049*L,.179*B*f]),duct];
    welt(b,16,u=>bezier(ctrl,u),u=>A*(.943-.21*wave(u)),dark,LACQUER,11);
    for(const t of [.324,.596,.863])b.tube(bezier(ctrl,t),bezier(ctrl,t+.039),A*.981,gold,GOLD,10);
    const q=add(duct,[-.337,.471,0]);
    b.tube(duct,q,1.136*A,gold,GOLD,12,1.049*A);
    b.tube(q,add(q,[-.041,.046,0]),.829*A,dark,IRON,12);
   }
   for(const x of [-.451,-.277,.078,.296,.479]){
    const plinth=deck(x,f*.83);
    if(near&&x<.41)grate(b,deck(x,0),L*.041,B*.468,gold,true);
    if(mid){
     const shaft=add(plinth,[0,A*1.341,0]);
     b.tube(plinth,shaft,.131*A,gold,GOLD,7);
     lantern(b,shaft,.341*A,gold,light,near);
    }
   }
   gangway(d,f);
   // Powered rollers guide the keel to the middle instead of scraping the plating.
   for(let j=0;j<11;j++){
    const x=lerp(-.421,.429,j/10);
    const p=skin(x,-f,2.441,.213);
    const rod=y=>add(p,[0,y,0]);
    b.tube(rod(-1.213),rod(1.418),.404*A,dark,IRON,8);
    if(mid)for(const v of [-1.119,1.207])b.tube(rod(v),rod(v+.147),.484*A,gold,GOLD,9);
   }
  });
 }
}
function crane(k,heel,f,i){
 const {L,A,near,mid,gold,paint,trim,dark,light,pale,joint}=k;
 const r=L*(.169-.006*i),h=L*(.214-.019*i)*(k.outfit.drive===3?1.158:1);
 joint(k,heel,{type:'cradle',side:f,index:i},g=>{
  const {b}=g;
  const end=[r,h,0];
  const crest=[[r*-.091,-A*.318,0],[-.048*r,h*.682,0],[r*.479,h*1.114,0],end];
  const lower=[[.213*r,-.317*A,0],[r*.36,h*.56,0],[r*.546,h*.901,0],end];
  const foil=goose(g,null,crest,lower,{depth:.741*A,painted:trim,base:0x147e76,stamp:FOLIO.ginkgo});
  const shaft=t=>[.069*r,.779*A,t*A];
  b.tube(shaft(-1.129),shaft(1.129),1.331*A,dark,LACQUER,13);
  for(const d of sides){
   wheel(b,shaft(d*1.026),A*1.343,g,near,mid,{geared:mid,sectors:7,cap:.217,tyre:.139});
   const mm=add(end,[-.29,-.18,A*.597*d]);
   wheel(b,mm,.611*A,g,near,mid,{sectors:6});
   if(mid)stay(g,shaft(1.119*d),add(foil(.47,.561,d),[0,0,.463*A*d]),.061,.039);
  }
  const cable=add(end,[-.421,-.352,0]);
  // A four-point cradle hangs on two sheaves. The length animation is synchronized
  // with the bridle position instead of letting a suspended hook float in space.
  const rope=new Forge(164+i,k.lod),block=new Forge(197+i,k.lod);
  const distance=h*.343;
  for(const d of sides)rope.tube([0,0,.553*A*d],[0,-distance,.185*A*d],.083*A,dark,CORD,6);
  const beam=t=>[r*.139*t,-.157*h,0];
  block.oval(0,0,0,.311*A,.39*A,.316*A,gold,GOLD,8,6);
  for(const d of sides){
   block.tube([0,0,.174*A*d],beam(d),.084*A,gold,GOLD,6);
   block.oval(...beam(d),.178*A,.22*A,.231*A,light,BIOLUM,7,4);
   const tip=add(beam(d),[0,-.72*A,0]);
   blade(block,[beam(d),add(tip,[.416*A*d,0,0]),tip,add(tip,[-.439*A*d,.311*A,0])],.161*A,gold,GOLD,9,6,.087*A);
  }
  block.tube(beam(-1),beam(1),.172*A,dark,IRON,7);
  g.moving(rope,cable,{type:'hoist',index:i,length:distance,fixed:true});
  g.moving(block,add(cable,[0,-distance,0]),{type:'hoist',index:i,length:distance});
 });
}


function craneRail(k,x,f,i){
 const {b,A,B,L,near,mid,gold,trim,paint,dark,glow,deck,rim,skin}=k;
 // A pair of I-section girders take the lifting moment all the way to the keel.
 // Consecutive foundations share one raised runway with a ribbed workshop behind.
 const center=deck(x,0,.027*L);
 const stool=(u,t)=>{
  const a=u*TAU,span=1.123-.56*t**.71;
  return add(center,[Math.cos(a)*span*L*.073,L*(-.03+.031*t),Math.sin(a)*span*B*.389]);
 };
 surface(b,mid?27:16,8,stool,(u,t)=>blend(dark,trim,.273+.437*wave(t)),LACQUER,{wrapU:true});
 for(const v of [.148,.739,1])welt(b,mid?27:13,u=>stool(u,v),A*.137,gold,GOLD,6);
 if(mid)for(let j=0;j<14;j++){
  const u=j/14;
  welt(b,9,t=>stool(u,t),t=>A*(.16-.08*t),gold,GOLD,5);
  if(j%2===1)lantern(b,stool(u+.035,.476),.22*A,gold,glow,near);
 }
 for(const d of sides){
  const lower=deck(x+.081*d,f*.874);
  const upper=add(center,[L*.018*d,0,B*.202*f]);
  const high=[lower,add(lower,[-L*.034*d,.04*L,-.126*B*f]),upper];
  const low=[lower,deck(x,.48*f,.211),upper];
  const cast=(u,v)=>add(mix(bezier(high,u),bezier(low,u),v),[0,0,.62*A*f*wave(v)*wave(u)]);
  surface(b,18,7,cast,(u,t)=>blend(trim,paint,.69*wave(u)),LACQUER,{stamp:FOLIO.branch});
  for(const z of [0,1])welt(b,17,t=>cast(t,z),.108*A,gold,GOLD,6);
 }
 if(i===1)for(const d of sides){
  const edge=t=>deck(lerp(-.244,.244,t),.596*d,.167*A);
  const upper=t=>add(edge(t),[0,.81*A,0]);
  welt(b,37,edge,.236*A,dark,IRON,7);welt(b,37,upper,.131*A,gold,GOLD,6);
  for(let j=0;j<=30;j++){
   const p=edge(j/30),q=upper(j/30);
   b.tube(p,q,.111*A,trim,LACQUER,6);
  }
 }
 return center;
}
function gangway(k,f){
 const {b,joint,L,A,B,deck,base,near,trim,paint,dark,gold,light}=k;
 // A two-leaf bridge locks the halves underway and opens when receiving a guest.
 const bearing=deck(-.453,-.741*f,.361*A),width=L*.046;
 const reach=base-Math.abs(bearing[2])-.107;
 const foot=x=>add(bearing,[x,0,0]);
 b.tube(foot(-width),foot(width),.447*A,gold,GOLD,8);
 joint(k,bearing,{type:'bridge',side:f},q=>{
  const {b}=q;
  const p=(d,t,h=0)=>[width*d,h,-reach*t*f];
  b.box(0,0,-reach*.5*f,width*2,.276*A,reach,0x6f4831,PLANK);
  for(const d of sides){
   const rail=t=>p(d,t,.256*A);
   deckRail(b,rail,reach,gold,dark,near,.684*A,6);
   const arch=t=>p(d,t,-.456*A*wave(t));
   welt(b,12,arch,.219*A,trim,LACQUER,6);
   b.tube(p(d,0),p(d,1),.113*A,gold,GOLD,6);
   lantern(b,p(d,.929,.969*A),.172*A,gold,light,near);
  }
  if(near)for(let i=0;i<8;i++)b.line(p(-1,i/8,.161*A),p(1,i/8,.161*A),.033*A,gold,GOLD);
 });
}
