using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using Microsoft.Web.WebView2.Core;

namespace Brasswake {
    // Only the isolated QA profile and its host. Do not enumerate, reprioritize
    // or close other desktop applications (including the player's own game).
    internal sealed class TestLoad : IDisposable {
        readonly Stopwatch clock = Stopwatch.StartNew();
        readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer { Interval = 500 };
        readonly Dictionary<int, double> lastCpu = new Dictionary<int, double>();
        readonly int host;
        internal CoreWebView2Environment Renderer;
        long lastMs, peakMemory;
        double peakCpu;
        int samples;
        bool available = true;

        internal TestLoad() {
            using (var p = Process.GetCurrentProcess()) host = p.Id;
            timer.Tick += (s, e) => Sample();
            Sample();
            timer.Start();
        }

        void Read(int id, ref long memory, ref double cpu) {
            try {
                using (var p = Process.GetProcessById(id)) {
                    double prior, ms = p.TotalProcessorTime.TotalMilliseconds;
                    if (lastCpu.TryGetValue(id, out prior)) cpu += Math.Max(0, ms - prior);
                    lastCpu[id] = ms;
                    memory += p.PrivateMemorySize64;
                }
            } catch (ArgumentException) {} // Renderer process already exited.
              catch (InvalidOperationException) {}
              catch (System.ComponentModel.Win32Exception) {}
        }

        void Sample() {
            long now = clock.ElapsedMilliseconds, memory = 0;
            double cpu = 0;
            Read(host, ref memory, ref cpu);
            if (Renderer != null && available) {
                try {
                    foreach (var p in Renderer.GetProcessInfos()) {
                        int id = (int)p.ProcessId;
                        if (id > 0 && id != host) Read(id, ref memory, ref cpu);
                    }
                } catch (Exception) {
                    // Metering is optional on older WebView2 installations.
                    available = false;
                }
            }
            peakMemory = Math.Max(peakMemory, memory);
            if (now > lastMs + 200) {
                peakCpu = Math.Max(peakCpu, 100.0 * cpu / (now - lastMs) / Environment.ProcessorCount);
                samples++;
            }
            lastMs = now;
        }

        internal void Mark(string stage) {
            Program.Log("QA at " + clock.ElapsedMilliseconds + " ms: " + stage);
        }

        public void Dispose() {
            timer.Stop();
            timer.Dispose();
            Sample();
            Program.Log(String.Format(CultureInfo.InvariantCulture,
                "QA sample scope={0} elapsedMs={1} intervals={2} peakPrivateMiB={3:F1} peakCpuPct={4:F1}",
                available && Renderer != null ? "host+renderer" : "incomplete",
                clock.ElapsedMilliseconds, samples, peakMemory / 1048576.0, peakCpu));
        }
    }
}
