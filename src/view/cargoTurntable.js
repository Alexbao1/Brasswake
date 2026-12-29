import {cargoModel} from './cargoModels.js';
import {clamp} from '../math.js';

// A small depth buffer lets brass rings, hollow pipes and fabric pass in
// front of one another as the cargo turns. Draw once, then only on input.
// No context is taken from the fleet, and no animation runs behind a menu.
export function cargoTurntable(key,width=384,height=244){
 const {position:p,normal,tint}=cargoModel(key);
 const textile=['silk','grain','cloth'].includes(key),wood=key==='wood';
 const polished=['med','lens','resin','dye'].includes(key);
 const mineral=['coal','ore','salt'].includes(key);
 const gloss=polished?124:mineral?38:textile||wood?21:82;
 const points=new Float32Array(p.length),shade=new Float32Array(p.length),zBuffer=new Float32Array(width*height);
 const rgba=new Uint8ClampedArray(width*height*4);
 let radius=0;
 for(let i=0;i<p.length;i+=3)radius=Math.max(radius,Math.hypot(p[i],p[i+1],p[i+2]));
 const pixels=.52*Math.min(width,height)/radius;
 const draw=(yaw=-.46,tilt=.34)=>{
  const ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  let low=Infinity,high=-Infinity,left=Infinity,right=-Infinity;
  for(let i=0;i<p.length;i+=3){
   const u=p[i],v=p[i+1],w=p[i+2],xz=ca*w-sa*u;
   const x=ca*u+sa*w,y=st*xz-ct*v;
   points[i]=x;points[i+1]=y;points[i+2]=st*v+ct*xz;
   low=Math.min(low,y);high=Math.max(high,y);
   left=Math.min(left,x);right=Math.max(right,x);
  }
  const scale=Math.min(.935*height/(high-low),.91*width/(right-left),pixels*1.43);
  const textureWeight=clamp((scale-54)/55);
  const xShift=width*.5-(right+left)*.5*scale,yShift=height*.5-(high+low)*.5*scale;
  for(let i=0;i<points.length;i+=3){
   points[i]=points[i]*scale+xShift;
   points[i+1]=points[i+1]*scale+yShift;
   points[i+2]*=scale;
   // Vertex lighting preserves the rounded shoulders of glass bottles and
   // the flat mineral faces without a high-resolution mesh or postprocessing.
   const u=normal[i],v=normal[i+1],w=normal[i+2],xz=ca*w-sa*u;
   const nx=ca*u+sa*w,ny=st*xz-ct*v,nz=st*v+ct*xz;
   const lamp=Math.max(0,-nx*.47-ny*.708+nz*.526);
   const rim=Math.max(0,nx*.846-ny*.45-nz*.275);
   let spec=Math.max(0,-nx*.251-ny*.353+nz*.902);
   spec*=spec;spec*=spec;spec*=spec;spec*=spec;
   if(polished)spec*=spec;
   const c=tint[Math.floor(i/9)],light=.43+.74*lamp+.095*p[i+1]/radius;
   const sheen=spec*gloss+(key==='silk'?42:polished?27:6)*(1-Math.abs(nz))**2;
   shade[i]=((c>>16)&255)*light+sheen+26*rim;
   shade[i+1]=((c>>8)&255)*light+.96*sheen+46*rim;
   shade[i+2]=(c&255)*light+.91*sheen+62*rim+5;
  }
  zBuffer.fill(-Infinity);rgba.fill(0);
  for(let i=0;i<points.length;i+=9){
   const x=points[i],y=points[i+1],z=points[i+2],
     u=points[i+3],v=points[i+4],q=points[i+6],r=points[i+7],
     dx=u-x,dy=v-y,dz=points[i+5]-z,ex=q-x,ey=r-y,ez=points[i+8]-z,
     area=dx*ey-dy*ex;
   // The screen flips Y. Outward faces are clockwise in these coordinates.
   if(area>=-.001)continue;
   const x0=Math.ceil(Math.min(x,u,q)),x1=Math.floor(Math.max(x,u,q)),
    y0=Math.ceil(Math.min(y,v,r)),y1=Math.floor(Math.max(y,v,r));
   if(x0>x1||y0>y1)continue;
   const red=shade[i],green=shade[i+1],blue=shade[i+2];
   const ar=shade[i+3]-red,ag=shade[i+4]-green,ab=shade[i+5]-blue;
   const br=shade[i+6]-red,bg=shade[i+7]-green,bb=shade[i+8]-blue;
   const ax=ey/area,ay=-ex/area,bx=-dy/area,by=dx/area;
   // Long, thin diagonal ropes cover very little of their bounding box.
   // Trim their horizontal scanlines analytically before stepping pixels.
   const trim=(x1-x0)*(y1-y0)>Math.max(240,-area*2);
   const cx=-ax-bx;
   for(let yy=y0;yy<=y1;yy++){
    let a=ax*(x0-x)+ay*(yy-y),b=bx*(x0-x)+by*(yy-y);
    let left=x0,right=x1;
    if(trim){
     if(ax>0)left=Math.max(left,x0+(-a-.00001)/ax);
     if(ax<0)right=Math.min(right,x0+(-a-.00001)/ax);
     if(bx>0)left=Math.max(left,x0+(-b-.00001)/bx);
     if(bx<0)right=Math.min(right,x0+(-b-.00001)/bx);
     if(cx>0)left=Math.max(left,x0+(a+b-1.00001)/cx);
     if(cx<0)right=Math.min(right,x0+(a+b-1.00001)/cx);
     left=Math.ceil(left);
     a+=ax*(left-x0);b+=bx*(left-x0);
    }
    let offset=yy*width+left;
    for(let xx=left;xx<=right;xx++,offset++,a+=ax,b+=bx){
     if(a<-.00001||b<-.00001||a+b>1.00001)continue;
     const depth=z+a*dz+b*ez;
     if(depth<=zBuffer[offset])continue;
     zBuffer[offset]=depth;
     const f=offset*4;
     let grain=1;
     if((textile||wood||mineral)&&textureWeight>0){
      // Attached to the original surface, including when spun by hand.
      const sx=p[i]+a*(p[i+3]-p[i])+b*(p[i+6]-p[i]);
      const sy=p[i+1]+a*(p[i+4]-p[i+1])+b*(p[i+7]-p[i+1]);
      const sz=p[i+2]+a*(p[i+5]-p[i+2])+b*(p[i+8]-p[i+2]);
      if(textile)grain+=.047*Math.sin(153*sy+sz*6)+.027*Math.sin(129*(sx+sz));
      else if(wood)grain+=.076*Math.sin(94*sx+69*sy+2*Math.sin(7*sz+sy*12));
      else grain+=.072*Math.sin(94*sx+63*sy)*Math.cos(71*sz-93*sy);
      grain=1+(grain-1)*textureWeight;
     }
     rgba[f]=(red+a*ar+b*br)*grain;rgba[f+1]=(green+a*ag+b*bg)*grain;rgba[f+2]=(blue+a*ab+b*bb)*grain;rgba[f+3]=255;
    }
   }
  }
  return rgba;
 };
 return {draw,width,height,triangles:tint.length};
}

let last=null;
export function registerCargoViewer(){
 if(typeof customElements==='undefined'||customElements.get('cargo-sample'))return;
 customElements.define('cargo-sample',class extends HTMLElement{
  connectedCallback(){
   const request=()=>{if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.paint()})};
   if(!this.bound){
    this.bound=true;
    this.onpointerdown=e=>{
     if(e.button||!e.isPrimary||e.target.closest('button'))return;
     e.preventDefault();this.setPointerCapture(e.pointerId);this.drag={x:e.clientX,y:e.clientY};
    };
    this.onpointermove=e=>{
     if(!this.drag||!this.hasPointerCapture(e.pointerId))return;
     this.pose.yaw+=(e.clientX-this.drag.x)*.023;
     this.pose.tilt=clamp(this.pose.tilt+(e.clientY-this.drag.y)*.012,-.21,.95);
     this.drag={x:e.clientX,y:e.clientY};request();
    };
    this.onlostpointercapture=()=>{this.drag=null};
    this.onclick=e=>{
     const arrow=e.target.closest('[data-turn]');
     if(arrow){this.pose.yaw+=Number(arrow.dataset.turn)*Math.PI/4;request()}
    };
    this.onkeydown=e=>{
     const k=e.key;
     if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home'].includes(k))return;
     e.preventDefault();e.stopPropagation();
     if(k==='Home'){this.pose.yaw=-.46;this.pose.tilt=.34}
     else if(k==='ArrowRight'||k==='ArrowLeft')this.pose.yaw+=k==='ArrowLeft'?-.25:.25;
     else this.pose.tilt=clamp(this.pose.tilt+(k==='ArrowUp'?.08:-.08),-.21,.95);
     request();
    };
   }
   const item=this.dataset.item;
   if(last?.item!==item)last={item,yaw:-.46,tilt:.34};
   this.pose=last;
   request();
  }
  disconnectedCallback(){
   if(this.frame)cancelAnimationFrame(this.frame);
   this.frame=0;this.drag=null;
  }
  paint(){
   if(!this.isConnected)return;
   const pose=this.pose,canvas=this.querySelector('canvas');
   if(!canvas)return;
   const ctx=canvas.getContext('2d');
   if(!ctx)return;
   const table=pose.table??=cargoTurntable(pose.item,canvas.width,canvas.height);
   const image=new ImageData(table.draw(pose.yaw,pose.tilt),table.width,table.height);
   ctx.putImageData(image,0,0);this.classList.add('ready');
  }
 });
}
