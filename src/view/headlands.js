import {DynamicDrawUsage} from 'three';
import {TAU,rng,clamp,smooth} from '../math.js';
import {beaconStation,beaconPulse} from '../game/beaconGeometry.js';
import {Forge,ROCK,LAMP,blend,shade} from './forge.js';
import {inVillage} from './ridge.js';
import {beacon} from './coast.js';
import {groundPatch,soil,ledge,rockSpurs,canopyShade} from './shoreRelief.js';
import {climates,groveTree,copse,undergrowth} from './shoreCanopy.js';
export {groveTree};

// The far outline and the arriving ship see the same stands. Random streams
// for shore, terrain and vegetation never change the neighbouring buildings.
export function headland(b,land,far=false){
 for(const phase of terrainStages(b,land,far)){/* synchronous previews */}
}
export function* terrainStages(b,land,far=false){
 const {port:id,parts,r}=land,pal=climates[id],start=b.k.length;
 const {height,shadeGround,x0,x1,z0,z1}=yield* groundPatch(b,land,pal,far);
 const R=rng(9286+id);
 const reserved=(x,z)=>Math.abs(x)<151&&z>r-151||inVillage(land,x,z);
 // Long unbroken coves alternate with fingers of layered stone.
 if(!far){
  for(const p of parts){
   const steps=Math.ceil(p.r*TAU/11.6);
   for(let j=0;j<steps;j++){
    const a=TAU*j/steps+R(-.014,.014);
    if(Math.sin(a*4+id)+.37*Math.sin(a*11+.48*p.x)<-.27)continue;
    const s=Math.sin(a),c=Math.cos(a),width=R(3.2,10.7),rad=p.r-width*.63;
    const x=p.x+c*rad,z=p.z+s*rad,y=height(x,z);
    if(y>5.9||y<-.6||reserved(x,z))continue;
    ledge(b,R,x,y-.48,z,a,width,R(.26,.74)*width,pal);
    shadeGround(x,z,width*1.49,.32);
    const u=x-s*width*.75,v=z+c*width*.75;
    if(!reserved(u,v))ledge(b,R,u,height(u,v)-.3,v,a+.27,width*.47,width*.24,pal,true);
   }
   yield;
  }
 }
 const seed=rng(7837+id),brush=rng(id*3181+236);
 const spacing=Math.sqrt((x1-x0)*(z1-z0)/2560);
 const nx=Math.ceil((x1-x0)/spacing),nz=Math.ceil((z1-z0)/spacing);
 // Visit a shuffled grid. The coarse silhouette takes the same tree sites
 // as the near stand, and the ground beneath each is sampled at its own LOD.
 const cells=Array.from({length:nx*nz},(_,k)=>k);
 for(let i=cells.length-1;i>0;i--){
  const j=Math.floor(seed(0,i+1));[cells[i],cells[j]]=[cells[j],cells[i]];
 }
 let trees=0,brushes=0;
 const limit=far?5070:66900;
 for(let i=0;i<cells.length;i++){
  if(!far&&i%168===0)yield;
  if((b.k.length-start)/3>limit-150)break;
  const k=cells[i],x=x0+(k%nx+seed(.01,.99))*spacing,z=z0+(Math.floor(k/nx)+seed(.01,.99))*spacing;
  const chance=seed(),size=seed(),variety=seed(),twig=seed(),keep=seed();
  if(reserved(x,z))continue;
  const y=height(x,z);
  if(y<3.8)continue;
  const dx=(height(x+4,z)-height(x-4,z))/8,dz=(height(x,z+4)-height(x,z-4))/8;
  const grade=Math.hypot(dx,dz),alt=y/land.peak;
  const timberline=smooth((alt-.53)/.62),exposure=smooth((grade-.62)/1.28);
  const wind=.48*timberline+.52*exposure;
  const sun=.21*Math.sin(x*.042-z*.026)+.18*Math.sin(z*.061+x*.014)+.16*Math.sin(.097*x+.058*z);
  const cover=clamp(.98+sun-.49*exposure-.33*timberline);
  if(y<7.2||chance>cover){
   if(!far&&grade<1.17&&twig<.47&&brushes++<95)undergrowth(b,x,y,z,brush(1.6,3.4),pal,brush);
   continue;
  }
  const mature=variety<.28*(1-wind)&&grade<1.45&&alt<1.08&&trees<136;
  if(far&&!mature&&keep>.135)continue;
  const h=(13.5+size*11.6)*(1-.57*wind);
  if(mature){
   const kind=wind>.24||alt>.74?1:0;
   if(far){
    // A single silhouette represents the upper branches and the shrubs
    // under their canopy. Keep its foot on the coarse slope as well.
    const tint=blend(pal[3],pal[4],kind===1?.79:.28+twig*.58);
    copse(b,x,y,z,h*(kind===1?.55:.739),h,dx,dz,tint,brush,true,height);
   }else groveTree(b,x,y-.17,z,h,id,kind,false);
   trees++;
  }
  if(mature&&(far||twig<.18)){
   shadeGround(x,z,h*(far?1.21:.68),far?.22:.39);
   continue;
  }
  const span=(far?1.49:1.12)*Math.min(y*.83,(7.2+size*6.4)*(1-.49*wind));
  const tint=blend(blend(pal[3],pal[4],.26+twig*.69),pal[5],.045+.27*exposure+.23*timberline);
  const high=(.33+.25*twig)*h;
  copse(b,x,y,z,span,high,dx,dz,shade(tint,.74+size*.32),brush,far,height);
  if(!far)shadeGround(x,z,span*1.34,.38);
 }
}
// Change only the existing luminous glass cylinder. Its posts, roof, and
// surrounding terrain write depth as usual. No transparent overlay or light
// pass, and only the short contiguous RGB span is uploaded on a transition.
function installLamp(mesh,rock,station,start){
 const {kind,position,color}=mesh.geometry.attributes;
 const floor=station.base+station.height*.88;
 let first=start;
 while(first<kind.count&&(kind.getX(first)!==LAMP||position.getY(first)<floor))first++;
 if(first===kind.count)return;
 let end=first;
 while(end<kind.count&&kind.getX(end)===LAMP)end++;
 color.setUsage(DynamicDrawUsage);
 let last=-1;
 mesh.userData.watchLight=(t,range,weather)=>{
  // Same horizontal ranges as fileLights. The camera's slant distance
  // varies with the zoom and cannot determine whether a lamp is in sight.
  const reach=weather==='mist'?675:1700;
  const gain=range>=reach?0:smooth((reach-range)/(reach*.046))*(.046+.954*beaconPulse(rock,t));
  const value=Math.round(gain*96)/96;
  if(value===last)return;
  last=value;
  const r=.064+3.64*value,g=.032+1.66*value,b=.009+.318*value;
  for(let i=first;i<end;i++)color.setXYZ(i,r,g,b);
  color.clearUpdateRanges();
  color.addUpdateRange(first*3,(end-first)*3);
  color.needsUpdate=true;
 };
}
export function smallIsland(material,rock,far=false){
 const {id,r}=rock,b=new Forge(id+937,2),R=b.R;
 const station=rock.beacon?beaconStation(rock,R):null;
 const high=station?.high??r*R(.42,.86);
 const rings=[],n=far?24:48,steps=far?8:16,pal=climates[id%8];
 // Same polar contour at both resolutions, with a quiet summit under the
 // optical station and a short wet shelf just inside the collision radius.
 for(let j=0;j<=steps;j++){
  const row=[],v=j===0?0:j===1?.026:.026+.959*(j-1)/(steps-1);
  for(let i=0;i<n;i++){
   const a=i*TAU/n,noise=Math.sin(a*3+.5*id)+.56*Math.sin(a*7-id*.8)+.34*Math.sin(a*11+.36*id);
   const d=j<2?r+(j?-.8:1.72)+.58*noise:(r+1.17)*(1-v)*(1+(.007+.061*v)*noise);
   const x=Math.cos(a)*d-r*v*.19,z=Math.sin(a)*d+r*v*.11;
   const t=smooth(v),crest=high*(.4*v+.6*t);
   // Ridges outlive their neighbouring gullies on the weatherward face.
   // Both terms die away at the measured waterline and on the lamp summit.
   const wash=Math.sin(v*Math.PI),ridge=Math.sin(a*5+v*3.4-id*.38);
   const gulley=.23*noise*(1-v)+wash*(.14*ridge+.084*Math.sin(a*8+v*5.3+id));
   const y=j===0?-1.79:Math.min(high,crest*(1+gulley));
   const grade=(.4+3.18*v*(1-v)+.211*noise+.18*ridge)*high/r;
   row.push({xyz:[x,y,z],grade,color:soil(pal,x,y,z,grade,noise,high)});
  }
  rings.push(row);
  if(j>0)for(let i=0;i<n;i++){
   const k=(i+1)%n,p=rings[j-1],q=row;
   b.quad(p[i].xyz,q[i].xyz,q[k].xyz,p[k].xyz,p[i].color,ROCK,q[i].color,q[k].color,p[k].color);
  }
 }
 b.patch(0,steps,n,{reversed:true,wrapV:true});
 const last=rings[steps],summit=[-r*.19,high,r*.11];
 for(let i=0;i<n;i++){
  const v=last[i],k=last[(i+1)%n];b.tri(v.xyz,summit,k.xyz,v.color,ROCK,pal[2],k.color);
 }
 const blocked=(x,z)=>station&&Math.hypot(x-station.x,z-station.z)<station.height*.38+6;
 if(!far)for(const stage of rockSpurs(b,pal,rings,high,id,true,blocked)){/* compact reef patch */}
 const edge=rng(4378+id);
 if(!far)for(let i=0;i<n;i++){
  const a=i*TAU/n;
  if(Math.sin(3*a+.28*id)<-.41||edge()>.74)continue;
  const [X,y,Z]=rings[i%3===0?2:1][i].xyz;
  const span=Math.min(r*.079,edge(3,9));
  const inset=Math.max(0,Math.hypot(X,Z)-r+.67*span);
  const x=X-inset*Math.cos(a),z=Z-inset*Math.sin(a);
  ledge(b,edge,x,y-.52,z,a,span,span*edge(.28,.82),pal);
  if(i%2)ledge(b,edge,x+span*.64*Math.sin(a),y-1,z-span*.64*Math.cos(a),a+.16,span*.67,span*.31,pal,true);
 }
 // Pick points inside the emitted triangles rather than at polar grid
 // intersections. Gullies collect trees, exposed shoulders get wind scrub.
 const plants=rng(7178+id),sprig=rng(980+id),limit=far?1000:12750;
 const count=Math.min(far?21:40,Math.round(r*(far?.16:.31)));
 let trees=0;
 const cells=(steps-3)*n;
 for(let k=0;k<cells;k++){
  if(b.k.length/3>limit-142)break;
  // 137 is coprime to both meshes. Interleave all aspects so a large
  // island cannot use the whole detail budget on its seaward half.
  const index=(k*137)%cells,j=2+Math.floor(index/n),i=index%n,next=(i+1)%n;
  const chance=plants(),size=plants(),bloom=plants();
  const p=rings[j][i].xyz,q=rings[j+1][next].xyz;
  const d=plants()<.5?rings[j+1][i].xyz:rings[j][next].xyz;
  const u=plants(.08,.85),v=plants(.12,.88)*(1-u);
  const px=q[0]-p[0],py=q[1]-p[1],pz=q[2]-p[2];
  const tx=d[0]-p[0],ty=d[1]-p[1],tz=d[2]-p[2];
  const x=p[0]+u*px+v*tx,y=p[1]+u*py+v*ty,z=p[2]+u*pz+v*tz;
  if(y<3.5||blocked(x,z))continue;
  const det=px*tz-tx*pz,dx=(py*tz-ty*pz)/det,dz=(px*ty-tx*py)/det;
  const grade=Math.hypot(dx,dz),alt=y/high;
  const wind=.58*smooth((grade-.51)/1.23)+.42*smooth((alt-.42)/.56);
  const a=TAU*i/n,grove=.27*Math.sin(3*a+id*.49)+.21*Math.cos(a*5-3*j/steps);
  const cover=clamp((.79+grove-.67*wind)*(1-j/steps)*clamp(r/100,.71,1.32));
  if(chance>cover||grade>1.86)continue;
  const h=Math.min(r*.165,9+size*8)*(1-.56*wind);
  const hero=bloom<(far?.5:.33)*(1-wind)&&trees<count&&grade<1.34;
  if(hero){
   groveTree(b,x,y-.23,z,h,id%8,wind>.25?1:0,far);
   trees++;
  }
  if(far&&(hero||bloom>.7))continue;
  const span=Math.min(y*.77,r*.09,(4.5+size*7.1)*(1-.4*wind));
  const tint=blend(blend(pal[3],pal[4],.21+bloom*.61),pal[5],.04+.38*wind);
  copse(b,x,y,z,span,(.28+.34*bloom)*h,dx,dz,tint,sprig,far);
  if(!far)for(let h1=Math.max(1,j-2);h1<=Math.min(steps,j+2);h1++){
   for(let side=-5;side<=5;side++){
    const h2=(i+n+side)%n,[a,,d]=rings[h1][h2].xyz,t=1-((x-a)**2+(z-d)**2)/(span*span*1.34);
    if(t>0)canopyShade(b,0,n,steps,h2,h1,1-.39*t*t,true);
   }
  }
 }
 const start=b.k.length;
 if(station)beacon(b,station.x,station.z,station.height,station.base);
 const mesh=b.mesh(material,!far);mesh.position.set(rock.x,0,rock.z);
 if(station)installLamp(mesh,rock,station,start);
 return mesh;
}
