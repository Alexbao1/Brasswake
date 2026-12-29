import {typeName} from './shipNames.js';

// A hull's birthplace is independent of the current owner's livery and the ship's name.
const styles={
 sail:['西南帆贸诸湾','白鲸湾','湾造','分散在潮阶的家族船台，拿帆色、鸟名和当季花木给新船起名。'],
 forge:['北方炉岸','赤炉港','炉造','铸工习惯把工具名铆在第一块钢板上。破冰锥，也有个花名。'],
 sky:['东北空港','云阶锚塔','云造','塔上的领航员看候鸟换季。飞行甲板的代号也从它们身上借。'],
 whale:['东南鲸庭','蜕膜场','庭造','收膜人跟着鲸群过冬，用第一次下水时看见的潮色命名。'],
 zero:['沉城沿线','零点城旧厂','钟造','旧厂用观测仪器、节气和乐声记工序，工序名后来成了船型名。']
};
const registry=new Map();
function row(region,port,origin,types){
 for(const type of types.split(' ')){
  if(registry.has(type))throw Error('船型出处重复 '+type);
  const [coast,home,style,story]=styles[region];
  registry.set(type,Object.freeze({region,coast,port:port||home,origin,style,story,
   className:origin+'·'+typeName(type)}));
 }
}
row('sail','白鲸湾','白湾','freight swift');
row('sail','银杏帆坊','杏帆','kite clipper');
row('sail','拾潮绞盘行','拾潮','winch weaver dock tug');
row('sail','潮汐金库','金湾','mint skiff revel');
row('forge','寒枝船坞','寒枝','bastion auger manta lance');
row('forge','赤炉港','赤炉','dredge forge furnace ark layer mortar raft');
row('forge','北堤铁厂','北堤','crown regent organ');
row('sky','云阶锚塔','云阶','hive roost osprey gull');
row('sky','风信台','风台','lantern cyclone heron vigil fog');
row('whale','白烬浅场','白烬','dawn ray leviathan choir');
row('whale','绀青育池','青池','nautilus crab diver');
row('zero','授时局旧址','零点','clock prism gyro mirror');
row('zero','环堤浮坊','环堤','garden abbey citadel');
export function hullHeritage(boat){
 const type=typeof boat==='string'?boat:boat?.type??boat?.key;
 return registry.get(type)??null;
}
export function nativeType(boat){return hullHeritage(boat)?.className??typeName(boat)}
