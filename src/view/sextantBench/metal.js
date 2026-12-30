import * as T from 'three';

// A single indexed batch per independently moving part. Finish codes
// select polished metal, fired enamel, frosted bevel or fibrous membrane.
export const gold=0xc68e56,lit=0xf7d399,bronze=0x8f5832,edge=0x442413;
export const blue=0x10274d,ivory=0xd5b691,black=0x190f0a,teal=0x4f9bbb;
export const tau=Math.PI*2;
const up=new T.Vector3(0,1,0);
export class Part{
 constructor(){
  this.p=[];this.n=[];this.c=[];this.i=[];
 }
 add(g,c,finish=0){
  const base=this.p.length/3;
  const col=new T.Color(c);
  const {position,normal}=g.attributes;
  for(let i=0;i<position.count;i++){
   this.p.push(position.getX(i),position.getY(i),position.getZ(i));
   this.n.push(normal.getX(i),normal.getY(i),normal.getZ(i));
   this.c.push(col.r,col.g,col.b,finish);
  }
  if(g.index)for(const i of g.index.array)this.i.push(base+i);
  else for(let i=0;i<position.count;i++)this.i.push(base+i);
  g.dispose();
 }
 tube(a,b,r,c,n=16,end=r,m=0){
  const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v);
  const g=new T.CylinderGeometry(end,r,d.length(),n);
  v.addScaledVector(d,.5);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()));
  this.add(g.translate(v.x,v.y,v.z),c,m);
 }
 box(x,y,z,w,h,d,c,r=0,m=0){
  this.add(new T.BoxGeometry(w,h,d).rotateZ(r).translate(x,y,z),c,m);
 }
 // Turned profiles use pairs of radius and axial depth. Keep the bore empty.
 turn(profile,c,m=0,a=0,b=tau,n=200){
  const points=profile.map(([x,y])=>new T.Vector2(x,y));
  this.add(new T.LatheGeometry(points,n,a,b-a).rotateX(Math.PI/2),c,m);
 }
 rim(r,z,w,c,m=0,a=0,b=tau,n=160){
  this.add(new T.TorusGeometry(r,w,8,n,b-a).rotateZ(a).translate(0,0,z),c,m);
 }
 disk(x,y,z,r,h,c,m=0,n=48){
  this.tube([x,y,z-h],[x,y,z],r,c,n,r,m);
 }
 stud(x,y,z,r){
  this.disk(x,y,z,r,.016,bronze,0,16);
  this.tube([x,y,z],[x,y,z+.009],r,gold,18,r*.73);
  this.box(x,y,z+.01,r*1.14,r*.14,.002,edge,1.7*Math.sin(x*76+y*38),1);
 }
 star(x,y,z,r){
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,s=Math.sin(a),c=Math.cos(a);
   const h=i%2?r*.56:r;
   const t=[x+c*h,y+s*h,z],o=[x,y,z+.018];
   for(const f of [-1,1]){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...o,...t,x-s*r*.162*f,y+c*r*.162*f,z],3));
    g.computeVertexNormals();this.add(g,f<0?bronze:lit);
   }
  }
 }
 grid(rows,col,m){
  const g=new T.BufferGeometry(),idx=[],n=rows[0].length;
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3));
  for(let j=1;j<rows.length;j++)for(let i=1;i<n;i++){
   const k=j*n+i;
   idx.push(k-n-1,k-1,k,k-n-1,k,k-n);
  }
  g.setIndex(idx);g.computeVertexNormals();this.add(g,col,m);
 }
 // Engraved strokes stay in the same metal batch, even without OS fonts.
 digits(val,t,r,z,h,level=false){
  const font=['205061696A5B2B1A111020','2312404B 2B6B','11205162736446281B7B79',
   '11205162645535 5567796A5B2B1A','5B50 501878','702025456677696A5B2B1A',
   '6050211518294B6A7866462516','1110703B','35241220506164553516294B6A6855','292B5B69655030211214355565'];
  const str=String(val),co=Math.cos(t),si=Math.sin(t);
  const pt=(x,y)=>[si*r+(level?x:co*x-si*y),-co*r+(level?y:si*x+co*y),z];
  const mesh=[];
  for(let j=0;j<str.length;j++)for(const stroke of font[+str[j]].split(' ')){
   let prev;
   for(let i=0;i<stroke.length;i+=2){
    const x=h*((parseInt(stroke[i],16)-4)/11+(j-(str.length-1)/2)*.77);
    const y=h*(.5-parseInt(stroke[i+1],16)/11);
    if(prev){
     const [a,b]=prev,th=Math.atan2(y-b,x-a),u=Math.cos(th)*h*.061,v=Math.sin(th)*h*.061;
     const A=pt(a-u-v,b-v+u),B=pt(a-u+v,b-v-u),C=pt(x+u+v,y+v-u),D=pt(x+u-v,y+v+u);
     mesh.push(...A,...B,...C,...A,...C,...D);
    }
    prev=[x,y];
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(mesh,3));g.computeVertexNormals();this.add(g,black,1);
 }
 mesh(material,name){
  const g=new T.BufferGeometry();
  for(const [key,v,n] of [['position',this.p,3],['normal',this.n,3],['finish',this.c,4]])
   g.setAttribute(key,new T.Float32BufferAttribute(v,n));
  g.setIndex(this.i);
  const mesh=new T.Mesh(g,material);mesh.name=name;
  return mesh;
 }
}

export function metal(noise){
 return new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{grain:{value:noise},day:{value:1},burn:{value:0},wheelX:{value:0},indicator:{value:0}},
  vertexShader:`
   attribute vec4 finish;
   varying vec4 surface;
   varying vec3 N,local,frameP;
   void main(){
    frameP=(modelMatrix*vec4(position,1.)).xyz;local=position;surface=finish;N=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec4 surface;
   varying vec3 N,local,frameP;
   uniform sampler2D grain;
   uniform float day,burn,wheelX,indicator;
   void main(){
    vec3 n=normalize(N);
    if(n.z<0.)n=-n;
    float r=length(local.xy);
    float angle=atan(local.y,local.x);
    vec3 patina=texture2D(grain,local.xy*3.1).rgb;
    float scuff=texture2D(grain,vec2(r*17.,local.y*.72)).b;
    vec3 ray=normalize(vec3(-.52,.81,.47));
    vec3 h=normalize(ray+vec3(0.,0.,1.));
    float key=max(dot(n,ray),0.);
    vec3 v=reflect(vec3(0.,0.,-1.),n);
    float strip=exp(-15.*abs(v.y+.16+.32*v.x))+.54*exp(-24.*abs(v.x-.45));
    float sun=pow(max(dot(h,n),0.),56.);
    float fres=pow(1.-n.z,3.);
    vec3 col=surface.rgb;
    float brush=.74+.24*patina.b+.26*scuff;
    float grit=fract(52.982*fract(dot(local.xy*460.,vec2(.06711,.005837))))-.5;
    float grainEdge=1.-smoothstep(.001,.005,length(fwidth(local.xy)));
    brush+=.16*grit*grainEdge;
    float light=.29+day*.71;
    if(surface.a<.5){
     // Polished turned surfaces pick up a cool sky, a narrow bright
     // opening, then a dark timber rail. Recesses retain warm bounce.
     float card=v.y+.24*v.x+.28*sin(angle*3.+.66)+.08*frameP.y;
     float sky=smoothstep(.06,.43,card);
     float window=exp(-13.*abs(card-.36))+.62*exp(-26.*abs(card+.41));
     float crown=pow(max(0.,cos(angle*2.-.96)),7.);
     float lower=pow(max(0.,cos(angle*3.+1.65)),15.);
     col*=brush*(.135+.54*key+.43*sky+.22*strip+.22*fres+.48*crown+.32*lower);
     col+=vec3(1.,.81,.59)*(sun*1.12+.26*window+.085*fres+.065*crown);
     col+=vec3(.1,.16,.2)*sky*.27;
    }else if(surface.a<1.5){
     col*=brush*(.65+.52*key);
     if(col.b>col.r){
      col*=.67+.58*patina.b;
      col+=vec3(.022,.064,.12)*pow(max(0.,dot(h,n)),15.);
     }
     col+=vec3(.42,.66,.98)*(.15*sun+.025*strip+.045*fres);
    }else if(surface.a<2.5){
     col*=.44+.45*key+.66*strip;
     col+=vec3(.58,.88,1.)*(sun+.56*fres+.46*pow(.5+.5*sin(3.*angle),9.));
    }else{
     float vein=1.-smoothstep(.0,.04,abs(patina.b-.5));
     col=mix(col,vec3(.66,.26,.054),burn)*(.52+.62*patina.b)+vec3(.67,.48,.16)*vein*.36;
    }
    vec2 p=frameP.xy;
    float ao=1.;
    if(frameP.z<.151){
     ao*=.44+.56*smoothstep(1.14,1.205,length(p-vec2(.008,-.02)));
     ao*=.4+.6*smoothstep(.119,.162,length(p-vec2(wheelX+.016,-.446)));
     ao*=.5+.5*smoothstep(.12,.21,abs(p.y+.01));
    }
    if(frameP.z<.16&&p.y<-.61){
     float indexDist=dot(p,vec2(cos(indicator),sin(indicator)));
     ao*=.53+.47*smoothstep(.005,.072,abs(indexDist-.017)+max(0.,length(p)-1.084));
     ao*=.76+.24*smoothstep(0.,.026,min(abs(r-1.05),abs(r-1.182)));
    }
    gl_FragColor=vec4(col*ao*light*mix(vec3(.88,.91,1.1),vec3(1.),day),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}
