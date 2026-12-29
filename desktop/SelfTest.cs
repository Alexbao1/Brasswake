using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace Brasswake {
    // Explicit diagnostic mode uses its own renderer profile and save directory.
    internal static partial class SelfTest {
        private static async Task Snapshot(CoreWebView2 web, string name, int waitMs=220) {
            await Task.Delay(waitMs);
            using (FileStream file = File.Create(Path.Combine(Program.Data, name + ".png"))) {
                await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, file);
            }
        }
        private static async Task Check(CoreWebView2 web, string name, string script) {
            var result = await web.ExecuteScriptAsync("(function(){try{return !!(" + script +
                ")}catch(e){return String(e)}})()");
            Program.Log(name + " = " + result);
            if (result != "true") {
                var info = await web.ExecuteScriptAsync("document.body.innerText.slice(-420)");
                throw new Exception(name + " failed  " + info);
            }
        }
        private static Task Click(CoreWebView2 web, string command) {
            // Port shortcuts and the service sheet can both contain go:album.
            // The game ignores clicks behind a modal, just as it does outside QA.
            return Check(web, command, "(()=>{const q='[data-act=\"" + command +
                "\"]';const b=document.querySelector('#modal '+q)||document.querySelector(q);"+
                "if(!b||b.disabled)return false;b.click();return true})()");
        }
        private static async Task WaitFor(CoreWebView2 web, string query) {
            await WaitForCondition(web, query, "Boolean(document.querySelector('" + query + "'))");
        }
        private static async Task WaitForCondition(CoreWebView2 web, string query, string script, bool sailing = false, bool fighting = false) {
            // A hidden test window can lose activation to another process. Resume
            // only our own passage or withdrawal, never a report or open menu.
            long checkFocus = 1000;
            var watch = System.Diagnostics.Stopwatch.StartNew();
            // Sea passages depend on in-world travel. Panel lookups do not.
                // Short approaches intentionally remain at 1x. Allow a loaded
                // sailing ship to tack home without extending panel checks.
                int timeout = sailing ? 300000 : fighting ? 135000 : 35000;
            while (watch.ElapsedMilliseconds < timeout) {
                if (await web.ExecuteScriptAsync(script) == "true") return;
                if ((sailing || fighting) && watch.ElapsedMilliseconds >= checkFocus) {
                    checkFocus = watch.ElapsedMilliseconds + 2000;
                    var resumed = await web.ExecuteScriptAsync(
                        "(()=>{if(document.hidden || document.querySelector('#modal [role=dialog],#navPanel .navCurtain')) return false;" +
                        (sailing ? "const b=document.querySelector('#navPaused button');" :
                        "const b=document.querySelector('#bridgeGoal')?.innerText.includes('暂停')&&document.querySelector('[data-act=\\\"b:play\\\"]');") +
                        "if(!b)return false;b.click();return true})()");
                    if (resumed=="true") Program.Log("resumed on blur, waiting for " + query);
                }
                await Task.Delay(120);
            }
            await Check(web, "timeout " + query, script);
        }
        private static Task SailUntil(CoreWebView2 web, string selector) {
            return WaitForCondition(web, selector, "Boolean(document.querySelector('" + selector + "'))", true);
        }
        // Only the diagnostic process installs this observer. Frame request
        // timestamps describe the desktop view's cadence, not GPU present
        // time. Start just before input and end before a screenshot.
        private static Task StartCadence(CoreWebView2 web) {
            return Check(web, "measure view cadence",
                "(()=>{const a=[];let frame=0;const step=t=>{a.push(t);frame=requestAnimationFrame(step)};"+
                "if(window.__wakeCadence)return false;frame=requestAnimationFrame(step);"+
                "const slow=[],begin=performance.now();let observer;"+
                "const record=entries=>{for(const e of entries)if(slow.length<8)slow.push({at:Math.round(e.startTime-begin),duration:Math.round(e.duration),"+
                "render:Math.round(e.renderStart-e.startTime),layout:Math.round(e.styleAndLayoutStart-e.startTime),"+
                "scripts:e.scripts.slice(0,5).map(s=>[s.invoker,Math.round(s.duration),Math.round(s.forcedStyleAndLayoutDuration)])})};"+
                "if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){observer=new PerformanceObserver(x=>record(x.getEntries()));observer.observe({type:'long-animation-frame'})}"+
                "window.__wakeCadence=()=>{cancelAnimationFrame(frame);delete window.__wakeCadence;"+
                "if(observer){record(observer.takeRecords());observer.disconnect()}"+
                "const gaps=a.slice(1).map((t,i)=>t-a[i]),d=gaps.slice().sort((x,y)=>x-y),n=d.length;"+
                "if(!n)return {samples:0};const ms=x=>+x.toFixed(1),p=q=>ms(d[Math.ceil(q*n)-1]);"+
                "return {samples:n,trace:window.__wakeBattleStages?.(begin),elapsed:ms(a[n]-a[0]),median:p(.5),p95:p(.95),p99:p(.99),max:p(1),"+
                "atMs:ms(a[gaps.indexOf(d[n-1])]-a[0]),over33:d.filter(x=>x>100/3).length,"+
                "over50:d.filter(x=>x>50).length,over100:d.filter(x=>x>100).length,slow:observer?slow:null}};return true})()");
        }
        private static async Task EndCadence(CoreWebView2 web, string label) {
            string stats = await web.ExecuteScriptAsync("window.__wakeCadence()");
            Program.Log("view intervals ms "+label+" "+stats);
        }
        private static Task Key(CoreWebView2 web, string code) {
            return Check(web,"keyboard "+code,"(()=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'"+code+"',bubbles:true,cancelable:true}));return true})()");
        }
        private static Task TurnModel(CoreWebView2 web, string label) {
            return Check(web,label,
                "(()=>{const t=document.getElementById('water'),r=t.getBoundingClientRect();"+
                "if(!r.width||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)return false;"+
                "for(const [type,dx] of [['pointerdown',0],['pointermove',.22],['pointerup',.22]])"+
                "t.dispatchEvent(new PointerEvent(type,{pointerId:2,button:0,isPrimary:true,clientX:r.left+r.width*(.5+dx),clientY:r.top+r.height*.43,bubbles:true,cancelable:true}));return true})()");
        }
        private static async Task CompareHover(CoreWebView2 web,string css,string label) {
            await Check(web,"compare without purchase "+label,
                "(()=>{const b=document.querySelector('"+css+"');if(!b)return false;b.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));"+
                "const a=document.querySelector('.shipCompare'),r=a?.getBoundingClientRect();return a&&r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&a.innerText.includes('对照')})()");
            await Snapshot(web,label);
            const string outsideNav="(()=>{const r=document.querySelector('.shipCompare').getBoundingClientRect(),"+
                "m=document.querySelector('[data-starter-view]').getBoundingClientRect(),nav=document.querySelector('.barLower').getBoundingClientRect();"+
                "return r.bottom<=nav.top+1&&(r.right<=m.left+.43*m.width||r.left>=m.left+.57*m.width||r.bottom<=m.top||r.top>=m.bottom)})()";
            if(label=="gallery-yard-compare"||label=="gallery-lot-compare")
                await Check(web,"clear hull and port controls "+label,outsideNav);
            if(label=="starter-compare"||label=="gallery-lot-compare"){
                // Check usable space rather than prescribing a side of the stage.
                string space="(()=>{const t=document.querySelector('"+css+"').getBoundingClientRect(),b=document.querySelector('.creation [data-act=start]')?.getBoundingClientRect();"+
                    "const clear=p=>!p||r.right<=p.left+1||r.left>=p.right-1||r.bottom<=p.top+1||r.top>=p.bottom-1;"+
                    "return clear(t)&&clear(b)&&((r.right<=m.left+m.width*.43)||(r.left>=m.left+m.width*.57)||r.bottom<=m.top||r.top>=m.bottom)})()";
                await Check(web,"compact hull comparison "+label,"(()=>{const e=document.querySelector('.shipCompare'),r=e.getBoundingClientRect(),m=document.querySelector('[data-starter-view]').getBoundingClientRect();return e.dataset.mode==='summary'&&e.querySelectorAll('.diffRow').length<=8&&e.innerText.includes('Shift')&&"+space+"})()");
                await Check(web,"hold Shift for all changes "+label,"(window.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift',code:'ShiftLeft',shiftKey:true,bubbles:true})),document.querySelectorAll('.shipCompare[data-mode=full] .diffRow').length>8)");
                await Snapshot(web,label+"-details");
                if(label=="gallery-lot-compare")await Check(web,"expanded comparison clears hull and port controls",outsideNav);
                await Check(web,"shorten comparison "+label,"(window.dispatchEvent(new KeyboardEvent('keyup',{key:'Shift',code:'ShiftLeft',bubbles:true})),!!document.querySelector('.shipCompare[data-mode=summary]'))");
            }
            if(label=="starter-parts-compare")await Check(web,"one part fits in the card","!!document.querySelector('.shipCompare[data-mode=all] .diffRow')&&!document.querySelector('.shipCompare').innerText.includes('Shift')");
            await Check(web,"comparison clears "+label,"(document.querySelector('"+css+"').dispatchEvent(new PointerEvent('pointerout',{bubbles:true})),!document.querySelector('.shipCompare'))");
        }
        private static async Task ChooseHull(CoreWebView2 web, Action<int, int> resize) {
            await Click(web,"new");
            await WaitFor(web,"[data-starter-view] #water");
            await Task.Delay(710);
            await Check(web,"one career vessel","!!document.querySelector('[data-starter-view][data-type=freight]') && !document.querySelector('.creation [data-act^=\"lead:\"]') && document.querySelector('.charterSheet').innerText.includes('三门炮')");
            await Snapshot(web,"one-charter");
            await Click(web,"startMode:free");
            await Click(web,"lead:kite");
            await WaitFor(web,"[data-starter-view][data-type=kite] #water");
            await Check(web,"first offer",
                "document.querySelectorAll('.creation [data-act^=\"lead:\"]').length===4&&!document.querySelector('[data-act=\"start:port\"]')&&!/梅芙|拾潮/.test(document.querySelector('.creation').innerText)");
            await Snapshot(web,"starter");
            await TurnModel(web,"spin actual hull");
            await Task.Delay(530);
            await Snapshot(web,"starter-spin");
            const string portraits = "(()=>{const a=[...document.querySelectorAll('.edit-hull.printsReady .hullPrint img')];return a.length===4&&new Set(a.map(x=>x.src)).size===4&&a.every(x=>x.complete&&x.naturalWidth===768&&x.naturalHeight===432&&x.src.startsWith('data:image/webp')&&x.offsetWidth>0)})()";
            await WaitForCondition(web,"four different ship thumbnails",portraits);
            await Check(web,"four real starter portraits",portraits);
            await Snapshot(web,"starter-prints");
            await CompareHover(web,".edit-hull [data-act=\"lead:freight\"]","starter-compare");
            await Click(web,"founder:page:parts");
            await WaitFor(web,".edit-parts button");
            await CompareHover(web,".edit-parts button","starter-parts-compare");
            await Click(web,"founder:page:keel");
            await WaitFor(web,"[data-starter-view][data-section=on] #water");
            await Task.Delay(560);
            await Snapshot(web,"starter-keel");
            await Check(web,"zoom to waterline","(()=>{let el=document.querySelector('[data-starter-view] #water');for(let i=0;i<10;i++)el.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true}));return true})()");
            await Task.Delay(690);
            await Snapshot(web,"starter-profile");
            await Check(web,"reset hull lens","(document.getElementById('water').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})),true)");
            await Click(web,"founder:page:hull");
            resize(1280,720);
            await Task.Delay(350);
            foreach (var key in new[]{"swift","freight","winch","kite"}) {
                await Click(web,"lead:"+key);
                await WaitFor(web,"[data-starter-view][data-type="+key+"] #water");
                await Check(web,"usable choice "+key,"(()=>{const b=document.querySelector('.creation [data-act=start]'),r=b.getBoundingClientRect();return r.bottom<=innerHeight+1&&b.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5))})()");
                if(key=="freight"||key=="winch")await Snapshot(web,"starter-"+key);
            }
            await Click(web,"founder:page:colors");
            await Click(web,"founder:paint:1");
            await WaitFor(web,"[data-starter-view] #water");
            await TurnModel(web,"change paint and spin");
            await Snapshot(web,"starter-paint");
            await Click(web,"back");
            await WaitFor(web,"[data-act=quick]");
            await Check(web,"preview released", "document.querySelectorAll('#water').length===1&&!document.querySelector('[data-starter-view]')&&document.getElementById('water').isConnected");
            resize(1440,900);
            await Task.Delay(380);
        }
        private static async Task Desk(CoreWebView2 web) {
            await WaitFor(web,"#deckTools:not([hidden])");
            await Check(web,"desk controls under pointer",
                "['reachBook','reachSpy'].every(id=>{const b=document.getElementById(id),r=b.getBoundingClientRect();return r.width>96&&r.height>30&&r.left>=0&&r.right<innerWidth&&b.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))})");
            await Click(web,"nav:book");
            await WaitFor(web,"#shipNotebook");
            await Check(web,"plain blank page",
             "(()=>{const t=document.getElementById('shipNotebook');if(t.value||document.activeElement!==t)return false;t.value='W A S D  <麦子>\\n七点半的日头，向右十一度。';"+
             "t.dispatchEvent(new Event('input',{bubbles:true}));for(const code of ['KeyW','KeyZ','Space','Enter','KeyO','KeyN'])t.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code}));"+
             "return !document.querySelector('#fieldGlass:not([hidden]),#navPaused button')&&document.activeElement===t&&t.isConnected})()");
            await Click(web,"nav:stamp");
            await Check(web,"clock and compass", "document.querySelector('#shipNotebook').value.includes('船头 ')");
            await Check(web,"stamp and close are reachable",
             "Array.from(document.querySelectorAll('.watchBook footer button')).length===2&&Array.from(document.querySelectorAll('.watchBook footer button')).every(b=>{let r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})");
            await Snapshot(web,"notebook");
            await Check(web,"close notebook", "(()=>{document.querySelector('#shipNotebook').dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));return !document.querySelector('#shipNotebook')})()");
            await Click(web,"nav:spy");
            await WaitFor(web,"#fieldGlass:not([hidden])");
            await Task.Delay(1050);
            await Check(web,"lens wheel", "(document.getElementById('water').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-250})),true)");
            await WaitForCondition(web,"optical zoom","parseFloat(document.getElementById('scopeZoom').innerText)>4");
            await TurnModel(web,"aim spyglass");
            await Task.Delay(460);
            await Snapshot(web,"spyglass");
            await Key(web,"Escape");
            await WaitFor(web,"#fieldGlass[hidden]");
            await Task.Delay(870);
        }
        private static async Task TryWind(CoreWebView2 web) {
            await WaitFor(web,"#firstSail[data-step=wind] .chalk");
            await Key(web,"KeyW");
            await Key(web,"KeyZ");
            await Check(web,"paper exercise does not move the ship",
                "document.getElementById('firstSail').dataset.step==='wind'&&Number(document.getElementById('knots').textContent)===0");
            await Check(web,"course remembered before weighing anchor","document.getElementById('chartLog').textContent.includes('待转 114°')&&document.getElementById('navHeading').textContent.includes('092°')");
            await Snapshot(web,"wind");
            for(int i=0;i<4;++i)await Key(web,"KeyD");
            await WaitFor(web,"[data-act=\"nav:mentor:tack\"]");
            await Snapshot(web,"paper-cross");
            await Key(web,"KeyK");
            await WaitFor(web,"[data-act=\"nav:mentor:continue\"]");
            await Snapshot(web,"tacking");
            await Click(web,"nav:mentor:continue");
            await WaitFor(web,"#firstSail[data-step=weigh]");
            await Check(web,"putting the paper away leaves the anchor down","!!document.querySelector('#firstSail [data-act=\"nav:mentor:do-anchor\"]')&&document.getElementById('driveMode').innerText==='锚泊'");
            await Snapshot(web,"weigh-anchor");
        }
        private static async Task FirstPartner(CoreWebView2 web) {
            await WaitFor(web,"#firstSail[data-step=post]");
            await Check(web,"named battle assignment","document.querySelector('#firstSail[data-step=post]').innerText.includes('遇敌分工')");
            await Check(web,"new crew aboard","document.querySelectorAll('.navFleetRows [data-wing]').length===2 && !!document.querySelector('.navFleetRows [data-wing=\"4\"]')");
            const string nameplate = "(()=>{const n=document.querySelector('#contactLabels .allyIntro:not([hidden])'),r=n?.getBoundingClientRect();return !!(r?.width&&r.height&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&getComputedStyle(n).visibility==='visible'&&n.textContent.includes('梅芙'))})()";
            await WaitForCondition(web,"ship's name above her hull",nameplate);
            await Check(web,"visible rescue boat",nameplate+" && document.querySelector('.allyIntro').innerText.includes('友船')");
            await Snapshot(web,"partner-watch");
            await Click(web,"nav:mentor:guard");
            await WaitFor(web,".practiceGrid");
            await Check(web,"station choices","document.querySelectorAll('.practiceGrid button').length===8");
            await Snapshot(web,"partner-stations");
            await Click(web,"nav:mentor:cell30");
            await Click(web,"nav:form:custom");
            await WaitFor(web,"#firstSail[data-step=reply]");
            await Check(web,"hoist then wait","!!document.querySelector('#seaSignal button[disabled]')");
            await WaitForCondition(web,"waiting for flag on hull",nameplate+" && document.querySelector('.allyIntro').innerText.includes('看旗中')");
            await Snapshot(web,"partner-flag");
            await SailUntil(web,"#seaSignal [data-act=\"nav:lower\"]:not([disabled])");
            await WaitForCondition(web,"answer on hull",nameplate+" && document.querySelector('.allyIntro').innerText.includes('已回旗')");
            await Snapshot(web,"partner-reply");
            await Key(web,"KeyC");
            await WaitForCondition(web,"lower after reply","document.getElementById('stationNote')?.textContent.includes('自定')&&!document.querySelector('#seaSignal [data-act=\"nav:lower\"]')",true);
            await WaitForCondition(web,"pennant cleared","!document.querySelector('.allyIntro')");
            await Check(web,"station deferred until anchor up","document.getElementById('notices').innerText.includes('已落旗 · 锚泊')&&document.getElementById('driveMode').innerText==='锚泊'");
            await Check(web,"received order saved","window.brasswakeClosing()");
        }
        private static Task AutoDial(CoreWebView2 web) {
            return Check(web,"automatic passage enabled","document.querySelector('#navRate')?.getAttribute('aria-pressed')==='true'&&!document.querySelector('#navSlower,#navFaster')");
        }
        private static async Task StartBattle(CoreWebView2 web, SaveSlots files, Action<int, int> resize) {
            await Click(web, "nav:close");
            // Follow the same reef -> coast -> drop anchor prompts a first
            // time player can see. No pilot, travel coordinates or save edit.
            await SailUntil(web, "#firstSail[data-step=cruise]:not([hidden]) [data-act=\"nav:mentor:do-ahead\"]");
            await Check(web,"one sail order at a time","!document.querySelector('#firstSail [data-act=\"nav:mentor:do-astern\"]')");
            await Key(web,"KeyW");
            await WaitForCondition(web,"half sail on the dial","document.getElementById('driveMode').textContent==='半帆'",true);
            await AutoDial(web);
            await SailUntil(web, "#firstSail[data-step=lift]:not([hidden]) [data-act=\"nav:mentor:do-astern\"]");
            await Check(web,"lookout sighted cargo", "document.querySelector('#firstSail').innerText.includes('木箱')");
            await Snapshot(web,"reef-at-crates");
            await Key(web,"KeyS");
            await WaitForCondition(web,"approaching on the existing heading","document.getElementById('driveMode').textContent==='一档帆'&&document.querySelector('#firstSail[data-step=lift]:not([hidden]) header')?.innerText.includes('接近木箱')",true);
            await Check(web,"no extra input to sail past the crates","!document.querySelector('#firstSail [data-act^=\"nav:mentor:do-\"]')");
            await Check(web,"one reef on the dial","document.getElementById('driveMode').textContent==='一档帆'");
            await Check(web,"pass beside the cargo","document.querySelector('#firstSail[data-step=lift] header b')?.textContent==='接近木箱'");
            await Check(web,"sail order accepted once","document.querySelector('#firstSail .reefCheck')?.innerText.includes('一档帆')&&!document.querySelector('#firstSail .reefCheck button')");
            await WaitForCondition(web,"canvas gathering","document.querySelector('#voyage [data-cloth=down] .clothTravel')?.getBoundingClientRect().height>0");
            await Snapshot(web,"alongside-crates",95);
            await AutoDial(web);
            await SailUntil(web,"#firstSail [data-act=\"nav:mentor:do-stop\"]");
            await Check(web,"next order replaces reef receipt","!document.querySelector('#firstSail .reefCheck')");
            await Snapshot(web,"stop-at-crates");
            await Key(web,"KeyX");
            await SailUntil(web,"#firstSail [data-act=\"nav:mentor:do-anchor\"]");
            await Snapshot(web,"anchor-at-crates");
            await Click(web,"nav:mentor:do-anchor");
            await SailUntil(web,"#firstSail [data-act=\"nav:mentor:do-use\"]");
            await Snapshot(web,"lift-crates");
            await Key(web,"KeyF");
            await Check(web,"first haul stays solo","document.querySelectorAll('.navFleetRows [data-wing]').length===1&&document.getElementById('navForm').hidden");
            await SailUntil(web, "#actionAtSea .operation");
            await WaitForCondition(web, "crate off the raft", "document.querySelector('#actionAtSea progress')?.position >= .47", true);
            await Snapshot(web, "salvage");
            await WaitForCondition(web,"stores aboard","!document.querySelector('#actionAtSea .operation')&&window.brasswakeClosing()",true);
            if(!files.Read("slot.0",false).Contains("\"q\":12"))throw new Exception("没有捞到麦粮");
            if(files.Read("slot.0",false).Contains("\"maeve\""))throw new Exception("打捞时提前入队");
            await WaitForCondition(web,"paper hint after station","!!document.querySelector('#lessonAction [data-beat=paper]')&&document.getElementById('watchChartKey')?.innerText.includes('航次日志')");
            await Check(web,"one matching M control","(()=>{const k=document.getElementById('watchChartKey'),a=document.querySelector('#actionAtSea [data-act=\"nav:anchor\"]'),l=document.getElementById('lessonLight');return k.innerText.includes('M')&&k.parentNode.dataset.tip.includes('航次日志')&&!document.querySelector('#actionAtSea [data-act=\"nav:letter\"]')&&a&&!a.classList.contains('primary')&&!a.disabled&&!l.hidden&&l.getBoundingClientRect().height<k.getBoundingClientRect().height+24})()");
            await Snapshot(web,"next-letter");
            await Click(web, "nav:map");
            await WaitFor(web, ".letterGrid");
            await Check(web,"spent clue filed away","!document.querySelector('.letterGrid .fisherLine')&&document.querySelector('.letterGrid .written').textContent.includes('29.5')&&document.querySelector('.letterGrid .ruler').textContent.includes('白鲸湾')");
            await Check(web,"old order ready before any chart click", "!document.querySelector('#inkRun').disabled && !!document.querySelector('#invoiceRun') && !document.querySelector('[data-act=\"nav:plot:p1\"]')");
            await Snapshot(web,"blank-letter");
            await Check(web,"measure on chart", "(()=>{const t=document.querySelector('#navMap'),r=t.getBoundingClientRect();t.dispatchEvent(new MouseEvent('click',{clientX:r.x+r.width*(.5+11.5/44),clientY:r.y+r.height/2-r.width*8/44,bubbles:true}));return !document.querySelector('#inkRun').disabled && document.getElementById('paperRun').textContent.includes('海里')})()");
            await CheckChartBounds(web,"first letter",false);
            await Snapshot(web,"merchant-letter");
            resize(1280,720);
            await Task.Delay(450);
            await CheckChartBounds(web,"first letter small",false);
            await Check(web,"small ruler still usable","(()=>{const b=document.querySelector('#inkRun'),r=b.getBoundingClientRect();return !b.disabled&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&document.getElementById('paperRun').textContent.includes('海里')})()");
            await Snapshot(web,"merchant-letter-small");
            resize(1440,900);
            await Task.Delay(450);
            await Check(web,"record draft","(()=>{let q=document.getElementById('navMap')._ink;return !!(q&&(window.__draft=[q.x,q.z]))})()");
            await Check(web,"observe from letter","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'})),true)");
            await WaitFor(web,".glassBoard");
            await Click(web,"nav:foldGlass");
            await Click(web,"nav:map");
            await WaitFor(web,".letterGrid");
            await Check(web,"draft kept after sextant","(()=>{let q=document.getElementById('navMap')._ink;return q&&q.x===window.__draft[0]&&q.z===window.__draft[1]&&!document.getElementById('inkRun').disabled})()");
            await Click(web,"nav:ink:invoice");
            await WaitForCondition(web,"chart after plotting","document.getElementById('watchChartKey')?.innerText.includes('群岛海图')");
            await Check(web,"anchor comes after the log","!!document.querySelector('#actionAtSea .primary[data-act=\"nav:anchor\"]')");
            await Snapshot(web,"plotted-log");
            // Sail home using the real chart. Only this successful arrival awards the tender.
            await Click(web,"nav:map");
            if(await web.ExecuteScriptAsync("!!document.querySelector('.letterGrid')")=="true")await Click(web,"nav:ports");
            await Click(web,"nav:method:auto");await Click(web,"nav:plot:p0");
            await SailUntil(web,"#actionAtSea [data-act=\"nav:contact:p0\"]");
            await Click(web,"nav:contact:p0");
            // This is the first actual port call. The prologue can own the
            // screen until the player returns to port. Keep the story open
            // for later, without silently choosing either answer.
            await WaitFor(web,"[data-act=skipScene], .portIdentity");
            if(await web.ExecuteScriptAsync("!!document.querySelector('[data-act=skipScene]')")=="true"){
                await Snapshot(web,"first-return-story");
                await Click(web,"skipScene");
            }
            await WaitFor(web,".portIdentity");
            if(!files.Read("slot.0",false).Contains("\"maeve\""))throw new Exception("靠港仍缺梅芙");
            await Snapshot(web,"partner-harbour");await Click(web,"castOff");await FirstPartner(web);
            await Key(web,"KeyL");await WaitFor(web,"[data-act=\"journey:relearn\"]");await Click(web,"journey:relearn");
            await WaitFor(web,"#firstSail[data-step=wind]:not([hidden])");await Click(web,"nav:mentor:skip");
            await WaitForCondition(web,"two ships after review","document.querySelectorAll('.navFleetRows [data-wing]').length===2");
            await Click(web,"nav:map");if(await web.ExecuteScriptAsync("!document.querySelector('.letterGrid')")=="true")await Click(web,"nav:letter");
            await Click(web,"nav:ink:invoice");
            await Click(web,"nav:anchor");
            await Click(web,"nav:ahead");
            await Click(web,"nav:ahead");
            await WaitForCondition(web,"anchor clear after partner","document.getElementById('driveMode').textContent==='半帆'",true);
            // The direct merchant course can miss a moving patrol. For this
            // contact test the player deliberately sails up the salt flats.
            await Click(web,"nav:ahead");
            await Check(web,"steer twenty degrees toward the patrol","(()=>{for(let i=0;i<4;i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Comma',shiftKey:true}));return true})()");
            await AutoDial(web);
            await SailUntil(web, ".sightingCard");
            await Check(web, "lookout", "!!document.querySelector('.sightingCard [data-lookout]')");
            await Snapshot(web, "lookout");
            await Key(web,"KeyO");
            await WaitFor(web,"#fieldGlass:not([hidden])");
            await Snapshot(web,"lookout-scope",820);
            await Key(web,"KeyO");
            await WaitFor(web,".sightingCard");
            // Read the same relative bearing that turns the report rose.
            // Aim two compass points to starboard of the moving contact.
            // The old fixed 45 degree port turn took us away from it.
            await Check(web,"read initial bearing","(()=>{const rose=document.querySelector('.sightingCard .reportRose');"+
                "const a=parseFloat(rose?.style.getPropertyValue('--bearing'));if(!Number.isFinite(a))return false;"+
                "window.testHelmSteps=Math.round((a*180/Math.PI+22.5)/5);return Math.abs(window.testHelmSteps)<=36})()");
            await Click(web, "nav:report:resume");
            await Check(web, "alter the course on sighting", "(()=>{const n=window.testHelmSteps;delete window.testHelmSteps;"+
                "if(!Number.isInteger(n))return false;for(let i=0;i<Math.abs(n);i++)window.dispatchEvent(new KeyboardEvent('keydown',"+
                "{code:n>0?'Period':'Comma',shiftKey:true}));return true})()");
            await AutoDial(web);
            await WaitForCondition(web,"real contact","!!document.querySelector('#actionAtSea [data-act=\"nav:contact:e0\"],.bridgeView')",true);
            if(await web.ExecuteScriptAsync("!!document.querySelector('.bridgeView')")!="true")await Click(web, "nav:contact:e0");
            await WaitFor(web, ".bridgeView .mounted");
            await Check(web, "bridge helm", "document.querySelector('.bridgeView .mounted .windRose') && document.querySelector('.logFace #combatSpeed') && document.querySelectorAll('.bridgeView .mounted .socket').length===8");
            await Check(web,"real distances instead of staged gun lesson","!document.querySelector('#battleLesson:not([hidden])') && window.brasswakeClosing()");
            if(!files.Read("slot.0",false).Contains("\"lesson\":false"))throw new Exception("实海遭遇切换了演练阵位");
            await Snapshot(web, "opening-battle");
            await StartCadence(web);
            await Click(web, "b:fire");
            await FirstWaterShot(web);
            await Task.Delay(850);
            await EndCadence(web,"first-salvo");
            await Click(web, "b:play");
            await Click(web, "b:bridge");
            await WaitFor(web, ".modal-signals");
            await Click(web, "pennant:group:2");
            await Click(web, "pennant:send:rear:0");
            await Click(web, "b:bridge");
            await WaitFor(web, ".modal-signals .boardShip [data-act=\"pennant:pick:2\"] em");
            await Check(web, "save pending signal", "window.brasswakeClosing()");
            string state = files.Read("slot.0", false);
            if (!state.Contains("\"key\":\"fire\"") || !state.Contains("\"bridge\":true") ||
                !state.Contains("\"key\":\"pennant\"") || !state.Contains("\"ships\":[2]") ||
                !state.Contains("\"tactic\":\"rear\"") ||
                !state.Contains("\"selection\":[1]")) throw new Exception("缺失第一轮齐射、舰桥或旗令记录");
        }
        private static async Task ContinueBattle(CoreWebView2 web, SaveSlots files) {
            Program.Log("Third process");
            await Click(web, "load:0");
            await WaitFor(web, ".bridgeView");
            await Click(web, "b:bridge");
            await WaitFor(web, ".modal-signals .boardShip [data-act=\"pennant:pick:2\"] em");
            await Check(web, "restored pending signal", "document.querySelector(\".modal-signals .boardShip [data-act='pennant:pick:2'] em\").textContent.includes('待传达 后卫')");
            await Click(web, "back");
            await StartCadence(web);
            await Click(web, "b:play");
            await WaitForCondition(web, "delivered rear order", "document.querySelector('#signalState')?.textContent.includes('后卫')===true",false,true);
            await EndCadence(web,"flag-delivery");
            Program.Log("delivered rear order = true");
            await WaitFor(web, ".bridgeView");
            await Click(web, "b:menu");
            await Click(web, "retreat");
            await Click(web, "confirm");
            await Check(web, "withdrawal is a manoeuvre", "!document.querySelector('[data-act=\"returnPort:sea\"]') && document.querySelector('.bridgeView')");
            await StartCadence(web);
            await Check(web, "accelerate withdrawal", "window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit4'}))");
            await WaitForCondition(web, "withdrawal report", "!!document.querySelector(\'[data-act=\"returnPort:sea\"]\')", false, true);
            await EndCadence(web,"withdrawal");
            await Click(web, "debrief");
            await WaitFor(web, ".modal-debrief .debriefPanel");
            await Click(web, "back");
            await WaitFor(web, ".modal-report");
            await Click(web, "returnPort:sea");
            await Check(web, "returned to sea", "document.querySelector('#voyage') && window.brasswakeClosing()");
            await Task.Delay(650);
            await Snapshot(web,"disoriented");
            await Check(web,"request help before training","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR',shiftKey:true})),true)");
            await WaitForCondition(web,"navigation officer waits for practice","document.getElementById('notices')?.innerText.includes('手测')");
            await Key(web,"KeyR");
            await TakeReading(web,false,"aftermath-");
            await DrawFix(web);
            await Check(web,"second drawing after withdrawal","document.querySelector('.glassPractice').textContent.includes('2 / 3')");
            await Snapshot(web,"aftermath-fix");
            await Click(web,"nav:foldGlass");
            await WaitForCondition(web, "fresh fix after action", "document.getElementById('navSky')?.textContent.includes('校正')",true);
            await Check(web,"record post-battle fix","window.brasswakeClosing()");
            string raw = files.Read("slot.0", false);
            if (!raw.Contains("\"battle\":null") || !raw.Contains("\"atSea\":true") || !raw.Contains("\"debrief\":{\"version\":1")) throw new Exception("撤离结算未保存");
        }
        private static async Task CheckArtwork(CoreWebView2 web, int count) {
            // CSS backgrounds are not in document.images. Decode each external
            // file from the packaged Content tree and count distinct crops.
            await Check(web, "distinct posters " + count,
                "(()=>{const frames=[...document.querySelectorAll('.marinerShelf .marinerPoster i')].map(el=>getComputedStyle(el));" +
                "const sources=[...new Set(frames.map(css=>css.backgroundImage.slice(5,-2)))];" +
                "window.posterFiles=sources.map(src=>{const img=new Image();img.src=src;return img});" +
                "return frames.length===" + count + "&&new Set(frames.map(css=>css.backgroundImage+css.backgroundPosition)).size===" + count +
                "&&sources.length===" + (count==12?4:2) + "})()");
            await WaitForCondition(web, "captain artwork", "window.posterFiles.every(img=>img.complete&&img.naturalHeight>0&&img.naturalWidth>0)");
            await Check(web, "external posters " + count, "window.posterFiles.every(img=>img.src.includes('/assets/officers-'))");
            await web.ExecuteScriptAsync("delete window.posterFiles");
        }
        private static async Task EnlistCaptain(CoreWebView2 web, SaveSlots files) {
            Program.Log("Fourth process");
            await Click(web, "load:0");
            await WaitFor(web, "#voyage");
            await AutoDial(web);
            await Click(web, "nav:map");
            await Click(web, "nav:method:auto");
            await Click(web, "nav:plot:p0");
            await SailUntil(web, "#actionAtSea [data-act=\"nav:contact:p0\"]");
            await Click(web, "nav:contact:p0");
            await WaitFor(web,"[data-act=skipScene], .portIdentity");
            if(await web.ExecuteScriptAsync("!!document.querySelector('[data-act=skipScene]')")=="true")await Click(web,"skipScene");
            await WaitFor(web, ".portIdentity");
            await Click(web, "crew:open:1");
            await Click(web, "crew:ship:4");
            await Click(web, "crew:book:4");
            await CheckArtwork(web, 12);
            await Snapshot(web,"captains");
            await Click(web, "crew:catalog:ordinary");
            await CheckArtwork(web, 8);
            await Click(web, "crew:profile:wu:4");
            await Click(web, "crew:portrait:wu");
            await Click(web, "crew:leaf:1");
            await Check(web, "turn to Mira", "document.querySelector('.modal-portrait h2').textContent==='米拉'&&getComputedStyle(document.querySelector('.portraitGallery .marinerPoster i')).backgroundImage.includes('officers-6.png')");
            await Click(web, "back");
            await Click(web, "back");
            await Click(web, "crew:catalog:rare");
            await Click(web, "crew:profile:lin:4");
            await Check(web, "full body", "getComputedStyle(document.querySelector('.profileRoom .marinerPoster i')).backgroundImage.includes('officers-1.png')");
            await Snapshot(web,"captain-meet");
            await Click(web, "crew:meet:lin:0");
            await Click(web, "crew:assign:lin:guard");
            await Click(web, "crew:fit:4");
            foreach (string item in new [] {"echo", "lamp"}) {
                await Click(web, "relic:pick:" + item);
                await Click(web, "relic:apply:" + item);
                await Click(web, "confirm");
            }
            await Check(web, "save assignment and relics", "window.brasswakeClosing()");
            string raw = files.Read("slot.0", false);
            if (!raw.Contains("\"captain\":\"lin\"") || !raw.Contains("\"relics\":[\"echo\",\"lamp\"]")) throw new Exception("委任与珍藏未落盘");
        }
        private static async Task CheckRoster(CoreWebView2 web, SaveSlots files) {
            Program.Log("Fifth process");
            await Click(web, "load:0");
            await WaitFor(web, ".portIdentity");
            await Click(web, "crew:open:1");
            await Click(web, "crew:ship:4");
            await WaitFor(web, "[data-act=\"crew:profile:lin:4\"]");
            await Check(web, "restored captain", "document.querySelector('.staffCard h3').textContent==='林澄'");
            await Click(web, "crew:profile:lin:4");
            await Snapshot(web,"captain-appointed");
            await Click(web, "crew:chat:lin:port");
            await Check(web, "quayside reply", "document.querySelector('.quayAnswer')?.dataset.speaker==='lin' && document.querySelectorAll('.profileRoom [data-speaker]').length===1");
            await Snapshot(web, "quayside");
            await Click(web, "back");
            await Click(web, "crew:fit:4");
            await Check(web, "roster resaved", "window.brasswakeClosing()");
            string raw = files.Read("slot.0", false);
            if (!raw.Contains("\"relics\":[\"echo\",\"lamp\"]")) throw new Exception("读回委任后配件丢失");
        }
        // A separate, disposable profile exercises the ship-specific consoles
        // through the same charter, drills and controls a captain would use.
        private static async Task CompareHelms(CoreWebView2 web, SaveSlots files) {
            foreach (string hull in new[] {"swift","freight","winch"}) {
                await Click(web, "new");
                await WaitFor(web, "[data-act=\"lead:"+hull+"\"]");
                await Click(web, "lead:"+hull);
                await Click(web, "start");
                if (hull!="swift") await Click(web, "confirm");
                await WaitFor(web, ".pedestal[data-yard=\""+hull+"\"]");
                await Click(web, "nav:view");
                await Task.Delay(1090);
                await Check(web, "instrument clearances "+hull,
                    "(()=>{const b=Array.from(document.querySelectorAll('.pedestal .socket'));return b.length===8 && b.every(x=>{const r=x.getBoundingClientRect();return r.left>0 && r.bottom<=innerHeight && (!x.querySelector('.handGrip')||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===x.querySelector('button'))})})()");
                await Snapshot(web,hull);
                if(hull=="winch"){
                    await Click(web,"nav:mentor:skip");
                    break;
                }
                if(hull=="swift"){
                    await Click(web,"nav:mentor:skip");
                    await Click(web,"nav:view");
                    await Task.Delay(370);
                    await Check(web,"no repeated lesson","document.getElementById('firstSail').hidden&&!document.querySelector('.mateCue')&&document.querySelector('#lessonLight').hidden");
                    await Click(web,"journey:tasks");
                    await WaitFor(web,"[data-act=\"journey:relearn\"]");
                    await Click(web,"journey:relearn");
                    await WaitFor(web,"#firstSail[data-step=letter]:not([hidden])");
                    await Check(web,"resuming has not duplicated any ships","document.querySelectorAll('.navFleetRows [data-wing]').length===1");
                }
                await Click(web,"menu");
                await Click(web,"mainMenu");
                await WaitFor(web,"[data-act=\"new\"]");
            }
            await Click(web,"nav:contact:p0");
            await WaitFor(web,"[data-act=skipScene]");await Click(web,"skipScene");
            await WaitFor(web,".portIdentity");
            await Click(web,"portServices");
            await Click(web,"drill:start");
            await WaitFor(web,"#voyage.training");
            string before=files.Read("slot.0",false);
            await Click(web,"nav:map");
            await WaitFor(web,".berthLesson");
            await Task.Delay(380);
            await Check(web,"drill fits", "(()=>{const a=document.querySelector('.pilotExercise').getBoundingClientRect(),b=Array.from(document.querySelectorAll('.berthLesson svg.berthDial'));return a.top>12&&a.bottom<innerHeight-12&&b.length===2&&Math.abs(b[0].getBoundingClientRect().top-b[1].getBoundingClientRect().top)<14})()");
            await Snapshot(web,"drill");
            await Click(web,"drill:boats");
            await WaitFor(web,".trialList");
            await Task.Delay(260);
            await Check(web,"trial list fits","(()=>{const boats=Array.from(document.querySelectorAll('.trialList button'));return boats.length===7&&boats.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.top>0&&r.bottom<innerHeight&&r.right<=innerWidth&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b})})()");
            await Snapshot(web,"trial-shipyard");
            foreach(string id in new[]{"sail","twin","paddle","screw","living","vector","own"}){
                string drive=id=="own"?"sail":id;
                await Click(web,"drill:choose:"+id);
                await WaitFor(web,"#voyage.training .handleRail[data-plant="+drive+"]");
                if(id=="paddle"||id=="living"){
                    await Click(web,"nav:water");
                    await WaitFor(web,"#paceDial");
                    await Task.Delay(290);
                    await Check(web,"telegraph hit regions "+id,"(()=>{const ticks=[...document.querySelectorAll('#paceDial button')];return ticks.length===17&&ticks.every(b=>{const r=b.getBoundingClientRect();return !b.disabled&&r.width>=7&&r.left>0&&r.right<=innerWidth&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b})})()");
                    await Click(web,"nav:pace:55");
                    await WaitForCondition(web,"fine power "+id,"document.getElementById('paceOrder').textContent==='55%'&&document.getElementById('driveMode').textContent.endsWith('55%')",true);
                    await Check(web,"follower estimate "+id,"!document.getElementById('paceLimit').hidden&&!document.getElementById('paceHand').hidden");
                    await Snapshot(web,"fine-"+id);
                    await Click(web,"nav:water");
                    await Check(web,"closed telegraph "+id,"document.getElementById('waterWatch').hidden&&document.getElementById('driveMode').textContent.endsWith('55%')");
                    await Check(web,"step up "+id,"(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'})),true)");
                    await Click(web,"nav:water");
                    await WaitForCondition(web,"next coarse notch "+id,"document.getElementById('paceOrder').textContent==='68%'",true);
                    await Click(web,"nav:water");
                }
                if(id=="screw"){
                    await Click(web,"drill:start");
                    await WaitFor(web,"#voyage.training .handleRail[data-plant=screw]");
                    await Click(web,"nav:water");
                    await Check(web,"fine adjustment after handover","!document.querySelector('[data-act=\"nav:trimCourse:right\"]').disabled");
                    await Click(web,"nav:water");
                }
                await Click(web,"nav:map");
                await WaitFor(web,".berthLesson");
                if(id=="own")break;
                await Click(web,"drill:boats");
                await Check(web,"loan "+id,"document.querySelector('.trialList [aria-current=true]').dataset.act==='drill:choose:"+id+"'");
                if(files.Read("slot.0",false)!=before)throw new Exception("试船覆盖了商会存档");
            }
            await Click(web,"nav:nightDrill");
            await Task.Delay(1020);
            await Check(web,"practice watch", "document.getElementById('chartLog').textContent.includes('21:00')");
            await Snapshot(web,"night-harbour");
            await Click(web,"nav:bearing");
            await Task.Delay(1250);
            await Snapshot(web,"leading-line");
            await Click(web,"nav:bearing");
            await Click(web,"nav:sight");
            await WaitForCondition(web,"star finder", "document.querySelector('.glassBoard')?.innerText.includes('北辰')");
            await WaitFor(web,"#glassDesk[data-stage=search]");
            await Task.Delay(1430);
            await Check(web,"seven stars and paper pointer", "document.querySelectorAll('#northCard svg circle').length===8");
            await Snapshot(web,"guide-star");
            await Click(web,"nav:nextGlass");
            await Check(web,"lunar alternative","document.querySelector('.glassBoard')?.innerText.includes('月亮')");
            await Click(web,"nav:foldGlass");
            await Click(web,"nav:map");
            await Click(web,"nav:hourDrill");
            await Task.Delay(380);
            await Check(web,"later watch", "document.getElementById('chartLog').textContent.includes('22:00')");
            await Click(web,"nav:sight");
            await WaitFor(web,".glassBoard");
            await WaitFor(web,"#glassDesk[data-stage=search]");
            await Task.Delay(1350);
            await Check(web,"same finder after one hour","!!document.querySelector('#northCard svg')");
            await Snapshot(web,"star-turn");
            await Click(web,"nav:foldGlass");
            await Click(web,"nav:map");
            await Click(web,"nav:nightDrill");
            // A paused exercise freezes even the wetting and drying of timber.
            // Furl the canvas and anchor before the fixed-camera rain study.
            await Click(web,"nav:stop");
            await WaitForCondition(web,"exercise stopped","Number(document.getElementById('knots').textContent)<=1.5",true);
            await Click(web,"nav:anchor");
            await Task.Delay(3800);
            await Check(web,"stationary weather sample","Number(document.getElementById('knots').textContent)<0.1");
            await Snapshot(web,"dry-deck");
            await Click(web,"nav:map");
            await Click(web,"nav:nightDrill");
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:rain");
            await Task.Delay(990);
            await Snapshot(web,"night-rain");
            await Click(web,"nav:map");
            await Click(web,"nav:nightDrill");
            await Task.Delay(1040);
            await Check(web,"rain obscures sun","document.querySelector('#chartLog').textContent.includes('云雾遮天')");
            await Snapshot(web,"downpour");
            await Click(web,"nav:sight");
            await Check(web,"overcast blocks sun","!document.querySelector('.glassBoard')");
            // Hold the same day, position and camera through a shower.
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:rain");
            await Click(web,"nav:pause");
            await StartCadence(web);
            await Task.Delay(8000);
            await EndCadence(web,"downpour");
            await Snapshot(web,"wet-deck");
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:clear");
            await Click(web,"nav:pause");
            await Task.Delay(1100);
            await Snapshot(web,"wet-sun");
            await Task.Delay(20000);
            await Snapshot(web,"deck-after-20");
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:bank");
            await Task.Delay(2950);
            await Snapshot(web,"rain-wall");
            await Click(web,"nav:map");
            await Click(web,"nav:hourDrill");
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:bank");
            await Task.Delay(2270);
            await Snapshot(web,"cloud-turn");
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:fog");
            await Task.Delay(990);
            await Snapshot(web,"mist");
            await Click(web,"nav:map");
            await Click(web,"nav:weatherDrill:clear");
            await Click(web,"nav:map");
            await Click(web,"drill:leave");
            await WaitFor(web,".portIdentity");
            if (files.Read("slot.0",false)!=before) throw new Exception("夜航练习覆盖了商会存档");
            Program.Log("separate exercise = true");
        }
        // Exercise the normal pan, orbit and zoom handlers in an isolated
        // profile at default sensitivity. Each angle starts at double-click.
        private static async Task LookAtPier(CoreWebView2 web, string label, string camera) {
            await Check(web,label,"((yaw,pitch,zoom,pan)=>{"+
                "const w=document.getElementById('water'),k=Math.min(innerWidth/1536,innerHeight/876);"+
                "w.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));"+
                "function drag(x,y,shiftKey){for(const type of ['pointerdown','pointermove','pointerup']){"+
                "let f=type==='pointerdown'?0:k;w.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,shiftKey,clientX:930+x*f,clientY:230+y*f}))}}"+
                "drag((yaw-1.116)/.005,(pitch-.159)/.005,false);if(pan)drag(0,pan/.0012,true);"+
                "for(let i=0;i<4;i++)w.dispatchEvent(new WheelEvent('wheel',{bubbles:true,deltaY:Math.log(zoom)/.00452}));"+
                "return w.style.cursor==='grab'})("+camera+")");
            await Task.Delay(1020);
            await Snapshot(web,label);
        }
        // Drive the same controls as a player, then read the instrument,
        // not an internal ship record. The fixture has already cleared land.
        private static async Task CompareDrive(CoreWebView2 web, string key) {
            string drive=key.Substring(6);
            await Click(web,"nav:water");
            await WaitFor(web,"#waterWatch[data-drive="+drive+"]");
            string actions=drive=="screw"?"KeyW,KeyD":drive=="living"?"KeyX,KeyD":
                drive=="vector"?"ShiftLeft,KeyD":"Digit2,Digit3";
            await Check(web,"order "+drive,"(()=>{for(const code of '"+actions+"'.split(','))window.dispatchEvent(new KeyboardEvent('keydown',{code,shiftKey:code==='KeyD'&&'"+drive+"'==='vector'}));return true})()");
            string dial="document.getElementById('waterWatch').style.getPropertyValue(";
            string target=drive=="screw"?"Number("+dial+"'--wash'))>.24":
                drive=="living"?"parseFloat("+dial+"'--fin'))< -24":
                drive=="vector"?"Number("+dial+"'--jet'))>.48":
                "Number("+dial+"'--port'))>.21 && Number("+dial+"'--starboard'))< -.19";
            await WaitForCondition(web,"response "+drive,target,true);
            await Task.Delay(230);
            await Snapshot(web,key);
            await Check(web,"release "+drive,"(()=>{for(const code of '"+actions+"'.split(','))window.dispatchEvent(new KeyboardEvent('keyup',{code}));return true})()");
            await Click(web,"nav:water");
        }
        // Re-open real career saves at fixed positions. Never read a player's data.
        // Ordinary player actions on a generated, isolated port save. Both
        // sizes use the packaged renderer, with no script access to game state.
        private static async Task GalleryFrame(CoreWebView2 web, string label) {
            await Task.Delay(460);
            await Check(web, "visible controls "+label,
                "(()=>{const all=[...document.querySelectorAll('.showroom .yardMark,.showroom .showAction button,.showroom .cameraKeys button')];" +
                "return all.length>2&&all.every(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1})})()");
            await Snapshot(web, label);
        }
        private static async Task TrialMotion(CoreWebView2 web, string name) {
            await StartCadence(web);
            await Click(web,"b:play");
            await WaitForCondition(web,"opening helm under way","document.getElementById('bridgeTime')?.innerText==='00:03'",false,true);
            await EndCadence(web,name);
            await Snapshot(web,name);
        }
        private static async Task MaskReady(CoreWebView2 web,string selector) {
            // A CSS variable relative to the stylesheet can silently request
            // /game/game/ships even when the element itself is present.
            await Check(web,"mask location "+selector,"(()=>{const e=document.querySelector('"+selector+"'),s=getComputedStyle(e);"+
                "if(!s.maskImage.includes('https://brasswake.example/game/ships/freight.webp')||s.maskSize!=='contain'||e.offsetWidth<=70||e.offsetHeight<=50)return false;"+
                "window.__mask='waiting';const p=new Image();p.src='https://brasswake.example/game/ships/freight.webp';"+
                "p.decode().then(()=>{window.__mask=p.naturalWidth>0?'decoded':'empty'},()=>{window.__mask='error'});return true})()");
            await WaitForCondition(web,"mask decoded","window.__mask==='decoded'");
        }
        private static async Task CompareGallery(CoreWebView2 web, SaveSlots files, Action<int, int> resize) {
            await Click(web, "portServices");
            await Click(web, "go:album");
            await WaitFor(web, ".albumHull");
            await Check(web,"unowned silhouettes only","(()=>{const a=[...document.querySelectorAll('.unknownHull')];return a.length===44&&a.every(e=>e.querySelector('.shipSilhouette')&&!e.querySelector('img,[data-print]'))})()");
            await MaskReady(web,".unknownHull .shipSilhouette");
            await Snapshot(web,"gallery-silhouettes");
            await Check(web,"unowned hull only gives clues","(document.querySelector('.unknownHull').click(),!!document.querySelector('#modal .shipLead .shipSilhouette')&&!document.querySelector('.gallery,#modal .shipLead img,#modal [data-act=trial]'))");
            await MaskReady(web,"#modal .shipLead .shipSilhouette");
            await Snapshot(web,"gallery-clue");
            await Click(web,"back");
            await Click(web,"go:market");
            await Click(web,"go:market:auction");
            await WaitFor(web,".auctionFeature [data-starter-view] #water");
            await Task.Delay(640);
            await CompareHover(web,".lotCard:not(.on)","gallery-lot-compare");
            await Click(web,"lot:1");
            await WaitFor(web,".auctionFeature [data-starter-view] #water");
            await TurnModel(web,"turn the auction model");
            await Snapshot(web,"gallery-auction",550);
            await Click(web,"go:album");
            await Click(web,"go:album:yard");
            await WaitFor(web,".yardFeatured [data-starter-view] #water");
            await CompareHover(web,".yardOffer:not(.on) button","gallery-yard-compare");
            await Click(web,"yardPick:swift");
            await WaitFor(web,".yardFeatured [data-starter-view][data-type=swift] #water");
            await Click(web,"hullSection");
            await WaitFor(web,".yardFeatured [data-section=on] #water");
            await Snapshot(web,"gallery-yard-cut",650);
            await Click(web,"go:album:all");
            await WaitFor(web,".albumHull");
            await Check(web,"one canvas back from the shipyard","!document.querySelector('[data-starter-view]')&&document.querySelectorAll('#water').length===1&&document.querySelectorAll('.unknownHull').length>30");
            await Click(web, "viewType:swift");
            await WaitFor(web, ".gallery .yardStory");
            await Check(web,"first page is overview","!document.querySelector('.yardCompare,.shipSpec')&&document.querySelector('.yardMark h3').textContent==='通用船型'");
            await Check(web,"catalogue hull size instead of individual name","document.querySelector('.gallery .showroomHead .eyebrow').textContent.includes('小型')&&!document.querySelector('.gallery .showroomHead').textContent.includes('追风')");
            await GalleryFrame(web, "gallery-common");
            foreach (string id in new [] {"court","league","forge","blackflag","survey","harbor"}) {
                await Click(web,"showOrigin:"+id);
                if (id=="court") await Check(web,"unowned variant","document.querySelector('.yardLead').textContent.includes('仅有其他来历')&&!document.querySelector('.showAction [data-act^=manage]')");
                if (id=="blackflag") await Check(web,"owned variant","document.querySelector('.yardLead').textContent.includes('夜渡')&&!document.querySelector('.gallery').innerText.includes('追风')&&!!document.querySelector('.showAction [data-act^=manage]')");
                await GalleryFrame(web,"gallery-"+id);
            }
            await Click(web, "showTab:compare");
            await Click(web, "showOrigin:blackflag");
            await Check(web, "seven same-hull variants", "document.querySelectorAll('.yardCompare button').length===7&&document.querySelector('.yardCompare [aria-pressed=true]').dataset.act==='showOrigin:blackflag'");
            await GalleryFrame(web, "port-gallery");
            await Click(web, "showTab:colors");
            await Click(web, "tryPaint:3");
            await Check(web,"paint only on exhibit","document.querySelector('.paints .on').dataset.act==='tryPaint:3'");
            await Click(web,"actionPreview");
            await Snapshot(web,"gallery-paint");
            await Click(web,"trySkin:5");
            await Check(web, "rare paint preview","document.querySelector('.skinStrip .on').dataset.act==='trySkin:5'");
            await Check(web, "restore shipyard paint","(document.querySelector('.paints i svg').closest('button').click(),true)");
            await Check(web, "black flag finish","document.querySelector('.skinStrip .on').dataset.act==='trySkin:0'&&document.querySelector('.lookCaption').textContent.includes('墨黑绯边')");
            await Snapshot(web,"gallery-finish");
            await Click(web, "showTab:compare");
            await Click(web, "showOrigin:forge");
            await Click(web, "trial");
            await WaitFor(web, ".bridgeView .mounted");
            await Check(web,"trial keeps sail equipment", "document.querySelector('.bridgeView .mounted').dataset.plant==='sail'&&document.querySelector('.bridgeView .banks')&&document.querySelector('.bridgeView').innerText.includes('调帆过风')");
            await Check(web,"exhibit trial uses model name","document.getElementById('bridgeGoal').previousElementSibling.textContent==='试航 · 雨燕型'");
            await Snapshot(web,"gallery-trial");
            await TrialMotion(web,"gallery-trial-moving");
            await Click(web, "b:menu");
            await WaitFor(web, "[data-act=leavePractice]");
            await Click(web, "leavePractice");
            await WaitFor(web, ".gallery .yardMark");
            await Check(web,"return to selected builder","document.querySelector('.yardMark h3').textContent==='赤炉工业联合体'");
            await Click(web, "showOrigin:blackflag");
            await Click(web, "showTab:overview");
            await Check(web,"show ships with different drives","(document.querySelector('.galleryRig summary').click(),document.querySelector('.galleryRig[open] .rigList')?.innerText.includes('夜渡'))");
            await Snapshot(web,"gallery-sisters");
            await Click(web,"galleryHull:5");
            await Check(web,"preview selected ship equipment","document.querySelector('.galleryRig .rigName').textContent.includes('夜渡')&&document.querySelector('.galleryRig .rigName').textContent.includes('明轮')");
            await Snapshot(web,"gallery-prize",570);
            await Check(web, "open night ferry", "(document.querySelector('.showAction [data-act^=manage]').click(),true)");
            await WaitFor(web, ".dockCard.on");
            await Check(web, "right vessel in dock","document.querySelector('.dockCard.on').textContent.includes('夜渡')&&document.querySelector('.realBuilder').textContent.includes('黑旗')");
            await Check(web,"condensed roster","document.querySelectorAll('.rosterBrief b').length===6&&document.querySelector('.rosterBrief').innerText.includes('半速滑行')&&document.querySelector('.rosterBrief').innerText.includes('转弯半径')&&document.querySelector('.wharfDetails .shipSpec:not([open])')&&!document.querySelector('.wharfDetails .folioWear')");
            await Snapshot(web, "gallery-dock-loading");
            await WaitForCondition(web,"real prize portrait",
                "(()=>{const a=document.querySelector('.dockCard.on img');return !!a&&a.complete&&a.naturalWidth>0&&!a.hasAttribute('data-print')&&a.src.startsWith('data:image/webp')})()");
            await Snapshot(web, "gallery-dock");
            await Click(web,"trial");
            await WaitFor(web,".bridgeView .mounted");
            await Check(web,"prize trial uses actual paddle helm", "document.querySelector('.bridgeView .mounted').dataset.plant==='paddle'&&document.querySelector('.bridgeView .banks')");
            await Check(web,"private vessel trial keeps name","document.getElementById('bridgeGoal').previousElementSibling.textContent==='试航 · 夜渡'");
            await Task.Delay(450);
            await Snapshot(web,"gallery-dock-trial");
            await Click(web,"b:menu");
            await WaitFor(web,"[data-act=leavePractice]");
            await Click(web,"leavePractice");
            await WaitFor(web,".dockCard.on");
            await Check(web,"trial returns to the same vessel","document.querySelector('.dockCard.on').textContent.includes('夜渡')&&document.querySelector('.realBuilder').textContent.includes('黑旗')");
            await Check(web, "inspect battery","(document.querySelector('.wharfDetails .shipSpec summary').click(),document.querySelector('.wharfDetails details.shipSpec[open]'))");
            await Click(web, "dockTab:looks");
            await WaitFor(web, ".wharfDetails .paints");
            await Check(web,"black flag paint in dock","document.querySelector('.lookCaption').textContent.includes('墨黑绯边')");
            await Snapshot(web, "gallery-dock-paint");
            await Click(web, "dockTab:status");
            resize(1280,720);
            await Task.Delay(380);
            await Snapshot(web, "gallery-small-dock");
            await Click(web, "portServices");
            await Click(web, "go:album");
            await WaitFor(web, ".albumHull");
            foreach (string hull in new [] {"citadel","kite","manta","swift"}) {
                await Click(web, "viewType:"+hull);
                await WaitFor(web, ".gallery .yardStory");
                string size=hull=="swift"?"小型":hull=="citadel"?"大型":"中型";
                await Check(web,"hull category "+hull,"document.querySelector('.gallery .showroomHead .eyebrow').textContent.includes('"+size+"')");
                await GalleryFrame(web,"gallery-small-"+hull);
                if (hull=="manta") {
                    await Click(web,"trial");
                    await WaitFor(web, ".bridgeView .mounted");
                    await Check(web,"trial hull name at small size","document.getElementById('bridgeGoal').previousElementSibling.textContent==='试航 · 蝠鲼型'");
                    await Snapshot(web,"gallery-small-trial");
                    await TrialMotion(web,"gallery-small-trial-moving");
                    await Click(web,"b:menu");
                    await WaitFor(web,"[data-act=leavePractice]");
                    await Click(web,"leavePractice");
                    await WaitFor(web,".gallery .yardMark");
                }
                if (hull!="swift") await Click(web,"back");
            }
            await Click(web, "showTab:compare");
            await Click(web, "showOrigin:court");
            await GalleryFrame(web, "gallery-small-compare");
            await Click(web, "showTab:overview");
            await GalleryFrame(web, "gallery-small-court");
            await Click(web, "viewBerth:swift");
            await WaitFor(web, ".contract .yardMark");
            await Check(web, "contract locked to local yard","document.querySelector('.contract .yardMark h3').textContent==='赤炉工业联合体'&&!document.querySelector('[data-act^=showOrigin],[data-act^=tryPaint]')");
            await Click(web,"slip:2");
            await Check(web, "used quote read only", "!document.querySelector('[data-act^=showOrigin]')");
            await Click(web,"slip:1");
            await Check(web, "origin paint on contract", "document.querySelector('.contract .keelBill').textContent.includes('赤炉锈红')&&document.querySelector('.contract details.paintGrade:not([open])')");
            await GalleryFrame(web,"gallery-contract");
            await Check(web,"open paint grading","(document.querySelector('.contract .paintGrade summary').click(),document.querySelector('.contract details.paintGrade[open] .folioWear'))");
            await Click(web,"orderHull:swift");
            await Click(web,"confirm");
            await WaitFor(web,".welcomeHead");
            await Check(web, "actual delivery", "document.querySelector('.welcomeHead .realBuilder').textContent.includes('赤炉工业联合体')&&window.brasswakeClosing()");
            await Snapshot(web,"gallery-delivered");
            string raw = files.Read("slot.0",false);
            if(!raw.Contains("\"faction\":\"forge\"") || !raw.Contains("\"faction\":\"blackflag\"") || raw.Contains("\"faction\":\"court\""))
                throw new Exception("来历预览影响了实际船契");
            await Click(web,"back");
            await Click(web,"go:port");
            await WaitFor(web,".portIdentity");
            resize(1440,900);
            await Task.Delay(320);
        }
        private static Task CheckBattleButton(CoreWebView2 web,string action,string panel) {
            return Check(web,"uncovered "+action+" in "+panel,
                "(()=>{const a=document.querySelectorAll('.bridgeView [data-act=\"b:"+action+"\"]');"+
                "if(a.length!==1||!a[0].closest('"+panel+"'))return false;const b=a[0],r=b.getBoundingClientRect();"+
                "return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&"+
                "b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()");
        }
        private static async Task DrawFix(CoreWebView2 web) {
            await Check(web,"sight recorded without transcription","!document.getElementById('glassDigits')&&!document.getElementById('sightSheet')");
            await WaitFor(web,".glassBoard.receipt");
        }
        private static async Task TakeReading(CoreWebView2 web,bool action, string prefix="") {
            if(action)prefix="bridge-";
            await WaitFor(web, "#glassDesk[data-stage=search]");
            await Task.Delay(1000);
            await Snapshot(web,prefix+"find-sun");
            await Check(web,"no automatic alignment","document.getElementById('readGlass').disabled");
            await Check(web,"new navigator has no shortcut","!document.querySelector('[data-act=\"nav:crewSight\"]')");
            await Key(web,"KeyR");
            await Check(web,"cannot take a blind sight","document.getElementById('glassDesk').dataset.stage==='search'");
            // Operate the visible finder and its live index.
            for(int i=0;i<(prefix.Length>0?98:38);i++){
                var turn=await web.ExecuteScriptAsync("(()=>{const t=document.getElementById('glassAdvice').textContent.trim();return t==='✓ 入环'?'ready':({'←':'ArrowLeft','→':'ArrowRight','↑':'ArrowUp','↓':'ArrowDown'})[t]||'hold'})()");
                if(turn.Contains("ready"))break;
                if(turn.Contains("Arrow"))await Key(web,turn.Trim('"'));
                await Task.Delay(305);
            }
            await WaitFor(web,"#glassDesk[data-stage=search].onLine");
            await Snapshot(web,prefix+"on-sun");
            await Click(web,"nav:sight");
            await WaitForCondition(web, "mirror steadied", "/偏低|偏高|对齐/.test(document.getElementById('glassAdvice')?.innerText)");
            await Snapshot(web,prefix+"sextant");
            for(int i=0;i<16;i++){
                var line = await web.ExecuteScriptAsync("document.getElementById('glassAdvice').innerText");
                if(line.Contains("对齐")) break;
                await Click(web, line.Contains("偏低")?"nav:trimGlass:up":"nav:trimGlass:down");
                await Task.Delay(120);
            }
            await WaitFor(web, "#glassDesk[data-stage=index].onLine");
            if (prefix.StartsWith("m19-ink-")) {
                // The engraved drum is coarse. The two stored observations are
                // the finer Vernier readings, without calculated coordinates.
                bool first=prefix.EndsWith("-a-");
                await Check(web,"read the aligned index",
                    "(()=>{const b=document.getElementById('readGlass');if(!b||b.disabled||!document.getElementById('glassIndex')?.innerText.includes('°'))return false;"+
                    "b.click();return !document.getElementById('sightSheet')&&!document.getElementById('glassDigits')})()");
                if(first)await WaitForCondition(web,"first angle held",
                    "document.querySelector('#glassDesk[data-stage=search] .glassBoard header b')?.innerText.includes('2/2')&&"+
                    "document.querySelector('.glassBoard p')?.innerText.includes('°')");
                else await WaitFor(web,"#glassDesk[data-stage=fixed] .emberMeasures");
            }else{
                await Check(web,"record the angle visible on the moving drum","(()=>{const h=document.getElementById('glassIndex').innerText;if(!h.includes('°'))return false;document.getElementById('readGlass').click();return document.querySelector('.glassBoard.receipt small')?.innerText.includes(h)&&!document.getElementById('glassDigits')&&!document.getElementById('sightSheet')})()");
            }
            await Snapshot(web,prefix+"sight-record");
        }
        private static async Task GunneryFrame(CoreWebView2 web,SaveSlots files,string key,string action,int start,int stop,int elapsed) {
            await Check(web,"operate "+key,
                "(()=>{window.__stopped=false;const press=code=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}))};"+
                "requestAnimationFrame(end=>{let age=0;press('"+action+"');requestAnimationFrame(function next(t){age+=Math.min(118,t-end);end=t;if(age<"+stop+")return requestAnimationFrame(next);"+
                "press('Space');window.__stopped=true})});return true})()");
            await WaitForCondition(web,"stop in broadside","window.__stopped&&document.getElementById('bridgeGoal')?.textContent.includes('暂停')");
            await Snapshot(web,key,106);
            await Check(web,"save action "+key,"window.brasswakeClosing()");
            string raw=files.Read("slot.0",false);
            var record=System.Text.RegularExpressions.Regex.Match(raw,"\"record\":\\{\"at\":([0-9]+)");
            if(!record.Success)throw new Exception("战斗快照缺失");
            int tick=int.Parse(record.Groups[1].Value);
            Program.Log(key+" at step "+tick);
            if(Math.Abs(tick-start-elapsed/200.0)>1.05)throw new Exception("战斗取景错步");
            if(key=="guns-fire"&&!raw.Contains("\"key\":\"fire\""))throw new Exception("试炮未发射");
            if(key=="guns-patch"&&!raw.Contains("\"key\":\"repair\""))throw new Exception("抢修令缺失");
        }
        private static async Task CompareGuns(CoreWebView2 web,SaveSlots files,string key) {
            await Click(web,"load:0");
            await WaitFor(web,".bridgeView #bridgePace");await Task.Delay(670);
            await Check(web,"quarter speed trial "+key,"document.getElementById('bridgePace').innerText==='0.25×'&&document.getElementById('bridgeGoal').textContent.includes('暂停')");
            if(key=="guns-splash"){
                await Key(web,"KeyV");await Task.Delay(910);await Key(web,"KeyV");await Task.Delay(960);
                await Snapshot(web,"guns-bow",130);
            }
            if(key=="guns-burn")await Snapshot(web,key);
            int stop=key=="guns-fire"?1950:key=="guns-hit"?2250:key=="guns-splash"?3800:key=="guns-strike"?2450:1000;
            int start=key=="guns-fire"?1000:key=="guns-hit"?718:key=="guns-splash"?810:key=="guns-strike"?1014:748;
            string action=key=="guns-fire"?"KeyQ":key=="guns-burn"?"KeyT":"Space";
            await GunneryFrame(web,files,key=="guns-burn"?"guns-patch":key,action,start,stop,stop);
            if(key=="guns-burn")await GunneryFrame(web,files,"guns-patch-work","Space",start,1600,2600);
            if(key=="guns-fire"){
                await GunneryFrame(web,files,"guns-trail","Space",start,900,2850);
                await GunneryFrame(web,files,"guns-smoke","Space",start,550,3400);
            }
            await Click(web,"b:menu");await Click(web,"mainMenu");await WaitFor(web,"[data-act=\"load:0\"]");
        }
        private static async Task CompareBridgeTools(CoreWebView2 web,SaveSlots files) {
            await Click(web,"load:0");
            await WaitFor(web,".bridgeView .seatNext");
            await Task.Delay(650);
            await Check(web,"bridge paused with campaign instruments","document.getElementById('bridgeGoal').textContent.includes('暂停')&&document.querySelectorAll('#battleToolsTray [data-act^=\"b:tool:\"]').length===4");
            await Key(web,"BracketRight");
            await WaitForCondition(web,"from half to full","document.getElementById('bridgePace')?.innerText==='1×'");
            await Key(web,"KeyV");
            await WaitForCondition(web,"pilot on deck","document.querySelector('.seatNext')?.textContent.includes('船首')");
            await Snapshot(web,"bridge-pilot",1100);
            await Click(web,"b:toolMenu");
            await WaitFor(web,"#battleToolsTray:not([hidden])");
            await Click(web,"b:tool:spy");
            await WaitFor(web,"#scopeZoom");
            await Click(web,"nav:lens:more");
            await WaitForCondition(web,"bridge lens button","parseFloat(document.getElementById('scopeZoom').innerText)===3.8");
            await Check(web,"battle lens wheel", "(document.getElementById('water').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-120})),true)");
            await WaitForCondition(web,"bridge spyglass","parseFloat(document.getElementById('scopeZoom').innerText)>4.7");
            await Snapshot(web,"bridge-spy",400);
            await Key(web,"Escape");
            await WaitFor(web,".bridgeView:not(.usingTools)");
            await Key(web,"KeyV");
            await Snapshot(web,"bridge-bow",1100);
            await Key(web,"KeyN");
            await WaitFor(web,"#shipNotebook");
            await Click(web,"nav:stamp");
            await Check(web,"note records ship heading","document.getElementById('shipNotebook').value.includes('船头 ')");
            await Snapshot(web,"bridge-note");
            await Check(web,"close battle notes","(()=>{document.getElementById('shipNotebook').dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));return !document.querySelector('#shipNotebook')})()");
            await Key(web,"KeyV");
            await Task.Delay(960);
            await Key(web,"KeyM");
            await WaitFor(web,"#navMap");
            await Key(web,"Equal");
            await Snapshot(web,"bridge-chart");
            await Click(web,"nav:letter");
            await Key(web,"ArrowRight");
            await Key(web,"Enter");
            await Check(web,"battle paper cannot set a course","!!document.querySelector('#navMap')&&!document.querySelector('#inkRun,[data-act=\"nav:guide\"],[data-act=\"nav:ink\"]')");
            await Snapshot(web,"bridge-log");
            await Key(web,"Escape");
            await Key(web,"KeyR");
            await TakeReading(web,true);
            await DrawFix(web);
            await Snapshot(web,"bridge-fix");
            await Check(web,"entry in log","document.querySelector('.glassPractice').innerText.includes('已记入日志')");
            await Key(web,"Escape");
            await WaitFor(web,".bridgeView:not(.usingTools)");
            await Key(web,"KeyM");await WaitFor(web,"#navMap");
            await Snapshot(web,"bridge-update");
            await Click(web,"nav:ports");await WaitFor(web,"#navMap");
            await Snapshot(web,"battle-navigation");
            await Key(web,"Escape");await Key(web,"BracketLeft");
            await WaitForCondition(web,"resume half speed, still paused","document.getElementById('bridgePace')?.innerText==='0.5×'&&document.getElementById('bridgeGoal').textContent.includes('暂停')");
            await Check(web,"save observation in battle","window.brasswakeClosing()");
            if(!files.Read("slot.0",false).Contains("\"observation\":{"))throw new Exception("战时测位未保存");
            await Click(web,"b:menu");await Click(web,"mainMenu");
            await WaitFor(web,"[data-act=\"load:0\"]");
        }
        private static async Task BattleControls(CoreWebView2 web,bool expanded) {
            await Click(web,"b:menu");
            await Click(web,"options");
            await Click(web,"toggle:fullHUD");
            await Click(web,"back");
            await Click(web,"back");
            await WaitFor(web,expanded?".bridgeFull #bridgeTeam .navFleetRows":".bridgeCompact #bridgeTeam .bridgeHealth");
            await Task.Delay(320);
        }
        private static async Task CompareRepair(CoreWebView2 web, SaveSlots files, string source, Action<int, int> resize) {
            for(int run=0;run<2;run++){
                bool expanded=run==1;
                if(!files.Write("slot.0",File.ReadAllText(source)))throw new Exception("抢修样本校验失败");
                await Click(web,"load:0");
                await WaitFor(web,"#bridgeRescue .bridgeRepair.danger:not([disabled])");
                await Task.Delay(440);
                if(expanded){
                    await BattleControls(web,true);
                    resize(1280,720);
                    await Task.Delay(400);
                }
                await CheckBattleButton(web,"repair",expanded?".battleStrip":"#bridgeRescue");
                await Check(web,"fire on the flagship","!document.querySelector('.bridgeRepair').disabled && document.getElementById('bridgeGoal').textContent.includes('暂停')");
                await Snapshot(web,expanded?"battle-repair-small":"battle-repair");
                if(expanded)await Check(web,"press T","window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyT',key:'t'}))");
                else await Click(web,"b:repair");
                await WaitForCondition(web,"one team dispatched","document.querySelector('.bridgeRepair:disabled')?.textContent.includes('抢修中')===true");
                if(!expanded){
                    await Check(web,"emergency action returned to tray","document.querySelector('#bridgeRepairSeat .bridgeRepair:disabled')&&document.getElementById('bridgeTeam').textContent.includes('抢修中')&&!document.getElementById('bridgeRescue').children.length");
                    await Snapshot(web,"battle-repairing");
                }
                await Check(web,"save dispatched team","window.brasswakeClosing()");
                var record=files.Read("slot.0",false);
                if(record.Split(new[]{"\"key\":\"repair\""},StringSplitOptions.None).Length!=2)throw new Exception("抢修命令未保存或重复");
                if(expanded){
                    await BattleControls(web,false);
                    resize(1440,900);
                    await Task.Delay(350);
                }
                await Click(web,"b:menu");
                await Click(web,"mainMenu");
                await WaitFor(web,"[data-act=\"load:0\"]");
            }
        }
        private static async Task CompareImpact(CoreWebView2 web, SaveSlots files, string key) {
            await Click(web,"load:0");
            await WaitFor(web,".bridgeView");
            await Task.Delay(550);
            await Check(web,"paused just before impact","document.getElementById('bridgeGoal')?.textContent.includes('暂停')");
            if(key=="impact-crash")await Snapshot(web,key+"-before");
            await Click(web,"b:play");
            if(key=="impact-crash"){
                // 12 fixed steps to contact at half speed. Snapshot also waits 220 ms.
                await Task.Delay(1970);
                await Snapshot(web,key);
                await Task.Delay(2110);
                await Check(web,"ships still battling after the crash","document.querySelector('.bridgeView')&&!document.querySelector('.modal-report')&&!document.getElementById('bridgeGoal').textContent.includes('暂停')");
                await Snapshot(web,key+"-after");
                await Click(web,"b:menu");
            }else if(key=="impact-victory"||key=="impact-defeat"){
                await WaitForCondition(web,"impact before report","!document.querySelector('.bridgeView')",false,true);
                string saved=files.Read("slot.0",false);
                if(!saved.Contains("\"battle\":null")||!saved.Contains("\"debrief\":{\"version\":1"))
                    throw new Exception("收尾画面出现前没有保存战报");
                await Check(web,"clear view of last hit","!document.querySelector('.modal-report')");
                await Task.Delay(465);
                await Snapshot(web,key);
                if(key=="impact-defeat"){
                    await Check(web,"hold Space to dismiss only the animation",
                        "(()=>{for(let i=0;i<6;i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',repeat:i>0,bubbles:true,cancelable:true}));return true})()");
                    await Task.Delay(550);
                    await Check(web,"release Space after guard",
                        "(()=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'Space',repeat:type==='keydown',bubbles:true,cancelable:true}));return !!document.querySelector('.modal-report')})()");
                }
                await WaitFor(web,".modal-report");
                await Task.Delay(520);
                if(files.Read("slot.0",false)!=saved) throw new Exception("放映收尾时重复结算了战果");
                await Check(web,"one report","document.querySelectorAll('.modal-report').length===1");
                if(key=="impact-victory"){
                    if(!saved.Contains("\"spoils\":true")||!saved.Contains("\"floats\":{\"8\":{")||!saved.Contains("\"left\":3"))throw new Exception("未在同一存档保存三箱战后浮货");
                    const string prints = "(()=>{const a=[...document.querySelectorAll('.modal-report .resultLine:not(.isEnemy) img.shipPic')];return a.length===2&&a.every(x=>x.complete&&x.naturalWidth===768&&x.src.startsWith('data:image/webp'))&&a[0].src!==a[1].src})()";
                    await WaitForCondition(web,"load the player's two hulls",prints);
                    await Check(web,"own ships have their own portraits",prints);
                    await Check(web,"do not render enemy loadouts","[...document.querySelectorAll('.modal-report .isEnemy img.shipPic')].every(x=>x.src.includes('/game/ships/')&&!x.hasAttribute('data-print'))");
                }
                await Snapshot(web,key+"-report");
                await Key(web,"Escape");
                await WaitForCondition(web,"return from battle","!!document.querySelector('#voyage,.portIdentity')");
                await Check(web,"dismiss any newly enlisted ships","(()=>{for(let i=0;i<4&&document.querySelector('.modal-welcome');i++)document.querySelector('.modal-welcome [data-act=back]')?.click();return !document.querySelector('.modal-welcome')})()");
                if(key=="impact-victory"){
                    await Key(web,"KeyN");
                    await WaitFor(web,"#shipNotebook");
                    await Check(web,"first victory appears as a keepsake outside the notes",
                        "(()=>{let f=document.querySelector('.noteFlag[aria-label*=特拉法尔加]');if(!f)return false;f.click();const a=f.querySelector('span'),r=a.getBoundingClientRect();return f.getAttribute('aria-pressed')==='true'&&a.textContent.includes('各尽其责')&&r.width>0&&r.right<=innerWidth&&r.bottom<=innerHeight&&!document.getElementById('shipNotebook').value.includes('特拉法尔加')})()");
                    await Snapshot(web,"aftermath-book");
                    await Check(web,"fold the keepsake","(()=>{let f=document.querySelector('.noteFlag[aria-pressed=true]');f.click();return f.getAttribute('aria-pressed')==='false'&&!f.querySelector('span').getBoundingClientRect().width})()");
                    await Click(web,"nav:close");
                    await Key(web,"KeyZ");
                    await Task.Delay(4900);
                    await Key(web,"KeyC");
                    await WaitFor(web,".flagBoat[data-act=\"nav:dispatch:lift:1\"]");
                    await Snapshot(web,"aftermath-flag");
                    await Click(web,"nav:dispatch:lift:1");
                    await SailUntil(web,"#seaSignal [data-act=\"nav:lower\"]:not([disabled])");
                    await Key(web,"KeyC");
                    await Check(web,"issue real postbattle recovery","window.brasswakeClosing()");
                    string recovery=files.Read("slot.0",false);
                    if(!recovery.Contains("\"worker\":1")||!recovery.Contains("\"kind\":\"lift\""))throw new Exception("未由僚舰接到打捞令");
                }
                await Click(web,"menu");
            }else{
                await Task.Delay(1600);
                await Snapshot(web,key+"-hit");
                await Task.Delay(key=="impact-adrift"?1000:3000);
                await Snapshot(web,key);
                await Click(web,"b:menu");
            }
            await Click(web,"mainMenu");
            await WaitFor(web,"[data-act=\"load:0\"]");
        }
        private static async Task CompareBattle(CoreWebView2 web, SaveSlots files, string source, Action<int, int> resize) {
            for (int run=0;run<3;run++) {
                if(!files.Write("slot.0", File.ReadAllText(source))) throw new Exception("战斗样本校验失败");
                string prefix="pass"+(run+1)+"-";
                await Click(web,"load:0");
                await WaitFor(web,".banks .ready");
                await Task.Delay(700);
                if(run==0){
                    await CheckBattleButton(web,"fire",".battleStrip");
                    await Snapshot(web,"battle-cadence");
                }
#if BATTLE_TRACE
                var trace = run==0 ? new BattleTrace(web) : null;
                if(trace!=null)await trace.Start();
#endif
                await StartCadence(web);
                await Task.Delay(650);
                await EndCadence(web,prefix+"idle");
                await StartCadence(web);
                await Click(web,"b:fire");
                await Task.Delay(1150);
                await EndCadence(web,prefix+"fire");
                await Click(web,"b:play");
                await Task.Delay(300);
                await StartCadence(web);
                await Click(web,"b:play");
                await Task.Delay(1200);
                await EndCadence(web,prefix+"resume");
                await Click(web,"b:menu");
                await Click(web,"retreat");
                await StartCadence(web);
                await Click(web,"confirm");
                await Check(web,"maneuver at 4x","window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit4'}))");
                await Task.Delay(3120);
                await EndCadence(web,prefix+"withdraw");
#if BATTLE_TRACE
                if(trace!=null)await trace.End();
#endif
                if(run==2){
                    // Check both layouts after the timed rounds, without
                    // mixing resize, capture or settings latency into them.
                    await BattleControls(web,true);
                    resize(1280,720);
                    await Task.Delay(420);
                    await CheckBattleButton(web,"repair",".battleStrip");
                    await CheckBattleButton(web,"fire",".battleStrip");
                    await Check(web,"full crew and receipt","document.querySelectorAll('#bridgeTeam .navFleetRows>div').length>=2&&document.getElementById('signalState').textContent.length>0");
                    await Snapshot(web,"battle-full");
                    await BattleControls(web,false);
                    await CheckBattleButton(web,"orders",".battleStrip");
                    await Click(web,"b:orders");
                    await WaitFor(web,"#bridgeOrders:not([hidden])");
                    await CheckBattleButton(web,"repair",".bridgeView");
                    await Snapshot(web,"battle-orders");
                    resize(1440,900);
                    await Task.Delay(300);
                }
                await Click(web,"b:menu");
                await Click(web,"mainMenu");
                await WaitFor(web,"[data-act=\"load:0\"]");
            }
        }
        private static async Task CheckChartBounds(CoreWebView2 web,string name,bool eightPorts) {
            string sizes=await web.ExecuteScriptAsync(
                "(()=>{const panel=document.querySelector('.mapPanel'),map=document.getElementById('navMap'),footer=panel.querySelector('footer');"+
                "const f=footer.getBoundingClientRect(),p=panel.getBoundingClientRect(),m=map.getBoundingClientRect(),legend=panel.querySelector('.navLegend').getBoundingClientRect();"+
                "const safe=r=>r.width>0&&r.height>0&&r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5;"+
                "const atCenter=b=>{const r=b.getBoundingClientRect();return safe(r)&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};"+
                "const buttons=Array.from(footer.querySelectorAll('button')),ports=panel.querySelectorAll('.navPorts>button');"+
                "const shape=Math.abs(m.width*map.height/(m.height*map.width)-1),edge=innerHeight-f.bottom;"+
                "const list=panel.querySelector('.navPorts');let bottomPort=true;if(list&&ports.length===8){const old=list.scrollTop;list.scrollTop=list.scrollHeight;bottomPort=atCenter(ports[7]);list.scrollTop=old}"+
                "return {w:innerWidth,h:innerHeight,ports:ports.length,footerBottomMargin:Math.round(edge),aspectError:+shape.toFixed(4),"+
                "ok:safe(p)&&safe(f)&&safe(m)&&safe(legend)&&legend.bottom<=f.top+.5&&shape<.013&&buttons.length>=2&&buttons.every(atCenter)"+
                (eightPorts?"&&ports.length===8&&bottomPort":"")+"}})()");
            Program.Log("chart boundaries "+name+" "+sizes);
            if(!sizes.Contains("\"ok\":true"))throw new Exception("海图边界或按钮异常 "+name+" "+sizes);
        }
        private static Task Reach(CoreWebView2 web, string label, string selector) {
            return Check(web,label,"(()=>{const b=document.querySelector('"+selector+"');if(!b||b.disabled)return false;"+
                "const r=b.getBoundingClientRect();return r.width>8&&r.height>8&&r.x>=-1&&r.y>=-1&&"+
                "r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()");
        }
        private static async Task CompareYards(CoreWebView2 web,string key) {
            if(key=="port-memory"||key=="port-sail"){
                await WaitFor(web,".dialogue .characterName");
                await Check(web,"story on arrival","document.querySelector('[data-act=skipScene]')");
                await Check(web,"memory has its own place and date","document.querySelector('.characterName').innerText.includes('白鲸湾 · 海葬那天')&&!document.querySelector('.characterName').innerText.includes('赤炉港')");
                await Snapshot(web,key=="port-memory"?key:"memory-foreign");
                await Click(web,"skipScene");
                await WaitFor(web,".portIdentity");
                await Key(web,"KeyL");
                await WaitFor(web,".taskRow [data-act=story]");
                await Snapshot(web,key+"-resume");
                await Click(web,"story");
                await WaitFor(web,".dialogue .characterName");
                await Click(web,"skipScene");
                await WaitFor(web,".portIdentity");
                if(key=="port-memory")return;
            }
            await Click(web,"portServices");
            await Click(web,"go:album");
            await Click(web,"go:album:yard");
            await WaitFor(web,".yardSteps");
            await WaitFor(web,"[data-starter-view] #water");
            await TurnModel(web,"yard inspection");
            if(key=="port-offshore"){
                await Check(web,"third trip, third port","document.querySelectorAll('.yardSteps .open').length===4");
                await Click(web,"portServices");
                await Click(web,"go:operations");
                await Click(web,"go:operations:survey");
                await Click(web,"survey:gyro");
                await WaitFor(web,"[data-act=\"explore:gyro\"]");
                await Check(web,"free return after three real landings","document.querySelector('[data-act=\"explore:gyro\"]').textContent.includes('重返标记地点')");
                await Snapshot(web,key);
            }else{
                bool sail=key=="port-sail";
                await Check(web,"accessible ship types "+key,
                    "document.querySelectorAll('[data-act^=\"viewBerth:\"]').length"+(sail?"===4":">4"));
                await Task.Delay(1100);
                await Snapshot(web,key);
                await Click(web,"viewBerth:kite");
                await WaitFor(web,".contract .yardMark");
                if(!sail){
                    await Reach(web,"owner may retain canvas","[data-act=\"slip:3\"]");
                    await Snapshot(web,"powered-contract");
                    await Click(web,"slip:3");
                }else{
                    await Check(web,"no advanced offers on arrival","!document.querySelector('.contract [data-act^=\"slip:\"]')");
                }
                await Check(web,"canvas order "+key,
                    "document.querySelector('.contract').textContent.includes('不用机芯')&&!!document.querySelector('[data-act=\"orderHull:kite\"]')");
                await Snapshot(web,key+"-contract");
                await Click(web,"back");
                await WaitFor(web,".yardSteps");
            }
            await Click(web,"go:port");
            await WaitFor(web,".portIdentity");
        }
        private static async Task ComparePort(CoreWebView2 web, SaveSlots files, string key, Action<int,int> resize) {
            bool fresh=key=="port-local";
            await Key(web,"KeyM");
            await WaitFor(web,"#portMap");
            await Task.Delay(500);
            await Check(web,"same log in port, "+key,
                "document.querySelectorAll('.chartRoster .chartLocation').length==="+(fresh?"1":"8")+
                "&&document.querySelector('#portMap')._paper.level===0");
            await Reach(web,"chart in reach","#portMap");
            await Reach(web,"local scale in reach","[data-act=\"portMap:local\"]");
            await Snapshot(web,key);
            if(!fresh){
                await Check(web,"M in the destination selector stays in the chart",
                    "(()=>{const t=document.querySelector('[data-change=targetPort]');if(!t||t.options.length<7)return false;t.focus();"+
                    "t.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyM',bubbles:true,cancelable:true}));t.blur();return t.isConnected})()");
                await Check(web,"select a published port",
                    "(()=>{const t=document.querySelector('[data-change=targetPort]');t.value='2';t.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
                await WaitFor(web,"[data-act=\"portMap:target\"]");
                await Click(web,"portMap:target");
                await Check(web,"only the map moves","document.querySelector('#portMap')._paper.level===2&&!document.querySelector('#voyage')");
                await Click(web,"portMap:all");
            }else{
                await Check(web,"no leaked route for an unknown port","!document.querySelector('[data-change=targetPort],[data-act=sail]')");
            }
            await Check(web,"wheel and drag at the wharf",
                "(()=>{const t=document.querySelector('#portMap'),b=t.getBoundingClientRect(),ev=(dx=0)=>({button:0,clientX:b.x+b.width*(.5+dx),clientY:b.y+b.height*.5,bubbles:true,cancelable:true,pointerId:1,isPrimary:true});"+
                "t.dispatchEvent(new WheelEvent('wheel',{...ev(),deltaY:-120}));if(t._paper.level!==.25)return false;let x=t._paper.x;"+
                "for(const [name,k] of [['pointerdown',0],['pointermove',.17],['pointerup',.17]])t.dispatchEvent(new PointerEvent(name,ev(k)));"+
                "return t._paper.x!==x&&!t._paper.foot})()");
            await Click(web,"portMap:home");
            await Check(web,"ruler and distance at port",
                "(()=>{const t=document.querySelector('#portMap'),b=t.getBoundingClientRect(),ev={clientX:b.x+b.width*.4,clientY:b.y+b.height*.58,cancelable:true,bubbles:true};"+
                "t.dispatchEvent(new MouseEvent('contextmenu',ev));t.dispatchEvent(new PointerEvent('pointermove',{...ev,clientX:ev.clientX+b.width*.18}));"+
                "return t._paper.foot&&document.querySelector('.chartReading').innerText.includes('海里')})()");
            await Snapshot(web,key+"-ruler");
            resize(1280,720);
            await Task.Delay(500);
            await Reach(web,"small chart clear of panels","#portMap");
            await Reach(web,"small chart ruler in reach","[data-act=\"portMap:clear\"]");
            await Snapshot(web,key+"-small");
            await Click(web,"portMap:clear");
            await Key(web,"KeyM");
            await WaitFor(web,".portIdentity");
            if(fresh){
                await Click(web,"portServices");
                await Click(web,"go:album");
                await Click(web,"go:album:yard");
                await WaitFor(web,".firstYard");
                await Reach(web,"first ship matters","[data-act=\"yardRefit:1\"]");
                await Check(web,"no construction on day one","!document.querySelector('[data-act^=\"viewBerth:\"],[data-act^=\"build:\"]')");
                await Snapshot(web,"yard-day-one");
                await Click(web,"yardRefit:1");
                await WaitFor(web,".fitConfirm");
                await Click(web,"slot:1");
                await Click(web,"fitOption:1");
                await Check(web,"do not bypass the first voyage with an engine",
                   "document.querySelector('.fitConfirm [data-act=equip]')?.disabled&&document.querySelector('.fitDiff .bad')?.textContent.includes('双胀蒸汽机 · 大船台 · 3 趟 / 3 港')");
                await Snapshot(web,"yard-engine");
                await Click(web,"resetPlan");
                await Click(web,"go:market");
                await WaitFor(web,"cargo-sample.ready");
                await Click(web,"buy:1");
                await Click(web,"ware:grain");
                await WaitFor(web,"cargo-sample.ready[data-item=grain]");
                await Check(web,"14 named illustrations","document.querySelectorAll('.cargoTile .cargoArt').length===14&&new Set([...document.querySelectorAll('.cargoTile .cargoArt')].map(i=>i.getAttribute('aria-label'))).size===14");
                await Check(web,"load trade plates",
                    "(()=>{const p=new Image();p.src='assets/trade-goods.svg';window.__goods=p;return true})()");
                await WaitForCondition(web,"external cargo plates","!!window.__goods?.naturalWidth");
                await Reach(web,"cargo trade in reach","[data-act=trade]");
                await Reach(web,"sample can turn","cargo-sample button[data-turn=\"1\"]");
                await Snapshot(web,"goods-small");
                resize(1440,900);
                await Task.Delay(500);
                await Snapshot(web,"goods");
                await Check(web,"grains turn with handwheel",
                    "(()=>{const b=document.querySelector('cargo-sample');window.__still=b.querySelector('canvas').toDataURL();b.querySelector('button[data-turn=\"1\"]').click();return true})()");
                await WaitForCondition(web,"sample pixels changed","window.__still!==document.querySelector('cargo-sample canvas').toDataURL()");
                await StartCadence(web);
                await Check(web,"spin specimen",
                    "(()=>{window.__turned=0;let b=document.querySelector('cargo-sample');function sweep(){b.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight',key:'ArrowRight',bubbles:true}));if(++window.__turned<30)requestAnimationFrame(sweep)}requestAnimationFrame(sweep);return true})()");
                await WaitForCondition(web,"30 turns","window.__turned===30");
                await EndCadence(web,"cargo-rotation");
                await Snapshot(web,"goods-turn");
                await Click(web,"trade");
                await WaitFor(web,"dialog.freightWatch[open]");
                await Task.Delay(360);
                await Snapshot(web,"goods-loading");
                await WaitForCondition(web,"wait for loading","!document.querySelector('dialog.freightWatch')");
                await Click(web,"cargoUse:meal");
                await WaitFor(web,"[data-act=\"cargoMeal:1\"]");
                await Click(web,"cargoMeal:1");
                await WaitFor(web,"[data-act=\"cargoMeal:0\"]");
                await Snapshot(web,"goods-meal");
                await Click(web,"ware:silk");
                await WaitFor(web,"cargo-sample.ready[data-item=silk]");
                await Click(web,"cargoUse:rig");
                await WaitFor(web,"[data-act^=\"cargoSource:rig:\"]");
                await Snapshot(web,"goods-kit");
                await Check(web,"pay warehouse for ingredients",
                    "(()=>{const b=document.querySelector('[data-act^=\"cargoSource:rig:\"]');if(!b||b.disabled)return false;b.click();return true})()");
                await WaitFor(web,"[data-act=\"cargoCraft:rig:1\"]");
                await Click(web,"cargoCraft:rig:1");
                await WaitForCondition(web,"spare produced","document.querySelector('.cargoSlip').textContent.includes('已有备件')");
                await Check(web,"newest trade receipt stays off cargo",
                    "(()=>{const q=[...document.querySelectorAll('#notices .tradeReceipt')];return q.length===1&&q[0].getBoundingClientRect().bottom<document.querySelector('.cargoRoom').getBoundingClientRect().top+1})()");
                await Snapshot(web,"goods-crafted");
                await Click(web,"cargoLedger:1");
                await WaitFor(web,"[data-act=\"cargoLedger:0\"]");
                await Snapshot(web,"goods-ledger");
                await Click(web,"cargoLedger:0");
                await Click(web,"go:port");
                await WaitFor(web,".portIdentity");
                await Check(web,"save cargo","window.brasswakeClosing()");
                if(!files.Read("slot.0",false).Contains("\"galley\":true"))throw new Exception("留作船粮的货物标记未保存");
            }else{
                resize(1440,900);
                await Task.Delay(450);
            }
        }
        private static async Task StopAfter(CoreWebView2 web,int milliseconds,bool salvo,bool port=false) {
            // Keep the renderer's own clock. A screenshot can itself take a few frames.
            await Check(web,"advance to frame "+milliseconds,
                "(()=>{window.__stopped=false;requestAnimationFrame(end=>{let age=0;document.getElementById('"+(salvo?(port?"portGun":"starGun"):"navPause")+"').click();"+
                "requestAnimationFrame(function next(t){age+=Math.min(118,t-end);end=t;if(age<"+milliseconds+")return requestAnimationFrame(next);"+
                "document.getElementById('navPause').click();window.__stopped=true})});return true})()");
            await WaitForCondition(web,"time held","window.__stopped&&!!document.querySelector('#navPaused button')");
        }
        private static async Task SeaLens(CoreWebView2 web,int steps) {
            await Check(web,"helm zoom "+steps,"(()=>{let el=document.getElementById('water');for(let i=0;i<"+Math.Abs(steps)+";i++)el.dispatchEvent(new WheelEvent('wheel',{deltaY:"+(steps<0?-120:120)+",bubbles:true,cancelable:true}));return true})()");
            await Task.Delay(680);
        }
        private static async Task ShotAge(CoreWebView2 web,SaveSlots files,string label,double min,double max,bool port=false) {
            await Check(web,"timed salvo "+label,"window.brasswakeClosing()");
            var star=System.Text.RegularExpressions.Regex.Match(files.Read("slot.0",false),"\"deck\":\\{[^}]*\""+(port?"port":"star")+"\":([.0-9]+)");
            if(!star.Success)throw new Exception("缺少试射装填记录");
            double age=8.1-double.Parse(star.Groups[1].Value,System.Globalization.CultureInfo.InvariantCulture);
            Program.Log(label+" salvo age = "+age.ToString("0.000",System.Globalization.CultureInfo.InvariantCulture));
            await Snapshot(web,label);
            if(age<min||age>max)throw new Exception("试射时间与画面不符");
        }
        private static async Task CheckWatch(CoreWebView2 web, SaveSlots files, string key, Action<int,int> resize) {
            bool port=key=="trial-pair"||key=="trial-fleet"||key=="trial-first";
            await WaitFor(web,port?".portIdentity":"#voyage .pedestal");
            if(port){
                await Task.Delay(1640);
                await Snapshot(web,key);
                if(key=="trial-first"){
                    await Click(web,"portServices");
                    await Click(web,"go:album");
                    await Click(web,"go:album:yard");
                    await WaitFor(web,".yardFeatured [data-starter-view] #water");
                    await TurnModel(web,"turn afloat");
                    await Snapshot(web,"keel-before",820);
                    await Click(web,"hullSection");
                    await WaitFor(web,".yardFeatured [data-section=on] #water");
                    await Snapshot(web,"keel-open",320);
                    await Click(web,"hullSection");
                    await Snapshot(web,"keel-after",320);
                    await Click(web,"go:port");
                    return;
                }
                await Click(web,"berthFocus");await Task.Delay(920);
                await Check(web,"berth focus engaged","document.querySelector('.berthFocus')?.getAttribute('aria-pressed')==='true'&&!document.querySelector('#notices')?.innerText?.includes('berthFocus')");
                await Snapshot(web,key+"-lead");
                await Key(web,"ArrowRight");await Task.Delay(920);
                await Snapshot(web,key+"-wing");
                await Click(web,"berthFocus");await Task.Delay(900);
                await Check(web,"berth focus released","document.querySelector('.berthFocus')?.getAttribute('aria-pressed')==='false'");
                await Snapshot(web,key+"-return");
                await Click(web,"go:market");
                await Click(web,"go:market:inventory");
                await WaitFor(web,"[data-act=unload]");
                await Click(web,"unload");
                await WaitFor(web,"dialog.freightWatch[open]");
                await Task.Delay(752);
                await Snapshot(web,key+"-crane");
                await Click(web,"freightCancel");
                await Check(web,"cancel keeps the load","!document.querySelector('[data-act=unload]').disabled");
                await Click(web,"unload");
                await Click(web,"freightFinish");
                await WaitForCondition(web,"all ashore","document.querySelector('[data-act=unload]')?.disabled&&!document.querySelector('dialog.freightWatch')");
                await Click(web,"go:port");
                return;
            }
            if(key=="trial-hit"||key=="trial-touch"){
                // A toast from the previous save used to pass a name-only check.
                // Require the appropriate severity after this ship actually touches.
                bool heavy=key=="trial-hit";
                string expected=heavy?"都站稳！我下去看看漏水没。":"嘶……刚刷的漆！先收住船。";
                string line="Array.from(document.querySelectorAll('#notices > div')).filter(n=>n.textContent.includes('小满'))";
                string matches="("+line+".length===1&&"+line+"[0].textContent.includes('"+expected+"'))";
                await WaitForCondition(web,key+" distinct quay call",matches,true);
                await Task.Delay(480);
                await Check(web,key+" distinct quay call",matches);
                await Snapshot(web,key);
                return;
            }
            if(key=="trial-shallow"||key=="trial-buoy"){
                await Task.Delay(970);await Snapshot(web,key);return;
            }
            if(key=="trial-solo")await WaitFor(web,"#firstSail[data-step=lift]");
            else await WaitForCondition(web,"deck available","document.getElementById('deckOrder')?.offsetWidth>0");
            if(key=="trial-almanac"){
                await Key(web,"KeyR");
                await TakeReading(web,false,"officer-");
                await DrawFix(web);
                await Check(web,"crew can take the next reading","document.querySelector('.glassPractice').textContent.includes('航海士')");
                await Snapshot(web,key);
                await Click(web,"nav:foldGlass");
                await Key(web,"KeyR");
                await WaitFor(web,"[data-act=\"nav:crewSight\"]");
                await Check(web,"request help after training","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR',shiftKey:true})),true)");
                await WaitForCondition(web,"officer observes over time","!document.querySelector('#voyage.atGlass')&&!document.getElementById('glassDesk').childElementCount&&document.getElementById('navSky')?.textContent.includes('观测')",true);
                await Snapshot(web,"officer-watch");
                await WaitForCondition(web,"officer records fix","document.getElementById('navSky')?.textContent.includes('校正')",true);
                await Check(web,"save trained navigator","window.brasswakeClosing()");
                var raw=files.Read("slot.0",false);
                if(!raw.Contains("\"sights\":{\"count\":3")||!System.Text.RegularExpressions.Regex.IsMatch(raw,"\"lastFix\":\\{[^}]*\"precision\":240"))
                    throw new Exception("第三次测位或航海士估位未保存");
                return;
            }
            if(key=="trial-salvo"){
                await SeaLens(web,-4);
                await Click(web,"nav:battery");await Reach(web,"firing controls","#starGun");
                await StopAfter(web,164,true);
                await ShotAge(web,files,"salvo-flash",.12,.33);
                await StopAfter(web,395,false);
                await ShotAge(web,files,"salvo-smoke",.47,.87);
                await SeaLens(web,7);
                await StopAfter(web,1480,false);
                await ShotAge(web,files,"salvo-splash",1.92,2.5);
                await SeaLens(web,-7);
                await StopAfter(web,178,true,true);
                await ShotAge(web,files,"trial-salvo",.13,.35,true);
                return;
            }
            if(key=="trial-relay"){
                await Key(web,"KeyG");
                await WaitForCondition(web,"wing hoists","document.querySelector('#deckAbility.casting')!=null");
                await Snapshot(web,"relay-captain",770);
                await Task.Delay(1740);await Key(web,"Space");
                await WaitFor(web,"#navPaused button");
                await Snapshot(web,"trial-relay",300);
                await Check(web,"wing response recorded","window.brasswakeClosing()");
                var wing=System.Text.RegularExpressions.Regex.Match(files.Read("slot.0",false),"\"sailSignals\":\\[([^\\]]*)\\]");
                if(!wing.Success||wing.Groups[1].Value.Split('{').Length!=2||!wing.Value.Contains("\"delay\":0")||wing.Value.Contains("\"active\":0"))throw new Exception("同厂回旗未记录或别厂误回");
                return;
            }
            if(key=="trial-solo"||key=="trial-orders"){
                bool solo=key=="trial-solo";
                await Snapshot(web,key,900);
                if(solo){
                    await Check(web,"only the flagship","document.getElementById('navForm').hidden");
                    await Key(web,"KeyF");
                }else{
                    await Key(web,"KeyC");await WaitFor(web,"#order-sailing:checked");
                    foreach(string tab in new[]{"formation","combat","sailing"}){
                        await Check(web,tab+" activated","(()=>{const p=document.getElementById('order-"+tab+"');p.focus();p.nextElementSibling.click();return p.checked&&p.nextElementSibling.nextElementSibling.offsetHeight>0})()");
                        await Snapshot(web,"orders-"+tab,230);
                    }
                    await Key(web,"Escape");
                    await Check(web,"leave a focused tab","!document.querySelector('.signallingCard')");
                    await Click(web,"nav:cycle");await WaitFor(web,"#order-sailing:checked");
                    await Click(web,"nav:dispatch:lift:1");
                    await SailUntil(web,"#seaSignal [data-act=\"nav:lower\"]:not([disabled])");
                    await Key(web,"KeyC");
                }
                await SailUntil(web,"#actionAtSea .operation");
                await WaitForCondition(web,"tow on water","document.querySelector('#actionAtSea progress')?.position >= .50",true);
                await Snapshot(web,key+"-tow");
                if(!solo){
                    await WaitForCondition(web,"winching across water","document.querySelector('#actionAtSea progress')?.position >= .69",true);
                    await Snapshot(web,key+"-reel");
                }
                await WaitForCondition(web,"lift aboard","document.querySelector('#actionAtSea progress')?.position >= .84",true);
                await Snapshot(web,key+"-lift");
                await WaitForCondition(web,"finished","!document.querySelector('#actionAtSea .operation')&&window.brasswakeClosing()",true);
                string done=files.Read("slot.0",false);
                if(!done.Contains("\"q\":12")||solo&&done.Contains("\"maeve\""))throw new Exception("检查首批货与入队时点");
                if(solo){
                    await Snapshot(web,"solo-finished",450);
                    await Click(web,"nav:map");
                    if(await web.ExecuteScriptAsync("!!document.querySelector('.letterGrid')")=="true")await Click(web,"nav:ports");
                    await Click(web,"nav:method:auto");await Click(web,"nav:plot:p0");
                    await SailUntil(web,"#actionAtSea [data-act=\"nav:contact:p0\"]");
                    await Click(web,"nav:contact:p0");await WaitFor(web,".portIdentity");
                    if(!files.Read("slot.0",false).Contains("\"maeve\""))throw new Exception("首靠后还没见到梅芙");
                    await Snapshot(web,"partner-harbour",650);
                }
                return;
            }
            if(key=="trial-wind"){
                await Key(web,"KeyG");
                await WaitForCondition(web,"side canvas","document.querySelector('#deckAbility.casting')!=null");
                await Task.Delay(635);
                await Snapshot(web,key);
                await Key(web,"KeyB");await AutoDial(web);
                await WaitForCondition(web,"8x after steady course","document.getElementById('navRate').textContent==='8×'",true);
                await Snapshot(web,key+"-8");
                await Click(web,"nav:rate:toggle");
                await WaitForCondition(web,"manual opt-out","document.querySelector('#navRate').getAttribute('aria-pressed')==='false'&&document.getElementById('navRate').textContent==='1×'");
                await Key(web,"BracketRight");await Key(web,"KeyT");
                await Check(web,"old shortcuts inactive","document.getElementById('navRate').textContent==='1×'");
                await Check(web,"turn right","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'})),true)");
                await Task.Delay(3900);await Check(web,"steady","(window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'})),true)");
                await Snapshot(web,"wake-turn",3940);
                await Check(web,"lower to water","(()=>{const b=document.getElementById('water');for(const [type,y] of [['pointerdown',612],['pointermove',240],['pointerup',240]])b.dispatchEvent(new PointerEvent(type,{pointerId:9,button:0,isPrimary:true,clientX:720,clientY:y,bubbles:true,cancelable:true}));return true})()");
                await Snapshot(web,"wake-low",950);
                await Key(web,"KeyX");await Snapshot(web,"wake-idle",4500);
                await Click(web,"nav:rate:toggle");await Key(web,"Space");
                await Snapshot(web,key+"-pause");
                return;
            }
            await Reach(web,"deck order accessible","#deckOrder");
            await Click(web,"nav:battery");
            await Reach(web,"starboard accessible","#starGun");
            await Snapshot(web,key+"-ready");
            if(key=="trial-patch"){
                await Click(web,"nav:volley:port");
                await WaitForCondition(web,"do not fire at quay","document.getElementById('notices').innerText.includes('码头')");
                await Click(web,"nav:patch");
                await Task.Delay(950);
                await Snapshot(web,key);
                await Check(web,"field repair timer","document.getElementById('deckOrder').innerText.includes('抢修')");
                await Key(web,"KeyZ");
                await WaitForCondition(web,"aborted on weighing anchor","!document.getElementById('deckOrder').innerText.includes('抢修')");
                return;
            }
            await Click(web,"nav:volley:star");
            await Snapshot(web,key+"-ignition",45);
            await Snapshot(web,key,98);
            await Snapshot(web,key+"-trail",348);
            await Check(web,"starboard cools independently","document.getElementById('starGun').disabled&&!document.getElementById('portGun').disabled");
            await Click(web,"nav:volley:port");
            await Snapshot(web,key+"-both");
            await Task.Delay(1360);
            await Snapshot(web,key+"-splash");
            await Key(web,"KeyO");
            await WaitFor(web,"#scopeZoom");
            await Key(web,"Escape");
        }
        private static Task SeaOrbit(CoreWebView2 web,int dx,int dy,int zoom) {
            return Check(web,"orbit over wake","(()=>{const c=document.getElementById('water');"+
                "for(const [k,f] of [['pointerdown',0],['pointermove',1],['pointerup',1]])c.dispatchEvent(new PointerEvent(k,{pointerId:9,button:0,isPrimary:true,clientX:685+f*("+dx+"),clientY:509+f*("+dy+"),bubbles:true,cancelable:true}));"+
                "if("+zoom+")c.dispatchEvent(new WheelEvent('wheel',{deltaY:"+zoom+",bubbles:true,cancelable:true,clientX:685,clientY:509}));return true})()");
        }
        // Observe the same public controls as a player. A double click only
        // turns the head. All progress must come from held movement keys.
        private static async Task CompareWalk(CoreWebView2 web,SaveSlots files,Action<int,int> resize,string key) {
            bool compact=key.EndsWith("swift")||key.EndsWith("winch");
            if(compact)resize(1280,720);
            await Click(web,"load:0");await WaitFor(web,"#voyage[data-mode=chart]");
            await WaitForCondition(web,"boarding enabled","document.querySelector('#walkEntry')?.offsetWidth>0");
            await Snapshot(web,key+"-outer",450);
            if(compact)await Check(web,"step down","(()=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyV',shiftKey:true,bubbles:true,cancelable:true}));return true})()");
            else await Click(web,"nav:walk");
            await WaitFor(web,"#voyage[data-walk=yes]");
            await Key(web,"KeyF");
            await Check(web,"no distant wheel","document.getElementById('walkTake').hidden&&document.getElementById('walkHud').offsetWidth>0");
            await Snapshot(web,key+"-start",420);
            await Check(web,"time control","(()=>{const b=document.getElementById('walkPause');if(b.dataset.paused!=='true')b.click();return true})()");
            await WaitForCondition(web,"walk time held","document.getElementById('walkPause').dataset.paused==='true'");
            await Snapshot(web,key+"-wait");
            await Key(web,"Space");
            await WaitForCondition(web,"walk resumes","document.getElementById('walkPause').dataset.paused==='false'");
            await Check(web,"walk ahead","(()=>{const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));"+
                "const turn=()=>document.getElementById('water').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));"+
                "const stop=performance.now()+20200;turn();key('keydown','KeyW');"+
                "const walk=setInterval(()=>{if(!document.querySelector('#voyage[data-walk=yes]')||!document.getElementById('walkTake').hidden||performance.now()>stop){"+
                "clearInterval(walk);key('keyup','KeyW')}else turn()},100);return true})()");
            await Snapshot(web,key+"-steps",compact?1060:1700);
            await WaitForCondition(web,"wheel reachable","document.querySelector('#walkTake')?.offsetWidth>0",true);
            await Snapshot(web,key+"-landing",310);
            if(compact)await Click(web,"nav:takeWheel");else await Key(web,"KeyF");
            await WaitForCondition(web,"wheel engaged","!!document.querySelector('#voyage[data-mode=pilot]:not([data-walk])')");
            await Snapshot(web,key,850);
            await Click(web,"nav:walk");await WaitFor(web,"#voyage[data-walk=yes]");
            await WaitForCondition(web,"leave beside wheel","document.querySelector('#walkTake')?.offsetWidth>0");
            await Check(web,"look down","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown'})),true)");
            await Task.Delay(460);
            await Check(web,"hold look","(window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowDown'})),true)");
            await Snapshot(web,key+"-desk");
            await Key(web,"Escape");
            await WaitForCondition(web,"back at controls","!!document.querySelector('#voyage[data-mode=pilot]:not([data-walk])')");
            await Key(web,"KeyV");await WaitFor(web,"#voyage[data-mode=bow]");
            await Key(web,"KeyV");await WaitFor(web,"#voyage[data-mode=chart]");
            await Check(web,"no walking state saved","window.brasswakeClosing()");
            string saved=files.Read("slot.0",false);
            if(saved.Contains("\"viewMode\":\"foot\"")||saved.Contains("\"railReturn\""))throw new Exception("步行状态泄入航海档");
            await Click(web,"menu");await Click(web,"mainMenu");await WaitFor(web,"[data-act=\"load:0\"]");resize(1440,900);
        }
        private static async Task CompareSurface(CoreWebView2 web,SaveSlots files) {
            await Click(web,"load:0");
            await WaitFor(web,"#voyage[data-mode=chart]");
            await Task.Delay(1100);
            await Key(web,"KeyB");await AutoDial(web);
            await WaitForCondition(web,"steady run for wake","document.getElementById('navRate').textContent==='8×'",true);
            await StartCadence(web);await Task.Delay(4250);await EndCadence(web,"crosswind");
            await Click(web,"nav:rate:toggle");await Snapshot(web,"sea-18");
            await SeaOrbit(web,424,-79,388);
            await Snapshot(web,"sea-18-mid",1220);
            await SeaOrbit(web,20,-80,396);
            await Snapshot(web,"sea-18-far",1200);
            await SeaOrbit(web,0,220,0);
            await Snapshot(web,"sea-18-high",1000);
            await SeaOrbit(web,-69,-110,-380);
            await Check(web,"helm to starboard","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'})),true)");
            await Task.Delay(6200);
            await Check(web,"return rudder","(window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'})),true)");
            await Snapshot(web,"sea-18-turn",3100);
            await SeaOrbit(web,-58,-150,-400);await Snapshot(web,"sea-18-low",1070);
            await Key(web,"KeyX");await Snapshot(web,"sea-18-coast",5100);
            await Check(web,"record voyage","window.brasswakeClosing()");
            await Click(web,"menu");await Click(web,"mainMenu");await WaitFor(web,"[data-act=\"load:0\"]");
        }
        private static async Task CompareOrders(CoreWebView2 web,SaveSlots files,Action<int,int> resize,string key) {
            if(key=="drill-18"){
                await Click(web,"scenario");await WaitFor(web,"[data-act=\"drillCommand\"]");
                await Snapshot(web,key,600);
                await Click(web,"drillCommand");await Click(web,"practice");
                await WaitFor(web,".bridgeView");
                await Check(web,"manual drill","!document.querySelector('.wingPanel')");
                await Click(web,"b:menu");await Click(web,"leavePractice");await WaitFor(web,"[data-act=\"drillCommand\"]");
                await Click(web,"drillCommand");
                await Check(web,"choose hive","(()=>{const f=()=>document.querySelector('[data-change=drillFlag]');const s=f();s.value='hive';s.dispatchEvent(new Event('change',{bubbles:true}));return f().value==='hive'})()");
                await Click(web,"practice");await WaitFor(web,".wingReading");
                await Key(web,"BracketLeft");
                await WaitForCondition(web,"quarter time","document.querySelector('#bridgePace').textContent.includes('0.25')");
                await Key(web,"KeyG");await Snapshot(web,"drill-18-lift",2020);
                await StartCadence(web);await Task.Delay(2880);await EndCadence(web,"slow-launch");
                await Snapshot(web,"drill-18-launch",200);
                await Snapshot(web,"drill-18-air",3400);
                await Click(web,"b:menu");await Click(web,"leavePractice");
                await WaitFor(web,"[data-act=\"drillCommand\"]");await Key(web,"Escape");
                await WaitFor(web,"[data-act=\"load:0\"]");return;
            }
            resize(1280,720);await Click(web,"load:0");await WaitFor(web,".wingPanel");
            if(key=="solo-18"){
                await Check(web,"single ship","!document.querySelector('.wingReading')");
                await Click(web,"b:wing:retreat");await WaitFor(web,"[data-act=\"b:wing:cancel\"]");
                await Snapshot(web,key);await Click(web,"b:wing:cancel");
                await WaitFor(web,"[data-act=\"b:wing:retreat\"]");
            }else{
                await Click(web,"b:wing:strike");await Click(web,"b:wing:form");
                await WaitFor(web,"#wingForms:not([hidden])");await Snapshot(web,key);
                await Click(web,"b:wing:abreast");
                await Check(web,"both channels pending","document.querySelector('.wingReading').innerText.split('待收').length===3");
                await Snapshot(web,key+"-orders");
                await Check(web,"save paused signals","window.brasswakeClosing()");
                string saved=files.Read("slot.0",false);
                if(!saved.Contains("\"key\":\"fleetForm\"")||!saved.Contains("\"key\":\"pennant\""))throw new Exception("命令未归档");
                await Click(web,"b:menu");await Click(web,"mainMenu");await WaitFor(web,"[data-act=\"load:0\"]");
                await Click(web,"load:0");await WaitFor(web,".wingReading");
                await Check(web,"pending after reload","document.querySelector('.wingReading').innerText.split('待收').length===3");
                await Key(web,"Tab");await WaitFor(web,".flagDesk");await Snapshot(web,key+"-signals");await Key(web,"Tab");
                await BattleControls(web,true);
                await Click(web,"b:wing:form");await Snapshot(web,key+"-expanded");
                await Key(web,"Escape");await Check(web,"escape closes forms","document.getElementById('wingForms').hidden");
                await BattleControls(web,false);
                await Click(web,"b:wing:guard");await Key(web,"Digit2");
                await WaitForCondition(web,"all flags received","(()=>{const r=document.querySelector('.wingReading')?.innerText||'';return r.includes('横阵')&&!r.includes('待收')})()",false,true);
                await Snapshot(web,key+"-guard");
                await Key(web,"KeyO");await WaitFor(web,"#scopeZoom");
                await WaitForCondition(web,"scope hides flags","document.querySelector('.wingPanel').hidden");
                await Key(web,"Escape");
            }
            await Click(web,"b:menu");await Click(web,"mainMenu");await WaitFor(web,"[data-act=\"load:0\"]");resize(1440,900);
        }
        private static async Task CompareCoasts(CoreWebView2 web, SaveSlots files, Action<int, int> resize) {
            string[] cases = File.ReadAllLines(Path.Combine(Program.Data, "coasts.txt"));
            if (cases.Length == 0 || cases.Length > 40) throw new Exception("无效复拍点数量");
            foreach(string key in cases) {
                if(!System.Text.RegularExpressions.Regex.IsMatch(key, "^[a-z0-9-]{1,24}$")) throw new Exception("无效复拍名");
                string source = Path.Combine(Program.Data, key+".json");
                if(new FileInfo(source).Length > 6000000 || !files.Write("slot.0", File.ReadAllText(source)))
                    throw new Exception("复拍存档无效");
                if(key.StartsWith("m19-ink-")){
                    await InkScene(web,files,resize,key);continue;
                }
                if(key.StartsWith("m19-")){
                    await MeridianScene(web,files,resize,key);continue;
                }
                if(key.StartsWith("walk-18-")){
                    await CompareWalk(web,files,resize,key);continue;
                }
                if(key=="sea-18"){
                    await CompareSurface(web,files);continue;
                }
                if(key=="drill-18"||key=="fleet-18"||key=="solo-18"){
                    await CompareOrders(web,files,resize,key);continue;
                }
                if(key=="watch-fire"){
                    await Click(web,"load:0");
                    await WaitFor(web,"#voyage[data-mode=pilot]");
                    await Snapshot(web,key+"-before",850);
                    await Check(web,"press Shift Q from the wheelhouse","(()=>{for(const k of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(k,{code:'KeyQ',shiftKey:true,bubbles:true,cancelable:true}));return true})()");
                    await WaitFor(web,".bridgeView .seatNext");
                    await Check(web,"retain wheelhouse and continue live","document.querySelector('.seatNext').textContent.includes('船首')&&!document.getElementById('bridgeGoal').textContent.includes('暂停')");
                    await Snapshot(web,key,380);
                    await Click(web,"b:menu");
                    await Check(web,"save the voluntary shot","window.brasswakeClosing()");
                    string order=files.Read("slot.0",false);
                    if(!order.Contains("\"lesson\":false")||!order.Contains("\"key\":\"fire\"")||!order.Contains("\"enemySails\":[0,1]"))throw new Exception("没有保存玩家主动下达的开炮命令或巡逻帆装");
                    await Click(web,"mainMenu");
                    await WaitFor(web,"[data-act=\"load:0\"]");
                    continue;
                }
                if(key.StartsWith("impact-",StringComparison.Ordinal)){
                    await CompareImpact(web,files,key);
                    continue;
                }
                if(key.StartsWith("guns-",StringComparison.Ordinal)){
                    await CompareGuns(web,files,key);
                    continue;
                }
                if(key=="battle-navigation"){
                    await CompareBridgeTools(web,files);
                    continue;
                }
                if(key=="battle-repair") {
                    await CompareRepair(web,files,source,resize);
                    continue;
                }
                if(key=="battle-cadence"){
                    await CompareBattle(web,files,source,resize);
                    continue;
                }
                bool port=key.StartsWith("port-",StringComparison.Ordinal);
                await Click(web,"load:0");
                if(key.StartsWith("trial-",StringComparison.Ordinal)){
                    await CheckWatch(web,files,key,resize);
                    await Click(web,"menu");await Click(web,"mainMenu");
                    await WaitFor(web,"[data-act=\"load:0\"]");
                    if(key=="trial-hit"||key=="trial-touch")
                        await Check(web,key+" cleared on return","!document.querySelector('#notices')?.textContent.includes('小满')");
                    continue;
                }
                await WaitFor(web, key=="port-memory"||key=="port-sail"?".dialogue .characterName":port?".portIdentity":"#voyage .pedestal");
                await Task.Delay(240);
                bool technique=key.StartsWith("drive-",StringComparison.Ordinal);
                if(key.StartsWith("squall-",StringComparison.Ordinal)||key=="seat-dawn"){
                    technique=true;
                    bool dawn=key.EndsWith("-dawn",StringComparison.Ordinal);
                    await WaitFor(web,"#voyage[data-mode=chart]");
                    await Snapshot(web,key+"-outside",1200);
                    await Click(web,"nav:view");
                    await WaitFor(web,"#voyage[data-mode=pilot]");
                    await Snapshot(web,key,1250);
                    if(dawn) {
                        await TurnModel(web,"side window "+key);
                        await Snapshot(web,key+"-side",630);
                        await Key(web,"KeyV");
                        await WaitFor(web,"#voyage[data-mode=bow]");
                        await Snapshot(web,key+"-bow",1000);
                        await Key(web,"KeyV");
                        await WaitFor(web,"#voyage[data-mode=chart]");
                        await Snapshot(web,key+"-astern",1040);
                    }else{
                        if(key=="squall-run"){
                            for(int sample=1;sample<=9;sample++)await Snapshot(web,key+"-"+sample,420);
                        }else await Snapshot(web,key+"-wash",4300);
                        await Key(web,"KeyV");
                        await Snapshot(web,key+"-bow",1080);
                    }
                    await Check(web,key+" live and saved","!document.querySelector('.sightingCard')&&window.brasswakeClosing()");
                }
                else if(key=="port-memory"||key=="port-sail"||key=="port-steam"||key=="port-offshore"){
                    technique=true;
                    await CompareYards(web,key);
                }
                else if (key=="port-local"||key=="port-legacy"){
                    technique=true;
                    await ComparePort(web,files,key,resize);
                }
                else if(key=="port-crew"){
                    technique=true;
                    await Click(web,"go:dock");
                    await WaitFor(web,".dockCard.on");
                    await Click(web,"dockTab:record");
                    await WaitFor(web,".crewExperience");
                    await Check(web,"crew history ink on dark paper","(()=>{const e=document.querySelector('.crewExperience');e.scrollIntoView({block:'center'});const a=getComputedStyle(e);return a.color==='rgb(238, 247, 239)'&&a.backgroundColor==='rgb(9, 35, 49)'&&!e.closest('.watchBook')})()");
                    await Snapshot(web,key);
                    await Click(web,"go:port");
                    await WaitFor(web,".portIdentity");
                }
                else if (key=="port-gallery") {
                    technique = true;
                    await CompareGallery(web, files, resize);
                }
                else if(technique)await CompareDrive(web,key);
                if(key=="barge-tip"||key=="barge-local"){
                    technique=true;
                    bool localSketch=key=="barge-local";
                    if(!localSketch)await WaitForCondition(web,"meal boat tip","document.getElementById('notices').innerText.includes('饭驳')",true);
                    await Click(web,"journey:tasks");
                    await Click(web,"journey:coast");
                    await WaitFor(web,".shorePages article");
                    await Check(web,"coastal note","document.querySelector('.shorePages').textContent.includes('青白棚')&&!document.querySelector('.shorePages').textContent.includes('归帆灯')");
                    if(!localSketch)await Snapshot(web,key);
                    await Click(web,"journey:barge");
                    await WaitFor(web,"#navMap");
                    const string areaOnly="(()=>{const t=document.getElementById('navMap'),p=t._paper;return t.dataset.method==='course'&&p.mealSketch?.radius===1852&&!t._points.some(a=>a.kind==='barge')&&p.level===";
                    await Check(web,"pencil area without a waypoint",areaOnly+(localSketch?"1":"0")+"})()");
                    await Check(web,"chart tools clear of notices",
                        "(()=>{const b=document.querySelector('[data-act=\"nav:forgetBarge\"]');"+
                        "if(!b||!b.getClientRects().length)return false;const t=b.getBoundingClientRect();"+
                        "return [...document.querySelectorAll('#notices>div')].every(n=>{const s=getComputedStyle(n),a=n.getBoundingClientRect();"+
                        "return !a.width||!a.height||s.visibility==='hidden'||+s.opacity===0||a.bottom<=t.top||a.top>=t.bottom||a.right<=t.left||a.left>=t.right})})()");
                    string divider="null";
                    await Snapshot(web,localSketch?key:"barge-chart");
                    if(localSketch){
                        await Check(web,"set divider by the search area","(()=>{let m=document.getElementById('navMap'),r=m.getBoundingClientRect();m.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.x+r.width*.49,clientY:r.y+r.height*.45}));const q=document.getElementById('navMap')._paper;return !!q.foot})()");
                        divider=await web.ExecuteScriptAsync("document.getElementById('navMap')._paper.foot");
                        await Click(web,"nav:lights");
                        await Check(web,"no pencil on light book","!document.getElementById('navMap')._paper.mealSketch");
                        await Click(web,"nav:lights");
                        await Click(web,"nav:method:pilot");
                        await Check(web,"no meal pilot shortcut","!document.getElementById('navMap')._paper.mealSketch");
                        // Trigger a genuine validation message, then retain
                        // it on the ruler while testing both desktop sizes.
                        const string emptySea="(()=>{const m=document.getElementById('navMap'),r=m.getBoundingClientRect();m.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+r.width*.34,clientY:r.y+r.height*.23}));return !!document.querySelector('#notices .fail')})()";
                        await Check(web,"pilot refuses empty water",emptySea);
                        await Click(web,"nav:method:course");
                        const string unobstructed="(()=>{const q=document.querySelector('#navPanel .mapPanel'),b=document.querySelector('[data-act=\"nav:forgetBarge\"]'),n=document.querySelector('#notices .fail');"+
                            "if(!q||!b||!n||!n.textContent.includes('港口'))return false;const a=n.getBoundingClientRect(),r=q.getBoundingClientRect(),t=b.getBoundingClientRect();"+
                            "return +getComputedStyle(n).opacity>.5&&a.width>0&&a.height>0&&a.right<=innerWidth+.5&&a.bottom<=innerHeight+.5&&a.x>r.right&&"+
                            "b.contains(document.elementFromPoint(t.x+t.width/2,t.y+t.height/2))})()";
                        await Task.Delay(320);
                        await Check(web,"map alert clear",unobstructed);
                        await CheckChartBounds(web,"desktop",true);
                        resize(1280,720);
                        await Task.Delay(380);
                        await Check(web,"small map alert clear",unobstructed);
                        await Snapshot(web,"barge-notice-small");
                        await CheckChartBounds(web,"small",true);
                        await Click(web,"nav:lights");
                        await CheckChartBounds(web,"lighthouses",false);
                        await Click(web,"nav:lights");
                        foreach(int[] size in new[]{new[]{960,600},new[]{1366,768},new[]{1920,810}}){
                            resize(size[0],size[1]);
                            await Task.Delay(380);
                            await CheckChartBounds(web,"resized",true);
                        }
                        resize(1440,900);
                        await Task.Delay(350);
                    }
                    await Click(web,"nav:forgetBarge");
                    await Check(web,"fold only the cook sketch","!document.getElementById('navMap')._paper.mealSketch");
                    if(await web.ExecuteScriptAsync("document.getElementById('navMap')._paper.foot??null")!=divider)
                        throw new Exception("收起草图改变了本次航程的尺脚");
                    await Check(web,"return at chart footer","(document.querySelector('.mapPanel footer [data-act=\"nav:close\"]').click(),!document.getElementById('navMap'))");
                }
                if(key=="barge-approach"){
                    technique=true;
                    const string row="#actionAtSea [data-act=\"nav:contact:b0\"]";
                    await Check(web,"no invitation beyond sight","!document.querySelector('"+row+"')");
                    await AutoDial(web);
                    await SailUntil(web,row);
                    await Snapshot(web,key+"-bow");
                    await Check(web,"change camera on lookout","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV'})),true)");
                    await Task.Delay(1500);
                    await Snapshot(web,key);
                    await Check(web,"move to the wheelhouse","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV'})),true)");
                    await Task.Delay(1500);
                    await Snapshot(web,key+"-wheelhouse");
                    await Check(web,"choose to follow the sighting","(()=>{const b=document.querySelector('"+row+"');if(!b||b.disabled||!b.getClientRects().length)return false;b.click();return true})()");
                    await WaitForCondition(web,"follow the sighted hull","!document.querySelector('"+row+"')&&document.getElementById('lessonTitle').innerText.includes('饭驳')",true);
                    await StartCadence(web);
                    await AutoDial(web);
                    await SailUntil(web,row);
                    await EndCadence(web,"barge-sailing");
                    await Check(web,"stop to receive the barrel","document.querySelector('"+row+"').innerText.includes('接驳')");
                    await Snapshot(web,key+"-anchored");
                    await Check(web,"record chosen approach","window.brasswakeClosing()");
                    string log=files.Read("slot.0",false);
                    if(!log.Contains("\"anchor\":\"down\"")||log.Contains("\"packed\":true")||!log.Contains("\"impacts\":0"))
                        throw new Exception("目视接近后未正常停船，或接饭早于玩家决定");
                }
                if(key=="barge"||key=="barge-side"){
                    technique=true;
                    const string order="#actionAtSea [data-act=\"nav:contact:b0\"]";
                    await WaitFor(web,order);
                    if(key=="barge"){
                        await Task.Delay(2900);
                        await Snapshot(web,"barge-ready");
                        await Check(web,"send for food","(document.querySelector('"+order+"').click(),true)");
                        await WaitForCondition(web,"rope alongside","document.querySelector('#actionAtSea progress')?.value>=1.2",true);
                        await Click(web,"nav:abort");
                        await WaitFor(web,order);
                        await Check(web,"save aborted work","window.brasswakeClosing()");
                        if(files.Read("slot.0",false).Contains("\"packed\":true"))throw new Exception("中途取消仍然获得了补给");
                        await Snapshot(web,"barge-cancel");
                    }
                    await Check(web,"signal the barge","(document.querySelector('"+order+"').click(),true)");
                    await WaitForCondition(web,"rope handed over","document.querySelector('#actionAtSea progress')?.value>=1.25",true);
                    await Snapshot(web,key+"-working");
                    await WaitForCondition(web,"barrel over the side","document.querySelector('#actionAtSea progress')?.value>=4.4",true);
                    await Snapshot(web,key+"-haul");
                    await WaitForCondition(web,"unhook the barrel","document.querySelector('#actionAtSea progress')?.value>=6.35",true);
                    await Snapshot(web,key+"-land");
                    await WaitForCondition(web,"last haul","!document.querySelector('#actionAtSea progress')&&document.getElementById('voyage').innerText.includes('船家说')",true);
                    await Check(web,"save shore call","document.getElementById('lessonTitle').innerText.includes('伙食')&&window.brasswakeClosing()");
                    string raw=files.Read("slot.0",false);
                    if(!raw.Contains("\"packed\":true")||!raw.Contains("\"visits\":1")||raw.Contains("\"kind\":\"barge\""))
                        throw new Exception("饭驳接货记录无效");
                    await Snapshot(web,key);
                }
                if(key=="pace-skip"){
                    technique=true;
                    await AutoDial(web);
                    await SailUntil(web,".paceInvite");
                    await Check(web,"optional invitation","document.getElementById('waterWatch').hidden&&Number(document.getElementById('navRate').textContent.slice(0,-1))<=8&&!document.querySelector('#navPaused button')");
                    await Click(web,"nav:astern");
                    await Click(web,"nav:astern");
                    await AutoDial(web);
                    await WaitForCondition(web,"close gap under ordinary orders","!document.querySelector('.paceInvite')&&document.getElementById('stationNote').textContent.includes('全队在位')",true);
                    await Task.Delay(1030);
                    await Check(web,"no forced lesson","!document.querySelector('#paceRun,.paceInvite,#navPaused button')&&document.getElementById('waterWatch').hidden&&Number(document.getElementById('navRate').textContent.slice(0,-1))<=8");
                    await Snapshot(web,key);
                }
                if(key=="pace"){
                    technique=true;
                    await AutoDial(web);
                    await SailUntil(web,".paceInvite");
                    await Check(web,"visible invitation","(()=>{const b=document.querySelector('.paceInvite'),r=b.getBoundingClientRect();return r.width>20&&r.height>12&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b})()");
                    await Snapshot(web,"pace-call");
                    await Check(web,"enter on the current watch","(document.querySelector('.paceInvite').click(),true)");
                    await SailUntil(web,"#paceRun");
                    await Click(web,"nav:pace:50");
                    await AutoDial(web);
                    await SailUntil(web,"#paceRun[data-phase=running]");
                    await Task.Delay(490);
                    await Check(web,"old request cleared","document.getElementById('wingBubble').hidden&&!document.getElementById('wingCall').textContent.trim()");
                    await Snapshot(web,"pace-running");
                    await SailUntil(web,"#paceRun[data-phase=win]");
                    await Snapshot(web,"pace");
                    await Check(web,"retry at the same helm","(()=>{const b=document.querySelector('.paceAgain'),r=b.getBoundingClientRect();if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==b)return false;b.click();return true})()");
                    await SailUntil(web,"#paceRun[data-phase=running]");
                    await SailUntil(web,"#paceRun[data-phase=win]");
                    await Snapshot(web,"pace-repeat");
                    await Click(web,"nav:water");
                    await Check(web,"no modal or automatic gear","!document.querySelector('#navPanel .navCurtain')&&document.getElementById('driveMode').textContent.endsWith('50%')");
                    await AutoDial(web);
                    await WaitForCondition(web,"back on station","document.getElementById('stationNote').textContent.includes('全队在位')",true);
                    await Task.Delay(1450);
                    await Snapshot(web,"pace-home");
                }
                if(key.StartsWith("berth-",StringComparison.Ordinal)){
                    technique=true;
                    await SailUntil(web,".dockReading .gapArrow");
                    await Snapshot(web,key+"-deck");
                    await Check(web,"sight berth from overview","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyH'})),true)");
                    await SailUntil(web,"#nearLens .gapArrow");
                    await Task.Delay(890);
                    await Snapshot(web,key);
                }
                if(key=="logbook"){
                    await Click(web,"nav:water");
                    await Click(web,"nav:sheet:1");
                    await AutoDial(web);
                    await Check(web,"working sheet","!document.querySelector('#waterWatch').hidden&&document.querySelector('.sheetStop [aria-pressed=true]')?.dataset.act==='nav:sheet:1'");
                    await WaitForCondition(web,"reading the wake","document.getElementById('wakeAngle')?.textContent.match(/左|右|正中/)!=null",true);
                    await Check(web,"sail drawing","document.querySelector('#waterWatch').dataset.cloth==='drawing'");
                    await Snapshot(web,"trim");
                    await Check(web,"shift click helm","(()=>{const dial=document.getElementById('trialCourse'),before=parseInt(dial.textContent.match(/[0-9]+/)[0]);document.querySelector('[data-act=\"nav:trimCourse:right\"]').dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));return parseInt(dial.textContent.match(/[0-9]+/)[0])===before+5})()");
                    await Click(web,"nav:water");
                    await WaitForCondition(web,"helm takes over at 1x","document.getElementById('navRate').textContent==='1×'",true);
                    await Click(web,"nav:rate:toggle");
                    await WaitForCondition(web,"disable automatic pace","document.getElementById('navRate').getAttribute('aria-pressed')==='false'");
                    await Click(web,"nav:rate:toggle");await AutoDial(web);
                }
                if(key=="offing"){
                    await Click(web,"nav:map");
                    await WaitFor(web,"#navMap");
                    await Click(web,"nav:zoom:local");
                    await Check(web,"no live heading","document.querySelector('.navLegend')?.innerText.includes('推算范围')&&!document.querySelector('#scaleReading')?.innerText.includes('保向')");
                    await Check(web,"place ruler","(()=>{let m=document.getElementById('navMap'),r=m.getBoundingClientRect();m.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.x+r.width*.485,clientY:r.y+r.height*.545}));return document.getElementById('scaleReading').textContent.includes('尺脚')})()");
                    await Click(web,"nav:zoom:in");
                    await Check(web,"read offset after zoom","(()=>{let m=document.getElementById('navMap'),r=m.getBoundingClientRect();m.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:r.x+r.width*.74,clientY:r.y+r.height*.27}));return document.getElementById('scaleReading').textContent.includes('从尺脚')})()");
                    await Snapshot(web,"ruler");
                    await Check(web,"remember ruler","(()=>{let p=document.getElementById('navMap')._paper;return !!(p.foot&&(window.__ruler=[p.foot.x,p.foot.z,p.level]))})()");
                    await Check(web,"observe from chart","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'})),true)");
                    await WaitFor(web,".glassBoard");
                    await Click(web,"nav:foldGlass");
                    await Click(web,"nav:map");
                    await WaitFor(web,"#navMap");
                    await Check(web,"ruler kept after sextant","(()=>{let p=document.getElementById('navMap')._paper;return !!p.foot&&p.foot.x===window.__ruler[0]&&p.foot.z===window.__ruler[1]&&p.level===window.__ruler[2]})()");
                    await Click(web,"nav:close");
                }
                if(key=="chart"){
                    await Click(web,"nav:map");
                    await WaitFor(web,"#navMap");
                    await Click(web,"nav:zoom:all");
                    await Snapshot(web,"unknown-world");
                    await Click(web,"nav:zoom:local");
                    await Snapshot(web,"local-chart");
                    await Click(web,"nav:close");
                }
                if(!technique){
                    const string photo="(window.dispatchEvent(new KeyboardEvent('keydown',{code:'F9',key:'F9'})),true)";
                    string controls=port?"!!document.querySelector('.portIdentity')":"!!document.querySelector('#voyage:not([hidden])')";
                    await Task.Delay(1180);
                    await Check(web,"hide controls "+key,photo+" && !("+controls+")");
                    await Task.Delay(1180);
                    // Measure frame intervals in the hidden desktop window, after streaming.
                    await Check(web,"record "+key,
                        "(()=>{const a=[];window.__coastFrames=null;requestAnimationFrame(function step(t){a.push(t);if(a.length<=26)requestAnimationFrame(step);else{const d=a.slice(1).map((x,i)=>x-a[i]).sort((a,b)=>a-b);window.__coastFrames=[d[13],d[24],d[25]].map(x=>+x.toFixed(2))}});return true})()");
                    await WaitForCondition(web,"frames","!!window.__coastFrames");
                    Program.Log(key+" median/p95/max ms "+await web.ExecuteScriptAsync("window.__coastFrames"));
                    await Check(web,"no watch interruption "+key,"!document.querySelector('.sightingCard,#modal [role=dialog]')");
                    await Snapshot(web,key);
                    if(key=="wharf"&&await web.ExecuteScriptAsync("typeof window.assetLens==='function'")=="true"){
                        foreach(string scene in new[]{"near","far","glance"}){
                            await Check(web,scene,"(window.assetLens('"+scene+"'),true)");
                            await Task.Delay(1150);
                            await Check(web,"sample "+scene,"(()=>{const a=[];window.__probeFrames=null;requestAnimationFrame(function step(t){a.push(t);if(a.length<=120)requestAnimationFrame(step);else{const d=a.slice(1).map((x,i)=>x-a[i]).sort((a,b)=>a-b);window.__probeFrames=[d[60],d[113],d[119]].map(x=>+x.toFixed(2))}});return true})()");
                            await WaitForCondition(web,"frames","!!window.__probeFrames");
                            Program.Log("sample "+scene+" "+await web.ExecuteScriptAsync("({frames:window.__probeFrames,view:window.assetReadout()})"));
                            await Check(web,"asset study "+scene,"(()=>{const p=window.assetReadout();return p.ready&&p.lens==='"+scene+"'&&p.loaded===(p.mode==='C')&&p.replaced===p.loaded})()");
                            await Snapshot(web,"study-"+scene);
                        }
                        await web.ExecuteScriptAsync("window.assetLens('reset')");
                    }
                    if(key=="port-turn"){
                        await LookAtPier(web,"over-quay","-1.645,.021,1,0");
                        await LookAtPier(web,"crane-left","-.855,.021,1,0");
                        await LookAtPier(web,"crane-right","-2.515,.021,1,0");
                        await LookAtPier(web,"behind-hill","-1.645,.021,2.23,-.23");
                        await LookAtPier(web,"alongside","1.116,.021,.38,-.23");
                        await LookAtPier(web,"masthead",".09,1.529,.38,-.23");
                    }
                    if(key=="port-tower")await LookAtPier(web,"large-beam","-.8594,.021,1.48,-.23");
                    await Check(web,"restore controls "+key,photo+" && "+controls);
                    if(port&&key=="port-0"){
                        await Snapshot(web,"pier-ui");
                        await Click(web,"station:open");
                        await WaitFor(web,".stationSheet");
                        await Snapshot(web,"stations");
                        await Click(web,"back");
                        await Click(web,"portServices");
                        await Click(web,"go:routes");
                        await WaitFor(web,".page-routes");
                        await Snapshot(web,"shipping");
                        await Click(web,"go:port");
                        await WaitFor(web,".portIdentity");
                    }
                }
                await Click(web,"menu");
                await Click(web,"mainMenu");
                await WaitFor(web,"[data-act=\"load:0\"]");
            }
        }
        public static async Task Run(CoreWebView2 web, SaveSlots files, Action<int, int> resize) {
            Program.Log("WebView2 " + web.Environment.BrowserVersionString);
            await Check(web, "desktop", "typeof window.brasswakeClosing==='function' && document.querySelector('[data-act=quit]')");
            await Check(web, "resources", "Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)");
            await Check(web, "title trim", "getComputedStyle(document.querySelector('.chartEdge i')).backgroundImage.includes('brass-corner.svg') && getComputedStyle(document.querySelector('.titleBrand'),'::before').backgroundImage.includes('brass-astrolabe.svg')");
            // A human starts with a key or pointer press. A scripted .click()
            // alone used to defer audio activation until the first 4x command.
            await Check(web, "audio activation", "window.dispatchEvent(new KeyboardEvent('keydown',{code:'ShiftLeft'}))");
            if (Program.TideTest) {
                if (Program.Reopen) await ReturnToBay(web,files);
                else await BellNight(web,files,resize);
                return;
            }
            if (Program.CoastTest) {
                await CompareCoasts(web, files, resize);
                return;
            }
            if (Program.HelmTest) {
                await CompareHelms(web, files);
                return;
            }
            if (Program.VerifyRoster) {
                await CheckRoster(web, files);
                return;
            }
            if (Program.ResumeRoster) {
                await EnlistCaptain(web, files);
                return;
            }
            if (Program.ResumeBattle) {
                await ContinueBattle(web, files);
                return;
            }
            if (Program.Reopen) {
                Program.Log("Second process");
                string old = files.Read("slot.0", false);
                if (!old.Contains("\"underway\":true")) throw new Exception("重启前无有效的航行档案");
                await Click(web, "load:0");
                await WaitFor(web, "#voyage .woodwheel");
                await Check(web, "reopened fleet", "document.querySelector('#voyage') && document.querySelectorAll('.navFleetRows [data-wing]').length===1 && !document.querySelector('.navFleetRows [data-wing=\"4\"]')");
                await Key(web,"KeyN");
                await WaitFor(web,"#shipNotebook");
                await Check(web,"handwritten note survives restart","document.getElementById('shipNotebook').value.includes('W A S D  <麦子>')&&document.getElementById('shipNotebook').value.includes('船头 ')");
                await Click(web,"nav:close");
                await Click(web, "nav:map");
                await Check(web, "reopened map", "document.querySelectorAll('.navPorts>button').length===1 && document.querySelector('.mapPanel [data-act=\"nav:letter\"]')?.textContent.includes('航次日志') && !document.querySelector('.navPorts').innerText.includes('赤炉港')");
                await Snapshot(web,"first-coast");
                await Click(web, "nav:lights");
                await Check(web, "one local light lead and seven uncharted tales",
                    "(()=>{const hints=document.querySelectorAll('button.unseenLamp'),other=document.querySelectorAll('aside.unseenLamp>div');"+
                    "return hints.length===1&&hints[0].dataset.act==='nav:lightHint:0'&&other.length===7&&"+
                    "new Set([...other].map(el=>el.innerText.trim()).filter(Boolean)).size===7&&"+
                    "!document.querySelector('.filedLamp,aside.unseenLamp [data-act],aside.unseenLamp button')})()");
                await Snapshot(web,"lamp-book");
                await Click(web, "nav:lights");
                await StartBattle(web, files, resize);
                return;
            }
            await ChooseHull(web,resize);
            string legacy=Path.Combine(Program.Base,"QA","old19.json");
            if(!File.Exists(legacy)||!files.Write("slot.0",File.ReadAllText(legacy)))throw new Exception("缺少旧故事自检样本");
            web.Reload();
            await WaitFor(web,"[data-act=\"load:0\"]");
            await Click(web, "load:0");
            await WaitFor(web, "#voyage .woodwheel");
            await Task.Delay(420);
            await Check(web, "sailing", "document.querySelectorAll('.navFleetRows [data-wing]').length===1 && !document.querySelector('.navFleetRows [data-wing=\"4\"]')");
            await Check(web, "helm fittings", "getComputedStyle(document.querySelector('.woodwheel')).backgroundImage.includes('brass-wheel.svg') && getComputedStyle(document.querySelector('.navFleet'),'::before').borderImageSource.includes('brass-frame.svg') && getComputedStyle(document.querySelector('.navFleet'),'::after').backgroundImage.includes('brass-wave.svg') && document.querySelectorAll('.pedestal .socket').length===8 && !!document.querySelector('.pedestal .windRose')");
            await WaitFor(web,"#firstSail[data-step=letter]:not([hidden])");
            await Check(web,"companion & spotlight","document.querySelector('#firstSail').innerText.includes('老许')&&getComputedStyle(document.querySelector('#firstSail .mateFace')).backgroundImage.includes('xiaoman.png')");
            await Check(web,"real control cutout","(()=>{const b=document.querySelector('#navHeading.firstTarget'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()");
            await Key(web,"KeyZ");
            await Check(web,"first action protected","window.brasswakeClosing() && document.querySelector('#firstSail[data-step=letter]')");
            if(!files.Read("slot.0",false).Contains("\"anchor\":\"down\""))throw new Exception("首航引导可以误起锚");
            await Check(web, "sail grip", "document.querySelector('.giveWay').textContent.includes('展帆') && document.querySelector('.easeOff').textContent.includes('收帆')");
            await Check(web, "start resource probe", "(window.probeAssets='loading',Promise.all([fetch('assets/nautical-v1.wav').then(r=>r.arrayBuffer()).then(data=>new OfflineAudioContext(1,1,44100).decodeAudioData(data)).then(b=>b.duration>10&&b.numberOfChannels===1), (async()=>{const i=new Image();i.src='assets/xiaoman.png';await i.decode();return i.naturalWidth===1536&&i.naturalHeight===1024})()]).then(ok=>window.probeAssets=ok.every(Boolean)).catch(()=>window.probeAssets=false),true)");
            await WaitForCondition(web, "local asset loading", "window.probeAssets!=='loading'");
            await Check(web, "local audio and portraits", "window.probeAssets===true");
            await Check(web,"local J2000 catalogue","performance.getEntriesByType('resource').some(e=>e.name.endsWith('/assets/night-sky.json'))");
            await Check(web, "course dial", "document.querySelector('.bowPointer') && document.querySelector('.windPointer') && document.querySelector('#navHeading').textContent.includes('°') && document.querySelector('#navWind').textContent.includes('风往')");
            await Snapshot(web, "window");
            await Click(web, "journey:tasks");
            await Snapshot(web, "first-tasks");
            await Click(web, "journey:book");
            await WaitFor(web, ".mateBook");
            await Snapshot(web, "xiaoman");
            await Click(web, "journey:coast");
            await Check(web,"local knowledge only","document.querySelector('.shorePages')?.innerText.includes('鲸湾') && !document.querySelector('.shorePages')?.innerText.includes('东豁')");
            await Snapshot(web, "coast-book");
            await Click(web, "journey:chat");
            await Click(web, "journey:ask:chat");
            await Click(web, "journey:ask:peek");
            await Check(web, "friend", "document.querySelector('#modal .mateTalk p').dataset.voiceKey==='mate-peek'");
            await Click(web, "journey:book");
            await Check(web, "steps behind notebook", "document.querySelectorAll('.routeSteps>li').length===5");
            await Click(web, "back");
            await Check(web, "record mount", "(window.mountBox=Array.from(document.querySelectorAll('.pedestal .socket'),el=>[el,el.getBoundingClientRect().left,el.getBoundingClientRect().top]),window.mountBox.length===8)");
            await Click(web, "nav:view");
            await Check(web, "wheelhouse", "document.querySelector('#voyage').dataset.mode==='pilot'");
            await Task.Delay(850);
            await Snapshot(web, "wheelhouse");
            await Desk(web);
            await Click(web, "nav:view");
            await Check(web, "bow", "document.querySelector('#voyage').dataset.mode==='bow'");
            await Task.Delay(740);
            await Click(web, "nav:bearing");
            await Task.Delay(540);
            await Snapshot(web, "bow");
            await Check(web,"fisherman report, no known cargo","!document.getElementById('nearLens').hidden && document.getElementById('nearLens').innerText.includes('离岸')&&document.getElementById('nearLens').innerText.includes('回正') && !document.querySelector('[data-act=\"nav:contact:c0\"]') && !document.querySelector('[data-act=\"nav:guide\"]')");
            await Click(web, "nav:bearing");
            await Click(web, "nav:sight");
            await TakeReading(web,false);
            await DrawFix(web);
            await WaitFor(web, ".glassBoard.receipt");
            await Check(web, "measured at sea", "document.querySelector('.glassBoard.receipt').innerText.includes('船位')");
            await Check(web, "drawn course and first log", "document.getElementById('glassCourse').textContent.includes('114°')&&document.querySelector('.glassPractice').textContent.includes('1 / 3')");
            await Click(web,"nav:trimGlass:down");
            await Click(web, "nav:adoptGlass");
            await Check(web,"keep an uncorrected bearing on the desk","!!document.querySelector('#glassCourse')");
            await Click(web,"nav:trimGlass:up");
            await Snapshot(web, "sight-slip");
            await Click(web, "nav:adoptGlass");
            await Click(web, "nav:view");
            await Task.Delay(900);
            await Check(web, "helm unchanged", "(()=>{const r=window.mountBox;return r&&r.every(([el,x,y])=>el.isConnected && Math.hypot(x-el.getBoundingClientRect().left,y-el.getBoundingClientRect().top)<1)})()");
            await TryWind(web);
            await Click(web, "nav:mentor:do-anchor");
            await SailUntil(web, "#firstSail[data-step=sail]:not([hidden]) [data-act=\"nav:mentor:do-ahead\"]");
            await WaitForCondition(web, "chain clear","document.querySelector('#firstSail footer')?.textContent.includes('W')",true);
            await Check(web, "no dimming while under way", "!document.querySelector('#lessonLight.shade')");
            await Snapshot(web,"first-canvas");
            await Click(web, "nav:ahead");
            await WaitForCondition(web, "weigh anchor", "Number(document.getElementById('knots').textContent)>0.2", true);
            await Check(web, "motion", "Number(document.getElementById('knots').textContent)>0");
            await Check(web, "speed dial", "parseFloat(document.querySelector('.logSpeed').style.getPropertyValue('--trace'))>0 && parseFloat(document.querySelector('.logSpeed').style.getPropertyValue('--pointer'))>-120");
            await TurnModel(web,"free orbit underway");
            await Task.Delay(490);
            await Snapshot(web,"underway-quarter");
            foreach(var mode in new[]{"pilot","bow","pilot","chart"}){
                await Check(web,"wheel to "+mode,
                    "(()=>{const canvas=document.getElementById('water'),q=document.getElementById('voyage');"+
                    "const deltaY=q.dataset.mode==='bow'||'"+mode+"'==='chart'?120:-120;"+
                    "if(q.dataset.mode==='"+mode+"')return false;for(let i=0;i<14&&q.dataset.mode!=='"+mode+"';i++)"+
                    "canvas.dispatchEvent(new WheelEvent('wheel',{deltaY,bubbles:true,cancelable:true}));"+
                    "return q.dataset.mode==='"+mode+"'})()");
                await Task.Delay(840);
                if(mode=="bow")await Snapshot(web,"wheel-bow");
            }
            await Check(web,"save", "window.brasswakeClosing()");
            if (!System.Text.RegularExpressions.Regex.IsMatch(files.Read("slot.0",false),"\"hold\":0\\.41"))throw new Exception("转动镜头改变了保向");
            var raw = files.Read("slot.0", false);
            if (raw.Length < 500 || !raw.Contains("\"underway\":true")) throw new Exception("没有持久化航行数据");
            await Click(web, "menu");
            await Click(web, "mainMenu");
            await Click(web, "load:0");
            await Check(web, "reload", "document.getElementById('voyage')");
            await Click(web, "menu");
            await Click(web, "mainMenu");
            if (!files.Write("slot.0", "broken")) throw new Exception("测试存档不可写");
            await Click(web, "load:0");
            await Check(web, "restore", "document.getElementById('voyage') && window.brasswakeClosing()");
            await Click(web, "nav:map");
            await Check(web, "visible berths and first clue", "document.querySelectorAll('.navPorts>button').length===1 && document.querySelector('.mapPanel [data-act=\"nav:letter\"]')?.textContent.includes('航次日志') && document.querySelector('.navPorts').innerText.includes('白鲸湾')");
        }
    }
}
