# Offline regression tests against the built client. No API key or network required.
$ErrorActionPreference='Stop'
$assembly=[System.Reflection.Assembly]::LoadFile((Join-Path $PSScriptRoot 'app\Lesson.exe'))
$client=$assembly.GetType('DeepSeekClient',$true)
$parse=$client.GetMethod('Parse',[System.Reflection.BindingFlags]'NonPublic,Static')
function Test-LessonResponse([string]$Frame,[int]$ExitCode,[int]$Status,[string]$Failure,[string]$Family='',[int]$Delay=0,[string]$Body=''){
    $r=$parse.Invoke($null,@($Frame,$ExitCode))
    if($r.Status -ne $Status -or $r.Failure -ne $Failure -or $r.Family -ne $Family -or
       $r.RetryMs -ne $Delay -or $r.Body -cne $Body){
        throw "Unexpected transport result for HTTP $Status, exit $ExitCode"
    }
}
$crlf="`r`n"
$ipv4="0.203 0.251 192.0.2.2"
$body='{"content":"中文 \"引号\" \n"}'
Test-LessonResponse "HTTP/1.1 200 OK$crlf$crlf$body`n200 $ipv4" 0 200 '' IPv4 0 $body
Test-LessonResponse "HTTP/2 200`ncontent-type: application/json`n`n$body`n200 0.1 0.2 2001:db8::1" 0 200 '' IPv6 0 $body
$interim="HTTP/1.1 100 Continue$($crlf)Retry-After: 88$crlf$crlf"
Test-LessonResponse "$($interim)HTTP/1.1 429 Rate limited$($crlf)retry-after: 12$crlf$crlf$body`n429 $ipv4" 0 429 '' IPv4 12000
foreach($code in 302,401,402,403,408,500,503){
    Test-LessonResponse "HTTP/1.1 $code Error$crlf$crlf$body`n$code $ipv4" 0 $code '' IPv4
}
Test-LessonResponse "`n000 0.000000 0.000000 " 28 408 'connect_timeout'
Test-LessonResponse "`n000 $ipv4" 28 408 'response_timeout' IPv4
Test-LessonResponse '' 6 503 'dns'
Test-LessonResponse '' 7 503 'connect'
Test-LessonResponse '' 60 503 'tls'
Test-LessonResponse '' 63 503 'size'
Test-LessonResponse '' 0 503 'protocol'
Test-LessonResponse "HTTP/1.1 403 Forbidden$crlf$crlf$body`n200 $ipv4" 0 503 'protocol'
"PASS 18 offline network tests"
