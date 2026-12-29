// The part ID survives reordering the dealer's catalogue. Compatibility
// depends on installed machinery and its bed, never a story or ship name.
import {edition} from './keel.js';

const tools=[
 ['reverse','swift','回潮 · 倒车明轮','G 反转双轮倒车，船首方向不变，约 6 秒后恢复前进。',
  '用舰艉倒出包围，给同列友军让路。改装后失去原地回旋。',21,3,[870,2,0]],
 ['breakwater','freight','拦江 · 盾驳吊架','G 放下两座浮盾，留在航迹两侧，各挡下 3 发直射炮弹。',
  '浮盾挡双方直射炮火，互不牵连。可为跟在后面的友船争取一轮装填。',32,12,[1340,4,0]],
 ['shutters','kite','金鳍 · 折叠水闸','G 张开舷下减速鳍急停，约 5 秒后收拢，再按 G 提前松闸。',
  '在敌舰航路上短暂停船，等对手把船头送进舷炮射界。改装后放弃冲程。',21,5,[1170,3,0]],
 ['claws','bastion','蟹门 · 锁舷叉','G 张钳向前突进。钳口咬住敌舷后扣紧约 7 秒，便于友军接舷。',
  '牺牲撞角的穿甲冲击换取登临窗口，再按 G 可以放开。斜擦时无法咬住。',31,7,[1840,4,1]],
 ['beacon','heron','灯汛 · 驻空火盏','G 在目标的预估位置投出火盏，持续 16 秒照亮周围 142 米的敌舰。',
  '火盏留在原地，适合守海峡和揭穿密集烟阵。落单的快船能驶出光圈。',29,4,[1250,3,1]],
 ['leeway','clipper','裁云 · 横渡翼帆','G 压低左翼侧滑，Shift + G 右移。横渡 7 秒，船头仍可转向。',
  '平移整条火线，绕过礁角再齐射。失去顺风冲刺。',30,6,[1510,3,1]],
 ['searchlight','lantern','星锥 · 旋光透镜','G 升空，用舰艏 ±32° 的光锥搜寻远至 1050 米的目标，持续 22 秒。',
  '随船转舵扫描远海，面对多个方向的伏击会丢掉侧后方覆盖。',34,6,[1710,3,1]],
 ['sinkers','winch','坠星 · 沉锚鲸叉','G 瞄前舱，Shift + G 瞄后舱。中叉后投下底锚，鲸钩可以自行离开。',
  '锚链长 31 米。让敌舰脱离队形，或引它绕锚转身。新装置无法把猎物拖到身边。',32,7,[1550,4,1]],
 ['bridle','tug','双鲤 · 分缆绞盘','G 从艉部抛出两条短拖缆，牵引 220 米内两艘伤重友船。',
  '双缆更适合收拢失散的僚舰。每条缆的拖速和作业距离都较短。',32,6,[1320,4,0]],
 ['duplex','mortar','玄兔 · 并联短臼炮','G 高抛两发轻弹，先后覆盖目标的前后航路。可越过岛礁。',
  '两支短炮各有自己的耳轴和后座行程。用于拦截转向中的船列，单发爆破弱于原装。',31,8,[2120,5,1]],
 ['snare','layer','拦潮 · 双浮剪索','G 沿外轨放下两枚浮标，在舰尾拉出一道横向拦索。缠住首艘撞索的敌船。',
  '中轨改装成放缆盘。牺牲雷击伤害，封住两枚浮标之间的空隙，切索艇可以扫掉拦索。',26,5,[1350,3,0]],
 ['curtain','fog','侧风 · 偏流阀组','G 向左舷喷雾，Shift + G 向右，保留另一舷视野。',
  '改用并排导流罩，将蒸汽送入同一侧。用干净的一侧继续齐射。',26,4,[1160,3,0]],
 ['graft','garden','接枝 · 珊瑚工艇','G 派出接枝艇，前往 300 米内受损友舰灭火，修复船壳和轮机。',
  '牺牲医护室容积，把艇腹改成修船工棚。对船员和士气不再有帮助。',36,7,[1910,3,1]]
];
export const INSTRUMENTS=Object.fromEntries(tools.map(([id,bed,name,combat,note,cool,cargo,price])=>
 [id,Object.freeze({id,bed,name,action:name.split(' · ')[1],combat,note,cool,cargo,price})]));
export const originalTool=s=>({id:'',name:s.trait.action,action:s.trait.action,combat:s.trait.combat,
 cool:s.trait.cool,cargo:0,price:[0,0,0],note:'随船交付的原装机构。保留完整货舱，拆下后也会保存在本舰备件库。'});
// Workbench sketches stay out of saves, prices and trials until the matching
// battle behaviour, model and tests are ready to ship together.
const commissioned=new Set();
export function canFit(s,id){
 if(id==='')return true;
 const m=typeof id==='string'&&Object.hasOwn(INSTRUMENTS,id)&&INSTRUMENTS[id];
 return !!m&&commissioned.has(id)&&s.frame===m.bed&&s.trait.device===m.bed&&edition(s)==='line';
}
export const options=s=>[originalTool(s),...Object.values(INSTRUMENTS).filter(q=>canFit(s,q.id))];
export function fitTool(s,v){
 const id=v.work??'';
 s.work=canFit(s,id)?id:'';
 if(!s.work)return;
 const {action,cool,combat,cargo}=INSTRUMENTS[id];
 s.trait={...s.trait,action,cool,combat};
 s.cargo-=cargo;
}
