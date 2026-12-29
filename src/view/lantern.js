import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {LIFT} from '../game/observer.js';

export const slit=x=>.776*smooth((.117-Math.abs(x-LIFT.x))/.037);
export function crystalWell(k,lift){
 const {L,A,B,H,paint,pale,trim,light,deck,section,b,dark,near,mid,gold,glow,rim}=k;
 const X=L*LIFT.x;
 const half=L*.173,r=.083*L,h=.087*L;
 const at=(u,f)=>[X+half*(2*u-1),H+.036*L,f*r];
 for(const f of sides){
  const trench=(u,t)=>{
   const x=LIFT.x+(2*u-1)*.121;
   const r=deck(x,f*slit(x));
   return [r[0],lerp(r[1]+.083*A,1.013,t),r[2]];
  };
  surface(b,38,9,trench,(u,t)=>blend(paint,dark,.31+.64*t),IRON);
  surface(b,32,6,(u,t)=>{
   const [x,y,z]=trench(u,1);return [x,y,z*t];
  },dark,IRON);
  for(const z of [0,.32,.92])welt(b,36,u=>trench(u,z),.177*A,gold,GOLD,6);
  if(mid)for(let i=1;i<6;i++)lantern(b,add(trench(i/6,.272),[0,0,-.141*A*f]),.216*A,gold,glow,near);
  const foot=(u,t)=>{
   const x=lerp(LIFT.x-.163,LIFT.x+.163,u);
   return mix(deck(x,.877*f),at(u,f),t);
  };
  surface(b,27,7,foot,(u,t)=>blend(paint,trim,.223+.457*t),LACQUER,{stamp:FOLIO.wave});
  for(const v of [.117,.794,1])welt(b,26,u=>foot(u,v),.131*A,gold,GOLD,6);
  for(let i=0;i<9;i++){
   const u=(i+.5)/9,q=foot(u,.478);
   porthole(b,q,f,.247*A,gold,i%2?glow:0x236473,near);
  }
  const pivot=at(.5,f);
  k.joint(k,pivot,{...lift,role:'lid',f},q=>{
   const grate=q.b;
   const silk=(t,u,o=0)=>{
    const a=u*PI*.5;
    const raise=.106+.894*Math.pow(wave(t),.783);
    return [half*(t*2-1),h*Math.sin(a)*raise+o*Math.sin(a),f*((r+o)*Math.cos(a)-r)];
   };
   surface(grate,near?41:24,mid?16:8,silk,(u,t)=>blend(paint,0x0d6991,.05+wave(u)*.72*wave(t)),LACQUER,{stamp:FOLIO.feather});
   const pane=(u,t)=>silk(.094+.812*u,.14+.706*t,.119*A*wave(u));
   surface(grate,36,14,pane,(u,t)=>blend(0x17335f,0x106b92,.433+.197*wave(t)),SMOKED);
   for(const t of [.041,.233,.818]){
    welt(grate,32,u=>silk(u,t,.039*A),.091*A,gold,GOLD,6);
   }
   const brim=(u,t)=>silk(u,t*.179,.081*A);
   surface(grate,31,9,brim,(u,t)=>blend(trim,paint,t),LACQUER,{stamp:FOLIO.lashed});
   const ridge=(u,t)=>silk(u,.827+.173*t,.097*A);
   surface(grate,31,9,ridge,(u,t)=>blend(0xa62d21,paint,1-wave(t)),LACQUER,{stamp:FOLIO.branch});
   for(const t of [0,1])welt(grate,37,u=>ridge(u,t),.084*A,gold,GOLD,6);
   const frames=mid?8:5;
   for(let j=0;j<=frames;j++){
    const line=t=>silk(j/frames,t,.054*A);
    welt(grate,17,line,.129*A,gold,GOLD,7);
    const axle=line(.02);
    grate.tube(add(axle,[-.49*A,0,0]),add(axle,[.49*A,0,0]),.29*A,gold,GOLD,8);
    if(j%2===1&&mid)lantern(grate,line(.17),.191*A,gold,glow,near);
   }
   for(const t of [0,1]){
    surface(grate,16,5,(u,v)=>mix([half*(2*t-1),0,-r*f],silk(t,u),v),trim,LACQUER);
   }
  });
  const tongue=add(deck(.489,0,1.371*A),[.063*L,0,0]);
  const back=deck(-.421,.899*f,.036*L);
  const base=deck(.239,.936*f,.654*A);
  const fillet=[base,deck(.308,f,.061*L),deck(.422,f,.068*L),tongue];
  const line=[base,rim(.336,f),rim(.487,f),tongue];
  const beak=(u,t)=>add(mix(bezier(line,u),bezier(fillet,u),t),[0,0,A*f*.41*wave(u)*wave(t)]);
  surface(b,27,9,beak,(u,t)=>blend(trim,paint,.346+.481*wave(t)),LACQUER,{stamp:FOLIO.feather});
  const strip=(u,t)=>add(beak(.166+.77*u,.433+.407*u+(t-.5)*.422*wave(u)),[0,0,A*.071*f]);
  surface(b,26,6,strip,(u,t)=>blend(pale,trim,.214+.213*wave(u)),IVORY,{stamp:FOLIO.branch});
  for(const p of [fillet,line])blade(b,p,.181*A,gold,GOLD,24,6,.1*A);
   const rise=(u,t)=>{
   const x=lerp(-.428,.491,u);
   const taper=smooth(u/.228)*smooth((1-u)/.216);
   const top=deck(x,f*.984,L*(.023+.049*(1-wave(u))+.006*wave(3*u))*taper);
   return add(mix(section(x,f,.987),top,t),[0,0,f*A*(.131+.497*wave(t)*taper)]);
  };
  surface(b,39,9,rise,(u,t)=>blend(paint,trim,.821*t),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,41,u=>rise(u,t),.131*A,gold,GOLD,6);
  const lip=u=>rise(.176+.689*u,1);
  if(mid)deckRail(b,lip,.621*L,gold,trim,near,.612*A,23);
  for(const a of [.1,.9])lantern(b,add(lip(a),[0,1.118*A,0]),.29*A,gold,glow,near);
  for(let i=2;i<14;i++){
   const u=(i+.42)/16;
   const p=rise(u,.511);
   porthole(b,p,f,.293*A,gold,i%5===0?glow:dark,near);
  }
  const aft=[deck(-.202,.972*f),deck(-.241,.984*f,.038*L),add(back,[.017*L,.04*L,.191*B*f]),back];
  const heel=[aft[0],deck(-.342,.939*f),back];
  surface(b,27,9,(u,t)=>mix(bezier(heel,u),bezier(aft,u),t),paint,LACQUER,{stamp:FOLIO.wave});
  for(const p of [aft,heel])blade(b,p,.196*A,gold,GOLD,21,7,.098*A);
 }
 for(const t of [0,1]){
  const lip=u=>mix(at(t,-1),at(t,1),u);
  surface(b,21,7,(u,v)=>add(lip(u),[0,(v-1)*.039*L,0]),paint,LACQUER,{stamp:FOLIO.wings});
  welt(b,16,lip,.117*A,gold,GOLD,6);
 }
}
