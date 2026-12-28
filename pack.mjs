import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
const read=name=>readFileSync("app/"+name,"utf8");
writeFileSync("Orbit.html",read("index.html").replace("{{css}}",()=>read("style.css")).replace("{{js}}",()=>read("ui.js")));
