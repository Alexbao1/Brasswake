// Two printed sights, two independently adjusted rulers, one pencil.
// Only the host's mark callback can write to a voyage.
import {clamp,esc} from '../math.js';
import {bounds,berths} from '../game/archipelago.js';
import {dialTime,solarDay} from '../game/almanac.js';
import {drawMap} from './seaChart.js';
import {paperPixel,plotSpace,zoomSheet} from './paperScale.js';
import {impressions,inside,newArc,strokeDistance,inFrame} from './arcRule.js';

const W=1440,H=810,chart=[24,85,960,660],mapScale=5/3;
const cardX=1006,cardY=i=>85+i*266;
const inks=['#ffca68','#62f6e9'],dark='#071d2a',paper='#e6e9de',gold='#f3ce8f',muted='#acc8cc';
const signs=['°','′','″'],names=['度','分','秒'];
const sessions=new WeakMap();

// A single set of faceplate dimensions drives the ink and the native
// controls. CSS scales both as one object, including on letterboxed screens.
const knobs=[
 ['close','返回海图',1230,18,186,48],['prev','上一张印片',400,19,46,46],
 ['next','下一张印片',599,19,46,46],['out','缩小',24,755,46,42],
 ['in','放大',78,755,46,42],['all','全图',134,755,93,42],
 ['clear','本片重新布线',1240,755,176,42]
];
for(let i=0;i<2;i++){
 const x=cardX,y=cardY(i),row=(i?'第二':'第一')+'条线';
 knobs.push(['rail'+i,row+'，左右拖动调角',x+13,y+104,384,67]);
 for(let j=0;j<3;j++){
  const u=x+16+j*128,key=i+''+j;
  knobs.push(['minus'+key,row+'减一'+names[j],u,y+183,32,50],
   ['digit'+key,row+names[j],u+32,y+183,58,50],
   ['plus'+key,row+'加一'+names[j],u+90,y+183,32,50]);
 }
}
const place=(x,y,w,h)=>'left:'+100*x/W+'%;top:'+100*y/H+'%;width:'+100*w/W+'%;height:'+100*h/H+'%';
function control([id,name,x,y,w,h]){
 const attr='data-star="'+id+'" aria-label="'+name+'" style="'+place(x,y,w,h)+'"';
 if(id.startsWith('digit'))return '<input '+attr+' type="text" inputmode="numeric" maxlength="2" autocomplete="off" spellcheck="false">';
 return '<button type="button" '+attr+(id.startsWith('rail')?' role="slider"':'')+'></button>';
}

export function starBoard(n,readOnly=false){
 const last=impressions(n).at(-1);
 const rows=last?.pair.map(q=>esc(q.name)).join('、')||'暂无双角印片';
 return `<div id="crossDesk" class="navCurtain solid" role="dialog" aria-modal="true" aria-label="烬镜 · 双角交会" data-readonly="${!!readOnly}" tabindex="-1">
 <section class="starPanel">
  <canvas id="crossFace" width="2880" height="1620" aria-hidden="true">烬镜 · 双角交会</canvas>
  <canvas id="crossSheet" width="1600" height="1100" style="${place(...chart)}" aria-label="交会海图，滚轮缩放，拖动平移${readOnly?'，只读':'，左键落笔'}" tabindex="0"></canvas>
  ${knobs.map(control).join('')}
  <output class="starSpeech" aria-live="polite">${rows}</output>
 </section></div>`;
}

function text(g,x,y,s,size=20,c=paper,align='left',family='"Microsoft YaHei"',weight=500){
 g.font=weight+' '+size+'px '+family;g.textAlign=align;g.textBaseline='middle';
 g.fillStyle=c;g.fillText(s,x,y);
}
function slab(g,x,y,w,h,fill,edge){
 g.fillStyle=fill;g.fillRect(x,y,w,h);
 if(edge){g.lineWidth=1;g.strokeStyle=edge;g.strokeRect(x+.5,y+.5,w-1,h-1)}
}
function stroke(g,x,y,a,b,c,w=1){
 g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
}
function disk(g,x,y,r,c,fill=false){
 g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.lineWidth=1.5;
 if(fill){g.fillStyle=c;g.fill()}else{g.strokeStyle=c;g.stroke()}
}
function bodySeal(g,x,y,key,c){
 g.save();g.translate(x,y);
 disk(g,0,0,23,c);
 if(key==='moon'){
  g.beginPath();g.arc(0,0,15,-1.29,1.29,true);g.bezierCurveTo(-8,9,-8,-9,4,-14);
  g.fillStyle=c;g.fill();
 }else if(key==='sun'){
  disk(g,0,0,9,c,true);
  for(let i=0;i<12;i++){g.rotate(Math.PI/6);stroke(g,0,12,0,i%3?16:19,c,2)}
 }else{
  for(let i=0;i<8;i++){
   g.rotate(Math.PI/4);g.fillStyle=c;g.beginPath();
   g.moveTo(-4,0);g.lineTo(0,i%2?19:11);g.lineTo(4,0);g.fill();
  }
 }
 g.restore();
}
function frameButton(g,id,caption,enabled=true){
 const [,,x,y,w,h]=knobs.find(q=>q[0]===id);
 g.save();if(!enabled)g.globalAlpha=.32;
 slab(g,x,y,w,h,'#153644','#467079');
 text(g,x+w*.5,y+h*.5,caption,caption.length===1?28:19,id==='close'?gold:paper,'center');
 g.restore();
}
function heading(g,plate,index,total,left,readOnly){
 const fill=g.createLinearGradient(0,0,W,H);
 fill.addColorStop(0,'#143a49');fill.addColorStop(.54,'#081e2c');fill.addColorStop(1,'#102e3a');
 slab(g,0,0,W,H,fill,'#af9361');
 stroke(g,24,76,1416,76,'#967d56');
 disk(g,56,42,25,gold);disk(g,56,42,20,'#789599');
 stroke(g,35,55,77,28,inks[0],2);stroke(g,45,19,68,64,inks[1],2);
 disk(g,56,42,4,gold,true);
 text(g,100,42,'烬镜',34,gold,'left','STZhongsong,SimSun',700);
 stroke(g,190,28,190,57,'#917851');
 text(g,211,43,'双角交会',27,paper,'left','STZhongsong,SimSun',700);
 frameButton(g,'close','返回海图   M');
 frameButton(g,'prev','‹',index>0);frameButton(g,'next','›',index<total-1);
 text(g,522,42,total?'印片  '+(index+1)+' / '+total:'暂无印片',21,paper,'center');
 if(plate){
  const clock=dialTime({clock:(7.5+(plate.t%solarDay)*24/solarDay)%24});
  text(g,674,43,(index===total-1?'最新':'旧片')+(plate.combat?' · 战时':''),19,gold);
  text(g,812,43,'观测  '+clock,20,muted);
 }
 if(readOnly)text(g,1192,42,'只读试量',20,gold,'right');
 else{
  text(g,1008,43,'余片',19,muted);
  for(let i=0;i<3;i++){
   const x=1072+i*39;
   slab(g,x,28,27,29,i<left?'#a76933':'#091923',i<left?gold:'#507077');
   if(i<left){stroke(g,x+4,48,x+16,32,gold,2);stroke(g,x+9,52,x+23,34,gold)}
  }
 }
 slab(g,22,83,964,664,'#051a25','#a38c5d');
}
function tickLabel(s){
 return Math.floor(s/3600)+'°'+String(Math.floor(s/60)%60).padStart(2,'0')+'′';
}
function drawArc(g,arc,row,i,read){
 const ink=inks[i],x=cardX,y=cardY(i);
 slab(g,x,y,410,250,'#0c2533','#385d66');
 const slip=g.createLinearGradient(x,0,x+410,0);
 slip.addColorStop(0,i?'#bddecf':'#edd4a1');slip.addColorStop(1,i?'#9bc8c0':'#d9b579');
 slab(g,x+1,y+1,408,68,slip);
 bodySeal(g,x+38,y+35,row.body,dark);
 text(g,x+76,y+36,row.name,25,dark,'left','STZhongsong,SimSun',700);
 text(g,x+170,y+36,'读数',17,'#36433e');
 text(g,x+391,y+35,read(row.alt),29,dark,'right','Georgia,serif',700);
 const cy=y+92;
 g.setLineDash(i?[9,5]:[]);stroke(g,x+18,cy,x+65,cy,ink,3);g.setLineDash([]);
 text(g,x+79,cy,'位置线',18,ink);
 const hint=arc.fault||(arc.sec===null?'拖动刻尺，或直接填数':'尺上滚轮微调 1″');
 text(g,x+393,cy,hint,17,arc.fault?'#ffad8e':muted,'right');
 const a=x+23,b=x+387,mid=y+134,range=arc.hi-arc.lo;
 const X=sec=>a+(b-a)*(sec-arc.lo)/range;
 slab(g,a-7,mid-22,b-a+14,56,'#081c29','#345459');
 let step=60;
 while(range/step>100)step*=2;
 while(range/step<20&&step>5)step/=2;
 stroke(g,a,mid,b,mid,'#719298');
 for(let t=arc.lo;t<arc.hi+.01;t+=step){
  const big=t%600===0;
  stroke(g,X(t),mid,X(t),mid-(big?16:t%300===0?12:6),big?ink:'#9bb8b9',big?1.8:1);
 }
 for(const [t,align] of [[arc.lo,'left'],[300*Math.round((arc.lo+arc.hi)/600),'center'],[arc.hi,'right']])
  text(g,X(t),mid+17,tickLabel(t),16,muted,align,'Consolas,monospace');
 if(arc.sec!==null){
  const u=clamp(X(arc.sec),a,b);
  stroke(g,u,mid-21,u,mid+3,ink,2.6);
  g.beginPath();g.moveTo(u-7,mid-21);g.lineTo(u+7,mid-21);g.lineTo(u,mid-13);g.fillStyle=ink;g.fill();
 }
 for(let j=0;j<3;j++){
  const u=x+16+j*128;
  slab(g,u,y+183,122,50,'#193d4b','#4f757c');
  slab(g,u+32,y+184,58,48,'#071c28');
  text(g,u+16,y+208,'−',22,ink,'center');
  text(g,u+106,y+208,'+',22,ink,'center');
  const value=arc.digits[j];
  text(g,u+61,y+209,(value?value.padStart(2,'0'):'--')+signs[j],24,value?paper:muted,'center','Consolas,monospace',600);
 }
}

function notice(arcs,readonly,warning,offscreen){
 if(!arcs.length)return ['暂无双角印片','用烬镜把同一时刻的两次观测','印在一张片上，再来交会。'];
 if(warning==='落点超出图边')return [warning,'请点在海图边框内。','按「全图」可找回整张海图。'];
 if(warning)return [warning,'先返回海图，再选一次印片。','本次没有落笔。'];
 const wrong=arcs.find(a=>a.fault);
 if(wrong)return ['检查刻度',wrong.fault,'可拖动相应的尺重新布线。'];
 const pending=arcs.filter(a=>!a.lines.length).length;
 if(pending)return [pending===2?'按读数布两条线':'再布一条线','看印片上的度、分、秒。','把下方三格调到相同的读数。'];
 if(offscreen)return ['位置线移出了画面','按「全图」找回两条线。',readonly?'只读试量，不落笔。':'左键仍会按点击处落笔。'];
 if(readonly)return ['只读试量','可以缩放海图、改线、翻片。','退出只读后再落笔。'];
 return ['点下两线交点','放大后左键落笔，返回海图。','纸位按落笔处记，偏差也保留。'];
}
function drawFace(canvas,book,view,rule,readonly,warning){
 const g=canvas.getContext('2d'),{plate,arcs,paper:sheet}=view;
 const index=book.indexOf(plate);
 g.save();g.scale(canvas.width/W,canvas.height/H);
 heading(g,plate,index,book.length,view.left,readonly);
 if(plate)arcs.forEach((a,i)=>drawArc(g,a,plate.pair[i],i,rule.read));
 else for(let i=0;i<2;i++){
  const y=cardY(i);slab(g,cardX,y,410,250,'#0b2431','#3b555c');
  bodySeal(g,cardX+205,y+94,i?'star':'sun',muted);
  text(g,cardX+205,y+158,'待印入第'+(i?'二':'一')+'个天体',21,muted,'center');
 }
 const [title,a,b]=notice(arcs,readonly,warning,view.offscreen);
 const y=617;
 slab(g,cardX,y,410,128,'#112f3a','#486972');
 const ready=arcs.length===2&&arcs.every(arc=>arc.lines.length);
 text(g,cardX+20,y+30,title,23,warning?'#ffae86':gold,'left','"Microsoft YaHei"',700);
 text(g,cardX+20,y+70,a,18,paper);text(g,cardX+20,y+98,b,18,muted);
 if(ready&&!readonly&&!warning&&!view.offscreen){
  stroke(g,cardX+330,y+43,cardX+381,y+16,inks[0],2.5);
  g.setLineDash([6,4]);stroke(g,cardX+346,y+7,cardX+369,y+53,inks[1],2.5);g.setLineDash([]);
 }
 frameButton(g,'out','−',sheet.level>0);frameButton(g,'in','+',sheet.level<3);
 frameButton(g,'all','全图');frameButton(g,'clear','本片重新布线',!!plate);
 text(g,251,777,'滚轮缩放　·　拖图平移　·　拖线改角',18,muted);
 text(g,984,777,readonly?'只读，不落笔':ready?'左键落笔':'先调右侧两把尺',19,ready?gold:muted,'right');
 text(g,cardX,777,'翻片与重画不耗片',18,muted);
 g.restore();
 return [title,a,b].join(' ');
}

// Only published ink is passed to drawMap. Never forward the live log,
// sighting list, manually estimated origin, active order or discovery mask.
function atlas(base,paper){
 base._paper=paper;
 const gazette={cruise:{plotByHand:true},at:-1,visited:[]};
 drawMap(base,gazette,null,true,false,{visible:[berths[0]],echoes:[]});
}
function drawLines(canvas,base,view,dx=0,dy=0){
 const ctx=canvas.getContext('2d'),{at}=plotSpace(canvas),{width:w,height:h}=canvas;
 ctx.save();
 slab(ctx,0,0,w,h,'#082534');
 ctx.drawImage(base,dx,dy);
 slab(ctx,0,0,w,h,'#04192839');
 ctx.lineCap='round';ctx.lineJoin='round';
 view.arcs.forEach(({lines},i)=>{
  if(!lines.length)return;
  ctx.beginPath();
  for(const path of lines)path.forEach((p,k)=>{
   const [x,y]=at(p);
   if(!k)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  });
  ctx.strokeStyle='#031725c9';ctx.lineWidth=8;ctx.stroke();
  if(i){
   ctx.lineWidth=1.9;ctx.strokeStyle='#90fff6aa';ctx.stroke();ctx.setLineDash([21,13]);
  }
  ctx.lineWidth=3.7;ctx.strokeStyle=inks[i];ctx.stroke();ctx.setLineDash([]);
 });
 ctx.restore();
}

// Drafts survive reopening this instrument, keyed by the actual plate
// and the lifetime of its book. Read-only trials have a separate drawer.
function openDraft(holder,plate,rule,readonly){
 const fresh=()=>({plate,arcs:plate?[newArc(rule,plate,0),newArc(rule,plate,1)]:[],
  paper:{level:0,readOnly:true}});
 if(!plate)return fresh();
 let book=sessions.get(holder);
 if(!book||book.rule!==rule){
  book={rule,practice:new WeakMap(),draw:new WeakMap()};
  sessions.set(holder,book);
 }
 const drawer=readonly?book.practice:book.draw;
 if(!drawer.has(plate))drawer.set(plate,fresh());
 return drawer.get(plate);
}

function world(canvas,[u,v]){
 const {x,y,k}=plotSpace(canvas);
 return {x:(u-x)/k,z:(v-y)/k};
}
const clampCenter=(x,z,level)=>({
 level,readOnly:true,panned:true,
 x:clamp(x,bounds.left,bounds.right),z:clamp(z,bounds.top,bounds.bottom)
});

const mounted=new WeakMap();

export function mountStarBoard(root,n,rule,options={}){
 const desk=root.querySelector('#crossDesk');
 if(!desk)return ()=>{};
 mounted.get(desk)?.();
 const sheet=desk.querySelector('#crossSheet'),face=desk.querySelector('#crossFace');
 const speech=desk.querySelector('output');
 const buttons=Object.fromEntries(knobs.map(([k])=>[k,desk.querySelector('[data-star="'+k+'"]')]));
 const base=desk.ownerDocument.createElement('canvas');
 base.width=sheet.width;base.height=sheet.height;
 const readonly=!!options.readOnly||desk.dataset.readonly==='true';
 const holder=n?.ember,book=impressions(n);
 const events=[];
 const listen=(type,fn,opts)=>{
  desk.addEventListener(type,fn,opts);
  events.push(()=>desk.removeEventListener(type,fn,opts));
 };
 let view,warning='',gesture=null,dead=false,frame=null;
 // A mouse can send many positions between two presentations. Apply the
 // last one to the paper, keeping the original grip as the reference.
 function cancelFrame(){
  if(frame!=null)globalThis.cancelAnimationFrame?.(frame);
  frame=null;
 }
 const ready=()=>view.arcs.length===2&&view.arcs.every(a=>a.lines.length);
 function paint(){
  view.left=holder?.left??0;
  const {x,y,k}=plotSpace(sheet);
  const visible={left:-x/k,right:(sheet.width-x)/k,top:-y/k,bottom:(sheet.height-y)/k};
  view.offscreen=ready()&&view.arcs.some(a=>!inFrame(a,visible));
  const note=drawFace(face,book,view,rule,readonly,warning);
  const index=book.indexOf(view.plate);
  buttons.prev.disabled=index<=0;buttons.next.disabled=index>=book.length-1;
  buttons.in.disabled=view.paper.level>=3;buttons.out.disabled=view.paper.level<=0;
  buttons.clear.disabled=!view.plate;
  for(let i=0;i<2;i++){
   const row=view.arcs[i],rail=buttons['rail'+i];
   rail.disabled=!row;
   if(row){
    rail.setAttribute('aria-valuemin',row.lo);
    rail.setAttribute('aria-valuemax',row.hi);
    rail.setAttribute('aria-valuenow',clamp(row.sec??row.lo,row.lo,row.hi));
    rail.setAttribute('aria-valuetext',row.sec==null?'未布线':rule.read(row.sec/3600));
   }
   for(let j=0;j<3;j++){
    const k=i+''+j,field=buttons['digit'+k];
    buttons['plus'+k].disabled=buttons['minus'+k].disabled=field.disabled=!row;
    const value=row?.digits[j]??'';
    if(field.value!==value)field.value=value;
    field.setAttribute('aria-invalid',!!row?.fault);
   }
  }
  const labels=view.plate?.pair.map(q=>q.name+' '+rule.read(q.alt)).join('，')??'';
  const statement=labels+'。'+note+(readonly?' 只读。':'');
  if(speech.textContent!==statement)speech.textContent=statement;
  sheet.style.cursor=ready()&&!readonly?'crosshair':'grab';
 }
 function draw(rebuild=false){
  cancelFrame();
  sheet._paper=view.paper;
  if(rebuild)atlas(base,view.paper);
  drawLines(sheet,base,view);
  paint();
 }
 function show(index){
  warning='';
  view=openDraft(holder,book[index],rule,readonly);
  draw(true);
 }
 function zoom(order,pixel=[sheet.width/2,sheet.height/2]){
  const level=zoomSheet(view.paper.level,order);
  if(!level)view.paper={level:0,readOnly:true};
  else{
   if(level===view.paper.level)return;
   const p=world(sheet,pixel);
   const {k}=plotSpace({width:sheet.width,height:sheet.height,_paper:{level}});
   view.paper=clampCenter(p.x-(pixel[0]-sheet.width/2)/k,p.z-(pixel[1]-sheet.height/2)/k,level);
  }
  warning='';draw(true);
 }
 function placePoint(pixel){
  if(readonly||!ready())return;
  const point=world(sheet,pixel);
  if(!inside(point)){warning='落点超出图边';paint();return}
  if(holder!==n?.ember||!holder.prints?.includes(view.plate)){
   warning='印片已换，请重新开图';paint();return;
  }
  // A bad estimate is a legitimate entry. No nearest line, shore, buoy,
  // grid intersection or previous pencil mark may change this point.
  if(warning){warning='';paint()}
  if(options.mark?.(point,view.plate)===false&&!dead){warning='未能落笔';paint()}
 }
 function adjust(key,ticks){
  const i=Number(key.at(-2)),j=Number(key.at(-1));
  if(view.arcs[i]){view.arcs[i].turn(j,ticks);warning='';draw()}
 }
 const id=e=>e.target?.dataset?.star??'';
 const stop=e=>{e.stopPropagation();e.preventDefault()};
 listen('click',e=>{
  e.stopPropagation();
  const key=id(e);
  if(!key||e.target.disabled||gesture)return;
  const index=book.indexOf(view.plate);
  if(key==='close'){options.close?.();return}
  if(key==='prev'||key==='next'){show(index+(key==='next'?1:-1));desk.focus({preventScroll:true});return}
  if(key==='clear'){
   view.arcs=[0,1].map(i=>newArc(rule,view.plate,i));warning='';draw();return;
  }
  if(['in','out','all'].includes(key)){zoom(key);if(e.target.disabled)desk.focus({preventScroll:true});return}
  if(key.startsWith('minus')||key.startsWith('plus'))adjust(key,key.startsWith('plus')?1:-1);
 });
 listen('focusin',e=>{if(id(e).startsWith('digit'))e.target.select()});
 listen('input',e=>{
  e.stopPropagation();
  const k=id(e);
  if(!k.startsWith('digit')||e.target.disabled)return;
  const i=Number(k.at(-2)),j=Number(k.at(-1)),value=e.target.value;
  const arc=view.arcs[i];arc.input(j,value);
  warning='';draw();
  if(j<2&&/^\d\d$/.test(value)&&+value<=(j===0?90:59))buttons['digit'+i+(j+1)].focus();
 });
 listen('keydown',e=>{
  e.stopPropagation();
  const key=id(e),code=e.code;
  if(code==='Escape'||code==='KeyM'){
   e.preventDefault();if(!e.repeat)options.close?.();return;
  }
  if(gesture){e.preventDefault();return}
  if(code==='Tab'){
   const order=[sheet,...Object.values(buttons).filter(b=>!b.disabled)];
   const i=order.indexOf(e.target);
   order[i<0?0:(i+(e.shiftKey?-1:1)+order.length)%order.length].focus();
   e.preventDefault();return;
  }
  const digit=key.startsWith('digit'),rail=key.startsWith('rail');
  if(((digit||rail)&&['ArrowDown','ArrowUp','PageDown','PageUp'].includes(code))||
      (rail&&(code==='ArrowLeft'||code==='ArrowRight'))){
   e.preventDefault();
   const step=(code.endsWith('Up')||code==='ArrowRight'?1:-1)*(code.startsWith('Page')?60:1);
   adjust(rail?key.at(-1)+'2':key,step);return;
  }
  if(digit){
   if(code==='Enter'||code==='NumpadEnter'){e.preventDefault();sheet.focus()}
   return;
  }
  if(code==='Equal'||code==='NumpadAdd'||code==='Minus'||code==='NumpadSubtract'||code==='Digit0'){
   e.preventDefault();zoom(code==='Digit0'?'all':code==='Equal'||code==='NumpadAdd'?'in':'out');
  }
 });
 listen('keyup',e=>e.stopPropagation());
 listen('contextmenu',stop);
 listen('wheel',e=>{
  stop(e);if(gesture||!e.deltaY)return;
  const key=id(e),ticks=e.deltaY<0?1:-1;
  if(e.target===sheet)zoom(ticks>0?'in':'out',paperPixel(sheet,e));
  if(key.startsWith('digit')||key.startsWith('plus')||key.startsWith('minus'))adjust(key,ticks);
  if(key.startsWith('rail'))adjust(key.at(-1)+'2',ticks);
 },{passive:false});

 function slide(e){
  const {node,i}=gesture;
  const box=node.getBoundingClientRect();
  // Ten design pixels of grip extend past either end of the printed scale.
  view.arcs[i].slide(((e.clientX-box.left)/box.width*384-10)/364);
  warning='';draw();
 }
 function down(e){
  e.stopPropagation();
  if(gesture||e.isPrimary===false)return;
  if(id(e).startsWith('digit')&&e.button===0&&!e.target.disabled){
   e.preventDefault();e.target.focus({preventScroll:true});e.target.select();return;
  }
  if(e.target===sheet&&(e.button===0||e.button===2)){
   e.preventDefault();sheet.focus({preventScroll:true});
   const start=paperPixel(sheet,e),pos=plotSpace(sheet);
   const center=world(sheet,[sheet.width/2,sheet.height/2]);
   const point=world(sheet,start);
   const arc=e.button===0&&!e.shiftKey&&inside(point)?view.arcs.find(a=>strokeDistance(a,pos.at,start)<7*mapScale):null;
   gesture={pointer:e.pointerId,node:sheet,start,center,k:pos.k,arc,point,button:e.button,moved:false};
  }else if(id(e).startsWith('rail')&&!e.target.disabled&&e.button===0){
   e.preventDefault();e.target.focus({preventScroll:true});
   gesture={pointer:e.pointerId,node:e.target,i:Number(id(e).at(-1)),
    lastX:e.clientX,lastY:e.clientY};slide(e);
  }else{
   if(!id(e)){e.preventDefault();desk.focus({preventScroll:true})}
   return;
  }
  if(e.isTrusted)gesture.node.setPointerCapture?.(e.pointerId);
 }
 function move(e){
  const a=gesture;
  if(!a||a.pointer!==e.pointerId)return;
  if(e.clientX===a.lastX&&e.clientY===a.lastY)return;
  a.lastX=e.clientX;a.lastY=e.clientY;
  if(a.node!==sheet){slide(e);return}
  const pixel=paperPixel(sheet,e),dx=pixel[0]-a.start[0],dy=pixel[1]-a.start[1];
  if(!a.moved&&Math.hypot(dx,dy)<4*mapScale)return;
  a.moved=true;warning='';
  if(a.arc){
   a.grab??=a.arc.sec-a.arc.pull(a.point);
   const p=world(sheet,pixel);
   if(inside(p)){a.arc.set(a.arc.pull(p)+a.grab);draw()}
  }else{
   const q=clampCenter(a.center.x-dx/a.k,a.center.z-dy/a.k,view.paper.level);
   view.paper=sheet._paper=q;
   sheet.style.cursor='grabbing';
   drawLines(sheet,base,view,(a.center.x-q.x)*a.k,(a.center.z-q.z)*a.k);
  }
 }
 function drag(e){
  e.stopPropagation();
  const a=gesture;
  if(!a||a.pointer!==e.pointerId)return;
  if(!globalThis.requestAnimationFrame){move(e);return}
  if(a.node===sheet&&!a.moved){
   const p=paperPixel(sheet,e);
   a.moved=Math.hypot(p[0]-a.start[0],p[1]-a.start[1])>=4*mapScale;
  }
  a.latest=e;
  if(frame==null)frame=requestAnimationFrame(()=>{
   frame=null;if(!dead&&gesture===a)move(a.latest);
  });
 }
 function end(e,cancel=false){
  e.stopPropagation();
  const a=gesture;
  if(!a||a.pointer!==e.pointerId)return;
  cancelFrame();
  if(!cancel)move(e);
  gesture=null;
  if(a.node.hasPointerCapture?.(a.pointer))a.node.releasePointerCapture(a.pointer);
  if(a.node!==sheet)return;
  if(a.moved&&!a.arc)draw(true);
  if(a.moved||cancel||a.button!==0)return;
  placePoint(paperPixel(sheet,e));
 }
 listen('pointerdown',down);listen('pointermove',drag);listen('pointerup',e=>end(e));
 listen('pointercancel',e=>end(e,true));listen('lostpointercapture',e=>end(e,true));

 function dispose(){
  if(dead)return;
  dead=true;cancelFrame();
  for(const remove of events)remove();
  if(gesture?.node.hasPointerCapture?.(gesture.pointer))gesture.node.releasePointerCapture(gesture.pointer);
  gesture=null;mounted.delete(desk);
  base._relief=null;base.width=base.height=1;
 }
 mounted.set(desk,dispose);
 show(book.length-1);
 desk.focus({preventScroll:true});
 return dispose;
}
