import * as T from 'three';
import {lerp,rng} from '../math.js';
import {inland} from '../game/world/geometry.js';
import {blend,shade} from './forge.js';

// Intersect the vertical section at t with the actual A-C-B / B-C-D
// triangles drawn in porcelain.js. Interpolating both rails instead would
// leave air under the scree wherever one side of a ledge is higher.
function surface(a,b,t,y,out){
 let k=1;
 while(k<4&&y>lerp(a.points[k+1][1],b.points[k+1][1],t))k++;
 const A=a.points[k],B=b.points[k],C=a.points[k+1],D=b.points[k+1];
 const lower=y<lerp(C[1],B[1],t);
 const L=lower?A:C,R=lower?B:D,lo=lower?A:B,hi=lower?C:D;
 const v=(y-lerp(L[1],R[1],t))/(hi[1]-lo[1]);
 const dx=lerp(a.x,b.x,t),dz=lerp(a.z,b.z,t);
 const x=lerp(L[0],R[0],t)+(hi[0]-lo[0])*v;
 const z=lerp(L[2],R[2],t)+(hi[2]-lo[2])*v;
 // Even an undercut stays landward of the surveyed edge. Narrow spits can
 // turn back on themselves. Omit their outlying fragments at the bend.
 const p={x:Math.fround(lerp(x,dx,out)),z:Math.fround(lerp(z,dz,out))};
 return inland(p)?[p.x,y,p.z]:null;
}

function fracture(tile){
 const {sections,rock,crown,ceramic}=tile.profile,R=rng(tile.seed);
 const position=[],color=[],chalk=[],indices=[];
 // A bed turns from a deeply shaded underside, over the fractured lip,
 // onto a pale, flatter top. The last row returns into the real cliff.
 function bed(a,b,t,width,start,height,projection,slab){
  const size=slab?7:5,offset=chalk.length;
  const lean=R(-.16,.16),tilt=R(-.19,.19);
  const pigment=shade(blend(rock,crown,slab?R(.035,.2):R(.055,.28)),R(.73,1.15));
  const braces=slab?[0,.14,.36,.62,.8,.92,1]:[0,.16,.69,.85,1];
  const relief=slab?[-.12,.71,.87,.79,1,.78,-.15]:[-.14,.88,1,.84,-.18];
  const light=slab?[.31,.55,.81,.77,1.11,1.37,.71]:[.24,.49,.96,1.48,.78];
  const phase=R(0,1),shift=R(.26,.74);
  for(let c=0;c<=size;c++){
   const s=(c===0||c===size?c:c+R(-.31,.31))/size;
   const e=s>shift?(1-s)/(1-shift):s/shift;
   const bulge=projection*R(.81,1.07)*e**(slab?.26:.33);
   const heightRatio=(.81+.18*e)*R(.91,1.08);
   const seed=phase*.48+.23*Math.sin(phase*18+c*2.1);
   const slant=(s-.5)*tilt+.06*seed;
   const u=lerp(a.light,b.light,t)*R(.86,1.11);
   for(let k=0;k<braces.length;k++){
    const f=braces[k];
    const w=t+width*((s-.5)+lean*(f-.5));
    // Only the upper edge tilts. Two wet corners cannot be clipped to
    // the same height and collapse into a sliver on the waterline.
    const h=start+height*f*(heightRatio+slant+.035*R(-1,1));
    const p=surface(a,b,w,h,c===0||c===size?-.14:Math.min(.962,relief[k]*bulge));
    if(!p){
     position.length=color.length=offset*3;chalk.length=offset;
     return;
    }
    position.push(...p);color.push(...shade(pigment,u*light[k]));chalk.push(ceramic?2:3);
   }
  }
  const n=braces.length;
  for(let c=0;c<size;c++)for(let k=0;k<n-1;k++){
   const i=offset+c*n+k;
   indices.push(i,i+1,i+n,i+n,i+1,i+n+1);
  }
 }
 for(let j=tile.first;j<tile.end;j++){
  const a=sections[j],b=sections[(j+1)%sections.length];
  const length=Math.hypot(a.x-b.x,a.z-b.z);
  const height=Math.min(a.points[5][1],b.points[5][1]);
  const site=a.mark||b.mark;
  const near=site&&Math.min(Math.abs(a.local),Math.abs(b.local));
  const reserved=site&&near<(site.id==='window'?139:124);
  if(!reserved&&height>48){
   // A buttress rises out of a pile of lower beds, never a solitary
   // round boulder stuck half way up the wall.
   const n=Math.ceil(length/R(116,214));
   for(let j=0;j<n;j++){
    if(R()<.14)continue;
    const width=Math.min(.84,R(102,229)/length);
    const t=lerp(width*.59,1-width*.59,(j+R(.27,.77))/n);
    const h=Math.min(height*.63,174,width*length*R(.54,1.25))*R(.59,1.08);
    const depth=R(.26,.58);
    if(h>16)bed(a,b,t,width,R(.66,6),h,depth,true);
    if(h>34){
     const u=t+width*R(-.1,.1);
     bed(a,b,u,width*.72,5,h*R(.23,.43),depth+.29,false);
     bed(a,b,u,width*.68,h*.34,h*R(.18,.32),depth+.19,false);
    }
   }
  }
  const stairs=reserved&&site.id==='lift';
  const runs=Math.ceil(length/(ceramic?R(35,68):R(58,106)));
  // Interlock platy fragments and two scales of tossed stones. A few bare
  // cuts let waves reach the dark wet parent rock. Keep the first stair,
  // landing braces and the broken end of the chain legible.
  for(let n=0;n<runs;n++){
   const width=Math.min(.83,R(1.13,1.68)/runs);
   const t=lerp(width*.59,1-width*.59,(n+R(.11,.89))/runs);
   const low=stairs?4.34:R(.23,1.35);
   let h=Math.min(height*.45,reserved?R(13,28):R(13,39));
   if(stairs)h=R(2,8);
   const taper=R(.57,.88);
   bed(a,b,t,width,low,h*.67,taper,false);
   if(!stairs&&R()<.8)bed(a,b,t+R(-.11,.11)*width,width*R(.44,.77),low+h*.41,h*.56,taper*.74,false);
   if(R()<.86)bed(a,b,t+R(-.22,.22)*width,width*.52,low,h*R(.28,.47),1.08,false);
   if(!stairs&&ceramic)bed(a,b,t+R(-.31,.31)*width,width*R(.16,.36),.17,h*R(.12,.32),1.14,false);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(position,3));
 g.setAttribute('color',new T.Float32BufferAttribute(color,3));
 g.setAttribute('chalk',new T.Float32BufferAttribute(chalk,1));
 g.setIndex(indices);
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}

// Cold coastlines own only a bounding box, never a second continent mesh.
// Load at most one kilometre of detail per frame, nearest first. Retain
// invisible tiles across a turn, dispose on departure. The material belongs
// to the parent and is shared across draws.
export function waveCut(root,profiles){
 const tiles=[];
 for(const [i,profile] of profiles.entries()){
  const sections=profile.sections;
  let first=0,length=0,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let j=0;j<sections.length;j++){
   const a=sections[j],b=sections[(j+1)%sections.length];
   left=Math.min(left,a.x,b.x);right=Math.max(right,a.x,b.x);
   top=Math.min(top,a.z,b.z);bottom=Math.max(bottom,a.z,b.z);
   length+=Math.hypot(a.x-b.x,a.z-b.z);
   if(length<1040&&j+1<sections.length)continue;
   tiles.push({profile,seed:'rock-'+i+'-'+first,first,end:j+1,left,right,top,bottom});
   first=j+1;length=0;left=top=Infinity;right=bottom=-Infinity;
  }
 }
 let x=Infinity,z=Infinity,queue=[];
 const live=new Set();
 return p=>{
  if((p.x-x)**2+(p.z-z)**2>180**2){
   x=p.x;z=p.z;queue=[];
   const distance=b=>Math.max(0,b.left-x,x-b.right)**2+Math.max(0,b.top-z,z-b.bottom)**2;
   for(const b of live){
    const d=distance(b);
    b.mesh.visible=d<2180**2;
    if(d>2910**2){
     b.mesh.removeFromParent();b.mesh.geometry.dispose();b.mesh=null;live.delete(b);
    }
   }
   if(root.visible)for(const b of tiles){
    if(b.mesh||b.left-x>2180||x-b.right>2180||b.top-z>2180||z-b.bottom>2180)continue;
    const d=distance(b);
    if(d<2180**2){b.d=d;queue.push(b)}
   }
   queue.sort((a,b)=>b.d-a.d);
  }
  const tile=queue.pop();
  if(!tile)return;
  const mesh=new T.Mesh(fracture(tile),root.material);
  mesh.renderOrder=-4;mesh.name='Wave-cut shelf';
  tile.mesh=mesh;live.add(tile);root.add(mesh);
 };
}
