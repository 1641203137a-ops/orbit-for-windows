$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$mode=$env:ORBIT_MODE
$exe=$env:ORBIT_EXE

$url='https://persistent.oaistatic.com/codex-app-prod/ChatGPT-x64.msix'
$publisher='CN=50BDFD77-8903-4850-9FFE-6E8522F64D5B'
$file=$env:ORBIT_PATH
$script:package='未检测'
$origin='未检测'
$clock='无法核对'
function Emit($state,$message){
 [Console]::WriteLine((@{state=$state;message=$message;local="$installed";online="$remote";operation=$mode;package=$script:package;origin=$origin;clock=$clock;size=$size}|ConvertTo-Json -Compress))
}
function InstalledVersion {
 $script:package="未安装"
 $pkg=Get-AppxPackage -Name OpenAI.Codex -ErrorAction Stop
 if($pkg){
  if($pkg.PackageFamilyName -ne 'OpenAI.Codex_2p2nqsd0c76g0' -or $pkg.Publisher -ne $publisher -or $pkg.Architecture -ne 'X64'){throw '本机应用身份或架构不匹配。'}
  $script:package=if("$($pkg.Status)" -eq "Ok"){"正常"}else{"需修复"}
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
  if($id.Name -cne 'OpenAI.Codex' -or $id.Publisher -cne $publisher -or $id.ProcessorArchitecture -ne 'x64'){throw '安装包与官方版本信息不一致。'}
  $v=[version]$id.Version
  if($v.Revision -lt 0){throw "安装包版本无效。"}
  return $v
 }finally{$zip.Dispose()}
}
try{
 if($env:PROCESSOR_ARCHITECTURE -ne 'AMD64'){throw '仅支持 Windows x64。'}
 $installed=InstalledVersion
 if($mode -eq 'local'){Emit local '已检查本机。';return}
 if($mode -notin 'check','install','export','offline','verify'){throw '不支持的操作。'}
 $offline=$mode -in 'offline','verify'
 if($offline){
  $origin='本地文件'
  if(![IO.File]::Exists($file) -or [IO.Path]::GetExtension($file) -ine '.msix'){throw '请选择官方 .msix 文件。'}
  $path=$file
 }else{
  $origin='未连通'
  Emit busy '正在查询官方安装源…'
  $h=@{}
  $headers=& "$env:windir\System32\curl.exe" -q -fsSI --connect-timeout 4 --max-time 10 $url 2>$null
  if($LASTEXITCODE){throw '下载源未响应。'}
  foreach($line in $headers){if($line -match '^([^: ]+):\s*(.*)$'){$h[$Matches[1]]=$Matches[2].Trim()}}
  if($h['x-ms-meta-package_identity'] -cne 'OpenAI.Codex' -or $h['x-ms-meta-architecture'] -ne 'x64'){throw '来源未确认。'}
  $remote=[version]$h['x-ms-meta-package_version']
  $size=[long]$h['Content-Length']
  if(!$remote -or $remote.Revision -lt 0 -or $size -le 0){throw '元数据异常。'}
  $origin='可访问'
  try{
   $dt=[DateTimeOffset]::Parse($h['Date'],[cultureinfo]::InvariantCulture)
   $clock=if([math]::Abs(($dt-[DateTimeOffset]::UtcNow).TotalMinutes) -gt 10){'与响应时间差距大，请核对'}else{'与响应时间接近'}
  }catch{}
  if($installed -ge $remote -and $script:package -eq '正常' -and $mode -ne 'export'){Emit current '当前版本无需更新。';return}
  if($mode -eq 'check'){Emit available '官方安装包可用。';return}
  if($mode -eq 'export' -and ([IO.Path]::GetExtension($file) -ine '.msix' -or [IO.File]::Exists($file))){throw '请另选未使用的 .msix 文件名，避免覆盖。'}
  $folder=if($mode -eq 'export'){[IO.Path]::GetDirectoryName($file)}else{[IO.Path]::GetTempPath()}
  $path=Join-Path $folder ('Orbit-'+[guid]::NewGuid().ToString('N')+'.msix')
 }
 try{
  if(!$offline){
   if(([IO.DriveInfo]::new([IO.Path]::GetPathRoot($path))).AvailableFreeSpace -lt $size){throw '空间不足，请清理磁盘或更换位置。'}
   Emit busy '正在下载官方包…'
   $info=New-Object Diagnostics.ProcessStartInfo
   $info.FileName="$env:windir\System32\curl.exe"
   $info.UseShellExecute=$false
   $info.CreateNoWindow=$true
   $info.Arguments='-q -fs --connect-timeout 12 --max-time 1800 --retry 1 --max-filesize '+$size+' --output "'+$path+'" '+$url
   $p=[Diagnostics.Process]::Start($info)
   $last=-1
   try{
    while(!$p.WaitForExit(750)){
     if([IO.File]::Exists($path)){
      $pct=[math]::Min(100.0,[math]::Floor(100.0*([IO.FileInfo]$path).Length/$size))
      if($pct -ne $last){Emit busy "正在下载官方包 · $pct%";$last=$pct}
     }
    }
    if($p.ExitCode -ne 0 -or ![IO.File]::Exists($path) -or ([IO.FileInfo]$path).Length -ne $size){throw '下载未完成。可以改用本地安装包。'}
   }finally{$p.Dispose()}
  }
  Emit busy '正在验证数字签名、应用身份和版本…'
  $guard=[IO.File]::Open($path,'Open','Read','Read')
  try{
   $v=CheckPackage $path
   if($offline){$remote=$v}elseif($remote -ne $v){throw '包版本与官方信息不一致。'}
   if($mode -eq 'verify'){Emit verified '安装包校验通过。';return}
   if($mode -ne 'export'){
    $installed=InstalledVersion
    if($installed -gt $remote){Emit current '本机版本更高，不会降级。';return}
    if($installed -eq $remote -and $script:package -eq '正常'){Emit current '本机已安装相同版本，无需重装。';return}
    Emit busy '正在提交给 Windows 安装…'
    $argsApp=@{Path=$path;ErrorAction='Stop'}
    if((Get-Command Add-AppxPackage).Parameters.ContainsKey('DeferRegistrationWhenPackagesAreInUse')){$argsApp.DeferRegistrationWhenPackagesAreInUse=$true}
    Add-AppxPackage @argsApp
   }
  }finally{$guard.Dispose()}
  if($mode -eq 'export'){[IO.File]::Move($path,$file);
   $licensePath=Join-Path $folder 'ChatGPT-License.xml'
   $tmpLicense=Join-Path $folder ([guid]::NewGuid().ToString('N')+'.tmp')
   try{
    if([IO.File]::Exists($licensePath)){Emit exported '已保存安装包。已有许可证未改动，如需整机部署请核对许可证。';return}
    & "$env:windir\System32\curl.exe" -q -fsS --connect-timeout 5 --max-time 20 --max-filesize 1048576 --output $tmpLicense https://persistent.oaistatic.com/codex-app-prod/ChatGPT-License.xml 2>$null
    if($LASTEXITCODE -or (Get-FileHash -LiteralPath $tmpLicense).Hash -ne 'C26569DBC30C1F630D49A9BD305B6496B1A467319F495B21D1FC7919D3C0481A'){throw '许可证需重新核对'}
    [IO.File]::Move($tmpLicense,$licensePath)
    Emit exported '已保存安装包与整机部署许可证。请连同 Orbit.exe 复制到 U 盘。'
   }catch{Emit exported '安装包已保存。未取得已知版本的许可证，整机部署前请查阅官方说明。'}
   finally{if([IO.File]::Exists($tmpLicense)){[IO.File]::Delete($tmpLicense)}}
   return}
  $installed=InstalledVersion
  if($installed -ge $remote -and $script:package -eq '正常'){Emit installed '安装完成，已核对版本。'}
  elseif($installed){Emit pending '保存工作后完全退出 ChatGPT，再打开并复查。'}
  else{throw 'Windows 未完成注册，请检查应用安装程序。'}
 }finally{if(!$offline -and [IO.File]::Exists($path)){[IO.File]::Delete($path)}}
}catch{
 $m=$_.Exception.Message
 if($m -match '0x803F8001|0xC0EA000A|0x80073CF9|0x80073CFF'){$m='请检查商店许可与安装权限。整机离线部署需管理员使用许可证，详见随包说明。'}
 elseif($m -match '0x80073D02|0x80070020'){$m='文件正在使用，保存工作并完全退出 ChatGPT 后重试。'}
 elseif($m -match '0x80070005'){$m='访问被拒绝。请检查用户权限及学校设备管理策略。'}
 elseif($m -match '0x80073CF3'){$m='依赖缺失或包冲突，请通过 Microsoft Store 修复。'}
 elseif($m -match '0x80070070'){$m='系统盘空间不足。'}
 elseif($origin -eq '未连通'){$m='官方安装源不可用。可选择本地包或微软商店。'}
 elseif($m -match '[a-zA-Z]:\\' -or $m.Length -gt 140){$m='操作未完成，请检查系统环境、磁盘空间或本地文件。'}
 Emit error $m;exit 1
}
