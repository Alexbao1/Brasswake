// Capabilities, not set bonuses. These predicates work identically on dock
// vessels, battle snapshots and live ships. Checked again when a ship is lost.
export const RESONANT=['garden','revel','crab','diver','nautilus','hive','ray','choir','leviathan'];
export const chorus=v=>RESONANT.includes(v.type)||!!v.relics?.includes('echo');
export const beacon=v=>!!v.relics?.includes('lamp');
export const observer=v=>['lantern','heron','gyro','osprey','revel'].includes(v.type);
export const hospital=v=>['garden','ark','dock','gull'].includes(v.type);
export const grapple=v=>['winch','leviathan'].includes(v.type);
export const covering=(v,key)=>['lin','mira'].includes(key)&&['swift','kite','clipper','ray','vigil','cyclone'].includes(v.type);
export const smokeTender=(v,key)=>['zhu','remy'].includes(key)&&(['fog','vigil'].includes(v.type)||v.fit?.[3]===2);
export const BONDS={
 echo:{name:'潮声接力',pair:'两艘共鸣船或回声帆骨搭档',text:'相距 360 米内可隔烟传令。旗舰可借共鸣船中转一次，礁石会挡住声路。',hint:'春分、花火、招潮、潜钟、旋壳、蜂房、飞鳐、鲸歌、负山与装回声帆骨的船都能共鸣。收令舰也要能共鸣。首段可用旗语，发令时选较快路线。'},
 light:{name:'失灯寻迹',pair:'引航灯与观测舰同阵',text:'集火中失去目击，保留最后灯号 7 秒。看得见就追，超界就等，不追踪隐藏的敌舰。',hint:'引航灯与浮灯、苍鹭、陀螺、剪风或花火配合，可在同一舰。灯号离旗舰不超过追击界限加 40 米才动身。等候也计时。失联后无灯、无观测舰或超时就恢复常令。'},
 prize:{name:'收火留船',pair:'鲸钩或负山参与接舷',text:'旗舰下令接舷，目标受创到能登船时，僚舰会另找目标。对它下达集火令可让收令舰继续射击。',hint:'能看见目标，鲸钩或负山距它不超过 380 米。敌舰舰体低于 54%、水手低于 61% 或士气低于 51% 即可避射。已出膛的炮弹仍有危险，登船还需靠近。'},
 shelter:{name:'伤船归巢',pair:'随队救护船接应',text:'重伤僚舰向 420 米内最近的可用救护船靠拢。无人接应就退回旗舰后方。不会增加抢修次数。',hint:'春分、迁城、砗磲或白鹈可接应同伴。救护船须有超过 32% 的舰体，自身未在避险，途中没有礁石。'},
 cover:{name:'换哨',pair:'林澄或米拉执掌快船',text:'护卫时改去拦截撤退同伴身边的近敌。威胁解除后恢复普通护卫。',hint:'林澄或米拉驾驶雨燕、鸢尾、信风、飞鳐、守夜人或阵风，执行护卫。伤舰距护卫不足 285 米。可见敌舰距伤舰不足 210 米、距旗舰不超过 353 米。'},
 smoke:{name:'白烟掩护',pair:'朱萤或雷米指挥烟幕船',text:'旗舰抢修时，护卫能遮断敌方视线才消耗一罐烟幕。每轮抢修至多一次，双方视野都受影响。',hint:'朱萤或雷米驾驶山岚、守夜人或装浓烟发生器的船执行护卫，距旗舰不超过 155 米且无礁。至少能挡住一艘距旗舰不足 420 米的可见敌舰对旗舰的视线。'}
};
export function availableBonds(ships,posted=v=>v.watch?.captain){
 if(ships.length<2)return [];
 const wing=ships.slice(1),keys=[];
 if(ships.filter(chorus).length>=2)keys.push('echo');
 if(ships.some(beacon)&&ships.some(observer))keys.push('light');
 if(ships.some(grapple))keys.push('prize');
 if(ships.some(hospital))keys.push('shelter');
 if(wing.some(u=>covering(u,posted(u))))keys.push('cover');
 if(wing.some(u=>smokeTender(u,posted(u))))keys.push('smoke');
 return keys;
}
