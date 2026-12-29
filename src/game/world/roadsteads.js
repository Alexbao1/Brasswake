// Printed pilot book. A roadstead has no market, port index or survey key.
// Chart bearings here are clockwise from north. h in the public record is
// the world angle from the shore to the anchorage (+X east, +Z south).
import {D,xy} from '../../math.js';
import {islets} from '../archipelago.js';
import {beaconCode,beaconStation} from '../beaconGeometry.js';
import {clear} from '../pilotage.js';

const entries=[
 // rock, open side, name, trade, lantern colour, flashes, clear reach, local custom
 [ 2, 65,'盐瓮埠','salt','金','长短',8200,'盐船腾空了陶瓮，回程装的是山泉。'],
 [ 6, 30,'弯骨湾','whale','青','长短短',5500,'旧鲸肋搭的晾棚，棚下只挂捡来的蜕膜。'],
 [10,295,'赭帆滩','sail','白','短长',6600,'帆染得越红，越经得起河口的湿风。'],
 // The foundries maintain a high light for the long northern crossing.
 [11,300,'风箱口','forge','金','短短长',10000,'北炉的煤驳来卸焦炭，顺路捎回一船空水桶。'],
 [12,175,'灰炉台','forge','金','长长',8300,'夜班把炉灰埋进灶底，早船靠岸还有热饭。'],
 [13, 45,'北闸栈','forge','金','短长短',5200,'闸断了百年，绞盘还在吊铁皮水箱。'],
 [18, 35,'听鲸屿','whale','青','长长',5600,'幼鲸进了水道，剥膜刀和船桨都得搁下。'],
 [23,315,'白卤棚','salt','金','短长',6400,'卤水晒三遍，留下的细盐专给远洋船腌鱼。'],
 [32,350,'缝帆汊','sail','白','长短短',6300,'换下的旧帆剪成布袋，装水手没寄走的家书。'],
 [33,345,'南邮栈','post','金',null,1700,'邮船到南邮灯下收信，三短闪过，装袋封口。'],
 [36, 65,'钟匠湾','bell','白','短短长',8600,'旧都的匠人听钟声找裂缝，熔旧铜补回去。'],
 [40,190,'放鸢台','sky','青','短长',5800,'空港的信鸢在这儿换线，风袋垂下才敢开笼。']
];

export const roadsteads=Object.freeze(entries.map(([id,bearing,name,trade,colour,code,range,work])=>{
 const rock=islets[id],station=beaconStation(rock);
 const h=(bearing-90)*D,{x,z}=xy(rock,rock.r+490,0,h);
 // This is the summit actually emitted by both island meshes. South Post
 // keeps the original tower, its pulse, and its old observation horizon.
 const summit=station.high;
 const y=rock.beacon?station.y:summit+(id===11?37:range>=7500?24:17);
 const lamp=Object.freeze({x:rock.x+station.x,y,z:rock.z+station.z});
 const flashes=rock.beacon?beaconCode(rock):code;
 // The smaller South Post circle stays inside the original lamp's 675 m
 // fog limit even at its outer lip. Do not extend the survey lighthouse.
 return Object.freeze({id:'r'+id,name,islet:id,x,z,reach:rock.beacon?110:165,h,trade,work,
  lamp,summit,colour,flashes,signal:colour+'光·'+flashes,range});
}));

export function roadsteadRange(s,weather){
 const w=weather?.kind??weather;
 const fog=w==='fog'||w==='mist';
 const gale=w==='wind'||w==='squall'||w==='storm'||w==='rain';
 if(islets[s.islet].beacon)return fog||gale?675:s.range;
 return fog?850:gale?1550:s.range;
}

// Use the actual glass, not the charted anchor. Test only to the entry
// point of this island's own disc, so a cliff, another rock or a breakwater
// can hide the lamp without the source rock cutting off its own summit.
export function roadsteadVisible(s,observer,weather){
 const x=observer?.x,z=observer?.z,dx=s.lamp.x-x,dz=s.lamp.z-z;
 const d2=dx*dx+dz*dz;
 if(!(d2>0&&d2<roadsteadRange(s,weather)**2))return false;
 const rock=islets[s.islet],u=rock.x-x,v=rock.z-z;
 const inv=1/Math.sqrt(d2),hx=dx*inv,hz=dz*inv;
 const lateral=u*hz-v*hx;
 const lip=u*hx+v*hz-Math.sqrt(Math.max(0,rock.r**2-lateral**2))-.1;
 return lip>0&&clear(observer,{x:x+lip*hx,z:z+lip*hz},0);
}
