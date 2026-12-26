// LifeOS — Ventana nativa de Windows con WebView2.
// Recibe --url <direccion> y --data <carpeta de datos de WebView2>.
// Si WebView2 no está disponible, termina con código 3 (el lanzador abre el navegador).
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace LifeOS
{
    internal sealed class MainForm : Form
    {
        private readonly string _url;
        private readonly string _userDataFolder;
        private readonly WebView2 _web;
        private volatile bool _serverWasUp;
        private volatile bool _closing;
        private int _failCount;

        public MainForm(string url, string userDataFolder)
        {
            _url = url;
            _userDataFolder = userDataFolder;

            Text = "LifeOS";
            BackColor = Color.White;
            StartPosition = FormStartPosition.CenterScreen;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            // La ventana es consciente del DPI: el área de trabajo y los tamaños van en píxeles reales.
            Rectangle area = Screen.PrimaryScreen.WorkingArea;
            int w = Math.Min(1480, Math.Max(1024, area.Width - 80));
            int h = Math.Min(980, Math.Max(640, area.Height - 80));
            ClientSize = new Size(w, h);
            MinimumSize = new Size(960, 640);

            _web = new WebView2();
            _web.Dock = DockStyle.Fill;
            _web.DefaultBackgroundColor = Color.White;
            Controls.Add(_web);

            Shown += OnShown;
            FormClosing += OnFormClosing;
        }

        private async void OnShown(object sender, EventArgs e)
        {
            try
            {
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, _userDataFolder);
                await _web.EnsureCoreWebView2Async(env);
            }
            catch (Exception)
            {
                // Sin runtime WebView2 o sin carpeta escribible: el lanzador usa el navegador.
                Environment.Exit(3);
                return;
            }

            CoreWebView2 core = _web.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            // Los atajos de LifeOS (Ctrl+K, Ctrl+B, Ctrl+Shift+…) son para la página, no del navegador.
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.NewWindowRequested += OnNewWindowRequested;
            core.Navigate(_url);
            StartHealthWatch();
        }

        private void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            // Los enlaces que piden ventana nueva se abren en el navegador del sistema.
            e.Handled = true;
            try { Process.Start(e.Uri); } catch { }
        }

        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            _closing = true;
            try { _web.Dispose(); } catch { }
        }

        // Cierra la ventana cuando el servidor local se apaga (botón «Salir de LifeOS»).
        private void StartHealthWatch()
        {
            Thread t = new Thread(delegate()
            {
                while (!_closing)
                {
                    Thread.Sleep(1500);
                    bool up = Probe(_url + "/api/health");
                    if (_closing) break;
                    if (up)
                    {
                        _serverWasUp = true;
                        _failCount = 0;
                    }
                    else if (_serverWasUp)
                    {
                        _failCount++;
                        if (_failCount >= 2)
                        {
                            try { if (IsHandleCreated) BeginInvoke((Action)Close); } catch { }
                            break;
                        }
                    }
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        private static bool Probe(string address)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(address);
                req.Timeout = 1500;
                req.Method = "GET";
                req.Proxy = null;
                using (HttpWebResponse res = (HttpWebResponse)req.GetResponse())
                {
                    return (int)res.StatusCode == 200;
                }
            }
            catch
            {
                return false;
            }
        }
    }

    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        // Sin esto, Windows estira la ventana en pantallas al 125 %, 150 %… y todo se ve borroso.
        private static void EnableDpiAwareness()
        {
            try
            {
                // PER_MONITOR_AWARE_V2 = -4
                if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
            }
            catch { }
            try { SetProcessDPIAware(); } catch { }
        }

        [STAThread]
        private static int Main(string[] args)
        {
            EnableDpiAwareness();
            string url = "http://127.0.0.1:8787";
            string data = Path.Combine(Path.GetDirectoryName(Application.ExecutablePath), "webview2");
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i] == "--url" && i + 1 < args.Length) url = args[i + 1];
                else if (args[i] == "--data" && i + 1 < args.Length) data = args[i + 1];
            }
            try { Directory.CreateDirectory(data); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm(url, data));
            return 0;
        }
    }
}
