// Local +X is the nose. Each animal, its flukes and its forefins share
// one vertex-colour mesh. The narrow caudal stock bends with the tail.
import * as T from 'three';
import {TAU,smooth} from '../math.js';

export const whaleBody=[
 [-.443,.003,.008,.009],[-.36,.003,.029,.018],[-.27,.006,.047,.028],
 [-.16,.009,.065,.051],[-.03,.004,.082,.072],[.095,0,.092,.084],
 [.208,-.005,.093,.081],[.327,-.011,.08,.076],[.409,-.017,.059,.061],
 [.471,-.016,.037,.044],[.492,-.011,.017,.026],[.503,-.008,.003,.004]
];
const dolphinBody=[
 [-.435,.002,.008,.009],[-.374,.006,.022,.013],[-.288,.011,.039,.023],
 [-.182,.014,.056,.04],[-.068,.011,.074,.054],[.048,.003,.091,.074],
 [.148,0,.099,.083],[.248,-.003,.09,.079],[.323,-.002,.07,.066],
 [.361,-.009,.048,.053],[.384,-.024,.026,.042],[.421,-.025,.019,.031],
 [.481,-.02,.014,.021],[.498,-.017,.004,.007]
];
const fishBody=[
 [-.404,0,.016,.013],[-.298,0,.034,.027],[-.06,.008,.089,.061],
 [.19,0,.104,.075],[.337,-.004,.075,.059],[.453,-.011,.038,.036],[.50,0,.005,.004]
];

export function seaAnimal(kind,calf=false){
 const fish=kind==='fish',whale=kind==='whale';
 const pos=[],rgb=[],ix=[];
 const back=new T.Color(fish?0x134064:whale?0x213848:0x174059);
 const side=new T.Color(fish?0xa4f3f4:whale?0x61788a:0x8ab6c1);
 const belly=new T.Color(fish?0xfff5bc:whale?0xb5c9c6:0xe9ebe1);
 const pale=new T.Color(fish?0xffcd62:whale?0xc4d6d5:0xd6dfd5);
 const ink=new T.Color(0x102632),edge=new T.Color(fish?0x80d6d5:whale?0x213949:0x31576a);
 const paint=new T.Color();
 function ring(rows,n,point){
  const start=pos.length/3;
  for(let i=0;i<rows.length;i++){
   for(let j=0;j<n;j++){
    const a=TAU*j/n;
    point(rows[i],Math.cos(a),Math.sin(a),i);
    if(i){
     const lo=start+(i-1)*n+j,next=start+(i-1)*n+(j+1)%n;
     ix.push(lo,next,lo+n,next,next+n,lo+n);
    }
   }
  }
 }
 function dot(x,y,z,tint){pos.push(x,y,z);rgb.push(tint.r,tint.g,tint.b)}
 ring(fish?fishBody:whale?whaleBody:dolphinBody,fish?8:whale?22:16,([x,y,r,w],c,s)=>{
  const stripe=.18*Math.sin(x*12.4)-.07;
  paint.copy(side).lerp(back,smooth((c-stripe+.20)/.68));
  paint.lerp(belly,smooth((-c+stripe-.063)/.44));
  if(whale&&x>.24&&Math.abs(c+.20)<.079)paint.lerp(ink,.64);
  if(fish&&Math.abs(c)<.03)paint.lerp(pale,.58);
  dot(x,y+c*r,s*w,paint);
 });
 if(whale){
  // Two narrow, dark nostrils on the arched crown. The jet begins at
  // their common centre at x=.238, y=.083 in the local body frame.
  for(const d of [-1,1])ring([-.995,-.57,.48,.995],8,(u,c,s)=>{
   const x=.238+u*.011,r=Math.sqrt(1-u*u),y=.0832-.16*(x-.238);
   dot(x,y+c*.0022*r,d*(.0052-.0018*u)+s*.0038*r,ink);
  });
 }
 // Every row is a closed, elliptical section through one fin.
 function fin(rows,upright,tip=edge){
  ring(rows,fish?4:8,([x,y,z,chord,w],c,s,i)=>{
   paint.copy(edge).lerp(tip,i/(rows.length-1));
   if(!upright&&s<0)paint.lerp(pale,whale?.76:.55);
   dot(x+chord*c,y+(upright?0:w*s),z+(upright?w*s:0),paint);
  });
 }
 if(!fish){
  fin(whale?
   [[-.18,.048,0,.055,.021],[-.183,.082,0,.029,.008],[-.21,.105,0,.013,.004],[-.237,.112,0,.001,.001]]:
   [[.008,.074,0,.09,.028],[-.006,.117,0,.044,.014],[-.028,.168,0,.022,.008],[-.07,.191,0,.002,.002]],true);
 }else fin([[-.065,.072,0,.099,.011],[-.09,.126,0,.05,.008],[-.137,.147,0,.002,.002]],true);
 for(const d of [-1,1]){
  if(fish){
   fin([[-.361,0,0,.037,.018],[-.41,d*.063,0,.042,.012],[-.51,d*.163,0,.003,.001]],true,pale);
   fin([[.09,.006,d*.043,.136,.024],[-.017,.023,d*.217,.113,.012],
    [-.194,.033,d*.333,.009,.002]],false,side);
  }else{
   const scale=whale?1.23:1;
   fin([[-.419,0,0,.032,.014],[-.44,0,d*.045*scale,.079,.016],
    [-.445,.003,d*.094*scale,.064,.011],[-.466,.009,d*.133*scale,.042,.009],
    [-.52,whale?.036:.012,d*.176*scale,.002,.001]],false,whale?side:edge);
   if(calf){
    // A raised leading spar and pleated white sac share the same root
    // behind the gills. The gold margin follows both curved free edges.
    const ash=new T.Color(0xfffefa),shade=new T.Color(0xb8d4df),gold=new T.Color(0xd38a32);
    const rows=[[.213,.055,.012,.059],[.193,.026,.093,.093],[.143,-.033,.136,.15],
     [.087,-.098,.161,.221],[.009,-.151,.172,.274],[-.093,-.17,.158,.312],[-.181,-.186,.126,.337]];
    const start=pos.length/3;
    for(const [front,aft,y,z] of rows){
     for(let j=0;j<=10;j++){
      const v=[0,.045,.16,.27,.39,.5,.61,.73,.84,.942,1][j];
      const bow=Math.sin(v*Math.PI);
      dot(front+(aft-front)*v,y-.069*v+.038*bow,d*(z+.012*bow),
       j===0||j===10?gold:j===3||j===7?shade:ash);
      const i=pos.length/3-1;
      if(i>=start+11&&j)ix.push(i-12,i-11,i,i-12,i,i-1);
     }
    }
    for(let j=0;j<3;j++)ring([0,.29,.66,1],6,(u,c,s)=>{
     const x=.251-j*.024-.036*Math.sin(Math.PI*u);
     dot(x+c*.007,.066-.113*u,d*(.048+.036*Math.sin(u*2.51)+s*.004),j===0?gold:ash);
    });
   }else fin(whale?[[.18,-.026,d*.058,.063,.021],[.139,-.053,d*.13,.042,.013],
    [.022,-.11,d*.211,.011,.008],[-.016,-.109,d*.23,.001,.001]]:
    [[.162,-.032,d*.058,.058,.021],[.12,-.061,d*.109,.04,.012],
     [.06,-.1,d*.138,.02,.005],[.021,-.104,d*.15,.001,.001]],false,pale);
  }
  const [cx,cy,cz,r]=fish?[.333,.02,.053,.026]:whale?[.319,-.014,.075,.008]:[.316,-.011,.064,.013];
  ring([-.99,-.43,.43,.99],8,(u,c,s)=>{
   const y=Math.sqrt(1-u*u)*r;
   dot(cx+u*r,cy+c*y,cz*d+s*y*.58,c>.93?pale:ink);
  });
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(ix);geo.computeVertexNormals();
 return geo;
}

// One draw per school. Beat and bend are per animal and stay out of
// simulation state. Flying fish beat laterally, cetaceans dorsoventrally.
export function swimmingSkin(kind){
 const plane=kind==='fish'?'xz':'xy';
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:56,specular:0x6d95a3,side:T.DoubleSide});
 mat.customProgramCacheKey=()=>('free-swimmer-'+plane);
 mat.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 beat;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    float wag=(beat.z+sin(beat.x+position.x*5.5)*beat.y)*smoothstep(.02,.465,-position.x);
    mat2 fluke=mat2(cos(wag),sin(wag),-sin(wag),cos(wag));
    objectNormal.${plane}=fluke*objectNormal.${plane};`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.${plane}=fluke*(position.${plane}+vec2(.07,0.))-vec2(.07,0.);`);
 };
 return mat;
}
