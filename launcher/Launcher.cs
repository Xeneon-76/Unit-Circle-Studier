// "Unit Circle Study.exe": runs the app in its own window, like a desktop app.
// The page is hosted with WebView2 (the browser engine built into Windows), so there is no
// Edge window, sign-in or sync prompt. Microsoft's signed WebView2 SDK DLLs are loaded from
// launcher\webview2 next to this .exe. If the WebView2 runtime is missing, it falls back to
// Edge/Chrome app mode.
// Written for the C# 5 compiler that ships with Windows (see build.ps1).
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Windows.Forms;

[assembly: AssemblyTitle("Unit Circle Study")]
[assembly: AssemblyProduct("Unit Circle Study")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Launcher
{
    const string AppName = "Unit Circle Study";

    static string DataDir
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "UnitCircleStudy"); }
    }

    [STAThread]
    static void Main()
    {
        // The WebView2 managed DLLs live in launcher\webview2
        AppDomain.CurrentDomain.AssemblyResolve += LoadSdkAssembly;

        string index = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "index.html");
        if (!File.Exists(index))
        {
            MessageBox.Show("index.html was not found next to this program.\n\nKeep \"" + AppName + ".exe\" in the unzipped folder with the rest of the files.",
                AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        string url = new Uri(index).AbsoluteUri;

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try
        {
            RunWebView(url);
        }
        catch (Exception)
        {
            // No WebView2 runtime (or it failed to start): open in a browser's app mode instead
            OpenInBrowser(url);
        }
    }

    // Kept out of Main so the WebView2 types are only resolved after AssemblyResolve is hooked up
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void RunWebView(string url)
    {
        Microsoft.Web.WebView2.Core.CoreWebView2Environment.SetLoaderDllFolderPath(LoaderDir());
        // Throws WebView2RuntimeNotFoundException if the runtime isn't installed
        Microsoft.Web.WebView2.Core.CoreWebView2Environment.GetAvailableBrowserVersionString();
        Application.Run(new AppWindow(url, Path.Combine(DataDir, "WebView2"), LoadIcon()));
    }

    static string SdkDir
    {
        get { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "launcher", "webview2"); }
    }

    static Assembly LoadSdkAssembly(object sender, ResolveEventArgs e)
    {
        string path = Path.Combine(SdkDir, new AssemblyName(e.Name).Name + ".dll");
        return File.Exists(path) ? Assembly.LoadFrom(path) : null;
    }

    /** Folder holding the native WebView2Loader.dll for this process's architecture. */
    static string LoaderDir()
    {
        string arch = (Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") ?? "AMD64").ToUpperInvariant();
        return Path.Combine(SdkDir, arch == "ARM64" ? "arm64" : arch == "X86" ? "x86" : "x64");
    }

    static Icon LoadIcon()
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("theta.ico"))
            return s != null ? new Icon(s) : null;
    }

    static void OpenInBrowser(string url)
    {
        string browser = FindBrowser();
        if (browser == null)
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            return;
        }
        string profile = Path.Combine(DataDir, "profile");
        Directory.CreateDirectory(profile);
        string args = "--app=\"" + url + "\" --user-data-dir=\"" + profile + "\""
            + " --window-size=1280,860 --no-first-run --no-default-browser-check --disable-sync --disable-features=Translate";
        Process.Start(new ProcessStartInfo(browser, args) { UseShellExecute = false });
    }

    static string FindBrowser()
    {
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] candidates = {
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
        };
        foreach (string c in candidates) if (File.Exists(c)) return c;
        return null;
    }
}

/** The app window: a WebView2 filling a normal Windows window. */
class AppWindow : Form
{
    readonly Microsoft.Web.WebView2.WinForms.WebView2 web;

    public AppWindow(string url, string userDataFolder, Icon icon)
    {
        Text = "Unit Circle Study";
        if (icon != null) Icon = icon;
        BackColor = Color.White;
        StartPosition = FormStartPosition.CenterScreen;
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        ClientSize = new Size(Math.Min(1280, area.Width * 9 / 10), Math.Min(840, area.Height * 9 / 10));
        MinimumSize = new Size(420, 480);

        web = new Microsoft.Web.WebView2.WinForms.WebView2();
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = Color.White;
        web.CreationProperties = new Microsoft.Web.WebView2.WinForms.CoreWebView2CreationProperties { UserDataFolder = userDataFolder };
        web.CoreWebView2InitializationCompleted += (s, e) =>
        {
            if (!e.IsSuccess)
            {
                MessageBox.Show("The app view could not start:\n\n" + e.InitializationException.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
                return;
            }
            var settings = web.CoreWebView2.Settings;
            settings.AreDevToolsEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false; // no F5 / Ctrl+P etc.: behaves like an app
            settings.IsPasswordAutosaveEnabled = false;
            settings.IsGeneralAutofillEnabled = false;
            // Any outside link opens in the normal browser rather than inside the app
            web.CoreWebView2.NewWindowRequested += (s2, e2) =>
            {
                e2.Handled = true;
                try { Process.Start(new ProcessStartInfo(e2.Uri) { UseShellExecute = true }); } catch (Exception) { }
            };
        };
        Controls.Add(web);
        web.Source = new Uri(url);
    }
}
