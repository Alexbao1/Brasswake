// Single-frame reconstruction after the HDR MSAA resolve. All taps are
// inside one pixel of this fragment; no reprojection, second pass or UI.
export const edgeResolve=`
 uniform bool edgeEnabled;

 // Bounded contrast stops a single hot sample dominating its neighbours.
 // Mixing the fourth component with the same weights lets us recover
 // scene-linear RGB, without separately clipping any one colour channel.
 vec4 edgeSample(vec3 rgb){
  float light=max(0.,dot(rgb,vec3(.25,.65,.10)));
  return vec4(rgb,1.)/(1.+5.*light);
 }
 vec3 resolveEdges(vec3 source,vec2 uv,float z){
  if(!edgeEnabled)return source;
  vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
  vec4 m=edgeSample(source);
  vec4 l=edgeSample(texture2D(mainMap,uv-dx).rgb);
  vec4 r=edgeSample(texture2D(mainMap,uv+dx).rgb);
  vec4 b=edgeSample(texture2D(mainMap,uv-dy).rgb);
  vec4 t=edgeSample(texture2D(mainMap,uv+dy).rgb);
  float low=min(min(l.a,r.a),min(t.a,b.a));
  float high=max(max(l.a,r.a),max(t.a,b.a));
  float contrast=max(high,m.a)-min(low,m.a);
  if(contrast<=.058)return source;

  // Stars and distant sky lights are real point sources. A sky sample
  // beside a partially covered stay may still need reconstruction.
  if(z>.96*farZ){
   float nearDepth=min(min(linearZ(uv-dx),linearZ(uv+dx)),min(linearZ(uv-dy),linearZ(uv+dy)));
   if(nearDepth>.96*farZ)return source;
  }

  vec4 tl=edgeSample(texture2D(mainMap,uv-dx+dy).rgb);
  vec4 tr=edgeSample(texture2D(mainMap,uv+dx+dy).rgb);
  vec4 bl=edgeSample(texture2D(mainMap,uv-dx-dy).rgb);
  vec4 br=edgeSample(texture2D(mainMap,uv+dx-dy).rgb);
  // A lone neighbouring glint is not evidence of a line. Suppress it
  // at its own pixel, never scatter it into the surrounding material.
  vec4 crossDelta=abs(vec4(l.a,r.a,b.a,t.a)-m.a);
  vec4 cornerDelta=abs(vec4(tl.a,tr.a,bl.a,br.a)-m.a);
  float support=dot(crossDelta+cornerDelta,vec4(1.))-max(high-m.a,m.a-low);
  float connected=smoothstep(.15*contrast,.65*contrast,support);
  // Compare parallel differences rather than a gradient at the centre:
  // the two edges of a one-pixel rope have opposite gradients.
  float gx=abs(tl.a-t.a)+abs(tr.a-t.a)+abs(l.a-m.a)+abs(r.a-m.a)+abs(bl.a-b.a)+abs(br.a-b.a);
  float gy=abs(tl.a-l.a)+abs(bl.a-l.a)+abs(t.a-m.a)+abs(b.a-m.a)+abs(tr.a-r.a)+abs(br.a-r.a);
  float axis=(gx-gy)/(gx+gy);
  vec4 pair=mix(l+r,b+t,smoothstep(-.34,.34,axis));
  // Retain contrast on slanted, single-sample runs. Avoid a hard axis
  // switch as rigging rotates through 45 degrees.
  float down=abs(tl.a-m.a)+abs(m.a-br.a)+abs(l.a-b.a)+abs(t.a-r.a);
  float up=abs(tr.a-m.a)+abs(m.a-bl.a)+abs(r.a-b.a)+abs(t.a-l.a);
  float diag=(down-up)/max(.001,down+up);
  float slant=(1.-smoothstep(.04,.31,abs(axis)))*smoothstep(.17,.81,abs(diag));
  pair=mix(pair,diag>0.?tr+bl:tl+br,.60*slant);
  float glint=min(low,min(min(tl.a,tr.a),min(bl.a,br.a)))-m.a;
  float blend=connected*smoothstep(.058,.17,contrast)*(.48-.08*smoothstep(.10,.32,glint));
  // Do not spread a very dark, fully covered sample into two light
  // adjacent pixels just as its coverage switches to the next row.
  float ink=smoothstep(.33,.62,high-max(m.a,low));
  vec4 result=mix(m,.5*pair,blend*(1.-.52*ink));
  // On bright backgrounds all four coverage samples can land on the
  // same hairline at once. Ease only a dark peak between two matching
  // flanks. Broad silhouettes and contact boundaries have no such peak.
  vec2 crest=m.a-vec2(max(l.a,r.a),max(b.a,t.a));
  vec2 match=vec2(length(l.rgb-r.rgb),length(b.rgb-t.rgb));
  vec2 thin=smoothstep(vec2(.16),vec2(.49),crest)*(1.-smoothstep(vec2(.025),vec2(.18),match));
  vec4 flank=mix(l+r,b+t,smoothstep(-.14,.14,thin.y-thin.x));
  result=mix(result,.5*flank,.115*max(thin.x,thin.y));
  return result.rgb/result.a;
 }
`;
