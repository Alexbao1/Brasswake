// The same surveyed edges drive the ship, shoals, pilot, atlas and cliffs.
// Natural banks are authored in km, engineering works use integer metres.
import {innerRise,meridianBanks} from './meridian.js';

const outlines=[
 // Keep the three historic observation edges. The two cuts alongside them
 // give the inner sea a second way north and an exit to the southern sound.
 ['瓷背','ring',[[20,-21],[17,-24],[13,-24],[11,-32],[6,-29],[9,-43],[15,-46],[14,-51],[25,-56],[31,-54],[38,-61],[43,-59],[42,-55],[37,-53],[40,-49],[31,-44],[27,-42],[22,-33],[26,-26],[25,-23],[21,-22]]],
 ['内唇','ring',[[19,-11],[23,-12],[29,-6],[38,-4],[43,-7],[44,-4],[39,-1],[43,3],[39,5],[31,1],[27,3],[21,-3]]],
 ['落款','ring',null,'rise'],
 ['沉边','ring',[[16,6],[28,12],[36,21],[51,13],[62,16],[76,10],[81,3],[90,0],[95,-10],[97,-4],[95,8],[86,13],[84,18],[71,20],[64,26],[50,24],[45,29],[33,26],[26,20],[22,21]]],

 // Northern shelf. The long white salt steps give way to a single mining
 // coast cut by drowned, square-ended valleys and a chain of slag islands.
 ['盐阶','forge',[[-26,-96],[-27,-95],[-28,-94],[-47,-93],[-35,-87],[-54,-87],[-38,-80],[-60,-78],[-44,-72],[-56,-69],[-41,-64],[-58,-64],[-49,-58],[-66,-55],[-58,-52],[-54,-53],[-50,-50],[-64,-48],[-59,-44],[-52,-43],[-59,-39],[-68,-38],[-67,-30],[-72,-25],[-72,-103],[64,-103],[66,-99],[59,-97],[57,-92],[47,-92],[45,-86],[39,-82],[37,-83],[37,-94],[31,-92],[30,-85],[26,-85],[21,-84],[16,-88],[16,-96],[12,-96],[10,-88],[3,-86],[5,-94],[-4,-95],[-8,-91],[-21,-92]]],
 ['镜台','forge',[[41,-79],[46,-83],[53,-82],[52,-78],[47,-78],[46,-75],[45,-78],[41,-77]]],

 // Two lee-side approaches to the air ports. The runways face the open
 // gap between the paired ridges, away from the rounded banks to the south.
 ['鲸梳','sky',[[88,-103],[149,-103],[149,22],[145,18],[142,7],[133,12],[128,11],[136,3],[141,2],[138,-7],[124,-4],[119,-6],[133,-12],[140,-12],[130,-21],[135,-20],[142,-16],[144,-24],[137,-32],[141,-33],[145,-29],[146,-39],[142,-46],[142,-54],[136,-47],[139,-61],[135,-66],[126,-65],[112,-72],[113,-76],[120,-74],[127,-80],[119,-83],[106,-73],[100,-74],[106,-81],[113,-88],[102,-92],[94,-85],[89,-86],[97,-96]]],
 ['铁棘','sky',[[123,-23],[129,-32],[135,-34],[130,-29],[129,-25],[124,-18]]],

 // West-flowing rivers. Long narrow inhabited isles divide the estuary
 // into a coastal channel, a deep-water cut and a sheltered sail passage.
 ['根河','sail',[[-72,7],[-68,11],[-66,19],[-57,22],[-52,20],[-45,13],[-41,14],[-48,25],[-55,27],[-65,24],[-62,32],[-51,35],[-41,30],[-34,30],[-43,37],[-56,41],[-54,45],[-39,39],[-32,40],[-40,45],[-51,48],[-57,54],[-59,63],[-50,59],[-44,52],[-36,50],[-42,56],[-55,62],[-56,69],[-48,73],[-37,68],[-31,58],[-20,52],[-24,61],[-35,74],[-30,80],[-72,80]]],
 ['花汊','sail',[[-36,44],[-30,38],[-22,36],[-26.79,41.364],[-24,44],[-14,41],[-23,48],[-28,47]]],
 ['根须','sail',[[-13,53],[-6,48],[-3,36],[1,29],[6,26],[2,35],[3,39],[-4,46],[-6,54],[-10,58]]],

 // Floating-whale coast. Reef crescents surround open nurseries. Across
 // each long back there is a choice between a short cut and the ocean.
 ['鳐床','whale',[[149,80],[45,80],[51,74],[60,72],[70,72],[78,66],[88,64],[93,66],[95,69],[99,72],[106,76],[110,74],[104,71],[102,66],[104,60],[112,59],[116,53],[115,48],[118,39],[120,39],[121,51],[124,57],[117,62],[111,62],[107,66],[112,70],[124,69],[133,62],[140,52],[141,44],[149,32]]],
 ['舟市','whale',[[49,64],[55,54],[63,46],[74,40],[79,40],[70,46],[62,51],[61,58],[66,60],[74,58],[71,62],[59,65],[55,62]]],
 ['雨脚','whale',[[86,29],[96,26],[108,25],[115,28],[109,30],[102,29],[94,31],[88,33]]],

 ['折脊','ring',[[104,-5],[100,-11],[101,-20],[94,-29],[93,-35],[85,-37],[75,-50],[64,-49],[56,-53],[50,-50],[49,-55],[53,-60],[63,-65],[78,-62],[76,-56],[86,-55],[89,-49],[93,-47],[96,-36],[107,-31],[104,-24],[108,-17]]],
 ['釉舌','ring',[[50,-3],[55,-10],[59,-19],[64,-21],[62,-13],[64,-8],[57,-2],[50,0],[49,4],[46,1]]],
 ['石炭坪','forge',[[57,-86],[62,-90],[73,-89],[71,-83],[64,-84],[61,-80],[57,-81]]],
 ['浮渣洲','forge',[[-4,-86],[2,-84],[-2,-81],[-6,-82]]],
 ['炉渣礁','forge',[[6,-81],[11,-84],[16,-82],[14,-78],[8,-77]]],
 ['盐盏','forge',[[-38,-76],[-29,-78],[-23,-74],[-30,-75],[-36,-72]]],
 ['断齿','sky',[[110,-71],[116,-68],[109,-64],[104,-65]]],
 ['岚柱','sky',[[81,-88],[85,-96],[90,-98],[87,-92],[86,-85],[78,-80]]],
 ['斜风壁','sky',[[119,-41],[126,-50],[133,-51],[127,-46],[124,-40],[116,-35]]],
 ['飞羽','sky',[[123,7],[116,15],[112,17],[116,10],[122,4],[131,2]]],
 ['布帆汊','sail',[[-40,26],[-34,21],[-25,19],[-32,24],[-31,27],[-38,29],[-44,29]]],
 ['织梭','sail',[[-29,32],[-23,26],[-17,23],[-20,27],[-24,31]]],
 ['树脂洲','sail',[[-21,75],[-18,68],[-10,64],[-6,61],[-1,57],[-4,64],[-12,69],[-15,75]]],
 ['回游脊','whale',[[80,49],[85,52],[88,57],[94,57],[98,54],[96,59],[92,61],[87,59],[83,54]]],
 ['浅歌','whale',[[105,36],[108,34],[113,34],[110,39],[109,46],[106,49],[107,41]]],
 ['长背','whale',[[128,44],[133,38],[138,35],[135,42],[134,49],[126,54],[130,49]]],
 ['尾汐','whale',[[36,65],[45,57],[50,56],[45,59],[42,64],[42,69],[48,70],[40,73],[36,70]]]
];

// Soften the tidal fingers and coral lagoons with short quadratic returns.
// Preserve true tip positions for pilotage, especially the four road roots.
function tidalBends(capes,bend){
 const path=[],corners=[];
 const sign=Math.sign(capes.reduce((s,p,i)=>s+capes.at(i-1).x*p.z-p.x*capes.at(i-1).z,0));
 for(const [i,q] of capes.entries()){
  const a=capes.at(i-1),b=capes[(i+1)%capes.length];
  const da=Math.hypot(a.x-q.x,a.z-q.z),db=Math.hypot(b.x-q.x,b.z-q.z);
  const cut=Math.min(2600,bend*Math.min(da,db));
  const turn=sign*((q.x-a.x)*(b.z-q.z)-(q.z-a.z)*(b.x-q.x));
  if(q.z>=79500||q.x< -72000||q.x>148800||q.x===-26790||q.x===104000&&q.z===60000){
   path.push(q);corners.push(q);continue;
  }
  const m=2*Math.ceil(cut/900);
  for(let j=0;j<=m;j++){
   const t=j/m,u=cut*(1-t)**2/da,v=cut*t*t/db;
   const p={x:Math.round(q.x+u*(a.x-q.x)+v*(b.x-q.x)),z:Math.round(q.z+u*(a.z-q.z)+v*(b.z-q.z))};
   path.push(p);
   // A single tangent at the apex cannot carry a padded course round
   // a convex bend. Give the pilot a shoulder on both sides of it.
   if(j===m/2||turn>0&&Math.abs(j-m/2)===1)corners.push(p);
  }
 }
 return {path,corners};
}

const banks=outlines.map(([name,province,ring,form])=>({
 name,province,form,kind:province==='sail'||province==='whale'?'sand':'reef',
 capes:ring?ring.map(([x,z])=>({x:x===-72?-74000:Math.round(x*1000),z:z===-103?-105000:Math.round(z*1000)})):innerRise
}));
// Keep every authored cape as a survey point so the route planner can
// round it. On engineered shores use much smaller erosion than on rock.
export const coasts=[...banks,...meridianBanks].map((bank,index)=>{
 const {form,province}=bank;
 const soft=!form&&(province==='sail'||province==='whale');
 const {path:capes,corners}=soft?tidalBends(bank.capes,province==='whale'?.38:.255):{path:bank.capes,corners:bank.capes};
 const area=capes.reduce((v,a,j)=>{const b=capes[(j+1)%capes.length];return v+a.x*b.z-a.z*b.x},0);
 const points=[];
 for(const [j,a] of capes.entries()){
  const b=capes[(j+1)%capes.length],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);
  const n=Math.ceil(L/(form?310:680));
  for(let k=0;k<n;k++){
   const t=k/n,phase=k*2.16+j*71+index*59;
   const max=(dx===0&&Math.abs(a.x)>73000||dz===0&&Math.abs(a.z)>79000)?0:Math.min(form?28:840,L*.09,k*112,(n-k)*112);
   const inset=(.54+.22*Math.sin(phase)+.24*Math.sin(.29*phase))*max*Math.sign(area)/L;
   points.push({x:a.x+dx*t-dz*inset,z:a.z+dz*t+dx*inset});
  }
 }
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 return {...bank,capes:corners,points,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)};
});
export function coastClearance({x,z},limit=Infinity){
 let best=Infinity,land=false;
 for(const {points,left,right,top,bottom} of coasts){
  if(x<left-limit||x>right+limit||z<top-limit||z>bottom+limit)continue;
  let inside=false,a=points.at(-1);
  for(const b of points){
   const u=b.x-a.x,v=b.z-a.z,dx=x-a.x,dz=z-a.z;
   if((a.z>z)!==(b.z>z)&&dx<u*dz/v)inside=!inside;
   const t=Math.max(0,Math.min(1,(dx*u+dz*v)/(u*u+v*v)));
   best=Math.min(best,(dx-u*t)**2+(dz-v*t)**2);
   a=b;
  }
  land ||= inside;
 }
 return Math.sqrt(best)*(land?-1:1);
}
// Sea colours, local weather and work cues can be shown before a name.
export const regions=[
 ['鲸湾','#347886','云底平，白沫成行','白礁低得像一排晒网架','圆艉网船倒着进坞','早市拿帆布换药，午前收网给幼鲸让道'],
 ['瓷心','#29516a','赭色烟带压住崖腰','黑崖上三道白痕','黄旗窄驳把舵装在两头','轧机歇一声就放一驳。麦袋直接吊上夜班的饭棚'],
 ['盐眠','#83a6aa','碎雾贴着船舷','盐阶层层向西收','毡底小艇停桨听盐响','买木板铺晒床，盐用空心木斗过秤'],
 ['花汊','#387869','云头立得高，午后落暖雨','根须分成细长的河口','双身筏用活枝当缆','帆铺在旧堤上晒大三角帆，哪幅先干就给哪条船装'],
 ['棘东','#243e5c','砧云下垂着斜雨','三重锯齿岬','高艏铁船收桅过闸','岸上放链才接缆，铜管换修闸的木料'],
 ['月阶','#467ca1','薄云围出一圈虹','平顶镜台悬在浪上','煤驳把空灰斗吊在船头','正午翻镜对钟，卷扬机一响就给定班轮装煤'],
 ['鳐床','#308888','一缕一缕的雨脚','低沙洲像散开的长梭','扁舟并排拴成街','听潮架一响，鱼贩就把活饵留给跟丢了群的幼鲸'],
 ['梳北','#36466d','长云从石缝里抽过去','竖直石梳，齿尖全朝南','接机艇把桅杆放倒，免得挂住回收索','雾里先应铃，索架上的人听准了才放吊篮']
].map(([name,water,cloud,profile,ship,work],id)=>({id,name,water,cloud,profile,ship,work}));
export function regionAt({x,z}){
 return regions[x>100000&&z<-38000?7:x>99000&&z<19000?4:z<-59000&&x>-20000?5:
 x<-19000&&z<-15000?2:z>22000&&x<11000?3:z>12000&&x>=11000?6:
 x>=21000&&z<=12000?1:0];
}
// Visible reach of the mainland from the deck. The exaggeration of
// distant depth in the renderer must not extend the navigator's horizon.
export const mainlandRange=weather=>weather==='mist'||weather==='fog'?3200:
 weather==='squall'||weather==='wind'?6200:14800;
export function passageAt(p,hour,weather='fair',knowledge=false){
 const x=p.x/1000,z=p.z/1000;
 const gap=Math.hypot(x-20,z+12.8)<4;
 const east=Math.hypot(x-99,z+5)<7;
 const tide=Math.sin(hour*Math.PI/6),bad=weather==='squall'||weather==='wind';
 const speed=gap?tide*3:east?-1.3:0;
 return {current:{x:gap?speed*.84:0,z:gap?-speed*.54:speed},visibility:mainlandRange(weather),
  warning:gap?(bad?'横雨封住崖口':tide<-.25?'白浪往湾里倒':'旗尾垂向内海'):east?'北去的顺流':'',
  hint:knowledge&&gap?'两头舵都朝里时跟驳走。每十二小时，头六小时涨水。':''};
}
