import {WOOD,IRON,LACQUER,GOLD,GLASS} from './forge.js';

// Compact carrier aircraft. +X is forward, the propeller shaft is on X.
// The wing kink, twin rudders and yellow bands survive a steep overhead view.
export function attackWing(b,L,team){
 const dark=team?0x5c2337:0x193a4a,skin=team?0xd34629:0x278693;
 const tip=team?0xff8732:0x9ceef1,brass=0xe4b443;
 const p=(x,y,z=0)=>[x*L,y*L,z*L];
 for(const [a,d,r,s,c] of [[-.49,-.09,.027,.081,dark],[-.09,.31,.081,.076,skin],[.31,.394,.076,.08,brass],[.394,.465,.08,.044,dark]]){
  b.tube(p(a,.015),p(d,.015),L*r,c,LACQUER,10,L*s);
 }
 b.oval(...p(.082,.087),.135*L,.067*L,.058*L,0x8bc5cf,GLASS,9,5);
 b.tube(p(-.018,.11),p(.187,.11),.009*L,dark,IRON,5);
 for(const d of [-1,1]){
  function rib(z,x,y,w){
   return [p(x,y,z*d),p(x-w*.32,y+.033,z*d),p(x-w,y,z*d),p(x-w*.28,y-.014,z*d)];
  }
  const rows=[rib(.034,.243,0,.412),rib(.243,.118,-.036,.292),
   rib(.453,-.035,.018,.199),rib(.518,-.085,.036,.173),rib(.636,-.198,.081,.08)];
  for(let i=1;i<rows.length;i++)for(let j=0;j<4;j++){
   const a=rows[i-1],c=rows[i],k=(j+1)%4;
   b.quad(a[j],a[k],c[k],c[j],i===3?brass:i===4?tip:j===0?skin:dark,LACQUER);
  }
  b.quad(...rows.at(-1),dark,IRON);
  b.box(-.395*L,.044*L,d*.117*L,.149*L,.023*L,.242*L,skin,WOOD,-d*.19);
  b.quad(p(-.47,.045,.181*d),p(-.317,.045,.181*d),p(-.44,.188,.192*d),p(-.509,.188,.192*d),tip,LACQUER);
  b.tube(p(-.465,.186,.192*d),p(-.387,.048,.181*d),.011*L,brass,GOLD,5);
  b.tube(p(-.106,-.042,.223*d),p(.089,-.042,.223*d),.026*L,dark,IRON,7,.019*L);
 }
}

// Sweep the outer panels aft inside the centre launch lane. Only the
// transient aircraft owns this geometry. Never move its simulation origin.
const panels=new WeakMap();
export function fitStrike(model,q){
 const slot=q.attachment??q.deckBlend?.slot,L=q.l||13;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const low=slot?clamp((2.46-slot.p[1]/L)/.51)*(q.deckBlend?.weight??1):0;
 const fold=low?low*clamp((.325-slot.p[0]*.121/L)/.106):0;
 // Keep the prop disc clear of the rail until the climb.
 model.children[0]?.scale.setScalar(1-.52*low);
 const g=model.geometry,pos=g.attributes.position;
 let panel=panels.get(g);
 if(!panel){
  if(!fold)return;
  panel={rest:pos.array.slice(),normal:g.attributes.normal.array.slice()};
  panels.set(g,panel);
 }
 if(panel.fold===fold)return;
 panel.fold=fold;
 const a=panel.rest,angle=1.456*fold,c=Math.cos(angle),s=Math.sin(angle);
 for(let j=0;j<a.length;j+=3){
  const z=a[j+2],reach=Math.abs(z)-.243*L;
  if(reach<=0)continue;
  pos.array[j]=a[j]-reach*s;
  pos.array[j+2]=z+Math.sign(z)*reach*(c-1);
 }
 pos.needsUpdate=true;
 if(fold)g.computeVertexNormals();
 else{g.attributes.normal.array.set(panel.normal);g.attributes.normal.needsUpdate=true}
 g.computeBoundingSphere();
 if(g.boundingBox)g.computeBoundingBox();
}
