import {ENVELOPE} from './shipSurface.js';
import { PI,TAU,clamp,lerp,smooth } from '../math.js';
import { AIR_SLOTS,cradle,apiary } from '../game/flightDeck.js';
import {Forge,add,sub,mix,unit,shade,blend,GOLD,IRON,WOOD,LAMP,GLASS,IVORY,LACQUER,CORD,SAIL,CABIN,VELLUM,SMOKED,BIOLUM} from './forge.js';
import {surface,bezier,path,vec,night,bone,sun} from './sculpt.js';
import {blade,thread,band,welt} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {sides,wave} from './yard.js';

const gold=0xe4a348,coal=0x261835,red=0xd3231b,pearl=0xffeed2;
export function park(k){
 const {s,moving,v}=k;
 for(let i=0;i<AIR_SLOTS[s.frame];i++){
  const {p,l,tilt}=cradle(s,i);
  k.joint(k,p,{type:'park',i,tilt,s},q=>{
   aircraft(q.b,s.frame,l,v.team||0,k.C,k.near,k.mid);
   if(s.frame==='hive'){
    const rotor=new Forge('rotor',q.lod);
    gyre(rotor,l,q.mid);
    q.moving(rotor,[.063*l,l*apiary.axle,0],{type:'rotor'});
   }
   if(s.frame==='gull'){
    const prop=new Forge('prop',q.lod);
    propeller(prop,l);
    q.moving(prop,[l*.473,.015*l,0],{type:'turn',axis:'x',speed:10.11});
   }
  });
 }
}
export function propeller(b,l){
 for(let j=0;j<3;j++){
  const a=TAU*j/3,at=(u,t,o=0)=>[l*o,l*(u*Math.cos(a)-t*Math.sin(a)),l*(u*Math.sin(a)+t*Math.cos(a))];
  const end=at(.162,.016);
  blade(b,[at(.013,0),at(.074,-.011,-.016),at(.131,0),end],l*.0143,0x613622,WOOD,9,6,l*.011);
  b.tube(at(.143,.012),end,l*.0117,gold,GOLD,7);
 }
}
export function aircraft(b,type,l,team=0,C={},near=true,mid=true){
 if(type==='roost'){airship(b,l,team,C,near,mid);return}
 if(type==='hive'){bumblebee(b,l,team,C,near,mid);return}
 const rescue=type==='gull';
 const flame=team?0xad1c38:rescue?0xff9627:red;
 const dark=team?0x422452:0x14264c;
 const sky=team?0xff6b38:0x50d9eb;
 const point=(x,y,z)=>[x*l,y*l,z*l];
 // Wooden ribs wrap a tapered monocoque. Its float shoe or suspension pad
 // always sits directly on the corresponding mark on the parent vessel.
 const body=(u,t)=>{
  const a=TAU*t;
  const r=wave(u)**.626*(.339+u*1.122);
  const center=point(u-.5,(.017+.037*Math.sin(u*PI*1.48))*(1-u),0);
  return add(center,point(0,r*(rescue?.093:.066)*Math.cos(a),r*.069*Math.sin(a)));
 };
 surface(b,near?27:mid?17:10,mid?12:7,body,(u,t)=>blend(flame,dark,.776*smooth((t-.184)*3.77)*smooth((.817-t)*3.77)),LACQUER,
  {wrapV:true,stamp:near?FOLIO.branch:0});
 for(const x of [.287,.831,.911])welt(b,mid?13:8,t=>body(x,t),l*.0056,gold,GOLD,5);
 b.oval(...point(.109,.086,0),l*.137,l*.056,l*.053,team?0xa41727:0x124954,SMOKED,11,6);
 if(mid)for(const x of [.063,.135])b.arc(point(x,.087,0),point(0,.054,0),point(0,0,.051),-.27,PI+.27,l*.0054,gold,GOLD,11);
 for(const f of sides){
  const wing=(u,t)=>{
   const start=point(lerp(.273,-.117,t),.011,f*.039);
   const tip=rescue?point(lerp(.176,.033,t),.071,f*.558):
    point(lerp(-.384,-.414,t),.118,f*.639);
   const bend=rescue?point(lerp(.241,-.083,t),.044,f*.416):point(lerp(.091,-.214,t),.066,f*.331);
   return add(bezier([start,bend,tip],u),[0,l*wave(t)*(.022+.017*wave(u))*(1-.64*u),0]);
  };
  surface(b,mid?17:9,mid?9:5,wing,(u,t)=>blend(flame,rescue?pearl:dark,smooth((t-.437)*2.176)*.854),VELLUM,
    {stamp:near?FOLIO.branch:0});
  for(const t of [0,1])welt(b,mid?17:9,u=>wing(u,t),l*.0068,gold,GOLD,5);
  if(mid)for(let j=0;j<5;j++)welt(b,8,t=>wing(j/5+.023*wave(t),t),l*.0038,pearl,VELLUM,4);
  b.oval(...wing(.99,.284),l*.019,l*.011,l*.011,sky,LAMP,7,4);
  const tail=(t,v)=>{
   const p=point(lerp(-.484,-.249,t),.026,0);
   const q=point(lerp(-.519,-.408,t),rescue?.057:.177,f*(rescue?.248:.172));
   return add(mix(p,q,v),[0,l*.014*wave(t),0]);
  };
  surface(b,mid?11:4,5,tail,(t,u)=>blend(dark,flame,u),LACQUER);
  welt(b,mid?9:4,t=>tail(1,t),.007*l,gold,GOLD,5);
  if(rescue){
   const upper=(u,t)=>add(wing(u,t),[-.054*l,l*(.13-.014*u),0]);
   surface(b,mid?17:9,mid?8:4,upper,(u,t)=>blend(flame,red,.087+.191*wave(u)),VELLUM,{stamp:near?FOLIO.ginkgo:0});
   for(const v of [0,1])welt(b,mid?17:9,t=>upper(t,v),l*.0048,gold,GOLD,5);
   for(const u of [.292,.861]){
    for(const t of [.098,.928])b.line(wing(u,t),upper(u,t),l*.0061,coal,IRON);
    if(mid)b.line(wing(u,.991),upper(u,.036),l*.0036,gold,GOLD);
   }
   const float=point(.003,-.135,.19*f);
   for(const t of [-.137,.151]){
    const p=point(t,-.13,.19*f);
    b.tube(point(t,.01,0),p,l*.011,dark,IRON,6);
    b.tube(point(t,.024,.203*f),p,l*.008,gold,GOLD,6);
   }
   b.oval(...float,l*.36,l*.048,l*.044,red,LACQUER,13,7);
   const cap=point(.101,-.113,.19*f);
   b.oval(...cap,l*.281,l*.024,l*.046,bone,IVORY,12,5);
  }
 }
 if(rescue){
  const rudder=(u,t)=>mix(point(lerp(-.486,-.261,u),.024,0),point(lerp(-.509,-.411,u),.21+.062*wave(u),0),t);
  surface(b,11,6,rudder,red,LACQUER,{stamp:FOLIO.ginkgo});
  welt(b,11,t=>rudder(t,1),l*.007,gold,GOLD,5);
  b.tube(point(.393,.016,0),point(.469,.016,0),.074*l,dark,IRON,12,.064*l);
  b.oval(...point(.48,.014,0),l*.059,l*.042,l*.044,gold,GOLD,9,6);

 }
}


function airship(b,l,team,C,near,mid){
 const p=(x,y,z)=>[x*l,y*l,z*l];
 const flag=team?0x891730:C.flag||0xae1438;
 const ruby=blend(flag,0xea163b,.73),indigo=0x220f39;
 const balloon=(u,t,off=0)=>{
  const phi=t*TAU,r=wave(u)**.616*(1.052-.173*u)*(.187+.007*Math.cos(11*phi))+off;
  return p(u-.5,r*Math.cos(phi),.89*r*Math.sin(phi));
 };
 const n=near?37:mid?27:17,m=near?49:mid?31:17;
 surface(b,n,m,balloon,(u,t)=>{
  const light=.5+.5*Math.cos(t*TAU);
  const fraction=clamp(.112+.823*light+.223*wave(u)-.721*(u<.212?1:0));
  return shade(blend(indigo,ruby,fraction),.73+.286*wave(u)+.134*Math.cos(11*TAU*t));
 },ENVELOPE,{wrapV:true,stamp:C.motif||FOLIO.branch,remap:(u,t)=>[u,1-Math.abs(2*t-1)]});
 for(let i=0;i<11;i++){
  const rib=t=>balloon(t,i/11+.036*wave(t),.0036);
  welt(b,n,rib,t=>l*(.0017+.0023*wave(t)),gold,GOLD,5);
  if(mid)for(let j=0;j<3;j++)welt(b,12,t=>balloon(.179+.236*j+.171*t+.044*wave(t),(i+t)/11+.036*wave(.168+.247*j)+.022*wave(t),.0049),.0023*l,gold,GOLD,4);
 }
 for(const u of [.163,.201,.842,.926])welt(b,m,t=>balloon(u,t,.0014),l*.0061,gold,GOLD,6);
 b.tube(p(.457,0,0),p(.573,0,0),.047*l,gold,GOLD,9,.001*l);
 const keel=p(.048,-.171,0);
 b.oval(...keel,l*.243,l*.052,l*.076,indigo,LACQUER,mid?19:9,8);
 for(const f of sides){
  const rail=u=>p((u-.5)*.362+.056,-.19,.069*f*wave(u)**.634);
  welt(b,21,rail,.0078*l,gold,GOLD,5);
  if(mid)for(let j=1;j<12;j++)b.oval(...rail(j/12),.01*l,.013*l,.009*l,sun,LAMP,6,4);
  const rudder=(u,t)=>bezier([balloon(.079+.249*t,.251*f),
   p(-.447+.178*t,.029+.069*t,f*(.139+.059*t)),
   p(-.431+.116*t,.056+.104*t,f*(.244+.031*t)),
   p(-.641+.059*t,.087+.011*t,f*(.293-.012*t))],u);
  surface(b,mid?17:9,8,rudder,(u,t)=>blend(ruby,indigo,.741*wave(u)*t),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,mid?18:10,v=>rudder(v,t),v=>l*(.008-.006*v),gold,GOLD,5);
  const gate=t=>p(-.253-t*.296,.061+.196*t,f*.044*wave(t));
  const rud=(u,t)=>mix(balloon(.082+.267*u,.064*f),gate(u),t);
  surface(b,mid?12:7,8,rud,(u,t)=>blend(indigo,ruby,t),LACQUER,{stamp:FOLIO.branch});
  if(mid){
   welt(b,17,t=>rud(t,1),.0057*l,gold,GOLD,5);
   welt(b,18,t=>rud(1,t),.0059*l,gold,GOLD,5);
  }
  const prop=p(-.374,-.143,.094*f);
  b.oval(...prop,l*.123,l*.034,l*.044,indigo,IRON,12,6);
  b.tube(p(-.286,-.078,.057*f),prop,l*.019,gold,GOLD,6);
  b.arc(p(-.461,-.146,.109*f),p(0,.053,0),p(0,0,.053),0,TAU,.005*l,gold,GOLD,16);
 }
}


export function gyre(b,l,mid){
 const radius=l*apiary.radius;
 b.oval(0,0,0,radius*.112,.024*l,radius*.122,gold,GOLD,8,5);
 for(let j=0;j<4;j++){
  const a=TAU*j/4;
  const axis=[Math.cos(a),0,Math.sin(a)],bend=[-axis[2],.11,axis[0]];
  const p=(s,t)=>add(vec(axis,radius*(.057+.943*s)),bend,radius*(-.09*Math.pow(s,3)+(t-.5)*(.067+.139*wave(s)**.653)));
  surface(b,mid?9:6,3,p,(u,v)=>blend(0x522010,pearl,.297+.273*wave(u)),VELLUM);
  for(const v of [0,1])welt(b,7,u=>p(u,v),l*.0041,gold,GOLD,4);
 }
}
function bumblebee(b,l,team,C,near,mid){
 const c=team?0xc41e17:0x96522b,base=team?0x4e1628:0x160e21;
 const glow=team?0xfe5522:0x72f8e6;
 const at=(x,y,z)=>[x*l,y*l,z*l];
 const p=(s,t)=>{
  const a=TAU*t;
  const r=wave(s)**.641*(.437+.784*s);
  return at(s-.5,.062*(1-s)**2+.194*r*Math.cos(a),.207*r*Math.sin(a));
 };
 surface(b,near?23:mid?12:8,mid?12:6,p,(s,t)=>blend(c,base,.361+.296*Math.cos(44*s)),LACQUER,{wrapV:true});
 const glass=(s,t)=>{
  const r=p(.649+.327*s,(t-.5)*.609);
  return add(r,at(.013,.019*wave(s),.011*Math.sin(TAU*(t-.5))));
 };
 surface(b,15,mid?14:7,glass,(s,t)=>blend(0x601d1a,0xffbd56,.629+.234*wave(t)),GLASS);
 for(const s of [.191,.339,.488,.611,.754,.891])welt(b,mid?14:9,t=>p(s,t),.0119*l,gold,GOLD,5);
 for(const v of [.173,.331,.5,.669,.827])welt(b,11,u=>glass(u,v),.0076*l,gold,GOLD,5);
 const joint=at(.063,apiary.axle,0);
 b.tube(at(.063,.03,0),joint,.027*l,gold,GOLD,9,.017*l);
 b.oval(...at(.063,.204,0),l*.083,l*.047,l*.079,gold,GOLD,9,6);
 const rim=t=>add(joint,at(.434*Math.cos(TAU*t),-.017,.434*Math.sin(TAU*t)));
 welt(b,mid?29:14,rim,l*.0077,gold,GOLD,5);
 for(const f of [-1,1]){
  const foot=at(.019,-apiary.depth,.112*f);
  const skid=(u,t=0)=>add(foot,at(-.309+.601*u,.074*(1-wave(u)**.461)+.013+t,0));
  welt(b,12,u=>skid(u),.0126*l,base,IRON,6);
  for(const v of [.287,.756]){
   const q=skid(v);
   b.tube(q,add(q,at(.037,.17,0)),l*.009,gold,GOLD,6);
  }
  const rail=at(.027,.0,.174*f);
  const node=at(.063,.296,.434*f);
  b.tube(rail,node,.009*l,gold,GOLD,7);
  if(mid)b.oval(...node,.018*l,.018*l,.018*l,glow,LAMP,6,4);
  const fin=(u,t)=>mix(at(-.483+.197*u,.033,0),at(-.599+.144*u,.186,.123*f),t);
  surface(b,7,4,fin,c,LACQUER);
  for(const x of [0,1])welt(b,5,t=>fin(x,t),.0074*l,gold,GOLD,5);
  if(near)for(let i=0;i<6;i++)welt(b,7,t=>add(skid(.181+i*.137),at(-.016,.027*wave(t),-f*(.223*t))),.0036*l,0xe7bc76,WOOD,4);
 }
}
