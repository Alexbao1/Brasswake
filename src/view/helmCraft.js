import {WOOD,IRON,CLOTH,CORD,PLANK,shade} from './forge.js';

const tau=2*Math.PI;
const oak=0x724225,ash=0xc18a51,walnut=0x502e20,tar=0x27272a,iron=0x465053,
 copper=0xb47544,bronze=0x815332,cord=0xd3b679,paper=0xead6a0,ink=0x534336,seal=0x953c28;

// A continuous turned profile. Smooth around the spindle, keep sharp
// material boundaries at shoulders. No tube caps inside adjacent segments.
function turn(b,point,rows,n){
 for(let i=1;i<rows.length;i++){
  const [a,r]=rows[i-1],[d,s,c,m=WOOD]=rows[i],start=b.k.length;
  const at=(u,v,j)=>point(u,v*Math.cos(tau*j/n),v*Math.sin(tau*j/n));
  for(let j=0;j<n;j++)b.quad(at(a,r,j),at(a,r,j+1),at(d,s,j+1),at(d,s,j),c,m);
  b.patch(start,1,n,{wrapV:true});
 }
}
const stock={
 kite:[8,0x875030,.034],freight:[10,0x663d24,.038],
 winch:[6,0x684734,.041],swift:[5,0x9a5c30,.029]
};
export function shipWheel(drum,k,r){
 const {type,lod}=k,[count,wood,h]=stock[type];
 const near=lod===0,far=lod===2,tow=type==='winch',light=type==='swift';
 const rim=tow?iron:wood,strap=tow?tar:bronze,axle=(x,y,z)=>[x,y,z];
 const n=near?Math.max(36,4*count):far?14:24;
 // Keep the aft face of the shaft covered (-.11) and stop short of
 // the forward pillar (+.035). The outer radius includes the palms.
 turn(drum,axle,far?[
  [-.043,r-h],[-.043,r+h,rim,tow?IRON:WOOD],[.019,r+h,wood],[.019,r-h,wood],[-.043,r-h,oak]
 ]:[
  [-.028,r-h],[-.049,r-h*.65,shade(wood,.7)],[-.049,r+h*.37,rim,tow?IRON:WOOD],
  [-.044,r+h*.63,tow?copper:ash,tow?IRON:WOOD],[-.027,r+h,wood],
  [.008,r+h,wood],[.023,r+h*.59,wood],[.023,r-h*.64,oak],[-.028,r-h,oak]
 ],n);
 const hub=tow?.131:light?.102:.115;
 turn(drum,axle,far?[[-.114,.003],[-.114,hub,iron,IRON],[.021,hub,wood]]:[
  [-.131,.003],[-.131,.036,bronze,IRON],[-.122,.047,copper,IRON],
  [-.117,.076,iron,IRON],[-.113,.088,strap,IRON],[-.095,.091,bronze,IRON],
  [-.082,hub,wood],[-.062,hub,wood],[-.058,hub+.004,strap,IRON],
  [-.046,hub+.004,strap,IRON],[-.043,hub,wood],[.024,hub,wood],[.024,.082,oak]
 ],near?16:8);
 for(let i=0;i<count;i++){
  const a=i*tau/count,c=Math.cos(a),s=Math.sin(a);
  const spoke=(u,p,q)=>[-.013+p,c*u+s*q,s*u-c*q];
  const grip=i===0?cord:light?ash:wood;
  if(far){
   drum.tube(spoke(hub*.76,0,0),spoke(r+.086,0,0),.024,wood,WOOD,4,.019);
   continue;
  }
  const root=hub-.012,neck=r-h+.01;
  // The heavy wheel uses iron ferrules, the cutter has slender ash spokes.
  turn(drum,spoke,near?[
   [root,.033],[hub+.026,.032,tow?iron:oak,tow?IRON:WOOD],
   [hub+.047,.021,wood],[(hub+r)*.5,tow?.026:.017,light?ash:wood],
   [neck-.027,.026,wood],[neck,.032,strap,IRON]
  ]:[[root,.029],[neck,.022,wood]],near?6:5);
  const a0=r+h-.007;
  turn(drum,spoke,near?[
   [a0,.026],[a0+.014,.027,strap,IRON],[a0+.021,.019,copper,IRON],
   [r+.067,.023,grip],[r+.086,.026,grip],[r+.099,.019,grip],
   [r+.103,.005,grip]
  ]:[[a0,.023],[r+.083,.025,grip],[r+.1,.004,grip]],near?7:5);
  const palm=j=>spoke(r+(near?.103:.1),(near?.005:.004)*Math.cos(j),(near?.005:.004)*Math.sin(j));
  for(let j=0,m=near?7:5;j<m;j++)
   drum.tri(spoke(r+.104,0,0),palm(tau*j/m),palm(tau*(j+1)/m),grip);
  if(near){
   // Flush pegs face the helm, never the deck post.
   drum.tube([-.054,c*r,s*r],[-.047,c*r,s*r],.011,tow?copper:strap,IRON,5);
   if(i%2===0)drum.tube([-.124,c*.063,s*.063],[-.112,c*.063,s*.063],.008,copper,IRON,5);
  }
 }
}

// Same hull-local coordinates as furnish(). Add to the existing cabin batch.
export function finishCabin(b,k,x,top,z,width,nose,rear){
 const {type,lod}=k;
 if(lod===2)return;
 const fine=lod===0,desk=x+1.51,side=type==='kite'?1:-1;
 const bench=z+side*(width*.5-.29);
 const pt=(u,h,v)=>[desk+u,top+h,bench+v];
 const box=(u,h,v,l,a,w,c,m=WOOD)=>b.box(...pt(u,h,v),l,a,w,c,m);
 const pipe=(a,d,r,c,m=IRON,n=7)=>b.tube(pt(...a),pt(...d),r,c,m,n);
 const rod=(u,h,v,r,a,c,m=IRON)=>b.cyl(...pt(u,h,v),r,a,c,m,8);
 // The near edge was a bare plank. Mortise a drawer between the legs.
 box(0,.639,0,1.04,.194,.49,oak);
 box(0,.638,-side*.249,.93,.147,.023,walnut);
 box(0,.638,-side*.264,.183,.063,.015,bronze,IRON);
 box(0,.638,-side*.282,.103,.023,.039,copper,IRON);
 if(type==='swift'){
  // Rolled lip, dark inner bell and a recessed throat. The horn and
  // downpipe meet in a socket, anchored to a flanged tabletop fitting.
  rod(0,.853,0,.112,.054,bronze);
  rod(0,1.073,0,.046,.408,copper);
  for(const h of [.9,1.21])rod(0,h,0,.064,.041,walnut,WOOD);
  const mouth=(u,v,w)=>pt(-.944*u+.33*v,1.264+.33*u+.944*v,-w);
  turn(b,mouth,[
   [-.038,.016],[0,.065,bronze,IRON],[.048,.059,copper,IRON],
   [.112,.068,bronze,IRON],[.19,.101,copper,IRON],[.242,.151,copper,IRON],
   [.259,.16,bronze,IRON],[.269,.154,0xd39754,IRON],[.266,.133,copper,IRON],
   [.22,.109,bronze,IRON],[.147,.061,0x4b2d1c,IRON],[.067,.044,tar,IRON],[.061,.001,0x161213,IRON]
  ],fine?22:10);
  for(const f of [-1,1]){
   rod(.39,.869,f*.109,.092,.066,iron);
   box(.306,.986,f*.109,.009,.104,.073,f<0?paper:seal,CLOTH);
  }
  // Two folded signal flags strapped against the low aft bulwark.
  for(const f of [-1,1]){
   const u=rear-desk+.109,v=z-bench+f*.231;
   box(u,.478,v,.119,.319,.379,f>0?0x98342b:0x22455b,CLOTH);
   box(u+.061,.478,v,.01,.318,.088,paper,CLOTH);
   box(u+.069,.433,v,.012,.042,.39,walnut);
  }
 }else if(type==='freight'){
  // Two pages with a faded account column, irregular short entries and a
  // wax tab. All marks lie on the paper, not above the reader's eyeline.
  for(const f of [-1,1]){
   box(f*.15,.928,-.093,.258,.0018,.003,seal);
   for(let i=0;i<(fine?6:3);i++){
    const u=f*(.047+i*(fine?.039:.078));
    const n=(i+(f+1))%4;
    if(n===0)continue;
    box(u,.928,-.132,.005,.002,.032,ink);
    box(u,.928,-.039,.004,.002,.038+n*.009,ink);
    box(u+.004,.928,.034,.004,.002,.057,ink);
    if(fine&&n!==2)box(u,.928,.101,.004,.002,.041+n*.012,ink);
   }
  }
  box(.004,.91,.054,.016,.004,.358,seal,CLOTH);
  rod(.241,.934,.111,.033,.012,seal,CLOTH);
  rod(.469,.881,0,.066,.109,0x253738);
  rod(.469,.943,0,.044,.023,bronze);
  pipe([.469,.94,0],[.597,1.237,.08],.007,ash,WOOD);
  // Bills filed in the existing pigeonholes with leather pull tabs.
  for(const f of [-1,1])for(let j=0;j<3;j++){
   const u=rear-desk+.249,v=z-bench+f*.42,h=1.107+j*.197;
   box(u,h,v,.051,.117,.393,walnut);
   box(u+.027,h,v,.009,.062,.191,paper,PLANK);
   box(u+.034,h,v,.018,.034,.074,bronze,IRON);
  }
  for(const f of [-1,1]){
   const u=nose-desk-.46,v=z-bench+f*.52;
   rod(u,.824,v,.145,.027,oak,CORD);
   box(u-.134,.765,v,.026,.088,.103,seal,CLOTH);
  }
 }else if(type==='winch'){
  // Bolted bearing cheeks take the load of the brake lever.
  for(const f of [-1,1]){
   box(f*.319,.857,0,.126,.062,.44,iron,IRON);
   box(f*.321,.969,0,.038,.206,.184,iron,IRON);
   pipe([f*.306,1.06,0],[f*.378,1.06,0],.093,bronze);
   pipe([f*.379,1.06,0],[f*.397,1.06,0],.049,tar,IRON,6);
   for(const t of [-1,1])rod(f*.319,.899,t*.166,.021,.025,copper);
  }
  turn(b,(u,v,w)=>pt(-.58+v,u,-w),[
   [1.432,.053],[1.457,.054,bronze,IRON],[1.475,.049,oak],
   [1.49,.032,ash],[1.497,.002,ash]
  ],fine?12:6);
  if(fine)for(let i=0;i<10;i++){
   const a=i*tau/10,v=.208*Math.sin(a),h=1.06+.208*Math.cos(a);
   pipe([-.312,h,v],[-.329,h,v],.014,copper,IRON,5);
  }
  // A pair of sheaves on the aft wall, stowed on their through-pin.
  for(const f of [-1,1]){
   const u=rear-desk+.151,v=z-bench+f*.294;
   box(u-.06,.523,v,.078,.461,.261,oak);
   pipe([u-.024,.535,v],[u+.045,.535,v],.161,iron,IRON,12);
   pipe([u+.046,.535,v],[u+.062,.535,v],.121,walnut,WOOD,10);
   pipe([u+.059,.535,v],[u+.086,.535,v],.042,copper);
  }
 }else{
  // Rolled canvas gets a visible selvage, hollow core and a sailmaker's
  // pair of shears. Sewn rope hangs on wooden pegs against the aft board.
  pipe([-.56,.956,0],[-.51,.956,0],.048,oak,WOOD);
  pipe([-.564,.956,0],[-.56,.956,0],.029,tar);
  pipe([-.517,.958,-.11],[.31,.958,-.11],.007,seal,CLOTH);
  if(fine)for(const f of [-1,1]){
   const v=f*.056-.164;
   b.arc(pt(-.668,.842,v),[.053,0,0],[0,0,.045],0,tau,.009,bronze,IRON,10,4);
   pipe([-.624,.841,v],[-.391,.84,-.164-f*.043],.011,iron);
  }
  for(const f of [-1,1]){
   const u=rear-desk+.133,v=z-bench+f*.252;
   pipe([u-.107,.592,v],[u+.093,.592,v],.034,oak,WOOD);
   for(let i=0;i<(fine?3:1);i++)
    b.arc(pt(u+i*.03,.397,v),[0,.176,0],[0,0,.133],0,tau,.018,cord,CORD,fine?16:9,4);
  }
 }
}
