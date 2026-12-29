import {blend,shade,WOOD,STONE,GLASS,LAMP,IRON,CLOTH,LEAF} from './forge.js';
import {trades} from './townLots.js';
import {dwellingRoof} from './townRoofs.js';

const lime=0xf6e3ba,dark=0x2d3334,iron=0x283c41,oak=0x845336;

// Use a wall-local frame on all three exposed faces. Trim is drawn on the
// reveal, not with one solid box per pane buried in the plaster.
function frontage(b,q,side){
 const {x,y,z,w,h,d,id,shop,row,lit,tile}=q;
 const {trim}=trades[id],front=!side,width=front?w:d;
 const p=front?(u,v,k)=>[x+u,y+v,z+d*.5+k]:(u,v,k)=>[x+side*(w*.5+k),y+v,z-side*u];
 const panel=(a,f,c,g,depth,color,mat=WOOD,top=color)=>{
  b.quad(p(a,f,depth),p(c,f,depth),p(c,g,depth),p(a,g,depth),color,mat,color,top,top);
 };
 const sill=(a,c,Y,tone)=>{
  b.quad(p(a,Y,.07),p(a,Y,.46),p(c,Y,.46),p(c,Y,.07),tone,STONE);
  panel(a,Y-.19,c,Y,.46,shade(tone,.79),STONE);
 };
 const levels=h>22?4:h>=15?3:2,cols=front?width>17?5:3:2;
 const cell=width/cols,floor=h/levels;
 const frame=id===4||id===1?iron:trim;
 const lintel=shop?lime:blend(lime,trim,.28);
 const sheltered=!front&&!shop&&Math.abs(x)<92;
 const edge=width/2;
 panel(-edge,0,edge,.65,.061,0x706958,STONE,0x9a866a);
 panel(-edge,h-.59,edge,h,.076,shade(trim,.65),WOOD,trim);
 for(const s of [-1,1]){
  const a=s<0?-edge:edge-.38;
  panel(a,.56,a+.38,h-.57,.087,frame);
 }
 for(let j=0;j<levels;j++){
  if(j)panel(-edge,floor*j-.17,edge,floor*j+.12,.097,trim);
  for(let i=0;i<cols;i++){
   const u=(i-(cols-1)*.5)*cell,Y=floor*(j+.5);
   if(front&&!j&&i===Math.floor(cols/2)+q.door){
    const a=Math.min(1.25,cell*.32);
    panel(u-a-.24,.025,u+a+.24,3.64,.105,frame);
    panel(u-a,.09,u+a,3.29,.137,shade(oak,.59),WOOD,oak);
    panel(u-.06,.11,u+.06,3.29,.167,dark);
    for(const v of [.64,2.72])panel(u-a,v,u+a,v+.145,.168,iron,IRON);
    sill(u-a-.35,u+a+.35,3.82,lintel);
    b.box(x+u,y+.107,z+d*.5+.5,2*a+.77,.214,1.02,lintel,STONE);
    continue;
   }
   const half=shop&&front&&!j?cell*.354:Math.min(cell*.259,1.03);
   const a=u-half,c=u+half,top=Y+1.1,bottom=Y-1.17;
   const litPane=(i+j*3+(side+1)*2+Math.floor(lit*9))%7===0;
   const glass=litPane?0xffb057:0x223943;
   panel(a-.18,bottom-.15,c+.18,top+.2,.053,frame);
   panel(a,bottom,c,top,.103,glass,litPane?LAMP:GLASS,litPane?0xffdc94:0x63889a);
   if(sheltered)continue;
   panel(u-.073,bottom,u+.073,top,.145,lintel);
   if(!front){
    panel(a-.23,bottom-.19,c+.23,bottom,.116,lintel,STONE);
    if(shop)panel(a-.19,top+.1,c+.19,top+.29,.131,frame);
    continue;
   }
   if(shop||row===1){
    panel(a,top-.76,c,top-.63,.148,lintel);
    sill(a-.24,c+.24,bottom,lintel);
   }else panel(a-.21,bottom-.19,c+.21,bottom,.17,lintel,STONE);
   if((shop||row===1)&&j===levels-1&&cell>3.8){
    for(const s of [-1,1]){
     const near=u+s*(half+.19),far=near+s*.57;
     b.quad(p(near,bottom,.101),p(near,top,.101),p(far,top,.52),p(far,bottom,.52),shade(tile,.67),WOOD,tile,tile,shade(tile,.79));
    }
    if(id===3){
     panel(a-.31,bottom-.29,c+.31,bottom+.06,.49,0x9b5737);
     for(const t of [a,c,u])b.tri(p(t-.61,bottom,.46),p(t+.26,bottom,.44),p(t+.29,bottom+.9,.94),0x357454,LEAF,0x6d9442,0x90be58);
    }
   }
  }
 }
}

// Shallow sling awnings, with a dark underside, scalloped edge and real
// braces on the storefront. Doors keep a 2.5 m opening between counters.
function shopfront(b,q){
 const {x,y,z,w,d,tile,id}=q,Z=z+d*.5,Y=y+4.38,a=w*.421;
 const strips=q.use==='loft'?3:q.use==='kiln'?5:7,dye=id===1?0xc78432:tile;
 const pt=(j,i)=>[x-a+2*a*j/strips,Y-[0,.63,.96,1.51][i],Z+[.13,1.52,3.31,3.35][i]];
 for(let j=0;j<strips;j++){
  const col=j%2?lime:dye;
  for(let i=0;i<3;i++){
   const shadeA=i===2?col:shade(col,i?.84:.64);
   b.quad(pt(j,i),pt(j,i+1),pt(j+1,i+1),pt(j+1,i),shadeA,CLOTH,col,col,shadeA);
  }
  b.tri(pt(j,3),pt(j+.5,3).map((v,k)=>k===1?v-.38:v),pt(j+1,3),shade(col,.92),CLOTH);
 }
 for(const s of [-1,1]){
  const X=x+(a-.15)*s;
  b.line([X,y+1.9,Z+.09],[X,Y-.96,Z+3.32],.162,oak,WOOD);
  b.line([X,y,Z+3.06],[X,Y-.94,Z+3.06],.14,oak,WOOD);
  const sx=x+w*.316*s;
  b.box(sx,y+.74,Z+.62,w*.21,1.48,1.23,shade(oak,.82),WOOD);
  b.box(sx,y+1.54,Z+.67,w*.232,.15,1.43,0xc0885b,WOOD);
 }
 b.line([x-a,Y-.96,Z+3.28],[x+a,Y-.96,Z+3.28],.11,oak,WOOD);
 if(q.use==='loft')return;
 const X=x+(w/2-.29)*Math.sign(x),top=y+8.12;
 b.line([X,top,Z],[X,top,Z+3.2],.14,iron,IRON);
 b.line([X,top+1.63,Z],[X,top,Z+2.1],.112,iron,IRON);
 for(const off of [.68,2.73])b.line([X,top,Z+off],[X,top-.81,Z+off],.066,iron,IRON);
 b.box(X,top-1.9,Z+1.72,.25,2.22,2.64,dye,WOOD);
 for(const s of [-1,1]){
  const p=(u,v)=>[X+.14*s,top-1.91+v,Z+1.72+u];
  b.quad(p(-1.04,0),p(0,.87),p(1.04,0),p(0,-.87),lime,CLOTH);
 }
}

// Broad painted marks are cut to the sloping cloth. These are part of
// the sailmaker's sign, with no text, map icons or special HUD material.
function loftMark(b,id,p,col){
 const ink=(u,v)=>p(u,v,.061);
 const patch=(a,c,d,e,tone=col)=>b.quad(ink(...a),ink(...c),ink(...d),ink(...e),tone,CLOTH);
 const tri=(a,c,d,tone=col)=>b.tri(ink(...a),ink(...c),ink(...d),tone,CLOTH);
 const gold=0xcd8533;
 // Split the artwork along the fabric's raised central seam.
 for(const s of [-1,1]){
  const u=t=>s*t;
  if(id===0){
   // The two flukes of a sounding whale.
   patch([0,.48],[u(.41),.36],[u(.76),.31],[u(.49),.56]);
   patch([0,.48],[u(.49),.56],[u(.12),.66],[0,.66]);
   patch([0,.63],[u(.12),.63],[u(.15),.77],[0,.77]);
   tri([0,.81],[u(.51),.74],[u(.15),.85],gold);
  }else if(id===1){
   patch([u(.13),.23],[u(.44),.23],[u(.52),.72],[u(.11),.72]);
   patch([u(.09),.37],[u(.48),.37],[u(.49),.45],[u(.09),.45],gold);
  }else if(id===2){
   patch([0,.37],[u(.16),.37],[u(.33),.78],[0,.78]);
   tri([u(.18),.33],[u(.78),.16],[u(.78),.41],gold);
  }else if(id===3){
   patch([0,.68],[u(.26),.36],[u(.77),.23],[u(.53),.58]);
   tri([0,.68],[u(.53),.58],[0,.78]);
  }else if(id===4){
   patch([0,.22],[u(.091),.22],[u(.091),.73],[0,.73]);
   patch([0,.65],[u(.53),.52],[u(.36),.69],[0,.81]);
   tri([u(.21),.48],[u(.68),.36],[u(.52),.61]);
  }else if(id===5){
   tri([0,.19],[u(.17),.48],[0,.81]);
   tri([0,.42],[u(.72),.48],[0,.54],gold);
  }else if(id===6){
   tri([0,.29],[u(.81),.48],[0,.63]);
   tri([0,.61],[u(.16),.56],[0,.85],gold);
  }else{
   for(const i of [0,1,2])tri([u(.23*i),.22],[u(.64-.19*i),.79],[u(.48-.19*i),.8]);
  }
 }
}

// A working loft hangs a shaped bolt of sailcloth across its upper bay.
// The leading edge is under tension and the leech bellies away from the
// wall. A single emblem is still legible beyond the loading cranes.
function sailLoft(b,q){
 const {x,y,z,d,h,w,id}=q,front=z+d*.5;
 const H=y+h-.75,a=w*.346,D=front+2.73,height=h*.49;
 const hue=trades[id].tile[id===6?1:0];
 if(q.use==='cloth'){
  const X=x+w*.412,P=y+h*.53,shadeA=trades[id].tile[1];
  b.line([x-w*.412,H,front+.23],[X,H,front+.23],.174,oak,WOOD);
  for(const s of [-1,1])b.line([x+s*w*.38,H-.63,front],[x+s*w*.38,H,front+.23],.131,dark,IRON);
  // Different length cloths on the drying rail. No duplicate guild sign.
  for(let i=-1;i<=1;i++){
   const X0=x+w*.26*i,Y=P+i*.71;
   const left=X0-w*.106,right=X0+w*.106;
   const tone=[shadeA,lime,hue][i+1];
   b.quad([left,H,front+.32],[left+.36,Y,front+1.06],[right+.36,Y,front+1.26],[right,H,front+.32],tone,CLOTH,shade(tone,.84),tone,tone);
  }
  return;
 }
 for(const s of [-1,1]){
  const X=x+s*a;
  b.line([X,H-1.91,front],[X,H,D],.187,oak,WOOD);
  b.line([X,H,front],[X,H,D],.183,dark,IRON);
 }
 b.line([x-a-.63,H,D],[x+a+.63,H,D],.227,oak,WOOD);
 const p=(t,v,k=0)=>[x+a*t*(.83+.16*v),H-height*v-.12*(1-Math.abs(t)),D+.73*v-.167*Math.abs(t)+k];
 for(const s of [-1,1]){
  b.quad(p(s,0),p(0,0),p(0,1),p(s,.86),0xdab47b,CLOTH,lime,lime,0xcb9d6d);
  b.quad(p(s,.86),p(0,1),p(0,1.117),p(s,.98),hue,CLOTH);
  b.line(p(s,.98),[x+s*(a+1.09),H-height*1.28,front+.21],.086,dark);
 }
 loftMark(b,id,p,hue);
}

// A covered gallery deep enough for a person. Only the inn runs its
// columns to street level. An upstairs drying room uses knee braces.
function gallery(b,q){
 const {x,y,z,d,h,w,tile,use}=q,inn=use==='inn';
 const Z=z+d*.5,span=w*.43,D=inn?2.85:2.11;
 const deck=y+h*(h>=15?2/3:.5)-.12,H=y+h-.56;
 b.box(x,deck,Z+D*.5,span*2+.69,.49,D+.42,oak,WOOD);
 b.quad([x-span-.47,H,Z],[x-span-.47,H-.88,Z+D+.68],
  [x+span+.47,H-.88,Z+D+.68],[x+span+.47,H,Z],shade(tile,.72),WOOD,tile,tile,shade(tile,.72));
 for(const t of [-1,-.34,.34,1]){
  const X=x+span*t;
  b.line([X,inn?y:deck,Z+D],[X,H-.73,Z+D],.215,oak,WOOD);
  if(!inn)b.line([X,deck-2.09,Z],[X,deck,Z+D],.19,oak,WOOD);
 }
 for(const Y of [deck+1.62,H-.83])b.line([x-span-.43,Y,Z+D],[x+span+.43,Y,Z+D],.185,lime,WOOD);
 for(let i=1;i<16;i++){
  const X=x-span+span*i/8;
  b.quad([X-.078,deck,Z+D],[X+.078,deck,Z+D],[X+.078,deck+1.61,Z+D],[X-.078,deck+1.61,Z+D],oak,WOOD);
 }
 if(inn)for(const s of [-1,1]){
  const X=x+.72*span*s;
  b.line([X,deck,Z+D],[X,deck-1.5,Z+D],.132,dark,IRON);
  b.cyl(X,deck-2.15,Z+D,.57,1.61,0xffac56,LAMP,6,.72);
  b.cyl(X,deck-1.36,Z+D,.88,.62,tile,WOOD,6,.26);
 }
}

export function dwelling(b,q,low=false){
 const {x,y,z,w,d,h,tint}=q;
 const wall=shade(q.render,tint);
 b.box(x,y+h*.5,z,w,h,d,wall,STONE);
 dwellingRoof(b,q,low);
 if(low)return;
 for(const s of [0,-1,1])frontage(b,q,s);
 if(q.shop)shopfront(b,q);
 if(q.use==='loft'||q.use==='cloth')sailLoft(b,q);
 if(q.use==='inn'||q.use==='gallery')gallery(b,q);
}
