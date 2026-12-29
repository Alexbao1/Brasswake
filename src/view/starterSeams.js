import {WOOD,IRON,LACQUER} from './forge.js';

// Read the vertices actually emitted by surface(), after its LOD reduction.
// On the gun deck the outer edge consists of multiple separate gallery panes.
function edge(b,{start,n,m},along,last){
 const points=[];
 for(let t=0;t<=(along?n:m);t++){
  const i=along?t:last?n:0,j=along?last?m:0:t;
  const cell=Math.min(i,n-1)*m+Math.min(j,m-1);
  const corner=i===n?(j===m?2:5):(j===m?1:0);
  const p=3*(start+6*cell+corner);
  points.push([b.p[p],b.p[p+1],b.p[p+2]]);
 }
 return points;
}
function distance(a,b){
 return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
}
// Advance on the shorter diagonal, preserving every segment of both rails.
// Coincident endpoints need no triangle.
function stitch(b,a,d,color,kind){
 let i=0,j=0;
 while(i+1<a.length||j+1<d.length){
  const p=a[i],q=d[j];
  const next=i+1<a.length&&(j+1===d.length||distance(a[i+1],q)<distance(p,d[j+1]));
  const r=next?a[++i]:d[++j];
  if(distance(p,q)<1e-14||distance(p,r)<1e-14||distance(q,r)<1e-14)continue;
  const u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2],x=r[0]-p[0],y=r[1]-p[1],z=r[2]-p[2];
  if((v*z-w*y)**2+(w*x-u*z)**2+(u*y-v*x)**2>1e-18)b.tri(p,q,r,color,kind);
 }
}

// yard lays out the ends first; admiralty lays out the sides first.
// Keep only references to patches during this one build.
const joins=new WeakMap();
function state(b){
 if(!joins.has(b))joins.set(b,{ends:[],sides:[]});
 return joins.get(b);
}
export function sealSide(k,f,start){
 const {b,s}=k,frames=b.patches.slice(start,-2),bottom=b.patches.at(-2),deck=b.patches.at(-1);
 const rim=[],chine=[],stride=s.rows+2;
 for(const [i,p] of frames.entries()){
  // Full height pier, then the cap, interdeck panes and foot of a bay.
  const part=i%stride;
  if(part===0||part===1)rim.push(...edge(b,p,true,true).slice(i?1:0));
  if(part===0||part===stride-1)chine.push(...edge(b,p,true,false).slice(i?1:0));
 }
 stitch(b,rim,edge(b,deck,true,true),k.trim,WOOD);
 stitch(b,chine,edge(b,bottom,true,false),k.dark,IRON);
 const data=state(b);
 data.sides.push({f,deck,bottom,frames});
 closeEnds(k,data);
}
export function sealEnd(k,u){
 const data=state(k.b);
 data.ends.push({fore:u>0,patch:k.b.patches.at(-1)});
 closeEnds(k,data);
}
function closeEnds(k,data){
 if(data.ends.length!==2||data.sides.length!==2)return;
 const {b,trim,dark,paint}=k,classic=k.type!=='winch';
 for(const {fore,patch} of data.ends){
  const cap=[],foot=[];
  for(const {f,deck,bottom,frames} of data.sides){
   const wall=edge(b,frames.at(fore?-1:0),false,fore);
   stitch(b,wall,edge(b,patch,classic,f>0),paint,LACQUER);
   const crown=edge(b,deck,false,fore),sole=edge(b,bottom,false,fore);
   if(f<0){cap.push(...crown.reverse());foot.push(...sole)}
   else{cap.push(...crown.slice(1));foot.push(...sole.reverse().slice(1))}
  }
  stitch(b,cap,edge(b,patch,!classic,true),trim,WOOD);
  stitch(b,foot,edge(b,patch,!classic,false),dark,IRON);
 }
 joins.delete(b);
}
