import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bookMarkup,bookTime,ringDifference,mountMeridianBook} from '../src/ui/meridianBook/index.js'

const q=(d,m,s)=>d+m/60+s/3600
const state={key:Object.freeze({}),clock:26999.9,index:0,readOnly:true,plates:[
  {clock:26999.9,thread:null,alt:q(35,8,0),combat:true},
  {clock:86400,thread:q(146,52,46),alt:null}
]}
test('首日、跨日与反读，差取实测减历书',()=>{
  assert.equal(bookTime(269999),'第1日 07:29:59.9')
  assert.equal(bookTime(864000),'第2日 00:00:00.0')
  for(const d of [326,146])assert.equal(ringDifference(q(d,52,46),q(326,53,46)),'−0°01′00″')
  assert.equal(ringDifference(q(59,52,44),q(60,3,41)),'−0°10′57″')
  assert.equal(ringDifference(0,q(359,59,59)),'+0°00′01″')
  assert.equal(ringDifference(180,0),'0°00′00″')
})
test('仅翻当日零时，无实测值或行的代入',()=>{
  const calls=[]
  const html=bookMarkup({...state,clock:86400.1},{reference:t=>{calls.push(t);return 359.99999}})
  assert.deepEqual(calls,[86400,86460,86520,86580,86640])
  assert.match(html,/战时 · 第1日 07:29:59.9/)
  assert.match(html,/星高 35°08′00″　环向 未读/)
  assert.match(html,/146°52′46″/)
  assert.match(html,/只读/)
  assert.match(html,/<output>—</)
  assert.doesNotMatch(html,/aria-pressed="true"|360°/)
  assert.equal((html.match(/value=""/g)||[]).length,3)
  assert.match(bookMarkup({...state,plates:[]},{reference:()=>0}),/尚无灼片/)
})
function setup(s=state){
  const events=new Map(),log=[],rows={},out={},prev={},next={}
  const fields=values=>values.map(value=>({value,validity:{valid:value!==''}}))
  const date=fields([1,0,0,0]),ink=fields(['','',''])
  const doc={activeElement:null}
  const el={
    querySelectorAll:k=>k==='.mbDate input'?date:k==='.mbInk input'?ink:[],
    querySelector:k=>k==='output'?out:k==='.mbRows'?rows:k.includes('prev')?prev:next,
    addEventListener:(k,v)=>events.set(k,v),removeEventListener:k=>events.delete(k),
    focus(){doc.activeElement=this},contains:x=>x===el,remove(){this.removed=true}
  }
  const root={ownerDocument:doc,firstElementChild:el}
  const off=mountMeridianBook(root,s,{reference:t=>t===26999.9?q(326,53,46):0,
    close:()=>log.push('close'),chart:()=>log.push('chart'),read:i=>log.push(i)})
  function fire(type,target,key){
    let stopped=false
    events.get(type)({type,target,key,stopPropagation(){stopped=true},preventDefault(){}})
    assert.ok(stopped)
  }
  const click=book=>fire('click',{closest:()=>({dataset:{book}})})
  function write(list,values){
    values.forEach((value,i)=>{
      Object.assign(list[i],{value:String(value),validity:{valid:true}})
      fire('input',list[i])
    })
  }
  return {events,el,off,log,rows,out,date,ink,click,write,fire,root}
}
test('手填、选行、翻到次日、擦除和卸载',()=>{
  const b=setup()
  b.write(b.date,[1,7,29,59.9])
  assert.match(b.rows.innerHTML,/326°53′46″/)
  b.write(b.ink,[146,52,46])
  assert.equal(b.out.textContent,'—')
  b.click('row0')
  assert.equal(b.out.textContent,'−0°01′00″')
  b.fire('input',{tagName:'SELECT',value:'1'})
  assert.equal(b.out.textContent,'—')
  b.write(b.date,[1,23,59,59.9])
  assert.match(b.rows.innerHTML,/第2日 00:00:00.0/)
  b.click('next')
  assert.match(b.rows.innerHTML,/第2日 00:00:00.4/)
  b.click('prev')
  assert.match(b.rows.innerHTML,/第1日 23:59:59.9/)
  b.click('clear')
  assert.ok(b.ink.every(x=>x.value===''))
  b.click('read1');b.click('chart');b.fire('keydown',{},'Escape')
  assert.deepEqual(b.log,[1,'chart','close'])
  b.off()
  assert.ok(b.el.removed)
  assert.equal(b.events.size,0)
  const again=setup()
  assert.match(again.root.innerHTML,/<time>第1日 23:59:59.9/)
  again.off()
  const other=setup({...state,key:{}})
  assert.match(other.root.innerHTML,/<time>第1日 00:00:00.0/)
  other.off()
})
test('窄屏日期栏宽度预算与折页保护',()=>{
  const css=readFileSync(new URL('../src/ui/meridianBook/index.css',import.meta.url),'utf8')
  assert.ok(css.includes('@container (max-width:770px)'))
  assert.match(css,/overflow:auto/)
  for(const w of [960,1000,1280,1440]){
    const inner=w-28
    const content=(Math.min(inner,1060)-22)/2-0.04*inner-2
    assert.ok(content>=88+56+56+75+4*(17+3)+3*8)
  }
})
test('纸面环向跟随行墨色，数字与单位同排，覆盖全局 b 与块级输入框',()=>{
  const css=readFileSync(new URL('../src/ui/meridianBook/index.css',import.meta.url),'utf8')
  const html=bookMarkup(state,{reference:()=>214.5})
  assert.match(html,/<time>[^<]+<\/time><b>214°30′00″<\/b>/)
  assert.equal((html.match(/<label><input [^>]+>[日时分秒°′″]<\/label>/g)||[]).length,7)
  assert.match(css,/\.mbPage label \{display:inline-flex;align-items:center;flex:none;[^}]*white-space:nowrap/)
  assert.match(css,/\.mbPage input\[type=number\] \{[^}]*color:#182f40/)
  assert.match(css,/\.mbRows b \{color:inherit;/)
  assert.match(css,/\.mbRows button \{color:#182f40\}/)
  assert.match(css,/\.mbCover :is\(button:enabled,select\):hover \{background:#efd097;color:#182f40\}/)
  assert.match(css,/\.mbCover \.mbRows button\[aria-pressed=true\] \{background:#19394b;color:#fff0ce\}/)
  const lum=hex=>hex.match(/../g).reduce((sum,part,i)=>{
    const v=parseInt(part,16)/255
    return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  },0)
  for(const [light,dark] of [['f6e9cd','182f40'],['efd097','182f40'],['fff0ce','19394b']])
    assert.ok((lum(light)+.05)/(lum(dark)+.05)>7)
})
