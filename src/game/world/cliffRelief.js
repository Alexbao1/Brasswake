// Local frames on existing survey edges. A site faces out to sea (+Z),
// with +X to the right when viewed from the water. Never move the waterline.
import {clamp,lerp,smooth,rng} from '../../math.js';
import {coasts} from './coasts.js';
import {inland} from './geometry.js';

export const strandlines=[37,86,176];
function site(id,bank,segment){
 const pts=coasts[bank].points,a=pts[segment],b=pts[(segment+1)%pts.length];
 const len=Math.hypot(b.x-a.x,b.z-a.z);
 const nx=(b.z-a.z)/len,nz=(a.x-b.x)/len;
 return {id,bank,segment,x:(a.x+b.x)/2,z:(a.z+b.z)/2,nx,nz,len};
}
export const headmarks=[site('lift',1,4),site('eye',3,153),site('window',3,251)];
export function shorePoint(site,u,out){
 return {x:site.x+site.nz*u+site.nx*out,z:site.z-site.nx*u+site.nz*out};
}

const faces={
 ring:[0x493a41,0xb87951,740],forge:[0x4d515a,0x9fb3bf,590],sky:[0x403545,0xae8e9c,1020],
 sail:[0x554e35,0x91ae57,182],whale:[0x846245,0xe4bc85,105],
 rise:[0x3c4141,0xb69d7b,34],ward:[0x574f48,0xd7bf8e,23],dyke:[0x3c5151,0x948772,15]
};
const localRock={
 瓷背:[0x473e45,0xb27652,780],内唇:[0x533c40,0xb9784d,600],沉边:[0x534247,0xae7450,700],
 盐阶:[0x869ca2,0xdee1d0,250],铁棘:[0x413b41,0x996f54,740],根河:[0x465237,0x849752,248],
 花汊:[0x445a3b,0x91ac55,140],舟市:[0x785d42,0xd2a561,65],雨脚:[0x8a6d45,0xdaa760,51]
};
const palette=coasts.map(b=>localRock[b.name]??faces[b.form??b.province]);
const easternRim=coasts.findIndex(b=>b.name==='折脊');
const hill=(x,z,cx,cz,w,h=w)=>Math.exp(-(((x-cx)/w)**2+((z-cz)/h)**2));
// Sculpt the large profile first. The same asymmetric ridge reads in reverse
// coming home. The inshore bench and folded face vary on much shorter scales.
function crest(i,x,z,height){
 const a=x*.001,b=z*.001;
 const wave=.62+.24*Math.sin(.48*a+.73*b)+.16*Math.sin(1.36*a-.87*b)+.11*Math.cos(2.41*b+1.93*a);
 const chip=.06*Math.sin(6.51*a+3.88*b)*Math.cos(2.3*a-6.11*b);
 const teeth=Math.abs(Math.sin(.91*a-1.25*b))**6;
 const {province,form}=coasts[i];
 if(form)return height*(.63+wave*.26+.065*Math.sin(.039*x+.017*z));
 const shelf=i<8?1:.54;
 if(province==='forge')return height*shelf*(.25+.14*Math.floor(5*wave)+chip*.4);
 if(province==='sky')return height*shelf*(.19+wave*.71+teeth*.83+chip);
 if(province==='sail')return height*(.28+.68*wave+chip+.15*Math.cos(b*2.8));
 if(province==='whale')return height*(.34+.46*wave+.20*Math.sin(.33*a+b*.48)**2+chip);
 let y=height*(wave+chip+.15*teeth);
 if(i===0||i===easternRim)y+=1100*hill(a,b,18.2,-22.8,1.94)+620*hill(a,b,104,-7.6,1,2.2);
 if(i===1){
  y+=1100*hill(a,b,23.5,-11.6,1.64)+560*hill(a,b,20.7,-11.2,.6,1.1);
  y*=1-.58*hill(a,b,21.75,-11.5,.44,1.4);
  y*=1-.78*hill(a,b,21.8,-2.7,2.65);
 }
 if(i===3){
  // Shoulder visible to starboard from the first buoy. A low spit rises into
  // a split high spur, then falls away towards the southern sound.
  y*=1-.88*hill(a,b,16,6,2.7);
  y+=1270*hill(a,b,19.2,12.7,1.72,2.21)+830*hill(a,b,21.7,20.4,2.1,1.72);
  y*=1-.58*hill(a,b,19.55,13.55,.46,1.04);
  y+=930*hill(a,b,94.9,-8.9,1.18,1.37);
  y+=690*hill(a,b,50.5,24.1,1.02)+380*hill(a,b,52.9,24.4,.77);
 }
 return Math.max(52,y);
}

// Three hairpins in the reed delta and the sandbars fold back across a
// previous edge. The helm already uses even/odd coverage. Split only these
// render loops at their exact crossings so triangulation and slope direction
// follow that same coverage. Preserve every original waterline segment.
function simpleLoops(points){
 for(let i=0;i<points.length-2;i++){
  const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z;
  const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x);
  const low=Math.min(a.z,b.z),high=Math.max(a.z,b.z);
  for(let j=i+2;j<points.length;j++){
   const c=points[j],d=points[(j+1)%points.length];
   if(c.x<left&&d.x<left||c.x>right&&d.x>right||c.z<low&&d.z<low||c.z>high&&d.z>high)continue;
   const ex=d.x-c.x,ez=d.z-c.z,det=dx*ez-dz*ex;
   if(!det)continue;
   const t=((c.x-a.x)*ez-(c.z-a.z)*ex)/det;
   const u=((c.x-a.x)*dz-(c.z-a.z)*dx)/det;
   if(Math.min(t,u,1-t,1-u)<1e-7)continue;
   const meet={x:a.x+t*dx,z:a.z+t*dz};
   return [
    ...simpleLoops([...points.slice(0,i+1),meet,...points.slice(j+1)]),
    ...simpleLoops([meet,...points.slice(i+1,j+1)])
   ];
  }
 }
 return [points];
}
export const reliefBanks=coasts.flatMap(({points},bank)=>
 simpleLoops(points).map(ring=>{
  const area=ring.reduce((n,q,k)=>n+ring.at(k-1).x*q.z-q.x*ring.at(k-1).z,0);
  return {bank,points:area<0?[...ring].reverse():ring};
 }));

// At these pointed capes a retreat along either flank's own normal can
// cross the opposite slope. Ease the high ground into a common dry core.
// The shore, sill and first ledge keep their surveyed positions.
function spur(bank,vertex,dx,dz,inner,outer){
 const {x,z}=coasts[bank].points[vertex];
 return {x,z,cx:x+dx,cz:z+dz,inner,outer,length:Math.hypot(dx,dz)};
}
const tips={
 0:[spur(0,0,0,-1500,515,1060)],
 [easternRim]:[spur(easternRim,0,-150,-2600,1480,2260)],
 1:[spur(1,0,1400,800,280,620)],
 3:[spur(3,147,-150,2550,1580,2270)]
};
function cape(bank,x,z,upper,summit){
 if(!tips[bank])return;
 for(const tip of tips[bank]){
  const {cx,cz,inner,outer,length}=tip;
  if(Math.abs(x-tip.x)>=outer||Math.abs(z-tip.z)>=outer)continue;
  const weight=1-smooth((Math.hypot(x-tip.x,z-tip.z)-inner)/(outer-inner));
  if(!weight)continue;
  for(const [point,depth] of [[upper,142],[summit,442]]){
   point[0]=lerp(point[0],x+(cx-x)*depth/length,weight);
   point[2]=lerp(point[2],z+(cz-z)*depth/length,weight);
  }
 }
}

// Only the high slopes around the two narrows need short, broken profiles.
// A hard bed forms a projecting shoulder. Water cuts through it along a
// slanting joint, opening a groove that gets wider towards the foot.
function shoulder(i,x,z){
 const apron=(a,b,w,h)=>1-smooth((Math.hypot((x-a)/w,(z-b)/h)-.61)/.39);
 if(i===1)return apron(21450,-11300,3180,1640);
 if(i===0)return apron(18300,-22200,3630,3350);
 if(i===easternRim)return apron(103900,-6710,2460,2690);
 if(i===3)return apron(95800,-7330,2200,3330);
 return 0;
}

// Interpolate the brow and crest in plan. Every new point lies on a
// line between the two, leaving the surveyed shoreline, ledges, cuttings
// and the foundations of the ironwork untouched. The rear curtain shares
// the same top edge but keeps its own normal.
export function ridgeRows(bank,sections){
 const ridges=new Map();
 if(bank!==0&&bank!==1&&bank!==3&&bank!==easternRim)return ridges;
 for(const [j,a] of sections.entries()){
  const b=sections[(j+1)%sections.length];
  const weight=shoulder(bank,a.x,a.z),tail=shoulder(bank,b.x,b.z);
  if(!weight&&!tail)continue;
  const [lo,hi]=a.points.slice(4),L=b.points[4],H=b.points[5];
  const byRing=bank===3&&Math.abs(a.z+6450)<640;
  const step=byRing?32:bank===1?39:bank===0&&a.x<20550?60:96;
  const length=Math.hypot(a.x-b.x,a.z-b.z);
  const cuts=Math.max(1,Math.ceil(length*Math.max(weight,tail)/step));
  const row=[];
  for(let k=0;k<cuts;k++){
   const t=k/cuts,x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t);
   const foot=lo.map((v,i)=>lerp(v,L[i],t)),top=hi.map((v,i)=>lerp(v,H[i],t));
   const rise=top[1]-foot[1],amount=lerp(weight,tail,t)*smooth((rise-32)/152);
   if(!amount)continue;
   const west=bank===1;
   const along=west?x-.28*z:bank===0&&x<50000 ? .63*x+.82*z:z+.32*x;
   const dip=Math.sin(.0057*along+.71*Math.sin(.002*z));
   const bedding=Math.sin(.013*along+1.3*dip);
   const joint=f=>{
    const u=along+f*(149+88*dip)-61*f*f;
    const crack=Math.cos(.0118*u+1.2*Math.sin(.0071*u));
    return Math.max(0,crack)**(3.5+5*f)*(.64+.36*Math.sin(.0042*u));
   };
   // Local slips above the west stair and beside the eastern iron ring.
   const scar=west ? .15*hill(x,z,20575,-11190,75,270)+.14*hill(x,z,22548,-11800,81,360):
    bank===3 ? .25*hill(x,z,95835,-6668,105,78)+.2*hill(x,z,96050,-6350,58,60):0;
   const grain=Math.sin(.036*along+.93*bedding)*Math.sin(.014*x-.009*z);
   top[1]+=rise*amount*(.035*bedding+.032*grain-.072*joint(1)-scar);
   const light=lerp(a.light,b.light,t);
   const beds=[];
   const bed=(y,w,tint)=>{
    // Leave solid rock behind every groove. On a sharp turn a deep
    // recess could otherwise run almost parallel to the rear curtain.
    const cut=joint(y),depth=w+(.14*cut-.031*grain)*(1-.72*y*y);
    const d=clamp(lerp(y,depth,amount),.02,Math.min(.915,.32+.68*y));
    const point=[lerp(foot[0],top[0],d),lerp(foot[1],top[1],y),lerp(foot[2],top[2],d)];
    beds.push({point,tone:.25+y*.57,light:light*lerp(1,tint*(1-.23*cut),amount)});
   };
   const fold=.058*dip+.026*bedding;
   const upper=.09*Math.sin(.0038*along+.64*bedding)+.049*dip;
   bed(.19+fold,.118+fold,.85-.06*dip);
   bed(.27+fold,.34+fold+.042*bedding,1.02+.09*bedding);
   bed(.59+upper,.51+upper-.069*dip,.84-.08*bedding);
   bed(.69+upper,.76+upper+.038*bedding,1.1+.06*dip);
   if(west&&rise>630){
    bed(.88+.35*fold,.78+.43*fold,.87);
    bed(.93+.35*fold,.889+.31*fold,1.11);
   }
   row.push({t,top,beds,light:light*(1-.14*amount*joint(1))});
  }
  if(row.length)ridges.set(j,row);
 }
 return ridges;
}


// Columns are irregular along each straight, surveyed edge. The low and high
// breaks have independent widths; avoid an evenly pleated wall of triangles.
export function cliffProfile(i,points=coasts[i].points){
 const ceramic=coasts[i].province==='ring'&&!coasts[i].form,[rock,crown,height]=palette[i];
 const sign=Math.sign(points.reduce((sum,p,j)=>{
  const q=points[(j+1)%points.length];return sum+p.x*q.z-q.x*p.z;
 },0));
 const sections=[],R=rng('broken-shore-'+i);
 for(const [j,a] of points.entries()){
  const b=points[(j+1)%points.length],dx=b.x-a.x,dz=b.z-a.z;
  const mark=headmarks.find(t=>t.bank===i&&t.segment===j);
  const steps=mark?18:ceramic?3+Math.floor(R(0,3)):1+Math.floor(R(0,2));
  for(let k=0;k<steps;k++){
   const t=k===0?0:(k+R(-.24,.24))/steps;
   const x=a.x+dx*t,z=a.z+dz*t;
   const local=mark?(t-.5)*mark.len:0;
   const weight=mark?smooth((mark.len*.5-Math.abs(local))/95):0;
   sections.push({x,z,mark,weight,local});
  }
 }
 const count=sections.length;
 for(const [j,s] of sections.entries()){
  const {x,z,mark,weight,local}=s;
  const p=sections[(j+count-1)%count],q=sections[(j+1)%count];
  // Bisect the angle rather than the opposite chord. Unequal chord
  // lengths would send the normal out to sea on an acute point.
  const prev=Math.hypot(x-p.x,z-p.z),next=Math.hypot(q.x-x,q.z-z);
  const sx=(x-p.x)/prev+(q.x-x)/next,sz=(z-p.z)/prev+(q.z-z)/next;
  const length=Math.max(.000001,Math.hypot(sx,sz)),dx=sx/length,dz=sz/length;
  const nx=lerp(dz*sign,mark?.nx??0,weight),nz=lerp(-dx*sign,mark?.nz??0,weight);
  // Average the direction over a kilometre for the high slopes. At a cape
  // using the normal of every tiny tooth throws peaks past each other.
  const way=k=>{
   let step=1,v=sections[(j+count+k)%count];
   while(step<Math.min(32,Math.floor(count/3))&&(v.x-x)**2+(v.z-z)**2<970**2){
    step++;v=sections[(j+count+step*k)%count];
   }
   return v;
  };
  const back=way(-1),ahead=way(1);
  const span=Math.max(1,Math.hypot(ahead.x-back.x,ahead.z-back.z));
  const hillX=sign*(ahead.z-back.z)/span,hillZ=sign*(back.x-ahead.x)/span;
  const slope=.57+.19*Math.sin(.0013*x+.0021*z)+.13*Math.cos(.003*z-.004*x);
  const fold=Math.sin(.0016*x-.0019*z)*Math.sin(.0033*x+.0024*z);
  let peak=crest(i,x,z,height);
  const aperture=headmarks[2];
  const range=i===aperture.bank?Math.hypot(x-aperture.x,z-aperture.z):Infinity;
  if(range<690){
   // Ease the slopes behind the arch into its shoulders. A near-vertical
   // notch would leave two cut ends unrelated to the natural opening.
   const rise=clamp((range-127)*2.07,0,328);
   const shoulder=50+3*fold+rise*(1+.055*Math.sin(.031*x+.026*z));
   peak=lerp(shoulder,peak,smooth((range-283)/407));
  }else if(mark){
   const notch=16*Math.sin(.024*local)+9*Math.cos(.039*local)+4*Math.sin(.062*local);
   peak=lerp(peak,Math.max(252+notch,peak*.49+46+Math.sin(.021*local)*37),weight);
  }
  const face=Math.min(peak*.79,lerp(238+96*fold+R(-29,29),211,weight));
  const ledge=Math.min(face*.67,lerp(67+28*Math.cos(.0033*x-.0027*z)+R(-15,15),65,weight));
  // All foundation points use one known slope, so recessed metalwork can sit
  // against it without a floating sign, decal, or an invisible breakwater.
  const deep=(y,w)=>lerp(y*w,.57*(y-4),weight);
  const toe=deep(ledge,.52+.3*fold+R(-.13,.16));
  const brow=Math.max(toe+2,deep(face,slope));
  let top=brow+Math.min(360,peak*.38);
  // An acute cape can be considerably narrower than a normal mountainside.
  // Keep the crest on the dry side, even on the thin fingers of the delta.
  let limit=brow;
  while(limit>.025&&!inland({x:x-nx*limit,z:z-nz*limit}))limit*=.55;
  const thin=limit<brow;
  if(thin)limit*=.64;
  const point=(y,d)=>[x-nx*Math.min(limit,d),y,z-nz*Math.min(limit,d)];
  const upper=point(face,brow);
  const summit=[upper[0]-hillX*(top-brow),peak,upper[2]-hillZ*(top-brow)];
  while(top-brow>.025&&!inland({x:summit[0],z:summit[2]})){
   top=brow+(top-brow)*.5;
   summit[0]=upper[0]-hillX*(top-brow);summit[2]=upper[2]-hillZ*(top-brow);
  }
  if(thin){
   // Both shores may be less than 30 metres apart at a needle cape.
   // Reserve half the remaining width for the opposite slope.
   summit[0]=lerp(upper[0],summit[0],.46);
   summit[2]=lerp(upper[2],summit[2],.46);
  }
  cape(i,x,z,upper,summit);
  const exposure=.82+.22*nx-.13*nz+.11*fold+.07*Math.sin(.006*x+.003*z);
  s.light=clamp(exposure,.44,1.24);
  // Keep the survey line at mean sea level. A shallow recess above it
  // leaves space for broken shelves without moving a single hazard.
  const stairs=mark?.id==='lift'&&Math.abs(local)<151;
  const wash=Math.sin(.018*x-.023*z)+.57*Math.cos(.035*x+.009*z);
  const sill=stairs?4:Math.min(ledge*.71,11+3.1*wash);
  const setback=stairs?0:Math.min(toe*.82,sill*(1.08+.25*fold));
  s.points=[[x,-48,z],[x,0,z],point(sill,setback),point(ledge,toe),upper,summit,[summit[0],0,summit[2]]];
  if(thin)for(let k=2;k<=5;k++)s.points[k][1]*=Math.min(1,(84+6*limit)/peak);
 }
 return {rock,crown,ceramic,sections};
}
