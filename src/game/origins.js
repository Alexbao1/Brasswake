import {SOURCES,TRAITS} from './registry.js';

// Source metadata lives outside both the campaign and the playable story.
export const POOLS=Object.fromEntries(Object.keys(SOURCES).map(k=>[k,[]]));
export const PERMITS={ark:0,gull:3,dock:2,forge:1,skiff:6};
export const AWARDS={dawn:10,abbey:15,clock:19,roost:14,citadel:29};
export const PRIZE_PORTS={manta:1,vigil:4,hive:5,weaver:3,raft:2,lance:7,mirror:6,auger:0};
export const NESTS={
 cyclone:{at:2,title:'风眼里静止的船',trace:'盐雾逆着风排成两条直线。海鸟落在左筒上，从右筒起飞。',find:'齿轮还在转。值更簿的最后一栏写着「风停之日，准予解职」。',need:['cloth',6],method:'挂起一面倒置的解职旗，让风筒停下',offer:'给失踪值更员的家属付清最后一季薪水'},
 diver:{at:6,title:'水下的门铃',trace:'渔人总在白天听见水下传来叮咚声。每一次响后，鱼群就避开最深的那道缝。',find:'透明的钟罩下坐着一只好奇的潜钟。打捞者把债券贴在它身上，耽误了它换气。',need:['copper',4],method:'换掉压坏的阀门，等它自己浮起',offer:'买下债券，让打捞人撤走配重'},
 furnace:{at:4,title:'海上火圈',trace:'没有船敢靠近那片燃烧的海，只有成群的黑鹤往里面飞。',find:'火圈中央有一座浮巢。护巢的试验舰已经烧空了最后一罐油，驾驶员正拿菜油顶替。',need:['wood',13],method:'给黑鹤搭浮排，换驾驶员和熔炉加入',offer:'雇来一座驳船当新的浮巢'},
 prism:{at:5,title:'正午的第二次日出',trace:'测绘院望远镜的纸片被烫出了一个整圆。焦点一天朝东移三尺。',find:'你在旧太阳台找到一名老学徒。她等了十年，等一艘愿意把镜面用来照明的船。',need:['lens',5],method:'改装一组散射镜，让光照进雾里',offer:'赞助下一季的岸边夜校'},
 gyro:{at:1,title:'陀螺不倒',trace:'所有出港的磁针都转了一圈。一个男孩说，昨天岸边长出了一只铜制的月亮。',find:'飞轮的镇流器断了。几名轮匠坐在旋转的舰首，轮流抛出绳索，已有些晕头转向。',need:['gear',4],method:'从链轮扣入降速齿，停住飞轮',offer:'付钱请三艘拖轮同时反向牵引'},
 nautilus:{at:7,title:'海上螺音',trace:'沿礁每隔六十步，就有一枚完好的小螺壳。最后一枚里有很轻的鼾声。',find:'旋壳搁浅了。受伤时它会收拢背甲，任何向里施力的杠杆都会使它缩得更紧。',need:['med',6],method:'把药化在潮池里，等它松开铰合的螺环',offer:'包下整个潮池，守到下一次涨潮'},
 ray:{at:3,title:'从云上落下来的雨',trace:'连续三个无云的早晨，南岬却下了三场小雨。一名女童捡到一枚鳍上的薄金片。',find:'两片水翼被废弃的缆网割伤，年轻的飞鳐每滑翔一次，伤口就会再裂开。',need:['resin',6],method:'用琥珀脂做一对柔软的翼端',offer:'请花冠洲的育鳐人随船照料'},
 leviathan:{at:7,title:'负着山走的鲸',trace:'远海有一座岛不能靠近。老领航员说，山每天都向故乡靠近一海里。',find:'脊骨上缀满废弃的捕鲸索。它记得每座灯塔的声音，唯独忘了哪一座是回家的。',need:['salt',19],method:'用雾晶盐复现旧鲸道的鸣响，带它返航',offer:'买断鲸场的旧契，解开所有绳结'}
};

export function indexSource(type,access){
 const source=TRAITS[type].source;
 POOLS[source].push(type);
 if(!access)return;
 switch(source){
  case 'prize':PRIZE_PORTS[type]=access.port;break;
  case 'works':PERMITS[type]=access.port;break;
  case 'story':case 'museum':AWARDS[type]=access.count;break;
  case 'wild':NESTS[type]=structuredClone(access.nest);break;
 }
}
