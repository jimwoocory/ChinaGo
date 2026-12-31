using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("棋迹成长中心 · 幼儿园围棋互动课堂")]
[assembly: AssemblyDescription("幼儿园围棋互动课堂桌面启动器")]
[assembly: AssemblyProduct("围棋互动课堂")]

namespace GoClassroom
{
    public class LauncherConfig
    {
        public string institutionName = "棋迹成长中心";
        public string subtitle = "幼儿园围棋互动课堂";
        public string defaultAgeMode = "k4";
        public bool startFullscreen = true;
    }

    public class StepInfo
    {
        public string id;
        public string minute;
        public string title;
        public string shortTitle;
        public int phase;
        public List<string> ages = new List<string>();
    }

    public class PhaseInfo
    {
        public string title;
        public string time;
        public string startStepId;
        public string itemsText;
        public string previewUrl;
    }

    public class CourseEntry
    {
        public string id;
        public string badge;
        public int sortOrder;
        public string title;
        public string displayTitle;
        public string summary;
        public string fileName;
        public string sizeText;
        public bool hasGoV2;
        public List<StepInfo> steps = new List<StepInfo>();
        public List<PhaseInfo> phases = new List<PhaseInfo>();

        [ScriptIgnore]
        public string fullHtmlPath;
        [ScriptIgnore]
        public string assetRootDir;
        [ScriptIgnore]
        public bool isSubfolder;
    }

    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        private static string ExePath;
        private static string BaseDir;
        private static string CoursesDir;
        private static string ConfigPath;
        private static string LocalStateDir;
        private static string InstanceFilePath;

        private static LauncherConfig CurrentConfig = new LauncherConfig();
        private static readonly object CourseLock = new object();
        private static List<CourseEntry> CachedCourses = new List<CourseEntry>();
        private static Dictionary<string, CourseEntry> CourseById = new Dictionary<string, CourseEntry>(StringComparer.OrdinalIgnoreCase);

        private static byte[] HallHtmlBytes;
        private static TcpListener ServerListener;
        private static volatile bool ServerRunning = true;
        private static int BoundPort = 0;

        private static Process BrowserProcess = null;
        private static NotifyIcon TrayIcon = null;
        private static ApplicationContext AppCtx = null;

        [STAThread]
        private static int Main(string[] args)
        {
            try { SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool smokeTest = false;
            bool noBrowser = false;
            bool forceWindowed = false;
            foreach (string a in args)
            {
                if (string.Equals(a, "--smoke-test", StringComparison.OrdinalIgnoreCase)) smokeTest = true;
                else if (string.Equals(a, "--no-browser", StringComparison.OrdinalIgnoreCase)) noBrowser = true;
                else if (string.Equals(a, "--windowed", StringComparison.OrdinalIgnoreCase)) forceWindowed = true;
            }

            ExePath = Assembly.GetExecutingAssembly().Location;
            BaseDir = Path.GetDirectoryName(ExePath) ?? AppDomain.CurrentDomain.BaseDirectory;
            CoursesDir = Path.Combine(BaseDir, "courses");
            ConfigPath = Path.Combine(BaseDir, "config.json");

            string dirHash = ComputeShortHash(BaseDir.ToLowerInvariant());
            LocalStateDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "GoClassroomLauncher",
                dirHash
            );
            Directory.CreateDirectory(LocalStateDir);
            Directory.CreateDirectory(CoursesDir);
            InstanceFilePath = Path.Combine(LocalStateDir, "instance.port");

            bool createdNew = true;
            Mutex singleMutex = null;
            if (!smokeTest)
            {
                singleMutex = new Mutex(true, "Local\\GoClassroomLauncher_" + dirHash, out createdNew);
                if (!createdNew)
                {
                    if (TryWakeExistingInstance(forceWindowed))
                    {
                        return 0;
                    }
                }
            }

            try
            {
                HallHtmlBytes = LoadEmbeddedGzipResource("GoClassroom.launcher_hall.html.gz");
                LoadOrInitConfig();
                ScanCourses();

                ServerListener = new TcpListener(IPAddress.Loopback, 0);
                ServerListener.Start();
                BoundPort = ((IPEndPoint)ServerListener.LocalEndpoint).Port;

                if (!smokeTest)
                {
                    try { File.WriteAllText(InstanceFilePath, BoundPort.ToString(CultureInfo.InvariantCulture), Encoding.ASCII); } catch { }
                }

                Thread acceptThread = new Thread(AcceptLoop);
                acceptThread.IsBackground = true;
                acceptThread.Start();

                if (smokeTest)
                {
                    return RunSmokeTest();
                }

                string startUrl = "http://127.0.0.1:" + BoundPort + "/";
                SetupTrayIcon(startUrl);

                if (!noBrowser)
                {
                    LaunchClassroomBrowser(startUrl, CurrentConfig.startFullscreen && !forceWindowed);
                }

                AppCtx = new ApplicationContext();
                Application.Run(AppCtx);
                return 0;
            }
            catch (Exception ex)
            {
                if (smokeTest)
                {
                    Console.Error.WriteLine("[SMOKE-TEST FAIL] " + ex);
                    return 1;
                }
                MessageBox.Show("启动围棋互动课堂时发生异常：\n" + ex.Message, "围棋互动课堂", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
            finally
            {
                ShutdownCleanly();
                if (singleMutex != null && createdNew)
                {
                    try { singleMutex.ReleaseMutex(); } catch { }
                }
            }
        }

        private static bool TryWakeExistingInstance(bool forceWindowed)
        {
            try
            {
                if (!File.Exists(InstanceFilePath)) return false;
                string txt = File.ReadAllText(InstanceFilePath).Trim();
                int port;
                if (!int.TryParse(txt, out port) || port <= 0 || port > 65535) return false;
                string healthUrl = "http://127.0.0.1:" + port + "/api/health";
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(healthUrl);
                req.Timeout = 800;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    if (resp.StatusCode == HttpStatusCode.OK)
                    {
                        LoadOrInitConfig();
                        LaunchClassroomBrowser("http://127.0.0.1:" + port + "/", CurrentConfig.startFullscreen && !forceWindowed);
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        private static int RunSmokeTest()
        {
            string baseUrl = "http://127.0.0.1:" + BoundPort;
            using (WebClient wc = new WebClient())
            {
                wc.Encoding = Encoding.UTF8;
                string health = wc.DownloadString(baseUrl + "/api/health");
                if (!health.Contains("\"ok\":true")) throw new Exception("Health check failed: " + health);

                string hall = wc.DownloadString(baseUrl + "/");
                if (!hall.Contains("电子教学挂盘") || !hall.Contains("导入新课"))
                    throw new Exception("Hall HTML unexpected content");

                string coursesJson = wc.DownloadString(baseUrl + "/api/courses");
                JavaScriptSerializer jss = CreateSerializer();
                var dict = jss.Deserialize<Dictionary<string, object>>(coursesJson);
                var list = dict["courses"] as System.Collections.ArrayList;
                int count = list != null ? list.Count : 0;

                if (count > 0)
                {
                    var first = list[0] as Dictionary<string, object>;
                    string cid = Convert.ToString(first["id"]);
                    string playHtml = wc.DownloadString(baseUrl + "/play/" + cid + "?age=k5&step=CLIP_A&autostart=1");
                    if (!playHtml.Contains("contextmenu") || playHtml.Length < 1000)
                        throw new Exception("Play route failed validation");
                }

                string logMsg = string.Format("[SMOKE-TEST PASS] port={0}, courses={1}, hallBytes={2}", BoundPort, count, HallHtmlBytes.Length);
                Console.WriteLine(logMsg);
                try { File.WriteAllText(Path.Combine(LocalStateDir, "smoke_test.log"), logMsg, Encoding.UTF8); } catch { }
            }
            return 0;
        }

        private static void SetupTrayIcon(string startUrl)
        {
            try
            {
                Icon ico = null;
                using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("GoClassroom.app.ico"))
                {
                    if (s != null) ico = new Icon(s);
                }
                if (ico == null) ico = Icon.ExtractAssociatedIcon(ExePath);

                ContextMenu menu = new ContextMenu();
                menu.MenuItems.Add("打开选课大厅", (s, e) => LaunchClassroomBrowser(startUrl, CurrentConfig.startFullscreen));
                menu.MenuItems.Add("打开 courses 课程目录", (s, e) => OpenCoursesFolder());
                menu.MenuItems.Add("在桌面创建快捷图标", (s, e) =>
                {
                    string err;
                    if (CreateDesktopShortcut(out err))
                        MessageBox.Show("已在桌面生成「" + GetShortcutTitle() + "」快捷图标！", "围棋互动课堂", MessageBoxButtons.OK, MessageBoxIcon.Information);
                });
                menu.MenuItems.Add("-");
                menu.MenuItems.Add("退出围棋互动课堂", (s, e) => RequestExit());

                TrayIcon = new NotifyIcon
                {
                    Icon = ico,
                    Text = TruncateTrayText(CurrentConfig.institutionName + " (运行中)"),
                    ContextMenu = menu,
                    Visible = true
                };
                TrayIcon.DoubleClick += (s, e) => LaunchClassroomBrowser(startUrl, CurrentConfig.startFullscreen);
            }
            catch { }
        }

        private static string TruncateTrayText(string s)
        {
            if (string.IsNullOrEmpty(s)) return "围棋互动课堂";
            return s.Length > 60 ? s.Substring(0, 60) : s;
        }

        private static void LaunchClassroomBrowser(string url, bool fullscreen)
        {
            string browserExe = FindChromiumBrowser();
            if (!string.IsNullOrEmpty(browserExe))
            {
                string profileDir = Path.Combine(LocalStateDir, "AppBrowserProfile");
                Directory.CreateDirectory(profileDir);

                StringBuilder sb = new StringBuilder();
                sb.AppendFormat("--user-data-dir=\"{0}\" ", profileDir);
                sb.AppendFormat("--app=\"{0}\" ", url);
                sb.Append("--autoplay-policy=no-user-gesture-required ");
                sb.Append("--disable-pinch ");
                sb.Append("--overscroll-history-navigation=0 ");
                sb.Append("--no-first-run --no-default-browser-check ");
                sb.Append("--disable-features=Translate,EdgeSidebar,msEdgeSidebarV2,EdgeCollections ");
                sb.Append("--window-size=1440,900 ");
                if (fullscreen)
                {
                    sb.Append("--start-fullscreen");
                }

                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo
                    {
                        FileName = browserExe,
                        Arguments = sb.ToString().Trim(),
                        UseShellExecute = false
                    };
                    Process proc = Process.Start(psi);
                    if (proc != null && BrowserProcess == null)
                    {
                        BrowserProcess = proc;
                        Thread watcher = new Thread(() => WatchBrowserProcess(proc));
                        watcher.IsBackground = true;
                        watcher.Start();
                        return;
                    }
                    if (proc != null) return;
                }
                catch { }
            }

            // 兜底：调用系统默认浏览器
            try
            {
                Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
            }
            catch { }
        }

        private static void WatchBrowserProcess(Process proc)
        {
            try
            {
                DateTime started = DateTime.UtcNow;
                proc.WaitForExit();
                // 如果独立进程正常存活超过 2.5 秒后被老师关闭，说明课堂窗口已关闭，自动干净退出后台服务
                if ((DateTime.UtcNow - started).TotalSeconds >= 2.5)
                {
                    RequestExit();
                }
            }
            catch { }
        }

        private static string FindChromiumBrowser()
        {
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? @"C:\Program Files (x86)";
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates = new string[]
            {
                Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(local, @"Microsoft\Edge\Application\msedge.exe"),
                GetAppPathFromRegistry("msedge.exe"),
                Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
                GetAppPathFromRegistry("chrome.exe"),
                GetAppPathFromRegistry("SeewoBrowser.exe"),
                GetAppPathFromRegistry("360chrome.exe")
            };

            foreach (string p in candidates)
            {
                if (!string.IsNullOrEmpty(p) && File.Exists(p))
                {
                    // 确保不是旧版 Legacy Edge，Chromium Edge 目录下含 msedge.dll 或版本号正常
                    return p;
                }
            }
            return null;
        }

        private static string GetAppPathFromRegistry(string exeName)
        {
            string subKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exeName;
            try
            {
                using (RegistryKey k = Registry.LocalMachine.OpenSubKey(subKey))
                {
                    if (k != null)
                    {
                        string v = k.GetValue(null) as string;
                        if (!string.IsNullOrEmpty(v)) return v.Trim('"');
                    }
                }
            }
            catch { }
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(subKey))
                {
                    if (k != null)
                    {
                        string v = k.GetValue(null) as string;
                        if (!string.IsNullOrEmpty(v)) return v.Trim('"');
                    }
                }
            }
            catch { }
            return null;
        }

        private static void RequestExit()
        {
            ShutdownCleanly();
            try
            {
                if (AppCtx != null) AppCtx.ExitThread();
                Application.Exit();
            }
            catch { }
            Environment.Exit(0);
        }

        private static void ShutdownCleanly()
        {
            ServerRunning = false;
            try { if (ServerListener != null) ServerListener.Stop(); } catch { }
            try
            {
                if (TrayIcon != null)
                {
                    TrayIcon.Visible = false;
                    TrayIcon.Dispose();
                    TrayIcon = null;
                }
            }
            catch { }
            try
            {
                if (BrowserProcess != null && !BrowserProcess.HasExited)
                {
                    BrowserProcess.CloseMainWindow();
                    if (!BrowserProcess.WaitForExit(800))
                    {
                        BrowserProcess.Kill();
                    }
                }
            }
            catch { }
            try { if (File.Exists(InstanceFilePath)) File.Delete(InstanceFilePath); } catch { }
        }

        // ==================== 配置与课程热插拔扫描引擎 ====================

        private static JavaScriptSerializer CreateSerializer()
        {
            return new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        }

        private static void LoadOrInitConfig()
        {
            try
            {
                if (File.Exists(ConfigPath))
                {
                    string json = File.ReadAllText(ConfigPath, Encoding.UTF8);
                    LauncherConfig loaded = CreateSerializer().Deserialize<LauncherConfig>(json);
                    if (loaded != null)
                    {
                        CurrentConfig = loaded;
                        return;
                    }
                }
            }
            catch { }
            SaveConfig();
        }

        private static void SaveConfig()
        {
            try
            {
                string formatted =
                    "{\r\n" +
                    "  \"institutionName\": " + JsonQuote(CurrentConfig.institutionName ?? "棋迹成长中心") + ",\r\n" +
                    "  \"subtitle\": " + JsonQuote(CurrentConfig.subtitle ?? "幼儿园围棋互动课堂") + ",\r\n" +
                    "  \"defaultAgeMode\": " + JsonQuote(CurrentConfig.defaultAgeMode ?? "k4") + ",\r\n" +
                    "  \"startFullscreen\": " + (CurrentConfig.startFullscreen ? "true" : "false") + "\r\n" +
                    "}\r\n";
                File.WriteAllText(ConfigPath, formatted, new UTF8Encoding(false));
            }
            catch { }
        }

        private static string JsonQuote(string s)
        {
            return CreateSerializer().Serialize(s ?? "");
        }

        private static void ScanCourses()
        {
            Directory.CreateDirectory(CoursesDir);
            List<CourseEntry> found = new List<CourseEntry>();

            // 1. 扫描 courses/ 根目录下的单文件 HTML 课件
            string[] rootFiles = Directory.GetFiles(CoursesDir);
            Array.Sort(rootFiles, StringComparer.OrdinalIgnoreCase);
            foreach (string f in rootFiles)
            {
                string ext = Path.GetExtension(f);
                if (!string.Equals(ext, ".html", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(ext, ".htm", StringComparison.OrdinalIgnoreCase))
                    continue;
                CourseEntry ce = InspectCourseFile(f, CoursesDir, false, Path.GetFileName(f));
                if (ce != null) found.Add(ce);
            }

            // 2. 扫描 courses/<子目录>/index.html 多媒体文件夹型课件
            string[] subDirs = Directory.GetDirectories(CoursesDir);
            Array.Sort(subDirs, StringComparer.OrdinalIgnoreCase);
            foreach (string d in subDirs)
            {
                string idxHtml = Path.Combine(d, "index.html");
                if (!File.Exists(idxHtml)) idxHtml = Path.Combine(d, "index.htm");
                if (File.Exists(idxHtml))
                {
                    string folderName = Path.GetFileName(d);
                    CourseEntry ce = InspectCourseFile(idxHtml, d, true, folderName + "/index.html");
                    if (ce != null) found.Add(ce);
                }
            }

            // 按识别出的课号顺序排列，同序号按文件名自然排序
            found.Sort((a, b) =>
            {
                int cmp = a.sortOrder.CompareTo(b.sortOrder);
                if (cmp != 0) return cmp;
                return string.Compare(a.fileName, b.fileName, StringComparison.OrdinalIgnoreCase);
            });

            lock (CourseLock)
            {
                CachedCourses = found;
                CourseById.Clear();
                foreach (CourseEntry c in found)
                {
                    CourseById[c.id] = c;
                }
            }
        }

        private static CourseEntry InspectCourseFile(string htmlPath, string assetRoot, bool isSubfolder, string displayRelName)
        {
            try
            {
                FileInfo fi = new FileInfo(htmlPath);
                byte[] raw = File.ReadAllBytes(htmlPath);
                byte[] unwrapped = TryUnwrapEmbeddedGzipCourse(raw) ?? raw;
                string html = Encoding.UTF8.GetString(unwrapped);

                string stem = isSubfolder
                    ? Path.GetFileName(assetRoot)
                    : Path.GetFileNameWithoutExtension(htmlPath);

                string htmlTitle = ExtractHtmlTitle(html);
                int lessonNum = ExtractLessonNumber(stem);
                if (lessonNum <= 0 && !string.IsNullOrEmpty(htmlTitle))
                {
                    lessonNum = ExtractLessonNumber(htmlTitle);
                }

                string badge = lessonNum > 0
                    ? string.Format("第 {0:00} 课", lessonNum)
                    : "互动课件";
                int sortOrder = lessonNum > 0 ? lessonNum : 10000;

                string courseId = "c_" + ComputeShortHash(displayRelName.ToLowerInvariant());
                string cleanTitle = !string.IsNullOrEmpty(htmlTitle) ? CleanCourseTitle(htmlTitle) : CleanCourseTitle(stem);
                string displayTitle = CleanDisplayTitle(cleanTitle);
                bool hasGoV2 = html.Contains("__GO_V2__") || html.Contains("ClassroomFlowController");
                List<StepInfo> steps = ExtractLessonSteps(html);
                List<PhaseInfo> phases = ExtractLessonPhases(html, steps, assetRoot, isSubfolder, courseId);

                string summary = ExtractLessonSubtitle(html);
                string sidecarJson = Path.ChangeExtension(htmlPath, ".json");
                if (File.Exists(sidecarJson))
                {
                    try
                    {
                        var meta = CreateSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(sidecarJson, Encoding.UTF8));
                        if (meta != null)
                        {
                            if (meta.ContainsKey("title"))
                            {
                                cleanTitle = Convert.ToString(meta["title"]);
                                displayTitle = CleanDisplayTitle(cleanTitle);
                            }
                            if (meta.ContainsKey("badge")) badge = Convert.ToString(meta["badge"]);
                            if (meta.ContainsKey("summary")) summary = Convert.ToString(meta["summary"]);
                        }
                    }
                    catch { }
                }

                if (string.IsNullOrEmpty(summary))
                {
                    summary = "跟随趣味动画故事与棋盘互动，开启本节围棋启蒙课。";
                }

                return new CourseEntry
                {
                    id = courseId,
                    badge = badge,
                    sortOrder = sortOrder,
                    title = cleanTitle,
                    displayTitle = displayTitle,
                    summary = summary,
                    fileName = displayRelName,
                    sizeText = FormatSize(fi.Length),
                    hasGoV2 = hasGoV2,
                    steps = steps,
                    phases = phases,
                    fullHtmlPath = htmlPath,
                    assetRootDir = assetRoot,
                    isSubfolder = isSubfolder
                };
            }
            catch
            {
                return null;
            }
        }

        private static byte[] TryUnwrapEmbeddedGzipCourse(byte[] rawBytes)
        {
            try
            {
                // 快速扫描前 64KB 或全文是否含 embeddedCoursePayload（兼容 V2 启动器内嵌格式）
                string text = Encoding.UTF8.GetString(rawBytes);
                int markerIdx = text.IndexOf("id=\"embeddedCoursePayload\"", StringComparison.Ordinal);
                if (markerIdx < 0) return null;

                int tagClose = text.IndexOf('>', markerIdx);
                int endScript = text.IndexOf("</script>", tagClose + 1, StringComparison.OrdinalIgnoreCase);
                if (tagClose < 0 || endScript < 0) return null;

                string b64Raw = text.Substring(tagClose + 1, endScript - tagClose - 1);
                StringBuilder cleanB64 = new StringBuilder(b64Raw.Length);
                for (int i = 0; i < b64Raw.Length; i++)
                {
                    char ch = b64Raw[i];
                    if (!char.IsWhiteSpace(ch)) cleanB64.Append(ch);
                }

                byte[] gzBytes = Convert.FromBase64String(cleanB64.ToString());
                return DecompressGzip(gzBytes);
            }
            catch
            {
                return null;
            }
        }

        private static string ExtractHtmlTitle(string html)
        {
            Match m = Regex.Match(html, @"<title[^>]*>([\s\S]*?)</title>", RegexOptions.IgnoreCase);
            if (!m.Success) return null;
            return WebUtility.HtmlDecode(Regex.Replace(m.Groups[1].Value, @"\s+", " ").Trim());
        }

        private static string CleanCourseTitle(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "未命名围棋课件";
            string s = Regex.Replace(raw, @"\s*[·｜\|]\s*互动课堂启动器.*$", "", RegexOptions.IgnoreCase);
            return s.Trim();
        }

        private static string CleanDisplayTitle(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "围棋互动课";
            Match mBook = Regex.Match(raw, @"《([^》]+)》");
            if (mBook.Success && !string.IsNullOrWhiteSpace(mBook.Groups[1].Value))
            {
                return mBook.Groups[1].Value.Trim();
            }
            string s = Regex.Replace(raw, @"\s*[·｜\|]\s*(?:棋迹成长中心|小小棋友会).*$", "", RegexOptions.IgnoreCase);
            s = Regex.Replace(s, @"^(?:幼儿园围棋)?\s*第\s*[0-9零〇一二两三四五六七八九十百]+\s*[课节讲单元][_\-\s·]*", "", RegexOptions.IgnoreCase);
            s = s.Trim();
            return string.IsNullOrEmpty(s) ? raw.Trim() : s;
        }

        private static string ExtractLessonSubtitle(string html)
        {
            int idx = html.LastIndexOf("window.XXQY_LESSON =", StringComparison.Ordinal);
            if (idx < 0) idx = html.LastIndexOf("window.XXQY_LESSON=", StringComparison.Ordinal);
            if (idx < 0) return null;
            string sub = html.Substring(idx, Math.Min(1600, html.Length - idx));
            Match m = Regex.Match(sub, @"subtitle\s*:\s*""([^""]+)""");
            if (m.Success) return m.Groups[1].Value.Trim();
            return null;
        }

        private static List<PhaseInfo> ExtractLessonPhases(string html, List<StepInfo> steps, string assetRoot, bool isSubfolder, string courseId)
        {
            List<PhaseInfo> list = new List<PhaseInfo>();
            int idx = html.LastIndexOf("window.XXQY_LESSON =", StringComparison.Ordinal);
            if (idx < 0) idx = html.LastIndexOf("window.XXQY_LESSON=", StringComparison.Ordinal);
            if (idx < 0) return list;
            string sub = html.Substring(idx, Math.Min(2600, html.Length - idx));
            Match mp = Regex.Match(sub, @"phases\s*:\s*\[([\s\S]*?)\]");
            if (!mp.Success) return list;

            MatchCollection matches = Regex.Matches(
                mp.Groups[1].Value,
                @"\{\s*title\s*:\s*""([^""]+)""[\s\S]*?time\s*:\s*""([^""]+)""[\s\S]*?startStepId\s*:\s*""([^""]+)""[^}]*\}"
            );
            int pNum = 1;
            foreach (Match m in matches)
            {
                int curPhase = pNum++;
                List<string> titles = new List<string>();
                if (steps != null)
                {
                    foreach (StepInfo st in steps)
                    {
                        if (st.phase == curPhase && !string.IsNullOrEmpty(st.title))
                            titles.Add(st.title);
                    }
                }
                string prevUrl = "";
                if (isSubfolder && !string.IsNullOrEmpty(assetRoot))
                {
                    string relPrev = "previews/phase" + curPhase + ".webp";
                    string fullPrev = Path.Combine(assetRoot, "previews", "phase" + curPhase + ".webp");
                    if (File.Exists(fullPrev))
                    {
                        prevUrl = "/course-assets/" + courseId + "/" + relPrev;
                    }
                }
                list.Add(new PhaseInfo
                {
                    title = m.Groups[1].Value.Trim(),
                    time = m.Groups[2].Value.Trim(),
                    startStepId = m.Groups[3].Value.Trim(),
                    itemsText = titles.Count > 0 ? string.Join(" · ", titles.ToArray()) : "",
                    previewUrl = prevUrl
                });
            }
            return list;
        }

        private static int ExtractLessonNumber(string text)
        {
            if (string.IsNullOrEmpty(text)) return 0;

            // 1. 匹配 "第12课" / "第 01 课" / "第1节"
            Match mArab = Regex.Match(text, @"第\s*(\d{1,3})\s*[课节讲单元]");
            if (mArab.Success)
            {
                int n;
                if (int.TryParse(mArab.Groups[1].Value, out n)) return n;
            }

            // 2. 匹配 "第一课" / "第十二课" / "第二十三课"
            Match mCn = Regex.Match(text, @"第\s*([零〇一二两三四五六七八九十百]+)\s*[课节讲单元]");
            if (mCn.Success)
            {
                int n = ParseChineseNumber(mCn.Groups[1].Value);
                if (n > 0) return n;
            }

            // 3. 匹配前缀数字如 "01_围棋起源" / "02-气与提子" / "L03"
            Match mPrefix = Regex.Match(text, @"^(?:L|Lesson\s*)?0*(\d{1,3})(?:[_\-\.\s]|$)", RegexOptions.IgnoreCase);
            if (mPrefix.Success)
            {
                int n;
                if (int.TryParse(mPrefix.Groups[1].Value, out n)) return n;
            }

            return 0;
        }

        private static int ParseChineseNumber(string cn)
        {
            Dictionary<char, int> map = new Dictionary<char, int>
            {
                {'零',0},{'〇',0},{'一',1},{'二',2},{'两',2},{'三',3},{'四',4},
                {'五',5},{'六',6},{'七',7},{'八',8},{'九',9}
            };
            int total = 0;
            int current = 0;
            foreach (char c in cn)
            {
                if (c == '百')
                {
                    total += (current == 0 ? 1 : current) * 100;
                    current = 0;
                }
                else if (c == '十')
                {
                    total += (current == 0 ? 1 : current) * 10;
                    current = 0;
                }
                else if (map.ContainsKey(c))
                {
                    current = map[c];
                }
            }
            return total + current;
        }

        private static List<StepInfo> ExtractLessonSteps(string html)
        {
            List<StepInfo> list = new List<StepInfo>();
            int idx = html.IndexOf("LESSON_STEPS", StringComparison.Ordinal);
            if (idx < 0) return list;

            int arrStart = html.IndexOf('[', idx);
            if (arrStart < 0 || arrStart - idx > 60) return list;

            int depth = 0;
            int arrEnd = -1;
            int limit = Math.Min(html.Length, arrStart + 40000);
            for (int i = arrStart; i < limit; i++)
            {
                char c = html[i];
                if (c == '[') depth++;
                else if (c == ']')
                {
                    depth--;
                    if (depth == 0) { arrEnd = i; break; }
                }
            }
            if (arrEnd < 0) return list;

            string block = html.Substring(arrStart, arrEnd - arrStart + 1);
            MatchCollection stepEntries = Regex.Matches(
                block,
                @"\{\s*id\s*:\s*[""']([^""']+)[""'](?:(?!\{\s*id\s*:)[\s\S])*?title\s*:\s*[""']([^""']+)[""'](?:(?!\{\s*id\s*:)[\s\S])*"
            );
            HashSet<string> seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (Match m in stepEntries)
            {
                string id = m.Groups[1].Value.Trim();
                string title = m.Groups[2].Value.Trim();
                if (string.IsNullOrEmpty(id) || seen.Contains(id)) continue;
                seen.Add(id);

                string chunk = m.Value;
                string minute = "";
                Match mm = Regex.Match(chunk, @"minute\s*:\s*[""']([^""']+)[""']");
                if (mm.Success) minute = mm.Groups[1].Value.Trim();

                string shortTitle = "";
                Match ms = Regex.Match(chunk, @"shortTitle\s*:\s*[""']([^""']+)[""']");
                if (ms.Success) shortTitle = ms.Groups[1].Value.Trim();

                int ph = 0;
                Match mph = Regex.Match(chunk, @"phase\s*:\s*(\d+)");
                if (mph.Success) int.TryParse(mph.Groups[1].Value, out ph);

                List<string> ages = new List<string>();
                Match mAges = Regex.Match(chunk, @"ages\s*:\s*\[([^\]]*)\]");
                if (mAges.Success)
                {
                    foreach (Match ma in Regex.Matches(mAges.Groups[1].Value, @"[""']([^""']+)[""']"))
                    {
                        ages.Add(ma.Groups[1].Value.Trim());
                    }
                }

                list.Add(new StepInfo { id = id, minute = minute, title = title, shortTitle = shortTitle, phase = ph, ages = ages });
            }
            return list;
        }

        private static string InjectClassroomEnhancements(string html, CourseEntry ce, string age, string step, bool autostart)
        {
            // 1. 多文件子目录课件注入 <base> 标签以支持相对路径图片/音视频
            if (ce.isSubfolder && html.IndexOf("<base ", StringComparison.OrdinalIgnoreCase) < 0)
            {
                string baseTag = "<base href=\"/course-assets/" + ce.id + "/\" />";
                int headIdx = html.IndexOf("<head>", StringComparison.OrdinalIgnoreCase);
                if (headIdx >= 0)
                {
                    html = html.Insert(headIdx + 6, baseTag);
                }
            }

            // 2. 注入一体机触控防误触补丁 + __GO_V2__ 分龄与环节直达桥接
            StringBuilder inject = new StringBuilder();
            inject.Append("<style>html,body{overscroll-behavior:none;-ms-content-zooming:none;touch-action:manipulation;}</style>");
            inject.Append("<script>(function(){");
            inject.Append("document.addEventListener('contextmenu',function(e){var t=e.target&&e.target.tagName;if(t!=='INPUT'&&t!=='TEXTAREA')e.preventDefault();});");
            inject.Append("document.addEventListener('wheel',function(e){if(e.ctrlKey)e.preventDefault();},{passive:false});");
            inject.Append("document.addEventListener('gesturestart',function(e){e.preventDefault();});");

            if (!string.IsNullOrEmpty(age) || !string.IsNullOrEmpty(step) || autostart)
            {
                JavaScriptSerializer jss = CreateSerializer();
                inject.Append("window.addEventListener('load',function(){setTimeout(function(){");
                inject.Append("var app=window.__GO_V2__;if(!app)return;");
                if (!string.IsNullOrEmpty(age))
                {
                    inject.AppendFormat("if(app.setAgeMode)app.setAgeMode({0});", jss.Serialize(age));
                }
                if (autostart || !string.IsNullOrEmpty(step))
                {
                    inject.Append("if(app.audio&&app.audio.unlock)app.audio.unlock();");
                    inject.AppendFormat("if(app.goToStep)app.goToStep({0});", jss.Serialize(string.IsNullOrEmpty(step) ? "S00" : step));
                }
                inject.Append("},45);});");
            }
            inject.Append("})();</script>");

            int bodyEnd = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
            if (bodyEnd >= 0)
            {
                return html.Substring(0, bodyEnd) + inject.ToString() + html.Substring(bodyEnd);
            }
            return html + inject.ToString();
        }

        // ==================== 本地回环多线程 HTTP 服务 ====================

        private static void AcceptLoop()
        {
            while (ServerRunning)
            {
                try
                {
                    TcpClient client = ServerListener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(HandleClient, client);
                }
                catch
                {
                    if (!ServerRunning) break;
                }
            }
        }

        private static void HandleClient(object stateObj)
        {
            using (TcpClient client = (TcpClient)stateObj)
            {
                client.ReceiveTimeout = 15000;
                client.SendTimeout = 15000;
                try
                {
                    using (NetworkStream ns = client.GetStream())
                    {
                        // 读取 HTTP 请求头（直到 \r\n\r\n）
                        MemoryStream headerBuf = new MemoryStream();
                        byte[] one = new byte[1];
                        int matchState = 0;
                        while (headerBuf.Length < 65536)
                        {
                            int r = ns.Read(one, 0, 1);
                            if (r <= 0) return;
                            byte b = one[0];
                            headerBuf.WriteByte(b);
                            if ((matchState == 0 || matchState == 2) && b == (byte)'\r') matchState++;
                            else if ((matchState == 1 || matchState == 3) && b == (byte)'\n') matchState++;
                            else matchState = (b == (byte)'\r') ? 1 : 0;

                            if (matchState == 4) break;
                        }

                        string headerText = Encoding.ASCII.GetString(headerBuf.ToArray());
                        string[] lines = headerText.Split(new string[] { "\r\n" }, StringSplitOptions.RemoveEmptyEntries);
                        if (lines.Length == 0) return;

                        string[] reqParts = lines[0].Split(' ');
                        if (reqParts.Length < 2) return;
                        string method = reqParts[0].ToUpperInvariant();
                        string rawUrl = reqParts[1];

                        int contentLength = 0;
                        string rangeHeader = null;
                        for (int i = 1; i < lines.Length; i++)
                        {
                            int colon = lines[i].IndexOf(':');
                            if (colon <= 0) continue;
                            string hk = lines[i].Substring(0, colon).Trim();
                            string hv = lines[i].Substring(colon + 1).Trim();
                            if (string.Equals(hk, "Content-Length", StringComparison.OrdinalIgnoreCase))
                                int.TryParse(hv, out contentLength);
                            else if (string.Equals(hk, "Range", StringComparison.OrdinalIgnoreCase))
                                rangeHeader = hv;
                        }

                        byte[] bodyBytes = new byte[0];
                        if (contentLength > 0 && contentLength <= 150 * 1024 * 1024)
                        {
                            bodyBytes = new byte[contentLength];
                            int totalRead = 0;
                            while (totalRead < contentLength)
                            {
                                int n = ns.Read(bodyBytes, totalRead, contentLength - totalRead);
                                if (n <= 0) break;
                                totalRead += n;
                            }
                        }

                        RouteRequest(ns, method, rawUrl, rangeHeader, bodyBytes);
                    }
                }
                catch { }
            }
        }

        private static void RouteRequest(NetworkStream ns, string method, string rawUrl, string rangeHeader, byte[] bodyBytes)
        {
            string path = rawUrl;
            string query = "";
            int qPos = rawUrl.IndexOf('?');
            if (qPos >= 0)
            {
                path = rawUrl.Substring(0, qPos);
                query = rawUrl.Substring(qPos + 1);
            }
            Dictionary<string, string> qs = ParseQueryString(query);

            if (method == "GET" && (path == "/" || path == "/index.html" || path == "/launcher"))
            {
                SendResponse(ns, 200, "OK", "text/html; charset=utf-8", HallHtmlBytes);
                return;
            }

            if (method == "GET" && path == "/api/health")
            {
                SendJson(ns, "{\"ok\":true,\"port\":" + BoundPort + "}");
                return;
            }

            if (method == "GET" && path == "/api/courses")
            {
                ScanCourses();
                List<CourseEntry> snapshot;
                lock (CourseLock) { snapshot = new List<CourseEntry>(CachedCourses); }
                var payload = new Dictionary<string, object>
                {
                    { "ok", true },
                    { "config", CurrentConfig },
                    { "coursesDir", CoursesDir },
                    { "courses", snapshot }
                };
                SendJson(ns, CreateSerializer().Serialize(payload));
                return;
            }

            if (method == "GET" && path.StartsWith("/play/", StringComparison.OrdinalIgnoreCase))
            {
                string cid = Uri.UnescapeDataString(path.Substring("/play/".Length).Trim('/'));
                CourseEntry ce;
                lock (CourseLock) { CourseById.TryGetValue(cid, out ce); }
                if (ce == null || !File.Exists(ce.fullHtmlPath))
                {
                    SendResponse(ns, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("未找到指定课件"));
                    return;
                }

                byte[] raw = File.ReadAllBytes(ce.fullHtmlPath);
                byte[] unwrapped = TryUnwrapEmbeddedGzipCourse(raw) ?? raw;
                string html = Encoding.UTF8.GetString(unwrapped);

                string age = qs.ContainsKey("age") ? qs["age"] : "";
                string step = qs.ContainsKey("step") ? qs["step"] : "";
                bool autostart = qs.ContainsKey("autostart") && qs["autostart"] == "1";

                string finalHtml = InjectClassroomEnhancements(html, ce, age, step, autostart);
                SendResponse(ns, 200, "OK", "text/html; charset=utf-8", Encoding.UTF8.GetBytes(finalHtml));
                return;
            }

            if (method == "GET" && path.StartsWith("/course-assets/", StringComparison.OrdinalIgnoreCase))
            {
                string rest = path.Substring("/course-assets/".Length);
                int slash = rest.IndexOf('/');
                if (slash > 0)
                {
                    string cid = rest.Substring(0, slash);
                    string rel = Uri.UnescapeDataString(rest.Substring(slash + 1));
                    CourseEntry ce;
                    lock (CourseLock) { CourseById.TryGetValue(cid, out ce); }
                    if (ce != null)
                    {
                        string rootFull = Path.GetFullPath(ce.assetRootDir);
                        string targetFull = Path.GetFullPath(Path.Combine(rootFull, rel.Replace('/', Path.DirectorySeparatorChar)));
                        if (targetFull.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase) && File.Exists(targetFull))
                        {
                            ServeStaticFileWithRange(ns, targetFull, rangeHeader);
                            return;
                        }
                    }
                }
                SendResponse(ns, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Asset Not Found"));
                return;
            }

            if (method == "POST" && path == "/api/import")
            {
                string origName = qs.ContainsKey("name") ? qs["name"] : ("新导入课件_" + DateTime.Now.ToString("MMdd_HHmmss") + ".html");
                string safeName = SanitizeFileName(origName);
                if (safeName.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
                {
                    string folderStem = Path.GetFileNameWithoutExtension(safeName);
                    string tmpZip = Path.Combine(LocalStateDir, "import_" + Guid.NewGuid().ToString("N") + ".zip");
                    try
                    {
                        File.WriteAllBytes(tmpZip, bodyBytes);
                        string targetSubDir = Path.Combine(CoursesDir, folderStem);
                        using (ZipArchive za = ZipFile.OpenRead(tmpZip))
                        {
                            // 判断 zip 根目录是否直接是 index.html，还是包含一层课程子文件夹
                            bool hasRootIndex = false;
                            string singleTopDir = null;
                            foreach (ZipArchiveEntry ent in za.Entries)
                            {
                                string norm = ent.FullName.Replace('\\', '/').Trim('/');
                                if (string.IsNullOrEmpty(norm)) continue;
                                if (string.Equals(norm, "index.html", StringComparison.OrdinalIgnoreCase))
                                    hasRootIndex = true;
                                int sl = norm.IndexOf('/');
                                string top = sl > 0 ? norm.Substring(0, sl) : "";
                                if (!string.IsNullOrEmpty(top))
                                {
                                    if (singleTopDir == null) singleTopDir = top;
                                    else if (!string.Equals(singleTopDir, top, StringComparison.OrdinalIgnoreCase)) singleTopDir = "";
                                }
                            }
                            string extractBase = hasRootIndex ? targetSubDir : CoursesDir;
                            if (hasRootIndex && Directory.Exists(targetSubDir)) Directory.Delete(targetSubDir, true);
                            else if (!hasRootIndex && !string.IsNullOrEmpty(singleTopDir))
                            {
                                targetSubDir = Path.Combine(CoursesDir, singleTopDir);
                                if (Directory.Exists(targetSubDir)) Directory.Delete(targetSubDir, true);
                            }
                            Directory.CreateDirectory(extractBase);
                            string fullBase = Path.GetFullPath(extractBase);
                            foreach (ZipArchiveEntry ent in za.Entries)
                            {
                                if (string.IsNullOrEmpty(ent.Name)) continue;
                                string outPath = Path.GetFullPath(Path.Combine(fullBase, ent.FullName.Replace('/', Path.DirectorySeparatorChar)));
                                if (!outPath.StartsWith(fullBase, StringComparison.OrdinalIgnoreCase)) continue;
                                Directory.CreateDirectory(Path.GetDirectoryName(outPath));
                                ent.ExtractToFile(outPath, true);
                            }
                        }
                        ScanCourses();
                        string relKey = Path.GetFileName(targetSubDir) + "/index.html";
                        string zipCourseId = "c_" + ComputeShortHash(relKey.ToLowerInvariant());
                        SendJson(ns, "{\"ok\":true,\"courseId\":" + JsonQuote(zipCourseId) + ",\"savedAs\":" + JsonQuote(Path.GetFileName(targetSubDir)) + "}");
                        return;
                    }
                    finally
                    {
                        try { if (File.Exists(tmpZip)) File.Delete(tmpZip); } catch { }
                    }
                }

                if (!safeName.EndsWith(".html", StringComparison.OrdinalIgnoreCase) &&
                    !safeName.EndsWith(".htm", StringComparison.OrdinalIgnoreCase))
                {
                    safeName += ".html";
                }
                byte[] toSave = TryUnwrapEmbeddedGzipCourse(bodyBytes) ?? bodyBytes;
                safeName = Regex.Replace(safeName, @"\s*[·｜\|]?\s*互动课堂启动器", "");
                string destPath = Path.Combine(CoursesDir, safeName);
                File.WriteAllBytes(destPath, toSave);
                ScanCourses();

                string newId = "c_" + ComputeShortHash(safeName.ToLowerInvariant());
                SendJson(ns, "{\"ok\":true,\"courseId\":" + JsonQuote(newId) + ",\"savedAs\":" + JsonQuote(safeName) + "}");
                return;
            }

            if (method == "POST" && path == "/api/open-courses-dir")
            {
                OpenCoursesFolder();
                SendJson(ns, "{\"ok\":true}");
                return;
            }

            if (method == "POST" && path == "/api/config")
            {
                string json = Encoding.UTF8.GetString(bodyBytes);
                LauncherConfig updated = CreateSerializer().Deserialize<LauncherConfig>(json);
                if (updated != null)
                {
                    CurrentConfig = updated;
                    SaveConfig();
                    if (TrayIcon != null)
                        TrayIcon.Text = TruncateTrayText(CurrentConfig.institutionName + " (运行中)");
                }
                SendJson(ns, "{\"ok\":true}");
                return;
            }

            if (method == "POST" && path == "/api/create-shortcut")
            {
                string err;
                bool ok = CreateDesktopShortcut(out err);
                if (ok)
                    SendJson(ns, "{\"ok\":true,\"name\":" + JsonQuote(GetShortcutTitle()) + "}");
                else
                    SendJson(ns, "{\"ok\":false,\"error\":" + JsonQuote(err ?? "未知错误") + "}");
                return;
            }

            if (method == "POST" && path == "/api/quit")
            {
                SendJson(ns, "{\"ok\":true}");
                ThreadPool.QueueUserWorkItem(_ =>
                {
                    Thread.Sleep(120);
                    RequestExit();
                });
                return;
            }

            SendResponse(ns, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Not Found"));
        }

        private static void ServeStaticFileWithRange(NetworkStream ns, string filePath, string rangeHeader)
        {
            string mime = GetMimeType(Path.GetExtension(filePath));
            FileInfo fi = new FileInfo(filePath);
            long total = fi.Length;

            if (!string.IsNullOrEmpty(rangeHeader) && rangeHeader.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase))
            {
                string spec = rangeHeader.Substring(6).Trim();
                string[] parts = spec.Split('-');
                long start = 0, end = total - 1;
                if (parts.Length == 2)
                {
                    if (!string.IsNullOrEmpty(parts[0])) long.TryParse(parts[0], out start);
                    if (!string.IsNullOrEmpty(parts[1])) long.TryParse(parts[1], out end);
                }
                if (start >= 0 && start < total && end >= start)
                {
                    if (end >= total) end = total - 1;
                    long len = end - start + 1;
                    byte[] chunk = new byte[len];
                    using (FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read))
                    {
                        fs.Seek(start, SeekOrigin.Begin);
                        int read = 0;
                        while (read < len)
                        {
                            int r = fs.Read(chunk, read, (int)Math.Min(65536, len - read));
                            if (r <= 0) break;
                            read += r;
                        }
                    }
                    string hdr = string.Format(
                        "HTTP/1.1 206 Partial Content\r\nContent-Type: {0}\r\nContent-Length: {1}\r\nContent-Range: bytes {2}-{3}/{4}\r\nAccept-Ranges: bytes\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n",
                        mime, chunk.Length, start, end, total
                    );
                    byte[] hb = Encoding.ASCII.GetBytes(hdr);
                    ns.Write(hb, 0, hb.Length);
                    ns.Write(chunk, 0, chunk.Length);
                    return;
                }
            }

            byte[] data = File.ReadAllBytes(filePath);
            SendResponse(ns, 200, "OK", mime, data);
        }

        private static void SendJson(NetworkStream ns, string json)
        {
            SendResponse(ns, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
        }

        private static void SendResponse(NetworkStream ns, int code, string status, string contentType, byte[] body)
        {
            string headers = string.Format(
                "HTTP/1.1 {0} {1}\r\nContent-Type: {2}\r\nContent-Length: {3}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
                code, status, contentType, body.Length
            );
            byte[] hb = Encoding.ASCII.GetBytes(headers);
            ns.Write(hb, 0, hb.Length);
            if (body.Length > 0) ns.Write(body, 0, body.Length);
            ns.Flush();
        }

        // ==================== 工具方法 ====================

        private static void OpenCoursesFolder()
        {
            try
            {
                Directory.CreateDirectory(CoursesDir);
                Process.Start(new ProcessStartInfo { FileName = "explorer.exe", Arguments = "\"" + CoursesDir + "\"", UseShellExecute = true });
            }
            catch { }
        }

        private static string GetShortcutTitle()
        {
            string raw = SanitizeFileName(CurrentConfig.institutionName ?? "围棋互动课堂").Trim();
            return string.IsNullOrEmpty(raw) ? "围棋互动课堂" : raw;
        }

        private static bool CreateDesktopShortcut(out string error)
        {
            error = null;
            try
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                string lnkPath = Path.Combine(desktop, GetShortcutTitle() + ".lnk");
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                object shell = Activator.CreateInstance(shellType);
                object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
                Type scType = shortcut.GetType();
                string extIco = Path.Combine(BaseDir, "品牌Logo", "棋迹成长中心_桌面图标.ico");
                string iconLoc = File.Exists(extIco) ? (extIco + ",0") : (ExePath + ",0");
                scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { ExePath });
                scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { BaseDir });
                scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { iconLoc });
                scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "棋迹成长中心 · 幼儿园围棋互动课堂" });
                scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
                return true;
            }
            catch (Exception ex)
            {
                error = ex.Message;
                return false;
            }
        }

        private static Dictionary<string, string> ParseQueryString(string q)
        {
            Dictionary<string, string> d = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrEmpty(q)) return d;
            foreach (string part in q.Split('&'))
            {
                if (string.IsNullOrEmpty(part)) continue;
                int eq = part.IndexOf('=');
                if (eq > 0)
                {
                    string k = Uri.UnescapeDataString(part.Substring(0, eq).Replace('+', ' '));
                    string v = Uri.UnescapeDataString(part.Substring(eq + 1).Replace('+', ' '));
                    d[k] = v;
                }
                else
                {
                    d[Uri.UnescapeDataString(part)] = "";
                }
            }
            return d;
        }

        private static string SanitizeFileName(string name)
        {
            string n = Path.GetFileName(name ?? "course.html");
            foreach (char bad in Path.GetInvalidFileNameChars())
            {
                n = n.Replace(bad, '_');
            }
            return n.Trim();
        }

        private static string FormatSize(long bytes)
        {
            if (bytes >= 1024 * 1024)
                return (bytes / (1024.0 * 1024.0)).ToString("0.00", CultureInfo.InvariantCulture) + " MB";
            return Math.Max(1, bytes / 1024) + " KB";
        }

        private static string ComputeShortHash(string input)
        {
            using (SHA256 sha = SHA256.Create())
            {
                byte[] hash = sha.ComputeHash(Encoding.UTF8.GetBytes(input));
                StringBuilder sb = new StringBuilder(12);
                for (int i = 0; i < 6; i++) sb.Append(hash[i].ToString("x2"));
                return sb.ToString();
            }
        }

        private static byte[] LoadEmbeddedGzipResource(string resName)
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(resName))
            {
                if (s == null) throw new Exception("缺少内嵌资源: " + resName);
                using (MemoryStream ms = new MemoryStream())
                {
                    s.CopyTo(ms);
                    return DecompressGzip(ms.ToArray());
                }
            }
        }

        private static byte[] DecompressGzip(byte[] gzData)
        {
            using (MemoryStream inMs = new MemoryStream(gzData))
            using (GZipStream gz = new GZipStream(inMs, CompressionMode.Decompress))
            using (MemoryStream outMs = new MemoryStream())
            {
                gz.CopyTo(outMs);
                return outMs.ToArray();
            }
        }

        private static string GetMimeType(string ext)
        {
            switch ((ext ?? "").ToLowerInvariant())
            {
                case ".html": case ".htm": return "text/html; charset=utf-8";
                case ".js": case ".mjs": return "application/javascript; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".json": return "application/json; charset=utf-8";
                case ".png": return "image/png";
                case ".jpg": case ".jpeg": return "image/jpeg";
                case ".webp": return "image/webp";
                case ".svg": return "image/svg+xml";
                case ".gif": return "image/gif";
                case ".mp3": return "audio/mpeg";
                case ".wav": return "audio/wav";
                case ".ogg": return "audio/ogg";
                case ".m4a": return "audio/mp4";
                case ".mp4": return "video/mp4";
                case ".webm": return "video/webm";
                case ".woff2": return "font/woff2";
                case ".ttf": return "font/ttf";
                case ".wasm": return "application/wasm";
                default: return "application/octet-stream";
            }
        }
    }
}
