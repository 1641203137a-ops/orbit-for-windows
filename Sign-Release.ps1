param([Parameter(Mandatory=$true)][string]$File)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$path=(Resolve-Path -LiteralPath $File).Path
$name=[Reflection.AssemblyName]::GetAssemblyName($path)
if ($name.Name -cne 'Orbit' -or [IO.Path]::GetFileName($path) -cne 'Orbit.exe'){throw 'Build with -Out Orbit.exe first.'}
$secret=Join-Path $env:LOCALAPPDATA 'OrbitPublisher\release.dpapi'
$blob=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secret),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
$rsa=New-Object Security.Cryptography.RSACryptoServiceProvider
$rsa.PersistKeyInCsp=$false
try{
    $rsa.ImportCspBlob($blob)
    if($rsa.ToXmlString($false) -cne (Get-Content "$PSScriptRoot/desktop/release.pub" -Raw).Trim()){throw 'Wrong publisher key.'}
    $hash=(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
    $data=[Text.Encoding]::ASCII.GetBytes("Orbit/$($name.Version)/$hash")
    $signature=$rsa.SignData($data,'SHA256')
    if(!$rsa.VerifyData($data,'SHA256',$signature)){throw 'Signature verification failed.'}
    [IO.File]::WriteAllText("$path.sig",[Convert]::ToBase64String($signature),[Text.Encoding]::ASCII)
    [IO.File]::WriteAllText((Join-Path (Split-Path $path) 'SHA256SUMS'),"$hash  Orbit.exe",[Text.Encoding]::ASCII)
    Write-Output "Verified update signature for $($name.Version)"
}finally{$rsa.Dispose();[Array]::Clear($blob,0,$blob.Length)}
