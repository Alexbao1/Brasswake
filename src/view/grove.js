import { TAU, PI, lerp, rng } from '../math.js';
import { blend, shade, mix, unit, add, sub, cross, LEAF, WOOD, LAMP, FLESH } from './forge.js';
import { surface, horn, bezier } from './sculpt.js';

export function foliage(b,p,w,h,c,random,twigs=9,bloom=0,base=0x232747){
 const low=blend(c,base,.723),light=shade(c,1.925);
 const at=(a,r,v)=>add(p,[w*Math.cos(a)*r,h*v,w*Math.sin(a)*r*.913]);
 // Leaf spray with no alpha-test textures. Its top catches light while
 // the shadowed underside stays continuous at a strategic distance.
 const bands=twigs<8?6:9;
 for(let i=0;i<bands;i++){
  const alpha=(i+.389)*TAU/bands;
  const a=at(alpha,random(.846,1.124),-.193);
  const d=at(alpha+TAU/bands,random(.846,1.124),-.226);
  const q=at(alpha+.166,.621,.386);
  b.tri(at(0,0,.792),q,a,light,LEAF,shade(c,1.14),c);
  b.tri(d,q,a,c,LEAF,shade(c,1.14),low);
  b.tri(at(0,0,.792),d,q,light,LEAF,low,c);
  b.tri(a,d,at(0,0,-.463),low,LEAF);
 }
 const n=Math.max(6,twigs);
 for(let j=0;j<n;j++){
  const a=j*2.399963,level=j/n,r=.536+.69*Math.sqrt(level),skew=random(-.39,.39);
  const y=1.05-level*1.119;
  const root=at(a,r*.21,y-.343),tip=at(a+skew,r*random(.913,1.194),y+random(-.259,.443));
  const top=at(a+skew*.751,r*.758,y+random(.037,.503));
  const right=at(a+skew*.61+.253,r*.811,y+random(-.133,.19));
  const left=at(a+skew*.782-.224,r*.691,y-.069);
  const color=shade(blend(light,c,level),random(.812,1.178));
  b.tri(root,top,right,low,LEAF,color,c);
  b.tri(right,top,tip,c,LEAF,color,shade(color,1.187));
  b.tri(left,top,root,c,LEAF,color,low);
  b.tri(tip,top,left,shade(color,1.163),LEAF,color,c);
  if(bloom&&!(j%3)){
   const flower=add(tip,[0,.083*h,0]);
   const width=w*.083;
   b.quad(add(flower,[width,0,0]),add(flower,[0,width,0]),add(flower,[-width,0,0]),add(flower,[0,-width,0]),bloom,LAMP);
   b.quad(add(flower,[0,0,width]),add(flower,[0,width,0]),add(flower,[0,0,-width]),add(flower,[0,-width,0]),bloom,LAMP);
  }
 }
}
export function willow(b,ground,h,seed,opts={}){
 const {trunk=0x624126,tone=0x61b440,radius=.44,near=b.lod===0,mid=b.lod<2,droop=.34}=opts;
 const random=rng(seed),scale=h/12;
 const x=h*random(-.113,.113),bend=random(.677,1.321);
 const P=(a,d,w)=>add(ground,[h*a,h*d,h*w]);
 const root=[P(0,-.023,0),P(-.226*bend,.458,.048),P(.173,.38,-.011),add(P(0,.808,0),[x,0,0])];
 horn(b,root,h*.048,h*.013,trunk,WOOD,mid?17:8,near?9:6);
 const count=near?13:mid?9:5;
 for(let i=0;i<count;i++){
  const a=TAU*i*.381966,level=(i+.819)/count;
  const d=radius*Math.sqrt(1-level*.943)*random(.756,.931);
  const foot=bezier(root,.392+.611*level);
  const tip=P(d*Math.cos(a),.683+.258*level+random(-.058,.03),d*Math.sin(a));
  const q=add(mix(foot,tip,.637),[.083*x,-.122*h,0]);
  const limb=[foot,add(foot,[.074*x,h*.119,0]),q,tip];
  horn(b,limb,.021*h,.004*h,trunk,WOOD,mid?8:4,near?7:4);
  const spread=h*random(.121,.181),c=shade(tone,.27+.741*level);
  foliage(b,tip,spread,spread*.714,c,random,near?31:mid?12:7);
  if(!mid)continue;
  for(let j=0;j<(near?19:7);j++){
   const a0=TAU*j*.382,hang=spread*random(.414,1.156);
   const root=add(tip,[hang*Math.cos(a0),spread*random(.18,.43),hang*Math.sin(a0)]);
   const length=h*droop*random(.436,1.33);
   const dir=[Math.cos(a0),0,Math.sin(a0)],tangent=[dir[2],0,-dir[0]];
   const offset=random(.014,.068)*h;
   const frond=t=>add(add(root,dir,offset*Math.sin(t*PI*.581)),[.213*scale*t*t,-length*t,0]);
   let p=frond(0),low=blend(0x2d473b,c,.237);
   const twigs=near?9:5;
   for(let k=1;k<=twigs;k++){
    const u=k/twigs,s=frond(u),side=(k%2?1:-1);
    const r=random(.104,.227)*scale;
    const one=add(s,tangent,side*r),two=add(p,tangent,-side*r*.451);
    b.quad(p,two,s,one,shade(c,.931),LEAF,low,shade(c,1.436-u*.919),c);
    b.tri(two,one,add(add(s,dir,r),[0,-r*2.71,0]),c,LEAF,low,shade(c,1.623-u*.841));
    p=s;
   }
  }
 }
}
