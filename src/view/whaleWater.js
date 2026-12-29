import {clamp,smooth,mod,TAU} from '../math.js';
import {whaleBody} from './wildShapes.js';

// The two nostrils sit in the crown between the seventh and eighth
// body sections. Transform this point exactly as the YXZ body matrix.
export function ventAt(p,q={}){
 const c=Math.cos(p.h),s=Math.sin(p.h),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
 const ahead=p.length*(.238*cp-.083*sp),rise=p.length*(.238*sp+.083*cp);
 const across=Math.sin(p.roll)*rise;
 q.x=p.x+c*ahead-s*across;q.z=p.z+s*ahead+c*across;q.y=p.level+Math.cos(p.roll)*rise;
 return q;
}

const pressure=t=>smooth(t/.18)*(1-smooth((t-2.02)/.62));

// All three parts share one time and one origin. The new jet travels
// with the head. Fine spray is carried downwind and heavier water falls
// under gravity, so the end of the breath doesn't hang as a solid white cap.
// Budget per surfacing whale: 48 core + 92 spray + 64 drops + 48 foam.
export function whaleBreath(pool,p,surface,strength){
 const age=p.breath;
 if(age<=0||age>4||strength<=0)return;
 const root=ventAt(p,p.vent??={});
 strength*=smooth((root.y-surface.height(root.x,root.z)+.025)/.21);
 if(!strength)return;
 const c=Math.cos(p.h),s=Math.sin(p.h);
 const wind=.86+.74*surface.rough;
 const wx=wind*Math.cos(surface.direction),wz=wind*Math.sin(surface.direction);
 const bx=wx-.79*c,bz=wz-.79*s;
 const pulse=pressure(age),height=(1-Math.exp(-4.35*age))*(5.9+.24*Math.sin(3.6*age));
 if(pulse>.001){
  // Closely spaced sections ensure contact at the vent, even between
  // two emissions. The stem narrows and fades in place as pressure falls.
  for(let i=0;i<48;i++){
   const r=pool.seeds[i],u=i/47,h=height*u,top=u*u;
   const drift=top*(.67+.19*u);
   const wobble=u*(.013+.13*u)*Math.sin(11.2*u-age*9.4);
   const jitter=u*(.055+.19*u)*r.radius;
   const radius=(.105+.118*u+.297*top)*(.82+.39*r.size)*(.65+.35*pulse);
   const alpha=strength*pulse*(.79-.47*u)*(1-smooth((u-.68)/.32));
   pool.add(root.x+bx*drift+wobble+r.x*jitter,root.y+h,
    root.z+bz*drift-.56*wobble+r.z*jitter,radius,alpha,.77+.13*r.x-.19*u);
  }
 }
 // The last airborne mist thins out with the pressure. Once the stem
 // vanishes, scattered descending beads outlast the haze.
 const thinning=.78*pulse+.22*(1-smooth((age-2.39)/.64));
 for(let i=48;i<140;i++){
  const r=pool.seeds[i],life=.68+.53*r.rise;
  const u=mod(r.birth+age/life,1),born=age-life*u;
  const alpha=strength*thinning*pressure(born)*(.37-.19*u)*smooth(u/.18)*(1-smooth((u-.53)/.47));
  if(alpha<.004)continue;
  const h=(5.5+3.7*r.size)*u*(1.34-.34*u);
  const spread=(.044+u*(.55+1.95*u))*r.radius;
  const drift=u*u*(.87+.52*r.rise);
  const radius=.095+(.15+.34*r.rise)*u+.29*u*u;
  pool.add(root.x+bx*drift+r.x*spread,root.y+h,root.z+bz*drift+r.z*spread,
   radius,alpha,.58+.18*r.x+.13*r.size-.11*u);
 }
 for(let i=140;i<204;i++){
  const r=pool.seeds[i],a=age-r.birth*1.84;
  if(a<=0||a>2.13)continue;
  const lift=5.3+4.39*r.rise,high=root.y+a*(lift-4.905*a);
  const outward=a*(.55+2.04*r.radius),carry=a*a*.57;
  const x=root.x+r.x*outward+bx*carry,z=root.z+r.z*outward+bz*carry;
  const above=high-surface.height(x,z);
  if(above<0)continue;
  const falling=smooth((9.81*a-lift+1.5)/3);
  const alpha=strength*(.45+.37*falling)*smooth(above/.19)*smooth(a/.08);
  pool.add(x,high,z,(.062+.048*r.size)*(1+.23*falling),alpha,-1-falling);
 }
}

const lineCount=24;
// Intersect port and starboard sections with the moving wave. The same
// contact samples feed the existing wake texture and the small glints
// seen from the bow beyond the edge of that texture.
export function whaleFoam(pool,p,surface,strength){
 if(strength<=.01)return;
 const line=p.rim??=new Float64Array(lineCount*2*3);
 const c=Math.cos(p.h),s=Math.sin(p.h),L=p.length;
 const cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cr=Math.cos(p.roll),sr=Math.sin(p.roll);
 let section=1;
 for(let j=0;j<lineCount;j++){
  const x=-.315+.748*j/(lineCount-1);
  while(whaleBody[section][0]<x)section++;
  const lo=whaleBody[section-1],hi=whaleBody[section];
  const u=(x-lo[0])/(hi[0]-lo[0]);
  const y=lo[1]+u*(hi[1]-lo[1]),ry=L*(lo[2]+u*(hi[2]-lo[2])),rz=L*(lo[3]+u*(hi[3]-lo[3]));
  const wag=(p.bend+Math.sin(p.beat+x*5.5)*p.swing)*smooth((-.02-x)/.445);
  const ax=Math.cos(wag)*(x+.07)-Math.sin(wag)*y-.07,ay=Math.sin(wag)*(x+.07)+Math.cos(wag)*y;
  const ahead=L*(cp*ax-sp*ay),rise=L*(sp*ax+cp*ay);
  const cx=p.x+c*ahead-s*sr*rise,cz=p.z+s*ahead+c*sr*rise,cy=p.level+cr*rise;
  for(let side=0;side<2;side++){
   const d=side?1:-1,k=side*lineCount+j;
   const r=pool.seeds[204+k],probe=d*rz*.84;
   const depth=(surface.height(cx-s*probe,cz+c*probe)-cy+sr*probe)/ry;
   const width=rz*Math.sqrt(Math.max(0,1-depth*depth));
   const phase=TAU*(p.age*.52+r.birth)+x*19;
   const foam=strength*(1-smooth((Math.abs(depth)-.72)/.33))*(.66+.31*Math.sin(phase));
   const off=d*(width+.097+.084*r.rise+.055*Math.sin(phase*.77));
   const px=cx-s*off,pz=cz+c*off;
   line[k*3]=px;line[k*3+1]=pz;line[k*3+2]=foam;
   if(foam<.025)continue;
   const out=d*(.045+.28*r.radius),drift=.24*Math.cos(phase);
   const fx=px-s*out+c*drift,fz=pz+c*out+s*drift;
   const depthHere=surface.height(fx,fz);
   pool.add(fx,depthHere+.018+.065*foam,fz,.074+.114*r.size,.95*foam,-3);
  }
 }
 p.foam=true;
}

export function paintWhaleFoam(c,p,scale){
 const line=p.rim,dx=Math.sin(p.h),dz=-Math.cos(p.h);
 for(let side=0;side<2;side++){
  for(let j=1;j<lineCount;j++){
   const k=(side*lineCount+j)*3;
   const alpha=.5*(line[k+2]+line[k-1]);
   if(alpha<.045)continue;
   const x=line[k-3],z=line[k-2],ex=line[k],ez=line[k+1];
   c.globalAlpha=clamp(.34+.55*alpha)*smooth(alpha/.2);
   c.lineWidth=Math.max(.68/scale,.093+.20*alpha);
   c.beginPath();c.moveTo(x,z);c.lineTo(ex,ez);c.stroke();
   if(alpha>.59){
    const off=(side?-1:1)*(.31+.18*alpha);
    c.globalAlpha=.55*alpha;c.lineWidth=Math.max(.53/scale,.099);
    c.beginPath();c.moveTo(x+dx*off,z+dz*off);
    c.lineTo(x+(ex-x)*.72+dx*off*.8,z+(ez-z)*.72+dz*off*.8);c.stroke();
   }
  }
 }
}
