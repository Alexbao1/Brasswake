using System;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("烬潮")]
[assembly: AssemblyDescription("Brasswake · " + Brasswake.Program.SeaName)]
[assembly: AssemblyProduct("烬潮 · Brasswake")]
[assembly: AssemblyVersion("0.10.0.0")]
[assembly: AssemblyFileVersion("0.10.0.0")]

namespace Brasswake {
    internal static class Program {
        internal const string SeaName = "断瓷海";
        internal static readonly string Base = AppDomain.CurrentDomain.BaseDirectory;
        internal static string Data, Content, Runtime;
        internal static bool TideTest, Test, Reopen, ResumeBattle, ResumeRoster, VerifyRoster, HelmTest, CoastTest;
        internal static int Result;
        internal static void Log(string text) {
            try {
                if (Test) File.AppendAllText(Path.Combine(Data, "test.txt"), text + Environment.NewLine, Encoding.UTF8);
                else File.AppendAllText(Path.Combine(Data, "startup.log"), DateTime.Now.ToString("s") + " " + text + Environment.NewLine, Encoding.UTF8);
            } catch {}
        }
        internal static void Error(Exception e) {
            Result = 1;
            Log(e.ToString());
            if (Test) return;
            string msg = e.GetBaseException().Message;
            if (e.GetBaseException().GetType().Name == "WebView2RuntimeNotFoundException") msg = "请安装或修复 Microsoft Edge WebView2 运行时，然后重新启动游戏。";
            MessageBox.Show(msg + "\n\n请完整保留 Content、Runtime 和游戏程序。\n日志目录  " + Data,
                            "烬潮 · 无法完成操作", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        [STAThread]
        public static int Main(string[] args) {
            ResumeBattle = args.Length > 0 && args[0] == "--resume-battle";
            ResumeRoster = args.Length > 0 && args[0] == "--resume-roster";
            VerifyRoster = args.Length > 0 && args[0] == "--verify-roster";
            CoastTest = args.Length > 0 && args[0] == "--coast-test";
            TideTest = args.Length > 0 && (args[0] == "--tide-test" || args[0] == "--reopen-tide");
            Reopen = (TideTest && args[0] == "--reopen-tide") || CoastTest || VerifyRoster || ResumeRoster || ResumeBattle || (args.Length > 0 && args[0] == "--reopen-test");
            HelmTest = args.Length > 0 && args[0] == "--helm-test";
            Test = TideTest || Reopen || HelmTest || (args.Length > 0 && args[0] == "--self-test");
            Guid profile = Guid.NewGuid();
            if (Reopen && (args.Length != 2 || !Guid.TryParseExact(args[1], "N", out profile))) return 2;
            Data = Test ? Path.Combine(Base, "QA", profile.ToString("N"))
                        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Brasswake");
            if (Reopen && !File.Exists(Path.Combine(Data, "test.txt"))) return 2;
            Content = Path.Combine(Base, "Content");
            Runtime = Path.Combine(Base, "Runtime");
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            bool created;
            using (var mutex = new Mutex(true, Test ? "Brasswake.Test." + Guid.NewGuid().ToString("N") : "Local\\Brasswake.Desktop.1", out created)) {
                if (!created) {
                    MessageBox.Show("游戏已在运行，请切换到现有窗口。", "烬潮");
                    return 0;
                }
                try {
                    Directory.CreateDirectory(Data);
                    string[] required = { "Content/index.html", "Content/game/brasswake.js", "Content/game/ship-portraits.js", "Content/game/brasswake.css",
                        "Content/assets/tide.png", "Content/assets/aether.png", "Content/assets/materials.png",
                        "Content/assets/trade-goods.svg", "Content/assets/night-sky.json",
                        "Content/assets/xiaoman.png", "Content/assets/brass-helm-arm.svg", "Content/assets/nautical-v1.wav",
                        "Content/assets/officers-1.png", "Content/assets/officers-2.png", "Content/assets/officers-3.png",
                        "Content/assets/officers-4.png", "Content/assets/officers-5.png", "Content/assets/officers-6.png",
                        "Runtime/Microsoft.Web.WebView2.Core.dll", "Runtime/Microsoft.Web.WebView2.WinForms.dll",
                        "Runtime/WebView2Loader.dll", "烬潮.exe.config" };
                    foreach (string f in required)
                        if (!File.Exists(Path.Combine(Base, f))) throw new FileNotFoundException("游戏文件缺失  " + f);
                    Application.ThreadException += (s, e) => { Error(e.Exception); Application.Exit(); };
                    Run();
                } catch (Exception ex) { Error(ex); }
                finally { mutex.ReleaseMutex(); }
            }
            return Result;
        }
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void Run() {
            CoreWebView2Environment.SetLoaderDllFolderPath(Runtime);
            using (var game = new MainWindow()) Application.Run(game);
        }
    }

    internal sealed class MainWindow : Form {
        private const string VirtualHost = "brasswake.example";
        private const string Home = "https://" + VirtualHost + "/index.html";
        private readonly WebView2 game = new WebView2();
        private readonly SaveSlots saves;
        private readonly Label loading;
        private TestLoad load;
        private bool leaving, closed, ready, fullscreen;
        private FormWindowState oldState;
        private Rectangle normalBounds;

        // An off-screen form can still take focus. Keep the isolated renderer
        // out of the foreground while a player uses another application.
        protected override bool ShowWithoutActivation {
            get { return Program.Test || base.ShowWithoutActivation; }
        }
        protected override CreateParams CreateParams {
            get {
                var p = base.CreateParams;
                const int WS_EX_NOACTIVATE = 0x08000000;
                if (Program.Test) p.ExStyle |= WS_EX_NOACTIVATE;
                return p;
            }
        }

        public MainWindow() {
            Text = "烬潮  ·  BRASSWAKE";
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.FromArgb(5, 19, 33);
            MinimumSize = new Size(960, 600);
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            var area = Screen.PrimaryScreen.WorkingArea;
            ClientSize = new Size(Math.Min(1600, area.Width - 75), Math.Min(990, area.Height - 96));
            if (Program.Test) {
                StartPosition = FormStartPosition.Manual;
                Location = new Point(-12000, -16000);
                ClientSize = Program.HelmTest ? new Size(1280, 720) : new Size(1440, 900);
                ShowInTaskbar = false;
            } else WindowState = FormWindowState.Maximized;
            game.Dock = DockStyle.Fill;
            game.DefaultBackgroundColor = BackColor;
            loading = new Label { Text = "烬 潮\n\n" + Program.SeaName + "  ·  正在启航", ForeColor = Color.Wheat,
                TextAlign = ContentAlignment.MiddleCenter, Font = new Font("Microsoft YaHei", 19),
                Dock = DockStyle.Fill, BackColor = BackColor };
            Controls.Add(game);
            Controls.Add(loading);
            loading.BringToFront();
            saves = new SaveSlots(Path.Combine(Program.Data, "Saves"));
            Shown += Start;
            FormClosing += Finish;
            if (!Program.Test) Activated += (s,e) => { if (ready) game.Focus(); };
        }
        private async void Start(object sender, EventArgs args) {
            try {
                if (Program.Test) load = new TestLoad();
                var browser = Directory.Exists(Path.Combine(Program.Runtime, "WebView2Fixed")) ?
                    Path.Combine(Program.Runtime, "WebView2Fixed") : null;
                var env = await CoreWebView2Environment.CreateAsync(browser, Path.Combine(Program.Data, "Renderer"));
                if (load != null) load.Renderer = env;
                await game.EnsureCoreWebView2Async(env);
                var web = game.CoreWebView2;
                if (Program.Test) web.IsMuted = true;
                var options = web.Settings;
                options.AreDevToolsEnabled = false;
                options.AreDefaultContextMenusEnabled = false;
                options.AreBrowserAcceleratorKeysEnabled = false;
                options.IsStatusBarEnabled = false;
                options.IsZoomControlEnabled = false;
                options.IsPinchZoomEnabled = false;
                options.IsSwipeNavigationEnabled = false;
                options.IsBuiltInErrorPageEnabled = false;
                options.IsPasswordAutosaveEnabled = false;
                options.IsGeneralAutofillEnabled = false;
                web.SetVirtualHostNameToFolderMapping(VirtualHost, Program.Content, CoreWebView2HostResourceAccessKind.DenyCors);
                web.NavigationStarting += (s,e) => { e.Cancel = !String.Equals(e.Uri, Home, StringComparison.OrdinalIgnoreCase); };
                web.FrameNavigationStarting += (s,e) => { e.Cancel = true; };
                web.NewWindowRequested += (s,e) => { e.Handled = true; };
                web.PermissionRequested += (s,e) => { e.State = CoreWebView2PermissionState.Deny; };
                web.ContainsFullScreenElementChanged += (s,e) => SetFullscreen(web.ContainsFullScreenElement);
                web.AddHostObjectToScript("brasswake", saves);
                web.WebMessageReceived += Message;
                web.ProcessFailed += (s,e) => {
                    if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                        e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                        Fail(new Exception("图形进程已退出，请重启游戏以恢复最近的航海档案。"));
                };
                web.NavigationCompleted += Loaded;
                web.Navigate(Home);
            } catch (Exception e) { Fail(e); }
        }
        private async void Loaded(object sender, CoreWebView2NavigationCompletedEventArgs e) {
            try {
                if (closed) return;
                if (!e.IsSuccess) throw new Exception("无法读取游戏内容  " + e.WebErrorStatus);
                if (await game.ExecuteScriptAsync("Boolean(document.querySelector('#load[hidden]') && window.brasswakeClosing)") != "true")
                    throw new Exception("游戏启动未完成，请检查游戏内容和图形驱动。");
                // A diagnostic scene reloads the same view with a different isolated slot.
                // The original runner owns the sequence through the last scene.
                if (Program.Test && ready) return;
                loading.Visible = false; ready = true;
                if (!Program.Test) game.Focus();
                if (Program.Test) {
                    Program.Log("Background test without focus = " + (ActiveForm != this && !ContainsFocus));
                    load.Mark("home");
                    try {
                        await SelfTest.Run(game.CoreWebView2, saves,
                            (width, height) => ClientSize = new Size(width, height));
                    } finally {
                        if (load != null) { load.Dispose(); load = null; }
                    }
                    Program.Log("PASS");
                    closed = true;
                    Close();
                }
            } catch (Exception err) { Fail(err); }
        }
        private void SetFullscreen(bool active) {
            if (active == fullscreen) return;
            if (active) {
                oldState = WindowState;
                var screen = Screen.FromControl(this);
                WindowState = FormWindowState.Normal;
                normalBounds = Bounds;
                FormBorderStyle = FormBorderStyle.None;
                Bounds = screen.Bounds;
            } else {
                FormBorderStyle = FormBorderStyle.Sizable;
                Bounds = normalBounds;
                WindowState = oldState;
            }
            fullscreen = active;
        }
        private void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
            if (!String.Equals(e.Source, Home, StringComparison.OrdinalIgnoreCase)) return;
            string cmd = e.TryGetWebMessageAsString();
            if (cmd == "quit") BeginInvoke((Action)Close);
            else if (cmd.StartsWith("export:") && cmd.Length <= 6000007) BeginInvoke((Action)(() => {
                using (var dialog = new SaveFileDialog {
                    FileName = "Brasswake-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".json",
                    Filter = "烬潮航海档案 (*.json)|*.json", Title = "导出航海档案",
                    DefaultExt = "json", AddExtension = true, OverwritePrompt = true
                }) {
                    if (dialog.ShowDialog(this) == DialogResult.OK) {
                        try { File.WriteAllText(dialog.FileName, cmd.Substring(7), new UTF8Encoding(false)); }
                        catch (Exception error) { Program.Error(error); }
                    }
                }
            }));
        }
        private void Fail(Exception e) {
            if (closed) return;
            closed = true;
            if (load != null) { load.Dispose(); load = null; }
            Program.Error(e);
            Close();
        }
        private async void Finish(object sender, FormClosingEventArgs e) {
            if (closed || !ready || Program.Test) return;
            e.Cancel = true;
            if (leaving) return;
            leaving = true;
            bool saved = false;
            try {
                var task = game.ExecuteScriptAsync("window.brasswakeClosing()");
                if (await Task.WhenAny(task, Task.Delay(3500)) == task) saved = await task == "true";
            } catch (Exception err) { Program.Log(err.ToString()); }
            if (!saved && MessageBox.Show(this, "无法保存最新进度。仍然退出游戏吗？", "烬潮", MessageBoxButtons.YesNo,
                    MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) { leaving = false; return; }
            closed = true;
            BeginInvoke((Action)Close);
        }
    }
}
