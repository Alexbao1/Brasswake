// World-space water only. Theatre maps, battles and the showroom have
// independent local origins and do not share the chart's geology.
import {berths,bounds,islands} from '../game/archipelago.js';
import {coasts,regionAt,regions} from '../game/world/coasts.js';
import {clamp,smooth} from '../math.js';

export const chartWater=land=>land===islands;

// Deep absorption relative to the chart swatch, shoal, strand, long
// swell, local chop, shelf extent. Keep storm energy a weather property.
const waters={
 鲸湾:[[.58,.92,1],    0x24b7ac,0x9bd1a5,1,   1,   1   ], // shell sand
 瓷心:[[1.44,1.06,.87],0x337989,0xcd8661,.76, 1.12,.74 ], // iron-stained ledges
 盐眠:[[1.16,1.14,1.13],0xbce7df,0xf7dbcb,.65,.62, 1.31], // salt pans
 花汊:[[.82,1,.59],    0x61a567,0xc8ac58,.67, .91, 1.22], // silt and mangroves
 棘东:[[.38,.63,.91],  0x366281,0x738994,1.13,1.32,.59 ], // steep basalt
 月阶:[[.54,.97,1.22], 0x61bbf0,0xbeb5ef,.94, .63, .86 ], // glass shelves
 鳐床:[[.25,1.32,.99], 0x26dcb9,0xf6d67a,.83,1.03,1.41], // broad sand bars
 梳北:[[1.30,.87,1.38],0x4666a6,0x83c7d1,1.29,.89,.78 ]  // exposed headlands
};

const step=1536;
const left=Math.floor(bounds.left/step)*step-8*step;
const top=Math.floor(bounds.top/step)*step-8*step;
const width=Math.ceil((bounds.right-left)/step)+9;
const height=Math.ceil((bounds.bottom-top)/step)+9;
const plane=4*width*height;
const rgb=hex=>[hex>>16,(hex>>8)&255,hex&255];
function pigments(zone){
 const [filter,shoal,sand,swell,chop,extent]=waters[zone.name]??waters.鲸湾;
 const deep=rgb(parseInt(zone.water.slice(1),16)).map((v,i)=>Math.min(255,v*filter[i]));
 return [...deep,swell*128,...rgb(shoal),chop*128,...rgb(sand),extent*128];
}

// Build once for the whole playable chart, including its outer camera
// margin. Three stacked RGBA planes are sampled only at water vertices.
// Port approaches keep their local water if the narrative border moves.
let atlas;
export function waterAtlas(){
 if(atlas)return atlas;
 const palette=regions.map(pigments);
 const data=new Uint8Array(plane*3);
 const field=new Float32Array(data.length),pass=new Float32Array(data.length);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=left+i*step,z=top+j*step;
  const sample=regionAt({x:x+1120*Math.sin(z*.00043+x*.00012),z:z+1370*Math.cos(x*.00031-z*.00013)});
  const base=palette[sample.id];
  let local=base,portWeight=0;
  for(const port of berths){
   const dx=x-port.x,dz=z-port.z;
   if(Math.abs(dx)>9500||Math.abs(dz)>9500)continue;
   const w=1-smooth((Math.sqrt(dx*dx+dz*dz)-4450)/5050);
   if(w>portWeight&&palette[port.id]){local=palette[port.id];portWeight=w}
  }
  for(let k=0;k<12;k++){
   const index=(k>>2)*plane+4*(j*width+i)+(k&3);
   field[index]=base[k]+(local[k]-base[k])*portWeight;
  }
 }
 // Five-tap separable low-pass in chart space, not over successive
 // frames. Reversing, jumping or pausing produces exactly the same water.
 const blur=(a,k,s)=>(a[k-2*s]+4*a[k-s]+6*a[k]+4*a[k+s]+a[k+2*s])/16;
 for(let b=0;b<3;b++){
  const first=b*plane,end=first+plane;
  for(let row=first;row<end;row+=4*width){
   for(let k=row+8;k<row+4*width-8;k++)pass[k]=blur(field,k,4);
  }
  for(let k=first+8*width;k<end-8*width;k++)data[k]=Math.round(blur(pass,k,4*width));
 }
 return atlas={data,width,height,left,top,step};
}

// The same bilinear weights as the vertex sampler. Both heave and the
// visible water are evaluated at the hull, even far from the flagship.
export function sampleWater(x,z,out,channel=3){
 const {data}=waterAtlas();
 const i=clamp((x-left)/step,2,width-3),j=clamp((z-top)/step,2,height-3);
 const u=Math.floor(i),v=Math.floor(j),dx=i-u,dz=j-v;
 for(let b=0;b<out.length;b++){
  const a=(v*width+u)*4+b*plane+channel,c=a+width*4;
  out[b]=(data[a]*(1-dx)+data[a+4]*dx)*(1-dz)+(data[c]*(1-dx)+data[c+4]*dx)*dz;
 }
 return out;
}

// Rasterise the same segments as pilotage, only on a depth tile change.
// Distance to a segment, rather than its vertices, keeps long cliffs wet.
export function paintCoasts(bytes,n,x0,z0,h,occupied,strip){
 const band=360,span=n*h;
 const left=x0-band,right=x0+span+band,top=z0-band,bottom=z0+span+band;
 let count=0;
 for(const coast of coasts){
  if(coast.left>right||coast.right<left||coast.top>bottom||coast.bottom<top)continue;
  let b=coast.points.at(-1);
  for(const point of coast.points){
   const a=b;b=point;
   const xMin=Math.min(a.x,b.x),xMax=Math.max(a.x,b.x);
   const zMin=Math.min(a.z,b.z),zMax=Math.max(a.z,b.z);
   if(xMin>right||xMax<left||zMin>bottom||zMax<top)continue;
   if(!count++&&!occupied&&!strip)bytes.fill(0);
   const vx=b.x-a.x,vz=b.z-a.z,inv=1/(vx*vx+vz*vz||1);
   const x1=Math.max(strip?.x0??0,Math.ceil((xMin-band-x0)/h-.5)),x2=Math.min(strip?.x1??n-1,Math.floor((xMax+band-x0)/h-.5));
   if(x1>x2)continue;
   const z1=Math.max(strip?.z0??0,Math.ceil((zMin-band-z0)/h-.5)),z2=Math.min(strip?.z1??n-1,Math.floor((zMax+band-z0)/h-.5));
   for(let j=z1;j<=z2;j++){
    const z=z0+(j+.5)*h-a.z;
    let x=x0+(x1+.5)*h-a.x;
    for(let i=x1,k=2*(j*n+x1);i<=x2;i++,x+=h,k+=2){
     const t=Math.min(1,Math.max(0,(x*vx+z*vz)*inv));
     const dx=x-t*vx,dz=z-t*vz,d2=dx*dx+dz*dz;
     if(d2>=band*band)continue;
     const d=Math.sqrt(d2);
     bytes[k]=Math.max(bytes[k],Math.round(255*(1-d/band)));
     if(d<86)bytes[k+1]=Math.max(bytes[k+1],Math.round(255*(86-d)/118));
    }
   }
  }
 }
 return count;
}
