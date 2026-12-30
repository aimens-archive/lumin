using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class Editor : Form {
    readonly WebView2 view = new WebView2();
    readonly bool test;
    const string Host = "studio.lumin.invalid";
    const string Home = "https://" + Host + "/index.html";
    FormBorderStyle border;
    FormWindowState previous;
    bool full;

    [STAThread]
    static int Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Editor(Array.IndexOf(args, "--smoke") >= 0));
        return Environment.ExitCode;
    }

    Editor(bool smoke) {
        test = smoke;
        if (test) Environment.ExitCode = 1;
        Text = "Lumin  •  Photo Studio";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(16,17,18);
        MinimumSize = new Size(780,540);
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        Shown += async (_, e) => {
            try { await Start(); } catch (Exception err) { Fail(err.Message); }
        };
    }
    void Fail(string message) {
        if (test) File.WriteAllText("smoke-error.txt", message);
        else MessageBox.Show(this, message, "Lumin", MessageBoxButtons.OK, MessageBoxIcon.Error);
        Close();
    }
    async Task Start() {
        var dir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Studio");
        if (!File.Exists(Path.Combine(dir,"index.html")))
            throw new IOException("Extract the whole ZIP before opening Lumin.exe. Keep the Studio folder beside it.");
        var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Lumin", test ? "TestProfile" : "Profile");
        Directory.CreateDirectory(profile);
        CoreWebView2Environment env;
        try { env = await CoreWebView2Environment.CreateAsync(null, profile); }
        catch (WebView2RuntimeNotFoundException) {
            throw new IOException("Install Microsoft Edge WebView2 Runtime from https://developer.microsoft.com/microsoft-edge/webview2/ and reopen Lumin.");
        }
        await view.EnsureCoreWebView2Async(env);
        var core = view.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping(Host, dir, CoreWebView2HostResourceAccessKind.DenyCors);
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsWebMessageEnabled = false;
        core.NavigationStarting += (_, e) => {
            if (!e.Uri.StartsWith("https://" + Host + "/", StringComparison.OrdinalIgnoreCase))
                e.Cancel = true;
        };
        core.NewWindowRequested += (_, e) => {
            e.Handled = true;
            if (e.IsUserInitiated && Uri.TryCreate(e.Uri, UriKind.Absolute, out var url) && url.Scheme == "https" && url.Host != Host)
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(url.AbsoluteUri){UseShellExecute=true});
        };
        core.DownloadStarting += (_, e) => {
            var deferral = e.GetDeferral();
            BeginInvoke(new Action(() => {
                try {
                    var name = Path.GetFileName(e.ResultFilePath);
                    var ext = Path.GetExtension(name).TrimStart('.');
                    using (var picker = new SaveFileDialog { Title="Export from Lumin", FileName=name,
                        Filter="Exported file|*." + ext + "|All files|*.*", DefaultExt=ext, OverwritePrompt=true }) {
                        if (picker.ShowDialog(this) == DialogResult.OK) {
                            e.ResultFilePath = picker.FileName;
                            e.Handled = true;
                            var download = e.DownloadOperation;
                            download.StateChanged += (sender, change) => {
                                if (download.State == CoreWebView2DownloadState.Interrupted && !IsDisposed)
                                    BeginInvoke(new Action(() => MessageBox.Show(this, "Export interrupted. " + download.InterruptReason, "Lumin")));
                            };
                        } else e.Cancel = true;
                    }
                } catch (Exception ex) { e.Cancel=true; MessageBox.Show(this, ex.Message, "Export"); }
                finally { deferral.Complete(); }
            }));
        };
        await core.AddScriptToExecuteOnDocumentCreatedAsync(@"document.addEventListener('keydown', e=>{
            if (e.repeat || !e.ctrlKey || e.altKey || e.shiftKey) return;
            const button = {KeyO:'upload',KeyS:'save',KeyJ:'projects'}[e.code];
            if (!button) return;
            e.preventDefault();
            if(!document.querySelector('dialog[open],body.placing,#stage.working'))
                document.getElementById(button)?.click();
        },true)");
        view.KeyDown += (_, e) => {
            if (e.KeyCode == Keys.F11 || (full && e.KeyCode == Keys.Escape)) {
                e.Handled = true; BeginInvoke(new Action(ToggleFull));
            }
        };
        core.Navigate(Home);
        if (!test) return;
        for (int i=0; i<120; i++) {
            await Task.Delay(500);
            if (await core.ExecuteScriptAsync("location.hostname==='studio.lumin.invalid' && typeof picks!=='undefined' && picks.length===5 && filmChoices().length===96 && !!painter && !!analyzer && !!document.querySelector('#localPanel')") == "true") {
                Environment.ExitCode = 0; Close(); return;
            }
        }
        Fail(await core.ExecuteScriptAsync("document.body.innerText.slice(0,800)"));
    }
    void ToggleFull() {
        if (!full) {
            previous = WindowState; border = FormBorderStyle;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Maximized;
        } else {
            WindowState = FormWindowState.Normal;
            FormBorderStyle = border; WindowState = previous;
        }
        full = !full;
    }
}
