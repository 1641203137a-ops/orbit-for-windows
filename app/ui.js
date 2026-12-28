const $=s=>document.querySelector(s),host=window.chrome?.webview;
document.querySelectorAll('[data-win]').forEach(b=>b.onclick=()=>host.postMessage(b.dataset.win));
$('#steps').innerHTML='<span class="step active">版本管理</span><span class="rail"></span><span class="step">Windows · x64</span>';
$('#stage').innerHTML='<section class="view in"><h1 id="title">正在检查版本</h1><p id="msg" role="status">读取本机的 Codex 桌面版信息…</p><div class="versions"><div>本机版本<b id="local">—</b></div><div>官方版本<b id="online">—</b></div></div><label class="daily"><input type="checkbox" id="daily" disabled><span>每天自动更新<small>中午 12 点检查，错过后补查。不会强制关闭 Codex。</small></span></label><button class="primary" id="go" disabled>检查中…</button></section>';
$('footer').innerHTML='<span>OpenAI 官方源 · 无需登录 Orbit</span><button class="footer-link" id="help">使用说明</button>';
$('#sheet').innerHTML='<h2>更新说明</h2><p style="margin:18px 0;line-height:1.9">Orbit 直接从 OpenAI 下载桌面版，核对数字签名和应用身份后交给 Windows 安装。自动更新仅针对已安装的 Codex，登录 Windows 后在后台运行，可能消耗数百 MB 流量。关闭此选项会移除 Orbit 登录启动项并停止后台检查，Codex 内置更新不受影响。</p><button class="primary">知道了</button>';
$('#help').onclick=()=>$('#sheet').showModal();
$('#sheet button').onclick=()=>$('#sheet').close();
let next='check';
function run(mode){
 $('#go').disabled=$('#daily').disabled=true;
 $('#go').textContent='处理中…';
 host.postMessage(mode);
}
$('#go').onclick=()=>run(next);
$('#daily').onchange=e=>run(e.target.checked?'enable':'disable');
host?.addEventListener('message',({data:d})=>{
 if(!d.state)return;
 const busy=d.state==='busy',available=d.state==='available';
 $('#title').textContent=({current:'已是最新版本',busy:'正在处理',available:d.local?'发现新版本':'安装 Codex',error:'操作未完成',pending:'等待重启 Codex'})[d.state]||'Codex 桌面版';
 $('#msg').textContent=d.message;
 $('#local').textContent=d.local|| (d.state==='error'?'—':'未安装');
 $('#online').textContent=d.online||'—';
 $('#daily').checked=!!d.daily;
 $('#daily').disabled=busy||d.daily==null;
 $('#go').disabled=busy;
 next=available?'install':'check';
 $('#go').textContent=busy?'请稍候…':available?(d.local?'下载并更新':'下载并安装'):'重新检查';
});
if(host)run('check');else $('#msg').textContent='请运行 Orbit.exe。';

