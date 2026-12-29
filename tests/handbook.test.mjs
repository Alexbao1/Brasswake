import test from 'node:test';
import assert from 'node:assert/strict';
import {handbook} from '../src/ui/handbook.js';
import {sheetOrigin,sheetSource,markOrigin,departureBuoy,gridOffset} from '../src/game/paperLog.js';
import {homeBuoy,mile,searchStatus} from '../src/game/openingPassage.js';
import {D,xy} from '../src/math.js';

test('查键 · 五种场景各有独立滚动位置，工具和鼠标按场景解释',()=>{
 for(const [app,key] of [[{nav:{instrument:{}}},'plot'],[{page:'port'},'land'],[{d:{}},'fight'],[{nav:{}},'helm']]){
  assert.ok(handbook(app,'start').includes('data-act="readGuide:'+key+'"'));
 }
 const a=handbook({},'helm');
 const modes=[...a.matchAll(/data-act="readGuide:(\w+)"[^>]*aria-pressed=/g)].map(m=>m[1]);
 assert.deepEqual(modes,['helm','look','plot','land','fight']);
 const [sea,look,plot,land,fight]=modes.map(k=>{
  const body=handbook({},k);
  assert.ok(body.includes('data-scroll="manual-'+k+'"'));
  assert.equal(body.match(/aria-pressed="true"/g)?.length,1);
  return body;
 });
 assert.match(sea,/保向或领航.*最高 8×.*开关自动加速/s);
 assert.doesNotMatch(sea,/加快一档|上次选的倍速/);
 assert.match(look,/左键拖动.*双击.*Alt.*右键.*滚轮.*驾驶台.*船首.*Q \/ E.*望远镜.*倍率.*空白手记.*随本档保存/s);
 assert.match(plot,/N<\/kbd>.*换观测目标.*灯塔.*左键拖动.*方向键.*寻星环.*Shift.*海平线.*R　记下.*Enter.*采纳.*打开海图.*航次日志.*落尺/s);
 assert.doesNotMatch(plot,/输入度和分|鼓轮|落笔/);
 assert.doesNotMatch(plot,/Q 或 E|读数后左调|0\.1°|读数后收起/);
 assert.match(land,/N<\/kbd>.*停泊.*海图.*Home/s);
 assert.match(fight,/0 \/ 1 \/ 2 \/ 4.*旗令.*Shift \+ O.*Shift \+ N \/ T.*烟幕.*抢修.*拖框.*Shift \+ R.*Shift \+ M.*望远镜.*六分仪/s);
 assert.doesNotMatch(look,/换观测目标|停泊|释放烟幕/);
});

test('手册 · 拍卖与勘探区分船台进度，提前偶遇能记下位置',()=>{
 assert.match(handbook({},'collect'),/外港.*纯帆船.*两趟.*轮机.*三趟.*三座不同港口.*竞拍常备船.*未入籍.*声望.*典藏船.*提前偶遇.*免勘探费.*产业特许.*大船台.*舰谱典藏.*大船台/s);
});

test('手册 · 首航先目击，旧货单取向，所有目录能打开',()=>{
 const page=handbook({},'start');
 assert.match(page,/白鲸湾外锚地.*114°.*0\.7 海里.*B 保向.*校位（可选）.*寻星环.*海平线.*R 记下.*Enter 采纳.*不会原地转.*不会自动领航/s);
 assert.doesNotMatch(page,/11°|定格|落笔|画线/);
 assert.match(page,/Z 起锚.*W 展帆.*尚未目击货箱时，Shift \+ G 无法领航/s);
 assert.match(page,/旧货单.*白鲸湾外锚地/s);
 const links=[...page.matchAll(/data-act="readGuide:(\w+)"/g)].map(m=>m[1]);
 assert.ok(links.includes('sailing')&&links.includes('helm'));
 for(const key of links){
  const view=handbook({},key);
  assert.ok(view.includes('data-scroll="manual-'+key+'"'));
  assert.doesNotMatch(view,/undefined|NaN|港口位置印在公用海图上/);
 }
});

test('老许的口信 · 从锚地按手册上的方位和距离能到达搜寻水域',()=>{
 const page=handbook({},'start');
 const [,bearing,range]=page.match(/真方位 (\d+)°，约 ([\d.]+) 海里/);
 const point=xy(homeBuoy,+range*mile,0,(bearing-90)*D);
 assert.ok(searchStatus({fleet:[point]}).range<1);
 assert.equal(searchStatus({fleet:[homeBuoy]}).near,false);
});

test('测位取向、测绘间隔、接战和天气限制',()=>{
 const lookup=handbook({},'plot'),manual=handbook({},'sailing');
 for(const text of [lookup,manual]){
  assert.match(text,/3 次.*30 秒.*海上时间.*航海士代测.*接战中/);
  assert.match(text,/雾区和风暴中不能测天/);
 }
 assert.match(manual,/失风.*尾迹.*手标纸位.*测位取向.*海流.*Enter 采纳/s);
});

test('手册 · 分清保向、领航和代测，不暗示海图有实时定位或尾迹能测海流',()=>{
 const view=handbook({},'sailing');
 assert.match(view,/B　保向.*Shift \+ G　领航.*Shift \+ R.*航海士代测/s);
 assert.match(view,/海图不标真实船位、船首或领航路径/);
 assert.match(view,/右键落尺.*左键从尺脚定向.*右键收尺/);
 assert.match(view,/K　换舷.*P　调后帆.*尾迹.*两次有效测位.*已包含横漂/s);
 assert.match(handbook({},'helm'),/P \/ K.*尾迹与后帆.*R \/ Shift \+ R.*代测/s);
});

test('手册目录 · 主题、航次日志、帆形和纸位',()=>{
 const page=['economy','sailing','routes','start','helm'].map(k=>handbook({},k)).join('');
 assert.doesNotMatch(page,/每一箱都会改变价格|别把现金和利润混在一起|谁在掌舵|256×|128×|上次倍速|打开量图纸/);
 assert.match(page,/货价与商约.*现金、存货与利润.*操舵与领航.*换舷.*帆形与风向.*吃风.*顶风.*纸位.*船走了，纸位还留在原地/s);
 const cell=.05*1852,n={home:0,lastFix:{paper:{x:10*cell,z:10*cell}}};
 assert.equal(sheetSource(n),'上次实测');
 assert.deepEqual(sheetOrigin(n),n.lastFix.paper);
 n.plotByHand=true;
 assert.equal(sheetSource(n),'出发外锚地');
 const h=departureBuoy(n);
 markOrigin(n,{x:h.x+3*92.6,z:h.z+2*92.6});
 assert.deepEqual(gridOffset(n,sheetOrigin(n)),{east:3,north:-2});
 assert.match(handbook({nav:{n}},'sailing'),/出发锚地.*0.05 海里.*Shift.*左键.*东 3 格、南 2 格/s);
 assert.match(page,/按 M 翻开航次日志.*按旧单保向/s);
});

test('初读复核 · 镜中升降、保向与海流、战斗镜头和射界分开',()=>{
 assert.match(handbook({},'plot'),/↑ 或向上滚.*上升.*↓ 或向下滚.*下降/);
 assert.match(handbook({},'sailing'),/只保持船头方向.*W 展帆.*海流.*不能自动.*档位.*百分比.*节/s);
 assert.match(handbook({},'fight'),/切换战场视角.*Shift \+ V.*火炮射界/s);
});

test('航行和海战 · 舰技、领航、试射与冲撞分场景查找',()=>{
 const helm=handbook({},'helm'),fight=handbook({},'fight');
 assert.match(helm,/G<\/kbd>.*舰技.*Shift \+ G.*领航.*Shift \+ Q.*进入瞄准.*散布圈.*左键开炮.*试射.*接战.*开炮并进入海战.*左舷炮.*右舷炮.*抛锚.*抢修/s);
 assert.match(fight,/Q \/ C.*齐射.*Shift \+ E.*冲撞.*G \/ U.*舰技/s);
 const sailing=handbook({},'sailing'),battle=handbook({d:{w:{rules:12}}},'battle');
 assert.match(handbook({},'battle'),/按 Q.*瞄准舷炮.*散布圈.*左键开炮.*右键或 Esc.*自动开火.*G 发动舰技.*冲撞.*掩护.*集火.*分路/s);
 assert.match(sailing,/张侧帆.*横风.*9 秒.*24%.*调帆过风.*51°.*前帆.*9 秒.*鲸钩.*F.*打捞.*G.*9 秒.*翻倍.*驮鲸.*8 秒.*115 米/s);
 assert.match(battle,/Q 开炮.*G 发动舰技.*Shift \+ E.*单选.*看见.*拦截.*护卫.*旗号.*让开.*链弹.*原弹种.*通用原造.*集火.*分路/s);
});

test('首航和日常航行 · 首捞后进港再入队，纸位不随动，帆角与帆量分开',()=>{
 const start=handbook({},'start'),plot=handbook({},'plot'),sail=handbook({},'sailing');
 assert.match(start,/F 用自己的船捞.*第一次进港.*梅芙.*舰队指令.*编队.*战斗.*航行.*回旗.*C 落旗.*旗舰直接捞.*按旧单保向/s);
 assert.match(plot,/Shift \+ 左键.*纸位不会跟船移动.*擦除/s);
 assert.doesNotMatch(sail+plot+start,/黄圈|推算点|船位误差|推算处/);
 assert.match(sail,/各船都能打捞.*选鲸钩.*开始打捞再按 G.*后帆角.*松两格/s);
 assert.match(handbook({},'helm'),/上弧拖动.*滚轮换挡.*拖轮心.*拖外圈/s);
 assert.match(handbook({},'collect'),/两趟.*分轴舵机.*双胀蒸汽机.*三趟.*三座不同.*旧机可以装回/s);
});
