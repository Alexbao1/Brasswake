import * as T from 'three';
import {metal,tau,black} from './metal.js';
import {arm,clock,hand,membrane,housing,drum,clampTab,reticle} from './instrument.js';

const radians=Math.PI/180;
const clamp=x=>Math.max(0,Math.min(1,x));
export function createSextantFrame(view){
 const {renderer}=view,size=new T.Vector2();
 const scene=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.01,8);
 lens.position.z=4;
 const mat=metal(view.noise);
 const attach=(part,name,parent=scene)=>{
  const m=part.mesh(mat,name);
  parent.add(m);
  return m;
 };
 attach(housing(),'分度架');
 const index=attach(arm(),'指标臂'),tips=attach(reticle(),'刻丝端');
 const film=attach(membrane(),'膜晶边');
 const tabs=[0,2.17,-2.17].map(a=>{
  const m=attach(clampTab(),'铜扣');
  m.rotation.z=a;
  return m;
 });
 const knob=attach(drum(),'微动轮');
 const watch=attach(clock(),'航钟');
 const hour=attach(hand(.118,.012,.111,black),'时针',watch);
 const minute=attach(hand(.177,.008,.123,black),'分针',watch);
 const second=attach(hand(.19,.004,.136,0xa52a18),'秒针',watch);
 let disposed=false;
 function draw(q){
  if(disposed||q.mount<1)return;
  renderer.getDrawingBufferSize(size);
  const w=size.x,h=size.y,r=Math.min(.385*h,.404*w);
  if(!(r>0))return;
  const extent=w/(2*r);
  lens.left=-extent;lens.right=extent;lens.top=.46*h/r;lens.bottom=-.54*h/r;
  lens.updateProjectionMatrix();
  const plate=q.mode==='plate',loaded=clamp(q.film??0);
  const alt=q.alt??0,thread=q.thread??0,seconds=q.clock??0;
  mat.uniforms.day.value=clamp(q.light??1);
  mat.uniforms.burn.value=plate?1:0;
  index.visible=!plate;
  index.rotation.z=(alt-45)*radians;
  tips.visible=plate;
  tips.rotation.z=thread*radians;
  film.visible=loaded>0;
  film.scale.setScalar(1+.027*(1-loaded));
  for(const m of tabs){
   const d=1.081+.085*(1-loaded);
   m.position.set(-d*Math.sin(m.rotation.z),d*Math.cos(m.rotation.z),.012*loaded);
  }
  // One revolution per arcminute. Use fractional turns only, including
  // negative settings, so a single arcsecond advances a physical tooth.
  const turns=(plate?thread:alt)*60;
  knob.rotation.z=(turns%1)*tau;
  knob.position.set(Math.min(1.244,extent-.119),-.425,.16);
  mat.uniforms.wheelX.value=knob.position.x;
  mat.uniforms.indicator.value=plate?thread*radians:index.rotation.z;
  watch.visible=plate;
  const scale=Math.min(1,(extent-1.11)/.85);
  watch.scale.setScalar(scale);
  watch.position.set(1.11+.584*scale,.437,.21);
  hour.rotation.z=-tau*(seconds%43200)/43200;
  minute.rotation.z=-tau*(seconds%3600)/3600;
  second.rotation.z=-tau*(seconds%60)/60;
  // Keep the optics colour buffer; only the new physical layer needs depth.
  const auto=renderer.autoClear;
  try{
   renderer.autoClear=false;
   renderer.clearDepth();
   renderer.render(scene,lens);
  }finally{renderer.autoClear=auto}
 }
 function dispose(){
  if(disposed)return;
  disposed=true;
  scene.traverse(m=>m.geometry?.dispose());
  scene.clear();mat.dispose();
 }
 return {draw,dispose};
}
