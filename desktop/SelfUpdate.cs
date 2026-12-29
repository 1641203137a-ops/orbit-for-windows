using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Web.Script.Serialization;

static class SelfUpdate {
    const string Repo="1641203137a-ops/orbit-for-windows";
    static readonly Version Current=typeof(App).Assembly.GetName().Version;
    static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Orbit","updates-v1");
    static readonly string OptOut=Path.Combine(Root,"disabled");
    static readonly string Stamp=Path.Combine(Root,"checked");
    static readonly string Original=Environment.GetEnvironmentVariable("ORBIT_BOOT_EXE");
    internal static bool Child;
    internal static string Entry {get{return Child && !String.IsNullOrEmpty(Original)?Original:Application.ExecutablePath;}}
    internal static bool Enabled {get{return !File.Exists(OptOut);}}
    internal static void Set(bool enable){
        Directory.CreateDirectory(Root);
        if(enable)File.Delete(OptOut);else File.WriteAllText(OptOut,"");
    }
    static string Hash(Stream s){
        using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(s)).Replace("-","");
    }
    static string Folder(Version v){return Path.Combine(Root,v.ToString());}
    static bool Verified(string folder,Version version,Stream file){
        if(version<=Current || file.Length<1024 || file.Length>33554432)return false;
        string sig=Path.Combine(folder,"Orbit.exe.sig");
        if(new FileInfo(sig).Length>1024)return false;
        byte[] data=Encoding.ASCII.GetBytes("Orbit/"+version+"/"+Hash(file));
        using(var rsa=new RSACryptoServiceProvider()){
            rsa.PersistKeyInCsp=false;
            rsa.FromXmlString(Encoding.ASCII.GetString(App.Asset("release.pub")));
            if(!rsa.VerifyData(data,"SHA256",Convert.FromBase64String(File.ReadAllText(sig))))return false;
        }
        var name=System.Reflection.AssemblyName.GetAssemblyName(Path.Combine(folder,"Orbit.exe"));
        return name.Name=="Orbit" && name.Version==version;
    }
    static IEnumerable<Version> Versions(){
        if(!Directory.Exists(Root))return new Version[0];
        return Directory.GetDirectories(Root).Select(d=>{
            Version v;string n=Path.GetFileName(d);
            return Version.TryParse(n,out v)&&v.ToString()==n?v:null;
        }).Where(v=>v!=null&&v>Current).OrderByDescending(v=>v);
    }
    // Keep the portable entry point intact, including its icon and offline package location.
    internal static bool StartCached(){
        try{
            foreach(var v in Versions()){
                string dir=Folder(v),path=Path.Combine(dir,"Orbit.exe");
                try{
                    using(var file=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)){
                        if(!Verified(dir,v,file))continue;
                        string marker=Path.Combine(dir,"starting");
                        if(File.Exists(marker)){
                            if(DateTime.UtcNow-File.GetLastWriteTimeUtc(marker)>TimeSpan.FromSeconds(60))continue;
                            return false;
                        }
                        var psi=new ProcessStartInfo(path,"--orbit-child"){UseShellExecute=false,WorkingDirectory=dir};
                        psi.EnvironmentVariables["ORBIT_BOOT_EXE"]=Application.ExecutablePath;
                        psi.EnvironmentVariables["ORBIT_THEME"]="";
                        try{
                            using(var art=typeof(App).Assembly.GetManifestResourceStream("cover.png")){
                                if(art!=null){
                                    var img=Path.Combine(Root,"cover.png");
                                    using(var ms=new MemoryStream()){
                                        art.CopyTo(ms);ms.Position=0;
                                        string hash=Hash(ms);
                                        if(!File.Exists(img)||!Matches(img,hash))File.WriteAllBytes(img,ms.ToArray());
                                        psi.EnvironmentVariables["ORBIT_THEME"]=hash;
                                    }
                                }
                            }
                        }catch{continue;}
                        using(File.Open(marker,FileMode.CreateNew,FileAccess.Write)){}
                        using(var p=Process.Start(psi)){
                            if(!p.WaitForExit(1500)||!File.Exists(marker))return true;
                        }
                    }
                }catch{}
            }
        }catch{}
        return false;
    }
    static bool Matches(string path,string expected){
        using(var f=File.OpenRead(path))return Hash(f)==expected;
    }
    internal static byte[] Page(){
        var html=App.Asset("index.html");
        try{
            byte[] img=null;
            using(var art=typeof(App).Assembly.GetManifestResourceStream("cover.png")){
                if(art!=null)img=App.Asset("cover.png");
                else if(Child){
                    var path=Path.Combine(Root,"cover.png");
                    string hash=Environment.GetEnvironmentVariable("ORBIT_THEME");
                    if(!String.IsNullOrEmpty(hash)&&Matches(path,hash))img=File.ReadAllBytes(path);
                }
            }
            if(img!=null){
                string s=Encoding.UTF8.GetString(html);
                int a=s.IndexOf("<aside "),b=s.IndexOf("</aside>",a);
                string cover="<aside class=\"cover\"><div class=\"images\"><img class=\"on\" data-page=\"2\" src=\"data:image/png;base64,"+Convert.ToBase64String(img)+"\"></div><div class=\"brand\" style=\"font-size:32px;font-weight:700\">Orbit</div>";
                return Encoding.UTF8.GetBytes(s.Substring(0,a)+cover+s.Substring(b));
            }
        }catch{}
        return html;
    }
    internal static void Ready(){
        if(!Child)return;
        try{File.Delete(Path.Combine(Application.StartupPath,"starting"));}catch{}
    }
    static void Download(string url,string target,int limit){
        var psi=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"curl.exe"),
            "-q -fsSL --proto =https --proto-redir =https --max-redirs 5 --connect-timeout 6 --max-time 100 --max-filesize "+limit+" --output \""+target+"\" "+url){
            UseShellExecute=false,CreateNoWindow=true};
        using(var p=Process.Start(psi)){
            p.WaitForExit();
            if(p.ExitCode!=0||new FileInfo(target).Length>limit)throw new IOException();
        }
    }
    static string Stage(Version version,string tag,bool manual){
        string dir=Folder(version),tmp=Path.Combine(Root,Guid.NewGuid().ToString("N"));
        if(Directory.Exists(dir)){
            if(File.Exists(Path.Combine(dir,"starting")))return "新版启动未确认，已保留原版。请等待下一版";
            using(var f=File.OpenRead(Path.Combine(dir,"Orbit.exe"))){
                if(Verified(dir,version,f))return "已准备 "+tag+"，下次打开生效";
            }
            return "缓存校验失败，继续使用原版";
        }
        Directory.CreateDirectory(tmp);
        try{
            string url="https://github.com/"+Repo+"/releases/download/"+tag+"/Orbit.exe";
            string path=Path.Combine(tmp,"Orbit.exe");
            Download(url+".sig",path+".sig",1024);
            Download(url,path,33554432);
            using(var f=File.OpenRead(path)){
                if(!Verified(tmp,version,f))return "更新签名或版本不符，已拒绝";
            }
            if(!manual&&!Enabled)return "已关闭自动更新";
            Directory.Move(tmp,dir);
            return "已准备 "+tag+"，下次打开生效";
        }finally{
            if(Directory.Exists(tmp)){
                File.Delete(Path.Combine(tmp,"Orbit.exe"));
                File.Delete(Path.Combine(tmp,"Orbit.exe.sig"));
                Directory.Delete(tmp);
            }
        }
    }
    internal static string Check(bool manual,Func<string,string> get){
        try{
            Directory.CreateDirectory(Root);
            if(!manual){
                if(!Enabled)return "自动更新已关闭";
                var age=DateTime.UtcNow-File.GetLastWriteTimeUtc(Stamp);
                if(age>=TimeSpan.Zero&&age<TimeSpan.FromHours(24))return "今天已检查";
            }
            var json=get("https://api.github.com/repos/"+Repo+"/releases/latest");
            var release=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(json);
            string tag=(string)release["tag_name"];
            Version v;
            if((bool)release["draft"]||(bool)release["prerelease"]||!tag.StartsWith("v")||
                !Version.TryParse(tag.Substring(1),out v)||tag!="v"+v.ToString()||v.Build<0)throw new IOException();
            if(v.Revision<0)v=new Version(v.Major,v.Minor,v.Build,0);
            string result=v<=Current?"无需更新，公开版 "+tag:Stage(v,tag,manual);
            File.WriteAllText(Stamp,tag);
            return result;
        }catch{return "未能获取已签名更新，继续使用当前版本";}
    }
}
sealed partial class Orbit {
    bool updating;
    async void CheckOrbit(bool manual){
        if(updating)return;
        updating=true;
        Tell(new{orbitUpdate="正在检查并下载可用更新…",checking=true,enabled=SelfUpdate.Enabled});
        string message=await Task.Run(()=>SelfUpdate.Check(manual,u=>Request(u,false)));
        updating=false;
        Tell(new{orbitUpdate=message,checking=false,enabled=SelfUpdate.Enabled});
    }
    void AutoSetting(bool value){
        try{SelfUpdate.Set(value);Tell(new{orbitUpdate=value?"自动更新已开启":"自动更新已关闭",checking=updating,enabled=SelfUpdate.Enabled});}
        catch{Tell(new{orbitUpdate="无法保存设置",checking=updating,enabled=SelfUpdate.Enabled});}
    }
}
