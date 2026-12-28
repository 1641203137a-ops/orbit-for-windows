$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$mode=$env:ORBIT_MODE
$exe=$env:ORBIT_EXE

$url='https://persistent.oaistatic.com/codex-app-prod/ChatGPT-x64.msix'
$publisher='CN=50BDFD77-8903-4850-9FFE-6E8522F64D5B'
function Digest($path){
 $sha=[Security.Cryptography.SHA256]::Create()
 try{return [Convert]::ToBase64String($sha.ComputeHash([IO.File]::ReadAllBytes($path)))}finally{$sha.Dispose()}
}
function Emit($state,$message){
 [Console]::WriteLine((@{state=$state;message=$message;local="$installed";online="$remote";daily=$daily}|ConvertTo-Json -Compress))
}
function InstalledVersion {
 $pkg=Get-AppxPackage -Name OpenAI.Codex
 if($pkg){
  if($pkg.PackageFamilyName -ne 'OpenAI.Codex_2p2nqsd0c76g0' -or $pkg.Publisher -ne $publisher -or $pkg.Architecture -ne 'X64'){throw '本机应用身份或架构不匹配。'}
  return [version]$pkg.Version
 }
}
function CheckPackage($path){
 $sign=Get-AuthenticodeSignature -LiteralPath $path
 if($sign.Status -ne 'Valid'){throw "安装包数字签名无效 ($($sign.Status))。"}
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($path)
 try{
  $entry=$zip.GetEntry('AppxManifest.xml')
  if(!$entry -or $entry.Length -gt 4194304){throw '安装包清单异常。'}
  $xml=New-Object System.Xml.XmlDocument
  $xml.XmlResolver=$null
  $xml.Load($entry.Open())
  $id=$xml.Package.Identity
  if($id.Name -cne 'OpenAI.Codex' -or $id.Publisher -cne $publisher -or $id.ProcessorArchitecture -ne 'x64' -or [version]$id.Version -ne $remote){throw '安装包与官方版本信息不一致。'}
 }finally{$zip.Dispose()}
}
try{
 if($env:PROCESSOR_ARCHITECTURE -ne 'AMD64'){throw '仅支持 Windows x64。'}
 $installed=InstalledVersion
 if($mode -eq 'auto' -and !$installed){Emit skipped '未安装 Codex，已跳过。';return}
 $startup=Join-Path ([Environment]::GetFolderPath('Startup')) 'Orbit-Codex-Daily.lnk'
 $shell=New-Object -ComObject WScript.Shell
 $shortcut=$shell.CreateShortcut($startup)
 $existing=Test-Path -LiteralPath $startup
 if($existing -and $shortcut.TargetPath -ne $exe -and $shortcut.TargetPath -eq (Join-Path $env:LOCALAPPDATA 'Programs\Orbit\Orbit.exe') -and (Test-Path -LiteralPath $shortcut.TargetPath) -and (Digest $shortcut.TargetPath) -eq (Digest $exe)){$exe=$shortcut.TargetPath}
 if($existing -and ($shortcut.TargetPath -ne $exe -or $shortcut.Arguments -ne '--watch')){throw '已有其他 Orbit 启动项。请从开始菜单打开已安装的 Orbit。'}
 if($mode -eq 'enable'){
   $shortcut.TargetPath=$exe
   $shortcut.Arguments='--watch'
   $shortcut.WorkingDirectory=Split-Path -Parent $exe
   $shortcut.WindowStyle=7
   $shortcut.Save()
   if(!(Test-Path -LiteralPath $startup)){throw '无法保存启动项。'}
   Start-Process -FilePath $exe -ArgumentList '--watch' -WindowStyle Hidden
 }
 if($mode -eq 'disable' -and $existing){Remove-Item -LiteralPath $startup -ErrorAction Stop}
 $daily=Test-Path -LiteralPath $startup
 Emit busy '正在查询 OpenAI 官方版本…'
 $h=(Invoke-WebRequest -UseBasicParsing -Uri $url -Method Head -MaximumRedirection 0 -TimeoutSec 25).Headers
 if($h['x-ms-meta-package_identity'] -cne 'OpenAI.Codex' -or $h['x-ms-meta-architecture'] -ne 'x64'){throw '无法确认官方安装包身份。'}
 $remote=[version]$h['x-ms-meta-package_version']
 if(!$remote -or $remote.Revision -lt 0){throw '没有获取到有效的版本号。'}
 if($installed -and $installed -ge $remote){Emit current '当前版本无需更新。';return}
 if($mode -notin 'auto','install'){Emit available ('官方安装包约 '+[math]::Round([long]$h['Content-Length']/1MB)+' MB');return}
 $file=Join-Path ([IO.Path]::GetTempPath()) ('Orbit-'+[guid]::NewGuid().ToString('N')+'.msix')
 try{
  Emit busy '正在连接官方源…'
  $req=[Net.WebRequest]::Create($url)
  $req.AllowAutoRedirect=$false
  $req.Timeout=30000
  $req.ReadWriteTimeout=60000
  $res=$req.GetResponse()
  try{
   if($res.StatusCode -ne 'OK' -or $res.ContentLength -ne [long]$h['Content-Length'] -or $res.ContentLength -le 0){throw '下载信息已变化，请重新检查。'}
   $stream=$res.GetResponseStream()
   $out=[IO.File]::Open($file,'CreateNew','Write','None')
   try{
    $buf=New-Object byte[] 131072
    $last=-1
    while(($count=$stream.Read($buf,0,$buf.Length)) -gt 0){
     $out.Write($buf,0,$count)
     $percent=[math]::Floor(100*$out.Position/$res.ContentLength)
     if($percent -ne $last){Emit busy "正在下载官方安装包  $percent%";$last=$percent}
    }
    if($out.Position -ne $res.ContentLength){throw '下载不完整。'}
   }finally{$out.Dispose()}
  }finally{$res.Dispose()}
  Emit busy '正在验证数字签名、发布者和版本…'
  $guard=[IO.File]::Open($file,'Open','Read','Read')
  try{
   CheckPackage $file
   $installed=InstalledVersion
   if($installed -and $installed -ge $remote){Emit current '当前版本无需更新。';return}
   if($mode -eq 'auto' -and !$installed){Emit skipped '已取消安装。';return}
   Emit busy '正在提交给 Windows 安装…'
   Add-AppxPackage -Path $file -DeferRegistrationWhenPackagesAreInUse -ErrorAction Stop
  }finally{$guard.Dispose()}
  $installed=InstalledVersion
  if($installed -and $installed -ge $remote){Emit current '安装完成，版本已核对。'}
  elseif($installed){Emit pending '请在保存工作后完全退出并重新打开 Codex，再检查版本。'}
  else{throw '未检测到已注册的应用，请检查 Windows 应用安装程序。'}
 }finally{if([IO.File]::Exists($file)){[IO.File]::Delete($file)}}
}catch{Emit error ($_.Exception.Message -replace '\s+',' ');exit 1}



