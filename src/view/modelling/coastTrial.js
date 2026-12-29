// Opt-in on a fresh shoreMaterial only. Uses the existing mipmapped noise tile.
export function coastTrial(mat){
 const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'-coast-v1';
 mat.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  const inject=(anchor,code)=>{
   if(!shader.fragmentShader.includes(anchor))throw Error('shoreMaterial changed: '+anchor);
   shader.fragmentShader=shader.fragmentShader.replace(anchor,anchor+'\n'+code);
  };
  inject('reliefHeight=.98*mass.b+.44*grains.b-.108*layers-.095*crack;',`
   // Gravity-aligned erosion, smoothly blended across the faces.
   vec3 q=p*vec3(.046,.006,.046)+mass.b*.009;
   float flutes=texture2D(shoreNoise,q.yz,2.5).b*w.x+
                texture2D(shoreNoise,q.xy,2.5).b*w.z-.5*(w.x+w.z);
   float channel=cliff*smoothstep(-.04,.29,flutes)*closeIn;
   diffuseColor.rgb*=max(.64,1.+cliff*(.2*layers-.54*mottle+.08)-.32*channel);
   reliefHeight=reliefHeight*mix(1.,.105,cliff)-.048*channel;
  `);
  inject('finish=.72;',`
   float fibre=texture2D(shoreNoise,timber*vec2(.11,1.72)+dust.gr*.041).b-.5;
   float nearWood=1.-smoothstep(5.,32.,length(vViewPosition));
   float stain=(texture2D(shoreNoise,timber*.072).b-.5)*closeIn;
   diffuseColor.rgb*=1.+.26*stain+.34*fibre*nearWood;
   finish=clamp(.69+.22*stain+.19*fibre*nearWood,.47,.86);
   reliefHeight+=.005*fibre*nearWood;
  `);
 };
 mat.needsUpdate=true;
 return mat;
}

