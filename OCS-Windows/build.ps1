$ErrorActionPreference='Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
 python prepare.py
 if($LASTEXITCODE -ne 0){throw 'Preparation failed'}
 node --check panel.js
 if($LASTEXITCODE -ne 0){throw 'Syntax error'}
 foreach($file in Get-ChildItem -LiteralPath .\app -Filter '*.dll'){
   $signature=Get-AuthenticodeSignature -LiteralPath $file.FullName
   if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'CN=Microsoft Corporation,'){throw 'WebView2 signature mismatch'}
 }
 & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /win32icon:lesson.ico /out:app\Lesson.exe /r:System.Net.Http.dll /r:System.Web.dll /r:System.Web.Extensions.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:app\Microsoft.Web.WebView2.Core.dll /r:app\Microsoft.Web.WebView2.WinForms.dll /res:panel.js,panel.js /res:system-prompt.txt,system-prompt.txt /res:search-prompt.txt,search-prompt.txt /res:fixture.js,fixture.js /res:study.html,study.html /res:cards.html,cards.html /res:video.html,video.html /res:quiz.html,quiz.html /res:sample.webm,sample.webm /r:System.Runtime.dll /r:System.Runtime.InteropServices.WindowsRuntime.dll /r:"$env:WINDIR\System32\WinMetadata\Windows.Media.winmd" /r:"$env:WINDIR\System32\WinMetadata\Windows.Graphics.winmd" /r:"$env:WINDIR\System32\WinMetadata\Windows.Foundation.winmd" /r:"$env:WINDIR\System32\WinMetadata\Windows.Storage.winmd" LessonOCR.cs DeepSeekClient.cs Lesson.cs
 if($LASTEXITCODE -ne 0){throw 'Compile error'}
} finally{Pop-Location}
