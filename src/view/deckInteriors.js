import {WOOD,PLANK,LAMP,GOLD,IRON,CLOTH,CORD,GLASS,blend} from './forge.js';
import {finishCabin} from './helmCraft.js';
const oak=0x694027,ash=0xc9935d,paper=0xf0deb2,tar=0x272b31;
const tau=Math.PI*2;
export function furnish(b,k,x,y,z,width,nose,rear){
 const {type,gold,paint,trim,lod}=k;
 const fine=lod===0,tow=type==='winch',cargo=type==='freight',swift=type==='swift';
 const side=type==='kite'?1:-1;
 const shelf=z+side*(width/2-.25),desk=x+1.51;
 const box=(u,h,v,l,a,w,c,m=WOOD)=>b.box(u,y+h,v,l,a,w,c,m);
 const rod=(u,h,v,r,a,c,m=GOLD)=>b.cyl(u,y+h,v,r,a,c,m,fine?(r<.05?6:10):6);
 const pipe=(u,h,v,d,t,s,r,c,m=GOLD)=>b.tube([u,y+h,v],[d,y+t,s],r,c,m,fine?8:5);
 // The compass card sits outboard of the wheel. Keep its hood below the horizon.
 const v=z-side*.61;
 box(desk,.46,v,.38,.92,.39,trim);
 box(desk,.97,v,.49,.105,.5,oak);
 rod(desk,1.049,v,.224,.077,gold);
 rod(desk,1.095,v,.181,.023,paper,PLANK);
 if(fine)for(let i=0;i<16;i++){
  const a=i*tau/16;
  // Inlaid radial marks, with longer strokes at the four cardinal points.
  b.box(desk+.145*Math.cos(a),y+1.107,v+.145*Math.sin(a),i%4?.019:.044,
   .004,i%4?.009:.015,i===0?0xad3425:tar,IRON,a);
 }
 // The card itself is fixed to the ship. The needle turns independently.
 box(desk+.198,1.103,v,.033,.015,.02,0xc47730,WOOD);
 // Caged storm lantern on the aft corner, clear of the entry.
 const post=rear+.19;
 box(post,.86,shelf,.27,1.72,.17,paint);
 rod(post,1.94,shelf,.138,.31,0xffb950,LAMP);
 for(const h of [1.76,2.12])rod(post,h,shelf,.176,.058,gold);
 for(const f of [-1,1])rod(post,1.94,shelf+.132*f,.017,.36,tar,IRON);
 if(lod===2)return;
 for(let i=1;i<=5;i++)box(rear+(nose-rear)*i/6,.004,z,.018,.009,width-.15,oak);
 const bench=z+side*(width*.5-.29);
 box(desk,.78,bench,1.54,.095,.56,ash,PLANK);
 for(const f of [-1,1])box(desk+f*.59,.39,bench,.11,.78,.37,oak);
 if(cargo){
  // Cargo tally, bound ledger, a pair of tied provision sacks.
  box(desk,.855,bench,.64,.083,.405,0x4e3427);
  for(const f of [-1,1]){
   box(desk+f*.15,.91,bench,.282,.034,.372,paper,PLANK);
   const u=nose-.46,v=z+f*.52;
   b.oval(u,y+.39,v,.364,.445,.37,f>0?0xb7945c:0xcfb887,CLOTH,9,6);
   rod(u,.784,v,.133,.104,oak,CORD);
   rod(u,.887,v,.153,.115,paper,CLOTH);
  }
  for(const f of [-1,1])box(rear+.16,1.22,z+f*.42,.16,.67,.47,ash);
  for(let i=0;i<3;i++)box(rear+.21,1.02+.197*i,z,.188,.047,1.48,oak);
 }else if(tow){
  // Transverse brake drum, rope turns and tall hand lever.
  pipe(desk-.36,1.06,bench,desk+.36,1.06,bench,.173,tar,IRON);
  for(const f of [-1,1])pipe(desk+f*.27,1.06,bench,desk+f*.318,1.06,bench,.246,gold);
  for(let i=0;i<(fine?9:5);i++){
   const u=desk-.212+i*(fine?.053:.106);
   pipe(u,1.06,bench,u+.034,1.06,bench,.19,0xcd9e66,CORD);
  }
  pipe(desk-.35,.93,bench,desk-.58,1.37,bench,.032,tar,IRON);
  rod(desk-.58,1.4,bench,.051,.12,ash,WOOD);
 }else if(swift){
  // Speaking trumpet with a flared mouth and capped dispatch tubes.
  for(const f of [-1,1]){
   rod(desk+.39,.972,bench+f*.109,.083,.287,oak,WOOD);
   rod(desk+.39,1.13,bench+f*.109,.091,.046,gold);
  }
 }else{
  // Bolt of sailcloth, sewing palms and the belaying rack.
  pipe(desk-.52,.956,bench,desk+.31,.956,bench,.111,paper,CLOTH);
  for(const f of [-1,1])pipe(desk-.13+f*.27,.956,bench,desk-.10+f*.27,.956,bench,.12,oak,CORD);
  for(let i=0;i<4;i++){
   rod(desk+.44+i*.076,1,bench,.031,.282,oak,WOOD);
   rod(desk+.44+i*.076,1.15,bench,.037,.052,gold);
  }
 }
 finishCabin(b,k,x,y,z,width,nose,rear);
}
