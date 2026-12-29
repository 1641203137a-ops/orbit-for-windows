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
const js="const knowledge="+JSON.stringify(knowledge)+";\n"+read("app/ui.js");
new Script(js);
writeFileSync("Orbit.html",read("app/index.html").replace("{{css}}",()=>read("app/style.css")).replace("{{js}}",()=>js));
