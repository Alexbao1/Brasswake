import {watchAt} from './captains.js';

// One short call, spoken by the escort. The heading above it already identifies
// the speaker and the bearing. Don't interpolate names into the spoken line.
const voices={
 maeve:{ahead:'让我先过，别急着转！',astern:'等等我，我跟不上了！',upwind:'帆吃不上风，咱们斜着走吧。',turn:'我往{side}躲，给我留个空！',hold:'太近了！给我留点儿地方！'},
 yan:{ahead:'等我船尾过去，你再转。',astern:'慢一点，等我回到队里。',upwind:'顶着风走，我跟不上。偏一点吧。',turn:'我往{side}让，你别急着转。',hold:'离得太近了，拉开点。'},
 lin:{ahead:'当心船头！先让我过。',astern:'能慢一点吗？我还没跟上。',turn:'我往{side}让，当心我的船尾！'},
 kestrel:{ahead:'我先过！让一让！',astern:'等等！我还没追上！'},
 ember:{ahead:'先让我过去，等会儿再靠拢。',astern:'慢点走，等我跟上。',hold:'挨得太近了，两边都留点空。'},
 brann:{ahead:'给我让条道，我先过去！',back:'我往后退！当心我船尾！'},
 aziz:{ahead:'再让开一点儿，我先过。',astern:'还差一截，稍微慢点。'},
 zhu:{ahead:'先让我过，别挤在一块儿！',back:'我倒船，留点空儿！'},
 shi:{ahead:'等我的船尾过去，再往这边靠。',astern:'慢点，等我跟上再转。'},
 indigo:{ahead:'让我过，别挡住船头！',astern:'你跑得太快，我跟不上了。'},
 winter:{ahead:'等我过去再转，别着急。',astern:'能慢一点吗？我掉队了。'},
 sable:{ahead:'我先走！给我让条路！',astern:'慢点儿！我还没跟上！'},
 kiran:{ahead:'借条道，我先过去！',upwind:'风顶着船头呢，斜着走吧。'},
 tide:{ahead:'让我先过，别急着拐。',upwind:'这么顶着风可走不快。斜着走吧。'},
 luis:{ahead:'我先过，别往这儿转。',turn:'我往{side}转，留神我的船尾！'},
 sue:{ahead:'先让我过去，别挤啊！',astern:'慢点儿，后头还有我呢。'},
 wu:{ahead:'让一让！我得先过去！',hold:'快贴上了，离远点！'},
 mira:{ahead:'当心！我要从这儿过。',turn:'我往{side}让，你看着点儿！'},
 remy:{ahead:'借个道！我先过！',turn:'我往{side}让！'},
 fan:{ahead:'当心我的船头！让我先过！',hold:'当心船舷！挨得太近了！'}
};

// Use the reason at the time of the call, even if the skipper has since turned.
const catching={
 pace:'跟上了，我回到老位置了。',
 wind:'帆吃上风了，我跟上了！',
 turn:'转过来了，我跟上了。',
 start:'跑起来了，我跟上了！'
};
const starting={
 sail:'帆刚鼓起来，给我点时间。',paddle:'轮子刚转起来，等我一下！',
 living:'刚摆了几下尾，我还没游起来。',vector:'我刚起步，还没跟上。'
};
function straggler(r,drive,key,voice){
 const sail=drive==='sail';
 if(r.move==='caught'){
  if(r.cause==='wind'&&!sail)return '跟上了！';
  if(key==='maeve'&&r.cause==='turn')return '弯绕完了，追上你啦！';
  if(key==='yan'&&r.cause==='pace')return '我跟上了，照这样走。';
  return Object.hasOwn(catching,r.cause)?catching[r.cause]:'跟上了！';
 }
 switch(r.cause){
  case 'wind':return sail?(voice.upwind||'风顶着船头，咱们斜着走吧。'):'这阵风里我跟不上了。';
  case 'turn':
   if(key==='maeve')return '等等我，外圈得多绕一段！';
   if(key==='yan')return '我还在转弯，等我摆正船头。';
   return '刚才转弯，我在外圈多跑了一段。';
  case 'start':
   if(key==='maeve')return sail?'等等我，帆才刚鼓起来！':'等等我，船才刚动起来！';
   return Object.hasOwn(starting,drive)?starting[drive]:'船刚起步，给我点时间。';
  case 'pace':
   if(key==='maeve')return '等等我，越跑越远啦！';
   if(key==='aziz')return '咱俩的间隔还在拉大。';
   if(drive==='living')return '我游得没你快，等等我！';
   if(drive==='paddle')return '我这双轮子赶不上你啦！';
   return voice.astern||'你跑得太快，我跟不上。';
  default:
   if(r.move==='upwind'&&sail)return voice.upwind||'顶着风我跟不上，能斜着走吗？';
   return voice.astern||'我跟不上了，慢点儿！';
 }
}

function warning(move,sail){
 switch(move){
  case 'ease':return sail?'当心！我收帆了！':'当心！我减速了！';
  case 'ahead':return '当心！让我先过！';
  case 'back':return '我往后退！留点空！';
  case 'left':return '我往左躲！别靠过来！';
  case 'right':return '我往右躲！别靠过来！';
  default:return '太近了！快让开！';
 }
}

export function wingLine(v,r){
 if(!r)return '';
 const ship=v.convoy.vessels[r.i];
 if(!ship)return '';
 const drive=v.convoy.info[r.i].drive,sail=drive==='sail';
 const key=watchAt(v.c,ship.id).captain;
 const voice=Object.hasOwn(voices,key)?voices[key]:{};
 // The call is redrawn each frame. Use only the issued manoeuvre, never
 // changing speed, separation or the relative bearing for a direction.
 if(r.move==='copyCanvas')return '看见旗了，我也来！';
 if(r.move==='noCanvas')return '我这边跟不上，先照原样走！';
 if(r.move==='quay')return r.self?'是我蹭的！我看看船舷。':'听见响了。你们船上都好吧？';
 const move=r.move==='back'&&sail?'hold':r.move;
 if(move==='astern'||move==='upwind'||move==='caught')return straggler(r,drive,key,voice);
 if(r.urgent)return warning(move,sail);
 switch(move){
  case 'left':case 'right':{
   // This is the speaker's own turn. r.side is relative to the flagship.
   const side=move==='left'?'左':'右';
   const line=r.ask?'我往{side}让，咱俩拉开点！':voice.turn||'我往{side}让，给我留点空。';
   return line.replace('{side}',side);
  }
  case 'ease':
   if(r.side==='正前')return sail?'我收帆了，留神船尾！':'我减速了，留神船尾！';
   if(r.ask)return sail?'我正收帆，给我点时间！':'我在减速，给我点时间！';
   return sail?'我收帆，你先过。':'我慢下来，你先过。';
  case 'ahead':return r.ask?'等我船尾过去再转！':voice.ahead||'我先过，给我留点空！';
  case 'back':return voice.back||'我往后退，你先过。';
  // "hold" means no safer alternative was found. The original order may
  // itself contain a turn. Never claim we've cleared the other ship.
  default:return r.ask?'咱们挨得太近了，再拉开点！':voice.hold||'离得太近了，给我点地方！';
 }
}
