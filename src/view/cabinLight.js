import * as T from 'three';

const lights=new WeakMap();
// Bounds around the occupied part of each tool, in metres from its
// interaction point. Exclude counters, shelves, floor and the aft wall.
const envelope={
 lamp:[.181,.219,.181],book:[.335,.094,.216],spy:[.354,.111,.111],
 log:[.334,.087,.253],chart:[.831,.087,.471],glass:[.12,.36,.393],
 hold:[.172,.204,.131],bell:[.246,.193,.246]
};

// Sample the actual geometry once per inspected tool. Keep only creases,
// not triangle diagonals. The pivoting lens keeps its own local frame.
function contour(model,tool){
 // Follow the rear lip of the actual barrel, excluding the glass,
 // graduated scale and moving needle.
 if(tool.head?.userData.lip){
  const {start,end,sides}=tool.head.userData.lip;
  const p=tool.head.geometry.attributes.position,line=[];
  for(let i=start;i<end;i+=6*sides){
   let rear=i;
   for(let j=i+6;j<i+6*sides;j+=6)if(p.getX(j)<p.getX(rear))rear=j;
   for(const j of [rear,rear+4])line.push(p.getX(j),p.getY(j),p.getZ(j));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(line,3));
  return g;
 }
 const [x,y,z]=tool.point,[a,b,c]=envelope[tool.key],triangles=[];
 const {main,helmSeat:{shell}}=model.userData;
 const meshes=tool.key==='lamp'?[shell]:tool.key==='book'?[shell,main]:[main];
 for(const mesh of meshes){
  const p=mesh.geometry.attributes.position.array;
  for(let i=0;i<p.length;i+=9){
   let j=i;
   for(;j<i+9;j+=3)if(Math.abs(p[j]-x)>a||Math.abs(p[j+1]-y)>b||Math.abs(p[j+2]-z)>c)break;
   if(j===i+9)for(let h=i;h<j;h++)triangles.push(p[h]);
  }
 }
 const subset=new T.BufferGeometry();
 subset.setAttribute('position',new T.Float32BufferAttribute(triangles,3));
 const edges=new T.EdgesGeometry(subset,42);
 subset.dispose();
 // Ignore ledger strokes, map hatching and individual rivets. The line
 // should lead the eye to an object, not illuminate all its inscriptions.
 const p=edges.attributes.position.array;
 const limit=({book:.12,chart:.28,log:.23,glass:.013})[tool.key]??.045;
 let end=0;
 for(let i=0;i<p.length;i+=6){
  if(Math.hypot(p[i]-p[i+3],p[i+1]-p[i+4],p[i+2]-p[i+5])<limit)continue;
  p.copyWithin(end,i,i+6);end+=6;
 }
 edges.setAttribute('position',new T.BufferAttribute(p.slice(0,end),3));
 return edges;
}

// The source lantern already has emissive glass baked into the cabin
// batch. Relight only its panes and nearby joinery, without changing the
// light count (or recompiling every other material in the scene).
function lantern(shell,lamp){
 const source=shell.material,material=source.clone();
 delete material.userData.sharedSkin;
 const level={value:0},point={value:new T.Vector3(...lamp.point)};
 const compile=source.onBeforeCompile,key=source.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'-storm-lamp-1';
 material.onBeforeCompile=(s,renderer)=>{
  compile.call(source,s,renderer);
  s.uniforms.cabinLight=level;s.uniforms.cabinPoint=point;
  const kind=/attribute\s+float\s+kind\s*;/.test(s.vertexShader)?'':'attribute float kind;\n';
  s.vertexShader=kind+'uniform vec3 cabinPoint; varying vec4 toLantern;\n'+s.vertexShader.replace(
   '#include <project_vertex>',`#include <project_vertex>
    toLantern=vec4(mat3(modelViewMatrix)*(cabinPoint-position),kind);`);
  s.fragmentShader='uniform float cabinLight; varying vec4 toLantern;\n'+s.fragmentShader
   .replace('lightMask*2.13','lightMask*2.13*step(.0625,dot(toLantern.xyz,toLantern.xyz))')
   .replace('#include <opaque_fragment>',`
    float lampD2=dot(toLantern.xyz,toLantern.xyz);
    if(lampD2<.0625 && abs(toLantern.w-4.)<.1){
     // Smoked amber glass remains visible by daylight when unlit.
     outgoingLight=outgoingLight*.18+vec3(1.,.48,.113)*cabinLight*2.1;
    }else if(cabinLight>0. && lampD2<13.69){
     float incidence=max(0.,dot(normal,toLantern.xyz)*inversesqrt(max(.0001,lampD2)));
     float reach=(1.-smoothstep(4.,13.69,lampD2))/(.43+lampD2);
     outgoingLight+=vec3(1.,.48,.15)*cabinLight*reach*(.16+.84*incidence)
       *(.14+diffuseColor.rgb)*1.92;
    }
    #include <opaque_fragment>`);
 };
 shell.material=material;
 return {source,material,level};
}
function install(model,seat,lamp){
 const {source,material,level}=lamp?lantern(seat.shell,lamp):{level:{value:0}};
 const line=new T.LineBasicMaterial({color:0xffd68b,transparent:true,opacity:.38,depthWrite:false});
 // Bias only enough to bring a crease off its own surface. Leave depth
 // testing on so that a rail, door or table can still occlude the object.
 line.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n gl_Position.z-=.000045*gl_Position.w;');
 };
 const edges=new Map();
 return {model,seat,source,material,level,line,edges,focus:null};
}

export function updateCabinLight(view,ship,lit,focus,t,night){
 let state=lights.get(view);
 const model=ship?.model,seat=model?.userData.helmSeat,tools=seat?.walk?.tools;
 if(state&&state.model!==model){clearCabinLight(view);state=null}
 if(!tools)return;
 if(!state){
  const lamp=tools.find(o=>o.key==='lamp');
  if(lamp&&!seat.shell?.material?.isMeshStandardMaterial)return;
  if(!lamp&&!tools.some(o=>o.head))return;
  lights.set(view,state=install(model,seat,lamp));
 }
 const time=Number.isFinite(t)?t:0;
 const flicker=view.ocean?.bank?.reducedMotion?0:.021*Math.sin(4.7*time)+.012*Math.sin(7.1*time);
 state.level.value=lit?(night?1.28:.73)*(1+flicker):0;
 state.line.opacity=night?.29:.37;
 if(state.focus===focus)return;
 state.focus=focus;
 if(state.mark)state.mark.visible=false;
 const tool=tools.find(o=>o.key===focus);
 if(!tool||!Object.hasOwn(envelope,focus))return;
 if(!state.edges.has(focus))state.edges.set(focus,contour(model,tool));
 const geo=state.edges.get(focus);
 if(!geo.attributes.position.count)return;
 if(!state.mark){
  const mark=state.mark=new T.LineSegments(geo,state.line);
  mark.name='器物棱光';mark.raycast=()=>{};
 }else state.mark.geometry=geo;
 const parent=tool.head??model;
 if(state.mark.parent!==parent)parent.add(state.mark);
 state.mark.visible=true;
}

export function clearCabinLight(view){
 const state=lights.get(view);
 if(!state)return;
 lights.delete(view);
 if(state.material&&state.seat.shell.material===state.material)state.seat.shell.material=state.source;
 state.mark?.removeFromParent();
 for(const geometry of state.edges.values())geometry.dispose();
 state.material?.dispose();state.line.dispose();
}
