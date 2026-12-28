// Robot Studio for Windows. Part of Yathin Looops, made by Yathin Pedamallu (a 10-year-old).
//
// Opens https://yathinlooops.pages.dev/yathinai/robot/studio/ as its own app window in Microsoft Edge
// (always part of Windows 10/11) or Google Chrome, using the browser's "app" mode with its own profile in
// %LOCALAPPDATA%\RobotStudio\browser. That's on purpose: USB (Web Serial) and Bluetooth (Web Bluetooth)
// need the browser's own device picker, which Edge and Chrome show (a WebView2 window would have to build its own).
// No installer and no admin:
//   first run   copies itself to %LOCALAPPDATA%\RobotStudio\RobotStudio.exe and adds Start menu + desktop
//               shortcuts (once; delete one and it stays deleted)
//   updates     nothing to update: the window always opens the live Robot Studio
//   no Edge/Chrome   opens Robot Studio in the normal browser and says USB/Bluetooth need Edge or Chrome
//
// Options (mostly for the CI test):
//   --data-dir <dir>      instead of %LOCALAPPDATA%\RobotStudio
//   --url <url>           page to open (default the live Robot Studio)
//   --browser <edge|chrome|path>   use this browser
//   --no-install          run from where it is (no copy, no relaunch)
//   --no-shortcuts        don't add shortcuts
//   --debug-port <n>      let the CI test talk to the window (remote debugging on 127.0.0.1:n)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Windows.Forms;
using Microsoft.Win32;

namespace RobotStudio
{
    public class Options
    {
        public string DataDir, Url = "https://yathinlooops.pages.dev/yathinai/robot/studio/?app=win", Browser;
        public bool NoInstall, NoShortcuts;
        public int DebugPort;
        public List<string> Raw = new List<string>();

        public static Options Parse(string[] args)
        {
            var o = new Options();
            o.Raw.AddRange(args);
            for (int i = 0; i < args.Length; i++)
            {
                string Next() => i + 1 < args.Length ? args[++i] : "";
                switch (args[i].ToLowerInvariant())
                {
                    case "--data-dir": o.DataDir = Next(); break;
                    case "--url": o.Url = Next(); break;
                    case "--browser": o.Browser = Next(); break;
                    case "--no-install": o.NoInstall = true; break;
                    case "--no-shortcuts": o.NoShortcuts = true; break;
                    case "--debug-port": int.TryParse(Next(), out o.DebugPort); break;
                }
            }
            if (string.IsNullOrEmpty(o.DataDir))
                o.DataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RobotStudio");
            o.DataDir = Path.GetFullPath(o.DataDir);
            return o;
        }

        public string InstalledExe => Path.Combine(DataDir, "RobotStudio.exe");

        public static string Quote(IEnumerable<string> args) =>
            string.Join(" ", args.Select(a => a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0 ? a : "\"" + a.Replace("\"", "\\\"") + "\""));
    }

    static class Log
    {
        static string file;
        public static void Init(string dir) { Directory.CreateDirectory(dir); file = Path.Combine(dir, "app.log"); try { if (File.Exists(file) && new FileInfo(file).Length > 256 * 1024) File.Delete(file); } catch { } }
        public static void W(string s)
        {
            string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff") + " [" + Process.GetCurrentProcess().Id + "] " + s;
            try { File.AppendAllText(file, line + Environment.NewLine); } catch { }
        }
    }

    static class Program
    {
        static Options Opt;
        static string ExePath;

        [STAThread]
        static int Main(string[] args)
        {
            Opt = Options.Parse(args);
            Log.Init(Opt.DataDir);
            ExePath = Assembly.GetExecutingAssembly().Location;
            Log.W($"start build {BuildInfo.Build} exe {ExePath} args {Options.Quote(args)}");
            Application.EnableVisualStyles();
            try { return Run(); }
            catch (Exception e)
            {
                Log.W("crash: " + e);
                MessageBox.Show("Robot Studio couldn't start. Please open it again.", "Robot Studio", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 1;
            }
        }

        static int Run()
        {
            // 1) First run from Downloads (or anywhere else): copy into %LOCALAPPDATA%\RobotStudio and open from there.
            bool installed = SamePath(ExePath, Opt.InstalledExe);
            if (!installed && !Opt.NoInstall)
            {
                if (Install())
                {
                    Log.W("handing over to " + Opt.InstalledExe);
                    Process.Start(new ProcessStartInfo(Opt.InstalledExe, Options.Quote(Opt.Raw)) { UseShellExecute = true, WorkingDirectory = Opt.DataDir });
                    return 0;
                }
                Log.W("install copy failed; running from here");
            }
            if (!Opt.NoShortcuts && (installed || Opt.NoInstall)) EnsureShortcutsOnce(installed ? Opt.InstalledExe : ExePath);

            // 2) Open Robot Studio as an app window in Edge or Chrome.
            string browser = FindBrowser(Opt.Browser);
            if (browser == null)
            {
                Log.W("no Edge or Chrome found; opening the normal browser");
                try { Process.Start(new ProcessStartInfo(Opt.Url) { UseShellExecute = true }); } catch (Exception e) { Log.W("open failed: " + e.Message); }
                MessageBox.Show("Robot Studio opened in your web browser.\n\nTo send programs to a robot over USB or Bluetooth, install Microsoft Edge or Google Chrome and open Robot Studio again.",
                    "Robot Studio", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 0;
            }
            string profile = Path.Combine(Opt.DataDir, "browser");
            Directory.CreateDirectory(profile);
            var a = new List<string>
            {
                "--app=" + Opt.Url,
                "--user-data-dir=" + profile,
                "--no-first-run",
                "--no-default-browser-check",
                "--window-size=1280,820",
            };
            if (Opt.DebugPort > 0) { a.Add("--remote-debugging-port=" + Opt.DebugPort); a.Add("--remote-allow-origins=*"); }
            string cmd = Options.Quote(a);
            Log.W("browser: " + browser);
            Log.W("open: " + cmd);
            var p = Process.Start(new ProcessStartInfo(browser, cmd) { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(browser) });
            Log.W("browser started pid " + (p?.Id.ToString() ?? "?"));
            return 0;
        }

        // Edge first (it's part of Windows), then Chrome. --browser edge|chrome|<path> picks one.
        static string FindBrowser(string want)
        {
            if (!string.IsNullOrEmpty(want) && want.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                return File.Exists(want) ? want : null;
            var order = new List<string>();
            if (string.Equals(want, "chrome", StringComparison.OrdinalIgnoreCase)) order.Add("chrome");
            else if (string.Equals(want, "edge", StringComparison.OrdinalIgnoreCase)) order.Add("msedge");
            else { order.Add("msedge"); order.Add("chrome"); }
            foreach (var name in order)
            {
                foreach (var c in Candidates(name))
                {
                    try { if (!string.IsNullOrEmpty(c) && File.Exists(c)) return c; } catch { }
                }
            }
            return null;
        }

        static IEnumerable<string> Candidates(string name)
        {
            string exe = name + ".exe";
            foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
            {
                string v = null;
                try { using (var k = hive.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe)) v = k?.GetValue("") as string; } catch { }
                if (v != null) yield return v.Trim('"');
            }
            string sub = name == "msedge" ? @"Microsoft\Edge\Application\" : @"Google\Chrome\Application\";
            foreach (var root in new[] {
                Environment.GetEnvironmentVariable("ProgramFiles(x86)"),
                Environment.GetEnvironmentVariable("ProgramFiles"),
                Environment.GetEnvironmentVariable("ProgramW6432"),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) })
            {
                if (!string.IsNullOrEmpty(root)) yield return Path.Combine(root, sub + exe);
            }
        }

        static bool SamePath(string a, string b)
        {
            try { return string.Equals(Path.GetFullPath(a).TrimEnd('\\'), Path.GetFullPath(b).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase); } catch { return false; }
        }

        static bool Install()
        {
            try
            {
                Directory.CreateDirectory(Opt.DataDir);
                string dst = Opt.InstalledExe;
                if (File.Exists(dst))
                {
                    if (FileHash(dst) == FileHash(ExePath)) { Log.W("installed copy is the same"); return true; }
                    try { File.Delete(dst + ".old"); } catch { }
                    File.Move(dst, dst + ".old");
                }
                File.Copy(ExePath, dst + ".tmp", true);
                File.Move(dst + ".tmp", dst);
                Unblock(dst);
                try { File.Delete(dst + ".old"); } catch { }
                Log.W("installed to " + dst);
                return true;
            }
            catch (Exception e) { Log.W("install: " + e.Message); return false; }
        }

        static string FileHash(string f)
        {
            using (var s = File.OpenRead(f)) using (var h = SHA256.Create())
                return BitConverter.ToString(h.ComputeHash(s)).Replace("-", "").ToLowerInvariant();
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool DeleteFile(string path);
        // Drop the "downloaded from the internet" mark from our own copy, so Windows doesn't ask again.
        static void Unblock(string path) { try { DeleteFile(path + ":Zone.Identifier"); } catch { } }

        static void EnsureShortcutsOnce(string target)
        {
            string marker = Path.Combine(Opt.DataDir, "shortcuts.done");
            string desk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Robot Studio.lnk");
            string start = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Robot Studio.lnk");
            if (File.Exists(marker))
            {
                foreach (var l in new[] { desk, start }) if (File.Exists(l)) try { MakeShortcut(l, target); } catch { }
                return;
            }
            foreach (var l in new[] { start, desk })
            {
                try { MakeShortcut(l, target); Log.W("shortcut " + l); } catch (Exception e) { Log.W("shortcut failed " + l + ": " + e.Message); }
            }
            try { File.WriteAllText(marker, DateTime.Now.ToString("s")); } catch { }
        }

        static void MakeShortcut(string lnk, string target)
        {
            var t = Type.GetTypeFromProgID("WScript.Shell");
            dynamic sh = Activator.CreateInstance(t);
            dynamic s = sh.CreateShortcut(lnk);
            s.TargetPath = target;
            s.WorkingDirectory = Path.GetDirectoryName(target);
            s.IconLocation = target + ",0";
            s.Description = "Robot Studio - code your robot, by Yathin Pedamallu";
            s.Save();
            Marshal.FinalReleaseComObject(s);
            Marshal.FinalReleaseComObject(sh);
        }
    }
}
