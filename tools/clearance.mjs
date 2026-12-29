import {foldingBlocks,valvesClosed} from '../src/game/biometry.js';
import * as T from 'three';
import {TYPES,vessel,HULLS,stats,gunLayout} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {positionOf,viewBank} from '../src/game/battery.js';
import {D} from '../src/math.js';

// Cast low-angle rays from the muzzle table through the actual triangulated meshes.
// This catches a decorative part accidentally built over the battery even if an art
// review never happened to use an angle where both parts were visible.
const V=T.Vector3,mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const args=process.argv.slice(2),brief=args.includes('--brief'),lob=args.includes('--lob');
const shipTypes=args.filter(t=>TYPES.includes(t));
const lod=args.includes('--fine')?0:args.includes('--far')?2:1;
let total=0,clashes=0,inhibited=0;
const all=args.includes('--matrix'),both=args.includes('--both')||all;
const equipment=args.find(t=>/^--fit=\d{4}$/.test(t))?.slice(6);
const sweep=args.includes('--deploy')||all;
for(const fit of all?['0000','2111','2222','2333','1323']:[equipment])
for(const type of shipTypes.length?shipTypes:TYPES){
 const v=vessel(type,1);
 v.mount=Number(args.find(t=>/^--mount=\d$/.test(t))?.slice(-1)||0);
 if(fit)v.fit=fit.split('').map(Number);
 if(args.includes('--short'))v.fit[0]=2;
 if(args.includes('--cargo'))v.fit[2]=2;
 if(args.includes('--mixed'))v.starFit=(v.fit[0]+1)%4;
 const s=stats(v),guns=gunLayout(s),model=makeShip(v,mat,lod);
 const moving=model.userData.mechanics.length>0;
 const intervals=Number(args.find(t=>/^--steps=\d+$/.test(t))?.slice(8)||0);
 const states=intervals?Array.from({length:intervals+1},(_,i)=>i/intervals):sweep&&moving?(type==='ray'?[0,.032,.5,1]:[0,.5,1]):[0];
 const item={v,model,speed:0,clock:3};
 const trunnions=model.userData.mechanics.filter(m=>m.action.type==='trunnion');
 for(const state of states){
  v.deployment=state;v.effect=state>.032?1:0;v.x=0;
  if((foldingBlocks(v)||valvesClosed(v))&&!args.includes('--locked')){inhibited++;continue}
  for(const m of model.userData.mechanics)m.k=state;
  const time=state*4.49;
  const bearings=state>.5?-1:1;
  item.bearing=state*1.62*bearings;
  v.rudder=state*.174*bearings;
 const sides=both?[-1,1]:[1],rows={};
 for(const f of sides){
  const bank=viewBank(s,f);
  rows[f]={count:0,forward:0,s:bank,guns:gunLayout(bank),marks:Array.from({length:guns.length},()=>[])};
 }
 for(const r of [-1,0,1]){
  v.galleries={};
  for(const f of sides){
   const bank=rows[f].s;
   v.galleries[f===1?'star':'port']=rows[f].guns.map(g=>({yaw:-f*bank.arc*r*D,due:item.clock}));
  }
  updateMachines(item,time,0);model.updateMatrixWorld(true);
  for(const f of sides){
   const row=rows[f],a=row.s.arc*r*D;
   for(const [i,g] of row.guns.entries()){
    const p=new V(...positionOf(g,f,state,-f*a)),hits=row.marks[i];
    if(trunnions.length){
     const part=trunnions.find(x=>x.action.index===i&&x.action.side===f);
     const actual=part.mesh.localToWorld(new V(0,0,f*part.action.length));
     if(p.distanceTo(actual)>.001&&!args.includes('--locked'))throw Error([type,fit,state,r,f,i,'offset',p.distanceTo(actual),p.toArray(),actual.toArray()].join(' '));
    }
    for(const elev of all?[0,.113]:[lob?.113:0]){
    const d=new V(Math.sin(a),elev,Math.cos(a)*f).normalize();
    const ray=new T.Raycaster(p,d,.095,s.length*.381);
    const list=ray.intersectObjects(model.children).filter(({object:m})=>{
     while(m){if(!m.visible)return false;m=m.parent}
     return true;
    });
    total++;
    if(!list.length){hits.push(' ');continue}
    row.count++;clashes++;
    if(r===0)row.forward++;
    hits.push(r<0?'<':r>0?'>':'X');
    const q=list[0];
    if(!brief)console.log(type,g.row,i,r,'d',q.distance.toFixed(2),'local',...q.point.toArray().map(v=>v.toFixed(2)),'material',q.object.geometry.attributes.kind?.getX(q.face.a));
   }
   }
  }
 }
 for(const f of sides){
  const {marks,count:bad,forward}=rows[f],overview=marks.map(m=>m.join('')).join('|');
  if(bad||!brief)console.log(type,v.fit.join(''),'deployment',state,f>0?'R':'L',forward+'/'+guns.length,'straight',bad,'clipped',overview);
 }
 }
 model.traverse(m=>m.geometry?.dispose());
}
console.log(clashes,'intersections from',total,'rays ·',inhibited,'interlocked states');
if(clashes&&args.includes('--strict'))process.exitCode=1;
