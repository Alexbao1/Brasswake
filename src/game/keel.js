// A class is a drawing. A keel is an immutable builder's certificate plus
// reversible service wear. No offers, previews or migrations consume world RNG.
import {clamp,hash,rng} from '../math.js';
import {hasOrigin} from './shipOrigins.js';

export const EDITIONS={
 line:{name:'常备舰',stock:'各船台常年供货，可多艘同型编队',wear:1},
 capital:{name:'主力舰',stock:'首艘按许可建造，姊妹舰需另备大船台',wear:.49},
 heritage:{name:'典藏舰',stock:'每型仅一份在册船契，入籍后不再流通',wear:.308}
};
export function edition(s){
 if(s.edition)return s.edition;
 if(s.trait.source!=='yard'&&s.trait.source!=='works')return 'heritage';
 return s.length>=80||s.rows>1||s.trait.source==='works'?'capital':'line';
}
export const editionOf=s=>EDITIONS[edition(s)];
export const single=s=>edition(s)==='heritage';

// No strictly superior rolls. The sign and magnitude of both sides of each
// trade are shown before purchase. Tuning is independent of the worn finish.
export const milling=[
 {name:'平水龙骨',spec:'按船厂标准调校'},
 {name:'浅滩龙骨',spec:'转向快 7% · 少 4 箱',turn:1.07,cargo:-4},
 {name:'深腹舱底',spec:'多 6 箱 · 转向慢 6%',cargo:6,turn:.94},
 {name:'细首水线',spec:'航速快 4% · 舷甲 −3 点',speed:1.04,armor:-3},
 {name:'包铁龙骨',spec:'舷甲 +4 点 · 航速慢 4%',armor:4,speed:.96},
 {name:'长行程曲轴',spec:'养护低 9% · 航速慢 3%',wage:.91,speed:.97},
 {name:'细齿绞盘',spec:'装填快 4% · 养护高 10%',reload:.96,wage:1.1},
 {name:'轻质甲板',spec:'转向快 5% · 航速快 2% · 耐久低 5%',turn:1.05,speed:1.02,hp:.95}
];
export const finishes=['靛花','金丝','铅白','藤青','石榴','墨蓝'];
export const yards=['白湾一所','云梯船台','赤礁船台','柳拂船坞','南角总装所','雾钟工坊','鸥汀船台','月轮船台'];
export const details=['双尾燕旗','三角风标','长流苏旗','悬铃短旗'];
export const grades=['出坞如新','浅尝风浪','久经航路','风霜斑驳','百潮旧痕'];
export const condition=n=>grades[n<.07?0:n<.16?1:n<.39?2:n<.59?3:4];
export const paperWear=q=>(q?.wear||0)/1e6;
export const weathering=v=>clamp(paperWear(v.keel)+(v.strain||0)*.000368);
export const tuning=v=>milling[v.keel?.tune]||milling[0];
export function applyKeel(s,v){
 const t=tuning(v);
 for(const key of ['speed','turn','hp','reload','wage'])if(t[key])s[key]*=t[key];
 if(t.cargo)s.cargo+=t.cargo;
 if(t.armor)s.armor+=t.armor;
 s.wage*=1+fouling(v);
}
// A ship remains seaworthy even at the upper limit. Above 25% the condenser
// needs extra fuel. This never damages a collection, its armour or its tuning.
export const fouling=v=>clamp(((v.strain||0)-250)/750)*.28;
export const careCost=(v,s)=>Math.ceil((v.strain||0)*(.44+s.length*.006));
export function serviceWear(v,s,days=0,battle=0){
 const dose=(days*(7.2+(v.fit[1]===1?2:0))+battle*38)*editionOf(s).wear;
 v.strain=Math.min(1000,(v.strain||0)+Math.ceil(dose));
}
export const stateOf=v=>Math.round((v.strain||0)/10)+'%';
export const offersWindow=12;
export const batchAt=day=>Math.floor((day-1)/offersWindow);
const bands={yard:[.001,.153],trial:[.016,.262],used:[.156,.712],founder:[.009,.057],partner:[.093,.217],retired:[.377,.658],
 auction:[.003,.191],story:[.013,.271],wild:[.023,.308],prize:[.101,.615],museum:[.0001,.058],legacy:[.026,.21],works:[.001,.124]};
export const bequest={yard:'出厂',trial:'海试',used:'寄售',founder:'首航',partner:'合伙',retired:'旧籍',auction:'拍卖',story:'馈赠',wild:'相遇',prize:'俘获',museum:'馆藏',legacy:'旧册',works:'特许'};
const prefix={yard:'Y',trial:'T',used:'R',founder:'F',partner:'N',retired:'H',auction:'A',story:'S',wild:'W',prize:'P',museum:'M',legacy:'L',works:'C'};

export function certificate(seed,s,source,serial=0,batch=0){
 const label=[seed,s.key,source,serial,batch].join('.'),stamp=hash(label);
 const draw=rng(label),pick=n=>Math.floor(draw()*n);
 const pattern=pick(10000),yard=pick(yards.length),tone=pick(finishes.length);
 const wear=Math.round(draw(...bands[source])*1e6);
 const monogram=prefix[source]+(yard+1)+String(stamp%1000000).padStart(6,'0');
 const fit=[0,0,0,0];
 const tender=source==='trial',used=source==='used',kept=['legacy','founder','partner','retired'].includes(source);
 const fixed=single(s);
 const tune=kept?0:tender?1+pick(3):used?4+pick(4):1+pick(milling.length-1);
 const paint=tender?(s.trait.paint+1+pick(2))%6:used?(s.trait.paint+3+pick(3))%6:s.trait.paint;
 const flag=kept&&source==='founder'?0:tender?1:used?2:pick(details.length);
 // A pair of alternative builds always accompanies a new yard batch. Older
 // workboats have a trading refit. Sea-trial boats carry a fighting refit.
 if(tender){fit[0]=1+pick(3);fit[1]=1+pick(2)}
 if(used){fit[2]=2;fit[3]=1+pick(2)}
 if(fixed&&source!=='legacy'){
  fit[0]=source==='prize'?2:source==='museum'?1:pick(4);
  if(source==='auction')fit[1]=1+pick(3);
  if(source==='prize')fit[3]=3;
 }
 const star=tender&&pick(2)?0:fit[0];
 return {monogram,stamp,source,batch,serial,pattern,yard,wear,tone,tune,flag,paint,fit,star};
}
export function issue(v,q,stock=true){
 v.keel={...q,fit:q.fit.slice()};v.strain=0;
 if(q.faction!==undefined)v.faction=q.faction;
 if(!stock)return v;
 v.fit=q.fit.slice();v.owned=q.fit.map(i=>1|(1<<i));v.paint=q.paint;
 if(q.star!==q.fit[0]){v.starFit=q.star;v.owned[0]|=1<<q.star}
 return v;
}
export function checkCertificate(v){
 const q=v.keel;
 const index=(i,n)=>Number.isSafeInteger(i)&&i>=0&&i<n;
 return !!q&&(v.faction===undefined||hasOrigin(v.faction))&&q.faction===v.faction&&Object.hasOwn(bands,q.source)&&/^[A-Z][1-9][0-9]{6}$/.test(q.monogram)&&
  index(q.pattern,10000)&&index(q.stamp,4294967296)&&index(q.wear,1000001)&&index(q.yard,yards.length)&&
  index(q.tone,finishes.length)&&index(q.tune,milling.length)&&index(q.paint,6)&&index(q.flag,details.length)&&
  index(q.serial,Number.MAX_SAFE_INTEGER)&&index(q.batch,Number.MAX_SAFE_INTEGER)&&index(v.strain,1001)&&
  Array.isArray(q.fit)&&q.fit.length===4&&q.fit.every(n=>index(n,4))&&index(q.star,4);
}
