// An island-local contact print made from the streamed, static triangles.
// The two channels are distances to the falling and rising waterlines.
// The last 256 rows hold a finer print of the piles and underside of the
// decking. No extra render pass, scene traversal, or per-frame repaint.
export const PRINT_SIZE=1024;
const n=PRINT_SIZE,split=768,apron=2*n*split;
// Extra padding beyond the projecting fenders keeps the dim penumbra
// inside the inset, including the bilinear footprint at its four edges.
const pierScale=3.6;
const ramp=Uint8Array.from({length:1024},(_,i)=>Math.round(255*(1-Math.sqrt(i/1024))));

function line(mask,channel,x,z,u,v,radius,floor,ceil){
 const left=Math.max(0,Math.ceil(Math.min(x,u)-radius)),right=Math.min(n-1,Math.floor(Math.max(x,u)+radius));
 const top=Math.max(floor,Math.ceil(Math.min(z,v)-radius)),bottom=Math.min(ceil,Math.floor(Math.max(z,v)+radius));
 const a=u-x,b=v-z,inv=1/(a*a+b*b||1),r2=radius*radius,lookup=1024/r2;
 for(let j=top;j<=bottom;j++){
  const k=j-z;
  for(let i=left,p=2*(n*j+left)+channel;i<=right;i++,p+=2){
   const h=i-x,s=Math.max(0,Math.min(1,(a*h+b*k)*inv));
   const d2=(h-a*s)**2+(k-b*s)**2;
   if(d2<r2)mask[p]=Math.max(mask[p],ramp[(d2*lookup)|0]);
  }
 }
}

// Cut a triangle once at a horizontal plane. The odd vertex gives both
// crossing edges, including on a vertical face or almost vertical pile.
function cut(mask,p,i,y,channel,scale,oz,radius,dock){
 const a=p[i+1]<y,b=p[i+4]<y,c=p[i+7]<y;
 if(a===b&&b===c)return;
 const j=b===c?i:a===c?i+3:i+6,k=j===i?i+3:i,l=j===i+6?i+3:i+6;
 const h=p[j+1],s=(y-h)/(p[k+1]-h),t=(y-h)/(p[l+1]-h);
 const x=p[j],z=p[j+2];
 line(mask,channel,
  (x+s*(p[k]-x))*scale+511.5,(z+s*(p[k+2]-z))*scale+oz,
  (x+t*(p[l]-x))*scale+511.5,(z+t*(p[l+2]-z))*scale+oz,
  radius,dock?split:0,dock?n-1:split-1);
}

// Project the underside only. The upper edge of a gantry or a rope
// crossing above a berth must not leave a permanent mark on the sea.
function underside(mask,p,i,oz){
 const x=p[i]*pierScale+511.5,z=p[i+2]*pierScale+oz;
 const a=(p[i+3]-p[i])*pierScale,b=(p[i+5]-p[i+2])*pierScale;
 const c=(p[i+6]-p[i])*pierScale,d=(p[i+8]-p[i+2])*pierScale;
 const det=a*d-b*c;
 if(Math.abs(det)<.01)return;
 const left=Math.max(0,Math.ceil(x+Math.min(0,a,c))),right=Math.min(n-1,Math.floor(x+Math.max(0,a,c)));
 const top=Math.max(split,Math.ceil(z+Math.min(0,b,d))),bottom=Math.min(n-1,Math.floor(z+Math.max(0,b,d)));
 for(let j=top;j<=bottom;j++)for(let k=left;k<=right;k++){
  const s=((k-x)*d-(j-z)*c)/det,t=((j-z)*a-(k-x)*b)/det;
  if(s>=0&&t>=0&&s+t<=1)mask[2*(j*n+k)+1]=255;
 }
}

function* stamp(mask,meshes,scale,r,dock){
 const oz=dock?split+127.5-pierScale*(r+14):r?439.5:383.5;
 const radius=Math.min(7.5,5.7*scale);
 for(const m of meshes){
  if(!m.isMesh||m.isInstancedMesh)continue;
  const p=m.geometry.attributes.position?.array;
  if(!p||m.geometry.index)continue;
  // Short batches bound the extra work during terrain streaming.
  for(let i=0;i<p.length;i+=9){
   if(i&&i%864===0)yield;
   const lo=Math.min(p[i+1],p[i+4],p[i+7]),hi=Math.max(p[i+1],p[i+4],p[i+7]);
   if(dock){
    if(lo>2.35||hi<0)continue;
    if(lo<0)cut(mask,p,i,0,0,pierScale,oz,1.4*pierScale,true);
    cut(mask,p,i,1.95,1,pierScale,oz,2.4*pierScale,true);
    if(hi<=2.35&&lo>.4)underside(mask,p,i,oz);
   }else if(lo<.32&&hi>=-.24){
    cut(mask,p,i,-.24,0,scale,oz,radius,false);
    cut(mask,p,i,.32,1,scale,oz,radius,false);
   }
  }
 }
}

// At most one island overlaps the local bed. Keep one reusable print,
// release model references when it streams out, and only publish a
// completed layer. Anonymous local scenes never acquire a chart imprint.
export class ShorePrint{
 constructor(){
  this.mask=new Uint8Array(n*n*2);
  this.zone=new Float32Array(4); // quay radius, pixels/m, coast ready, pier ready
 }
 locate(site){
  const z=this.zone;
  if(this.site!==site||this.root&&!this.root.parent?.parent){
   this.site=site;this.root=this.town=this.dock=this.job=null;
   z[0]=site?.quay?site.r:0;
   z[1]=!site?0:site.quay?1:Math.min(2.5,305/site.r);
   z[2]=z[3]=0;
  }
 }
 advance(scene){
  const {site,zone:z}=this;
  if(!site||!scene||z[2]&&(!z[0]||z[3]))return false;
  if(!this.root){
   const group=scene.children.find(g=>g.userData.stream);
   if(!group)return false;
   const label=site.quay?'Harbour '+site.port:'Reef '+site.id;
   this.root=group.children.find(g=>g.name===label);
   if(!this.root)return false;
   this.town=this.root.children.find(g=>g.name==='Town');
   this.dock=this.root.children.find(g=>g.name==='Inner basin');
  }
  const pier=!!z[2];
  if(!this.job){
   // The island renderer keeps the coarse outline at index 0 of
   // a reef. In a harbour, animate() owns nested groups only.
   const group=pier?this.dock:site.quay?this.town:this.root;
   if(!group?.visible||!group.children.length)return false;
   if(!site.quay&&group.children.length<2)return false;
   const parts=site.quay?group.children:group.children.slice(1);
   this.mask.fill(0,pier?apron:0,pier?this.mask.length:apron);
   this.job=stamp(this.mask,parts,z[1],z[0],pier);
  }
  const end=performance.now()+.76;
  do{
   if(this.job.next().done){
    this.job=null;z[pier?3:2]=1;
    return true;
   }
  }while(performance.now()<end);
  return false;
 }
}
