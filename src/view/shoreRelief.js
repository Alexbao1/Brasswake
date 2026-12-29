// Shared ground skin for the eight populated islands. Keep a regular patch
// over the buried parts of the grid so the visible faces share their normals
// even at tide level. Quay and terrace edges are explicit rows of the mesh.
import {groundSample} from '../game/archipelago.js';
import {clamp,lerp,smooth,rng,TAU} from '../math.js';
import {blend,shade,ROCK} from './forge.js';
import {terraceCeiling,inVillage} from './ridge.js';

const fade=(x,a,b)=>smooth(clamp((x-a)/(b-a)));
export function soil(pal,x,y,z,grade,noise,peak){
 // Cross-slope patches of lichen and wind-scoured ribs. Vary the treeline
 // locally, so a shaded gully can stay green well above bare neighbouring rock.
 const hue=.48+.23*Math.sin(x*.035+z*.019)+.18*Math.sin(z*.064-x*.031)+.043*noise;
 const exposure=.26*Math.sin(x*.093+.023*z+Math.sin(.081*z))+.31*Math.sin(z*.067-x*.046)+.087*noise;
 const moss=blend(blend(pal[0],pal[1],clamp(hue)),pal[4],.07+.28*fade(grade,.46,1.5));
 const wear=.11+.33*fade(y,.58*peak,peak)+.16*exposure;
 const cliff=shade(blend(pal[2],0xc5b598,clamp(wear)),.81+.32*exposure+.046*noise);
 const rock=Math.max(fade(grade+.38*exposure,.65,1.53),fade(y/peak+.16*exposure,.64,1.13));
 const turf=blend(moss,cliff,rock);
 const wet=blend(0x6b6456,0xe2c894,fade(y,.26,3.1));
 return shade(blend(wet,turf,fade(y+.39*noise,2.4,8.25)),.93+.056*noise+.061*hue);
}

function axis(land,k,step,keys){
 const min=Math.min(...land.parts.map(p=>p[k]-p.r))-16;
 const max=Math.max(...land.parts.map(p=>p[k]+p.r))+16;
 const out=[min];
 for(const end of [...keys,max]){
  const a=out.at(-1),n=Math.max(1,Math.round((end-a)/step));
  for(let i=1;i<=n;i++)out.push(i===n?end:a+(end-a)*i/n);
 }
 return out;
}
function slot(t,q){
 let i=0,j=t.length-1;
 while(j-i>1){const h=(i+j)>>1;if(q<t[h])j=h;else i=h}
 return i;
}
function cut(land,x,z,y){
 const pass=Math.abs(x),back=land.r-z;
 if(pass<=122&&back<48)y=Math.min(y,8.91,Math.max(-17,8.91+(back-21)*2.8));
 if(pass<=112&&back>=43&&back<=136)y=Math.min(y,9.48+.052*(back-43));
 let ceiling=terraceCeiling(land,x,z);
 // A rising stair crosses the diagonal as well as the nearest vertex.
 // Reserve its shoulder on both sides of the climb to the mill.
 if(x>=-158&&x<143&&back>157&&back<202){
  const radius=fade(Math.abs(x),122,157);
  const foot=14.46+1.18*Math.sin(x*.082);
  const ramp=fade(back,153,194+6.3*Math.sin(x*.053));
  y=lerp(Math.min(y,foot),y,lerp(ramp,1,radius));
 }
 if(x>128&&x<203&&back>128&&back<197)ceiling=Math.min(ceiling,
  terraceCeiling(land,x,z-5),terraceCeiling(land,x,z+5));
 return Math.min(y,ceiling);
}
export function* groundPatch(b,land,pal,far){
 const step=far?20.4:7.67;
 const X=axis(land,'x',step,[-143,-122,-112,112,122,143]);
 const Z=axis(land,'z',step,[-157,-140,-136,-43,-21,-13].map(s=>land.r+s));
 const nx=X.length-1,nz=Z.length-1,rows=[];
 for(let j=0;j<=nz;j++){
  const z=Z[j],row=[];
  for(const x of X){
   const p=groundSample(land,x,z);
   let y=p.height;
   if(p.margin<32){
    // Stay close to the navigable outline. The wider noise in the terrain
    // sample is useful for the grass line but not for the water's edge.
    let margin=-Infinity;
    for(const q of land.parts)margin=Math.max(margin,q.r-Math.hypot(x-q.x,z-q.z));
    const delta=lerp(margin,p.margin,.21);
    y=lerp(Math.max(-18,delta*(delta<0?.49:.29)),y,fade(margin,4,24));
   }
   row.push({xyz:[x,y,z],y,noise:p.noise});
  }
  rows.push(row);
  if(!far&&j%11===10)yield;
 }
 for(let j=0;j<=nz;j++){
  const row=rows[j],z=Z[j],top=Math.max(0,j-1),bot=Math.min(nz,j+1);
  for(let i=0;i<=nx;i++){
   const x=X[i],v=row[i],left=Math.max(i-1,0),right=Math.min(nx,i+1);
   const l=row[left].y,r=row[right].y,u=rows[top][i].y,d=rows[bot][i].y;
   const y=cut(land,x,z,lerp(v.y,(l+r+u+d)*.25,fade(v.y,5,30)*(far?.15:.43)));
   const grade=Math.hypot((r-l)/(X[right]-X[left]),(d-u)/(Z[bot]-Z[top]));
   v.xyz[1]=y;v.grade=grade;v.color=soil(pal,x,y,z,grade,v.noise,land.peak);
  }
  if(!far&&j%11===10)yield;
 }
 const start=b.k.length;
 for(let j=0;j<nz;j++){
  for(let i=0;i<nx;i++){
   const a=rows[j][i],c=rows[j+1][i],d=rows[j+1][i+1],e=rows[j][i+1];
   b.quad(a.xyz,c.xyz,d.xyz,e.xyz,a.color,ROCK,c.color,d.color,e.color);
  }
  if(!far&&j%14===13)yield;
 }
 b.patch(start,nz,nx,{reversed:true});
 if(!far){
  yield;
  yield* rockSpurs(b,pal,rows,land.peak,land.port,false,
   (x,z)=>Math.abs(x)<151&&z>land.r-151||inVillage(land,x,z));
  yield;
 }
 const shadeGround=(x,z,r,amount)=>{
  const endX=Math.min(nx,slot(X,x+r)+1),endZ=Math.min(nz,slot(Z,z+r)+1);
  for(let j=slot(Z,z-r);j<=endZ;j++)for(let i=slot(X,x-r);i<=endX;i++){
   const intensity=1-((x-X[i])**2+(z-Z[j])**2)/(r*r);
   if(intensity>0)canopyShade(b,start,nx,nz,i,j,1-amount*intensity*intensity);
  }
 };
 // The exact mesh diagonal matters. Re-evaluating the analytic field at
 // the same point can leave metres of daylight under a tree.
 const height=(x,z)=>{
  const i=slot(X,x),j=slot(Z,z);
  const s=clamp((x-X[i])/(X[i+1]-X[i])),t=clamp((z-Z[j])/(Z[j+1]-Z[j]));
  const p=rows[j],q=rows[j+1];
  return p[i].xyz[1]*(1-Math.max(s,t))+q[i+1].xyz[1]*Math.min(s,t)+
    (s>t?p[i+1]:q[i]).xyz[1]*Math.abs(s-t);
 };
 return {height,shadeGround,x0:X[0],x1:X[nx],z0:Z[0],z1:Z[nz]};
}

// Ambient occlusion is baked into the six copies of a shared grid point.
// It follows the real hill, with no extra draw, billboard or depth offset.
export function canopyShade(b,start,nx,nz,i,j,gain,wrap=false){
 const at=(x,z,k)=>{
  const offset=((z*nx+x)*6+start+k)*3;
  b.c[offset]*=gain;b.c[offset+1]*=gain;b.c[offset+2]*=gain;
 };
 if(i<nx&&j<nz){at(i,j,0);at(i,j,3)}
 if(i<nx&&j>0)at(i,j-1,1);
 const left=i?i-1:wrap?nx-1:-1;
 if(left>=0&&j>0){at(left,j-1,2);at(left,j-1,4)}
 if(left>=0&&j<nz)at(left,j,5);
}

// Short, fractured outcrops. Use the actual six triangles around a vertex,
// including their diagonal. The entire outer rim lies just inside the soil.
// Longer ribs run down the slope while sheltered ground shows through.
export function* rockSpurs(b,pal,rows,peak,id,wrap,blocked){
 const R=rng(52648+id),count=rows[0].length;
 for(let j=1;j<rows.length-1;j++){
  if(!wrap&&j%11===0)yield;
  const a=rows[j-1],row=rows[j],d=rows[j+1];
  for(let i=wrap?0:1;i<count-(wrap?0:1);i++){
   const v=row[i],p=v.xyz,[x,y,z]=p;
   if(y<(wrap?5:10)||blocked(x,z))continue;
   const exposed=.36*Math.sin(.083*x+.049*z+id)+.35*Math.cos(.064*z-.042*x-id*.7);
   const crop=fade(v.grade+.36*exposed,wrap?.46:.76,wrap?1.03:1.74);
   if(R()>(.025+.25*crop+.103*fade(y/peak,.51,1))*(.57+exposed))continue;
   const l=(i+count-1)%count,r=(i+1)%count;
   const edges=[d[i],d[r],row[r],a[i],a[l],row[l]].map(t=>t.xyz);
   if(edges.some(([u,h,w])=>h<2||blocked(u,w)))continue;
   const relief=Math.min(wrap?4.5:7,Math.max(...edges.map(q=>Math.abs(q[1]-y)))*.42+1);
   const rise=relief*R(.54,1.23);
   const oxidised=blend(pal[2],0x8b785e,R(.04,.29));
   const shadow=shade(blend(v.color,oxidised,.63),R(.59,.82));
   const facet=blend(oxidised,0xcab797,R(.03,.31));
   const rim=[],lip=[],tone=[];
   for(const q of edges){
    const ratio=(q[1]-y)/relief;
    const reach=R(.5,.93)*(.73+.27*fade(Math.abs(ratio),.2,1.7));
    const point=(t,h)=>[lerp(x,q[0],t),lerp(y,q[1],t)+h,lerp(z,q[2],t)];
    rim.push(point(reach,-.21));
    lip.push(point(reach*R(.28,.78),rise*R(.41,1.02)*(.53+.49*fade(ratio,-1.9,.44))));
    tone.push(shade(facet,R(.71,1.02)+.18*fade(ratio,-1.9,.44)));
   }
   const tip=[x,y+rise,z],start=b.k.length;
   for(let k=0;k<6;k++){
    const t=(k+1)%6;
    b.quad(rim[k],rim[t],lip[t],lip[k],shadow,ROCK,shadow,tone[t],tone[k]);
   }
   b.patch(start,6,1,{wrapU:true,reversed:true});
   for(let k=0;k<6;k++){
    const t=(k+1)%6;
    b.tri(lip[k],lip[t],tip,tone[k],ROCK,tone[t],facet);
   }
  }
 }
}

// Eroded ledges, broader along the strand. A dark wet plinth, an iron
// seam and a lighter, broken upper lip all follow one tilted bedding plane.
export function ledge(b,R,x,y,z,az,span,h,pal,small=false){
 const c=Math.cos(az),s=Math.sin(az),n=small?5:6;
 const depth=span*R(.31,.59),lip=R(-.21,.15),tilt=R(-.19,.18);
 const stone=shade(blend(pal[2],0x526572,R(.14,.53)),R(.77,1.08));
 const upper=blend(stone,0xd6bb8f,R(.055,.27)),dark=shade(stone,.49);
 const profile=small?[[1,-.89,dark],[.76,.71,stone]]:
  [[1.02,-.99,dark],[1,.31,stone],[.92,.44,shade(upper,.72)],[.81,.87,upper]];
 const bands=[],a0=R(0,.71),m=profile.length-1;
 for(let i=0;i<n;i++){
  const a=a0+i*TAU/n,rad=R(.83,1.1),u=rad*Math.cos(a),v=rad*Math.sin(a);
  bands.push(profile.map(([w,t])=>{
   const dx=u*depth*w-depth*t*.14,dz=v*span*w;
   return [x+dx*c-dz*s,y+h*(t+u*lip+v*tilt),z+dx*s+dz*c];
  }));
 }
 const start=b.k.length;
 for(let i=0;i<n;i++){
  const a=bands[i],d=bands[(i+1)%n];
  for(let j=0;j<m;j++){
   const low=profile[j][2],high=profile[j+1][2];
   b.quad(a[j],a[j+1],d[j+1],d[j],low,ROCK,high,high,low);
  }
 }
 b.patch(start,n,m,{wrapU:true});
 const crest=[x-depth*c*.1,y+h,z-depth*s*.1];
 const foot=[x,y-Math.max(h,depth)-.61,z];
 for(let i=0;i<n;i++){
  const k=(i+1)%n;
  b.tri(bands[i][m],crest,bands[k][m],upper,ROCK,shade(upper,1.11),upper);
  b.tri(bands[i][0],bands[k][0],foot,dark,ROCK);
 }
}
