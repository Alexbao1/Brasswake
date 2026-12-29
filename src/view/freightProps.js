import {board} from './joinery.js';
import {WOOD,PLANK,IRON,GOLD,GLASS,CORD} from './forge.js';
const brass=0xb2874c,oak=0x774526,paper=0xf0daa2,ink=0x27312e,red=0xa33e2a;
export function freightProps(b,k,helm,sole,tools){
 const fine=k.lod===0,n=fine?12:6;
 const mark=(key,name,...point)=>tools.push({key,name,point,range:2.4});
 const box=(x,y,z,w,h,d,c=oak,m=WOOD)=>b.box(x,y,z,w,h,d,c,m);
 const pipe=(a,d,r,c=brass,m=GOLD,r2=r)=>b.tube(a,d,r,c,m,n,r2);
 const {rear,top,z,width,x}=helm,desk=x+1.51,bench=z-width/2+.29;
 mark('lamp','舱灯',rear+.19,top+1.94,z-width/2+.25);
 mark('book','纸笔',desk,top+.927,bench);
 if(k.lod===2){
  box(desk,top+.78,bench,1.54,.095,.56);
  box(desk,top+.88,bench,.64,.098,.405,paper);
  for(const f of [-1,1])box(desk+f*.59,top+.39,bench,.11,.78,.37);
 }
 const spy=desk+1.38,sy=top+1.19,sz=z+.96;
 box(spy,top+.56,sz,.15,1.12,.16,k.trim);
 pipe([spy-.31,sy,sz],[spy+.33,sy,sz],.056,ink,IRON,.105);
 for(const d of [-.31,.04,.29])pipe([spy+d,sy,sz],[spy+d+.052,sy,sz],d<0?.068:.109);
 pipe([spy+.343,sy,sz],[spy+.347,sy,sz],.095,0x538595,GLASS);
 mark('spy','望远镜',spy,sy,sz);

 // Sea room. The chart, traverse book and sextant occupy separate stations.
 const y=sole+.91,v=-3.63;
 for(const u of [-25.82,-22.51,-19.32]){
  if(fine){
   board(b,u,y,v,2.32,.12,1.09,0xa56c3e);
   box(u,y-.137,v+.48,2.16,.072,.076,0x563321);
   for(const side of [-1,1]){
    pipe([u+side*.94,y-.39,v+.394],[u+side*.67,y-.141,v+.46],.043,oak,WOOD);
    b.tube([u+side*.94,y-.147,v+.502],[u+side*.94,y-.147,v+.535],.026,brass,IRON,6);
   }
  }else box(u,y-.06,v,2.32,.12,1.09,0xa56c3e,PLANK);
  for(const f of [-1,1]){
   box(u+f*.94,sole+.412,v,.15,.824,.91);
   if(fine)box(u+f*1.13,y+.03,v,.052,.074,1.07,ink);
  }
  box(u,sole+.31,v-.36,1.93,.117,.109);
 }
 const chart=-22.51;
 box(chart,y+.012,v,1.57,.021,.91,paper,PLANK);
 for(const f of [-1,1])pipe([chart+f*.76,y+.06,v-.46],[chart+f*.76,y+.06,v+.46],.054,paper,WOOD);
 if(fine){
  for(let j=-3;j<=3;j++)box(chart+.18*j,y+.024,v,.004,.002,.84,0xb4976e);
  for(let i=0;i<4;i++){
   const t=i*1.54+.42,dx=Math.cos(t),dz=Math.sin(t);
   const p=(r,d=0)=>[chart+dx*r-dz*d,y+.027,v+dz*r+dx*d];
   b.tri(p(.13),p(.37,-.083),p(.34,.096),0x627963,WOOD);
   pipe(p(.04),p(.31),.006,red,WOOD);
  }
 }
 mark('chart','海图',chart,y+.035,v);
 box(-25.82,y+.049,v,.65,.098,.49,red);
 for(const f of [-1,1])box(-25.82+f*.152,y+.116,v,.29,.035,.46,paper);
 if(fine)for(let j=0;j<6;j++)box(-25.68,y+.135,v-.14+.05*j,.206,.003,.005,ink);
 mark('log','航海日志',-25.82,y+.128,v);
 const g=-19.32;
 box(g,y+.04,v,.82,.08,.64,ink);
 const pivot=[g,y+.126,v-.216],p=t=>[g+.452*Math.sin(t),y+.126,v-.216+.452*Math.cos(t)];
 for(const t of [-.68,.68,.23])pipe(pivot,p(t),.021);
 for(let i=0;i<n;i++)pipe(p(-.68+i*1.36/n),p(-.68+(i+1)*1.36/n),.026);
 for(const dx of [-.103,.102]){
  box(g+dx,y+.18,v,.083,.166,.038,brass,IRON);
  box(g+dx,y+.19,v+.022,.071,.116,.011,0x96c3c6,GLASS);
 }
 pipe([g-.221,y+.166,v+.159],[g-.221,y+.166,v-.105],.038,ink,IRON,.049);
 mark('glass','六分仪',g,y+.191,v);
 // Lockers along the other side of the cabin and a raised hatch latch.
 for(let i=0;i<4;i++){
  const u=-26.62+i*2.48;
  box(u,sole+.37,3.72,2.21,.74,.87);
  if(fine){
   board(b,u,sole+.802,3.72,2.27,.091,.91,k.trim);
   for(let j=1;j<=3;j++)box(u,sole+.17*j,3.285,2.19,.009,.01,ink);
   for(const f of [-1,1])for(const h of [.24,.62])
    b.tube([u+.76*f,sole+h,3.25],[u+.76*f,sole+h,3.231],.02,brass,IRON,6);
   const ring=a=>[u+.052*Math.cos(a),sole+.603+.052*Math.sin(a),3.174];
   b.tube([u,sole+.655,3.203],[u,sole+.655,3.163],.023,ink,IRON,6);
   for(let j=0;j<12;j++)b.line(ring(j*Math.PI/6),ring((j+1)*Math.PI/6),.009,brass,IRON);
  }else box(u,sole+.756,3.72,2.27,.091,.91,k.trim);
  if(k.lod<2)for(const f of [-1,1])box(u+.76*f,sole+.46,3.27,.09,.61,.043,ink,IRON);
  box(u,sole+.67,3.222,.18,.19,.067,brass,IRON);
 }
 const h=k.deck(0,.54)[1];
 box(0,h+.51,3.28,1.17,1.18,.31,k.paint);
 box(0,h+.9,3.46,.32,.38,.084,brass,IRON);
 pipe([0,h+.81,3.49],[0,h+1.04,3.58],.046,ink,IRON);
 mark('hold','货舱',0,h+.93,3.54);
 const bx=-11.15,bz=-3.74,by=6.86;
 box(bx,by+.91,bz,.18,2,.19);
 box(bx+.255,by+1.87,bz,.68,.131,.16);
 const at=t=>[bx+.465,by+t,bz];
 pipe(at(1.83),at(1.61),.056);
 pipe(at(1.68),at(1.41),.102,brass,GOLD,.19);
 pipe(at(1.42),at(1.365),.19,brass,GOLD,.239);
 pipe(at(1.39),at(1.124),.023,paper,CORD);
 mark('bell','船钟',...at(1.5));
}
