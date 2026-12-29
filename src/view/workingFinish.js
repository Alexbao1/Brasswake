import {STRAKE} from './shipSurface.js';
import {add,mix,blend,shade,rgb,GOLD,IVORY,WOOD,CORD,CLOTH,PLANK,LACQUER,VELLUM,IRON,LAMP,BIOLUM,BRUSHED,GLASS} from './forge.js';
import {OAK} from './canvasWear.js';

// Convert only the common fittings supplied by the yard. A family heirloom
// is mounted later and retains the material that makes it identifiable.
export function fitWorkingTimber(forge,role){
 const rope=role==='canvas',iron=['trunnion','broadside','bolt','windlass','bower','propeller','skeg'].includes(role);
 const types=forge.k,colors=forge.c;
 for(const p of forge.patches)p.stamp=0;
 const replacement=rgb(rope?0x8f734d:iron?0x464438:0x775439);
 const oak=rgb(0x725342),hemp=rgb(0xb19b76),black=rgb(0x332d26);
 for(let i=0;i<types.length;i++){
  const t=types[i];
  let tint=null,x=0;
  if(t===GOLD){types[i]=rope?CORD:iron?IRON:WOOD;tint=replacement;x=.93}
  else if(t===LACQUER||t===STRAKE){types[i]=iron?IRON:OAK;tint=iron?black:oak;x=.12}
  else if(t===IVORY||t===BRUSHED){types[i]=WOOD;tint=oak;x=.9}
  else if(t===VELLUM){types[i]=CLOTH;tint=hemp;x=.42}
  else if(t===BIOLUM){types[i]=IRON;tint=black;x=.93}
  else if(t===LAMP){tint=rgb(0xc78640);x=.83}
  else if(t===GLASS){tint=rgb(0x313f3c);x=.85}
  if(tint)for(let j=0;j<3;j++){const n=3*i+j;colors[n]+=x*(tint[j]-colors[n])}
 }
}

// Narrow timber coamings and small shutters, with an overhanging tarred
// roof. The lantern is the only lit window. No glazed rotunda or gilded spire.
export function doghouse(k,x,dx,dz,h,low=false){
 const {b,deck,L,B,A,trim,paint,mid,near}=k;
 const root=deck(x),len=L*dx,width=B*dz,height=L*h;
 const p=(u,y,s)=>add(root,[u*len,y*height,s*width]);
 const board=blend(paint,0xa47a48,.31),shadeWood=shade(paint,.62),roof=blend(0x352b27,trim,.35);
 b.box(...p(0,.423,0),len*2,height*1.19,width*2,board,OAK);
 b.box(...p(0,.021,0),len*2.03,.29*A,width*2.05,shadeWood,WOOD);
 for(const f of [-1,1]){
  const at=(d,t)=>p(d*1.097,1.24-t*.24,f*t*1.127);
  b.quad(at(-1,0),at(1,0),at(1,1),at(-1,1),roof,PLANK);
  b.quad(at(-1,1),at(1,1),p(1.097,.903,f*1.127),p(-1.097,.903,f*1.127),shadeWood,WOOD);
  // Meet the actual roof pitch at the fascia. The old gable stopped at
  // the wall width, leaving daylight under the wider overhang.
  const e=f*1.097;
  // Close the attic at the wall as well as the projecting trim.
  const pitch=1.24-.24/1.127;
  b.tri(p(f,1.24,0),p(f,pitch,1),p(f,pitch,-1),board,WOOD);
  b.quad(p(f,pitch,-1),p(f,pitch,1),p(f,1.018,1),p(f,1.018,-1),board,WOOD);
  b.quad(p(-1,pitch,f),p(1,pitch,f),p(1,1.018,f),p(-1,1.018,f),board,WOOD);
  b.tri(p(e,1.24,0),p(e,1,1.127),p(e,1,-1.127),board,WOOD);
  b.quad(p(e,1,-1.127),p(e,1,1.127),p(e,.903,1.127),p(e,.903,-1.127),board,WOOD);
  b.quad(p(e,.903,-1.127),p(e,.903,1.127),p(f,.903,1.127),p(f,.903,-1.127),shadeWood,WOOD);
  b.quad(p(-1,.903,f),p(1,.903,f),p(1,.903,f*1.127),p(-1,.903,f*1.127),shadeWood,WOOD);
  for(const e of [-1,1]){
   b.line(at(e,0),at(e,1),.111*A,shadeWood,WOOD);
   b.box(...p(e,.472,f),.23*A,height,.24*A,shadeWood,WOOD);
  }
  if(mid){
   b.box(...p(0,.835,f*1.007),len*2,.167*A,.11*A,trim,WOOD);
   for(let j=0;j<(low?2:4);j++){
    const u=low?-.445+.89*j:-.738+.49*j;
    b.box(...p(u,.57,f*1.018),len*(low?.48:.342),height*.364,.177*A,shadeWood,WOOD);
    b.box(...p(u,.57,f*1.043),len*(low?.396:.269),height*.265,.112*A,j===1&&!low?0x89502b:0x253a3b,j===1&&!low?LAMP:GLASS);
    if(near){
     const w=len*(low?.198:.1345),h=height*.1325;
     const [cx,cy,cz]=p(u,.57,f*1.043);
     // Dark inner rebate, sloped break and sill outside the glazing.
     const rim=(a,d)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([X,Y])=>
      [cx+X*(w+a*A),cy+Y*(h+a*A),cz+f*d*A]);
     let prev=rim(-.009,.042);
     for(const [r,d,c] of [[.008,.139,shadeWood],[.056,.174,0xb88350],[.104,.153,board],[.116,-.09,shadeWood]]){
      const next=rim(r,d);
      for(let i=0;i<4;i++){
       const j=(i+1)%4;
       b.quad(prev[i],prev[j],next[j],next[i],c,WOOD);
      }
      prev=next;
     }
     b.box(cx,cy,cz+f*.081*A,.065*A,height*.304,.081*A,shadeWood,WOOD);
    }
   }
   for(const e of [-1,1])b.box(...p(f*1.012,.579,.542*e),.114*A,height*.282,width*.508,0x263332,GLASS);
   b.box(...p(f*1.021,.34,0),.151*A,height*.764,width*.441,shadeWood,WOOD);
   if(near){
    b.box(...p(f*1.035,.329,0),.074*A,height*.703,width*.373,paint,PLANK);
    b.oval(...p(f*1.063,.351,.124),.095*A,.084*A,.091*A,0x45433a,IRON,6,3);
   }
  }
  if(near)for(let i=-4;i<=4;i++)b.line(at(i/4,0),at(i/4,1),.063*A,shadeWood,WOOD);
 }
 b.line(p(-1.12,1.24,0),p(1.12,1.24,0),.136*A,board,WOOD);
 return p(0,1.262,0);
}

export function spareStores(k,x,t,size=1){
 const {b,deck,A,mid,near}=k;
 if(!mid)return;
 const a=A*size,p=deck(x,t);
 const at=(x,y,z)=>add(p,[x*a,y*a,z*a]);
 // A lashed packing case and a stave barrel never obscure a gunport.
 b.box(...at(0,.736,0),2.37*a,1.47*a,1.66*a,0x89623f,PLANK);
 for(const f of [-1,1]){
  b.box(...at(f*.94,.735,0),.174*a,1.57*a,1.81*a,0x563822,WOOD);
  b.line(at(-1,.08,.861*f),at(1,1.41,.861*f),.093*a,0xad8556,WOOD);
 }
 b.tube(at(2.14,0,0),at(2.14,1.7,0),.726*a,0x6f4d30,WOOD,near?12:7);
 for(const y of [.16,1.344])b.tube(at(2.14,y,0),at(2.14,y+.143,0),.761*a,0x353431,IRON,near?12:7);
 if(near)for(let i=0;i<3;i++)b.arc(at(-.06,1.546+i*.073,0),[.71*a,0,0],[0,0,.546*a],0,2*Math.PI,.061*a,0xbe985b,CORD,14);
}

// An overlapping repair strake at the stem and one aft. Follow the actual
// hull instead of a flat decal so both sides still read correctly close up.
export function cleats(k,f){
 const {b,A,section,mid,near}=k;
 if(!mid)return;
 for(const [x,y,span] of [[-.413,.539,.041],[.414,.476,.034]]){
  const r=(t,u)=>section(x+t*span,f,y+.041*t+u*.061,A*.193);
  for(let n=0;n<6;n++){
   const l=n/3-1,h=l+1/3;
   b.quad(r(l,-1),r(h,-1),r(h,1),r(l,1),0x9c7249,WOOD);
  }
  if(near)for(const d of [-.857,.857])for(const s of [-.51,.51])b.oval(...r(d,s),.066*A,.072*A,.081*A,0x342f29,IRON,5,3);
 }
}
