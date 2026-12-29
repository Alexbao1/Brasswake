import { clamp, lerp, smooth } from '../math.js';

// Profiles in fractions of length / beam at the ten body stations from tail to nose.
// Separate profiles allow a ray's broad, flat skull and a singer's raised melon to
// pass through the very same workshop and fire-control routines.
const shapes={
 garden:{
  axis:[.049,.047,.037,.052,.048,.05,.054,.055,.067,.048,.048],
  girth:[.134,.513,.878,.953,.984,1,.975,.919,.713,.429,.001],
  outline:[.041,.501,.789,.932,.975,.99,1,.96,.836,.518,.001],
  height:.116,span:.614,top:.142,banks:[-.295,.295],placements:[-.295,-.153,.153,.295],bearing:1.326
 },
 revel:{
  axis:[.07,.06,.047,.056,.061,.061,.057,.065,.067,.073,.057],
  girth:[.119,.539,.834,.981,1,.943,.879,.821,.711,.419,.001],
  outline:[.097,.527,.853,.952,1,.969,.853,.749,.612,.346,.001],
  height:.106,span:.642,top:.121,banks:[-.221,.238],bearing:1.374
 },
 crab:{
  axis:[.047,.053,.059,.074,.079,.081,.079,.076,.074,.061,.046],
  girth:[.03,.337,.736,.916,.994,1,.983,.919,.698,.405,.001],
  outline:[.03,.463,.762,.924,.988,1,.957,.878,.717,.48,.001],
  height:.116,span:.612,top:.069,banks:[-.274,.261],bearing:1.322
 },
 diver:{
  axis:[.061,.048,.044,.038,.038,.033,.037,.041,.049,.06,.073],
  girth:[.098,.259,.617,.812,.974,1,.964,.886,.714,.516,.002],
  outline:[.08,.397,.641,.831,.975,1,.995,.934,.811,.622,.002],
  height:.108,span:.744,top:.084,banks:[-.241,.245],bearing:1.218
 },
 nautilus:{
  axis:[.041,.054,.065,.067,.069,.069,.068,.067,.059,.055,.068],
  girth:[.064,.332,.591,.866,.941,1,1,.979,.921,.673,.001],
  outline:[.026,.518,.788,.911,.985,1,.998,.978,.884,.644,.001],
  height:.128,span:.65,top:.16,banks:[-.235,.273],bearing:1.364
 },
 hive:{
  axis:[.042,.052,.065,.069,.068,.068,.071,.073,.081,.066,.05],
  girth:[.079,.436,.791,.912,.961,.961,.953,.919,.812,.552,.001],
  outline:[.072,.448,.762,.936,.992,.998,.984,.919,.821,.501,.001],
  height:.125,span:.65,top:.095,banks:[-.241,.23],bearing:1.468
 },
 ray:{
  axis:[.047,.033,.046,.061,.068,.066,.064,.061,.063,.066,.067],
  girth:[.064,.183,.467,.689,.891,.981,1,.988,.927,.769,.001],
  outline:[.065,.244,.592,.834,.965,1,.984,.954,.912,.788,.001],
  height:.078,span:.804,top:.14,banks:[-.212,.218],bearing:1.514
 },
 choir:{
  axis:[.142,.075,.046,.049,.057,.064,.073,.088,.112,.132,.126],
  girth:[.071,.225,.576,.761,.909,.987,1,.936,.864,.821,.001],
  outline:[.051,.218,.444,.704,.937,.998,.951,.842,.848,.697,.001],
  height:.162,span:.729,top:.062,banks:[-.191,.178],bearing:1.458
 }
};
export function organicArch(s,spline){
 const base=shapes[s.frame]; if(!base)return null;
 const L=s.length,B=s.beam,ht=L*base.height,wide=B*base.span;
 const center=x=>L*spline(base.axis,x+.5);
 const station=(table,x)=>x<=.4?spline(table,x+.5):table[9]*Math.sqrt(Math.max(0,1-((x-.4)*10)**2));
 const factor=x=>station(base.girth,x);
 const radius=x=>wide*station(base.outline,x);
 const skin=(x,a,off=0)=>{
  const c=Math.cos(a),t=Math.sin(a);
  const f=clamp((x-.35)/.15),sc=base.top*Math.abs(c)*(1-f*f);
  return [x*L,center(x)+(ht*factor(x)*(1-sc)+off)*c,(radius(x)+off)*t*(1+.051*c)];
 };
 function port(row,i,reach){
  const u=base.placements?.[i]??lerp(...base.banks,i/(s.guns/s.rows-1||1));
  const r=base.bearing+row*.327;
  const [x,y,z]=skin(u,r,L*.018);
  return {x,y,row,lateral:z+reach};
 }
 return {...base,ht,wide,center,factor,radius,back:x=>skin(x,0)[1],skin,port};
}
// A pilot can fold the membranes early, but the arc opens only when the hinge
// actually clears the battery. Arrival with loaded guns is a timing decision.
export const foldingBlocks=u=>(u.device??u.type)==='ray'&&(u.effect>0||u.deployment>.032);
export const submerged=u=>(u.device??u.type)==='diver'&&u.deployment>=.683&&!u.disabled;
export const valvesClosed=u=>((u.device??u.type)==='diver'||(u.device??u.type)==='nautilus')&&(u.effect>0||u.deployment>.02);
export const shellDown=u=>(u.device??u.type)==='nautilus'&&u.deployment>.746&&!u.disabled;
export const retract=(deploy)=>smooth(clamp(deploy/.293));
export const seal=(deploy)=>smooth(clamp((deploy-.227)/.773));
export const canFold=u=>(u.device??u.type)==='ray'&&u.effect>0&&u.deployment>=.252&&!u.disabled;


// Tuning of the vertebral harp is shared by the string array, the strike wave and
// the arpeggiated cue. A note is borrowed from the bell sequence at White Bay.
export const CHOIR={range:210,delay:.273,travel:2.131,tail:.541,voices:[43,50,55,57,59,62,64,67,71,74,76,79],step:.069};
export const resonanceAge=CHOIR.delay+CHOIR.travel+CHOIR.tail;
export const waveRadius=age=>CHOIR.range*clamp((age-CHOIR.delay)/CHOIR.travel);


// Phase is measured in radians. At half tide the submerged tips move away
// from the target and the two pairs on the other side sweep back through air.
export const SCULL={duration:6.61,rate:5.718,step:1.491};
export const strokeAngle=(age,i,side,direction)=>age*SCULL.rate-i*SCULL.step+(side===direction?Math.PI:0);
export function sideways(u){
 const age=SCULL.duration-u.effect,f=u.drift;
 let purchase=0;
 for(let i=0;i<4;i++)purchase+=Math.max(0,-Math.cos(strokeAngle(age,i,-f,f)))**2;
 return f*(3.621+purchase*9.821)*clamp(age*3.217)*clamp(u.effect*3.217);
}
