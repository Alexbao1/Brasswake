import {GOLD,IRON,LACQUER,WOOD,LAMP} from './forge.js';

// A stern gallows carries the watch above the incoming aircraft.
// The inboard stays tie into the upper deckhouse below the return lane.
export function hiveBridge(k,boss){
 const {b,L,gold,harness,deep,fin,ivory,light,near,mid}=k;
 const mast=-.526*L,x=mast+3.12,y=boss[1]+8.68;
 const eye=[x,y+1.63,0],staff=[mast,y+2.83,0];
 const rod=(a,d,r,c=gold,m=GOLD,r2=r)=>b.tube(a,d,r,c,m,mid?8:5,r2);
 // Bend aft below the platform, clear of the two fixed-wing return arcs.
 const base=[mast-3.15,boss[1]+.65,0],knee=[base[0],y-1.45,0];
 rod([-.494*L,k.dockY-1.36,0],base,.87,harness,LACQUER,.54);
 rod(base,knee,.55,deep,LACQUER,.39);
 rod(knee,[mast,y,0],.41,deep,LACQUER,.38);
 rod([mast,y-.15,0],staff,.39,deep,LACQUER,.28);
 b.box(mast+.07,y+.15,0,.14,.7,1.41,harness,LACQUER);
 rod(boss,base,.58,harness,LACQUER,.48);
 for(const side of [-1,1]){
  const at=(a,h,z)=>[mast+a,y+h,z*side];
  rod([boss[0]-1,boss[1]-1.3,side*1.8],at(-3.15,-8,.25),.24,fin,LACQUER);
  rod(at(-3.15,-1.51,.19),at(3.77,-.17,1.14),.16,fin,LACQUER,.115);
  rod(at(0,1.06,.27),at(2.5,2.61,1.21),.09,ivory,LACQUER);
  const rim=[[.07,0],[.07,.7],[1.47,1.61],[3.73,1.61],[4.72,.73],[4.72,0]];
  for(let i=1;i<rim.length;i++){
   const [a,z]=rim[i-1],[d,w]=rim[i];
   const panel=(h,j)=>[at(a,h,z),at(d,h,w),at(d,j,w),at(a,j,z)];
   const foot=at(2.32,0,0),cap=at(1.77,2.83,0);
   b.tri(foot,at(a,0,z),at(d,0,w),harness,WOOD);
   b.tri(at(2.32,-.21,0),at(d,-.21,w),at(a,-.21,z),deep,LACQUER);
   b.tri(cap,at(a,2.62,z),at(d,2.62,w),fin,LACQUER);
   b.quad(...panel(-.21,0),deep,IRON);
   b.quad(...panel(0,.49),harness,LACQUER);
   rod(at(a,.49,z),at(d,.49,w),.043);
   rod(at(a,.92,z),at(d,.92,w),.049,ivory,LACQUER);
   rod(at(a,.48,z),at(a,.92,z),.042,deep,IRON);
   rod(at(a,2.62,z),at(d,2.62,w),.062);
   if(mid)rod(at(a,-.18,z),at(d,-.18,w),.041);
  }
  if(near){
   for(let i=0;i<11;i++)rod(at(.37+i*.36,.006,.02),at(.37+i*.36,.006,i===10?1.23:i<3?.68:1.56),.009,deep,WOOD);
   b.oval(...at(1.47,2.51,1.55),.096,.13,.096,light,LAMP,8,5);
  }
 }
 for(const h of [-7.95,-1.52,-.12,2.62])b.cyl(h<-1?base[0]:mast,y+h,0,h<-3?.59:.445,.15,gold,GOLD,mid?12:7);
 return {eye,staff};
}
