param(
    [Parameter(Mandatory=$true)][string]$Html,
    [string]$Icon,
    [string]$Out = 'Orbit.exe',
    [string]$Cover,
    [switch]$Probe
)
$ErrorActionPreference='Stop'
$source = (Resolve-Path -LiteralPath $Html).Path
if ($Cover) { $coverFile = (Resolve-Path -LiteralPath $Cover).Path }
if ($Icon) { $iconFile = (Resolve-Path -LiteralPath $Icon).Path }
$target = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Out)
Push-Location -LiteralPath $PSScriptRoot
try {
    $version = '1.0.2420.47'
    $archiveHash = '8E5A7307D71507EDBBE02CAC27215D71058BBD82CD256CEF60F06B945907610A'
    $core = 'package\lib\net45\Microsoft.Web.WebView2.Core.dll'
    $native = 'package\build\native\x64\WebView2Loader.dll'
    if (-not (Test-Path -LiteralPath $core)) {
        if (-not (Test-Path webview.zip)) {
            $uri = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
            curl.exe --silent --show-error --fail --location $uri --output webview.zip
            if ($LASTEXITCODE) {throw 'Could not retrieve the WebView2 SDK.'}
        }
        if ((Get-FileHash webview.zip).Hash -ne $archiveHash) {throw 'Unexpected WebView2 SDK archive.'}
        Expand-Archive -LiteralPath webview.zip -DestinationPath package -Force
    }
    $options = @(
       '/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/win32manifest:app.manifest',
       "/out:$target",'/r:System.Drawing.dll','/r:System.Windows.Forms.dll',"/r:$core",
       "/resource:$source,index.html","/resource:$core,Microsoft.Web.WebView2.Core.dll",
       "/resource:$native,WebView2Loader.dll",'/resource:package\LICENSE.txt,WebView2.LICENSE.txt',
       '/resource:package\NOTICE.txt,WebView2.NOTICE.txt'
    )
    if ($Icon) { $options += "/win32icon:$iconFile" }
    if ($Cover) { $options += "/resource:$coverFile,cover.png" }
    $options += '/resource:release.pub,release.pub'
    if ($Probe) { $options += '/define:PROBE' }
    & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @options Orbit.cs Updater.cs Tools.cs Manager.cs SelfUpdate.cs /r:System.Management.dll /r:Microsoft.VisualBasic.dll '/r:System.Web.Extensions.dll' '/resource:Update.ps1,Update.ps1'
    if ($LASTEXITCODE) {throw 'Build failed.'}
    Get-Item -LiteralPath $target | Select-Object FullName,Length
} finally {Pop-Location}
