import {clamp,smooth} from '../math.js';

// Seconds of water history, not frames. 43 s at 13.5 m/s covers nine
// lengths of the starter frigate. Whitecaps break up substantially sooner.
export const TRAIL_LIFE=43;
export const TRAIL_SAMPLES=168;
export const closePixels=832;
// At the closest camera one cell spans 3.21 / 4.5 m. The fine eddies
// themselves use the separate 0.40 m near sheet, including on low.
export const fieldSize=fine=>fine?448:320;
export const fieldSpan=span=>Math.max(1440,span);

// Sampled identically at mesh vertices and at water pixels. G/A are
// opposing displacements in metres, not light/dark colours.
export const wakeGLSL=`
 uniform sampler2D wakeSheet;
 uniform vec4 wakeFrame;
 vec4 passageAt(vec2 xz){
  if(wakeFrame.w<.5)return vec4(0.);
  vec2 q=(xz-wakeFrame.xy)*wakeFrame.z;
  float end=1.-smoothstep(.43,.499,max(abs(q.x),abs(q.y)));
  return texture2D(wakeSheet,q+.5)*end;
 }
 float passageHeight(vec4 trail){
  return .43*(trail.g-trail.a)-.063*trail.b+.045*trail.r;
 }
`;

// One moving, world-aligned field for the whole fleet. R is broken surface,
// B entrained bubbles below it, G and A the positive and negative parts of
// the pressure wave. These are inputs to the water, not a picture to blend.
export class WakeWater{
 constructor(fine){
  this.fine=fine;
  this.size=fieldSize(fine);
  this.bytes=new Uint8Array(this.size*this.size*4);
  this.active=false;
 }
 begin(center,span){
  if(this.active)this.bytes.fill(0);
  this.active=false;
  this.span=fieldSpan(span);this.scale=this.size/this.span;
  // Whole-texel translations preserve the phase under a moving camera.
  this.x=Math.round(center.x*this.scale)/this.scale;
  this.z=Math.round(center.z*this.scale)/this.scale;
 }
 // Compact, differentiable kernel. For a straight run the longitudinal
 // integral of (1-r²)² is 16/15 radii. Weight by path length so neither
 // more draw frames nor an idling ship deposits additional energy.
 deposit(x,z,r,ds,foam,crest,water,hollow){
  const n=this.size,k=this.scale,R=Math.max(1.45,r*k);
  const X=(x-this.x)*k+n*.5-.5,Z=(z-this.z)*k+n*.5-.5;
  const left=Math.max(0,Math.ceil(X-R)),right=Math.min(n-1,Math.floor(X+R));
  const top=Math.max(0,Math.ceil(Z-R)),bottom=Math.min(n-1,Math.floor(Z+R));
  if(left>right||top>bottom)return;
  const norm=255*(15/16)*ds*k/R,inv=1/(R*R),data=this.bytes;
  const red=foam*norm,green=crest*norm,blue=water*norm,alpha=hollow*norm;
  this.active=true;
  for(let j=top;j<=bottom;j++){
   const v=1-(j-Z)*(j-Z)*inv;
   let at=(j*n+left)*4;
   for(let i=left;i<=right;i++,at+=4){
    const s=v-(i-X)*(i-X)*inv;
    if(s<=0)continue;
    const f=s*s;
    // Add only occupied channels and saturate before writing RGBA8.
    // Most of the diffuse tail has neither a crest nor surface foam.
    if(red)data[at]=Math.min(255,(data[at]+red*f+.5)|0);
    if(green)data[at+1]=Math.min(255,(data[at+1]+green*f+.5)|0);
    if(blue)data[at+2]=Math.min(255,(data[at+2]+blue*f+.5)|0);
    if(alpha)data[at+3]=Math.min(255,(data[at+3]+alpha*f+.5)|0);
   }
  }
 }
 add(s,t){
  const {wake:head,trail,length:L,beam:B}=s;
  if(!head||!trail.length||s.v?.moored||!s.model.visible||s.model.position.y< -9)return;
  const wheel=s.model.userData.drive==='paddle';
  const stern=L*.432,margin=this.span*.5+L+B*3+112;
  let p=head;
  for(let i=trail.length-1;i>=0;i--){
   const q=trail[i];
   if(q.t===p.t)continue;
   if(p.first){p=q;continue}
   const age=t-(p.t+q.t)*.5;
   if(age<0||age>=TRAIL_LIFE)break;
   const pace=.5*(p.pace+q.pace),run=.5*(p.run+q.run);
   const path=pace*age,life=TRAIL_LIFE*(.54+.46*Math.sqrt(run)),f=age/life;
   if(f>=1||run<.002){p=q;continue}
   const ax=p.x-stern*p.dx,az=p.z-stern*p.dz;
   const bx=q.x-stern*q.dx,bz=q.z-stern*q.dz;
   const dx=ax-bx,dz=az-bz,ds=Math.sqrt(dx*dx+dz*dz);
   if(ds<.001){p=q;continue}
   // Integrate older, diffuse sections more sparsely. Never skip an
   // endpoint, a tight bend or the seam between two separate runs.
   const radius=B*(.71+.347*Math.sqrt(path/B));
   // Keep the first emitted point in each time bin. If groups were
   // counted back from the moving head, adding one point would move
   // every old packet, creating a visible pulse at the sampling rate.
   const period=age<19?.51:1.02;
   if(age>11&&i&&!q.first&&p.t-q.t<1.16&&p.dx*q.dx+p.dz*q.dz>.995&&
      ds<radius*(this.fine?.46:.55)&&
      Math.floor(q.t/period)===Math.floor(trail[i-1].t/period))continue;
   const x=(ax+bx)*.5,z=(az+bz)*.5;
   if(Math.abs(x-this.x)>margin||Math.abs(z-this.z)>margin){p=q;continue}
   const rx=-.5*(q.dz+p.dz),rz=.5*(q.dx+p.dx);
   const push=.5*(p.push+q.push);
   const emitted=(q.t+p.t)*.5;
   const swirl=Math.sin(emitted*1.23+age*.36),curl=Math.sin(emitted*2.73-age*.51);
   const roll=.63*swirl+.37*curl;
   const phase=age*clamp(18/Math.max(3,pace),1.07,3.18)+.32*roll;
   const lift=Math.sin(phase),shift=radius*(.133*roll+.1*q.bias);
   const cloud=run*(1-smooth((f-.11)/.89))*(1-.42*f);
   const white=run*(1-smooth((age-2)/21));
   const boil=white*(.19+.076*curl+.062*lift+(wheel?.075:.21)*push);
   const swell=cloud*(.16+.04*push);
   this.deposit(x+rx*shift,z+rz*shift,radius*(1+.074*swirl),ds,
    boil,swell*Math.max(0,lift),cloud*(.75+.1*roll+.068*lift+.12*push),swell*Math.max(0,-lift));
   // Opposed packets spread away from the moving hull. Their crests
   // carry very little foam. Alternating steep faces and depressions
   // survive in reflection after the breaking lips have dispersed.
   if(age<23&&run>.024){
    const packet=white;
    const distance=(.47+.064*swirl)*B+path*(.34-.043*run);
    const width=B*.41+.035*path;
    const wave=(.733+.239*Math.sin(phase*1.64+.64*roll))*packet;
    const lead=L*.805-Math.min(L*.022,pace*.125)*roll;
    for(const side of [-1,1]){
     const off=side*distance;
     const rim=wave+.11*packet*side*swirl;
     const X=x+rz*lead+rx*off,Z=z-rx*lead+rz*off;
     this.deposit(X,Z,width,ds,.073*rim,.86*rim,0,0);
     if(this.fine&&age<16){
      const low=side*width*1.18;
      this.deposit(X-rx*low,Z-rz*low,width*1.21,ds,0,0,0,
       packet*(.23+.13*lift)*(1-smooth((age-9)/7)));
     }
    }
   }
   p=q;
  }
 }
}
