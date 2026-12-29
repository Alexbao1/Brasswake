// Only the topmost visible line can speak. Re-rendering an existing line is
// harmless, since Orchestra deduplicates the speaker, key and text together.
const line='[data-speaker][data-voice-key]';
function visible(el){
  return !el.closest('[hidden],[inert],[aria-hidden="true"]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible';
}
export function voiceLine(a,host){
  const root=a.modal?(a.focusStack?.box??document.getElementById('modal')):(host??a.screen??document.getElementById('screen'));
  const node=root?.matches(line)&&visible(root)?root:Array.from(root?.querySelectorAll(line)??[]).find(visible);
  const text=node?.textContent?.trim();
  if(!text){a.audio?.stopSpeech?.();return false}
  const {speaker,voiceKey:key,mood}=node.dataset;
  // SeaWatch tracks which lessons were heard on this voyage. Closing a
  // notebook must end its own line without replaying the underlying lesson.
  if(!host&&!a.modal&&node.closest('#passageNote')){
    if(a.audio?.voiceKey!==key)a.audio?.stopSpeech?.();
    return false;
  }
  return a.audio?.speak?.(text,{speaker,key,mood})??false;
}
