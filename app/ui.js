const $=s=>document.querySelector(s),host=window.chrome?.webview;
document.querySelectorAll('[data-win]').forEach(b=>b.onclick=()=>host?.postMessage(b.dataset.win));
if(!host) document.querySelector('header').hidden=true;
$('#steps').hidden=true;
const icon=path=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
const nextIcon=icon('M5 12h14m-6-6 6 6-6 6');
const home=$('#stage');
const sheet=$('#sheet');
const openWeb=(key,url)=>host?host.postMessage(key):window.open(url,'_blank','noopener,noreferrer');
const apps={
 chat:['ChatGPT','https://chatgpt.com/','网页对话与写作'],gem:['Gemini','https://gemini.google.com/','Google 智能助手'],
 doubao:['豆包','https://www.doubao.com/chat/','网页版 · 中文对话'],deepseek:['DeepSeek','https://chat.deepseek.com/','网页版 · 推理问答'],qwen:['千问','https://www.qianwen.com/','网页版 · 写作与问答'],
 claude:['Claude','https://claude.com/download','官方桌面版 · 应用内检查更新'],
 'lib:ollama':['Ollama','https://ollama.com/download/windows','本地模型 · 新版下载后重启生效'],
 lm:['LM Studio','https://lmstudio.ai/download','本地模型 · 官方下载'],
 official:['ChatGPT 桌面版','https://chatgpt.com/download/','包含 Codex · 客户端自行更新'],
 regions:['支持地区','https://help.openai.com/en/articles/7947663','查看官方使用范围'],
 release:['Orbit 公开版','https://github.com/1641203137a-ops/orbit-for-windows/releases/latest','GitHub 发布记录']
};
function visit(k){openWeb(k,apps[k][1])}
const screenIcon=icon('M3 4h18v13H3zM12 17v4m-5 0h10');
const pulse=icon('M2 12h5l3-8 4 16 3-8h5');
const webButtons=['chat','gem','doubao','deepseek'].map((k,i)=>'<button id="'+['start','gem','doubao','deepseek'][i]+'" data-site="'+k+'">'+apps[k][0]+'</button>').join('');
home.innerHTML='<section class="view in"><h1>今天想用什么 AI？</h1><p class="intro">装好桌面版，或直接打开网页版。</p>'+
 '<button id="desktop" class="launch">'+screenIcon+'<span><b id="primaryText">正在检查本机…</b><small id="secondaryText">ChatGPT 桌面版 · 含 Codex</small></span>'+nextIcon+'</button>'+
 '<div class="mini"><button id="manage">本地安装与更新</button><button id="catalog">更多应用 ↗</button></div>'+
 '<div class="webTitle">网页版</div><div class="webApps">'+webButtons+'</div></section>';
$('footer').innerHTML='<button id="health">'+pulse+'一键体检</button><button id="pay">'+icon('M3 5h18v14H3zM3 10h18M7 15h3')+'会员指南</button>';
home.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>visit(b.dataset.site));
let local='',installedState='',origin='未检测',clock='未核对',latest='',sys={},busy=false,op='',currentMessage='',operationStatus='',autoLaunch=false,orbitVersion='检查 Orbit 新版',checking=false,enabled=true,healthQueued=false;
const capable=()=>!sys.arch || (sys.arch==='AMD64'&&sys.build>=19041);
const healthy=()=>local&&installedState==='正常';
function face(){
 let name='安装 ChatGPT 桌面版',note='含 Codex · 从官方源获取';
 if(!host){name='前往官方下载安装';note='ChatGPT 桌面版 · 含 Codex'}
 else if(busy&&op==='local'){name='正在检查本机…';note='只读本机安装信息'}
 else if(busy&&['install','offline','nearby','export'].includes(op)){name=op==='export'?'正在备份安装包':'正在处理安装';note='点击查看进度'}
 else if(healthy()){name='打开 ChatGPT 桌面版';note='含 Codex · 客户端自行检查更新'}
 else if(!capable()){name='使用 ChatGPT 网页版';note='此安装助手适用于 Windows 10 2004 及以上 x64'}
 else if(sys.nearby){name='使用本地包安装';note='已找到 ChatGPT-x64.msix · 无需打开官网'}
 else if(installedState==='需修复'){name='检查并修复桌面版';note='查看安装状态和可用来源'}
 else if(origin==='未连通'||operationStatus==='error'){name='选择安装方式';note='本地安装包或 Microsoft Store'}
 $('#primaryText').textContent=name;$('#secondaryText').textContent=note;
 $('#desktop').disabled=busy&&op==='local';
 $('#manage').textContent=host?'安装与更新':'查看支持地区';
}
function run(mode){
 if(!host||busy)return;
 busy=true;op=mode;
 currentMessage=mode==='local'?'正在检查本机…':mode==='check'?'正在检查官方安装源…':'准备中…';
 face();drawInstall();host.postMessage(mode);
}
function drawInstall(){
 if(!sheet.open)return;
 $('#stateMsg').textContent=currentMessage||'选一种方式。已有安装包时，无需访问下载网站。';
 $('#releaseInfo').textContent='已安装 '+(local||'—')+(latest?'　官方源 '+latest:'');
 sheet.querySelectorAll('[data-op]').forEach(b=>b.disabled=busy);
 $('#adjacent').hidden=!sys.nearby;
 $('#freshInstall').textContent=healthy()?'从官方源更新并打开':installedState==='需修复'?'从官方源修复':'从官方源下载并安装';
 $('#freshInstall').hidden=!capable();
 $('#openNow').hidden=!healthy();
 $('#freshInstall').className=healthy()||sys.nearby?'soft':'mainAction';
 $('#adjacent').className=healthy()?'soft':'mainAction';
 $('#foreign').hidden=!sys.legacy;
}
function manage(){
 if(!host)return visit('official');
 if(!sheet.open)sheet.showModal();drawInstall();
}
sheet.innerHTML='<div class="ghead"><strong id="dialogTitle">安装与更新</strong><button id="back">关闭</button></div><p id="releaseInfo"></p><p id="stateMsg" role="status"></p>'+
 '<div class="actions2"><button class="mainAction" id="openNow">打开桌面版</button><button data-op="nearby" id="adjacent">用同目录安装包安装或更新</button><button data-op="install" id="freshInstall"></button><button class="soft" data-op="offline">从电脑或 U 盘选择 .msix</button></div>'+
 '<div class="mini"><button data-op="check">检查官方版本</button><button id="store">微软商店 ↗</button></div>'+
 '<details><summary>帮室友准备离线包 '+icon('m6 9 6 6 6-6')+'</summary><p>在能连上官方源的电脑上保存原包。把安装包、许可证和 Orbit.exe 一起复制到 U 盘。安装包约 800 MB，建议留足空间。</p><button data-op="export" class="soft">保存官方安装包…</button></details>'+
 '<p class="fine">此处仅为当前用户安装。整机离线部署需管理员及许可证。客户端按自己的策略更新，Orbit 不常驻。登录和在线功能仍需服务可用。</p><p id="foreign" hidden>发现旧版 Orbit 的每日检查启动项。请在旧版关闭，以免重复检查。</p>';
$('#back').onclick=()=>sheet.close();
$('#manage').onclick=()=>host?manage():visit('regions');
$('#openNow').onclick=()=>{sheet.close();host.postMessage('launch')};
$('#store').onclick=()=>host.postMessage('store');
sheet.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{
 autoLaunch=b.dataset.op==='install'&&!!healthy();run(b.dataset.op);
});
$('#desktop').onclick=()=>{
 if(!host)return visit('official');
 if(healthy()&&(!busy||op==='check'))return host.postMessage('launch');
 if(!capable())return visit('chat');
 manage();if(!busy&&sys.nearby&&!healthy())run('nearby');
};
host?.addEventListener('message',({data:d})=>{
 if(d.systemInfo){sys=d.systemInfo;face();drawInstall();paintHealth();return}
 if(d.orbitUpdate){orbitVersion=d.orbitUpdate;checking=d.checking;enabled=d.enabled;drawUpdates();return}
 if(d.cancelled||d.wait){healthQueued=false;autoLaunch=false;busy=!!d.wait;currentMessage=d.wait?'正在处理上一个操作。':'已取消选择。';face();drawInstall();return}
 if(!d.state)return;
 if(d.local!==undefined){local=d.local;installedState=d.package}
 if(d.origin==='可访问'||d.origin==='未连通'){origin=d.origin;clock=d.clock;latest=d.online}
 if(d.state==='busy'){currentMessage=d.message;drawInstall();return}
 busy=false;operationStatus=d.state;
 currentMessage=d.state==='local'?(healthy()?'日常更新由 ChatGPT 自己检查。需要时可在这里手动更新。':'从官方源下载约 800 MB，或直接选本地包。'):d.message;
 if(d.state==='available')currentMessage='官方包约 '+Math.round(d.size/1048576)+' MB。'+(local?'可保留现有应用数据更新。':'可直接安装。');
 if(d.origin==='本地文件'&&d.online)currentMessage+=' 本地包 '+d.online;
 face();drawInstall();paintHealth();
 if(autoLaunch&&['installed','current'].includes(operationStatus)&&healthy()){sheet.close();host.postMessage('launch')}
 autoLaunch=false;
 if(healthQueued){healthQueued=false;run('check')}
});
function drawUpdates(){
 if(!$('#orbitUpdate'))return;
 $('#orbitStatus').textContent=orbitVersion;
 $('#orbitUpdate').disabled=checking;
 $('#automatic').checked=enabled;
 $('#automatic').disabled=!host;
 $('#autoLabel').hidden=!host;
 $('#orbitUpdate').textContent=host?'检查并下载':'查看 GitHub';
}
function catalog(){
 panel('应用与下载','<p class="explain">网站打不开时，先试「安装与更新」里的本地包。其他客户端使用各自的更新渠道。</p><div class="directory">'+['official','claude','qwen','lib:ollama','lm','regions'].map(k=>'<button data-visit="'+k+'"><span><b>'+apps[k][0]+'</b><small>'+apps[k][2]+'</small></span>'+nextIcon+'</button>').join('')+'</div><section class="updates"><div class="mini"><strong>Orbit 2.3</strong><label id="autoLabel"><input id="automatic" type="checkbox"> 自动更新</label></div><p id="orbitStatus" role="status"></p><p>每天启动时最多检查一次。通过签名验证后，下次打开生效。</p><div class="mini"><button id="orbitUpdate"></button><button id="published">查看发布页 ↗</button></div></section>');
 box.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>visit(b.dataset.visit));
 $('#automatic').onchange=e=>host?.postMessage(e.target.checked?'orbitOn':'orbitOff');
 $('#published').onclick=()=>visit('release');
 $('#orbitUpdate').onclick=()=>{if(host){orbitVersion='正在检查…';drawUpdates();host.postMessage('orbitUpdate')}else visit('release')};drawUpdates();
}
$('#catalog').onclick=catalog;
function reportLines(){
 const list=[['Windows',sys.build?sys.os+' · '+sys.arch+' · '+sys.build:'检查中'],['系统盘可用',sys.disk||'—'],['内存',sys.ram||'—'],['WebView2',sys.runtime||'已启动'],['桌面版',(installedState||'未检测')+' '+local],['官方安装源',origin],['系统时间',clock]];
 ['ChatGPT','Gemini','豆包','DeepSeek'].forEach((n,i)=>list.push([n,results[[0,1,4,5][i]]||'检测中']));
 list.push(['OpenAI 公告',results[2]||'检测中'],['Google 公告',results[3]||'检测中']);
 return list;
}
let baseline=null;
function paintHealth(){
 if(!$('#healthList'))return;
 const list=$('#healthList');list.replaceChildren();
 reportLines().forEach(([key,value])=>{const div=document.createElement('div'),title=document.createElement('span'),valueEl=document.createElement('b');title.textContent=key;valueEl.textContent=value;div.append(title,valueEl);list.append(div)});
 $('#hardware').textContent='显卡（仅在本机显示） '+(sys.gpu||'未读取')+'。本地模型还需按模型大小检查可用显存。';
 $('#advice').textContent=pending||busy?'正在检查，通常需要几秒…':origin==='未连通'?'下载源暂时不通。请从 U 盘选包，或试 Microsoft Store。':results[0]&&!results[0].startsWith('网站有响应')?'ChatGPT 网页访问异常。先看官方公告，也可以试试其他能打开的网站。':'网站有响应不代表能登录。安装源和聊天服务分别检测。';
 $('#report').disabled=pending||busy||!sys.build;
 $('#remember').disabled=pending||!results.length;
 $('#retest').disabled=pending;
 $('#forget').hidden=!baseline;
 $('#compare').hidden=!baseline;
 if(baseline){
  const short=s=>!s?'检测中':s.replace('网站有响应，需跳转','跳转').replace('网站有响应 · ','').replace('访问受限或出错','受限');
  $('#compare').textContent='站点　　　　 上次 → 本次（首字节）\n'+['ChatGPT','Gemini','豆包','DeepSeek'].map((name,j)=>{
    const i=[0,1,4,5][j],a=baseline[i],b=results[i],ok=v=>v?.startsWith('网站有响应');
    return name+'　'+short(a)+' → '+short(b)+(b&&!ok(a)&&ok(b)?'　已恢复':'');
  }).join('\n');
 }

}
function health(){
 if(!host)return tools(0);
 panel('一键体检','<p class="explain" id="advice"></p><div class="compareBox"><div><button id="remember">记住本次</button><button id="retest">重新检测</button><button id="forget">清除对比</button></div><p id="compare"></p><small>先记住本次，换 Wi-Fi 或热点后重新检测。耗时仅反映网页开始响应的速度，关闭 Orbit 后清空。</small></div><div id="healthList"></div><p id="hardware" class="explain"></p><div class="pair"><button id="report">复制脱敏报告</button><button id="tune">网络优化指南</button></div><p class="explain">不含 IP、电脑名、用户名、路径、显卡型号或聊天记录。</p>');
 $('#report').onclick=()=>{
  const t=document.createElement('textarea');t.value='Orbit 2.3 · 体检报告\n'+reportLines().map(r=>r.join('　')).join('\n');
  t.style.cssText='position:absolute;opacity:0;top:0;left:0';box.append(t);t.select();let ok=false;
  try{ok=document.execCommand('copy')}catch{}if(ok){t.remove();$('#feedback').textContent='已复制，检查后可发给同学。'}else{t.style.cssText='width:100%;height:130px';t.select();$('#feedback').textContent='请按 Ctrl+C 手动复制。'}
 };
 $('#remember').onclick=()=>{baseline=results.slice();paintHealth();$('#compare').textContent='已记住这次结果。换网络后点「重新检测」。'};
 $('#forget').onclick=()=>{baseline=null;paintHealth()};
 $('#tune').onclick=()=>{questions(false,false,false,true);Array.from(box.querySelectorAll('#learnTabs button')).find(b=>b.textContent==='网络优化').click()};
 $('#retest').onclick=health;results=[];pending=true;send('network');host.postMessage('system');
 if(!busy)run('check');else healthQueued=op!=='check';
 paintHealth();
}
$('#health').onclick=health;
host?.addEventListener('message',({data:d})=>{if(d.network){results=d.network;pending=false;paintHealth()}});


const official={"gweb": ["https://chatgpt.com/pricing/", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALkAAAC5AQAAAABc1qPxAAAB00lEQVR4nO1YQY6cMBCsBiSTk/mBkfKOHWb+5QkgRsoz8o9cBmY/Yr8g9g1Lw3Zkdk/Rak7ZjhRtHxCiD9Xl7ioaiPFujMX7z4HPxH9wJJGIClw8HSMRFiKqBavqmeeYOjU2pQMx7zMoBb5RDV35dAoWNSK1kuB7WKxszjsupMGjYrUEYJUGL3mFTkTfUDpAs5MCB3MAQMEateTLDEAxDxLgVaaab5RLX35dwHjzWynm1qiFmdWsJ2YOvWMh5kXuuYtnGvKsWVChKyNpMlurpgCkPmztipjoAzAeMK+fDJG+NhfoWU9ulZx2k03VKQ671CYnNe1Fvvj1qRnb1DXW8JJrkWPO7NTCk1MzSuYZpRhzMGfcXAEoH/tBT5JSi3fgFivDVzMAzwGQkloF6PPXlQu02dKN+omt+8sYxYNEHDxusJ76AMRj5EUKHLm/Rr1kd3/Rg8EBpVjPq73n643HHw6+QT4DMakVu6vgEO8+dU2fnSZvVbLvc76bV4kvQU7nxdv2mgs4ha3DAa+7lOT2GtWiruaORI39CIyHCZ3y4lo6HGR1vkcckE7hAjXju6ult9cBfG2sx3OwXrLnI9ExVoZ6P2AfOCnm9Plz4M8Q/VD8F4nf3OT1HG+adRUAAAAASUVORK5CYII="], "mweb": ["https://one.google.com/about/google-ai-plans/", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAM0AAADNAQAAAAAzx8nEAAACEElEQVR4nO1YW47bMAwcxgvIf8oN7IvU3msF8NYOXGCvZeUk8g3sPxlwPAXlfvSjKbAtYhXo8kN5MImI4ZBDRogHtpweeYBP13+Cxiwi+gk54VrihruISHd8hC05zN3IbV4hr0BBTgmAuksOfEN+Q+bAc8QlVb4aBJ7vpXFj9/S7Hrus1DnwTnw5f+Bbv7A/d2UMQDMur3Yd54wduP3dD37chZ2OMjWFcT8OfbtlOBgNS3LDuw88R4pmJNkdj0ZLugkIovlwE4qgoYWjw2gKblop+jJGAGGCMDJGbgC2p1E0zJAADfZeIQFqzUxle5+EovOK/GaNB4veQ6ZLeXwzh5YFzWbXAjW7IlRWj6PRwE5Rx56hQrZzg0m4QR8qoAgytYpLz/gsBRqD7T03ZOSAzBumCANAzd6bAQ3MhmbH5fBm3jPccCmXr/YFy8m+jM+763cF2yGvkPkgI71xU8tcZ58EmgKZVO3tilBPmUeSgoVqChCVhJulT6MpjT62no4r6LSHHa6wp3iGmlIub9L7XKlihife9VhhPZ0yQlNhYnrqBEmJNmGfQEOtrdQlal8SGaGaMqBJM29MOgQqIoOKq44aSELRu25tV4G2r1ymq6CaE+yw0TKfw76V+/QlKXbYaJd6qc/Y5cRc0zRzOqqccC32FSVJF4VubdDdoNd5o/Xa0Y8NQz7/gvvJkpQD/lXXd63Yju5yHq+gAAAAAElFTkSuQmCC"], "gand": ["https://play.google.com/store/apps/details?id=com.openai.chatgpt", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAOEAAADhAQAAAAAWyO/XAAACpElEQVR4nO2ZMY7bMBBF/1gCqI7KCcgup4jkak8lxfJ6gT1WTPsEKdNRJ1ixowFLE4zsYotsumAcYKeQALPQYPj55nNMjI9jv/nLIvC5+j4+q/E+NkAiok3qfRWoHInq2SMQUaVYKzBPO+YwwaGxA3KDHZvAzIZ50NzBWeqyC/yMXQQseamf//ff/TjK+9uWrsojuV9AEWXzHkLt6TqC627EeZrXMqlnVXCGHVzaoGDzo97FDMtRO6s90Tb13oZp9hWNva+YiJSzssy82FKO38sIduWIlpmzblZpGImIA7WOY9qic5dt6lV5VQoZ2vz0kzzOb+Qip2HMTzWgXCtbwh5G5vyt3gUiZyJO9sDKbOer4wVFZJ6KaI7opEwdNNkOyUreHXKz6v4ROg7WPogGHfiIzuUGgOGpYNbtg5Y8P6OI9B0YTeBDzKdbb1TVFUez2CtY9g3EHPloB1VdbYTtbT6hiGiw9xmpBGhaJa9K0SvQTgBtJTV2vae+fl1vGao7yCCRd5jueODFXp02GQag5atbD6I52sFx4IM6GeBAklUrFF3QudXdsDpFzWLFJNgBsnmSaeeUeYUX4DwOsEtivqySD86sNlnVi0aBAq3m2IRJfk69VyYDOocT4NLWmkCbNLhK2yFD1C6N+SowF8BPgJEWramrUh4O57fBRf4y3SY0+cQYv2blu3M0C+BMmHbx1gzlyqPNq25NiAUP4vruoc12iQmOj/YQxTOweQBeJZnJoAMazJ7nGsAJRXiImUxx88W5kQu0aE2b7bP4ztlfeup9RXyhC9Vw2mxfowj5zIdo9vWriOs2q9HOykofxAvSNg0wS7qozq8295mMdJy2nv3qZDJk4vAIM5lhrGjkUJ0AUOsOqg6ZPv8FeBfa5+jP8T+u/gZu5rkys+BNTQAAAABJRU5ErkJggg=="], "mand": ["https://play.google.com/store/apps/details?id=com.google.android.apps.bard", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAOEAAADhAQAAAAAWyO/XAAACpElEQVR4nO1ZS27bMBB9IxmguqJvIF0kkrvJtlfoFbo0YFdKZKCbHEqyT9AbMAcoQO4owNIUQ7VFFm2KLtpJgbyFYZow9DCfN48UMX6Nu+yZTeB19yleo/EUGRCISIJCOwATbU8oRiIqlGPVMg84IZ4DVZYfjwRiTl2gyWqmAmEiO1h2IcMBEYEqbVYJn3hqtneVHewGP6DOap+C8zg125yLl8Aq5wjkIy+h59j4mQDLTpvVHdEOc1Nc/L6y9+FagolIkxV4hT+A2aOMtWU2337sFFn5A0B8LdF40QjblTwApTIr7p1ZLMtHV0pJcVpqxwrgAa0zC3IXiTtZ5s4ossqStk8fbYdpZ68o6nAtC6SoKWt7hYs/lfEcNjD3OCHswqTagxlgjcMNTVVBfl9Nx23r7GJ70TBNZfC5A3mUvNirdN4VqPXryk4Nz2XvgNC7KUMuduHw95/7DDYymB0uHiDiuXIyb+Ib/9AoZ5B7F2sckjwwi2hJLqGvVxDtXDGK1De+Va0rSHmvw8aM/pC03RmJmjarXhwyythwz2YAEFNL6mewtsxoPGCG1TP0rD+debC95C1nM67Fr6tXG0BsnvRguLUfqnD72YNkqa/tLJ1nOPkrqTBKJlA1VjigiNiUbnz3hVCj7YoFRvU8uFk9A1n/nurQMxAeiIWfiboZbDnW9posu4uNTOd0nlZWhlbcei++uBdtT9NZXa8SvJhj3zrUohGpA3SdTJA7GTHHN9u5MaOfG5yxbzTvZLBmcPSti+nELFL1EmIFuZMBSrNgrkzvT3KJpRur7PuXE1Yveix7lun8r577u93pLXclLn6morbd4x/99y/dydhjZYZwrCICO5yTnupWOwASwyf+ipfktMTTKFY7vb4FeIIX0Ec/wf+4+xWMldka39U1mwAAAABJRU5ErkJggg=="], "gios": ["https://apps.apple.com/app/id6448311069", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALkAAAC5AQAAAABc1qPxAAABz0lEQVR4nO1YS46cMBSsBy2ZnUeaA5iLpJlDZROpSUM00pwnN2joc4wENzA7I7mpyE1mE5FkM7xI0bwFv7JUfvi9coEQm9Fm28+BD+A/eCWTiGTTYUSPVtCJSKE4qzN5ud9M0UHIew1qkd+kgK2r+SswFpik1CI//DxPDcCHfHD9+3NkfwNsA3Oxza4cm0DOkA7F1Z9QwHJ4AzYje1+gFXma5hKY6goUES3yA2BTdU8vEb09jAR1+7yWWVwtxRFw6PE8avU5SEbgCCAIOUD8mYZstDJvHK7kYC/TwYXU9kE1c7Pg5FatS6GZueGc0wxc8JyUpi2DpryW4ZPEUTJbC67+pFZwWRKZzn5DW7EbV33Zg2M7SA+g8nDhaCMM/Xmg0pojEcF0PqdZcB5Q+VyVnINZ0uUxqfzRNvcJqSlcGa5s3H1XK2SMqekU+zxUfl19x8VGp5g5XojONZAn24zJze3B8VvgBMORDD3gDH3yUrruFbe0q+UdeuSDorb7M9mtDRZT5nqtlr251+jQiRlmefhS7cDxZ/f6+OpgPwPV98dYBOVPmVuJapxL0CU3p+tebQNZB02mC9ruNbqQqt1cbNyDYzPk4+fAr6Fa7f8C+AFx+PeY+7PQqQAAAABJRU5ErkJggg=="], "mios": ["https://apps.apple.com/app/id1451784328", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALkAAAC5AQAAAABc1qPxAAABxElEQVR4nO1YMY7bMBCclQRIqeh7AdWlzAsinf+STwSQbfl0ZR5lKR8Rf0BWoQDJE9BwFRhX5TZAcNOJWwyXO7NLSoiHOGeP14GPwH9wJEFEUryacBaMIlIp7upEXnCul8MuZyXkTYNa5JtUCD3Kl7AiHUStSX5D58IRry7+GzFYM3CpK23ynBHIx3DYwQKGsyb5WeQZW2sG1wMUES3yIqWaZJaPlk/+2+eWuj4/iGRG6mXvCsRRlNVu0QQSk1khe3+atZoMSA+Uowd4RWfLi2FCr9bh5uVoekA8XNi7wr0Dx2OQTH3N9CnznLya3ipmHsoZre/ssufqJAtUrfmJHLnaCHQ2th5qmYPkQNLnRGNWlPSnWZN8tVE4zLykT/2al9dk9pY9MIUVWjUvAHwXTl9WVL+ynNL6H4iaU22uvtrCYUKXlvLxHTjeaK/xp9/q2OAVGHfbbahrTbUeaMKK5RPPdRnD7m9zZG/3dghXRCSrjYo+z+6311CgasIwo4HeVMvut1fkLF/wahfZbXVUtNodEdxq8qlwVdR/ylCGsZpCr+tzRpjeybM5tMsR+aytdt/d8kVMw1VL7fLxc+BPaKtdPfAbsab4KUSJPMkAAAAASUVORK5CYII="], "play": ["https://support.google.com/googleplay/answer/4646404?hl=zh-Hans", "data:image/png;base64,"], "apple": ["https://support.apple.com/zh-cn/118242", "data:image/png;base64,"], "bank": ["https://market.cmbchina.com/MPage/online/240708104147586/ofwf.html", "data:image/png;base64,"], "a1": ["https://www.a1.hr/tourist-offer/en", "data:image/png;base64,"], "subs": ["https://play.google.com/store/account/subscriptions", "data:image/png;base64,"], "isubs": ["https://apps.apple.com/account/subscriptions", "data:image/png;base64,"], "balance": ["https://support.apple.com/zh-cn/118245", "data:image/png;base64,"]};
const guide=document.createElement('dialog');
guide.id='guide';guide.setAttribute('aria-label','怎么开会员？');document.body.append(guide);
$('#pay').onclick=()=>{render();guide.showModal()};
let ai='g',device='web';
function render(){
 const g=ai==='g',name=g?'ChatGPT':'Gemini',app=g?name:device==='ios'?'Google One':'Gemini';
 const pick=(k,s,on)=>'<button data-pick="'+k+'" aria-pressed="'+on+'">'+s+'</button>';
 const link=(k,s)=>'<button class="resource" data-url="'+k+'">'+s+' ↗</button>';
 const info=(title,s,more)=>'<details><summary>'+title+'</summary><p>'+s+'</p>'+more+'</details>';
 const paths={
 and:['打开 Google Play，点头像 → 付款和订阅 → 付款方式，添加本人银行卡。','扫码打开 '+app+'，确认登录账号后，选择升级方案。','看到 Google Play 付款窗口后，核对价格、扣款周期和付款方式再确认。'],
 ios:['先扫码打开 '+app+'，确认账号里有'+(g?'所需套餐的苹果内购。':' Google AI 方案的苹果内购。'),'用已绑定的付款方式，或在 App Store 点头像 → 兑换充值卡或代码，使用与商店同区的礼品卡。','返回 '+app+' 确认订阅。部分订阅仍需绑定其他付款方式，先确认再买卡。'],
 web:['点「打开官网」，登录平时用的账号。','选择方案，查看结账页实际支持的付款方式。','核对总价、自动续费周期和账号，确认无误后在官网支付。']};
 const key=ai+device,[url,img]=official[key];
 const more=device==='and'?link('play','绑卡说明')+link('subs','管理订阅'):device==='ios'?link('apple','兑换说明')+link('balance','余额限制')+link('isubs','管理订阅'):'';
 guide.innerHTML='<div class="ghead"><strong>怎么开会员？</strong><button data-close>关闭</button></div>'+
 '<div class="choose">'+pick('g','ChatGPT',g)+pick('m','Gemini',!g)+'</div><div class="choose">'+['and','ios','web'].map((k,i)=>pick(k,['安卓手机','苹果手机','电脑'][i],k===device)).join('')+'</div>'+
 '<div class="route"><section><h3>'+({and:'Google Play 绑卡',ios:'苹果内购与礼品卡',web:name+' 官方订阅'})[device]+'</h3><ol>'+paths[device].map(s=>'<li>'+s+'</li>').join('')+'</ol><div class="glinks">'+more+'</div></section><aside><img width="164" height="164" alt="扫码打开官方页面" src="'+img+'"><small>'+new URL(url).hostname+'</small><button class="visit" data-url="'+key+'">打开'+(device==='web'?'官网':app+' 商店页')+' ↗</button></aside></div>'+
 '<div class="notice">先确认没有在别处开过会员，免得扣两次钱。能用哪种方式，以当地官方结账页为准。</div>'+
 info('没有合适的银行卡？','可向招商银行咨询万事达借记卡，确认开户条件、境外线上交易、验证方式和费用。能否用于该订阅取决于发卡行和平台。',link('bank','招行卡片说明')+'<button class="resource" data-contact>招行客服电话</button>')+
 info('需要短信验证？','仅在服务要求时使用本人可长期接收短信的号码。克罗地亚 A1 是可选的运营商示例。购买前核实漫游收短信、有效期、设备兼容及服务支持情况。',link('a1','A1 官方套餐'));
 guide.scrollTop=0;
}
guide.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const {pick,url}=b.dataset;
 if(b.hasAttribute('data-contact')){guide.close();hub(true);return}
 if(pick){if(['g','m'].includes(pick))ai=pick;else device=pick;render();guide.querySelector('[data-pick="'+pick+'"]').focus({preventScroll:true})}
 else if(url&&Object.hasOwn(official,url)){if(host)host.postMessage('guide:'+url);else window.open(official[url][0],'_blank','noopener,noreferrer')}
 else if(b.hasAttribute('data-close'))guide.close();
};

const box=document.createElement('dialog');box.id='kit';box.setAttribute('aria-labelledby','kitTitle');document.body.append(box);
$('#stage section').insertAdjacentHTML('beforeend','<div class="fast"><button id="library">'+icon('M4 4h6v16H4zM13 5l5-1 3 15-5 1z')+'AI 技能库</button><button id="advanced">'+icon('M4 16l8-11 8 11M4 21h16M12 5v11')+'AI 进阶</button><button id="contacts">'+icon('M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2z')+'常用服务</button></div><button id="due" hidden></button>');
$('footer').insertAdjacentHTML('beforeend','<button id="tools">'+icon('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z')+'工具</button>');
function panel(title,content){
 box.innerHTML='<div class="ghead"><strong id="kitTitle">'+title+'</strong><button id="kitClose">关闭</button></div>'+content+'<div id="feedback" role="status"></div>';
 $('#kitClose').onclick=()=>box.close();if(!box.open)box.showModal();box.scrollTop=0;
}
const names=['ChatGPT','Gemini'];
function two(label,attr){return '<div class="pair">'+names.map((n,i)=>'<button data-'+attr+'="'+i+'">'+label+n+'</button>').join('')+'</div>'}
const library={
 gpts:['探索 GPTs','按用途找现成的 ChatGPT 助手','https://chatgpt.com/gpts'],
 gems:['Gemini Gems','查看和创建专用助手','https://gemini.google.com/gems/view'],
 note:['读课件和论文','用 Google 笔记本整理资料','https://notebooklm.google.com/'],
 slides:['做 PPT','在 Canva 里制作演示文稿','https://www.canva.com/create/presentations/'],
 image:['生成和修改图片','打开 ChatGPT 图像工具','https://chatgpt.com/images/'],
 translate:['翻译文档','打开 Google 翻译','https://translate.google.com/?op=docs'],
 codex:['OpenAI 插件库','Codex 官方技能和插件示例','https://github.com/openai/plugins'],
 claude:['Anthropic 技能库','Claude 官方技能示例','https://github.com/anthropics/skills'],
 directory:['Skills.sh','查找社区技能','https://www.skills.sh/'],
 sheets:['处理 Excel 表格','Anthropic · XLSX 技能源码','https://github.com/anthropics/skills/tree/main/skills/xlsx'],
 scan:['处理 PDF','Anthropic · PDF 技能源码','https://github.com/anthropics/skills/tree/main/skills/pdf'],
 deck:['制作幻灯片','Anthropic · PPTX 技能源码','https://github.com/anthropics/skills/tree/main/skills/pptx'],
 cmb:['招行客服官网','核对电话和在线客服','https://www.cmbchina.com/CustomerService'],
 map:['招行营业网点','在手机一网通查网点和 ATM','https://m.cmbchina.com/'],
 card:['万事达借记卡','查看招行官方卡片介绍','https://market.cmbchina.com/MPage/online/240708104147586/ofwf.html'],
 credit:['信用卡常见问题','账单、还款与用卡问题','https://cc.cmbchina.com/cusservice'],
 openai:['OpenAI 客服','在帮助中心打开聊天气泡','https://help.openai.com/'],
 one:['Google One 帮助','Gemini 会员和账单','https://support.google.com/googleone/gethelp'],
 applehelp:['苹果订阅与账单','查看扣款、退款和订阅说明','https://support.apple.com/zh-cn/billing'],
 playhelp:['Google Play 订阅','查看或取消安卓订阅','https://play.google.com/store/account/subscriptions']
};
function entries(keys){
 return '<div class="directory">'+keys.split(' ').map(k=>'<button data-entry="'+k+'"><span><b>'+library[k][0]+'</b><small>'+library[k][1]+'</small></span>'+icon('M6 18 18 6M7 6h11v11')+'</button>').join('')+'</div>';
}
const phones=[['招行客服','95555'],['信用卡客服','400-820-5555'],['从境外拨打','+86-755-84391000']];
function phoneRows(){
 return '<div class="hotlines">'+phones.map(([name,num],i)=>'<div><span>'+name+'</span><b>'+num+'</b><button aria-label="复制'+name+'号码" data-phone="'+i+'">复制</button></div>').join('')+'</div>';
}
function hub(bank=false,page=0){
 const tabs=bank?['招商银行','订阅与客服']:['直接使用','技能仓库'];
 const content=bank?(page?entries('openai one applehelp playhelp'):phoneRows()+entries('cmb map card credit')):entries(page?'codex claude directory sheets scan deck':'gpts gems note slides image translate');
 const note=bank?(page?'先确认在哪里订的会员，再去对应平台处理。':'号码来源于招商银行官网。请勿向他人提供支付密码或短信验证码。'):(page?'只打开项目页面，不自动安装。使用第三方技能前请检查来源和所需权限。':'点击后在浏览器打开。部分服务需要登录或订阅。');
 panel(bank?'常用服务':'AI 技能库','<div class="choose">'+tabs.map((t,i)=>'<button data-pageid="'+i+'" aria-pressed="'+(i===page)+'">'+t+'</button>').join('')+'</div>'+content+'<p class="explain">'+note+'</p>');
 box.querySelectorAll('[data-pageid]').forEach(b=>b.onclick=()=>hub(bank,+b.dataset.pageid));
 box.querySelectorAll('[data-entry]').forEach(b=>{
  const k=b.dataset.entry,url=library[k][2];b.title=url;b.onclick=()=>openWeb('lib:'+k,url);
 });
 box.querySelectorAll('[data-phone]').forEach(b=>b.onclick=()=>{
  const num=phones[+b.dataset.phone][1],field=document.createElement('textarea');
  field.value=num.replaceAll('-','');field.style.cssText='position:absolute;opacity:0;top:0;left:0';box.append(field);field.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();
  $('#feedback').textContent=ok?'已复制 '+num:'请选中号码，按 Ctrl+C 复制。';
 });
}
$('#library').onclick=()=>hub();
$('#contacts').onclick=()=>hub(true);

let dates=['',''],results=[],pending=false;
function dateText(d){
 const t=new Date(d);return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')
}
function due(){
 const today=dateText(Date.now()),soon=new Date();soon.setDate(soon.getDate()+3);
 const txt=dates.map((d,i)=>d&&d<=dateText(soon)?names[i]+(d<today?' 续费日已过':d===today?' 今天续费':' 即将续费'):'').filter(Boolean);
 $('#due').hidden=!txt.length;$('#due').textContent=txt.join(' · ')+(txt.length?'　查看 →':'');
}
function send(s){host?.postMessage('tool:'+s)}
function network(){
 if(!$('#netResult'))return;
 $('#test').disabled=pending;$('#test').textContent=pending?'正在检测…':'重新检测';
 names.forEach((n,i)=>{ $('#result'+i).textContent=results.length?results[i]+' · '+results[i+2]:pending?'正在连接…':'点击检测'; });
}
function tools(tab){
 const tabs=['网络检测','桌面快捷方式','续费提醒'];
 const contents=[
 '<div id="netResult">'+names.map((n,i)=>'<div class="service"><div><b>'+n+'</b><button data-status="'+i+'">官方状态 ↗</button></div><p id="result'+i+'"></p></div>').join('')+'</div>'+two('打开 ','web')+'<button id="test">重新检测</button><p class="explain">检查本机能否连接官网，并查询 OpenAI 整体和 Google Workspace 的 Gemini 公告。能连上不代表能登录，服务公告可能延迟。</p>',
 '<p>在 Windows 桌面放一个网页快捷方式。以后双击就能打开，不用先启动 Orbit。</p>'+two('添加 ','shortcut')+'<div class="pair"><button data-shortcut="2">添加豆包</button><button data-shortcut="3">添加 DeepSeek</button></div>',
 '<p>手动填下次扣款日，提前 3 天在 Orbit 首页提醒。日期仅保存在这台电脑。</p>'+names.map((n,i)=>'<div class="rem"><label for="date'+i+'">'+n+'</label><input aria-label="'+n+' 扣款日" type="date" id="date'+i+'" min="'+dateText(Date.now())+'" value="'+dates[i]+'"><button data-save="'+i+'">保存</button><button data-clear="'+i+'">清除</button><button data-calendar="'+i+'">导出日历</button></div>').join('')+'<p class="explain">关闭 Orbit 后想收到提醒？导出并导入日历。日历事件定在扣款前 3 天上午 9 点，已过该时间则设在 5 分钟后。修改后需自行更新日历。</p>'
 ];
 panel('实用工具','<div class="choose">'+tabs.map((t,i)=>'<button aria-pressed="'+(tab===i)+'" data-tab="'+i+'">'+t+'</button>').join('')+'</div>'+contents[tab]);
 box.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tools(+b.dataset.tab));
 for(const key of ['status','shortcut','save','clear','calendar','web']){
  box.querySelectorAll('[data-'+key+']').forEach(b=>b.onclick=()=>{
   const i=b.dataset[key];
   if(key==='web')return $(i==='0'?'#start':'#gem').click();
   if(key==='status'&&!host)return window.open(i==='0'?'https://status.openai.com/':'https://www.google.com/appsstatus/dashboard/','_blank','noopener,noreferrer');
   let msg=key+':'+i;
   if(key==='save'||key==='calendar'){
    const input=$('#date'+i);if(!input.value||!input.checkValidity()){$('#feedback').textContent='请先选一个今天或之后的日期。';return}msg+=':'+input.value;
   }
   send(msg);
  });
 }
 if(tab===0){
  $('#test').onclick=()=>{pending=true;results=[];network();send('network')};
  if(!host){$('#test').hidden=true;$('#netResult').querySelectorAll('p').forEach(p=>p.textContent='请点击官方状态查看公告');box.querySelector('.explain').textContent='网页版仅提供官方链接。网络检测、快捷方式和本地提醒请使用 Windows 版。';box.querySelectorAll('[data-tab]').forEach(b=>b.hidden=true);return}
  if(!pending&&!results.length)$('#test').click();else network();
 }
}
$('#tools').onclick=()=>{if(!pending)results=[];tools(host?1:0)};$('#due').onclick=()=>tools(2);
host?.addEventListener('message',({data:d})=>{
 if(d.network){results=d.network;pending=false;network()}
 if(d.dates){dates=d.dates;due();if($('#date0'))dates.forEach((v,i)=>{const field=$('#date'+i);if(field.defaultValue!==v)field.value=v;field.defaultValue=v})}
 if(d.notice&&$('#feedback'))$('#feedback').textContent=d.notice;
});
if(host){send('dates');setInterval(due,60000)}


const advancedLinks={
 ali:['阿里云轻量服务器','小型网站、个人应用','https://www.aliyun.com/product/swas'],
 tencent:['腾讯云 Lighthouse','小型应用与开发环境','https://cloud.tencent.com/product/lighthouse'],
 gpu:['阿里云 GPU','需要显卡算力的模型任务','https://www.aliyun.com/product/egs'],
 spaces:['Hugging Face Spaces','发布 AI 演示应用','https://huggingface.co/docs/hub/spaces-overview'],
 az:['Azure 虚拟机','Linux 虚拟机入门','https://learn.microsoft.com/zh-cn/azure/virtual-machines/linux/quick-create-portal'],
 gce:['Google Cloud','创建计算实例教程','https://docs.cloud.google.com/compute/docs/instances/create-start-instance'],
 oai:['OpenAI API','开发者快速入门','https://developers.openai.com/api/docs/quickstart/'],
 gai:['Gemini API','Google 开发者快速入门','https://ai.google.dev/gemini-api/docs/quickstart'],
 ollama:['Ollama','在 Windows 本地运行模型','https://ollama.com/download/windows'],
 models:['Hugging Face 模型库','查看模型大小和使用许可','https://huggingface.co/models']
};
Object.assign(library,advancedLinks);
let checkingIP=false;
function advanced(tab=0){
 const tabs=['云服务器','模型与 API','公网 IP'];
 const pages=[
 '<p class="explain">做网站或小工具，先看轻量服务器。自己跑大模型，再按模型需要选显卡。只用网页聊天无需租服务器。</p>'+entries('ali tencent gpu spaces az gce')+
 '<details id="estimate"><summary>按小时计费，算算一个月多少钱 '+icon('m6 9 6 6 6-6')+'</summary><div class="calc"><label>每小时单价<input id="rate" type="number" min="0" step="any" placeholder="填报价"></label><label>每天小时数<input id="hours" type="number" min="0" max="24" step="any" value="8"></label><label>天数<input id="days" type="number" min="1" max="31" value="30"></label></div><output id="bill"></output></details><p class="explain">仅打开官网，不会下单。留意磁盘、流量、续费和停止实例后的费用。</p>',
 '<p class="explain">想给自己的程序接 AI，先看 API 文档。想在自己电脑上运行模型，先看 Ollama。</p>'+entries('oai gai ollama models')+'<p class="explain">调用 API 可能单独计费。只在官方控制台管理密钥，不要发给别人或放进公开代码。</p>',
 '<div class="ipbox"><span>本次连接的公网地址</span><strong id="ipResult">尚未检测</strong><button id="copyIP" hidden>复制地址</button></div><p class="explain">点击后会连接 api64.ipify.org，查询对方看到的 IPv4 或 IPv6 地址。Orbit 不保存结果。分享截图前记得遮住地址。</p><button id="detectIP" class="primary">检测公网 IP</button>'
 ];
 panel('AI 进阶','<div class="choose">'+tabs.map((t,i)=>'<button data-advanced="'+i+'" aria-pressed="'+(i===tab)+'">'+t+'</button>').join('')+'</div>'+pages[tab]);
 box.querySelectorAll('[data-advanced]').forEach(b=>b.onclick=()=>advanced(+b.dataset.advanced));
 box.querySelectorAll('[data-entry]').forEach(b=>{const k=b.dataset.entry;b.title=library[k][2];b.onclick=()=>openWeb('lib:'+k,library[k][2])});
 if(tab===0){
  const calc=()=>{
   const items=['#rate','#hours','#days'].map(s=>$(s));
   if(items.some(i=>!i.value||!i.checkValidity())){$('#bill').textContent='请填写单价、每天 0–24 小时和 1–31 天。';return}
   const total=items.reduce((n,i)=>n*i.valueAsNumber,1);
   $('#bill').textContent=Number.isFinite(total)?'预计计算费 '+total.toFixed(2)+'（与报价同币种）':'请检查输入';
  };
  box.querySelectorAll('input').forEach(i=>i.oninput=calc);
 }
 if(tab===2){
  const b=$('#detectIP');
  if(!host){b.textContent='在新标签页查看公网 IP ↗';b.onclick=()=>window.open('https://api64.ipify.org/','_blank','noopener,noreferrer');return}
  function wait(){b.disabled=true;b.textContent='正在检测…';$('#ipResult').textContent='查询中';$('#copyIP').hidden=true}
  if(checkingIP)wait();
  b.onclick=()=>{checkingIP=true;wait();send('ip')};
 }
}
$('#advanced').onclick=()=>advanced();
host?.addEventListener('message',({data:d})=>{
 if(!Object.hasOwn(d,'ipResult'))return;
 checkingIP=false;
 if(!box.open||!$('#detectIP'))return;
 $('#ipResult').textContent=d.ipResult||'检测失败，请稍后重试';
 $('#detectIP').disabled=false;$('#detectIP').textContent='重新检测';
 const b=$('#copyIP');b.hidden=!d.ipResult;b.textContent='复制地址';
 b.onclick=()=>{const a=document.createElement('textarea');a.value=d.ipResult;a.style.cssText='position:absolute;opacity:0;top:0';box.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();b.textContent=ok?'已复制':'请选中地址后复制'};
});
box.addEventListener('close',()=>{if(!box.open&&$('#ipResult'))box.replaceChildren()});

const glossary=knowledge.glossary;
const termRows=glossary.map(([title,alias,meaning,tip,route])=>['AI 黑话',title,meaning,route,alias,tip]);

const slangGroups=knowledge.slangGroups;

const quiz=[
 ['小数比较','9.11 和 9.9 哪个数更大？','9.9','9.9 写成 9.90，比 9.11 大。'],
 ['分步计算','仓库有 48 瓶水，先送出四分之一，再收到 7 箱，每箱 6 瓶。现有几瓶？只写数字。','78','48 − 12 + 42 = 78。'],
 ['逻辑推理','阿青比阿红先到，阿亮比阿红晚到，阿林比阿青先到。谁第二个到？','阿青','从早到晚依次是阿林、阿青、阿红、阿亮。'],
 ['信息筛选','记录为 A:12、B:21、A:08、C:13、B:34。只取每个字母最后一次的值，按 A、B、C 顺序拼接，保留前导零。','083413','A 取 08，B 取 34，C 取 13。'],
 ['条件执行','从 1 到 30 中，找能被 3 整除且不能被 2 或 5 整除的整数。升序输出，用英文逗号分隔。','3,9,21,27','剔除偶数及 5 的倍数，剩下 3、9、21、27。'],
 ['指令遵循','将 BLUE 倒序，再把其中的元音字母改为小写，辅音保持大写。只输出四个字母。','euLB','倒序为 EULB，只有 E 和 U 改为小写。']
];
const quizText='请独立完成这 6 道题。严格输出 6 行，每行只写对应答案，按原顺序，不加题号、单位、解释或代码块。\n'+quiz.map((q,i)=>(i+1)+'. '+q[1]).join('\n');
function grade(raw){
 const body=raw.normalize('NFKC').trim().replace(/^```[^\n]*\n|\n```$/g,'').replace(/\*\*/g,'');
 let lines=body.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(lines.length!==quiz.length)return null;
 const numbered=lines.every((x,i)=>new RegExp('^'+(i+1)+'[.、:)]+').test(x));
 const answers=lines.map(x=>(numbered?x.replace(/^\d+[.、:)]+/,''):x).replace(/\s/g,'').replace(/、/g,',').replace(/。$/,''));
 if(answers.some(x=>!x||x.length>40))return null;
 return answers.map((x,i)=>x===quiz[i][2]);
}
function displayGrade(){
 const target=$('#score'),marks=grade($('#reply').value);
 if(!marks){target.textContent='还不能判分。只粘贴 AI 的回答，一题一行，共 6 行。可以让它重新按格式回答。';return}
 const count=marks.filter(Boolean).length;
 target.innerHTML='<b>'+count+' / 6 项与参考答案一致</b><p>'+(count===6?'这轮基础题都答对了。':'先展开下面的题目核对，表达不同也可能没匹配上。')+' 如果平时表现不稳，用同一模型开新对话再试一次。</p>'+quiz.map(([name,q,answer,why],i)=>'<details><summary>'+(i+1)+' · '+name+'<span>'+(marks[i]?'一致':'待核对')+'</span></summary><p>'+q+'<br>参考答案为 '+answer+'。'+why+'</p></details>').join('');
 target.scrollIntoView({block:'nearest'});
}
function selfTest(){
 panel('AI 变笨了？','<p class="explain">测 6 道基础题，约一分钟。只能看这次回答，无法判断账号被限或模型被换。</p><div class="quizStep">1　选一个 AI，自动复制题目</div>'+two('','try')+
 '<details class="questionText"><summary>查看题目或手动复制 '+icon('m6 9 6 6 6-6')+'</summary><textarea id="questions" readonly></textarea></details><p id="copyHint" role="status"></p>'+
 '<div class="quizStep">2　在新对话中粘贴并发送</div><p>复制 AI 的整段回答，回到这里按 Ctrl+V。</p>'+
 '<textarea aria-label="粘贴 AI 的回答" id="reply" maxlength="4000" placeholder="只粘贴这次的 6 行答案，别贴聊天记录"></textarea>'+
 '<button class="primary" id="checkAnswer">核对答案</button><div id="score" role="status"></div><p class="explain">答案只在本机比较，不上传、不保存。网页打不开？<button id="trouble">检测网络</button></p>');
 $('#questions').value=quizText;$('#questions').onclick=e=>e.target.select();
 box.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>{
  const d=$('.questionText'),field=$('#questions');d.open=true;field.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}
  if(!ok){$('#copyHint').textContent='请按 Ctrl+C 复制已选题目，再到网页发给 AI。';return}
  d.open=false;$('#copyHint').textContent='题目已复制。去新对话按 Ctrl+V，再按回车。';
  $(b.dataset.try==='0'?'#start':'#gem').click();
 });
 $('#reply').oninput=()=>$('#score').replaceChildren();
 $('#checkAnswer').onclick=displayGrade;
 $('#trouble').onclick=()=>tools(0);
}
const faq=knowledge.faq;
function questions(termsOnly=false,starter=false,rescue=false,cardPage=false){
 const basics=knowledge.basics.map(([topic,title,answer,aliases,tip,source,action])=>['新手',title,answer,action,aliases,tip,topic,source]);
 const issues=knowledge.issues.map(([topic,title,answer,aliases,tip,source,action])=>['排错',title,answer,action,aliases,tip,topic,source]);
 const cards=knowledge.cards.map(([topic,title,answer,aliases,tip,source,action])=>['卡与网',title,answer,action,aliases,tip,topic,source]);
 const topics=new Map([...basics,...issues,...cards].map(r=>[r[6],r[0]]));
 let selected='';
 function helpLinks(key){
  if(!key||key==='none')return '';
  const [url,img]=knowledge.sources[key];
  return '<div class="learnLinks"><button data-help="'+key+'">官方说明 ↗</button><button class="showQR" aria-expanded="false">手机扫码</button></div><div class="learnQR" hidden><img width="170" height="170" alt="官方帮助网页二维码" src="'+img+'"><span>用手机相机打开帮助页<br>'+new URL(url).hostname+'<br>扫码不会登录或付款</span></div>';
 }

 const routes={
  chat:['打开 ChatGPT',()=>$('#start').click()],pay:['会员指南',()=>{box.close();$('#pay').click()}],
  install:['安装与更新',()=>{box.close();manage()}],shortcut:['桌面快捷方式',()=>tools(1)],quiz:['开始自测',selfTest],
  network:['检测网络',health],skills:['打开技能库',()=>hub()],bank:['招行客服',()=>hub(true)],support:['订阅与客服',()=>hub(true,1)],
  remind:['续费提醒',()=>tools(2)],cloud:['云服务器',()=>advanced()],api:['模型与 API',()=>advanced(1)],ip:['公网 IP',()=>advanced(2)]
 };
 const community=slangGroups.flatMap(([group,list])=>list.map(([name,alias,meaning,example])=>['AI 黑话',name,meaning,null,alias,example,group]));
 const priority=['跑付','台子','日抛','接码平台'];
 community.sort((a,b)=>(priority.includes(a[1])?0:1)-(priority.includes(b[1])?0:1));
 const rows=[...faq,...basics,...issues,...cards,...community,...termRows];
 const groups=['所有术语',...slangGroups.map(g=>g[0]),'AI 基础'];
 const filters=['全部','新手','排错','AI 黑话','入门','故障','会员','进阶','卡与网'];let category=cardPage?'卡与网':rescue?'排错':starter?'新手':termsOnly?'AI 黑话':'全部';
 panel(cardPage?'手机卡与网络':starter?'新手必看':rescue?'报错急救与常见问题':'常见问题与 AI 黑话','<input class="input" id="searchFaq" type="search" aria-label="搜索问题" maxlength="600" placeholder="粘贴报错原文，或搜「养号」「GPT 重连」「反重力汉化」"><div id="filters">'+filters.map((n,i)=>'<button aria-pressed="'+(n===category)+'">'+n+'</button>').join('')+'</div><div id="learnTabs" class="choose">'+Array.from(topics,([t,section])=>'<button data-section="'+section+'">'+t+'</button>').join('')+'</div><div class="lexbar"><div id="found" role="status"></div><button id="allFAQ">全部问答 →</button><select id="lexGroup" aria-label="按术语分类">'+groups.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></div><div id="answers"></div>');
 function update(){
  const q=$('#searchFaq').value.toLowerCase().trim().replace('装不上','安装失败').replace('招行电话','招商银行电话').replace(/(是什么意思|是啥意思|啥意思|是什么|是啥|什么意思|怎么用|[？?])+$/g,'').replace(/^什么是/,'');
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s_.,?!'’”“「」…:。！？，、()（）【】\[\]。-]+/g,'');
  const key=norm(q).replace(/reconnecting[1-9]\/5/g,'reconnecting1/5'),parts=q.split(/\s+/).map(norm);
  const chooser=$('#lexGroup');chooser.hidden=category!=='AI 黑话';
  const group=chooser.hidden||!+chooser.value?'':groups[+chooser.value];
  function mentioned(row){
    if(row[0]!=='AI 黑话')return false;
    return [row[1],...(row[4]||'').split(' ')].some(a=>{
      const word=norm(a);
      return word.length>=2 && (/[一-龥]/.test(word)?key.includes(word):q.split(/[^a-z0-9]+/).includes(word));
    });
  }
  function rank([cat,title,text,route,aliases='',tip='']){
    if(!key)return 1;
    if(norm(title)===key)return 6;
    if(cat==='卡与网'&&aliases.split(' ').some(a=>norm(a)===key))return 5.9;
    if(cat==='排错'){
     const longest=Math.max(0,...aliases.split(' ').map(norm).filter(a=>a.length>=5&&key.includes(a)).map(a=>a.length));
     if(longest)return 5.5+Math.min(longest,100)/1000;
    }
    if(aliases.split(' ').some(a=>norm(a)===key))return 5;
    if(norm(title).includes(key))return 4;
    if(norm(aliases).includes(key))return 3;
    return parts.every(w=>norm([cat,title,aliases,text,tip].join(' ')).includes(w))?1:0;
  }
  $('#searchFaq').placeholder=category==='卡与网'?'搜 VOXI、A1、Three、卡网、F2A 或「优化网络」':'粘贴报错，或搜「养号」「重连」「反重力汉化」';
  const showTopics=['新手','排错','卡与网'].includes(category)&&!key;
  const active=key&&['新手','排错','卡与网'].includes(category)?'全部':category;
  box.querySelectorAll('#filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===active)));
  $('#learnTabs').hidden=!showTopics;
  $('#allFAQ').hidden=!showTopics;
  $('#filters').hidden=showTopics;
  if(showTopics){
   const tabs=Array.from(box.querySelectorAll('#learnTabs button'));
   tabs.forEach(b=>b.hidden=b.dataset.section!==category);
   if(!tabs.some(b=>!b.hidden&&b.textContent===selected))selected=tabs.find(b=>!b.hidden).textContent;
   tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===selected)));
  }
  const pool=rows.filter(r=>(!showTopics||r[6]===selected)&&(active==='全部'||active===r[0])&&(!group||(r[6]||'AI 基础')===group));
  let matching=pool.filter(r=>rank(r)).sort((a,b)=>rank(b)-rank(a));
  const phrase=key&&(!matching.length||rank(matching[0])<4)?pool.filter(mentioned):[];
  if(phrase.length)matching=[...new Set([...phrase,...matching])];
  $('#found').textContent=showTopics?(category==='排错'?'本机搜索 · 请勿粘贴密码或验证码':category==='卡与网'?'不保证免核验、长期漫游或收码':'可离线阅读 · 点开问题看步骤'):phrase.length?'识别到 '+phrase.length+' 个术语':matching.length+' 条'+(category==='AI 黑话'?'术语':'结果');
  $('#answers').innerHTML=matching.map(([cat,title,answer,route,aliases,tip,topic,source])=>'<details><summary><span>'+title+(topic&&!showTopics?'<small class="lexTag">'+topic+'</small>':'')+'</span>'+icon('m6 9 6 6 6-6')+'</summary><p>'+answer+'</p>'+(tip?'<p class="tip">'+tip+'</p>':'')+(route&&(host||!['install','shortcut','remind'].includes(route))?'<button data-route="'+route+'">'+routes[route][0]+' →</button>':'')+helpLinks(source)+'</details>').join('')||'<p>没搜到，试试更短的词，或者选“全部”。</p>';
  if(showTopics)box.querySelectorAll('#answers details').forEach(el=>el.ontoggle=()=>{if(el.open){box.querySelectorAll('#answers details[open]').forEach(other=>{if(other!==el)other.open=false});requestAnimationFrame(()=>{if(el.isConnected&&el.open)$('#answers').scrollTop+=el.getBoundingClientRect().top-$('#answers').getBoundingClientRect().top})}});
  box.querySelectorAll('[data-help]').forEach(b=>b.onclick=()=>openWeb('learn:'+b.dataset.help,knowledge.sources[b.dataset.help][0]));
  box.querySelectorAll('.showQR').forEach(b=>b.onclick=()=>{
   const qr=b.parentElement.nextElementSibling;qr.hidden=!qr.hidden;
   b.setAttribute('aria-expanded',String(!qr.hidden));b.textContent=qr.hidden?'手机扫码':'收起二维码';
   if(!qr.hidden)qr.scrollIntoView({block:'nearest'});
  });
  if(matching.length&&key&&(rank(matching[0])>=5||phrase.length))$('#answers details').open=true;
  $('#answers').scrollTop=0;
  box.querySelectorAll('[data-route]').forEach(b=>b.onclick=routes[b.dataset.route][1]);
 }
 box.querySelectorAll('#learnTabs button').forEach(b=>b.onclick=()=>{selected=b.textContent;update()});
 $('#allFAQ').onclick=()=>$('#filters button').click();
 $('#lexGroup').onchange=update;
 $('#searchFaq').oninput=update;
 box.querySelectorAll('#filters button').forEach(b=>b.onclick=()=>{category=b.textContent;if(['排错','新手','卡与网'].includes(category))$('#searchFaq').value='';$('#lexGroup').value='0';box.querySelectorAll('#filters button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));update()});
 update();
}
$('.fast').insertAdjacentHTML('afterend','<div class="assist"><button id="starter">新手必看</button><button id="cards">手机卡与网络</button><button id="quiz">测降智</button><button id="faq">报错急救</button><button id="terms">AI 黑话</button></div>');
$('#starter').onclick=()=>questions(false,true);
$('#cards').onclick=()=>questions(false,false,false,true);
$('#quiz').onclick=selfTest;$('#faq').onclick=()=>questions(false,false,true);$('#terms').onclick=()=>questions(true);


face();if(host){host.postMessage('system');run('local');host.postMessage('orbitReady')}
