import {staticMesh} from './staticMesh.js';
// Authored reveal geometry attached to the original town's local axes.
// Dimensions come from the same lot records. No change to the port footprint.
import {Forge,shade,blend,WOOD,STONE,GLASS,IRON,GOLD,ROOF} from '../forge.js';
import {townLots} from '../townLots.js';
import {shedRoofHeights} from '../quayJoinery.js';
import {shores,groundSample} from '../../game/archipelago.js';
const brass=0xba8043,cedar=0x61432e,driftwood=0xa97848,iron=0x273534,oak=0x876344,cream=0xe0cfb2,limestone=0xeeddbf,slate=0x245664;
const PI=Math.PI,TAU=2*PI,cos=Math.cos,sin=Math.sin;
const lerp=(a,b,t)=>a+(b-a)*t;
const space=(b,x,y,z,a=0,slope=0)=>{
 const C=cos(a),S=sin(a);
 const p=(u,h,v)=>[x+u*C+(v-slope*h)*S,y+h,z+(v-slope*h)*C-u*S];
 const rail=(u,h,v,w,H,D,color=oak,m=WOOD)=>b.box(...p(u,h,v),w,H,D,color,m,-a);
 // Stone or timber stock with a sloped arris. The back is in the wall.
 const faced=(u,Y,V,w,h,d,c,m=STONE,r=.047)=>{
  const z1=V+d-r;
  r=Math.min(r,Math.min(w,h)*.38,d*.88);
  const quad=(v,t)=>[p(u-w/2+t,Y-h/2+t,v),p(u+w/2-t,Y-h/2+t,v),p(u+w/2-t,Y+h/2-t,v),p(u-w/2+t,Y+h/2-t,v)];
  const lo=quad(V,0),lip=quad(z1,0),front=quad(V+d,r);
  b.quad(...front,c,m);
  for(let i=0;i<4;i++){
   let j=(i+1)%4,L=i===0?.55:i===2?1:.86;
   b.quad(lo[i],lo[j],lip[j],lip[i],shade(c,L*.87),m);
   b.quad(lip[i],lip[j],front[j],front[i],shade(c,L*1.2),m)
  }
 };
 return {p,rail,faced}
};
function frontage(b,q,side){
 const {x,y,z,w,h,d,row,shop}=q,front=!side,width=front?w:d;
 const high=row<2&&front,levels=h>22?4:h>=15?3:2,cols=front?width>17?5:3:2,cell=width/cols,floor=h/levels;
 const {p,rail,faced}=space(b,x+side*w/2,y,z+(front?d/2:0),side*PI/2);
 const plaster=shade(q.render,q.tint),edge=blend(cream,plaster,.16),casing=blend(cedar,0x1d4144,row===1?.49:.26);
 const skin=(l,r,bottom,top)=>{
  if(r-l<.001||top-bottom<.001)return;
  b.quad(p(l,bottom,.269),p(r,bottom,.269),p(r,top,.269),p(l,top,.269),plaster,STONE)
 };
 const eave=q.form==='hip'||q.form==='turret'?h-.44:q.form==='pitch'?h-.28:h-.04;
 if(front||row<1){
  rail(0,eave-.106,.25,width+.98,.32,1.23,cedar);
  rail(0,eave-.28,.423,width+.91,.168,.73,shade(edge,.86),STONE);
  rail(0,eave-.405,.253,width+.45,.113,.513,casing);
  if(front&&q.form!=='hip'&&q.form!=='turret'&&q.form!=='pitch'){
   const H=h+q.rise;
   for(const s of [-1,1]){
    const from=p(0,H-.13,.628),end=p(s*(w/2+.61),h-.13-.61*q.rise/(w/2),.628);
    b.line(from,end,.23,edge,STONE);
    b.line(p(0,H-.4,.59),p(s*(w/2+.45),h-.4-.45*q.rise/(w/2),.59),.14,cedar,WOOD)
   }
  }
  for(const s of [-1,1]){
   rail(s*(width*.5-.12),eave*.5,.141,.355,eave,.45,blend(edge,casing,.34),STONE);
   if(high){
    const X=s*(width*.5-.44);
    b.tube(p(X,.49,.455),p(X,eave-.46,.455),.083,0x5b675d,IRON,6);
    for(let k=0;k<=levels;k++)rail(X,k?(k===levels?eave-.65:floor*k):.67,.459,.22,.164,.24,brass,IRON);
   }
  }
 }
 for(let j=0;j<levels;j++){
  const lo=j*floor,hi=j===levels-1?eave:lo+floor;
  if(j){
   rail(0,lo,.332,width,.21,.26,casing);
   if(front)rail(0,lo+.129,.344,width+.08,.083,.313,shade(edge,.9),STONE)
  }
  for(let i=0;i<cols;i++){
   const u=(i-(cols-1)*.5)*cell,Y=floor*(j+.5),L=u-cell/2,R=u+cell/2;
   const door=front&&!j&&i===Math.floor(cols/2)+q.door;
   const r=door?Math.min(1.25,cell*.32):shop&&front&&!j?cell*.354:Math.min(cell*.259,1.03);
   const U=u-r,V=u+r,a=door?.086:Y-1.17,c=door?3.29:Y+1.1;
   skin(L,U,lo,hi);skin(V,R,lo,hi);skin(U,V,lo,a);skin(U,V,c,hi);
   if(!door)rail(u,a-.55,.18,cell-.032,.82,.183,shade(plaster,.967),STONE);
   if(!door&&j===0)rail(u,.267,.299,cell-.026,.486,.186,0x9d896f,STONE);
   const jambs=door?.216:.144;
   for(const s of [-1,1]){
    rail(u+s*(r+.046),(a+c)/2,.233,jambs,c-a+.28,.358,door?cedar:casing);
    rail(u+s*(r+.143),(a+c)/2,.333,.087,c-a+.34,.178,door?edge:cream,STONE)
   }
   rail(u,c+.048,.269,r*2+.36,.19,.338,casing);
   if(high||door)faced(u,c+.253,.12,r*2+.565,.218,.447,edge);
   if(door){
    const dw=2*r/8;
    for(let index=0;index<8;index++){
     const dd=index<4?index:index+1;
     rail(U+(index+.5)*dw,(a+c)/2,.171,dw-.016,c-a-.085,.043,shade(cedar,.72+.076*dd))
    }
    for(let h of [.71,2.79])rail(u,h,.232,r*2-.07,.179,.094,iron,IRON);
    rail(u,1.63,.231,.1,3.16,.075,iron,IRON);
    for(let s of [-1,1])rail(u+s*.231,1.3,.255,.1,.324,.19,brass,GOLD)
   }else{
    if(high)faced(u,a-.069,.045,r*2+.62,.256,.655,limestone);
    else rail(u,a-.069,.309,r*2+.5,.23,.551,edge,STONE);
    rail(u,Y,.195,.105,c-a,.166,casing);
    rail(u,c-.7,.196,r*2,.097,.167,casing);
    if(high)rail(u,c-.7,.29,r*2,.042,.032,edge,WOOD);
    if(high&&front&&j>0&&i===0&&cell>4.05&&j!==levels-1&&q.use!=='cloth'){
     for(let s of [-1,1]){
      const X=u+s*(r+.608);
      rail(X,Y,.435,.713,2.23,.125,slate);
      for(let k=0;k<9;k++)rail(X,Y-.937+.226*k,.528,.631,.145,.092,shade(slate,1.48))
     }
    }
   }
  }
 }
 if(front){
  const n=Math.round(width/2.2);
  for(let i=0;i<=n;i++){
   const X=(i/n-.5)*(width-.956);
   rail(X,eave-.479,.455,.175,.344,.703,cedar);
   b.line(p(X,eave-.894,.292),p(X,eave-.471,.774),.092,cedar,WOOD)
  }
 }
}
// Overlapping slate courses, each with a projecting lower lip. Ridge and eave
// stay on the source roof profile. Flashing and skylights remain above it.
function course(b,p,u,v,rise,run,n,tone,flip=false){
 for(let j=0;j<n;j++){
  const Y=rise*j/n,N=rise*(j+1)/n,S=run*j/n,T=run*(j+1)/n;
  const left=typeof u==='function'?u(j/n):u,right=typeof v==='function'?v(j/n):v;
  const L=typeof u==='function'?u((j+1)/n):u,R=typeof v==='function'?v((j+1)/n):v;
  const a=p(left,S,Y+.108),c=p(right,S,Y+.108),d=p(R,T,N+.019),e=p(L,T,N+.019);
  const quad=(points,col,kind)=>b.quad(...(flip?points.reverse():points),col,kind);
  const col=shade(tone,.91+.09*sin(j*7.03));
  if(R-L>.01)quad([a,c,d,e],col,ROOF);else b.tri(a,c,d,col,ROOF);
  quad([p(left,S,Y+.008),p(right,S,Y+.008),c,a],shade(col,.54),ROOF)
 }
}
function tiles(b,q){
 const {form,x,y,z,w,h,d,rise,tile}=q;
 const Y=y+h,hip=form==='hip'||form==='turret',across=form==='pitch',bisect=form==='turret';
 for(const s of [-1,1]){
  if(hip){
   const apex=bisect?3.16:w*.269,Z=bisect?3.16:0,r=rise-.0,H=(bisect?3.58:r)+.44,L=d/2+.65-Z;
   const W=t=>lerp(w/2+.65,apex,t);
   course(b,(u,v,g)=>[x+u,Y-.44+g,z+s*(L+Z-v)],t=>-W(t),W,H,L,Math.ceil(H/.435),tile,s<0);
   const span=t=>lerp(d/2+.65,Z,t);
   course(b,(u,v,g)=>[x+s*(w/2+.65-v),Y-.44+g,z+u],t=>-span(t),span,H,w/2+.65-apex,Math.ceil(H/.435),tile,s>0);
  }else{
   const a=(across?d:w)/2,c=(across?w:d)/2,end=a+.71,outer=c+.678,drop=-.71*rise/a;
   const map=(u,v,g)=>across?[x+u,Y+drop+g,z+s*(end-v)]:[x+s*(end-v),Y+drop+g,z+u];
   course(b,map,-outer,outer,rise-drop,end,Math.ceil((rise-drop)/.43),tile,across?s<0:s>0);
   for(let i=-1;i<=1;i++)b.line(map(i*outer*.93,0,.16),map(i*outer*.93,end,rise-drop+.15),.08,shade(tile,.81),ROOF);
  }
 }
 if(!hip){
  const along=(across?w:d)/2+.79;
  b.tube(across?[x-along,Y+rise+.12,z]:[x,Y+rise+.12,z-along],across?[x+along,Y+rise+.12,z]:[x,Y+rise+.12,z+along],.17,shade(tile,1.37),ROOF,7)
 }
}
function sheds(b,q){
 for(const s of [-1,1]){
  const y=q.y-.11,z=q.z,Z=z+10.5,span=47/3,half=span/2;
  for(let i=-1;i<=1;i++){
   const x=s*58+span*i;
   const {eave,ridge,apex}=shedRoofHeights(s,0,i);
   // Original inclined skylights. Ribs terminate on the metal frame, not on the glass.
   if(Math.abs(apex)<.001){
    for(const side of [-1,1])for(const bay of [-1,0,1]){
     if(bay&&ridge-eave<=5)continue;
     const v=bay*6.69;
     const top=(r,t)=>[x+side*r,y+ridge-(ridge-eave)*r/half+.208,z+v+t];
     for(const r of [1.362,2.543,3.781,5.154,6.535])b.line(top(r,-1.801),top(r,1.801),.073,0x31423f,IRON);
     for(const f of [0,-1.691,1.691])b.line(top(1.342,f),top(6.513,f),.074,0x436164,IRON);
    }
   }
   const rear=space(b,x,y,Z);
   const {p,rail,faced}=rear;
   rail(0,13.703,.462,span+.028,.24,1.11,cedar);
   faced(0,13.93,.283,span-.32,.294,.803,driftwood,WOOD);
   rail(0,9.38,.228,span-.12,.282,1.044,cedar);
   rail(0,9.59,.553,span-.26,.163,.481,limestone,STONE);
   for(let u=-1;u<=1;u+=2){
    for(let j=0;j<4;j++){
     const X=u*(.944+1.759*j);
     rail(X,13.181,.156,1.795,.181,.273,cedar);
     rail(X,10.094,.28,1.766,.239,.565,limestone,STONE);
     rail(X+u*.81,11.63,.171,.142,2.98,.309,cedar);
     rail(X,11.63,.134,.079,2.856,.136,0x66472f);
     rail(X,11.933,.168,1.495,.083,.157,shade(cedar,.66));
    }
    rail(u*7.054,11.608,.124,.349,4.168,.413,oak);
    for(const post of [5.46,7.125]){
     rail(u*post,4.961,.296,.322,7.804,.63,driftwood);
     rail(u*post,1.413,.341,.639,.612,.789,cream,STONE);
     rail(u*post,8.374,.35,.522,.37,.73,cedar)
    }
    const a=p(u*half,eave-.164,.994),c=p(apex,ridge-.166,.994);
    b.tube(a,c,.218,cream,STONE,6);
    b.line(p(u*(half-.65),eave+.025,.904),p(apex,ridge-.493,.889),.154,cedar,WOOD);
    for(let k=1;k<=3;k++){
     const t=k/4,m=lerp(u*half,apex,t),H=lerp(eave,ridge,t);
     if(H>eave+.36&&!(i===0&&s<0&&Math.abs(m)<1.48))
     rail(m,(H+eave)*.5,.224,.149,H-eave-.358,.45,cedar)
    }
    if(apex===0){
     const R=ridge-eave;
     course(b,(U,v,h)=>[x+u*(half-v),y+eave+h,z+U],-11.474,11.474,R,half,Math.ceil(R/.49),s<0?0x237382:slate,u>0)
    }
    const leafX=u*(i?2.501:4.617);
    for(const sign of [-1,1]){
     rail(leafX+sign*2.353,4.797,.715,.235,7.04,.213,oak);
     rail(leafX,4.795+sign*3.294,.756,4.916,.241,.178,shade(oak,1.24));
     b.line(p(leafX-2.223*sign,1.612,.786),p(leafX+2.223*sign,7.97,.786),.151,shade(oak,.919),WOOD)
    }
    for(const v of [2.03,7.49]){
     rail(leafX+u*1.902,v,.815,.787,.217,.129,iron,IRON);
     rail(leafX+u*2.121,v,.891,.113,.169,.101,brass,GOLD);
    }
    b.line(p(u*7.08,7.154,.41),p(u*7.08,8.31,3.52),.102,cedar,WOOD);
    b.line(p(u*7.08,8.31,3.52),p(u*7.08,8.92,.216),.118,cedar,WOOD);
   }
   for(let n=-6;n<=6;n++){
    const U=n*1.142;
    b.line(p(U,8.988,.154),p(U,8.454,3.628),.055,0x346669,IRON)
   }
  }
 }
}
function clockTower(b,l){
 const x=-115,z=l.r-24;
 // Existing face and hands stay in place. True bronze bezels replace a flat edge.
 const mould=(r,h,d,c,mat=STONE,slope=0)=>b.cyl(x,h,z,r,d,c,mat,40,r+slope,false);
 for(const [y,r] of [[9.9,8.166],[17.99,8.13],[24.84,8.14],[30.6,8.495]]){
  mould(r-.11,y-.551,.341,shade(cream,.68),STONE,.335);
  mould(r+.185,y-.336,.132,0xa98962,STONE,.157);
  mould(r+.416,y+.239,.205,limestone,STONE,-.088)
 }
 for(const [y,r,w,h] of [[14.03,7.86,.84,1.83],[21.18,7.56,.68,1.63]]){
  for(let j=0;j<10;j++){
   const a=TAU*j/10,C=cos(a),S=sin(a);
   const {rail,faced}=space(b,x+S*r,y,z+C*r,a,.037);
   faced(0,-h+.08,.037,2*w+.54,.276,.495,limestone);
   faced(0,h-.046,.054,2*w+.418,.288,.41,limestone);
   for(const s of [-1,1])rail(s*w*.831,0,.145,.294,h*2,.287,cream,STONE);
   rail(0,.274,.208,w*1.345,.128,.132,bronzer,WOOD);
   rail(0,0,.216,.109,h*1.397,.128,bronzer,WOOD)
  }
 }
 const frame=(s,u,v,d)=>[x+u,27.85+v,z+s*(6.88+d)];
 for(const s of [-1,1]){
  const ring=(rad,d1,d2,r,c,m)=>{
   for(let i=0;i<48;i++){
    const pt=(j,k,t)=>frame(s,sin(j*TAU/48)*k,cos(j*TAU/48)*k,t);
    b.quad(pt(i,rad,d1),pt(i+1,rad,d1),pt(i+1,r,d2),pt(i,r,d2),c,m)
   }
  };
  ring(2.595,-.13,.51,2.495,0x674631,IRON);
  ring(2.495,.51,.653,2.275,brass,GOLD);
  ring(2.275,.653,.647,2.066,0x674631,IRON);
  ring(2.066,.647,.653,1.977,0xffd782,GOLD);
  ring(1.977,.653,.514,1.881,iron,IRON);
  for(let i=0;i<60;i++){
   const d=i*TAU/60,r=1.812,h=i%5?.117:i%15?.291:.393;
   b.line(frame(s,sin(d)*r,cos(d)*r,.535),frame(s,sin(d)*(r-h),cos(d)*(r-h),.535),i%5?.022:.072,iron,IRON)
  }
  b.tube(frame(s,0,0,.575),frame(s,0,0,.827),.2,brass,GOLD,12)
 }
 for(let k=0;k<20;k++){
  const A=k*TAU/20,P=(r,y)=>[x+r*sin(A),y,z+r*cos(A)];
  b.tube(P(9.34,30.72),P(.65,36.801),.084,0x6b9391,IRON,5,.055);
  b.line(P(6.612,29.771),P(8.835,30.523),.119,cedar,WOOD)
 }
 mould(9.32,30.557,.202,0x43676b,IRON,.087);
 mould(9.15,30.31,.188,0x845b38,WOOD,.169);
 mould(9.161,30.418,.089,0xe4c181,GOLD,.128);
 mould(.981,36.586,.347,brass,GOLD,-.227)
}
const bronzer=0x57503e;
function crown(b,l){
 const z=l.r-113,y=groundSample(l,0,z).height+3;
 const ring=(Y,a,to,r,h,c,m=STONE)=>b.cyl(0,y+Y+h*.5,z,a,h,c,m,32,r,false);
 // Existing 2.02 m doorway and 8.32 m pediment. Nested reveals and
 // undercuts provide parallax and a shadow even with the sky turned off.
 const front=z+20.66;
 const door=space(b,0,y,z+14*cos(PI/16),0,cos(PI/16)*2/33);
 const porch=space(b,0,y,front);
 const stone=0xd6b996;
 const signY=10.84+1.38;
 const circle=(r,c,d,thick,N=36)=>{
  const pp=a=>porch.p(r*sin(a),signY+r*cos(a),d);
  for(let i=0;i<N;i++)b.tube(pp(i*TAU/N),pp((i+1)*TAU/N),thick,c,GOLD,7,thick,false)
 };
 b.tube(porch.p(0,signY,.212),porch.p(0,signY,.241),.81,0x213c41,IRON,32);
 circle(.838,brass,.242,.056);circle(.685,0xf6cb7d,.264,.019);
 for(let i=0;i<8;i++){
  const a=PI*i/4,point=(u,m)=>porch.p(u*cos(a)+m*sin(a),signY+m*cos(a)-u*sin(a),.268);
  b.tri(point(-.104,.103),point(.104,.103),point(0,i%2?.394:.646),i%2?0xc89e58:0xffdfa3,GOLD);
 }
 b.tube(porch.p(0,signY,.266),porch.p(0,signY,.377),.137,brass,GOLD,12,.086);
 porch.faced(0,10.298,-.056,16.9,.35,.34,stone);
 porch.faced(0,10.051,-.012,16.74,.123,.28,0x416773,IRON,.02);
 for(let i=-13;i<=13;i++)porch.rail(i*.566,9.94,.028,.203,.152,.28,cream,STONE);
 for(const s of [-1,1]){
  const X=6.22*s,Z=front-1.67;
  const rim=(Y,R,h,c,T=R)=>b.cyl(X,y+Y,Z,R,h,c,STONE,24,T,true);
  rim(.862,1.276,.12,stone,1.243);
  rim(.956,1.258,.082,cream,1.193);
  rim(1.045,1.116,.144,stone,1.153);
  rim(1.184,1.182,.157,cream,1.053);
  rim(1.282,1.074,.068,stone);
  rim(5.01,1.061,7.49,cream,.908);
  rim(8.789,.986,.172,stone,.956);
  rim(8.927,1.063,.106,cream,1.093);
  rim(9.047,1.069,.181,stone,1.235);
  b.box(X,y+9.323,Z,2.774,.243,2.734,cream,STONE);
  for(let m=0;m<12;m++){
   const a=m*PI/6,A=(R,H)=>[X+R*sin(a),y+H,Z+R*cos(a)];
   b.tube(A(1.044,1.441),A(.9,8.553),.052,stone,STONE,7,.043)
  }
  const tx=s*1.99;
  door.faced(tx,4.035,.183,.379,7.469,.431,stone);
  door.faced(tx,7.626,.105,.587,.316,.702,cream);
  door.faced(.877*s,3.832,.141,1.613,6.828,.124,0x70422e,WOOD,.032);
  for(const L of [1.48,3.191,5.178,6.852]){
   door.faced(s*.867,L,.249,1.349,1.328,.08,0x412420,WOOD,.027);
   door.faced(s*.867,L,.322,1.188,1.173,.052,0x995933,WOOD,.032)
  }
  for(const H of [.583,2.288,4.098,6.074,7.544]){
   door.rail(s*1.291,H,.304,.86,.124,.091,0x393939,IRON);
   for(const m of [.991,1.284,1.576])b.tube(door.p(m*s,H,.342),door.p(m*s,H,.406),.044,brass,GOLD,7)
  }
  door.faced(.331*s,3.635,.344,.25,.608,.114,iron,IRON,.041);
  b.tube(door.p(.331*s,3.65,.419),door.p(.331*s,3.65,.597),.081,brass,GOLD,11,.066);
  // The compact bronze bosses pick up grazing light at the lower end of the pennants.
  b.tube([4.75*s,y+2.873,z+13.442],[4.75*s,y+2.873,z+13.629],.18,0xa67d3f,GOLD,12,.136)
 }
 for(let j=0;j<15;j++){
  const at=(n,R,t)=>door.p(R*cos(PI*n/15),7.72+R*sin(PI*n/15),t);
  const a=j+.015,d=j+.985,c=j%2?cream:stone,to=j===7?.838:.628,R=j===7?2.418:2.216;
  b.quad(at(a,1.794,to),at(a,R,to),at(d,R,to),at(d,1.794,to),c,STONE);
  for(const r of [1.794,R])b.quad(at(a,r,.069),at(a,r,to),at(d,r,to),at(d,r,.069),shade(c,.91),STONE);
  for(const i of [a,d])b.quad(at(i,1.794,.076),at(i,R,.076),at(i,R,to),at(i,1.794,to),c,STONE);
 }
 // Pilaster light stops, returned architraves, arched sashes and cornice.
 for(const j of [0,1,2]){
  const Y=j*11,R=14-2*j/3;
  if(j){
   ring(Y-.268,R+.143,0,R+.543,.32,0x927b60);
   ring(Y+.044,R+.59,0,R+.61,.165,limestone);
   ring(Y+.701,R+.47,0,R+.517,.153,cream)
  }
  for(let i=0;i<16;i++){
   if(!i&&!j)continue;
   const a=i*TAU/16,radius=14*cos(PI/16);
   const {p,rail,faced}=space(b,radius*sin(a),y,z+radius*cos(a),a,cos(PI/16)*2/33);
   const low=Y+3.19,top=Y+8.36;
   for(const s of [-1,1]){
    rail(s*1.173,(low+top)/2,.196,.281,top-low,.407,cream,STONE);
    rail(s*1.184,top-.076,.29,.469,.216,.529,limestone,STONE);
    rail(s*1.27,(low+top)/2,.442,.069,top-low,.079,0xc89f68,STONE);
   }
   rail(0,low+3.39,.229,1.99,.142,.238,0x4b4e43,WOOD);
   rail(0,low+1.726,.232,1.99,.078,.219,0xc3a467,WOOD);
   rail(0,(low+top+1)/2,.232,.139,top-low+1,.153,0xf8dfab,WOOD);
   if((j<2||i%2===0)&&(j||!(i===1||i===15)))faced(0,low+.054,.076,2.967,.316,.54,limestone);
   for(let k=0;k<12;k++){
    const pt=(n,r,t)=>p(cos(n*PI/12)*r,top+sin(n*PI/12)*r,t);
    const stone=k===5||k===6?0xf3d399:k%2?0xe8cda1:0xd1b38a;
    b.quad(pt(k,1,.46),pt(k,1.358,.46),pt(k+1,1.358,.46),pt(k+1,1,.46),stone,STONE);
    b.quad(pt(k,1,.128),pt(k,1,.46),pt(k+1,1,.46),pt(k+1,1,.128),shade(stone,.806),STONE);
    b.quad(pt(k,1.358,.031),pt(k+1,1.358,.031),pt(k+1,1.358,.46),pt(k,1.358,.46),stone,STONE);
    if(k%3===0)b.line(p(0,top,.25),pt(k,1.013,.25),.059,0x5d583b,IRON)
   }
   const phi=a+PI/16;
   space(b,14*sin(phi),y,z+14*cos(phi),phi,2/33).rail(0,Y+5.76,.034,.404,10.445,.339,0xdbc39d,STONE)
  }
 }
 ring(30.421,12.46,0,12.919,.432,cream);
 ring(31.705,16.169,0,16.188,.228,limestone);
 ring(31.943,16.08,0,16.05,.157,0xc89e65,WOOD);
 for(let i=0;i<48;i++){
  const a=i*TAU/48,P=(r,H)=>[r*sin(a),y+H,z+r*cos(a)];
  b.line(P(12.391,30.239),P(15.566,31.64),.193,cream,STONE)
 }
}
export function* enrichArchitecture(material){
 const land=shores[0],lots=townLots(land),b=new Forge('Basin eaves',0);

 for(const street of lots)for(const q of street.homes){
  frontage(b,q,0);
  if(q.row<2)for(const side of [-1,1])frontage(b,q,side);
  tiles(b,q);yield;
 }
 sheds(b,lots[0]);yield;
 crown(b,land);yield;clockTower(b,land);yield;
 const mesh=yield* staticMesh(b,material);mesh.name='Casement, corbel and roof courses';
 return mesh
}
