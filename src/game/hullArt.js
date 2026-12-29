import {hullHeritage} from './heritage.js';

// Concept plates only. A ship's paint, fitted drive and live equipment
// are shown by the model, never inferred from the painted design.
const plates=new Map();
function sheet(file,entries){
 for(const [i,[type,caption]] of entries.entries()){
  // The source scans range from 1670×941 to 1672×941, with visible
  // seams near x=835–836 and y=469–470. Leave a small sampling gutter.
  const place=hullHeritage(type);
  plates.set(type,Object.freeze({file,originFile:'origin-'+file,port:place.port,coast:place.coast,x:(i%2)*.5+.002,y:(i>>1)*.5+.004,
   w:.496,h:.492,caption}));
 }
}
sheet('shipyard',[
 ['kite','银杏帆与单层炮窗'],['swift','燕尾明轮'],['freight','双吊杆与绿篷货舱'],['clipper','三桅赤帆']
]);
sheet('admiralty',[
 ['crown','翠帆与双层炮廊'],['regent','三座烟囱与三层炮廊'],['heron','白羽长炮'],['vigil','夜航紫翼']
]);
sheet('aviary',[
 ['osprey','滑翔机弹射甲板'],['gull','水上飞机吊架'],['lantern','系留观测气囊'],['roost','双飞艇泊架']
]);
sheet('rescue',[
 ['winch','鲸叉与收索绞盘'],['dock','开合船坞与吊架'],['dredge','链斗掘砂机'],['tug','龟甲与拖缆轮']
]);
sheet('impact',[
 ['manta','低舷双艏炮'],['bastion','叠甲冲角'],['lance','贯艏长炮'],['auger','破冰螺钻']
]);
sheet('arsenal',[
 ['organ','双列火箭管'],['mortar','仰射臼炮'],['layer','艉部布雷轨'],['raft','龙帆与纵火艇']
]);
sheet('ironheart',[
 ['forge','倾炉与熔流'],['furnace','龙首喷焰口'],['mint','铜锁金库'],['ark','修船吊臂与艇架']
]);
sheet('meridian',[
 ['prism','日光聚镜'],['clock','授时钟盘'],['gyro','双回旋盘'],['fog','凝雾翼列']
]);
sheet('orchard',[
 ['garden','花瓣舷与玻璃温室'],['revel','焰尾开屏'],['weaver','网具卷筒'],['cyclone','三座转筒帆']
]);
sheet('palace',[
 ['citadel','沉降塔与浮堡'],['abbey','三座拱钟'],['mirror','月下镜帆'],['skiff','侧放快艇滑道']
]);
sheet('shell',[
 ['crab','赤壳节肢桨'],['diver','透明潜水穹顶'],['nautilus','螺旋甲壳'],['hive','蜂巢机库与旋翼机']
]);
sheet('legacy',[
 ['leviathan','赤帆骨脊'],['dawn','鲸背领航舱与红鳍'],['ray','碧色翼膜'],['choir','白鲸与弦列']
]);

export function hullArt(boat){
 const type=typeof boat==='string'?boat:boat?.type;
 return plates.get(type)??null;
}
