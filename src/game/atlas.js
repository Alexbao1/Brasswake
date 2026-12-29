import {clamp,angle,PI,TAU,dist,hash,rng,mod,dict} from '../math.js';

// Prices are in silver per standard crate. The game does not require any wall clock.
export const GOODS=Object.fromEntries([
 ['grain','麦粮',37,173,0,'主食','各港日耗。花冠洲每季收两次，赤炉矿工离不开它。'],
 ['wood','密木',62,108,0,'原材','锻造、航标、修坞与盐场都需密木。'],
 ['coal','白煤',55,142,0,'燃料','火器、熔炉与凝晶工坊的燃料。船用散煤在出航时另计。'],
 ['ore','赤铁矿',71,119,0,'原材','工坊轧钢与军械厂的原料，投入船台后价值远高于铁砂。'],
 ['resin','琥珀脂',92,82,0,'原材','温室、封装与药房使用的树脂，产自活体浮岛。'],
 ['copper','青铜管',128,71,0,'零件','铸机芯、制计时器与修海缆的毛坯。'],
 ['cloth','彩帆布',114,81,0,'织物','换帆、修翼，或缝成远洋邮袋。'],
 ['salt','雾晶盐',102,88,0,'原材','鲸道沉积的浮盐，净化药剂与抛制透镜的材料。'],
 ['lens','星砂镜',191,52,0,'精工','测绘院和授时塔常年订货，凝晶坊用它铸造机芯。'],
 ['med','潮生药',166,66,0,'药材','树脂和雾晶盐配制。疫情中最紧俏的物资。'],
 ['arms','军械',213,56,0,'军需','把赤铁矿和白煤变成炮件，军港的消耗很大。'],
 ['gear','擒纵轮',236,57,0,'零件','由铜管与白煤在齿轮坊组装，铸造机芯的关键材料。'],
 ['dye','绯染料',156,61,0,'染料','从树脂与彩帆纤维提取，节庆时沿岸求购。'],
 ['silk','羽绡',294,49,0,'奢品','机织发光长丝，受歌剧院和远航贵族追捧。']
].map(([id,name,base,stock,life,family,desc],i)=>[id,{id,name,base,stock,life,family,desc,index:i}]));
export const ITEMS=Object.keys(GOODS);
export const MATERIAL_NAMES={steel:'钢材',cores:'机芯',lore:'见闻',renown:'声望',credits:'银铢'};
export const nameOf=k=>GOODS[k]?.name||MATERIAL_NAMES[k]||k;
// island, city, subtitle, x,z, approach risk, specialist production, town consumption,
// recipe numbers, prevailing light, long-term infrastructure, agreement
const raw=[
 ['白鲸湾','湾心 · 信托港',405,353,.046,{grain:10,cloth:6},{med:2,silk:2,gear:3,lens:2},[4,7],'sunset','潮汐船坞','港修与船台各减收 12% 银铢。','白色浮礁在一座会呼吸的老城脚下合拢。渔人把孵化池借给船厂，条件是每年第一头幼鲸必须放生。'],
 ['赤炉港','炉脉 · 冶炼区',619,216,.132,{ore:14,coal:13},{grain:9,cloth:2,med:2},[0,3],'dusk','三号轧机','轧钢每批另得 1 份钢材。','旧熔岩河里尚有白煤，昼夜轧制的轰响替代了城钟。最贵的房间都建在没有震动的吊索上。'],
 ['雾灯角','眠湾 · 结晶滩',227,172,.129,{salt:9,coal:8},{wood:5,med:2,arms:3,grain:5},[2,8],'mist','雾灯塔群','进出雾灯角的拦截风险减少 15 个百分点。','盲人引水师靠听晶盐爆裂声辨认暗沙，点亮浮灯给别的船看。'],
 ['花冠洲','南麓 · 活体雨林',286,551,.067,{grain:18,wood:12,resin:8},{arms:3,gear:2,salt:4},[1,5],'fair','栽培穹房','每三天在本地私仓收获 3 箱琥珀脂。','老树的根须接上沉鲸的肋骨，一整座花市沿着它漂流。河堤的标线每个月都得重画。'],
 ['铁棘堡','东海 · 宪舰泊地',854,319,.229,{coal:5,copper:9},{grain:10,ore:7,wood:7,med:2,arms:7,cloth:3},[3,0],'squall','修械军栈','赢得海战时另获 700 银铢。','链闸拦海，军舰白昼在炮廊受命，夜里替漆工点灯。这里所有公文一式三份，永远少一份。'],
 ['望月台','高岸 · 测绘院',529,84,.112,{salt:5,cloth:8},{coal:7,copper:4,lens:5,dye:3,grain:5},[2,4,7],'fair','天顶仪','远洋探索费用减半。每次勘探额外收录 1 份见闻。','每到满月，悬在半空的百面镜会同时翻转，让海上旅人看见自己路过的那一条光。'],
 ['鳐背集市','候潮 · 百业行市',606,501,.148,{wood:6,resin:6,copper:6},{dye:4,cloth:7,grain:4,lens:2,med:3},[5,6,8],'sunset','跨海票号','商队卖货按实交量另结，20 箱封顶 210 银。与关税合计最多为售价的 15%。拍卖起价降低。','集市每到午后便解开缆绳，跟随一群比城还老的鳐鱼。摊位用旗色寻址。'],
 ['折光岬','鲸门 · 远海终点',884,112,.262,{ore:8,salt:5,copper:4},{wood:8,med:4,gear:4,cloth:6,silk:3},[6,1,7],'dusk','鲸骨航标','外海航段缩短 1 天。远洋猎获与目击记录有额外赏金。','巨骨从两侧夹住航道。听说早晨把耳朵贴上最旧的那根骨头，可以听见已经沉没的船鸣笛。']
];
export const PORTS=raw.map(([name,epithet,x,z,risk,raw,burn,makers,sky,project,bonus,text],id)=>
 ({id,name,epithet,x,z,risk,raw,burn,makers,sky,project,bonus,text}));
export const WORKS=[
 ['轧钢房',{ore:5,coal:3},{steel:3},169,2],
 ['海药房',{resin:3,salt:2},{med:6},89,2],
 ['凝晶间',{salt:4,coal:2},{lens:5},118,2],
 ['火器厂',{ore:4,coal:3},{arms:6},116,2],
 ['轮匠坊',{copper:4,coal:2},{gear:6},138,2],
 ['染屋',{resin:3,cloth:2},{dye:7},92,2],
 ['羽绡织厂',{dye:3,cloth:4},{silk:6},167,3],
 ['机芯坞',{gear:2,lens:1,copper:1},{cores:1},142,2],
 ['翼帆作坊',{wood:3,resin:1},{cloth:6},87,1]
].map(([name,input,output,cost,days],id)=>({id,name,input,output,cost,days}));
export const EDGES=[
 [0,1],[0,2],[0,3],[0,6],[0,5],[1,4],[1,5],[1,6],[1,7],[2,5],[2,3],[3,6],[4,6],[4,7],[5,7],[6,7]
];
export const LINKS=[
 {ends:[0,4],name:'火轮直航',project:4},
 {ends:[2,6],name:'雾中栈桥',project:2},
 {ends:[0,7],name:'鲸门捷径',project:7}
];
export const SEAS=['风舵洋','石英瀑','翡翠滩','雁回海','子夜湾','云梭渡','飞鱼峡','北冕脊'];
export const WINDS=['东去','东南','南去','西南','西去','西北','北去','东北'];
export const SEASONS=['新汛','明潮','垂雨','风歇'];
export const season=day=>Math.floor((day-1)/22)%4;
export const seasonName=day=>SEASONS[season(day)];
export const skyAt=(day,id)=>{
 const b=PORTS[id].sky;
 return day<=3?b:['mist',b,'fair','sunset',b,b,'squall','dusk'][(id*17+Math.floor(day/3)*7)%8];
};
export const windAt=day=>mod(Math.floor(day/3)*3-1,8)*PI/4;
export const routeId=(i,j)=>Math.min(i,j)+'-'+Math.max(i,j);
export function passage(c,i,j,day=c.day){
 if(i===j||!PORTS[i]||!PORTS[j])return null;
 const a=PORTS[i],b=PORTS[j],key=routeId(i,j),h=Math.atan2(b.z-a.z,b.x-a.x);
 const shortcut=LINKS.find(k=>k.ends.every(v=>v===i||v===j)&&c.ports[k.project].built);
 const linked=!!shortcut||EDGES.some(e=>e.includes(i)&&e.includes(j));
 const seed=hash(key),chop=mod(Math.floor(day/5)+seed,9);
 const rough=chop===0||chop===5,storm=rough&&season(day)===2;
 const patrol=(c.lanes[key]||0)>day;
 const discount=((i===2||j===2)&&c.ports[2].built?.15:0)+(patrol?.198:0);
 const risk=clamp((a.risk+b.risk)*.5+(!linked?.195:0)+(rough?.081:0)+(storm?.064:0)-discount-(shortcut?.094:0),.01,.61);
 const wind=windAt(day),relative=Math.cos(h-wind);
 const miles=Math.round(dist(a,b)*.807*(linked?1:1.142)*(shortcut?.709:1));
 const weather=storm?'squall':rough?'mist':skyAt(day,j);
 return {from:i,to:j,key,miles,h,wind,relative,risk,rough,patrol,shortcut:!!shortcut,linked,storm,weather,
  name:shortcut?.name||SEAS[seed%SEAS.length]};
}
export const statusDesc={
 fever:'潮热病蔓延，药房加倍收购',festival:'点灯节需要粮食与绯染料',mobilize:'舰队集结，军械、帆布紧俏',
 flood:'浮栈受损，密木和铜管需求上涨',survey:'远洋起航，星砂镜和擒纵轮热销',calm:'市况平稳'
};
export const SHOCKS={
 fever:{med:6,resin:2},festival:{grain:6,dye:6,silk:5},mobilize:{arms:7,cloth:5,coal:3},flood:{wood:8,copper:4},survey:{gear:5,lens:4},calm:{}
};
