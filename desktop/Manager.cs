using System;
using System.IO;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;

static class Packages {
    internal const string Official="ChatGPT-x64.msix";
    internal static string Nearby(){return Path.Combine(Application.StartupPath,Official);}
    internal static string SelectPath(string mode,IWin32Window owner){
        if(mode=="nearby")return Nearby();
        if(mode!="offline"&&mode!="export")return "";
        using(FileDialog d=mode=="export"?(FileDialog)new SaveFileDialog():new OpenFileDialog()){
            d.Filter="Windows 应用包 (*.msix)|*.msix";d.RestoreDirectory=true;
            if(mode=="export"){d.FileName=Official;d.Title="保存到空目录，已有文件不会被覆盖";}else d.Title="选择官方 ChatGPT x64 安装包";
            return d.ShowDialog(owner)==DialogResult.OK?d.FileName:null;
        }
    }
    internal static void Launch(){
        Process.Start(new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),@"shell:AppsFolder\OpenAI.Codex_2p2nqsd0c76g0!App"){UseShellExecute=true});
    }
    // Always available, including when WebView2 cannot start.
    internal static void Basic(){
        using(var f=new Form{Text="Orbit 星轨 · 简易安装",ClientSize=new Size(510,260),StartPosition=FormStartPosition.CenterScreen,Font=new Font("Microsoft YaHei UI",10),MaximizeBox=false,FormBorderStyle=FormBorderStyle.FixedDialog}){
            var msg=new Label{Left=20,Top=18,Width=470,Height=104,Text="无需打开官网。选择本地官方 MSIX 文件，校验通过后为当前用户安装。也可在线安装或保存到 U 盘。登录与在线功能仍需联网。"};
            f.Controls.Add(msg);
            bool working=false;
            string[] labels={"本地包安装","从官方源安装","备份安装包","启动 ChatGPT"};
            string[] modes={"offline","install","export","launch"};
            for(int i=0;i<labels.Length;i++){
                string mode=modes[i];
                var b=new Button{Text=labels[i],Left=20+240*(i%2),Top=128+54*(i/2),Width=226,Height=44};
                b.Click+=async delegate{
                    if(working)return;
                    try{
                        if(mode=="launch"){Packages.Launch();return;}
                        var path=SelectPath(mode,f);if(path==null)return;
                        working=true;foreach(Button bt in f.Controls.OfType<Button>())bt.Enabled=false;
                        msg.Text="请稍候…";
                        await Task.Run(()=>Updater.Run(mode,line=>{
                            var v=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(line);
                            f.BeginInvoke((Action)(()=>msg.Text=(string)v["message"]));
                        },path));
                    }catch(Exception){msg.Text="操作失败，请检查应用安装状态或文件权限。";}
                    finally{working=false;foreach(Button bt in f.Controls.OfType<Button>())bt.Enabled=true;}
                };
                f.Controls.Add(b);
            }
            f.FormClosing+=(s,e)=>{if(working && e.CloseReason==CloseReason.UserClosing)e.Cancel=true;};
            f.ShowDialog();
        }
    }
}

sealed partial class Orbit {
    static string Disk(){
        try{return (new DriveInfo(Path.GetPathRoot(Environment.SystemDirectory)).AvailableFreeSpace/1073741824L)+" GB";}catch{return "未读取";}
    }
    static string Ram(){
        try{var info=new Microsoft.VisualBasic.Devices.ComputerInfo();return Math.Round(info.TotalPhysicalMemory/1073741824.0)+" GB";}catch{return "未读取";}
    }
    static string Gpu(){
        try{
            using(var q=new System.Management.ManagementObjectSearcher("SELECT Name FROM Win32_VideoController")){
                using(var r=q.Get()){return String.Join(" / ",r.Cast<System.Management.ManagementObject>().Select(x=>Convert.ToString(x["Name"])).Take(2));}
            }
        }catch{return "未读取";}
    }
    async void SystemReport(){
        string runtime=environment.BrowserVersionString;
        var data=await Task.Run(()=>new{
            os=Environment.OSVersion.Version.Build>=22000?"Windows 11":"Windows "+Environment.OSVersion.Version.Major,
            build=Environment.OSVersion.Version.Build,arch=Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE"),
            ram=Ram(),disk=Disk(),gpu=Gpu(),runtime=runtime,nearby=File.Exists(Packages.Nearby()),
            legacy=File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup),"Orbit-Codex-Daily.lnk"))
        });
        Tell(new{systemInfo=data});
    }
    async void CheckOrbit(){
        string label="无法检查 Orbit 更新",url="";
        try{
            string text=await Task.Run(()=>Request("https://api.github.com/repos/1641203137a-ops/orbit-for-windows/releases/latest",false));
            var release=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(text);
            Version other;
            string tag=Convert.ToString(release["tag_name"]).TrimStart('v');
            if(Version.TryParse(tag,out other)){
                bool fresh=other>typeof(Orbit).Assembly.GetName().Version;
                label=fresh?"发现公开版 "+other:"公开版 "+other+" · 暂无更高版本";
                if(fresh)url="release";
            }
        }catch{}
        Tell(new{orbitUpdate=label,newRelease=url!=""});
    }
    bool Extra(string action){
        try{
            switch(action){
                case "local":case "verify":case "offline":case "nearby":case "export":
                    if(busy){Tell(new{wait=true});return true;}
                    string path=Packages.SelectPath(action,this);
                    if(path==null){Tell(new{cancelled=true});return true;}
                    if(action=="verify")path=Packages.Nearby();
                    Execute(action=="nearby"?"offline":action,path);return true;
                case "launch":Packages.Launch();return true;
                case "system":SystemReport();return true;
                case "orbitUpdate":CheckOrbit();return true;
                case "release":OpenOfficial("https://github.com/1641203137a-ops/orbit-for-windows/releases/latest");return true;
                case "store":OpenOfficial("ms-windows-store://pdp/?ProductId=9PLM9XGG6VKS");return true;
                case "official":OpenOfficial("https://chatgpt.com/download/");return true;
                case "doubao":OpenOfficial("https://www.doubao.com/chat/");return true;
                case "deepseek":OpenOfficial("https://chat.deepseek.com/");return true;
                case "qwen":OpenOfficial("https://www.qianwen.com/");return true;
                case "claude":OpenOfficial("https://claude.com/download");return true;
                case "lm":OpenOfficial("https://lmstudio.ai/download");return true;
                case "regions":OpenOfficial("https://help.openai.com/en/articles/7947663");return true;
            }
        }catch{Tell(new{cancelled=true});}
        return false;
    }
}
