// bay@1. Metres east / south, local +X at h radians. The mast, chart
// and journal share a key, never a port ID, treasure ID or autopilot pin.
// reach sets a clear-day ceiling. The lookout still needs a clear ray
// and the smaller range allowed by the current visibility.
const site=(key,x,z,h,reach,name,rumor,find)=>
 Object.freeze({key,kind:key,x,z,h,name,rumor,find,reach});

export const baySites=Object.freeze([
 // Home reach. The vane faces the outgoing watch on the starboard side.
 // Only the white lamp has the two masonry uprights, at +65 and +135 m.
 site('vane',330,800,-2.705,650,'六叶潮标',
  '白鲸湾出海找白布，右手边有架红白风车。饭棚拿它赌明天的风。',
  '小满数到第六片，叹了口气。「又输一碗面。我明明记得少一片。」'),
 // Keep the lamp and both piles clear of the old parcel's direct course.
 site('white',1418,326,Math.atan2(326-552,1418-1186),470,'白顶旧灯',
  '引水人说，要认老灯，别光数亮处。石头可不会跟着水漂。',
  '圆顶，腰间一道青。小满摊开手掌，拿两根指头比着远处的桥柱。'),
 site('yellow',1500,690,.43,470,'黄顶引灯',
  '湾里后刷的那顶黄漆，天一黑就认不出了。看帽檐，是方的。',
  '黄顶底下有道黑箍。小满把它也画上了。「回去让他们认，省得又说看岔了。」'),

 // The post forks into a mail-and-bells passage and a southern salt run.
 // The pearl floats and the sloughing rack face one another across it.
 site('station',2480,1360,-1.01,540,'红檐图驿',
  '过了两盏灯往东南看，红屋顶贴着水。早先送水深单的小艇在那儿换班。',
  '半截栈桥，一间矮屋。窗子刚好够人坐在艇里，把卷好的海图递进去。'),
 site('belfry',3790,2350,-.91,680,'半潮钟楼',
  '红檐往东南，报潮的人上班坐船，下班也得坐船。',
  '大钟还吊在屋脊下。小满指着塔腰的刻度。「我爹小时候，最下头那格还露在外面。」'),
 site('salt',2480,3240,.03,610,'白帆盐田',
  '红檐正南有两面白帆，刮什么风也不走。运盐船从它南头接货。',
  '帆脚下是三格盐池，盐花都结到木沿了。「我家腌鱼的粗盐，就是从这儿来的。」'),
 site('nets',3830,3960,-1.18,520,'垂珠网场',
  '晒盐的白帆往东偏南，有两排浮子。收网的人一整年都没卖过鱼。',
  '绳子底下坠着珠蚌。「这下我信了，」小满说，「他们真得等上三年才收一网。」'),
 site('veil',5510,4320,-1.36,620,'鲸衣架',
  '养珠的说，往东那张大帆是鲸自己留下的。谁敢拿刀割，谁就别想再来。',
  '海风把浮鲸蜕下的囊膜吹透了。小满认出那圈金边，空港来的气囊补过一块一样的。'),

 // The wreck draws the eye toward a false spout. The broken iron span is
 // 650 m southwest along the buried sail dyke from BAY's bell rock. Its
 // transverse face lets the bell appear between the uprights from astern.
 site('wreck',5670,5650,-.31,590,'朱漆残桅',
  '晾膜架往南，有条朱红的船。听说它的帆从来没落过。',
  '半片红帆还挂在斜桅上，船尾已经沉了。小满看了半天，才把招呼人的手放下来。'),
 site('blow',7040,6290,-.52,640,'喘气礁',
  '红船往东偏南，有头鲸一辈子没游出过一条船的长度。',
  '白水散了，底下露出一圈黑岩。「别笑，你刚才也喊鲸了。」'),
 site('dome',8670,7180,-1.04,600,'漏星台',
  '从喷水的黑岩往东南找，有个圆屋顶，晴天漏星星，雨天漏雨。',
  '穹顶只剩一圈铜骨，望筒还仰着。小满说，从前得等这儿点头，外头那座钟才敢敲。'),
 site('arch',9277,8819,Math.atan2(9760-9277,8819-8384),530,'东南断桥',
  '大钟礁西南，有座走到一半得换船的桥。退潮也找不全桥面。',
  '桥心没在水下。绕到西南边，两截断铁正好把远处的钟架夹在中间。')
]);
