import {installBench} from './sextantBench/stand.js';
import {board,helmTrim} from './joinery.js';
import {furnish} from './deckInteriors.js';
import {freightDeck} from './freightDeck.js';
import {shipWheel} from './helmCraft.js';
import {fitWorkingTimber} from './workingFinish.js';
import {Forge,WOOD,PLANK,GOLD,IRON,GLASS,CORD,CLOTH} from './forge.js';
import {lerp} from '../math.js';

// Front of the upper landing, length of stair, lower deck, wheel offset,
// clear breadth, lane centre and wheel setback. Hull-local metres.
const layout={
 kite:   [-17.25,5.86,6.72,4.34,2.08,4.16,3.82,-.374,.048],
 freight:[-15.7,5.15,7.39,2.22,3.22,4.66,3.72,-.359,.054],
 winch:  [-14.92,5.76,6.55,2.26,2.16,3.99,3.15,-.368,.059],
 swift:  [-8.65,3.01,5.77,1.49,2.12,3.29,2.88,-.299,.063]
};
const oak=0x7e4926,cedar=0xb87943,iron=0x263638,linen=0xe6cf9a;
const eyeHeight=1.63;
function dimensions(k){
 const {type,L,deck}=k;
 const [front,run,low,z,width,lane,back,station,height]=layout[type];
 const top=deck(station)[1]+height*L*1.24+.16;
 const x=front-back,end=front+run,start=end+({swift:.92,freight:1.06}[type]??2.36),rear=x-1.37;
 return {front,run,low,z,width,lane,top,x,end,start,rear};
}
export function prepareFreight(k){
 const dims=dimensions(k);
 k.lower=freightDeck(k.b,k,dims);
 if(!k.lod)helmTrim(k.b,dims);
}
export function installStarterDeck(model,k){
 const {type,L,deck,gold,paint,trim,lod,lower}=k;
 const {front,run,low,z,width,lane,top,x,end,start,rear}=dimensions(k);
 const iris=type==='kite',passage=iris?2.64:lane;
 const left=z-width/2,right=z+width/2,outer=iris?right:lane+.68,inner=iris?passage-.64:left;
 const small=type==='swift',cargo=type==='freight',tow=type==='winch';
 const b=new Forge('watch-'+type,lod,true),fine=lod===0,mid=lod<2;
 // Keep both end faces. Small belaying pins and rope railings do not
 // need the same silhouette budget as the shaft beside the wheel.
 const line=(p,q,r,c=gold,m=GOLD)=>b.tube(p,q,r,c,m,fine?(r<.05?5:6):4);
 const box=(x,y,z,w,h,d,c=oak,m=WOOD)=>b.box(x,y,z,w,h,d,c,m);
 const level=(x0,x1,z0,z1,y)=>box((x0+x1)/2,y-.1,(z0+z1)/2,x1-x0,.2,z1-z0,cedar,PLANK);
 // Deck planking and knees bear directly on the old roundhouse roof and
 // on the hull alongside it. No walking surface goes inside the old cabin.
 level(rear,front,inner,outer,top);
 // Carry the whole bolted foot on planks, including the offset winch mount.
 const landing=start+(cargo?.42:tow?.98:.67);
 level(end,landing,lane-.68,outer,low);
 for(const u of [rear+.26,front-.23,end+.26,start+.13]){
  const high=u<front?top:low;
  const foot=deck(u/L,.88);
  for(const v of u<front?[inner+.12,outer-.17]:[lane-.49,lane+.48]){
   const base=deck(u/L)[1]-.45;
   const heel=Math.min(v,Math.abs(foot[2]));
   // House the tenon within the 20 cm platform slab.
   const head=high-.118;
   box(u,(base+head)/2,heel,.18,head-base,.18,paint);
   if(u<front)line([u,base+.2,Math.max(.2,heel-.82)],[u,high-.24,v],.114,oak,WOOD);
   else if(heel<v)line([u,base,heel],[u,high-.16,v],.1,oak,WOOD);
  }
  if(u<front)box(u,top-.26,(Math.min(inner,Math.abs(foot[2]))+outer)/2,.23,.19,outer-Math.min(inner,Math.abs(foot[2])),trim);
 }
 const rise=top-low,n=Math.ceil(rise/.205),step=run/n;
 for(let i=0;i<n;i++){
  const y=top-rise*(i+.5)/n,u=front+step*(i+.5);
  if(fine)board(b,u,y,lane,step+.026,.122,1.32,i%2?oak:cedar,.014);
  else box(u,y-.061,lane,step+.026,.122,1.32,i%2?oak:cedar,PLANK);
 }
 for(const side of [-1,1]){
  const v=lane+side*.605;
  line([front,top-.18,v],[end,low-.18,v],.116,oak,WOOD);
  b.tube([front,top+.95,v],[end,low+.95,v],.052,oak,WOOD,fine?12:5);
  for(let i=0;i<=4;i++){
   const u=lerp(front,end,i/4),y=lerp(top,low,i/4);
   b.tube([u,y-.19,v],[u,y+.95,v],.044,iron,IRON,fine?8:5,.044,false);
   if(mid)b.tube([u,y-.2,v],[u,deck(u/L)[1]-.23,v],.084,paint,WOOD,6,.084,false);
  }
 }
 function rail(a,d,count,first=0,last=count){
  const at=(i,h)=>[lerp(a[0],d[0],i/count),a[1]+h,lerp(a[2],d[2],i/count)];
  for(let i=first;i<=last;i++)b.tube(at(i,-.036),at(i,.94),.039,gold,GOLD,fine?7:5,.039,false);
  line(at(0,.94),at(count,.94),.058,oak,WOOD);
  if(mid)line(at(0,.49),at(count,.49),.032,linen,CORD);
 }
 const edge=iris?inner:outer;
 // Share the corner posts. Both handrails end on the stair axis.
 rail([rear,top,edge],[front,top,iris?edge:lane+.605],4,0,iris?4:3);
 rail([rear,top,iris?left:right],[rear,top,edge],1,0,0);
 rail([end,low,lane+.605],[landing,low,outer],2,1);
 rail([front,top,iris?inner:right],[front,top,lane-.605],1,iris?1:0,0);
 if(iris)rail([front,top,lane+.605],[front,top,outer],1,1);
 // Side doorway beside the helmsman. Four different silhouettes: a
 // messenger's open rail, canvas shade, enclosed cargo booth, towing arch.
 const roof=cargo?2.66:tow?2.47:2.32,wall=cargo?1.08:tow?.88:.72;
 const nose=front-(iris?1.44:.07),midX=(nose+rear)/2,len=nose-rear;
 const room=(u,y,v,w,h,d,c,m)=>box(u,top+y,v,w,h,d,c,m);
 room(nose,wall/2,z,.13,wall,width,paint);
 room(nose,wall,z,.21,.085,width+.08,gold,GOLD);
 // The mast and sails can hide the bow telltale from the raised afterdeck.
 // Lash a second, much shorter thread to the forward sill, clear of the
 // wheel, glazing, and the route from the side door.
 if(fine&&model.userData.flags.some(flag=>flag.telltale)){
  const side=iris?-1:1,loc=z+side*(cargo?.77:.57);
  const pin=h=>[nose,top+h,loc];
  b.tube(pin(wall-.036),pin(1.487),.021,oak,WOOD,6,.013);
  for(const h of [wall+.064,1.45])b.tube(pin(h-.013),pin(h+.013),.024,linen,CORD,6);
  model.userData.flags.push({p:pin(1.45),len:.417,wide:.073,cut:0,fork:false,
   c:0xb74828,plain:true,telltale:true,station:'pilot'});
 }
 room(rear,wall/2,z,.13,wall,width,paint);
 room(midX,wall/2,iris?right:left,len,wall,.12,paint);
 room((nose+x+.79)/2,wall/2,iris?left:right,nose-x-.79,wall,.13,paint);
 for(const v of [left,right]){
  for(const u of [rear,nose,x+.79]){
   if(small&&u!==nose)continue;
   room(u,(small?1.2:roof)/2,v,.11,small?1.2:roof,.11,trim);
  }
  if(!small)room(midX,roof-.08,v,len,.13,.16,gold,GOLD);
  if((cargo||tow)&&v===left)room(midX,wall,v,len,.086,.18,oak);
 }
 if(cargo){
  room(midX,roof,z,len+.3,.19,width+.31,trim);
  room(rear,1.73,z,.14,1.74,width,paint);
  for(const v of [left+.37,right-.37])room(nose,1.8,v,.077,1.48,.069,gold,GOLD);
 }else if(!small){
  const length=tow?1.96:len+.19;
  for(const f of [-1,1]){
   const edge=u=>[u,top+roof,z+f*(width/2+.09)],peak=u=>[u,top+roof+.32,z];
   b.quad(edge(rear),peak(rear),peak(rear+length),edge(rear+length),tow?trim:linen,tow?WOOD:CLOTH);
   line(edge(rear+length),peak(rear+length),.057,oak,WOOD);
  }
 }else{
  for(const f of [-1,1])line([nose,top+1.2,z+f*width/2],[nose-.74,top+wall,z+f*width/2],.056);
 }
 if(!small){
  room(nose,roof-.07,z,.12,.14,width,trim);
  room(nose,wall+.083,z,.048,.093,width,0x72adb1,GLASS);
 }
 // Lintels sit above the passage; trim stays outside the open sight lines.
 if(mid){
  for(const f of [-1,1]){
   const v=z+f*width*.5;
   if(!small){
    line([nose,top+roof-.44,v],[nose-.39,top+roof-.08,v],.061,oak,WOOD);
    if(cargo)line([nose,top+roof-.49,v],[nose,top+roof-.12,v-f*.46],.065,oak,WOOD);
   }
   if(tow){
    const foot=[nose-.26,top+wall+.04,z+f*.73];
    line(foot,[foot[0],foot[1]+.31,foot[2]],.068,iron,IRON);
    line([foot[0],foot[1]+.26,foot[2]-.132],[foot[0],foot[1]+.26,foot[2]+.132],.046);
   }
   if(iris)line([rear,top+roof,v],[nose,top+roof,v],.046,linen,CORD);
  }
  for(const v of [left+.18,right-.18]){
   room(nose-.085,wall*.46,v,.065,wall*.89,.108,trim);
   room(nose-.12,wall*.66,v,.023,.055,.076,gold,GOLD);
  }
  if(fine)for(let i=0;i<4;i++)room(nose-.071,.12+i*.148,z,.018,.022,width-.28,oak);
 }
 furnish(b,k,x,top,z,width,nose,rear);
 const wheelX=x+.86,hub=tow?.91:.975;
 room(wheelX+.16,.52,z,.25,1.05,.26,paint);
 line([wheelX-.11,top+hub,z],[wheelX+.39,top+hub,z],.085,iron,IRON);
 const drum=new Forge('helm',lod,true),r=tow?.466:small?.342:.408;
 shipWheel(drum,k,r);
 if(model.userData.working){
  fitWorkingTimber(b);
  fitWorkingTimber(drum,'windlass');
 }
 const material=model.userData.main.material,shell=b.mesh(material),wheel=drum.mesh(material);
 shell.name='艉楼舵位';wheel.name='舵轮';wheel.position.set(wheelX,top+hub,z);
 shell.add(wheel);model.add(shell);
 // Only the detailed ship gets a moving magnetic needle. The red half
 // points along local +X before applying the heading of the flagship.
 let needle;
 if(fine){
  const card=new Forge('needle',lod,true);
  for(const sign of [-1,1]){
   const col=sign>0?0xbb3224:0x1f3640;
   const end=[sign*.146,0,0],heel=[0,0,sign*.021],peak=[sign*.034,.01,0],side=[0,0,-sign*.021];
   card.quad(heel,end,side,peak,col,WOOD);
  }
  card.cyl(0,.006,0,.017,.02,0x956039,IRON,12);
  needle=card.mesh(material,false);needle.name='指北针';
  needle.position.set(x+1.51,top+1.123,z+(iris?-.61:.61));shell.add(needle);
 }
 const zones=[];
 const zone=(x0,x1,z0,z1,y0,y1=y0)=>zones.push({x0,x1,z0,z1,y0,y1,axis:'x'});
 zone(end,start+.08,lane-.36,lane+.36,low);
 zone(front,end,lane-.36,lane+.36,top,low);
 zone(rear+.42,iris?front-.29:front,passage-.34,passage+.34,top);
 if(iris){zone(front-1.06,front-.28,passage-.32,lane+.36,top);zone(front-.66,front,lane-.36,lane+.36,top)}
 zone(x-.69,x+.41,Math.min(z,passage),Math.max(z,passage),top);
 zone(x-.84,x+.36,left+.35,right-.34,top);
 if(cargo){
  zone(x-.62,x+1.95,z+1.02,right-.30,top);
  zone(x-.32,x+1.89,left+.62,z-.69,top);
  zones.push(...lower.zones);
 }
 const eye=[x,top+eyeHeight,z];
 const route=[[start,low+eyeHeight,lane],[end,low+eyeHeight,lane],[front,top+eyeHeight,lane],[x,top+eyeHeight,passage],eye];
 if(iris)route.splice(3,0,[front-.52,top+eyeHeight,lane],[front-.52,top+eyeHeight,passage]);
 model.userData.helmSeat={eye,forward:[1,0,0],up:[0,1,0],shell,
  walk:{start:route[0],route,yaw:Math.PI,eyeHeight,zones,radius:1.28,wheel,needle}};
 const tools=lower?.tools??[];
 tools.push(installBench(model,k,{start,lane,low}));
 model.userData.helmSeat.walk.tools=tools;
}
