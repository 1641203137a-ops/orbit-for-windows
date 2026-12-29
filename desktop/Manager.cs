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
    internal static string Nearby(){return Path.Combine(Path.GetDirectoryName(SelfUpdate.Entry),Official);}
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
                case "orbitUpdate":CheckOrbit(true);return true;
                case "orbitReady":SelfUpdate.Ready();CheckOrbit(false);return true;
                case "orbitOn":AutoSetting(true);return true;
                case "orbitOff":AutoSetting(false);return true;
                case "release":OpenOfficial("https://github.com/1641203137a-ops/orbit-for-windows/releases/latest");return true;
                case "store":OpenOfficial("ms-windows-store://pdp/?ProductId=9PLM9XGG6VKS");return true;
                case "official":OpenOfficial("https://chatgpt.com/download/");return true;
                case "doubao":OpenOfficial("https://www.doubao.com/chat/");return true;
                case "deepseek":OpenOfficial("https://chat.deepseek.com/");return true;
                case "qwen":OpenOfficial("https://www.qianwen.com/");return true;
                case "claude":OpenOfficial("https://claude.com/download");return true;
                case "lm":OpenOfficial("https://lmstudio.ai/download");return true;
                case "learn:signup":OpenOfficial("https://support.google.com/accounts/answer/27441?hl=zh-Hans&co=GENIE.Platform%3DAndroid");return true;
                case "learn:recovery":OpenOfficial("https://support.google.com/accounts/answer/183723?hl=zh-Hans");return true;
                case "learn:two":OpenOfficial("https://support.google.com/accounts/answer/185839?hl=zh-Hans");return true;
                case "learn:backup":OpenOfficial("https://support.google.com/accounts/answer/1187538?hl=zh-Hans");return true;
                case "learn:recover":OpenOfficial("https://support.google.com/accounts/answer/7682439?hl=zh-Hans");return true;
                case "learn:purchase":OpenOfficial("https://support.google.com/googleplay/answer/1626831?hl=zh-Hans");return true;
                case "learn:orders":OpenOfficial("https://support.google.com/googleplay/answer/2850369?hl=zh-Hans");return true;
                case "learn:cancel":OpenOfficial("https://support.google.com/googleplay/answer/7018481?hl=zh-Hans");return true;
                case "learn:mfa":OpenOfficial("https://help.openai.com/en/articles/7967234");return true;
                case "learn:verify":OpenOfficial("https://help.openai.com/en/articles/9889414");return true;
                case "learn:devices":OpenOfficial("https://help.openai.com/en/articles/10471989");return true;
                case "learn:trouble":OpenOfficial("https://help.openai.com/en/articles/7996703");return true;
                case "learn:secure":OpenOfficial("https://help.openai.com/en/articles/8304786");return true;
                case "learn:identity":OpenOfficial("https://support.google.com/accounts/answer/7299973?hl=zh-Hans");return true;
                case "learn:sensitive":OpenOfficial("https://support.google.com/accounts/answer/7162782?hl=zh-Hans");return true;
                case "learn:prompt":OpenOfficial("https://support.google.com/accounts/answer/7026266?hl=zh-Hans");return true;
                case "learn:phone":OpenOfficial("https://support.google.com/accounts/answer/114129?hl=zh-Hans");return true;
                case "learn:disabled":OpenOfficial("https://support.google.com/accounts/answer/40695?hl=zh-Hans");return true;
                case "learn:network":OpenOfficial("https://help.openai.com/en/articles/9247338");return true;
                case "learn:login":OpenOfficial("https://help.openai.com/en/articles/7426629");return true;
                case "learn:antihelp":OpenOfficial("https://antigravity.google/docs/troubleshooting/");return true;
                case "learn:antifaq":OpenOfficial("https://antigravity.google/docs/faq/");return true;
                case "learn:antilanguage":OpenOfficial("https://antigravity.google/docs/settings/");return true;
                case "learn:incognito":OpenOfficial("https://support.google.com/chrome/answer/95464?hl=zh-Hans");return true;
                case "learn:voxia":OpenOfficial("https://www.voxi.co.uk/activate/activate-free-sim?cid=indirect-sim");return true;
                case "learn:voxit":OpenOfficial("https://www.voxi.co.uk/terms-conditions");return true;
                case "learn:aone":OpenOfficial("https://www.a1.hr/tourist-offer/en");return true;
                case "learn:ggkeep":OpenOfficial("https://help.giffgaff.com/en/articles/242797-understanding-why-your-number-has-been-deactivated");return true;
                case "learn:ggterms":OpenOfficial("https://www.giffgaff.com/terms");return true;
                case "learn:threeprice":OpenOfficial("https://www.three.co.uk/content/dam/threedigital/terms-and-conditions/price-guides/latest-price-guides/newpaygplans-priceguide-29102026.pdf");return true;
                case "learn:threekeep":OpenOfficial("https://www.three.co.uk/support/pay-as-you-go.html");return true;
                case "learn:opphone":OpenOfficial("https://help.openai.com/en/articles/8983040");return true;
                case "learn:netwin":OpenOfficial("https://support.microsoft.com/zh-cn/windows/experience/connectivity-networking/fix-wi-fi-connection-issues-in-windows");return true;
                case "regions":OpenOfficial("https://help.openai.com/en/articles/7947663");return true;
            }
        }catch{Tell(new{cancelled=true});}
        return false;
    }
}
