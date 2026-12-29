// Compiled only in an isolated -Study P -Trace test copy, never in Build.ps1.
// The embedded renderer emits timeline categories into its own QA folder.
// No debugging port, screenshots, network events or external process hooks.
using System;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace Brasswake {
    internal sealed class BattleTrace : IDisposable {
        readonly CoreWebView2 web;
        readonly StreamWriter output;
        readonly CoreWebView2DevToolsProtocolEventReceiver data, complete;
        readonly TaskCompletionSource<bool> done = new TaskCompletionSource<bool>();
        internal BattleTrace(CoreWebView2 control) {
            web = control;
            output = new StreamWriter(Path.Combine(Program.Data, "battle-events.ndjson"), false, new UTF8Encoding(false));
            data = web.GetDevToolsProtocolEventReceiver("Tracing.dataCollected");
            complete = web.GetDevToolsProtocolEventReceiver("Tracing.tracingComplete");
            data.DevToolsProtocolEventReceived += Collect;
            complete.DevToolsProtocolEventReceived += Finish;
        }
        void Collect(object source, CoreWebView2DevToolsProtocolEventReceivedEventArgs e) {
            output.WriteLine(e.ParameterObjectAsJson);
        }
        void Finish(object source, CoreWebView2DevToolsProtocolEventReceivedEventArgs e) {
            done.TrySetResult(true);
        }
        internal Task Start() {
            return web.CallDevToolsProtocolMethodAsync("Tracing.start",
                "{\"categories\":\"-*,toplevel,cc,gpu,v8,devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.frame\","+
                "\"options\":\"record-until-full\",\"transferMode\":\"ReportEvents\"}");
        }
        internal async Task End() {
            await web.CallDevToolsProtocolMethodAsync("Tracing.end", "{}");
            if (await Task.WhenAny(done.Task, Task.Delay(15000)) != done.Task)
                throw new Exception("隔离战斗渲染记录超时");
            Dispose();
        }
        public void Dispose() {
            data.DevToolsProtocolEventReceived -= Collect;
            complete.DevToolsProtocolEventReceived -= Finish;
            output.Dispose();
        }
    }
}
