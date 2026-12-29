// Rendering only. The full survey and the moving fleet use the same columns,
// indices and normals. A port call must not triangulate the entire atlas.
import * as T from 'three';
import {cliffProfile,ridgeRows} from '../game/world/cliffRelief.js';
import {shade,blend} from './forge.js';
import {followLight} from './coastStone.js';

// Sew two rows of unequal detail without splitting the old brow. The
// solitary lower edge is shared with the surf geometry. A halfway column
// can share its lower pin with the preceding one; emit just one triangle.
function join(out,a,b){
 const n=a.length-1,m=b.length-1;
 for(let i=0,j=0;i<n||j<m;){
  if((2*i+1)*m<=(2*j+1)*n){
   if(a[i]!==b[j]&&a[i+1]!==b[j])out.push(a[i],a[i+1],b[j]);
   i++;
  }else{
   if(a[i]!==b[j]&&a[i]!==b[j+1])out.push(b[j],a[i],b[j+1]);
   j++;
  }
 }
}

function ridgeMesh(bank,{sections}){
 const rows=ridgeRows(bank,sections),count=sections.length;
 const columns=new Map(),vertices=[],strips=new Map(),tops=new Map();
 let extra=0;
 const add=point=>count*8+vertices.push(point)-1;
 const plain=j=>({face:[8*j+4,8*j+5],back:[8*j+6,8*j+7]});
 for(const [j,row] of rows){
  const blocks=row[0].t===0?[]:[plain(j)];
  for(const {t,top,beds,light} of row){
   const pin=(t<=.5?j:(j+1)%count)*8;
   const col=t===0?pin+5:add({point:top,light,tone:1});
   if(t===0)tops.set(j,{top,light});
   else add({point:top,light,tone:1});
   blocks.push({face:[pin+4,...beds.map(add),col],back:[col+1,pin+7]});
  }
  columns.set(j,blocks);
 }
 if(rows.size)for(let j=0;j<count;j++){
  const end=(j+1)%count;
  if(!columns.has(j)&&!columns.has(end))continue;
  const row=columns.get(j)??[plain(j)],out=[];
  for(const [i,l] of row.entries()){
   const r=row[i+1]??columns.get(end)?.[0]??plain(end);
   join(out,l.face,r.face);
   join(out,l.back,r.back);
  }
  strips.set(j,out);
  extra+=out.length-12;
 }
 return {vertices,tops,strips,extra};
}

export function* foldBanks(rows){
 const profiles=[],bases=[],ridges=[];
 let size=0,above=0,total=0;
 for(const {bank,points} of rows){
  const profile=cliffProfile(bank,points);
  profiles.push(profile);
  yield;
  const ridge=ridgeMesh(bank,profile);
  ridges.push(ridge);
  if(ridge.vertices.length)yield;
  // Triangulate just the unlit base, never a fan between distant summits.
  const base=T.ShapeUtils.triangulateShape(points.map(q=>new T.Vector2(q.x,q.z)),[]);
  bases.push(base);
  size+=points.length+profile.sections.length*8+ridge.vertices.length;
  above+=base.length*3+profile.sections.length*30+ridge.extra;
  total+=base.length*3+profile.sections.length*36+ridge.extra;
 }
 const pos=new Float32Array(size*3),rgb=new Float32Array(size*3),chalk=new Float32Array(size);
 const Index=size>65535?Uint32Array:Uint16Array,all=new Index(total);
 let v=0,f=0,w=above;
 function vertex(point,color,zone){
  pos.set(point,v*3);rgb.set(color,v*3);chalk[v++]=zone;
 }
 for(const [i,{points}] of rows.entries()){
  const {rock,crown,ceramic,sections}=profiles[i],floor=v;
  const base=shade(rock,.56);
  for(const p of points)vertex([p.x,-1,p.z],base,0);
  for(const [a,b,c] of bases[i]){
   all[f++]=floor+a;all[f++]=floor+c;all[f++]=floor+b;
  }
  const offset=v,ridge=ridges[i];
  const colors=[shade(rock,.45),shade(rock,.63),blend(rock,crown,.04),blend(rock,crown,.09),blend(rock,crown,.25),shade(crown,.83),shade(rock,.65)];
  // Split the crest normal from the vertical back of the cliff.
  for(let j=0;j<sections.length;j++){
   const s=sections[j],summit=ridge.tops.get(j);
   for(const k of [0,1,2,3,4,5,5,6]){
    if(k===5&&summit)vertex(summit.top,shade(colors[k],summit.light),1);
    else vertex(s.points[k],shade(colors[k],s.light),ceramic?1:0);
   }
   const a=offset+j*8,b=offset+(j+1)%sections.length*8;
   // Troughs can expose the -48 m skirt. It can be culled independently
   // of the waterline, which belongs to the above-water faces as well.
   all[w++]=a;all[w++]=a+1;all[w++]=b;all[w++]=b;all[w++]=a+1;all[w++]=b+1;
   const strip=ridge.strips.get(j);
   for(const k of strip?[1,2,3]:[1,2,3,4,6]){
    all[f++]=a+k;all[f++]=a+k+1;all[f++]=b+k;
    all[f++]=b+k;all[f++]=a+k+1;all[f++]=b+k+1;
   }
   if(strip)for(const index of strip)all[f++]=offset+index;
   if(j%256===255)yield;
  }
  for(const {point,tone,light} of ridge.vertices){
   vertex(point,shade(tone===1?colors[5]:blend(rock,crown,tone),light),1);
  }
 }
 yield;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));
 g.setAttribute('chalk',new T.BufferAttribute(chalk,1));
 g.setAttribute('color',new T.BufferAttribute(rgb,3));
 g.setIndex(new T.BufferAttribute(all,1));
 g.computeVertexNormals();
 yield;
 const batches=[];
 for(let i=0;i<all.length;){
  const end=Math.min(i<above?above:all.length,i+3*64);
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let j=i;j<end;j++){
   const at=all[j]*3;
   left=Math.min(left,pos[at]);right=Math.max(right,pos[at]);
   top=Math.min(top,pos[at+2]);bottom=Math.max(bottom,pos[at+2]);
  }
  batches.push({left,right,top,bottom,first:i,end,underwater:i>=above});
  i=end;
 }
 return {g,profiles,all,batches};
}

export function drawBanks(g,parts,p,reach){
 const indices=g.index;
 let n=0;
 if(reach>0)for(const {all,batches} of parts)for(const b of batches){
  const dx=Math.max(0,b.left-p.x,p.x-b.right),dz=Math.max(0,b.top-p.z,p.z-b.bottom);
  const radius=b.underwater?Math.min(14000,reach+2200):reach+2200;
  if(dx*dx+dz*dz>radius*radius)continue;
  indices.array.set(all.subarray(b.first,b.end),n);
  n+=b.end-b.first;
 }
 indices.clearUpdateRanges();
 if(n){indices.addUpdateRange(0,n);indices.needsUpdate=true}
 g.setDrawRange(0,n);
 return n!==0;
}

// Share draw calls between the numerous short inlets. Allocate a page only
// after its first completed bank, upload changed spans and retire empty pages.
// Reserve the usual 36 indices per 8 vertices, accounting for denser
// ridge strips separately so the page cannot overflow as it fills up.
const capacity=32768;
function newPage(root,count,indices){
 const size=Math.max(capacity,count);
 const g=new T.BufferGeometry(),Index=size>65535?Uint32Array:Uint16Array;
 for(const key of ['position','normal','color','chalk']){
  const n=key==='chalk'?1:3;
  g.setAttribute(key,new T.BufferAttribute(new Float32Array(size*n),n).setUsage(T.DynamicDrawUsage));
 }
 const slots=Math.max(indices,Math.ceil(size*4.5));
 g.setIndex(new T.BufferAttribute(new Index(slots),1).setUsage(T.DynamicDrawUsage));
 g.setDrawRange(0,0);
 const mesh=new T.Mesh(g,root.material);
 mesh.name='断瓷海 · 三条旧潮线';mesh.frustumCulled=false;mesh.renderOrder=-5;
 followLight(mesh);
 root.add(mesh);
 return {mesh,parts:[],size,used:0,slots};
}

function changed(a,start,count){
 a.addUpdateRange(start,count);
 a.needsUpdate=true;
}
function rebase(part,first){
 const delta=first-part.first;
 if(delta)for(let i=0;i<part.all.length;i++)part.all[i]+=delta;
 part.first=first;
}
// Prefer a vacated span. Only compact if there is enough free space on
// this page but no single gap fits. No work here during steady sailing.
function place(page,count){
 let first=0;
 for(const part of page.parts){
  if(part.first-first>=count)return first;
  first=part.first+part.count;
 }
 if(first+count<=page.size)return first;
 first=0;
 for(const part of page.parts){
  if(first!==part.first){
   for(const a of Object.values(page.mesh.geometry.attributes)){
    const n=a.itemSize;
    a.array.copyWithin(first*n,part.first*n,(part.first+part.count)*n);
    changed(a,first*n,part.count*n);
   }
   rebase(part,first);
  }
  first+=part.count;
 }
 return first;
}

export function bankPages(root){
 const pages=[];
 return {
  insert({g,all,batches}){
   const count=g.attributes.position.count;
   let page=pages.find(q=>q.size-q.used>=count&&q.slots>=all.length);
   if(!page){page=newPage(root,count,all.length);pages.push(page)}
   const first=place(page,count);
   for(const [key,src] of Object.entries(g.attributes)){
    const a=page.mesh.geometry.attributes[key],at=first*a.itemSize;
    a.array.set(src.array,at);
    changed(a,at,src.array.length);
   }
   // A page can later cover a coast outside its original ray-cast bounds.
   g.computeBoundingSphere();
   const target=page.mesh.geometry;
   if(target.boundingSphere)target.boundingSphere.union(g.boundingSphere);
   else target.boundingSphere=g.boundingSphere.clone();
   target.boundingBox=null;
   const part={all,batches,count,first:0};
   rebase(part,first);
   page.parts.push(part);page.parts.sort((a,b)=>a.first-b.first);
   page.used+=count;page.slots-=all.length;
   // The staging geometry never entered the scene. Keep only the indices,
   // bounds and the profile needed by the near-field rock and ironwork.
   g.dispose();
   return ()=>{
    page.parts.splice(page.parts.indexOf(part),1);
    page.used-=count;page.slots+=all.length;
    if(!page.used){
     page.mesh.removeFromParent();
     page.mesh.geometry.dispose();
     pages.splice(pages.indexOf(page),1);
    }
   };
  },
  draw(p,reach){
   for(const {mesh,parts} of pages)mesh.visible=drawBanks(mesh.geometry,parts,p,reach);
  }
 };
}
