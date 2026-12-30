import {longRadius,shortRadius} from './retina.js';

// The samplers below are in physical plate units. The film moves in the
// frame, the negative is fixed to the plate and only the hair rotates.
export const printShader=/* glsl */`
const vec2 axes=vec2(${longRadius},${shortRadius});
const vec3 amber=vec3(1.,.625,.248),frost=vec3(.56,.90,1.);
uniform vec2 orbit,needle;
uniform float magnifier;
uniform sampler2D tissue,grain;
float sq(float t){return t*t;}
float line(float width,float d){return exp2(-sq(d/width));}
vec2 turn(vec2 p,vec2 a){return vec2(dot(a,p),dot(vec2(a.y,-a.x),p));}
vec4 stock(vec2 p,float level){return textureLod(tissue,.5+.5*p,level);}
vec4 silk(vec2 p){return textureLod(grain,p,0.);}
float fleck(vec2 p){return textureLod(grain,p,1.45).b-.5;}
float veil(vec2 p){
 // Strands of gas curl around the equator of the tilted debris cloud.
 vec2 m=p*vec2(.68,1.28);
 m+=vec2(fleck(m*.74),fleck(m*.65+.27))*.39;
 vec2 a=vec2(fleck(m*1.23),fleck(m*1.52-.28));
 m+=a*.046;
 float band=fleck(m)+.19*fleck(m*1.83)+.09*fleck(m*3.17);
 return .24*line(.032,band)+.56*line(.093,band+.06)+.19*line(.017,band-.057);
}
vec3 fibres(vec2 p,float r,vec2 fibres,float dry,float light){
 float border=smoothstep(.70,1.,r);
 float n=fleck(p*.82)+.37*fleck(.52*p.yx);
 float rim=line(.071+.042*n,1.006-r);
 float ray=line(.084,1.-r+.069*n);
 vec3 wet=mix(vec3(.052,.62,.48),vec3(.83,.84,.37),smoothstep(-.49,.32,dot(p,vec2(-.78,.52))+1.4*n));
 vec3 tint=mix(wet,amber,dry);
 vec3 vein=mix(frost,vec3(1.,.78,.36),smoothstep(-.48,.42,n*3.+.32-p.x*.27+dry));
 float branches=fibres.r*(.51+.87*ray+.45*n);
 float pale=fibres.g*(.29+.23*dry+.18*n);
 float edge=border*(.42+1.6*rim)*(.12+.55*max(0.,.3+n));
 vec3 color=vein*(branches+pale)*(.61+.52*light)+tint*edge*(1.15-.71*dry);
 color+=vec3(1.,.81,.47)*line(.0037,.991-r+.003*n)*(.39+.20*n);
 return color;
}
// A clump of condensed silver at each extremity is still a part of the
// negative. It follows the orbit, including when the hair is far off it.
vec3 deposit(vec2 p,float lod,float detail,float pixel,float dry){
 vec2 f=turn(p,orbit);
 if(abs(f.x)>1.||abs(f.y)>.59)return vec3(0.);
 vec2 mark=stock(f,lod).ba;
 vec2 d=f/axes;
 float rad=length(d);
 vec2 tip=vec2(abs(f.x)-axes.x,f.y);
 float cusp=length(tip);
 float n=fleck(f*.91)+.52*fleck(f*1.81+.41);
 float flank=clamp(.78-2.07*f.y,.32,1.34);
 float knot=line(.12,cusp)+line(.046,cusp);
 float warp=n*.037+.009*fleck(f*5.2);
 float band=(rad-1.)*axes.y+warp;
 float body=line(.015,band)+.55*line(.032,band);
 float breadth=line(.064,band);
 float silver=(.10+.16*n)*body+.048*breadth+.052*line(.005,band);
 float frostDot=pow(max(0.,(silk(f*1.85).a-.58)*2.3),3.);
 float flecks=(.37*mark.x+1.12*mark.y)*(.86+.83*n)+frostDot*body;
 float grainPop=mix(1.,.48+1.08*silk(f*(4.+detail*17.)).a,detail);
 float trail=(flank*(silver+.22*flecks)+.65*flecks)*grainPop;
 vec3 glow=mix(vec3(.74,.73,.93),vec3(1.,.65,.33),dry);
 vec3 color=glow*(.051*knot+.065*breadth+.147*line(.21,cusp))*(1.-.82*dry);
 vec3 dust=mix(vec3(1.,.95,.94),vec3(1.,.784,.53),min(1.,.31+knot*.27+dry*.61));
 float clump=clamp(.89+1.97*n,.31,1.34);
 color+=dust*(trail*clump*(.98-.42*dry)+.042*knot);
 color+=vec3(1.,.97,.87)*(.28+.18*knot)*mark.y;
 color*=mix(1.,dry>.5?.19:.46,detail);
 // The last, much finer grain is the optical centre of the luminous knot.
 // Integrate it over one pixel until the cylindrical reading lens resolves it.
 float width=max(.000006,pixel*.70);
 float core=line(width,tip.y)*line(max(.0025,pixel),tip.x);
 float halo=line(width*3.6,tip.y)*line(max(.0047,1.7*pixel),tip.x);
 if(detail>.8){
  // The emulsion coating has its own, finer grain under a loupe. Keep
  // the grain in plate coordinates when the two lenses move over it.
  vec2 mineral=vec2(tip.x*21.,tip.y*340.);
  vec4 flake=silk(mineral);
  color+=vec3(.19,.135,.084)*(.82*flake.b+flake.a-.78)*line(.042,cusp);
 }
 color+=vec3(1.,.98,.87)*(core*1.21+.31*halo+(.23-.18*detail)*line(.007,cusp));
 float fringe=1.-smoothstep(.904,1.,abs(f.x));
 return color*fringe*(1.-smoothstep(.37,.59,abs(f.y)));
}
vec3 developed(vec2 p,float lod,float detail,float pixel){
 float r=length(p);
 vec2 f=stock(p,lod).rg;
 vec2 g=p+fleck(.74*p)*.084;
 float coarse=fleck(.48*g)+.37*fleck(g*2.17);
 float fine=silk(p*(.94+detail*11.)).a-.5;
 float velvet=veil(g*1.35);
 vec3 base=vec3(.418,.275,.196)+vec3(.112,.106,.085)*(.62-.84*p.y-.58*p.x);
 base+=vec3(1.,.906,.778)*(.138*coarse+.026*fine+.037*velvet);
 base+=vec3(.10,.081,.038)*line(.37,r-.76);
 base=mix(base,vec3(.31,.14,.061),.38*smoothstep(.93,1.,r));
 base+=fibres(p,r,f,1.,lightness)*.81;
 base*=1.-detail*.37;
 if(dot(orbit,orbit)>.5){
  base+=deposit(p,lod,detail,pixel,1.);
  base+=vec3(1.,.92,.76)*(.82*line(.009,r)+.16*line(.027,r));
 }
 return base;
}
vec3 readPlate(vec2 p,float r,float px,float lod){
 float across=dot(p,vec2(needle.y,-needle.x)),along=dot(p,needle);
 float side=sign(along);
 vec2 local=vec2(across,along-side*.638);
 float g=length(local),opening=.272;
 bool inspect=magnifier>1.1&&g<opening;
 vec3 c;
 if(inspect){
  // Opposed optical comparators ride the movable hair, NOT either bright
  // endpoint. A cylindrical centre strip increases transverse power: a
  // small displacement is legible without moving a mark to the thread.
  float gain=1./magnifier;
  float scale=magnifier>8.?(.00071+.78*sq(across)):gain;
  float footprint=magnifier>8.?(.00071+2.34*sq(across)):gain;
  vec2 at=vec2(needle.y,-needle.x)*(across*scale)+needle*(side*axes.x+local.y*gain);
  c=developed(at,0.,magnifier>8.?1.:.67,px*footprint);
  c*=1.-.37*smoothstep(opening*.83,opening,g);
  c+=vec3(.21,.31,.40)*line(.004,g-opening+.019)*max(0.,local.y*2.2-.84*local.x);
 }else{
  c=developed(p,lod,0.,px);
  if(magnifier>1.1){
   float a=dot(local,vec2(-1.36,2.1));
   c*=1.-.38*line(.018,g-opening-.012);
   vec3 bevel=vec3(.21,.11,.04)+vec3(.82,.59,.22)*(.42+.38*a+.41*line(.002,g-opening-.004));
   c=mix(c,bevel,1.-smoothstep(.007,.007+px,abs(g-opening-.009)));
  }
 }
 float h=(inspect?1.54:.84)*px;
 float cut=1.-smoothstep(h-.59*px,h+.59*px,abs(across));
 c+=vec3(.25,.173,.092)*line(.52*px,across-h-.59*px);
 return mix(c,vec3(.052,.024,.013),.955*cut);
}
`;
