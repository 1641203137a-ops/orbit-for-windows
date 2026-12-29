using System;
using System.Linq;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Orbit")]
[assembly: AssemblyProduct("Orbit")]
[assembly: AssemblyDescription("Orbit · Codex 更新助手")]
[assembly: AssemblyVersion("2.1.0.0")]

static class App {
    internal static byte[] Asset(string name) {
        using (Stream source = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using (MemoryStream output = new MemoryStream()) {
            source.CopyTo(output);
            return output.ToArray();
        }
    }

    // Only the native WebView2 loader requires a disk path. Use a separate
    // temporary profile so existing Edge, Codex and system settings stay intact.
    static readonly string Temp = Path.GetFullPath(Path.Combine(Path.GetTempPath(), "OrbitLocal-1.0.2420.47"));
    internal static readonly string Profile = Path.GetFullPath(Path.Combine(Temp, Guid.NewGuid().ToString("N")));

    static FileStream LoadSdk() {
        const string name = "WebView2Loader.dll";
        string path = Path.Combine(Temp, name);
        byte[] expected = Asset(name);
        Directory.CreateDirectory(Temp);
        if (!File.Exists(path)) {
            string staged = Path.Combine(Temp, Guid.NewGuid().ToString("N") + ".tmp");
            File.WriteAllBytes(staged, expected);
            try {File.Move(staged, path);}
            catch (IOException) {
                File.Delete(staged);
                if (!File.Exists(path)) throw;
            }
        }
        // Keep a read lock on the verified loader throughout the session.
        FileStream file = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        if (file.Length != expected.Length || !File.ReadAllBytes(path).SequenceEqual(expected)) {
            file.Dispose();
            throw new InvalidDataException("WebView2Loader.dll 校验失败");
        }
        return file;
    }

    [STAThread]
    static void Main(string[] args) {
        SelfUpdate.Child=args.Length==1 && args[0]=="--orbit-child";
        if(args.Length==0 && SelfUpdate.StartCached())return;
        if(args.Length==1 && args[0]=="--basic"){Application.EnableVisualStyles();Packages.Basic();return;}
        if(args.Length==1 && (args[0]=="--check" || args[0]=="--verify" || args[0]=="--local")){
            Environment.ExitCode=Updater.Background(args[0].Substring(2)); return;
        }
        AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e) {
            return new AssemblyName(e.Name).Name == "Microsoft.Web.WebView2.Core"
              ? Assembly.Load(Asset("Microsoft.Web.WebView2.Core.dll")) : null;
        };
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            using (LoadSdk()) Run();
        } catch (Exception ex) { Report(ex); }
        finally {
            // Only remove this run's randomly generated profile. The native
            // SDK is cached once in TEMP and reused for future launches.
            if (Path.GetDirectoryName(Profile) == Temp && Directory.Exists(Profile)) {
                try {Directory.Delete(Profile, true);} catch (IOException) {} catch (UnauthorizedAccessException) {}
            }
        }
    }

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run() {
        CoreWebView2Environment.SetLoaderDllFolderPath(Temp);
        using (var window = new Orbit()) Application.Run(window);
    }

    internal static void Report(Exception ex) {
#if PROBE
        File.AppendAllText("probe.log", ex.ToString()+"\r\n");
        Environment.ExitCode = 1;
#else
        Packages.Basic();
#endif
    }
}

sealed partial class Orbit : Form {
    const string Address = "https://orbit-local.invalid/";
    CoreWebView2Environment environment;
    CoreWebView2Controller controller;
    CoreWebView2 page;
    bool ready, closing, exited;
    int dpi = 96;
    int Pixels(int logical) {return (int)Math.Round(logical * dpi / 96.0);}
    readonly Color paper = Color.FromArgb(249, 250, 252);

    [DllImport("user32.dll")] static extern int GetDpiForWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd, int msg, IntPtr wp, IntPtr lp);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
    [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr hwnd, ref Margins margins);
    [StructLayout(LayoutKind.Sequential)] struct Margins { public int left, right, top, bottom; }
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int left, top, right, bottom; }
    [StructLayout(LayoutKind.Sequential)] struct Limits {public Point reserved, maxSize, maxPosition, minTrack, maxTrack;}

    internal Orbit() {
        Text = "Orbit";
        BackColor = paper;
        AutoScaleMode = AutoScaleMode.None;
        StartPosition = FormStartPosition.Manual;
        Icon = Icon.ExtractAssociatedIcon(SelfUpdate.Entry);
        var area = Screen.PrimaryScreen.WorkingArea;
        Location = area.Location;
        dpi = GetDpiForWindow(Handle);
        int width = Math.Min(Pixels(1136), area.Width - Pixels(24));
        int height = Math.Min(Pixels(732), area.Height - Pixels(24));
        SetMinimum(area);
        Bounds = new Rectangle(area.X + (area.Width - width)/2, area.Y + (area.Height - height)/2, width, height);
        int round = 2;
        DwmSetWindowAttribute(Handle, 33, ref round, 4);
        var shadow = new Margins {left=1, right=1, top=1, bottom=1};
        DwmExtendFrameIntoClientArea(Handle, ref shadow);
#if PROBE
        ShowInTaskbar = false; Opacity = 0;

#endif
    }

    void SetMinimum(Rectangle area) {
        MinimumSize = new Size(Math.Min(Pixels(900), area.Width - Pixels(24)), Math.Min(Pixels(610), area.Height - Pixels(24)));
    }

    protected override void OnPaint(PaintEventArgs e) {
        base.OnPaint(e);
        if (!ready) {
            using (var font = new Font("Segoe UI", 17, FontStyle.Bold)) {
                TextRenderer.DrawText(e.Graphics, "Orbit", font, ClientRectangle, Color.FromArgb(62,74,99), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
            }
        }
    }

    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hWnd);
    bool nativeBounds;
    protected override void SetBoundsCore(int x, int y, int width, int height, BoundsSpecified specified) {
        // WinForms normally adds the title bar back onto the dimensions
        // supplied by Windows when restoring. Our client already fills it.
        if (nativeBounds && specified == BoundsSpecified.All) return;
        base.SetBoundsCore(x, y, width, height, specified);
    }
    protected override void WndProc(ref Message m) {
        // Keep the standard resizable window styles, system menu, keyboard
        // shortcuts and DWM shadow, but let HTML paint the whole title bar.
        if (m.Msg == 0x0083) { // WM_NCCALCSIZE
            if (IsZoomed(m.HWnd)) {
                var r = (Rect)Marshal.PtrToStructure(m.LParam,typeof(Rect));
                var area = Screen.FromRectangle(Rectangle.FromLTRB(r.left,r.top,r.right,r.bottom)).WorkingArea;
                r.left = area.Left; r.top = area.Top; r.right = area.Right; r.bottom = area.Bottom;
                Marshal.StructureToPtr(r, m.LParam, false);
            }
            m.Result = IntPtr.Zero; return;
        }
        if (m.Msg == 0x0024) { // WM_GETMINMAXINFO
            base.WndProc(ref m);
            var s = Screen.FromHandle(m.HWnd);
            var a = s.WorkingArea;
            var limits = (Limits)Marshal.PtrToStructure(m.LParam, typeof(Limits));
            limits.maxPosition = new Point(a.X-s.Bounds.X, a.Y-s.Bounds.Y);
            limits.maxSize = new Point(a.Width, a.Height);
            Marshal.StructureToPtr(limits, m.LParam, false);
            return;
        }
        if (m.Msg == 0x02E0) { // WM_DPICHANGED
            dpi = m.WParam.ToInt32() & 65535;
            var rect = (Rect)Marshal.PtrToStructure(m.LParam, typeof(Rect));
            SetMinimum(Screen.FromPoint(new Point(rect.left, rect.top)).WorkingArea);
            Bounds = Rectangle.FromLTRB(rect.left, rect.top, rect.right, rect.bottom);
            Fit();
            return;
        }
        if (m.Msg == 0x0047) { // WM_WINDOWPOSCHANGED
            nativeBounds = true;
            try {base.WndProc(ref m);} finally {nativeBounds = false;}
            return;
        }
        base.WndProc(ref m);
    }

    protected override async void OnShown(EventArgs e) {
        base.OnShown(e);
        try {
            environment = await CoreWebView2Environment.CreateAsync(null, App.Profile, null);
            if (IsDisposed || closing) return;
            environment.BrowserProcessExited += delegate {exited = true; if (closing && !IsDisposed) Close();};
            controller = await environment.CreateCoreWebView2ControllerAsync(Handle);
            if (IsDisposed || closing) {controller.Close(); return;}
            controller.IsVisible = false;
            controller.DefaultBackgroundColor = paper;
            controller.AllowExternalDrop = false;
            controller.ShouldDetectMonitorScaleChanges = true;
            page = controller.CoreWebView2;
            CoreWebView2Settings settings = page.Settings;
            settings.IsNonClientRegionSupportEnabled = true;
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.AreDevToolsEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.IsPinchZoomEnabled = false;
            settings.IsGeneralAutofillEnabled = false;
            settings.IsPasswordAutosaveEnabled = false;
            settings.IsSwipeNavigationEnabled = false;
            settings.AreHostObjectsAllowed = false;
            page.PermissionRequested += (s, a) => a.State = CoreWebView2PermissionState.Deny;
            page.DownloadStarting += (s, a) => a.Cancel = true;
            page.NewWindowRequested += (s, a) => a.Handled = true;
            page.NavigationStarting += (s, a) => a.Cancel = a.Uri != Address;
            page.WebMessageReceived += Receive;
            page.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            page.WebResourceRequested += Serve;
            page.NavigationCompleted += Loaded;
            await page.AddScriptToExecuteOnDocumentCreatedAsync(ResizeHandles);
            if (closing || IsDisposed) return;
            Fit();
            page.Navigate(Address);
        } catch (Exception ex) {
            if (!closing && !IsDisposed) {App.Report(ex); Close();}
        }
    }

    // Serve directly from the embedded file. The reserved host never resolves
    // externally, and every other network resource is rejected locally.
    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
        if (e.Request.Uri == Address && e.ResourceContext == CoreWebView2WebResourceContext.Document) {
            e.Response = environment.CreateWebResourceResponse(
                new MemoryStream(SelfUpdate.Page(), false), 200, "OK",
                "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n"+
                "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; "+
                "img-src data: blob:; font-src data:; media-src data: blob:; base-uri 'none'; form-action 'none'");
        } else {
            e.Response = environment.CreateWebResourceResponse(null, 403, "Offline Preview", "");
        }
    }

    void Loaded(object sender, CoreWebView2NavigationCompletedEventArgs e) {
        if (closing || IsDisposed) return;
        if (!e.IsSuccess) {App.Report(new InvalidOperationException(e.WebErrorStatus.ToString())); Close(); return;}
        ready = true; Fit();
        if (ContainsFocus) controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
#if PROBE
        Test();
#endif
    }

    protected override void OnResize(EventArgs e) {base.OnResize(e); Fit();}
    protected override void OnLocationChanged(EventArgs e) {
        base.OnLocationChanged(e);
        if (controller != null && !closing) controller.NotifyParentWindowPositionChanged();
    }
    void Fit() {
        if (controller == null || closing) return;
        controller.IsVisible = ready && WindowState != FormWindowState.Minimized;
        if (WindowState == FormWindowState.Minimized || ClientSize.Width <= 0 || ClientSize.Height <= 0) return;
        controller.Bounds = ClientRectangle;
        double zoom = Math.Min(1.0, Math.Min((double)ClientSize.Width / Pixels(900), (double)ClientSize.Height / Pixels(610)));
        if (Math.Abs(controller.ZoomFactor-zoom)>0.0001) controller.ZoomFactor = zoom;
        if (ready) page.PostWebMessageAsJson(WindowState == FormWindowState.Maximized ? "{\"maximized\":true}" : "{\"maximized\":false}");
    }

    void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
        if (e.Source != Address || closing) return;
        string action;
        try {action = e.TryGetWebMessageAsString();} catch (ArgumentException) {return;}
        if (action == null) return;
        BeginInvoke((Action)(() => HandleAction(action)));
    }
    void OpenOfficial(string url) {
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(url){UseShellExecute=true}); }
        catch(Exception){MessageBox.Show("无法打开浏览器，请用手机扫描官方链接。","Orbit");}
    }
    void HandleAction(string action) {
        if (IsDisposed || closing) return;
        if(action.StartsWith("tool:",StringComparison.Ordinal)){ToolsAction(action);return;}
        if(Extra(action))return;
        switch (action) {
            case "check": case "install": Execute(action); break;
            case "chat": OpenOfficial("https://chatgpt.com/");break;
            case "gem": OpenOfficial("https://gemini.google.com/");break;
            case "lib:gpts": OpenOfficial("https://chatgpt.com/gpts"); break;
            case "lib:gems": OpenOfficial("https://gemini.google.com/gems/view"); break;
            case "lib:note": OpenOfficial("https://notebooklm.google.com/"); break;
            case "lib:slides": OpenOfficial("https://www.canva.com/create/presentations/"); break;
            case "lib:image": OpenOfficial("https://chatgpt.com/images/"); break;
            case "lib:translate": OpenOfficial("https://translate.google.com/?op=docs"); break;
            case "lib:codex": OpenOfficial("https://github.com/openai/plugins"); break;
            case "lib:claude": OpenOfficial("https://github.com/anthropics/skills"); break;
            case "lib:directory": OpenOfficial("https://www.skills.sh/"); break;
            case "lib:sheets": OpenOfficial("https://github.com/anthropics/skills/tree/main/skills/xlsx"); break;
            case "lib:scan": OpenOfficial("https://github.com/anthropics/skills/tree/main/skills/pdf"); break;
            case "lib:deck": OpenOfficial("https://github.com/anthropics/skills/tree/main/skills/pptx"); break;
            case "lib:cmb": OpenOfficial("https://www.cmbchina.com/CustomerService"); break;
            case "lib:map": OpenOfficial("https://m.cmbchina.com/"); break;
            case "lib:card": OpenOfficial("https://market.cmbchina.com/MPage/online/240708104147586/ofwf.html"); break;
            case "lib:credit": OpenOfficial("https://cc.cmbchina.com/cusservice"); break;
            case "lib:openai": OpenOfficial("https://help.openai.com/"); break;
            case "lib:one": OpenOfficial("https://support.google.com/googleone/gethelp"); break;
            case "lib:applehelp": OpenOfficial("https://support.apple.com/zh-cn/billing"); break;
            case "lib:playhelp": OpenOfficial("https://play.google.com/store/account/subscriptions"); break;
            case "lib:ali": OpenOfficial("https://www.aliyun.com/product/swas"); break;
            case "lib:tencent": OpenOfficial("https://cloud.tencent.com/product/lighthouse"); break;
            case "lib:gpu": OpenOfficial("https://www.aliyun.com/product/egs"); break;
            case "lib:spaces": OpenOfficial("https://huggingface.co/docs/hub/spaces-overview"); break;
            case "lib:az": OpenOfficial("https://learn.microsoft.com/zh-cn/azure/virtual-machines/linux/quick-create-portal"); break;
            case "lib:gce": OpenOfficial("https://docs.cloud.google.com/compute/docs/instances/create-start-instance"); break;
            case "lib:oai": OpenOfficial("https://developers.openai.com/api/docs/quickstart/"); break;
            case "lib:gai": OpenOfficial("https://ai.google.dev/gemini-api/docs/quickstart"); break;
            case "lib:ollama": OpenOfficial("https://ollama.com/download/windows"); break;
            case "lib:models": OpenOfficial("https://huggingface.co/models"); break;
            case "guide:gweb": OpenOfficial("https://chatgpt.com/pricing/"); break;
            case "guide:mweb": OpenOfficial("https://one.google.com/about/google-ai-plans/"); break;
            case "guide:gand": OpenOfficial("https://play.google.com/store/apps/details?id=com.openai.chatgpt"); break;
            case "guide:mand": OpenOfficial("https://play.google.com/store/apps/details?id=com.google.android.apps.bard"); break;
            case "guide:gios": OpenOfficial("https://apps.apple.com/app/id6448311069"); break;
            case "guide:mios": OpenOfficial("https://apps.apple.com/app/id1451784328"); break;
            case "guide:play": OpenOfficial("https://support.google.com/googleplay/answer/4646404?hl=zh-Hans"); break;
            case "guide:apple": OpenOfficial("https://support.apple.com/zh-cn/118242"); break;
            case "guide:bank": OpenOfficial("https://market.cmbchina.com/MPage/online/240708104147586/ofwf.html"); break;
            case "guide:a1": OpenOfficial("https://www.a1.hr/tourist-offer/en"); break;
            case "guide:subs": OpenOfficial("https://play.google.com/store/account/subscriptions"); break;
            case "guide:isubs": OpenOfficial("https://apps.apple.com/account/subscriptions"); break;
            case "guide:balance": OpenOfficial("https://support.apple.com/zh-cn/118245"); break;
            case "minimize": WindowState = FormWindowState.Minimized; break;
            case "maximize": WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized; break;
            case "close": Close(); break;
            case "drag": StartMove(2); break;
            default:
                int edge;
                if (action.StartsWith("edge:") && int.TryParse(action.Substring(5), out edge) && edge >=10 && edge <=17 &&
                        WindowState == FormWindowState.Normal) StartMove(edge);
                break;
        }
    }
    void StartMove(int hit) {
        if ((Control.MouseButtons & MouseButtons.Left) == 0) return;
        Point p = Cursor.Position;
        ReleaseCapture();
        PostMessage(Handle, 0x00A1, (IntPtr)hit, (IntPtr)((p.Y << 16) | (p.X & 65535)));
    }

    // WebView2 owns the client area, so forward only the outer 4px of its
    // resize gestures to the standard Windows sizing loop.
    const string ResizeHandles = @"addEventListener('DOMContentLoaded', () => {
      const border = document.createElement('div');
      border.setAttribute('aria-hidden','true');
      const handles = [
        ['0 auto 0 0',4,0,'ew'], ['0 0 0 auto',4,0,'ew'],
        ['0 0 auto 0',0,4,'ns'], ['0 auto auto 0',7,7,'nwse'],
        ['0 0 auto auto',7,7,'nesw'], ['auto 0 0 0',0,4,'ns'],
        ['auto auto 0 0',7,7,'nesw'], ['auto 0 0 auto',7,7,'nwse']
      ];
      handles.forEach(([pos,w,h,c],i)=>{
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;z-index:2147483647;-webkit-app-region:no-drag;inset:'+pos+';cursor:'+c+'-resize';
        if(w) d.style.width=w+'px'; if(h) d.style.height=h+'px';
        d.addEventListener('mousedown',e=>{if(e.button===0){e.preventDefault();window.chrome.webview.postMessage('edge:'+(10+i))}});
        border.append(d);
      });
      document.body.append(border);
      window.chrome.webview.addEventListener('message',e=>border.style.display=e.data.maximized?'none':'block');
    },{once:true});";

    protected override async void OnFormClosing(FormClosingEventArgs e) {
        if(writing && e.CloseReason==CloseReason.UserClosing && !closing){e.Cancel=true;WindowState=FormWindowState.Minimized;return;}
        base.OnFormClosing(e);
        if (closing || controller == null || exited) return;
        closing = true;
        e.Cancel = true;
        Hide();
        controller.Close();
        controller = null; page = null;
        await Task.Delay(1500);
        if (!IsDisposed) Close();
    }

#if PROBE
    protected override bool ShowWithoutActivation {get {return true;}}
    async void Test() {
        try {
            await Task.Delay(1350); await CaptureView("normal");
            WindowState = FormWindowState.Maximized; await Task.Delay(700); await CaptureView("max");
            WindowState = FormWindowState.Normal; await Task.Delay(300); Log("restore");
            Size = MinimumSize; await Task.Delay(700); await CaptureView("minimum");
        } catch (Exception ex) {App.Report(ex);} finally {Close();}
    }
    async Task CaptureView(string label) {
        Log(label);
        using (var file = File.Create("probe-" + label + ".png")) {
            await page.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, file);
        }
    }
    void Log(string tag) {
        File.AppendAllText("probe.log", String.Format("{0} window {1} client {2} view {3} title {4}, DPI {5}, zoom {6}\r\n",
            tag, Bounds, ClientSize, controller.Bounds, page.DocumentTitle, dpi, controller.ZoomFactor));
    }
#endif
}
