// Coastal flora is generated into the island's existing draw call. Each
// plant has its own seed, so a new branch cannot move the next cottage.
import {TAU,rng} from '../math.js';
import {fan,bough} from './leaves.js';
import {shade,blend,mix,WOOD,LEAF} from './forge.js';

export const climates=[
 // Ferns, sunlit meadows, exposed stone, young leaves, deep canopy, spring tips
 [0x507752,0x92a755,0x777367,0x31814d,0x125342,0x82a949],
 [0x736142,0xb89154,0x765348,0xa75b28,0x4c5733,0xd08d32],
 [0x536d65,0x8a9b74,0x626e73,0x488470,0x174b4e,0x7f9e65],
 [0x398347,0x91b34a,0x788469,0x278a3f,0x13594b,0xb6bd4e],
 [0x535946,0x8a8d67,0x606068,0x567458,0x1d4646,0xb18949],
 [0x62847a,0x99b372,0xa8a391,0x2b7161,0x145454,0xe19aab],
 [0x65904f,0xb4b463,0x8b7761,0x78a537,0x2c6346,0xb4bd67],
 [0x506b52,0xc29753,0x777477,0xb25228,0x285052,0xefac42]
];

// A crown is a group of overlapping, splayed boughs. The smaller branches
// have sunlit ends and a shaded attachment to the fork, not a separate stem.
function crown(b,x,y,z,h,color,pal,R){
 const offset=R(0,TAU),lean=R(.035,.159)*h;
 const count=h>13.8?5:4;
 const trunk=[x+h*.058,y+h*.55,z-h*.022];
 const shore=y<48;
 for(let j=0;j<count;j++){
  const high=j===count-1,a=offset+j*2.39+R(-.21,.21),c=Math.cos(a),s=Math.sin(a);
  const length=high?0:h*R(.173,.274);
  const width=h*(high?R(.22,.286):R(.155,.248)),rise=width*R(.72,1.02);
  const u=x+lean+c*length,v=z-.054*h+s*length;
  const y0=y+(high?h-rise:h*(.414+.27*j/count+R(-.042,.047)));
  const tint=blend(color,pal[5],high?R(.21,.47):R(.02,.33));
  const upper=shade(tint,high?1.22:1.03),shadeLeaf=shade(color,.37);
  const stem=mix([x,y-1.75,z],trunk,.56+.089*j);
  const fork=shore&&!high&&j<3;
  const root=fork?[u-length*c*.32,y0-rise*.31,v-length*s*.32]:trunk;
  const tip=[u+.37*width,y0+rise,v-.12*width];
  if(fork){
   const knee=mix(stem,root,.49);
   knee[1]-=h*.039;knee[0]-=s*h*.026;knee[2]+=c*h*.026;
   bough(b,stem,knee,root,h);
  }
  const n=high&&!shore?6:5,start=b.k.length,leaves=[];
  for(let k=0;k<n;k++){
   const t=a+k*TAU/n,dx=Math.cos(t)*width*R(.74,1.28),dz=Math.sin(t)*width*R(.68,1.13);
   const sprig=R(.57,.92),bottom=[u+dx,y0+rise*R(-.42,.04),v+dz];
   const top=[u+.21*width+dx*sprig,y0+rise*R(.47,.88),v+dz*sprig];
   leaves.push({bottom,top,tint:shade(tint,R(.54,.87)),light:shade(upper,R(.8,1.16))});
  }
  for(let k=0;k<n;k++){
   const p=leaves[k],q=leaves[(k+1)%n];
   b.quad(p.bottom,p.top,q.top,q.bottom,p.tint,LEAF,p.light,q.light,q.tint);
  }
  b.patch(start,n,1,{wrapU:true});
  if(shore&&high){
   const p=leaves[2].top;
   fan(b,p,[p[0]-c*.06*h,tip[1]+.028*h,p[2]-s*.07*h],.074*h,upper,.011*h);
  }
  if(fork){
   const p=leaves[0].bottom;
   fan(b,root,[p[0]+c*.033*h,p[1]+.042*h,p[2]+s*.033*h],width*.27,upper,.021*h);
  }
  for(let k=0;k<n;k++){
   const p=leaves[k],q=leaves[(k+1)%n];
   b.tri(p.top,tip,q.top,p.light,LEAF,upper,q.light);
   b.tri(p.bottom,q.bottom,root,p.tint,LEAF,q.tint,shadeLeaf);
  }
 }
}

// Windswept conifers taper to a narrow leader. Each whorl droops at a
// different angle and extends furthest on the leeward side.
function fir(b,x,y,z,h,color,pal,R){
 const n=6,rows=[],start=b.k.length,lean=h*R(.046,.16),a0=R(0,TAU);
 const light=blend(color,pal[5],.22),base=shade(color,.34);
 const levels=[[.11,.13,.52],[.23,.298,1],[.46,.162,.73],[.49,.235,1.18],[.72,.109,.79],[.741,.147,1.32]];
 for(let i=0;i<n;i++){
  const a=i*TAU/n+a0,c=Math.cos(a),s=Math.sin(a),width=R(.74,1.14);
  rows.push(levels.map(([t,r,l],j)=>{
   const w=h*r*width*R(.71,1.29);
   const p=[x+lean*t+c*w,y+h*(t+R(-.092,.078)*(j>3?.55:1)),z-.03*h*t+.91*w*s];
   return {p,tint:shade(j>3?light:color,l*R(.77,1.15))};
  }));
 }
 for(let i=0;i<n;i++)for(let j=0;j<levels.length-1;j++){
  const a=rows[i],d=rows[(i+1)%n];
  b.quad(a[j].p,a[j+1].p,d[j+1].p,d[j].p,a[j].tint,LEAF,a[j+1].tint,d[j+1].tint,d[j].tint);
 }
 b.patch(start,n,levels.length-1,{wrapU:true});
 const tip=[x+lean,y+h,z-.041*h],root=[x,y+.06*h,z];
 for(let i=0;i<n;i++){
  const a=rows[i],d=rows[(i+1)%n];
  b.tri(a[5].p,tip,d[5].p,a[5].tint,LEAF,shade(light,1.41),d[5].tint);
  b.tri(a[0].p,d[0].p,root,base,LEAF);
  if(y<48&&i%2===0){
   const p=a[1].p,base=mix([x,y-1.75,z],[x+.058*h,y+.55*h,z-.022*h],.83);
   b.tube(base,p,h*.012,0x573925,WOOD,3,0,false);
   const out=[x+1.18*(p[0]-x),p[1]-.034*h,z+1.18*(p[2]-z)];
   fan(b,a[2].p,out,h*.069,light,.056*h);
  }
  for(let j=1;j<=3;j+=2){
   const p=a[j].p,q=d[j].p;
   const end=[x+1.34*(p[0]-x),p[1]-h*R(.026,.112),z+1.34*(p[2]-z)];
   b.tri(a[j+1].p,p,end,light,LEAF,base,color);
   b.tri(a[j+1].p,end,q,light,LEAF,color,base);
  }
 }
}

// Forked leaf sprays are solid geometry in the same draw call. Individual
// teeth along the edge, rather than an extruded wall, break up the skyline.
function sprays(b,x,y,z,width,h,dx,dz,tint,R){
 const lean=R(-.075,.18),crown=[x+width*lean,y+.74*h,z-.063*width];
 const bark=0x6d4931,shadeLeaf=shade(tint,.48);
 const tip=blend(tint,0xc1ce6e,R(.045,.19));
 b.tube([x,y-.92,z],crown,Math.min(.36,width*.037),bark,WOOD,3,0,false);
 const angle=R(0,TAU),n=y<48?10:8,ring=[];
 const top=[crown[0]+.123*width,y+h*1.03,crown[2]-.107*width];
 const heart=[x+lean*.41*width,y+h*.34,z];
 // Scalloped, slightly dished middle tier. The gaps are deeper on the
 // downwind side, with differently coloured spring growth on the lobes.
 for(let k=0;k<n;k++){
  const a=angle+TAU*k/n,r=width*(k%2?R(.48,.66):R(.83,1.21));
  const u=r*Math.cos(a),v=.83*r*Math.sin(a);
  const rise=.17*(dx*u+dz*v)+h*(k%2?R(.63,.79):R(.46,.85));
  ring.push({p:[crown[0]+u,y+rise,crown[2]+v],t:shade(k%2?tint:tip,R(.69,1.16))});
 }
 for(let k=0;k<n;k++){
  const p=ring[k],q=ring[(k+1)%n];
  b.tri(p.p,top,q.p,p.t,LEAF,tip,q.t);
  b.tri(p.p,q.p,heart,p.t,LEAF,q.t,shadeLeaf);
 }
 // Staggered lateral shoots leave daylight beneath the leaves. The two
 // lower sprays emerge from the stem and do not form a closed cone.
 const close=y<48;
 const shoots=close?3:2;
 for(let j=0;j<shoots;j++){
  const a=angle+2.4*j,high=j===shoots-1,off=high?.72:.31+.12*j;
  const base=high?crown:[x+off*lean*width,y+off*h,z-.04*off*width];
  const spread=high?.59:1.04,tone=high?tip:shade(tint,R(.63,.94));
  const radius=width*spread,leaves=close?6:4;
  let previous;
  for(let i=0;i<=leaves;i++){
   const az=a+(i/leaves-.5)*(high?3.53:2.54);
   const length=radius*(i%2?R(.86,1.22):R(.35,.69));
   const u=length*Math.cos(az),v=length*Math.sin(az);
   const point=[base[0]+u,base[1]+h*(i%2?R(.03,.48):R(.04,.18))+.1*(dx*u+dz*v),base[2]+v];
   const color=i%2?shade(tone,R(.98,1.37)):shade(tone,.72);
   if(previous){
    // Keep the understorey open between sprays, with a short shaded
    // petiole extending to the outer pair of blades.
    const fork=mix(base,i%2?point:previous.p,.31);
    b.tri(i===1||i===leaves?fork:base,point,previous.p,high?tint:shadeLeaf,LEAF,color,previous.c);
   }
   previous={p:point,c:color};
  }
 }
}

// Beyond the approach, one merged patch replaces all the small leaflets.
export function copse(b,x,y,z,width,h,dx,dz,tint,R,far=false,height=null){
 if(!far){sprays(b,x,y,z,width,h,dx,dz,tint,R);return}
 const angle=Math.atan2(dz,dx)+R(-.42,.42),c=Math.cos(angle),s=Math.sin(angle);
 const n=4,leaf=[],start=b.k.length,a0=R(0,TAU);
 const shadeLeaf=shade(tint,.42),sun=shade(tint,1.26);
 const peak=[x+width*R(-.21,.45),y+h*1.06,z-width*.096];
 for(let j=0;j<n;j++){
  const a=a0+j*TAU/n,u=width*Math.cos(a)*R(.45,.85),v=width*Math.sin(a)*R(.83,1.25);
  const X=c*u-s*v,Z=s*u+c*v,fall=dx*X+dz*Z;
  const foot=.52,base=height?height(x+foot*X,z+foot*Z):y+foot*fall;
  const low=[x+foot*X,Math.min(y-.63,base-1.25),z+foot*Z];
  const r=R(.58,1.14),top=[x+r*X+.09*width,y+h*R(.37,.91)+.41*r*fall,z+r*Z];
  leaf.push({low,top,tint:shade(tint,R(.71,1.12))});
 }
 for(let j=0;j<n;j++){
  const p=leaf[j],q=leaf[(j+1)%n];
  b.quad(p.low,p.top,q.top,q.low,shadeLeaf,LEAF,p.tint,q.tint,shadeLeaf);
 }
 b.patch(start,n,1,{wrapU:true});
 for(let j=0;j<n;j++){
  const p=leaf[j],q=leaf[(j+1)%n];
  b.tri(p.top,peak,q.top,p.tint,LEAF,sun,q.tint);
 }
}
function palm(b,x,y,z,h,color,R){
 const bend=R(-.28,.19)*h;
 const a=[x,y-1.75,z],k=[x+bend*.32,y+.43*h,z],head=[x+bend,y+.78*h,z+.07*h];
 b.tube(a,k,h*.041,0x775139,WOOD,4,h*.029,false);
 b.tube(k,head,h*.029,0x906d42,WOOD,4,h*.017,false);
 const tip=blend(0xe2cc58,color,.65),dark=shade(color,.5);
 for(let i=0;i<9;i++){
  const a=i*TAU/9+R(-.18,.18),c=Math.cos(a),s=Math.sin(a);
  const r=R(.31,.55)*h,rise=R(.06,.24)*h,w=h*R(.042,.087);
  const leaf=(u,t,v)=>[head[0]+r*c*u-s*t,head[1]+v,head[2]+r*s*u+c*t];
  const mid=leaf(.48,0,rise),left=leaf(.46,w,rise*.69),right=leaf(.46,-w,rise*.69);
  const end=leaf(1,0,rise*.53-h*R(.075,.324));
  b.tri(head,left,mid,dark,LEAF,color,tip);b.tri(head,mid,right,dark,LEAF,tip,color);
  if(y>=48){
   b.tri(mid,left,end,tip,LEAF,color,dark);b.tri(mid,end,right,tip,LEAF,dark,color);
  }else{
   for(const side of [-1,1]){
    const edge=side>0?left:right;
    const notch=mix(mid,end,.36);
    const finger=mix(edge,end,.56);
    finger[0]-=side*w*s*.43;finger[2]+=side*w*c*.43;finger[1]-=w*.67;
    const point=mix(finger,end,.26);
    if(side>0){
     b.tri(mid,edge,notch,tip,LEAF,color,tip);
     b.tri(edge,finger,notch,color,LEAF,dark,tip);
     b.tri(notch,point,end,tip,LEAF,color,dark);
    }else{
     b.tri(edge,mid,notch,color,LEAF,tip,tip);
     b.tri(finger,edge,notch,dark,LEAF,color,tip);
     b.tri(notch,end,point,tip,LEAF,dark,color);
    }
   }
  }
 }
}
export function groveTree(b,x,y,z,h,id,kind=0,far=false){
 const R=rng((Math.imul(Math.round(x*16),73856093)^Math.imul(Math.round(z*16),19349663)^Math.imul(id+7,83492791))>>>0);
 const pal=climates[id],pine=kind===1||!kind&&R()<(id===2||id===4?.78:.21);
 const bloom=!pine&&(id===5||id===0||id===3)&&R()<(id===5?.082:.019);
 const c=shade(bloom?(id===3?0xe49a53:id===5?0xf3b3a5:0xe7ce86):blend(pal[3],pal[4],R(.02,.95)),R(.86,1.28));
 if(far){copse(b,x,y,z,h*(pine?.41:.57),h,0,0,c,R,true);return}
 if(!kind&&!pine&&(id===3||id===6)&&R()<.47){palm(b,x,y,z,h,c,R);return}
 const branch=[x+h*.058,y+h*.55,z-h*.022];
 b.tube([x,y-1.75,z],branch,h*.037,0x61412c,WOOD,4,h*.018,false);
 if(pine)fir(b,x,y,z,h,blend(c,pal[4],.48),pal,R);
 else crown(b,x,y,z,h,c,pal,R);
}

// Bent paired blades at the grass line and in the clearings.
export function undergrowth(b,x,y,z,r,pal,R){
 const roots=[x,y-.27,z],tone=blend(pal[3],pal[5],R(.1,.61)),shadeLeaf=shade(pal[4],.72);
 for(let j=0;j<6;j++){
  const a=j*TAU/6+R(-.23,.23),c=Math.cos(a),s=Math.sin(a);
  const h=r*R(.64,1.2),w=r*.186,d=r*R(.45,1.06);
  const left=[x+d*.46*c-w*s,y+h*.78,z+d*.46*s+w*c],right=[left[0]+2*w*s,left[1],left[2]-2*w*c];
  b.quad(roots,left,[x+d*c,y+h*R(.61,1.24),z+d*s],right,shadeLeaf,LEAF,tone,pal[5],tone);
 }
}
