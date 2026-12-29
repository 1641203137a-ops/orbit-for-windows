import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {Script} from "node:vm";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
const read=name=>readFileSync(name,"utf8");
const load=name=>JSON.parse(read("knowledge/"+name+".json"));
const knowledge={glossary:load("terms"),slangGroups:load("slang"),faq:load("faq")};
const routes=new Set("chat pay install shortcut quiz network skills bank support remind cloud api ip".split(" "));
function check(rows,min,routeIndex){
 if(!Array.isArray(rows)||!rows.length)throw Error("知识库不能为空");
 rows.forEach((row,i)=>{
  if(!Array.isArray(row)||row.length<min||row.length>min+Number(!!routeIndex)||
     row.some(x=>typeof x!=="string"||/[<>]/.test(x))||
     (routeIndex&&row[routeIndex]&&!routes.has(row[routeIndex])))throw Error("请检查第 "+(i+1)+" 条 "+JSON.stringify(row));
 });
}
check(knowledge.glossary,4,4);
check(knowledge.faq,3,3);
for(const [title,rows] of knowledge.slangGroups){
 if(typeof title!=="string"||/[<>]/.test(title)) throw Error("分组名错误");
 check(rows,4);
}
knowledge.basics=load("basics");
knowledge.sources=JSON.parse(read("app/help-links.json"));
knowledge.issues=load("issues");
knowledge.cards=load("cards");
for(const row of [...knowledge.basics,...knowledge.issues,...knowledge.cards]){
 const [topic,title,answer,aliases,tip,source,action]=row;
 if(row.length<6||row.length>7||row.some(t=>typeof t!=="string"||!t.trim()||/[<>"]/.test(t))||
    (source!=="none"&&!Object.hasOwn(knowledge.sources,source))||!/^[a-z]+$/.test(source)||!["ip","quiz","remind","network",undefined].includes(action))throw Error("新手教程错误 "+title);
 if(source==="none")continue;
 const [url,img]=knowledge.sources[source];
 if(!/^https:\/\/(support\.google\.com|help\.openai\.com|antigravity\.google|www\.voxi\.co\.uk|www\.a1\.hr|(?:help|www)\.giffgaff\.com|www\.three\.co\.uk|support\.microsoft\.com)\//.test(url)||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(img)||!read("desktop/Manager.cs").includes('case "learn:'+source+'":OpenOfficial("'+url+'")'))throw Error("核对官方入口 "+title);
}
const js="const knowledge="+JSON.stringify(knowledge)+";\n"+read("app/ui.js");
new Script(js);
writeFileSync("Orbit.html",read("app/index.html").replace("{{css}}",()=>read("app/style.css")).replace("{{js}}",()=>js));
