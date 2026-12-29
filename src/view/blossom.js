import {TAU,PI} from '../math.js';
import {blend,add,GOLD,LACQUER,CLOTH,IRON} from './forge.js';
import {bezier,surface} from './sculpt.js';
import {welt} from './scrollwork.js';

// A gilt branch in the surface coordinates of the mounting plate. Each
// blossom is a single undulating rosette with a hammered yellow boss.
export function blossom(k,pt,{size=.106,scale=.211,stem=0x512634,petal=0xe42b37,corolla=0xffedcb,outline=false}={}){
 const {A,b,gold,near,mid}=k;
 if(!mid)return;
 const limb=(nodes,r=.082)=>{
  const tree=t=>{
   const [x,y]=bezier(nodes.map(p=>[...p,0]),t);return pt(x,y,.097);
  };
  welt(b,near?18:9,tree,t=>A*(.012+r*(1-t)**.676),stem,IRON,5);
 };
 limb([[.01,.146],[.233,.342],[.391,.154],[.586,.741],[.919,.813]],.123);
 limb([[.327,.33],[.472,.448],[.476,.712],[.602,.834]],.083);
 limb([[.533,.531],[.743,.48],[.822,.183],[.894,.269]],.066);
 limb([[.111,.21],[.247,.693],[.393,.791]],.075);
 const flowers=[[.211,.451,.91],[.342,.328,.541],[.549,.735,.774],[.729,.726,1],[.768,.386,.693],[.818,.276,.404],[.859,.79,.443],[.376,.788,.472],[.289,.699,.629],[.591,.591,.46]];
 for(const [i,[x,y,w]] of flowers.entries()){
  if(!near&&w<.67)continue;
  const radius=w*size;
  const tip=(u,t)=>{
   const ang=u*TAU;
   const amp=(1+.299*Math.cos(5*ang+i)-.069*Math.cos(10*ang+i*2))*t;
   return pt(x+scale*radius*amp*Math.cos(ang),y+radius*amp*Math.sin(ang),.138+.065*t*t);
  };
  surface(b,near?30:15,3,tip,(u,t)=>blend(i%3?petal:0x821835,i%3?corolla:petal,t**2*.806),LACQUER,{wrapU:true});
  if(near&&outline)welt(b,27,t=>tip(t,1),.029*A,gold,GOLD,4);
  b.oval(...pt(x,y,.18),A*.112*w,A*.11*w,A*.111*w,gold,GOLD,7,4);
 }
}
