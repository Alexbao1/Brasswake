// The three open helms carry a stand too. Only the cabin has the desk,
// companionway and physical instruments that replace the helm console.
export const hasCabin=walk=>!!walk?.tools?.some(t=>t.key!=='glass');
