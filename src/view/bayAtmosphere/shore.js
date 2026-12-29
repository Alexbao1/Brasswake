// The harbour and the travelling landscape both stream through ShoreLighting.
// Give this visit its own program so no compiled uniform or triplanar sample
// remains on the ordinary shore material. Street meshes can derive from this
// skin and retain the standard sun, roof-height and material hooks.
const granite=`
 vec3 agg=grain3(p*.133+grains*.115,w)-.5;
 vec3 fine=grain3(p*.447+mass*.11,w)-.5;
 float strataY=folded+1.31*grains.b+.45*agg.b+.19*fine.y;
 float vC=abs(fract(.361*strataY+.17*agg.z+.36*grains.b)-.5);
 float fissure=(1.-smoothstep(.003,.02+fwidth(vC)*.64,vC))*(1.-smoothstep(.11,.29,fwidth(vC)));
 float crag=clamp(.41+.89*grains.b+1.1*agg.b+.46*mass.b,.09,1.);
 float moss=smoothstep(.12,.56,.36*slope.y+.34*grains.g+.39*agg.b+.21*fine.b+.55*mass.b-.03);
 float lich=smoothstep(.63,.89,agg.b*.77+grains.b*.26+.5+.41*fine.g);
 float tide=smoothstep(.42,2.6,p.y+.89*grains.b+agg.b*.37);
 vec3 stoneFace=diffuseColor.rgb*vec3(.841,.895,.96);
 stoneFace=max(stoneFace,vec3(.046,.051,.059)*(.8+.4*crag));
 stoneFace*=clamp(.99+1.08*agg.b+.84*fine.b+.31*grains.g,.31,1.91);
 stoneFace=mix(stoneFace,vec3(.098,.124,.053)*(.74+.91*crag+.74*agg.g),moss*tide*.69);
 stoneFace*=mix(vec3(.286,.403,.361),vec3(1.),tide);
 stoneFace+=vec3(.153,.134,.061)*lich*tide;
 stoneFace*=1.-.58*fissure*crag;
 diffuseColor.rgb=mix(diffuseColor.rgb,stoneFace,bayShore);
 reliefHeight+=bayShore*(.413*agg.b+.153*fine.b-.137*fissure*crag);
 finish=mix(finish,.82-.53*wet,bayShore);
`;
const tiles=`
 float enamel=pow(clamp(1.-abs(N.y),0.,1.),2.);
 float dried=smoothstep(.28,.92,texture2D(shoreNoise,p.xz*.054).b);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.97,1.045,1.035)*(.94+dried*.14),bayShore);
 finish=mix(finish,.45+.14*enamel,bayShore);
`;
const salt=`
 float salty=1.-smoothstep(.59,3.86,p.y+1.97*dust.b+.91*chips);
 vec3 stain=mix(vec3(1.031,1.026,1.018),vec3(.215,.291,.171),salty);
 diffuseColor.rgb*=mix(vec3(1.),stain*(.988+.34*dust.r+.13*chips-.26*gap),bayShore);
 finish=mix(finish,.84-.47*tide,bayShore);
`;
const plank=`
 float strake=.5+texture2D(shoreNoise,timber*vec2(.088,1.126)+dust.gr*.041).b;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.927,.979,1.01)*(.37+.63*strake-.144*cut),bayShore);
 reliefHeight+=bayShore*.013*strake;
 finish=mix(finish,mix(.28,.63,smoothstep(.29,2.12,p.y+.21*dust.g)),bayShore);
`;

// Street shells survive a resize and may finish compiling afterwards.
// Keep their two uniform bindings stable for the life of the base skin.
const skins=new WeakMap();
function makeSkin(source){
 const weight={value:0},sunlight={value:0};
 const material=source.clone(),prior=source.onBeforeCompile;
 const key=source.customProgramCacheKey()+'-bay-rock-1';
 material.customProgramCacheKey=()=>key;
 material.onBeforeCompile=(shader,renderer)=>{
  prior.call(source,shader,renderer);
  shader.uniforms.bayShore=weight;shader.uniforms.baySunlight=sunlight;
  shader.fragmentShader='uniform float bayShore,baySunlight;\n'+shader.fragmentShader
   .replace('finish=.89-.41*wet;','$&'+granite)
   .replace('finish=.57;','$&'+tiles)
   .replace('finish=.86-.29*tide;','$&'+salt)
   .replace('finish=.72;','$&'+plank)
   .replace('if(k==4.)totalEmissiveRadiance+=pigment*2.13;',
            'if(k==4.)totalEmissiveRadiance+=pigment*mix(2.13,.41,baySunlight);');
 };
 const skin={weight,sunlight,material};
 skins.set(source,skin);
 return skin;
}

export function createBayShore(view){
 const lighting=view.shoreLighting,source=lighting?.material;
 if(!source?.isMeshStandardMaterial)return null;
 const {material,weight,sunlight}=skins.get(source)??makeSkin(source);
 const batches=[],base=[];
 // ShoreLighting can be partway through the three original batches.
 // Never take over a custom town or a piece of architecture added later.
 function bind(mesh){
  if(!mesh?.isMesh||mesh.material!==source&&mesh.material!==view.material)return;
  batches.push(mesh);base.push(mesh.material);mesh.material=material;
 }
 function attach(w,day){
  weight.value=w;sunlight.value=day;
  if(lighting.material===source)lighting.material=material;
  const root=lighting.root?.name==='Harbour 0'?lighting.root:view.islands?.children.find(o=>o.name==='Harbour 0');
  if(!root)return;
  const town=root.children.find(o=>o.name==='Town'),pier=root.children.find(o=>o.name==='Inner basin');
  bind(town?.children[0]);bind(town?.children[1]);bind(pier?.children[0]);
 }
 function restore(){
  weight.value=sunlight.value=0;
  if(lighting.material===material)lighting.material=source;
  for(let i=0;i<batches.length;i++)if(batches[i].material===material)batches[i].material=base[i];
  batches.length=base.length=0;
 }
 return {attach,restore,dispose(){
  restore();
  material.dispose();
 }};
}
