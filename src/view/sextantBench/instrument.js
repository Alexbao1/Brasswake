import {Part,blue,gold,bronze,lit,edge,ivory,black,teal,tau} from './metal.js';

function yoke(b,f){
 const shaft=(r,x,x2,c,n=48)=>b.tube([x*f,0,0],[x2*f,0,0],r,c,n);
 shaft(.093,1.08,1.565,bronze);
 shaft(.124,1.536,1.564,edge);
 shaft(.108,1.564,1.592,gold);
 shaft(.075,1.592,1.605,bronze);
 for(const x of [1.17,1.204,1.32,1.45,1.55])shaft(.117,x,x+.021,gold);
 shaft(.164,1.33,1.43,edge);
 shaft(.161,1.34,1.42,bronze);
 for(let i=0;i<42;i++){
  const t=tau*i/42,y=.161*Math.cos(t),z=.161*Math.sin(t);
  b.tube([1.344*f,y,z],[1.417*f,y,z],.008,gold,5);
 }
 // Flared enamel cheek, held by a brass spine and two socket bands.
 const path=(t,off,z)=>[f*(1.235+.46*t*t+off*(.071+.19*t)),-.066-t*1.45,z];
 // Continuous convex forging; no internal caps between slices.
 const rows=[];
 for(let i=0;i<=30;i++){
  const t=i/30,row=[];
  for(let j=-6;j<=6;j++){
   const u=j/6;
   row.push(path(t,u,.048+.056*(1-u*u)));
  }
  rows.push(row);
  if(!i)continue;
  for(const j of [-1,1]){
   const a=(i-1)/30;
   b.tube(path(a,j,.048),path(t,j,.048),.024,bronze,10);
   b.tube(path(a,j*.94,.066),path(t,j*.94,.066),.008,lit,6);
  }
 }
 b.grid(rows,blue,1);
 b.tube([1.237*f,-.102,.086],[1.24*f,-.174,.093],.078,bronze,22,.099);
 b.star(f*1.319,-.66,.115,.112);
 b.stud(f*1.236,-.235,.105,.036);
 b.stud(f*1.415,-.97,.105,.038);
}
export function housing(){
 const b=new Part();
 for(const f of [-1,1])yoke(b,f);
 b.turn([[1.16,-.18],[1.16,.01],[1.146,.061],[1.09,.112],[1.024,.112],[1.007,.06],[1.007,-.09]],bronze);
 b.turn([[1.144,.062],[1.124,.106],[1.104,.121],[1.037,.121],[1.025,.111]],gold);
 b.rim(1.138,.089,.012,lit);
 b.rim(1.104,.121,.007,edge);
 b.rim(1.067,.123,.006,lit);
 b.rim(1.026,.119,.011,bronze);
 b.turn([[1.016,.09],[1.009,.107],[.999,.111],[.991,.097],[.991,.046],[1.015,.034]],teal,2);
 b.rim(.997,.107,.003,0xd9fcff,2);
 // The accessible lower segment of the index limb carries the vernier.
 b.turn([[1.206,.086],[1.206,.139],[1.19,.151],[1.044,.151],[1.037,.141]],bronze,0,-.87,.87,112);
 b.turn([[1.18,.154],[1.052,.154]],ivory,1,-.83,.83,128);
 for(const r of [1.185,1.047])b.rim(r,.151,.009,gold,0,-2.42,-.72,88);
 for(let i=-90;i<=90;i++){
  const t=i*Math.PI/360,h=i%10===0?.054:i%2===0?.038:.021;
  const r=1.06+h*.5;
  b.box(Math.sin(t)*r,-Math.cos(t)*r,.156,i%2?.0026:.004,h,.002,i%2?0x795538:black,t,1);
  if(i%10===0)b.digits(45+i/2,t,1.144,.157,.043);
  if(i%2===0)b.box(1.171*Math.sin(t),-1.171*Math.cos(t),.156,.003,.012,.002,bronze,t,1);
 }
 for(const f of [-1,1]){
  const a=f*.834;
  b.box(1.124*Math.sin(a),-1.124*Math.cos(a),.165,.061,.245,.034,gold,a);
  for(const r of [1.054,1.184])b.stud(r*Math.sin(a),-r*Math.cos(a),.187,.021);
 }
 // Half-silvered horizon glass in its own socket outside the clear bore.
 b.box(-1.147,-.371,.146,.205,.145,.052,bronze,.31);
 b.box(-1.147,-.371,.174,.174,.115,.016,teal,.31,2);
 b.box(-1.147,-.371,.185,.174,.006,.004,lit,.31);
 return b;
}
export function reticle(){
 const b=new Part();
 for(const f of [-1,1]){
  b.tube([0,f*1.11,.204],[0,f*.991,.204],.036,gold,12,.001);
  b.stud(0,f*1.092,.238,.023);
 }
 return b;
}
export function arm(){
 const b=new Part();
 b.tube([0,-1.103,.194],[0,-.992,.194],.047,bronze,24,.001);
 b.tube([0,-1.103,.216],[0,-.999,.205],.031,lit,14,.001);
 b.box(0,-1.078,.247,.004,.05,.004,black,0,1);
 return b;
}
export function membrane(){
 const b=new Part();
 b.turn([[1.022,.13],[1.009,.142],[.992,.137],[.991,.115]],0x62aa89,3);
 for(let i=0;i<73;i++){
  const a=i*tau/73,r=1.017;
  const pt=(d,q)=>[Math.cos(a+d)*q,Math.sin(a+d)*q,.144];
  const stem=pt(.004,r-.012);
  b.tube(pt(0,r),stem,.0016,lit,3,.0011);
  for(const f of [-1,1])b.tube(stem,pt(f*.008,.994+.004*Math.cos(i)),.0012,0xffe195,3,.0002);
 }
 return b;
}
export function clampTab(){
 const b=new Part();
 b.box(0,0,.17,.072,.09,.048,bronze);
 b.disk(0,0,.197,.042,.016,gold);
 b.stud(0,.004,.202,.026);
 b.box(0,-.052,.16,.045,.067,.022,gold);
 return b;
}
export function clock(){
 const b=new Part();
 // Offset brass cantilever bolts the watch to the right cheek.
 b.tube([-.589,0,-.187],[-.231,0,-.05],.044,bronze,16,.032);
 b.disk(-.242,0,.015,.052,.12,gold);
 b.disk(0,0,.082,.259,.14,bronze,0,84);
 b.rim(.245,.081,.016,gold);
 b.rim(.226,.092,.007,edge);
 b.disk(0,0,.093,.219,.014,ivory,1,96);
 b.rim(.211,.094,.004,lit);
 b.rim(.145,.096,.0015,bronze);
 for(let i=0;i<60;i++){
  const a=i*tau/60;
  const h=i%5?.013:.044,r=.202-h*.5;
  b.box(-Math.sin(a)*r,Math.cos(a)*r,.098,i%5?.003:.009,h,.003,black,a,1);
 }
 for(let i=1;i<=12;i++)b.digits(i,Math.PI-i*tau/12,.136,.102,.032,true);
 b.star(0,.087,.101,.038);
 b.tube([0,.253,0],[0,.298,0],.034,bronze);
 b.tube([0,.285,0],[0,.31,0],.046,gold);
 b.stud(0,0,.145,.014);
 return b;
}
export function hand(len,w,z,c){
 const b=new Part();
 b.tube([0,-len*.24,z],[0,len,z],w,c,8,w*.2,1);
 return b;
}
export function drum(){
 const b=new Part();
 b.disk(0,0,.055,.126,.168,edge);
 b.disk(0,0,.072,.121,.024,gold);
 b.disk(0,0,.113,.107,.16,bronze);
 b.rim(.103,.11,.008,lit);
 for(let i=0;i<60;i++){
  const a=i*tau/60;
  b.box(-.093*Math.sin(a),.093*Math.cos(a),.118,i%5?.003:.006,i%5?.014:.023,.012,i?gold:ivory,a);
 }
 b.disk(0,0,.12,.078,.018,blue,1);
 b.star(0,0,.123,.069);
 b.box(0,.071,.132,.006,.04,.006,0xfe5421,0,1);
 return b;
}
