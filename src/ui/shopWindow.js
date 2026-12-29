// All three display areas borrow the same renderer. An auction may also
// have been reached via a link printed in an older journal.
export const previewPage=(page,tab)=>page==='new'||page==='album'||(page==='market'&&tab==='auction');
export const portPage=(page,tab)=>page==='album'&&tab==='auction'?'market':page;
