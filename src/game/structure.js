import {viewBank} from './battery.js';
import {organicArch} from './biometry.js';
import {loft} from './lofts.js';
import {ADMIRALTY,stations} from './stations.js';
import { clamp,lerp,PI } from '../math.js';

// The workshop, the gun simulation and the ship renderer share longitudinal stations.
// A mount is measured from the keel centre. Port is negative lateral, starboard positive.
export const ORGANICS=['dawn','leviathan','ray','nautilus','crab','garden','choir','diver','hive','revel'];
export const FLYING=['osprey','gull','roost','lantern','cyclone'];
export const CLASSIC=ADMIRALTY;
export const frameOf=type=>ORGANICS.includes(type)?'living':CLASSIC.includes(type)?'classic':FLYING.includes(type)?'air':'alloy';
function spline(table,t){
 t=clamp(t);const f=t*(table.length-1),j=Math.floor(f),x=f-j;
 const p0=table[Math.max(j-1,0)],p1=table[j],p2=table[Math.min(j+1,table.length-1)],p3=table[Math.min(j+2,table.length-1)];
 return Math.max(.001,.5*(2*p1+(p2-p0)*x+(2*p0-5*p1+4*p2-p3)*x*x+(3*(p1-p2)+p3-p0)*x*x*x));
}
// Station profiles are gameplay data as well as modelling data. The rising rostrum
// keeps the blowholes, eyes and throat clear of the broadside galleries.
function rostrum(s){
 const L=s.length,B=s.beam,hunter=s.frame==='leviathan';
 const ht=L*(hunter?.157:.151),wide=B*(hunter?.792:.817);
 const y=hunter?[.056,.059,.073,.079,.077,.076,.077,.08,.076,.059,.071]:[.077,.051,.044,.058,.074,.076,.077,.079,.079,.091,.126];
 const f=[.071,.214,.453,.784,.933,1,.998,.965,.903,.689,.001];
 const beam=hunter?[.089,.273,.527,.868,.964,1,.97,.939,.972,.839,.001]:[.115,.243,.496,.791,.971,.998,.983,.993,.952,.788,.001];
 const center=x=>L*spline(y,x+.5);
 const breadth=(table,x)=>x<=.4?spline(table,x+.5):table[9]*Math.sqrt(Math.max(0,1-((x-.4)*10)**2));
 const factor=x=>breadth(f,x);
 const radius=x=>wide*breadth(beam,x);
 const skin=(x,a,off=0)=>{
  const ca=Math.cos(a),sa=Math.sin(a),t=Math.min(1,Math.max(0,(x-.25)*4));
  const v=ht*factor(x)*(1-.36*t*Math.max(ca,0));
  return [x*L,center(x)+(v+off)*ca,(radius(x)+off)*sa*(1-.051*Math.max(0,-ca))];
 };
 const port=(row,i,bore)=>{
  const x=lerp(-.193,.237,i/(s.guns/s.rows-1||1)),p=skin(x,1.192+row*.318,L/84*1.13);
  return {x:p[0],y:p[1],row,lateral:p[2]+bore};
 };
 return {ht,wide,center,factor,radius,back:x=>skin(x,0)[1],skin,port,inset:L*.611/90};
}
export function marineFrame(s){
 if(s.frame==='dawn'||s.frame==='leviathan')return rostrum(s);
 const frame=organicArch(s,spline);
 if(!frame)throw new Error('未定义共生舰 '+s.frame);
 return frame;
}
export const ferrule=(s)=>s.length/84*(s.barrel===1?4.1:s.barrel===2?1.93:2.84);
export function gunMounts(s){
 const count=s.guns/s.rows,frame=frameOf(s.frame);
 const design=frame==='living'?marineFrame(s):frame==='classic'?stations(s):loft(s);
 const out=[],bore=ferrule(s);
 for(let row=0;row<s.rows;row++)for(let i=0;i<count;i++){
  const g=design.port(row,i,bore);
  if(frame==='living')g.throw=bore-(design.inset??.547*s.length/65);
  else if(frame!=='classic')g.throw=g.barrel*.728;
  out.push(g);
 }
 return out;
}
export function sideKit(k,f){
 if(f<0||!k.s.starboard)return k;
 const s=viewBank(k.s,f);
 const guns=gunMounts(s);
 return {...k,s,guns,outfit:{...k.outfit,battery:s.barrel,mounts:guns}};
}
export function muzzle(mount,deployment=0){
 return mount.lateral+(mount.extension||0)*deployment;
}
// This is the only public contract a custom skin needs. Attachment families can add a
// treatment without influencing weapon layout, collision, economy or save compatibility.
export const LIVERIES=[
 {id:0,name:'原厂',unlock:0,hue:0,fin:1},
 {id:1,name:'极昼',unlock:4,hue:0x84fff2,fin:1.07},
 {id:2,name:'赤霞',unlock:9,hue:0xff9059,fin:1.16},
 {id:3,name:'星海',unlock:16,hue:0xc58cff,fin:1.24},
 {id:4,name:'黎明',unlock:26,hue:0xffdd71,fin:1.31},
 {id:5,name:'青瓷',unlock:36,hue:0x9bfed9,fin:1.39},
 {id:6,name:'鲸落星庭',unlock:48,hue:0xf3d6ff,fin:1.47}
];
export function sockets(v,s){
 const [battery=0,drive=0,armor=0,rig=0]=v.fit||[];
 const livery=LIVERIES[v.skin]||LIVERIES[0];
 return {frame:frameOf(s.frame),battery,drive,armor,rig,livery,paint:v.paint,mounts:gunMounts(s)};
}
