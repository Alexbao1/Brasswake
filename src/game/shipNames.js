import { HULLS } from './hulls.js';

// A model is shared by every owner. An individual ship has her own name.
// Never modify registry or save strings: story references use the raw keys.
export function typeName(boat){
 const key=typeof boat==='string'?boat:boat?.type??boat?.key;
 const s=typeof key==='string'&&Object.hasOwn(HULLS,key)?HULLS[key]:null;
 const label=s?.name??(boat?.length&&boat?.role?boat.name:'');
 return label?/型$/.test(label)?label:label+'型':'未知船型';
}
export const shipTitle=v=>v?.name?v.name+' · '+typeName(v):typeName(v);
