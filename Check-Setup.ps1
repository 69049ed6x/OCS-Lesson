#requires -Version 5.1
<#
  Read-only checks for the official Windows x64 binaries in OCS Lesson 1.6.6.
  -SelfTest launches only the hash-verified app in its local fixture mode.
  -Network checks HTTPS reachability. No API key or course account is used.
#>
[CmdletBinding()]
param(
    [string]$AppDir,
    [switch]$SelfTest,
    [switch]$Network
)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') {
    Write-Host '[FAIL] Windows x64 is required. For macOS/Linux see the userscript guide.'
    exit 1
}
if (-not $AppDir) {
    $AppDir = if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'OCS-Windows\app')) {
        Join-Path $PSScriptRoot 'OCS-Windows\app'
    } else { $PSScriptRoot }
}
$failed = 0
$warnings = 0
function Write-SetupResult([string]$Level, [string]$Message) {
    if ($Level -eq 'FAIL') { $script:failed++ }
    if ($Level -eq 'WARN') { $script:warnings++ }
    Write-Host "[$Level] $Message"
}
$arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
if ($arch -ne 'AMD64') { Write-SetupResult FAIL "Expected an x64 PC. Detected $arch. Other architectures are unverified." }
else { Write-SetupResult PASS 'Windows x64' }
$build = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion').CurrentBuildNumber
if ([int]$build -lt 22000) { Write-SetupResult WARN "Build $build. This release was tested on Windows 11 x64." }
else { Write-SetupResult PASS "Windows build $build" }
$release = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full' -ErrorAction SilentlyContinue).Release
if ($release -ge 528040) { Write-SetupResult PASS ".NET Framework 4.8 or later (Release $release)" }
else { Write-SetupResult FAIL 'Install .NET Framework 4.8 or later from https://dotnet.microsoft.com/download/dotnet-framework' }

$wvId = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$versions = foreach ($key in @('HKLM:\SOFTWARE\WOW6432Node','HKLM:\SOFTWARE','HKCU:\SOFTWARE')) {
    $v = (Get-ItemProperty "$key\Microsoft\EdgeUpdate\Clients\$wvId" -ErrorAction SilentlyContinue).pv
    if ($v -and $v -ne '0.0.0.0') { $v }
}
if ($versions) { Write-SetupResult PASS ("WebView2 Runtime " + ($versions -join ', ')) }
else { Write-SetupResult WARN 'WebView2 not registered. Use -SelfTest to confirm, or install Evergreen x64 from https://developer.microsoft.com/microsoft-edge/webview2/' }
$expected = [ordered]@{
    'Lesson.exe' = 'CC549F56A7A5688C39FB8989B2D3CB369A610562808F0CE7C5E36C5E1DCC21E7'
    'Microsoft.Web.WebView2.Core.dll' = 'E0D7CE1A7CD11F5BA3CA15986EEF8FEE405B40B72AA69D0FA98030BAA910B9E7'
    'Microsoft.Web.WebView2.WinForms.dll' = '8427511721A4CB7ADA8D0E4466A46EF34106A20F9DFDF51F3FF0B12D969EC494'
    'WebView2Loader.dll' = 'AAB9CEDC175F7C4173A864E4D8B5708CCDE7A2BD5FD07EA7365E85944E6AAFF3'
}
foreach ($name in $expected.Keys) {
    $file = Join-Path $AppDir $name
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { Write-SetupResult FAIL "Missing $name. Extract the entire ZIP."; continue }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -ne $expected[$name]) {
        Write-SetupResult FAIL "Unexpected $name. Check the release or your local rebuild. Skipping launch."
    } else { Write-SetupResult PASS "$name SHA-256" }
}
$curl = Join-Path $env:SystemRoot 'System32\curl.exe'
if (!(Test-Path -LiteralPath $curl)) { Write-SetupResult WARN 'System curl not found. DeepSeek will use .NET instead.' }
else { Write-SetupResult PASS 'System curl available' }

if ($Network) {
    foreach ($url in @('https://i.chaoxing.com/','https://api.deepseek.com/models')) {
        try {
            $request = [Net.WebRequest]::Create($url)
            $request.Method = 'GET'
            $request.AllowAutoRedirect = $false
            $request.Timeout = 9000
            $response = $null
            try { $response = $request.GetResponse() }
            catch [Net.WebException] { $response = $_.Exception.Response; if (!$response) { throw } }
            try {
                $code = [int]$response.StatusCode
                if (($code -ge 200 -and $code -lt 400) -or ($code -eq 401 -and $url -like '*deepseek*')) {
                    Write-SetupResult PASS "$url HTTP $code (connectivity only)"
                } else { Write-SetupResult WARN "$url HTTP $code. Check access." }
            } finally { $response.Close() }
        } catch { Write-SetupResult WARN "$url unreachable from this PowerShell process. Check DNS, proxy and TLS." }
    }
}
if ($SelfTest -and $failed -eq 0) {
    $exe = (Resolve-Path -LiteralPath (Join-Path $AppDir 'Lesson.exe')).Path
    $started = Get-Date
    try {
        $process = Start-Process -FilePath $exe -ArgumentList '--self-test' -WorkingDirectory (Split-Path $exe) -PassThru -WindowStyle Hidden
        $result = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'OCSLesson\self-test.txt'
        if ($process.WaitForExit(48000) -and $process.ExitCode -eq 0 -and (Test-Path -LiteralPath $result) -and
            (Get-Item -LiteralPath $result).LastWriteTime -ge $started -and (Get-Content -Raw -LiteralPath $result -Encoding UTF8) -match 'PASS WebView2') {
            Write-SetupResult PASS 'Local WebView2 startup, video, navigation, fixture response and data directory write'
        } else { Write-SetupResult FAIL 'Startup test failed. Check WebView2, media playback and LocalAppData write access.' }
    } catch { Write-SetupResult FAIL "Startup test failed. $($_.Exception.Message)" }
}
Write-Host "Result: $failed failed, $warnings warnings."
if ($failed) { exit 1 }
if ($warnings) { exit 2 }
exit 0
