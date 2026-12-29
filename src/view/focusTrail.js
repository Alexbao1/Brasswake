import * as T from 'three';
import {lerp,TAU,clamp} from '../math.js';

const white=[4.71,3.26,1.31],gold=[3.6,1.13,.16];
export function focusTrail(fx,ship,lines,time,preview=false){
 if(!ship?.optics||!ship.model.visible||!ship.solarHeat)return;
 const {mesh,action:{mount:{r,focal,throat,petals}}}=ship.optics;
 const world=(...p)=>mesh.localToWorld(new T.Vector3(...p)).toArray();
 const power=ship.solarHeat,source=world(focal,0,0),p=world(throat,0,0);
 const warm=gold.map(c=>c*power*.81);
 for(let i=0;i<petals;i++){
  const a=i*TAU/petals,f=r*(.66+.093*Math.cos(6.778*time+7.364*i));
  const from=world(f*f/(4*focal)+.389,f*Math.cos(a),f*Math.sin(a));
  lines.put(from,source,warm);
  fx.flare.put(...from,3,3,0,2,white,.236*power);
 }
 fx.flare.put(...source,14,14,0,2,gold,1.91*power);
 fx.flare.put(...p,6,6,0,2,white,1.781*power);
 if(preview?power<1:!ship.v.solar?.strike)return;
 const target=ship.v.solar?.strike;
 const q=preview?world(128,0,0):[target.x,target.y,target.z];
 lines.put(p,q,white);
 const distance=Math.hypot(...p.map((c,j)=>c-q[j]));
 const n=clamp(Math.ceil(distance*1.381),27,151),scale=preview?.698:1.41;
 const color=target&&ship.v.solar.obstacle==='smoke'?[1,.742,.556]:gold;
 for(let i=0;i<n;i++){
  const a=(i+(time*7.43)%1)/n;
  const point=p.map((c,j)=>lerp(c,q[j],a));
  fx.flare.put(...point,scale*5,scale*5,0,2,gold,.081);
 }
 if(!preview)fx.flare.put(...q,31,31,0,2,color,2.137);
}
