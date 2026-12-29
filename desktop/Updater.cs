using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;

static class Updater {
    public static int Run(string mode, Action<string> send,string path="") {
        try {
            var ps = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),
              "-NoLogo -NoProfile -NonInteractive -Command \"[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Console]::InputEncoding=[Text.Encoding]::UTF8; & ([scriptblock]::Create([Console]::In.ReadToEnd()))\"");
            ps.EnvironmentVariables["PSModulePath"]=Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\Modules");
            ps.EnvironmentVariables["ORBIT_PATH"]=path;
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
    public static int Background(string mode) {
        string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Orbit");
        Directory.CreateDirectory(dir);
        string log=Path.Combine(dir,"last-"+mode+".json");
        return Run(mode,delegate(string line){File.WriteAllText(log,line,Encoding.UTF8);},mode=="verify"?Packages.Nearby():"");
    }
}
sealed partial class Orbit {
    bool busy,writing;
    async void Execute(string mode,string path="") {
        if(busy){Tell(new{wait=true});return;}
        busy=true;writing=mode=="install"||mode=="offline"||mode=="export";string result=null;
        try{
            await Task.Run(()=>Updater.Run(mode,delegate(string line){
                if(!line.Contains("\"state\":\"busy\"")){result=line;return;}
                if(!closing && !IsDisposed) BeginInvoke((Action)(()=>{if(!closing && page!=null)page.PostWebMessageAsJson(line);}));
            },path));
        }finally{busy=false;writing=false;}
        if(result!=null && !closing && !IsDisposed && page!=null)page.PostWebMessageAsJson(result);
    }
}
