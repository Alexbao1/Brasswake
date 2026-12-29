// Measure model-local deck clearances. This is an offline fit for rigEyes.js,
// not a depth query repeated by the first-person camera at run time.
import {HULLS,TYPES,vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';
import {mkdirSync,writeFileSync} from 'node:fs';

const N=160, M=182;
const views=['pilotEye','bowEye'];
const get=(key,def)=>process.argv.find(q=>q.startsWith('--'+key+'='))?.split('=')[1]??def;
const lod=Number(get('lod',0)),list=get('hulls',TYPES.join(',')).split(','),out=get('out','eyes');
if(!/^[a-zA-Z0-9_-]+$/.test(out))throw new Error('Invalid output name');
const clamp=(x,n,m)=>Math.max(n,Math.min(m,x));
const results={};
const sail=process.argv.includes('--sail');
function raster(model,hull,depth,span){
 const {length:L,beam:B,deck:H}=hull;
 model.updateMatrixWorld(true);
 model.traverseVisible(m=>{
  if(!m.geometry)return;
  const p=m.geometry.attributes.position.array;
  if(m.geometry.index)throw new Error('Indexed hull');
  const matrix=m.matrixWorld.elements;
  function read(i){
   const x=p[i],y=p[i+1],z=p[i+2];
   return [(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])/L,
   ((matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13]-H)/L+.03)*400,
   (matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14])/B*125+N*.5];
  }
  const count=Math.min(p.length,m.geometry.drawRange.count*3);
  for(let i=0;i<count;i+=9){
   const a=read(i),b=read(i+3),c=read(i+6);
   const x=Math.max(a[0],b[0],c[0]);
   if(x<-.07)continue;
   const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(M-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   const z0=Math.max(0,Math.floor(Math.min(a[2],b[2],c[2]))),z1=Math.min(N-1,Math.ceil(Math.max(a[2],b[2],c[2])));
   const du=b[2]-a[2],dv=b[1]-a[1],eu=c[2]-a[2],ev=c[1]-a[1];
   const det=du*ev-dv*eu;
   if(Math.abs(det)<1e-6)continue;
   for(let v=y0;v<=y1;v++)for(let u=z0;u<=z1;u++){
    const t=((u-a[2])*ev-(v-a[1])*eu)/det;
    const s=((v-a[1])*du-(u-a[2])*dv)/det;
    if(t<0||s<0||s+t>1)continue;
    const idx=N*v+u,at=a[0]+t*(b[0]-a[0])+s*(c[0]-a[0]);depth[idx]=Math.max(at,depth[idx]);
    span[idx]=Math.min(at,span[idx]);
   }
  }
 });
}

function fit(depth,span,hull,bow,current){
 let winner={score:Infinity},next;
 const {length:L,beam:B,deck:H}=hull;
 const sx=bow?.307:.052,sy=bow?.05:.088,sz=bow?.051:.157;
 const test=(x,y,z)=>{
  const i=Math.round(z*125+N/2),j=Math.round((y+.03)*400);
  let near=0,centre=0,around=0,top=0;
  for(let u=-20;u<=20;u++)for(let v=-7;v<=8;v++){
   const d=depth[(j+v)*N+i+u]-x;
   if(d<-.004)continue;
   if(d<.049||span[(j+v)*N+i+u]-x<.023)near++;
   if(Math.abs(u)<=6&&Math.abs(v)<=3)centre++;
   if(Math.abs(u)<=11&&Math.abs(v)<=5)around++;
   top++;
  }
  const score=near*.044+centre*1.416+around*.074+top*.012+
    Math.abs(x-sx)*(bow?91:36)+Math.abs(y-sy)*(bow?123:74)+Math.abs(z<0?z+sz:z-sz)*(bow?16:10)+(z<0?.34:0);
  next={score,centre,near,around,top,x:+x.toFixed(3),y:+y.toFixed(3),z:+z.toFixed(3)};
  if(next.score<winner.score)winner=next;
 };
 if(current)test(current[0]/L,(current[1]-H)/L,current[2]/B);
 else for(let x=bow?.27:-.023;x<=(bow?.46:.281);x+=.022)
  for(let y=bow?.035:.058;y<=(bow?.265:.332);y+=.005)
   for(let z=sail?-.414:-.33;z<(sail?.415:.331);z+=sail?.023:.055)test(x,y,z);
 return winner;
}
const begin=performance.now();
let rows='';
for(const type of list){
 const depth=new Float32Array(M*N).fill(-1),span=new Float32Array(M*N).fill(1);
 const hull=HULLS[type];let poses;
 for(const drive of process.argv.includes('--joint')?[0,3]:[Number(get('drive',0))]){
  const v=vessel(type,1);
  if(sail)v.drivetrain='sail';
  v.fit[1]=drive;
  const model=makeShip(v,undefined,lod),L=hull.length,B=hull.beam;
  v.x=0;v.h=0;v.speed=6;v.rudder=0;v.telegraph=3;
  poses=model.userData;
  const ship={model,v,speed:6,length:L,beam:B,lod};
  const varied=process.argv.includes('--sweep')&&model.userData.mechanics.some(q=>['canvas','fold','clothYard','corona'].includes(q.action.type));
  const cases=[[1,2.2],[0,0.1],[1,-1.52]];
  if(varied)for(const a of [0,.25,.5,.75,1])for(const h of sail?[-1,-.666,-.333,0,.333,.666,1]:[-1.15,0,1.15])cases.push([a,h]);
  for(const [canvas,wind] of cases){
   v.canvas=canvas;
   if(sail)v.trim=Math.max(-1,Math.min(1,wind));
   updateMachines(ship,2,8,wind,8);raster(model,hull,depth,span);
  }
  model.traverse(m=>m.geometry?.dispose());
 }
 const samples=views.map((key,i)=>fit(depth,span,hull,i));
 const eyes=views.map((key,i)=>{const p=poses[key];return p&&fit(depth,span,hull,i,p)});
 const row=' '+type+':['+samples.map(v=>[v.x,v.y,v.z].join(',')).join(',')+'],';
 rows+=row+'\n';
 console.log(row,...samples.map(t=>t.centre),...eyes.map(t=>t?.centre));
 results[type]={samples,eyes};
}
mkdirSync('qa/rigs',{recursive:true});
writeFileSync('qa/rigs/'+out+'.json',JSON.stringify(results,null,1));
writeFileSync('qa/rigs/'+out+'.txt',rows);
console.log('Fit completed in',Math.round(performance.now()-begin),'ms');
