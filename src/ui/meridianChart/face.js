// Controls and ink share a responsive coordinate system. The native
// hit boxes are positioned from the same rectangles used for engraving.
import {clamp,axisTool,readEntry,tools} from './paper.js';
import {navy,blue,rust,ivory,box,dot,line,shape,label,sans} from './ink.js';

export const keys={
 close:['断瓷海','M'],book:['烬镜簿','L'],glass:['观测','R'],legacy:['详图'],
 pin:['落点','1'],lat:['横线','2'],mer:['纵线','3'],rule:['量向','4'],del:['橡皮','5'],undo:['撤销','Ctrl+Z'],
 in:['放大','+'],out:['缩小','−'],fit:['八港','Home'],local:['航段','0'],steer:['保向'],
 west:['西'],east:['东'],deg:['度'],min:['分'],sec:['秒'],less:['减一角秒','['],more:['加一角秒',']'],
 apply:['落线','Enter'],fresh:['新线'],cancel:['收尺','Esc']
};
export const fields=['deg','min','sec'];
const captions={pin:'落点',lat:'横线',mer:'纵线',rule:'量向',close:'断瓷海',book:'烬镜簿',glass:'观测  R',legacy:'详图',
 west:'西',east:'东',less:'−',more:'＋',apply:'落线',fresh:'新线',steer:'保向',cancel:'收尺'};
const symbols=new Set(['pin','lat','mer','rule','del','undo','in','out','fit','local','close','book','glass','legacy','steer']);
function glyph(c,key,x,y){
 const path=coords=>{
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)i?c.lineTo(coords[i],coords[i+1]):c.moveTo(coords[i],coords[i+1]);
  c.stroke();
 };
 c.save();c.translate(x,y);c.lineWidth=1.6;c.lineCap='round';c.lineJoin='round';
 const ink=c.strokeStyle;
 switch(key){
  case 'close':path([4,-7,-3,0,4,7]);break;
  case 'book':
   path([-9,-7,-3,-7,0,-5,3,-7,9,-7,9,6,3,6,0,8,-3,6,-9,6,-9,-7]);
   path([0,-5,0,8]);path([3,-3,6,-3]);path([3,0,6,0]);break;
  case 'legacy':
   path([-9,-6,-3,-8,3,-6,9,-8,9,6,3,8,-3,6,-9,8,-9,-6]);path([-3,-8,-3,6]);path([3,-6,3,8]);break;
  case 'glass':
   dot(c,-2,-2,6.5,null,ink,1.6);path([3,3,8,8]);path([-4,-2,0,-2]);path([-2,-4,-2,0]);break;
  case 'pin':dot(c,0,0,6.7,null,ink,1.7);dot(c,0,0,1.5,ink);break;
  case 'lat':
   path([-8,0,9,0]);path([-7,-8,-7,8]);path([-7,-5,-3,-5]);path([-7,5,-3,5]);
   path([0,-8,0,-5]);path([0,5,0,8]);break;
  case 'mer':
   path([-8,-7,8,-7]);path([-5,-7,-5,-4]);path([5,-7,5,-4]);
   c.setLineDash([2,3]);path([0,-7,0,9]);break;
  case 'rule':
   path([-9,4,4,-9,9,-4,-4,9,-9,4]);path([-5,0,-3,2]);path([-2,-3,-1,-2]);path([1,-6,3,-4]);break;
  case 'del':
   path([-9,2,2,-9,9,-2,-1,8,-4,8,-9,2]);path([-5,-2,2,5]);path([-4,8,9,8]);break;
  case 'undo':
   path([-4,-7,-9,-2,-4,3]);c.beginPath();c.moveTo(-9,-2);c.lineTo(1,-2);c.quadraticCurveTo(8,-2,8,6);c.stroke();break;
  case 'in':path([0,-7,0,7]);path([-7,0,7,0]);break;
  case 'out':path([-7,0,7,0]);break;
  case 'fit':
   for(let i=0;i<4;i++){path([-8,-2,-8,-8,-2,-8]);c.rotate(Math.PI/2)}break;
  case 'local':
   dot(c,-6,4,2.7,null,ink,1.6);dot(c,6,-4,2.7,null,ink,1.6);path([-4,2.6,4,-2.6]);break;
  case 'steer':shape(c,[[-7,-2],[8,-8],[2,7],[-1,0]],null,ink,1.6);path([-1,0,8,-8]);break;
 }
 c.restore();
}

export function layout(view,page,ui){
 const scale=clamp(Math.min(view.w/1200,view.h/710),.82,1.22);
 const w=view.w/scale,h=view.h/scale;
 const groups=[],items=[],decor=[];
 const add=(id,x,y,w,h,mode={})=>{
  const area={id,x,y,w,h,...mode};
  items.push(area);return area;
 };
 const group=(x,y,w,h)=>groups.push({x,y,w,h});
 if(!ui.clean){
  const left=page.tool==='lat'?32:24,top=page.tool==='mer'?32:22;
  group(left,top,118,44);add('close',left+2,top+2,114,40);
  let x=left+130;
  const pages=[['book',100],['glass',100],['legacy',85]].filter(([id])=>ui.allowed.has(id));
  if(pages.length){
   const width=pages.reduce((n,[,w])=>n+w,0)+8;
   group(x,top,width,44);x+=4;
   for(const [key,width] of pages){add(key,x,top+3,width,38);x+=width}
   x+=16;
  }
  if(ui.readOnly)decor.push({text:'战时试画',x:x+4,y:top+23,ink:rust});
  const bottom=h-22,side=w-75;
  group(side,bottom-176,50,176);
  ['in','out','local','fit'].forEach((key,i)=>add(key,side+4,bottom-172+42*i,42,42,
   {disabled:key==='in'?view.k>=view.max:key==='out'?view.k<=view.min:false}));
  const width=422;
  x=(w-width)/2;group(x,bottom-50,width,50);x+=5;
  for(const id of tools){
   if(id==='del')x+=6;
   const width=id==='del'?43:80;
   add(id,x,bottom-45,width,40,{active:page.tool===id});
   x+=width;
  }
  add('undo',x,bottom-45,43,40,{disabled:!page.history.length&&!page.temp});
  if(axisTool(page.tool)){
   const mer=page.tool==='mer',y=bottom-111;
   const entry=readEntry(page.tool,page.form);
   const edit=!!page.selected;
   const width=mer?538:446;
   x=(w-width)/2;
   group(x,y,width,52);
   if(mer){
    decor.push({text:'环差',x:x+13,y:y+26,ink:rust});x+=52;
    add('west',x+5,y+6,37,40,{active:page.form.side<0,accent:rust});
    add('east',x+42,y+6,37,40,{active:page.form.side>0,accent:rust});
    x+=68;
   }else{
    decor.push({text:'星高',x:x+14,y:y+26,ink:blue});x+=28;
   }
   x+=26;
   for(const id of fields){
    const width=id==='sec'?63:38;
    add(id,x,y+8,width,36);x+=width;
    decor.push({text:id==='deg'?'°':id==='min'?'′':'″',x:x+3,y:y+24,unit:true});
    x+=18;
   }
   add('less',x,y+6,34,40,{disabled:entry.v==null});x+=34;
   add('more',x,y+6,34,40,{disabled:entry.v==null});x+=38;
   add('apply',x,y+6,62,40,{active:true,disabled:entry.v==null||(edit&&!page.form.dirty),text:edit?'改线':'落线'});x+=65;
   add('fresh',x,y+6,55,40);
   if(!ui.warning&&entry.error)decor.push({text:entry.error,x:w/2,y:y-19,align:'center',ink:rust});
  }
  if(page.tool==='rule'){
   if(page.temp){
    group(w/2-40,bottom-104,80,44);
    add('cancel',w/2-37,bottom-101,74,38);
   }else if(page.selected?.kind==='rule'&&ui.allowed.has('steer')&&
     (page.selected.p.x!==page.selected.q.x||page.selected.p.z!==page.selected.q.z)){
    group(w/2-53,bottom-104,106,44);
    add('steer',w/2-50,bottom-101,100,38,{active:true});
   }
  }
 }
 const avoid=groups.map(b=>({x:b.x*scale-4,y:b.y*scale-4,w:b.w*scale+8,h:b.h*scale+8}));
 avoid.push({x:view.w-94,y:0,w:96,h:118},{x:0,y:view.h-(view.w<920?140:74),w:212,h:70});
 return {scale,groups,items,decor,avoid,w,h};
}

export function drawFace(c,panel,page,ui){
 const {groups,items,decor,scale,w,h}=panel;
 c.save();c.scale(scale,scale);
 for(const {x,y,w,h} of groups){
  c.shadowColor='#57381429';c.shadowBlur=12;c.shadowOffsetY=3;
  box(c,x,y,w,h,'#faf5e7f7','#bca785',8);
  c.shadowColor='transparent';c.shadowBlur=c.shadowOffsetY=0;
 }
 for(const {text,x,y,unit,ink,align} of decor)
  label(c,text,x,y,unit?22:16,ink||navy,align||'left',unit?0:3);
 for(const button of items){
  const {x,y,w,h,id,disabled,active}=button;
  const u=x+w/2,v=y+h/2,entry=fields.indexOf(id);
  c.save();
  if(entry!==-1){
   const val=page.form.digits[entry];
   box(c,x,y,w,h,'#fffaf0','#ccbc9b',4);
   label(c,val||'—',u,v,17,val?navy:'#a5987e','center',0,600,sans);
  }else{
   if(disabled)c.globalAlpha=.35;
   if(id==='del')line(c,x-3,y+7,x-3,y+h-7,'#b7a88788');
   if(id==='local')line(c,x+4,y-1,x+w-4,y-1,'#b7a88788');
   if(active)box(c,x,y,w,h,button.accent||navy,null,5);
   c.strokeStyle=active?ivory:navy;
   const caption=button.text||captions[id];
   const icon=symbols.has(id);
   if(icon)glyph(c,id,caption?x+18:u,v);
   if(caption)label(c,caption,u+(icon?11:0),v+1,id==='close'?19:16,active?ivory:navy);
  }
  c.restore();
 }
 if(!ui.clean&&ui.warning)label(c,ui.warning,w/2,h-167,17,rust,'center',4);
 c.restore();
}
