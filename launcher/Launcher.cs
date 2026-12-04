// "Unit Circle Study.exe": opens the app in its own window (no tabs or address bar),
// using Edge or Chrome's app mode with a separate profile, so it runs like a desktop app.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("Unit Circle Study")]
[assembly: System.Reflection.AssemblyProduct("Unit Circle Study")]

static class Launcher
{
    [STAThread]
    static void Main()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string index = Path.Combine(dir, "index.html");
        if (!File.Exists(index))
        {
            MessageBox.Show("index.html was not found next to this program.\n\nKeep \"Unit Circle Study.exe\" in the unzipped folder with the rest of the files.",
                "Unit Circle Study", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        string url = new Uri(index).AbsoluteUri;

        string browser = FindBrowser();
        if (browser == null)
        {
            // No Chromium browser: fall back to the default browser
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            return;
        }

        // Own profile: its own window, taskbar entry and saved settings, apart from normal browsing
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "UnitCircleStudy", "profile");
        Directory.CreateDirectory(profile);

        string args = "--app=\"" + url + "\""
            + " --user-data-dir=\"" + profile + "\""
            + " --window-size=1280,860"
            + " --no-first-run --no-default-browser-check --disable-features=Translate";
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
