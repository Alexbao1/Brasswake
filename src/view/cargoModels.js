import * as T from 'three';

// Local coordinates: Y up, Z toward the customer. Reuse these combined
// triangle meshes on a quay, or draw a single one on the inspection table.
// The turntable has no WebGL context; only the selected mesh is retained.
const PI=Math.PI,TAU=PI*2,brass=0xeab057,bright=0xffdb8a,iron=0x465363,rope=0xe1b47d,bark=0x875038;
const tri=(i,n)=>i*TAU/n;
const circle=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r];
function tools(low=false){
 const xyz=[],normals=[],colors=[];
 const store=(geometry,tint,at=[0,0,0],spin=[],scale=[1,1,1])=>{
  const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),ix=geometry.index;
  const q=spin.isQuaternion?spin:new T.Quaternion().setFromEuler(new T.Euler(spin[0]||0,spin[1]||0,spin[2]||0,'YXZ'));
  const m=new T.Matrix4().compose(new T.Vector3(...at),q,new T.Vector3(...scale));
  const p=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m);
  for(let i=0;i<(ix?ix.count:position.count);i++){
   const index=ix?ix.getX(i):i;
   p.fromBufferAttribute(position,index).applyMatrix4(m);
   xyz.push(p.x,p.y,p.z);if(i%3===0)colors.push(tint);
   p.fromBufferAttribute(normal,index).applyNormalMatrix(nm);
   normals.push(p.x,p.y,p.z);
  }
  geometry.dispose();
 };
 const box=(at,size,c,spin)=>store(new T.BoxGeometry(...size),c,at,spin);
 const post=(at,r,h,c,spin,r2=r,n=18)=>store(new T.CylinderGeometry(r2,r,h,low?Math.min(n,7):n),c,at,spin);
 const loop=(at,r,t,c,spin=[PI/2])=>low&&t<.04?null:store(new T.TorusGeometry(r,t,low?3:t<.02?4:6,low?9:r<.2?12:r<.35?16:24),c,at,spin);
 const oval=(at,size,c,spin,n=12)=>low?store(new T.IcosahedronGeometry(1),c,at,spin,size):store(new T.SphereGeometry(1,n,Math.max(4,n/2)),c,at,spin,size);
 const tube=(points,r,c,segments=10)=>store(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),low?5:segments,r,low?3:5,false),c);
 const stone=(at,size,c,spin)=>store(new T.IcosahedronGeometry(1),c,at,spin,size);
 const line=(a,b,r,c,r2=r,n=9)=>{
  if(low&&r<.035)return;
  const p=new T.Vector3(...a),q=new T.Vector3(...b),dir=q.clone().sub(p);
  post(p.add(q).multiplyScalar(.5).toArray(),r,dir.length(),c,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()),r2,n);
 };
 const pot=(profile,c,n=20)=>store(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),low?8:n),c);
 const wheel=(x,y,z,r,n,phase=0)=>{
  const front=[PI/2];
  if(low)post([x,y,z],r*.82,r*.18,0xa86630,front,r*.82,10);
  else loop([x,y,z],r*.82,r*.14,brass,[]);
  loop([x,y,z+.045],r*.78,r*.032,bright,[]);
  for(let i=0;i<n;i++){
   const a=tri(i,n)+phase,[dx,dy]=circle(r*.96,a);
   box([x+dx,y+dy,z],[r*.26,r*.25,r*.17],i%2?brass:0xca8034,[0,0,a]);
  }
  if(!low)for(let i=0;i<5;i++){
   const a=tri(i,5)+phase,[dx,dy]=circle(r*.73,a);
   line([x,y,z],[x+dx,y+dy,z],r*.066,brass);
  }
  post([x,y,z],r*.204,r*.38,0xa86630,front);
  post([x,y,z+r*.14],r*.121,r*.24,bright,front,r*.121,6);
  post([x,y,z+r*.27],r*.081,r*.061,iron,front);
 };
 const stand=(w,d)=>{
  box([0,.04,0],[w,.11,d],bark);
  for(const s of [-1,1]){
   box([0,.15,s*d*.47],[w,.21,.07],0xb8723b);
   box([s*w*.47,.15,0],[.08,.21,d],0xd18a48);
   for(const t of [-1,1])box([t*w*.4,.14,s*d*.47],[.087,.26,.088],brass);
  }
 };
 return {low,box,post,loop,oval,tube,stone,line,pot,wheel,stand,
  result(){return {position:new Float32Array(xyz),normal:new Float32Array(normals),tint:new Uint32Array(colors)}}};
}

const recipes={
 grain({low,pot,loop,oval,line,tube}){
  pot([[0,.02],[.53,.02],[.68,.15],[.6,.72],[.45,1.02],[.55,1.15],[.48,1.17],[.35,1.04]],0xd59e58,16);
  loop([0,1.15,0],.52,.06,0xffcf7d);
  for(const y of [.31,.43,.98])loop([0,y,0],y>.5?.48:.65,.026,y>.5?rope:0x985234);
  oval([0,1.12,0],[.48,.19,.48],0xf4b845);
  for(let i=0;i<(low?6:34);i++){
   const a=i*2.4,r=.47*Math.sqrt(i/(low?6:34)),[x,z]=circle(r,a);
   oval([x,1.12+.186*Math.sqrt(1-(r/.49)**2),z],[.06,.032,.037],i%3?0xffd25d:0xffec9b,[0,a],6);
  }
  for(const d of [-1,1]){
   const root=.255+.116*d,dx=.33+d*.166,dz=.148*d;
   const stalk=t=>[root+dx*t,1.12+t*.774,dz*t];
   line(stalk(0),stalk(1.09),.017,0xc18739,.009);
   for(let i=0;i<5;i++)for(const side of [-1,1]){
    const t=.341+.14*i+.044*side,[x,y,z]=stalk(t);
    const tip=[x+dx*.175+.113*side,y+.141-.04*side,z+dz*.16];
    line([x,y,z],tip,.058,side===1?bright:0xf4ae28,.019,6);
    line(tip,[tip[0]+dx*.128+side*.041,tip[1]+.109,tip[2]],.012,bright,.002,5);
   }
  }
  tube([[-.05,.98,.5],[-.35,.91,.53],[-.17,.76,.62],[-.03,.96,.49],[.16,.86,.54],[.24,.67,.53]],.031,rope);
 },
 wood({low,post,line,loop}){
  const layout=[[-.59,.3],[0,.3],[.59,.3],[-.3,.84],[.3,.84],[0,1.34]];
  layout.forEach(([x,y],i)=>{
   const h=1.83+(i%4)*.1;
   post([x,y,0],.29,h,i%2?0xa8612e:bark,[PI/2],.29,10);
   for(const s of [-1,1]){
    const z=s*h/2;
    post([x,y,z],.237,.019,0xe6af67,[PI/2]);
    if(!low)for(const r of [.085,.177])loop([x,y,z+s*.012],r,.009,0xb9733b,[]);
   }
   for(const a of [0,1,2,3,4,5]){
    const [dx,dy]=circle(.278,a);
    line([x+dx,y+dy,-h/2],[x+dx,y+dy,h/2],.013,0xd58f48);
   }
  });
  for(const z of low?[-.58,.57]:[-.58,-.49,.48,.57]){
   const corners=[[-.633,-.005],[.633,-.005],[.859,.146],[.895,.41],[.257,1.521],[.12,1.628],[-.12,1.628],[-.257,1.521],[-.895,.41],[-.859,.146]];
   for(const [i,p] of corners.entries())line([...p,z],[...corners[(i+1)%corners.length],z],.043,rope);
  }
 },
 coal({post,loop,stone,box,tube}){
  post([0,.38,0],.58,.73,0x4e6370,[],.79,12);
  for(const y of [.12,.62,.74])loop([0,y,0],.58+y*.283,.037,y===.62?brass:0x9dabad);
  for(let i=0;i<15;i++){
   const [x,z]=circle(i<10?.51:.22,i*2.43);
   stone([x,i<10?.77:1,z],[.26,.23,.235],[0x18202b,0x354353,0x293749,0x516172][i%4],[.34*i,i,.51*i]);
  }
  for(const side of [-1,1])box([.759*side,.59,0],[.09,.27,.211],brass);
  tube([[-.783,.588,0],[-.72,1.14,0],[-.42,1.39,0],[0,1.45,0],[.42,1.39,0],[.72,1.14,0],[.783,.588,0]],.035,0x839bad,20);
  post([0,1.446,0],.073,.53,bark,[0,0,PI/2]);
  for(const x of [-.26,.26])post([x,1.446,0],.081,.032,brass,[0,0,PI/2]);
 },
 ore({box,stone,post,loop}){
  box([0,.6,0],[1.7,.48,1.03],0x94512f);
  box([0,.87,0],[1.78,.1,1.1],0xc97e3a);
  for(const s of [-1,1]){
   box([.58*s,.6,0],[.105,.55,1.08],iron);
   for(const t of [-1,1]){
    post([.58*s,.274,.57*t],.275,.16,iron,[PI/2]);
    loop([.58*s,.274,.63*t],.231,.031,0x85939d,[]);
    post([.58*s,.274,.65*t],.094,.11,brass,[PI/2]);
   }
  }
  for(let i=0;i<15;i++){
   const x=(i%5-2)*.286,z=(Math.floor(i/5)-1)*.265;
   stone([x,1.2-.29*Math.abs(x)-.46*Math.abs(z),z],[.213,.272,.216],[0xe25526,0xc64827,0xfa8846,0x8e3527][i%4],[i*.35,i*.47,i]);
  }
 },
 resin({pot,loop,post,stone,tube,oval}){
  pot([[0,.03],[.41,.03],[.55,.12],[.615,.78],[.56,1.11],[.22,1.32],[.22,1.51]],0xe28517);
  loop([0,1.5,0],.239,.061,bright);
  post([0,1.589,0],.205,.172,bark,[],.235,10);
  for(const h of [.156,.232,.887])loop([0,h,0],h<.3?.577:.609,.03,0x955022);
  tube([[.068,1.29,.249],[.091,1.08,.54],[.147,.8,.596],[.162,.57,.576]],.051,0xffcc4f);
  oval([.162,.54,.576],[.069,.1,.067],0xffba33);
  for(let i=0;i<4;i++)stone([.26+.17*i,.18,.612-i*.09],[.22,.155+.102*(i%2),.21],i%2?0xffc632:0xda680d,[i,.1,.29*i]);
 },
 copper({low,post,loop,line}){
  const centers=[[-.59,.33],[0,.33],[.59,.33],[-.296,.837],[.296,.837]];
  for(const [i,[x,y]] of centers.entries()){
   const h=1.72+(i%3)*.358;
   post([x,y,0],.29,h,i%2?0xe1844e:0xb96640,[PI/2],.29);
   for(const s of [-1,1]){
    const z=s*h/2;
    post([x,y,z],.212,.019,0x432924,[PI/2]);
    loop([x,y,z],.261,.04,0xffbc71,[]);
    loop([x,y,z*.853],.29,.027,i%2?0x7da598:brass,[]);
   }
  }
  for(const z of low?[-.44,.42]:[-.44,.36,.42]){
   const points=[[-.684,.031],[.684,.031],[.86,.154],[.893,.428],[.517,1.045],[.369,1.131],[-.369,1.131],[-.517,1.045],[-.893,.428],[-.86,.154]];
   for(const [i,p] of points.entries())line([...p,z],[...points[(i+1)%points.length],z],.045,0x459a8e);
  }
 },
 cloth({post,loop,box}){
  for(const [i,[x,y,c]] of [[-.37,.375,0xd76436],[.37,.375,0xf1cc8b],[0,.962,0x259a9a]].entries()){
   post([x,y,0],.36,1.71,c,[PI/2]);
   for(const z of [-.85,.85]){
    for(const r of [.14,.23,.32])loop([x,y,z],r,.016,i===2?0x88f0d9:0xffddac,[]);
    post([x,y,z],.082,.12,bark,[PI/2]);
   }
   for(const z of [-.49,.43])post([x,y,z],.366,.103,rope,[PI/2]);
  }
  box([.517,.716,0],[.98,.038,1.62],0x21969c,[0,0,-.673]);
  for(const z of [-.681,.681])box([.517,.74,z],[.972,.017,.059],0xa7ffe7,[0,0,-.673]);
 },
 salt({post,loop,line}){
  post([0,.112,0],.592,.215,0x739aa5,[],.85,12);
  loop([0,.2,0],.812,.056,brass);
  for(let i=0;i<10;i++){
   const a=i*2.4,[x,z]=circle(.58*Math.sqrt(i/10),a),h=1.47-.085*i;
   const middle=[x*1.21,h,z*1.21];
   const tint=[0xbef2fa,0x68c7ea,0xeaffff,0x5badc8][i%4];
   line([x*.6,.172,z*.6],middle,.18,tint,.225,6);
   line(middle,[x*1.367,h+.264,z*1.367],.225,0xd1fbff,.015,6);
  }
 },
 lens({loop,oval,post,line}){
  post([0,.12,0],.59,.182,0x855131,[],.51);
  loop([0,.19,0],.502,.042,brass);
  for(const x of [-1,1]){
   line([x*.371,.21,0],[x*.835,1.01,0],.083,brass);
   line([x*.43,.21,0],[x*.855,1.037,0],.028,bright);
   post([x*.827,1.024,0],.128,.164,0xba7440,[0,0,PI/2]);
  }
  oval([0,1.02,0],[.694,.694,.134],0x2d98c3,[],26);
  for(const [r,t,c] of [[.71,.081,brass],[.61,.043,0xc3ebfe],[.739,.027,bright]])loop([0,1.02,0],r,t,c,[]);
  for(const s of [-1,1]){
   oval([-.254,1.352,.108*s],[.185,.06,.024],0xd4ffff,[0,0,.548]);
   oval([.364,.669,.099*s],[.097,.039,.025],0x7be8ff,[0,0,.22]);
  }
 },
 med({pot,post,loop,box,line,oval}){
  pot([[0,.03],[.395,.03],[.487,.152],[.487,.98],[.446,1.06],[.194,1.21],[.194,1.531]],0x2b9674,12);
  loop([0,1.462,0],.212,.059,0x75d5ae);
  post([0,1.585,0],.153,.186,0xbe8148,[],.177,8);
  post([0,.597,0],.493,.543,0xf4d596,[],.493,12);
  for(const z of [-.481,.481]){
   box([0,.603,z],[.375,.106,.044],0xa92722);
   box([0,.603,z],[.118,.377,.052],0xd12f22);
  }
  loop([0,1.284,0],.205,.028,rope);
  line([.16,1.323,0],[.701,1.452,.103],.022,0xa8af52);
  for(let i=0;i<4;i++)oval([.356+.127*i,1.29+.04*i,.12],[.101,.22,.065],i%2?0x77c753:0xaed964,[0,0,.646]);
 },
 arms({stand,oval,post,loop}){
  stand(1.878,1.4);
  for(const x of [-.56,-.01,.54])for(const z of [.253,-.283]){
   oval([x,.392,z],[.276,.276,.276],0x566371);
   oval([x-.08,.57,z+.19],[.057,.026,.032],0xb1c4c5);
  }
  for(let i=0;i<2;i++){
   const x=i*.584-.297;
   post([x,.893,0],.234,1.52,0x3b475a,[PI/2],.184);
   post([x,.893,.759],.143,.02,0x141923,[PI/2]);
   for(const [z,r] of [[.739,.197],[.617,.192],[-.44,.227],[-.693,.236]])loop([x,.893,z],r,.031,brass,[]);
  }
 },
 gear({wheel,stand,box,post}){
  stand(1.83,.886);
  box([0,.31,0],[1.63,.242,.373],0x4c6372);
  box([-.335,.745,-.2],[.17,.819,.104],iron);
  post([-.335,1.105,-.173],.108,.253,brass,[PI/2]);
  box([.743,.477,-.087],[.117,.459,.086],iron);
  post([.743,.69,.032],.072,.281,brass,[PI/2]);
  wheel(-.335,1.105,0,.907,13);
  wheel(.743,.69,.186,.497,9,.2);
 },
 dye({pot,loop,post,tube,oval,line}){
  pot([[0,.06],[.478,.06],[.74,.396],[.751,.787],[.486,.93],[.501,1.084]],0xad234d,12);
  loop([0,1.118,0],.501,.062,brass);
  post([0,1.108,0],.477,.018,0xdc1746);
  loop([0,.394,0],.742,.028,0xf68872);
  tube([[-.322,1.194,.378],[-.42,.994,.416],[-.546,.756,.556],[-.519,.528,.565]],.062,0xf32456);
  oval([-.515,.506,.555],[.079,.11,.083],0xff3467);
  line([.177,1.106,-.06],[.898,1.899,-.083],.037,rope,.084);
  line([.898,1.899,-.083],[.991,2.012,-.098],.089,brass,.068);
 },
 silk({low,post,loop,box,tube}){
  post([0,.865,0],.486,1.348,0xb579d9);
  for(let i=0;i<18;i+=low?5:1)loop([0,.242+i*.072,0],.484,.044,i%3===0?0xd1a1ff:0x9f6ed1);
  for(const y of [.131,1.574]){
   post([0,y,0],.663,.133,0xac5d41);
   loop([0,y+.06,0],.631,.04,bright);
   post([0,y,0],.151,.263,brass);
  }
  const path=[[.421,1.216,.229],[.742,.749,.531],[.824,.208,.667],[.751,.094,.975],[.445,.085,1.316],[-.085,.23,1.478],[-.372,.176,1.392]];
  for(let i=0;i<6;i+=low?2:1)tube(path.map(([x,y,z])=>[x-.08*i,y,z-.025*i]),.067,i===0||i===5?bright:0xd79afd,18);
 }
};
// Small fittings only read on the inspection table. Quay silhouettes
// keep the same load, container and handles without these close-up parts.
function fittings(key,{box,line,post,loop,stone,oval,tube}){
 switch(key){
  case 'grain':
   for(let i=0;i<8;i++){
    const y=.48+i*.056,edge=h=>h<.72?.6+(.72-h)*.14:.6-(h-.72)*.5;
    line([-.043,y,edge(y)],[.043,y+.04,edge(y+.04)],.011,rope,.011,5);
   }
   break;
  case 'wood':
   for(const [x,y,z] of [[-.59,.3,.927],[0,.3,.978],[.59,.3,1.028],[0,1.34,.978]]){
    line([x,y,z],[x+.087,y+.17,z],.009,bark,.003,5);
    line([x+.043,y+.09,z],[x+.119,y+.108,z],.006,bark,.002,5);
   }
   break;
  case 'coal':
   for(let i=0;i<12;i++){
    const [x,z]=circle(.734,tri(i,12));
    oval([x,.558,z],[.028,.028,.028],0xb4b7ab,[],6);
   }
   break;
  case 'ore':
   for(const x of [-.58,.58])for(const y of [.47,.73])post([x,y,.55],.031,.035,bright,[PI/2],.031,6);
   box([0,.594,.52],[1.64,.026,.023],0x522c23);
   break;
  case 'resin':
   for(let i=0;i<3;i++)loop([0,1.351+i*.033,0],.223,.019,rope);
   tube([[-.2,1.38,.11],[-.36,1.25,.19],[-.37,1.09,.416]],.022,rope);
   post([-.37,1.08,.434],.102,.044,0xaf381d,[PI/2],.11,10);
   break;
  case 'copper':
   for(const [x,y,z] of [[-.59,.33,.86],[0,.33,1.039],[.59,.33,1.218],[-.296,.837,.86],[.296,.837,1.039]])
    loop([x,y,z+.012],.199,.014,0x844632,[]);
   break;
  case 'cloth':
   for(let i=0;i<11;i++)box([.218+i*.064,.982-i*.051,.556],[.034,.022,.085],0xf0df99,[0,0,-.673]);
   break;
  case 'salt':
   for(let i=0;i<15;i++){const [x,z]=circle(.714,tri(i,15));stone([x,.241,z],[.087,.068,.085],0xdbfbff,[i,0,i]);}
   break;
  case 'lens':
   for(let i=0;i<32;i++){const a=tri(i,32),[x,y]=circle(.71,a);box([x,1.02+y,.081],[i%4?.041:.094,.012,.012],i%4?bark:bright,[0,0,a]);}
   break;
  case 'med':
   for(const y of [.378,.822])loop([0,y,0],.489,.012,0xb37940);
   for(const s of [-1,1])line([s*.303,.423,.374],[s*.303,.78,.374],.011,bark);
   break;
  case 'arms':
   for(const x of [-.297,.287])for(const z of [-.41,.42])box([x,.674,z],[.507,.15,.106],bark);
   break;
  case 'gear':
   for(const x of [-.66,-.34,.34,.66])post([x,.31,.2],.047,.049,bright,[PI/2],.047,6);
   break;
  case 'dye':
   for(let i=0;i<3;i++)loop([0,.958+i*.038,0],.501,.018,i===1?bright:0x633139);
   oval([.12,1.12,.172],[.127,.013,.033],0xff8788,[0,.31]);
   break;
  case 'silk':
   for(let i=0;i<8;i++){const [x,z]=circle(.557,tri(i,8));post([x,1.646,z],.026,.019,brass,[],.026,6);}
 }
}
export function cargoModel(key,low=false){
 if(!Object.hasOwn(recipes,key))throw new Error('未识别货样');
 const set=tools(low);
 recipes[key](set);
 if(!low)fittings(key,set);
 const mesh=set.result(),p=mesh.position;
 let top=-Infinity,bottom=Infinity;
 for(let i=1;i<p.length;i+=3){top=Math.max(top,p[i]);bottom=Math.min(bottom,p[i])}
 for(let i=1;i<p.length;i+=3)p[i]-=(top+bottom)/2;
 return mesh;
}

// One reusable port mesh per commodity. The caller owns its lifetime.
export function cargoGeometry(key){
 const {position,normal,tint}=cargoModel(key,true);
 const geo=new T.BufferGeometry(),rgb=new Float32Array(position.length),c=new T.Color();
 for(let i=0;i<tint.length;i++){
  c.setHex(tint[i]);
  for(let j=0;j<3;j++)c.toArray(rgb,i*9+j*3);
 }
 geo.setAttribute('position',new T.BufferAttribute(position,3));
 geo.setAttribute('normal',new T.BufferAttribute(normal,3));
 geo.setAttribute('color',new T.BufferAttribute(rgb,3));
 geo.computeBoundingBox();
 const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
 const scale=1/Math.max(size.x,size.y,size.z);
 geo.translate(-center.x,-box.min.y,-center.z);
 geo.scale(scale,scale,scale);
 return geo;
}
