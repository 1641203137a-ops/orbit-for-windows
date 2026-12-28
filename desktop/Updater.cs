using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;

static class Updater {
    public static int Run(string mode, Action<string> send) {
        try {
            var ps = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),
              "-NoLogo -NoProfile -NonInteractive -Command \"[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Console]::InputEncoding=[Text.Encoding]::UTF8; & ([scriptblock]::Create([Console]::In.ReadToEnd()))\"");
            ps.EnvironmentVariables["PSModulePath"]=Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\Modules");
            ps.EnvironmentVariables["ORBIT_MODE"]=mode;
            ps.EnvironmentVariables["ORBIT_EXE"]=Application.ExecutablePath;
            ps.UseShellExecute=false; ps.CreateNoWindow=true;
            ps.RedirectStandardInput=true; ps.RedirectStandardOutput=true; ps.RedirectStandardError=true;
            ps.StandardOutputEncoding=Encoding.UTF8;
            using (var p=Process.Start(ps)) {
                var errors=p.StandardError.ReadToEndAsync();
                byte[] code=App.Asset("Update.ps1");
                p.StandardInput.BaseStream.Write(code,0,code.Length);
                p.StandardInput.Close();
                string line; bool received=false;
                while((line=p.StandardOutput.ReadLine())!=null) {
                    if(line.StartsWith("{")){send(line);received=true;}
                }
                p.WaitForExit();
                if(!received || errors.Result.Length>0 && p.ExitCode!=0) throw new IOException();
                return p.ExitCode;
            }
        } catch(Exception) {
            send("{\"state\":\"error\",\"message\":\"无法运行更新检查，请确认 Windows PowerShell 和 AppX 组件可用。\"}");
            return 1;
        }
    }
    public static void Watch() {
        bool first;
        using(var single=new System.Threading.Mutex(true,@"Local\OrbitCodexDaily1",out first)){
            if(!first)return;
            string shortcut=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup),"Orbit-Codex-Daily.lnk");
            string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Orbit");
            Directory.CreateDirectory(dir);
            string log=Path.Combine(dir,"last-auto.json");
            DateTime retry=DateTime.MinValue;
            while(File.Exists(shortcut)){
                var due=DateTime.Today.AddHours(12);
                if(DateTime.Now<due)due=due.AddDays(-1);
                if(DateTime.Now>=retry && (!File.Exists(log)||File.GetLastWriteTime(log)<due || File.ReadAllText(log).Contains("\"state\":\"error\"") || File.ReadAllText(log).Contains("\"state\":\"busy\""))){
                    retry=DateTime.Now.AddHours(1);
                    Background("auto");
                }
                System.Threading.Thread.Sleep(10000);
            }
        }
    }
    public static int Background(string mode) {
        string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Orbit");
        Directory.CreateDirectory(dir);
        string log=Path.Combine(dir,"last-"+mode+".json");
        return Run(mode,delegate(string line){File.WriteAllText(log,line,Encoding.UTF8);});
    }
}
sealed partial class Orbit {
    bool busy;
    async void Execute(string mode) {
        if(busy)return;
        busy=true;
        try{
            await Task.Run(()=>Updater.Run(mode,delegate(string line){
                if(!closing && !IsDisposed) BeginInvoke((Action)(()=>{if(!closing && page!=null)page.PostWebMessageAsJson(line);}));
            }));
        }finally{busy=false;}
    }
}


