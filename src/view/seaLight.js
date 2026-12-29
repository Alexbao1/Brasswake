import {Color} from 'three';
import {smooth} from '../math.js';

// A sky is a very broad light source on choppy water. Only nearby solid
// objects need a second view. The sun is handled once, by the wave lobes.
export function mirrorStrength(quality,range,pitch){
 if(quality===0)return 0;
 const overhead=smooth((range-278)/155)*smooth((pitch-.6)/.31);
 return (1-overhead)*(1-smooth((range-355)/295));
}

// The clear background must be black *and* have zero coverage. The colour
// attachment then contains premultiplied object radiance, including at
// antialiased edges. No sky render, blur target or depth copy is needed.
export function drawReflectedObjects(o,renderer,mc){
 const {dome,mesh,stars,bank:{rain}}=o,shadow=renderer.shadowMap;
 const target=renderer.getRenderTarget(),auto=shadow.autoUpdate;
 const sea=mesh.visible,sky=dome.visible,night=stars?.visible,wet=rain.visible;
 const background=o.scene.background;
 const original=renderer.getClearColor(o.clearBeforeReflection??=new Color());
 const alpha=renderer.getClearAlpha();
 try{
  dome.visible=rain.visible=mesh.visible=false;
  if(stars)stars.visible=false;
  o.scene.background=null;
  shadow.autoUpdate=false;
  renderer.setRenderTarget(o.target);
  renderer.setClearColor(0,0);
  renderer.clear();
  renderer.render(o.scene,mc);
 }finally{
  renderer.setRenderTarget(target);
  renderer.setClearColor(original,alpha);
  o.scene.background=background;
  shadow.autoUpdate=auto;
  mesh.visible=sea;dome.visible=sky;rain.visible=wet;
  if(stars)stars.visible=night;
 }
}

// d = eye range in metres. rough and cloud follow the actual front.
// The mixed normal drops unresolved ripples with distance, retaining the
// signed wave slope. Varying it never draws a second cloud or solar disc.
export const seaReflection=`
    float wideWater=smoothstep(62.,580.,d);
    // Integer winding keeps the extra capillary band continuous when
    // currents[] wrap or the floating origin follows the flagship.
    vec2 sheet=local*.0059+currents[0];
    vec2 facets=vec2(dot(sheet,vec2(7.,-5.)),dot(sheet,vec2(1.,2.)))+
                .061*vec2(sh.y+.65*sh.z,sh.x-.73*sh.w)+.108*vec2(a.b-.5,b.b-.5);
    vec3 chopField=texture2D(seaNoise,facets,1.4*fastSea).rgb-.5;
    float faceted=(1.-.72*haven)*(.46+.54*lee)*(.62+.38*min(1.,energy))*(1.-.65*foam);
    vec2 grain=(vec2(.82,-.53)*chopField.b+.63*vec2(b.b-.5,c.b-.5))*
              (1.-smoothstep(1.65,6.4,px))+.63*chopField.rg;
    // Discontinuous lifts only where a group of advancing short waves
    // catches a wind ripple. Do not outline a whole train of sines.
    float gather=smoothstep(-.1,.85,.14*sh.x+.16*sh.w+.13*ss.x*visibleSea.x+.57*b.b+.43*c.b);
    float fold=(.53*chopField.b+.31*(b.b-.5)+.73*(c.b-.5)+.45*(e.b-.5));
    fold*=gather*(1.-smoothstep(1.45,4.7,px+.86*fastSea));
    n.xz-=faceted*vec2(seaX.x,seaZ.x)*fold*(.49+.32*rough);
    n.xz+=faceted*(.23+.045*wideWater+.074*rough)*grain;
    n=normalize(n);
    vec3 broadNormal=normalize(vec3(-slope.x*lee,1.,-slope.y*lee));
    vec3 skyNormal=normalize(mix(n,broadNormal,.19*wideWater));
    float nv=clamp(dot(skyNormal,view),0.,1.);
    float glancing=pow5(1.-nv);
    float skyUp=smoothstep(-.24,.91,reflect(-view,skyNormal).y);
    float coverSky=clamp(.72*cloud+.28*rough,0.,1.);
    vec3 skylight=mix(vec3(.16,.395,.635)*tint*(1.-.925*night),fogColor,.12+.62*coverSky);
    vec3 ambientSea=mix(fogColor,skylight,.22+.78*skyUp);
    float skyWeight=(.022+.35*glancing)*(1.-.39*rough)*(1.-.42*wideWater);
    vec3 localReflection=vec3(0.);
    float objectWeight=0.;
    if(mirrorOn>.001){
     vec2 uv=reflectionCoord.xy/max(.001,reflectionCoord.w)*.5+.5;
     vec2 localNormal=n.xz+(c.gr-.5)*.13+(b.rg-.5)*.09+.27*grain;
     uv+=localNormal*vec2(.073,.115)*(.56+.72*smoothstep(0.,1.,view.y)+.83/(1.+.01*d));
     float edge=smoothstep(.39,.499,max(abs(uv.x-.5),abs(uv.y-.5)));
     vec4 castImage=texture2D(mirrorTex,uv);
     // Restrict mirror coverage to small, wind-broken facets near objects.
     float piece=smoothstep(.34,.71,.42*e.b+.33*b.b+.25*g.b+.17*peak+.34*chopField.b);
     float contactGain=mirrorOn*(1.-edge)*(1.-smoothstep(140.,510.,d))*
                       (.13+.72*piece)*(1.-.56*rough)*(1.-foam);
     objectWeight=(.064+.70*glancing)*contactGain;
     localReflection=castImage.rgb*objectWeight;
     objectWeight*=clamp(castImage.a,0.,1.);
    }
    float nh=clamp(dot(n,normalize(sunDir+view)),0.,1.);
    float coarse=smoothstep(.13,1.75,px);
    float glitter=pow(nh,mix(560.,177.,coarse))*mix(1.78,.49,coarse)+
                  pow(nh,1300.)*3.33*(1.-coarse)+pow(nh,49.)*.095;
    vec3 sparkle=sunColor*glitter*(1.-.84*cloud)*(1.-.65*foam);
`;

// Short darkening below a crest and a directional lit face stay attached
// to the simulated swell even in the low tier with the planar pass off.
export const seaLighting=`
    float ridgeLight=dot(broadNormal,sunDir)-sunDir.y;
    float waveLight=clamp(1.32*ridgeLight-.148*wideWater*peak,-.31,.27)*(.58+.42*directGain);
    // At fleet scale preserve moving, broken wave faces rather than
    // exaggerating the repeating sinusoidal height into parallel bands.
    float facetLight=dot(grain,vec2(.44,-.32))+.17*(b.b-a.b);
    waterColor*=1.+waveLight+faceted*clamp(facetLight,-.36,.34)*(.51-.19*wideWater);
    waterColor*=mix(vec3(1.),vec3(.42,.58,.68),(.42+.58*wideWater)*(1.-shallows)*(1.-.68*rough));
    float rimLit=smoothstep(.157,.394,abs(fold)+.84*ridgeLight)*faceted;
    waterColor+=vec3(.045,.078,.085)*rimLit*sunlit*(1.-.66*rough);
    float edgeFlash=smoothstep(.10,.25,1.46*ridgeLight+grain.x*.21-.12*grain.y);
    waterColor+=vec3(.049,.085,.093)*edgeFlash*sunlit*faceted*(1.-.73*rough);
    waterColor=mix(waterColor,ambientSea,skyWeight*(1.-.71*foam));
    waterColor=waterColor*(1.-objectWeight)+localReflection+sparkle;
`;
