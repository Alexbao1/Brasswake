import {clamp,smooth,TAU} from '../math.js';
import {Forge,add,blend,GOLD,IRON,WOOD,LACQUER,FIN,BIOLUM} from './forge.js';

const cast=0x16202a,bronze=0xb27138,cord=0x342429;

// A working starboard bower. The head travels with the shank, exposing
// successive chain links at the hawse rather than stretching their shape.
function bower(k,hawse,A,gold){
 const {b,moving}=k;
 const z=(a)=>add(hawse,[0,0,A*a]);
 b.tube(z(-1.08),z(.24),.401*A,cast,IRON,14,.516*A);
 b.tube(z(.12),z(.269),.418*A,gold,GOLD,14,.487*A);
 b.tube(z(.24),z(.287),.342*A,cord,IRON,12,.277*A);
 b.arc(z(.29),[.395*A,0,0],[0,.394*A,0],0,TAU,.052*A,gold,GOLD,17);
 const anchor=new Forge('bower');
 const p=(x,y,z=0)=>[x*A,y*A,z*A];
 const black=blend(cast,bronze,.24);
 anchor.arc(p(0,0),p(.194,0),p(0,.19),0,TAU,.069*A,gold,GOLD,14);
 anchor.tube(p(0,-.17),p(0,-2.16),.142*A,cast,IRON,12,.224*A);
 anchor.tube(p(-.876,-.538),p(.876,-.538),.117*A,black,IRON,9);
 anchor.tube(p(0,-.436),p(0,-.671),.229*A,gold,GOLD,10,.21*A);
 anchor.oval(...p(0,-2.062),.381*A,.271*A,.252*A,bronze,GOLD,12,8);
 for(const d of [-1,1]){
  const h=(x,y,z)=>p(x*d,y,z);
  anchor.oval(...h(.868,-.538),.129*A,.126*A,.128*A,gold,GOLD,9);
  const arm=[h(.183,-2.091),h(.623,-2.008),h(.972,-1.767),h(1.157,-1.381)];
  anchor.pipe(arm,.171*A,cast,IRON,9);
  anchor.pipe(arm.map(a=>add(a,p(0,0,.147))),.068*A,gold,GOLD,6);
  const tip=h(1.251,-.861),front=h(1.182,-1.295,.143),back=h(1.182,-1.295,-.143);
  const corners=[h(.843,-1.437),h(1.081,-1.661),h(1.483,-1.298),tip];
  for(let j=0;j<4;j++){
   const a=corners[j],c=corners[(j+1)%4];
   anchor.tri(a,c,front,j===3?gold:bronze,GOLD);
   anchor.tri(c,a,back,black,IRON);
  }
 }
 const base=anchor.k.length,step=A*.279,count=Math.ceil((hawse[1]+A*2.7)/step);
 for(let j=0;j<count;j++){
  const q=p(0,.229+.279*j,0);
  const r=j%2?p(.051,0,.111):p(.11,0,-.056);
  anchor.arc(q,r,p(0,.188),0,TAU,.049*A,j%5===4?gold:cast,j%5===4?GOLD:IRON,9,4);
 }
 const mesh=moving(anchor,z(.43),{type:'bower',count,base,step,per:(anchor.k.length-base)/count});
 mesh.name='右舷主锚';
 mesh.geometry.setDrawRange(0,base);
}

function windlass(k,hawse){
 const {b,deck,A,gold,moving}=k;
 const base=deck(.412,.471,.013*A);
 const up=y=>add(base,[0,y*A,0]);
 b.tube(up(-.517),up(.316),.859*A,cast,IRON,18,.757*A);
 b.tube(up(.176),up(.334),.849*A,gold,GOLD,18,.811*A);
 const rim=deck(.413,.94,.487*A);
 b.tube(up(.761),rim,.084*A,cord,IRON,7);
 b.tube(rim,hawse,.101*A,cord,IRON,7);
 b.oval(...rim,.282*A,.191*A,.226*A,gold,GOLD,12);
 const barrel=new Forge('windlass');
 barrel.cyl(0,.496*A,0,.521*A,.961*A,bronze,WOOD,16);
 for(const [y,r] of [[.107,.693],[.391,.567],[.688,.567],[.889,.683],[.986,.77]]){
  barrel.cyl(0,y*A,0,r*A,A*.095,gold,GOLD,20);
 }
 barrel.cyl(0,1.046*A,0,.641*A,A*.063,cast,IRON,16);
 for(let j=0;j<8;j++){
  const a=TAU*j/8,spoke=r=>[Math.cos(a)*r*A,1.083*A,Math.sin(a)*r*A];
  barrel.tube(spoke(.143),spoke(.669),.06*A,j%2?gold:0xec6332,GOLD,6);
  barrel.tube(spoke(.492),add(spoke(.492),[0,-.89*A,0]),.062*A,cast,IRON,6);
 }
 barrel.cyl(0,1.122*A,0,.233*A,.104*A,gold,GOLD,12);
 moving(barrel,up(.313),{type:'windlass'}).name='起锚绞盘';
}

function steering(k){
 const {b,L,A,gold,moving,trim}=k;
 const x=-L*.497,stock=[x,.272*A,0];
 b.tube([x+.049*L,.182*A,0],stock,.642*A,cast,IRON,12,.471*A);
 b.cyl(...stock,A*.361,A*2.136,bronze,GOLD,12);
 for(const y of [-.91,1.177])b.cyl(x,y*A,0,.427*A,.142*A,gold,GOLD,13);
 const blade=new Forge('balanced rudder');
 const q=(x,y,z=0)=>[x*A,y*A,z*A];
 const contour=[[.17,.613],[-.362,1.217],[-2.819,1.073],[-4.253,.388],[-3.43,-2.604],[-2.213,-3.292],[-.156,-3.313]];
 blade.cyl(0,-.741*A,0,.247*A,A*4.697,gold,GOLD,12);
 for(let j=0;j<contour.length;j++){
  const [x,y]=contour[j],[u,v]=contour[(j+1)%contour.length];
  blade.quad(q(x,y,.123),q(x,y,-.123),q(u,v,-.123),q(u,v,.123),gold,GOLD);
  for(const d of [-1,1]){
   const a=q(x,y,.123*d),c=q(u,v,.123*d);
   blade.tri(a,c,q(-1.31,-.498,.295*d),trim,LACQUER);
   blade.tube(a,c,.086*A,gold,GOLD,7);
  }
 }
 for(const y of [-2.27,-1.021,.507]){
  for(const d of [-1,1])blade.tube(q(0,y,.268*d),q(-3.44,y,.174*d),.103*A,bronze,GOLD,7,.071*A);
 }
 moving(blade,stock,{type:'skeg',side:0}).name='艉舵';
}

// Bronze blades live just below the waterline. In roll or wave troughs the
// tips break the surface. Separate shafts can turn in opposite directions.
function shaft(k,side){
 const {b,L,B,A,gold,moving}=k;
 const r=A*(side?1.137:1.429),z=k.split?0:side*B*.264;
 const x=-L*(side?.493:.472),y=-.927*r;
 const mount=[x,y,z],axle=[x+.084*L,-.536*A,z*.646];
 b.tube(axle,mount,.216*r,cast,IRON,8,.184*r);
 b.tube([x+.019*L,.142*A,z*.981],mount,.121*r,bronze,GOLD,7,.081*r);
 const rotor=new Forge('bronze screw');
 const q=(t,a,u=0)=>[r*u,r*t*Math.cos(a),r*t*Math.sin(a)];
 rotor.tube(q(0,0,-.309),q(0,0,.161),r*.134,gold,GOLD,12,r*.234);
 for(let i=0;i<4;i++){
  const delta=i*TAU/4;
  const blade=(u,v)=>{
   const wide=.092+.209*Math.sin(Math.PI*u)**.587;
   const theta=delta+.322*u+v*wide;
   return q(.152+.847*u-.121*u*v*v,theta,v*wide*.494*(side||1));
  };
  for(let j=0;j<7;j++)for(const sign of [-1,1]){
   const a=j/7,c=(j+1)/7;
   rotor.quad(blade(a,0),blade(a,sign),blade(c,sign),blade(c,0),sign===1?bronze:gold,GOLD);
  }
 }
 moving(rotor,mount,{type:'propeller',side,r}).name=side<0?'左轴船桨':side?'右轴船桨':'中轴船桨';
}

// The transverse shaft and split-rail hulls own their local gear. Mounting
// on their joints keeps anchors and blades attached as the floats separate.
export function fitSeaGear(k,side=1){
 if(!k.near)return;
 const {A,skin,sheer,gold}=k;
 if(side===1){
  const station=.411,h=Math.max(3.467*A,sheer(station)*.593);
  const hawse=skin(station,1,h,.324*A);
  bower(k,hawse,A,gold);windlass(k,hawse);
 }
 if(k.outfit.drive!==2)steering(k);
 if(k.drive==='screw')shaft(k,0);
 if(k.drive==='twin'){
  if(k.split)shaft(k,side);
  else{shaft(k,-1);shaft(k,1)}
 }
}

// Living hulls hold station without a metal bower across the eye.
export function fitHarness(k){
 if(!k.near)return;
 const A=k.L/74;
 if(k.drive!=='living')bower(k,k.skin(.346,1.235,.729*A),A,k.gold);
 if(['dawn','leviathan','ray','choir'].includes(k.type))return;
 // Shell-bodied carriers steer with paired aft vanes. Follow the surface
 // normal at the actual socket on the carapace, not the nominal beam.
 for(const side of [-1,1]){
  const root=k.skin(-.346,side*1.704,.097*A);
  const vane=new Forge('steering fin');
  const point=(u,v)=>{
   const ripple=Math.sin(Math.PI*u);
   return [-u*k.L*.142, A*(.63*ripple+v*(.403+1.44*ripple)-.331*u),
    side*A*(2.331*u+.69*ripple-.33*ripple*v*v)];
  };
  const rows=15,cols=6;
  for(let i=0;i<rows;i++)for(let n=0;n<cols;n++){
   const u=i/rows,q=(i+1)/rows,v=2*n/cols-1,h=v+2/cols;
   vane.quad(point(u,v),point(u,h),point(q,h),point(q,v),blend(k.fin,k.tip,u*.76),k.shellKind??FIN);
  }
  vane.patch(0,rows,cols);
  for(const v of [-1,0,1]){
   const edge=Array.from({length:rows+1},(_,i)=>point(i/rows,v));
   vane.pipe(edge,.087*A,v===0?k.light:k.gold,v===0?BIOLUM:GOLD,6);
  }
  k.b.oval(...root,.31*A,.613*A,.34*A,k.gold,GOLD,12,8);
  k.moving(vane,root,{type:'steeringFin',side}).name='尾侧导流鳍';
 }
}

export function workAnchor(part,rig){
 const {mesh,action:p,p:origin}=part,depth=clamp(rig.anchor);
 if(p.type==='windlass'){
  mesh.rotation.y=depth*TAU*2.78;
  return;
 }
 mesh.position.y=origin[1]-p.count*p.step*depth;
 mesh.rotation.y=-.237*(1-smooth(depth*2));
 const shown=Math.round(p.count*depth);
 mesh.geometry.setDrawRange(0,p.base+shown*p.per);
}
