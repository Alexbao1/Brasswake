import {shade,CLOTH,CORD} from '../forge.js';

// Same local origin as cargoBay. Replace only the lid and two straps of mode 3.
// The original six cases and pallet stay in the shared Forge batch.
export function cargoCover(b,x,y,z,color,variant=0){
 const xs=[-2.225,-1.55,-1.39,0,1.39,1.55,2.225];
 const stripe=0xe5bf84;
 const rise=[.22,.38,.10][Math.abs(variant)%3];
 const rows=xs.map((u,i)=>{
  const tied=i===1||i===2||i===4||i===5;
  const crown=2.46+rise-(tied?.13:0);
  const hem=tied?1.61:1.48+.09*Math.cos(u*4+variant);
  return [[-1.56,hem],[-1.54,2.13],[-1.29,crown-.2],[0,crown],
          [1.29,crown-.2],[1.54,2.13],[1.56,hem]].map(([v,h])=>[x+u,y+h,z+v]);
 });
 for(let i=0;i<rows.length-1;i++){
  const a=rows[i],c=rows[i+1],strap=i===1||i===4;
  for(let j=0;j<6;j++){
   const paint=strap?stripe:shade(color,[.65,.81,1.08,1,.86,.69][j]);
   b.quad(a[j],a[j+1],c[j+1],c[j],paint,strap?CORD:CLOTH);
  }
  b.quad(a[0],c[0],c[6],a[6],shade(color,.45),CLOTH);
  if(strap)for(const s of [-1,1]){
   const j=s>0?6:0,left=s>0?a[j]:c[j],right=s>0?c[j]:a[j];
   b.quad(left,[left[0],y+.375,z+s*1.48],[right[0],y+.375,z+s*1.48],right,stripe,CORD);
  }
 }
 for(const i of [0,6]){
  const rim=rows[i],center=[x+xs[i],y+2.01,z];
  for(let j=0;j<7;j++){
   const a=rim[j],c=rim[(j+1)%7];
   b.tri(center,i?a:c,i?c:a,shade(color,j%2?.91:.79),CLOTH);
  }
 }
}
