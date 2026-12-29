// The boatman's last net run is frozen when the meal changes hands.
export function bargeTip(c){
 return '小满：“去饭驳的路，我记下啦！”　L 沿岸见闻';
}
export function bargeHail(c){
 return c?.cruise?.mess?.visits?'瞧，青白棚底下，那位老熟人又朝咱们招手啦！':'看那条搭青白棚的饭驳！有人朝咱们招手呢。';
}
export function bargeThanks(c){
 return c?.cruise?.collected?.includes(0)?'认得吧？麦袋上那截袖口，套在桶把上正好不烫手。':'接稳喽，底下那层还有热汤！';
}
export function bargeLine(c){
 switch(c?.cruise?.mess?.news){
  case 'active':return '上回收网，东头还见着黑帆。西边的网倒是收了。';
  case 'quiet':return '上回收网没见着黑帆。这会儿可说不准。';
  default:return '我这班还没出海，网口那边的事说不上来。';
 }
}
