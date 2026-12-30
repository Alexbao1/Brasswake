const notes = new WeakMap()
const day = 864000 // tenths from the first midnight
const pad = n => String(n).padStart(2,'0')
const ticks = clock => Math.max(0,Math.round(clock*10))
function parts(t){
  return [1+Math.floor(t/day),Math.floor(t/36000)%24,Math.floor(t/600)%60,t%600/10]
}
export function bookTime(t){
  const [d,h,m,s]=parts(t)
  return `第${d}日 ${pad(h)}:${pad(m)}:${s.toFixed(1).padStart(4,'0')}`
}
function angle(sec){
  const a=Math.abs(sec)
  return `${sec<0?'−':''}${Math.floor(a/3600)}°${pad(Math.floor(a/60)%60)}′${pad(a%60)}″`
}
const ring = q => (Math.round(q*3600)%1296000+1296000)%1296000
// Compare the displayed whole arcseconds. Both ends of a thread give the same axis.
export function ringDifference(measured,reference){
  const diff=(ring(measured)-ring(reference)+1620000)%648000-324000
  return (diff>0?'+':'')+angle(diff)
}
function initial(clock){
  return {at:Math.floor(ticks(clock)/day)*day,step:600,row:null,ink:['','','']}
}
const button=(key,text,extra='')=>`<button type="button" data-book="${key}" ${extra}>${text}</button>`
const fields=(values,names,units,max)=>values.map((v,i)=>
  `<label><input type="number" aria-label="${names[i]}" min="${max[i]===59.9?0:i===0&&names.length===4?1:0}" max="${max[i]}" step="${max[i]===59.9?0.1:1}" value="${v}" required>${units[i]}</label>`).join('')
const stamp = at => parts(at).map((v,i)=>i===3?v.toFixed(1):v)
function leaves(m,reference){
  return Array.from({length:5},(_,i)=>{
    const t=m.at+i*m.step
    return button('row'+i,`<time>${bookTime(t)}</time><b>${angle(ring(reference(t/10)))}</b>`,`aria-pressed="${m.row===i}"`)
  }).join('')
}
function comparison(m,reference){
  if(m.row===null||m.ink.some(x=>x===''))return '—'
  const [d,f,s]=m.ink.map(Number)
  return ringDifference(d+f/60+s/3600,reference((m.at+m.row*m.step)/10))
}
export function bookMarkup(state,actions,m=initial(state.clock)){
  const plates=state.plates.map((p,i)=>button('read'+i,`
    <span>${p.combat?'战时 · ':''}${bookTime(ticks(p.clock))}</span>
    <span>星高 ${p.alt==null?'—':angle(Math.round(p.alt*3600))}　环向 ${p.thread==null?'未读':angle(ring(p.thread))}</span>
    <strong>读片</strong>`,i===state.index?'aria-current="true"':'')).join('')
  return `<section class="meridianBook" role="dialog" aria-modal="true" aria-label="烬镜簿与旧都历书" tabindex="-1">
    <div class="mbCover">
      <header><span>船钟　${bookTime(ticks(state.clock))}</span>${button('chart','海图')}${button('close','合上 <small>Esc</small>')}</header>
      <div class="mbPage mbLeft">
        <h2>烬镜簿${state.readOnly?' <small>只读</small>':''}</h2>
        <div class="mbPlates">${plates||'<em>尚无灼片</em>'}</div>
        <div class="mbRule"></div>
        <div class="mbInk">实测环向 ${fields(m.ink,['环向度','环向分','环向秒'],'°′″',[359,59,59])}</div>
        <div class="mbDiff">实测 − 旧都 <output>${comparison(m,actions.reference)}</output>${button('clear','擦除')}</div>
      </div>
      <div class="mbPage mbRight">
        <h2>旧都历书</h2>
        <div class="mbDate">${fields(stamp(m.at),['日期','时','分','秒'],'日时分秒',[999999,23,59,59.9])}</div>
        <div class="mbBar">${button('prev','‹','aria-label="上一页"')}<select aria-label="钟刻间隔">${[[36000,'一时'],[600,'一分'],[10,'一秒'],[1,'0.1 秒']].map(([v,name])=>`<option value="${v}" ${m.step===v?'selected':''}>${name}</option>`).join('')}</select>${button('next','›','aria-label="下一页"')}</div>
        <div class="mbHead"><span>钟刻</span><span>环向</span></div>
        <div class="mbRows">${leaves(m,actions.reference)}</div>
      </div>
    </div>
  </section>`
}
export function mountMeridianBook(root,state,actions){
  const key=state.key, remember=key&&typeof key==='object'
  const today=Math.floor(ticks(state.clock)/day)
  const last=remember&&notes.get(key)
  const m=last?.day===today?last.m:initial(state.clock)
  if(remember)notes.set(key,{day:today,m})
  const prior=root.ownerDocument.activeElement
  root.innerHTML=bookMarkup(state,actions,m)
  const el=root.firstElementChild
  const many=s=>Array.from(el.querySelectorAll(s))
  const date=many('.mbDate input'), ink=many('.mbInk input')
  const rows=el.querySelector('.mbRows'), out=el.querySelector('output')
  const valid=fields=>fields.every(f=>f.validity.valid)
  function refresh(redraw=true){
    const ok=valid(date)
    if(!ok)m.row=null
    if(redraw)rows.innerHTML=ok?leaves(m,actions.reference):'<em>钟刻超出范围</em>'
    el.querySelector('[data-book="prev"]').disabled=!ok||!m.at
    el.querySelector('[data-book="next"]').disabled=!ok||m.at+5*m.step>=999999*day
    out.textContent=valid(ink)?comparison(m,actions.reference):'—'
  }
  function edit(e){
    if(date.includes(e.target)){
      m.row=null
      if(valid(date)){
        const [d,h,f,s]=date.map(x=>Number(x.value))
        m.at=(d-1)*day+h*36000+f*600+Math.round(s*10)
      }
    }else if(ink.includes(e.target)){
      m.ink=ink.map(x=>x.validity.valid?x.value:'')
    }else if(e.target.tagName==='SELECT'){
      m.step=Number(e.target.value)
      m.row=null
    }else return
    refresh()
  }
  function click(e){
    const b=e.target.closest('[data-book]')
    if(!b)return
    const k=b.dataset.book
    if(k==='close')return actions.close()
    if(k==='chart')return actions.chart()
    if(k.startsWith('read'))return actions.read(Number(k.slice(4)))
    if(k==='clear'){
      ink.forEach(x=>x.value='')
      m.ink=['','','']
      m.row=null
    }else if(k.startsWith('row')){
      m.row=Number(k.slice(3))
      many('.mbRows button').forEach((x,i)=>x.setAttribute('aria-pressed',String(i===m.row)))
      out.textContent=valid(ink)?comparison(m,actions.reference):'—'
      return
    }else if(k==='prev'||k==='next'){
      m.at=Math.max(0,m.at+(k==='prev'?-5:5)*m.step)
      stamp(m.at).forEach((x,i)=>date[i].value=x)
      m.row=null
    }
    refresh()
  }
  function handle(e){
    e.stopPropagation()
    if(e.type==='click')return click(e)
    if(e.type==='input')return edit(e)
    if(e.type!=='keydown'||e.isComposing)return
    if(e.key==='Escape'){
      e.preventDefault()
      if(!e.repeat)actions.close()
    }else if(e.key==='Tab'){
      const all=many('button:enabled,input,select')
      const i=all.indexOf(e.target)
      if(i<0||(e.shiftKey?i===0:i===all.length-1)){
        e.preventDefault()
        all[e.shiftKey?all.length-1:0].focus()
      }
    }
  }
  const events='click dblclick input keydown keyup keypress wheel pointerdown pointerup pointermove mousedown mouseup mousemove focusin focusout'.split(' ')
  events.forEach(k=>el.addEventListener(k,handle))
  refresh(false)
  el.focus({preventScroll:true})
  return ()=>{
    const restore=el.contains(root.ownerDocument.activeElement)
    events.forEach(k=>el.removeEventListener(k,handle))
    el.remove()
    if(restore&&prior?.isConnected)prior.focus({preventScroll:true})
  }
}
