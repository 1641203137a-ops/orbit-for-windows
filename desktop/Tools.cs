using System;
using System.IO;

using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Globalization;
using System.Collections.Generic;
using System.Linq;

sealed partial class Orbit {
    static readonly string[] Sites={"https://chatgpt.com/","https://gemini.google.com/","https://www.doubao.com/chat/","https://chat.deepseek.com/"};
    static readonly string[] StatusPages={"https://status.openai.com/","https://www.google.com/appsstatus/dashboard/"};
    static readonly string[] Labels={"ChatGPT","Gemini","豆包","DeepSeek"};
    static readonly string SaveFolder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Orbit");
    static readonly CultureInfo Inv=CultureInfo.InvariantCulture;
    void Tell(object data){
        if(!closing && !IsDisposed && page!=null)page.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(data));
    }
    static string Request(string url,bool site){
        string curl=Path.Combine(Environment.SystemDirectory,"curl.exe");
        string args="-q -s -A Orbit/2.3 --connect-timeout 5 --max-time 10 --max-filesize 8000000 "+
            (site?"-w %{http_code}|%{time_starttransfer} -o NUL ":"--fail ")+url;
        var info=new System.Diagnostics.ProcessStartInfo(curl,args){
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8};
        using(var process=System.Diagnostics.Process.Start(info)){
            string text=process.StandardOutput.ReadToEnd();
            process.WaitForExit();
            if(site && process.ExitCode==28)return "连接超时";
            if(site && process.ExitCode==6)return "域名解析失败";
            if(site && process.ExitCode!=0)return "暂时连不上";
            if(process.ExitCode!=0)throw new IOException();
            return text;
        }
    }
    static string Reach(int id){
        try{
            string result=Request(Sites[id],true);
            int code; double seconds;
            var pieces=result.Split('|');
            if(!int.TryParse(pieces[0],out code))return result;
            string timing=pieces.Length==2&&double.TryParse(pieces[1],NumberStyles.Float,Inv,out seconds)
                ?" · "+Math.Round(seconds*1000).ToString(Inv)+" ms":"";
            if(code>=200 && code<300)return "网站有响应"+timing;
            if(code>=300 && code<400)return "网站有响应，需跳转"+timing;
            return "访问受限或出错 ("+code+")";
        }catch{return "无法检测，请用浏览器查看";}
    }
    static string Service(int id){
        try{
            string text=Request(StatusPages[id]+(id==0?"api/v2/summary.json":"incidents.json"),false);
            {
                var js=new JavaScriptSerializer(){MaxJsonLength=8000000};

                if(id==0){
                    var root=js.Deserialize<Dictionary<string,object>>(text);
                    var summary=(Dictionary<string,object>)root["status"];
                    return (string)summary["indicator"]=="none"?"OpenAI 未报告异常":"OpenAI 有服务事件";
                }
                var incidents=js.Deserialize<List<Incident>>(text);
                if(incidents==null || incidents.Count==0 || !incidents.Any(i=>i.affected_products!=null))return "请查看官方公告";
                return incidents.Any(i=>String.IsNullOrEmpty(i.end) && i.affected_products!=null && i.affected_products.Any(p=>p.title=="Gemini"))?"Gemini 有服务事件":"Gemini 未报告异常";
            }
        }catch{return "公告暂时不可用";}
    }
    public class Incident{public string end{get;set;} public List<Product> affected_products{get;set;}}
    public class Product{public string title{get;set;}}
    bool checking;
    async void TestSites(){
        if(checking)return;
        checking=true;

        try{
            var results=await Task.WhenAll(Task.Run(()=>Reach(0)),Task.Run(()=>Reach(1)),Task.Run(()=>Service(0)),Task.Run(()=>Service(1)),Task.Run(()=>Reach(2)),Task.Run(()=>Reach(3)));
            Tell(new{network=results});
        }finally{checking=false;}
    }
    internal static bool MakeShortcut(string folder,int id){
        string path=Path.Combine(folder,Labels[id]+".url");
        if(File.Exists(path))return false;
        using(var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write))
        using(var w=new StreamWriter(f,Encoding.ASCII))w.Write("[InternetShortcut]\r\nURL="+Sites[id]+"\r\n");
        return true;
    }
    static string DateFile(int id){return Path.Combine(SaveFolder,"renew-"+id+".txt");}
    static string ReadDate(int id){
        DateTime date;string file=DateFile(id);
        if(File.Exists(file) && DateTime.TryParseExact(File.ReadAllText(file),"yyyy-MM-dd",Inv,DateTimeStyles.None,out date))return date.ToString("yyyy-MM-dd",Inv);
        return "";
    }
    void Dates(){Tell(new{dates=new[]{ReadDate(0),ReadDate(1)}});}
    internal static string Calendar(int id,DateTime date){
        var when=date.AddDays(-3).Date.AddHours(9);
        if(when<=DateTime.Now)when=DateTime.Now.AddMinutes(5);
        return String.Join("\r\n",new[]{"BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Orbit//Renewal//ZH","BEGIN:VEVENT",
        "UID:orbit-"+id+"-"+date.ToString("yyyyMMdd",Inv)+"@orbit.invalid","DTSTAMP:"+DateTime.UtcNow.ToString("yyyyMMdd'T'HHmmss'Z'",Inv),
        "DTSTART:"+when.ToString("yyyyMMdd'T'HHmmss",Inv),"DURATION:PT15M","SUMMARY:"+Labels[id]+" 续费提醒 "+date.ToString("yyyy-MM-dd",Inv),
        "BEGIN:VALARM","TRIGGER:PT0S","ACTION:DISPLAY","DESCRIPTION:查看会员续费安排","END:VALARM","END:VEVENT","END:VCALENDAR",""});
    }
    internal static string ParseIP(string text){
        System.Net.IPAddress ip;
        string value=text.Trim();
        if(value.Length>45 || !System.Net.IPAddress.TryParse(value,out ip))return "";
        return ip.ToString();
    }
    bool askingIP;
    async void LookupIP(){
        if(askingIP)return;
        askingIP=true;
        string result="";
        try{result=await Task.Run(()=>ParseIP(Request("https://api64.ipify.org/",false)));}
        catch(Exception){}
        finally{askingIP=false;}
        Tell(new{ipResult=result});
    }

    void ToolsAction(string action){
        if(action=="tool:ip"){LookupIP();return;}
        try{
            string[] p=action.Split(':');
            if(p.Length==2 && p[1]=="network"){TestSites();return;}
            if(p.Length==2 && p[1]=="dates"){Dates();return;}
            if(p.Length==3 && p[1]=="shortcut" && (p[2]=="2"||p[2]=="3")){int n=int.Parse(p[2]);Tell(new{notice=MakeShortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),n)?"桌面快捷方式已创建。":"同名文件已存在，未覆盖。"});return;}
            if(p.Length<3 || (p[2]!="0" && p[2]!="1"))return;
            int id=p[2]=="0"?0:1;
            switch(p[1]){
                case "status":OpenOfficial(StatusPages[id]);break;
                case "shortcut":
                    bool made=MakeShortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),id);
                    Tell(new{notice=Labels[id]+(made?" 已添加到桌面。":" 同名快捷方式已存在，未覆盖。")});break;
                case "clear":
                    if(File.Exists(DateFile(id)))File.Delete(DateFile(id));Dates();Tell(new{notice="已移除本地提醒。"});break;
                case "save":
                case "calendar":
                    DateTime date;
                    if(p.Length!=4 || !DateTime.TryParseExact(p[3],"yyyy-MM-dd",Inv,DateTimeStyles.None,out date) || date.Date<DateTime.Today || date.Year>9998){Tell(new{notice="请选择今天或之后的有效日期。"});return;}
                    if(p[1]=="save"){
                        Directory.CreateDirectory(SaveFolder);File.WriteAllText(DateFile(id),p[3]);Dates();Tell(new{notice="已保存。到期前 3 天起，打开 Orbit 就能看到提醒。"});
                    }else{
                        using(var dialog=new SaveFileDialog{FileName=Labels[id]+"-renewal.ics",Filter="日历文件|*.ics",DefaultExt="ics",AddExtension=true}){
                            if(dialog.ShowDialog(this)!=DialogResult.OK)return;
                            if(!String.Equals(Path.GetExtension(dialog.FileName),".ics",StringComparison.OrdinalIgnoreCase))return;
                            File.WriteAllText(dialog.FileName,Calendar(id,date),new UTF8Encoding(false));Tell(new{notice="请双击导出的文件，并在日历中确认添加。"});
                        }
                    }
                    break;
            }
        }catch(Exception){Tell(new{notice="操作未完成，请检查本地文件权限。"});}
    }
}
