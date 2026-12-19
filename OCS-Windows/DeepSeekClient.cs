using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

// Keep transport policy local to the two DeepSeek endpoints. An attempt sends
// at most one POST. The panel owns retries and respects the server's delay.
sealed class DeepSeekClient : IDisposable {
    static readonly string Curl=Path.Combine(Environment.SystemDirectory,"curl.exe");
    static readonly Encoding Utf8=new UTF8Encoding(false);
    readonly HttpClient legacy=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){
        Timeout=TimeSpan.FromSeconds(28),MaxResponseContentBufferSize=2097152
    };
    public void Dispose(){legacy.Dispose();}
    public sealed class Result {
        public int Status;
        public string Body="",Transport="",Family="",Failure="";
        public double RetryMs;
        public long ElapsedMs;
        public int ExitCode;
        public Result(int status,string failure=""){Status=status;Failure=failure;}
    }
    static double Retry(RetryConditionHeaderValue h){
        if(h==null)return 0;
        if(h.Delta.HasValue)return h.Delta.Value.TotalMilliseconds;
        return h.Date.HasValue?Math.Max(0,(h.Date.Value-DateTimeOffset.UtcNow).TotalMilliseconds):0;
    }
    public Task<Result> SendAsync(bool search,string key,string json,CancellationToken token){
        if(!Regex.IsMatch(key??"", @"\Ask-[A-Za-z0-9_-]{12,180}\z"))throw new ArgumentException("Invalid API key format");
        if(String.IsNullOrEmpty(json)||json[0]!='{'||json.Length>160000)throw new ArgumentException("Invalid JSON payload");
        var uri=new Uri("https://api.deepseek.com/"+(search?"v1/tools/search":"chat/completions"));
        return Task.Run(async ()=>{
            var clock=Stopwatch.StartNew();
            string transport="framework";
            Result result;
            using(var deadline=CancellationTokenSource.CreateLinkedTokenSource(token)){
                deadline.CancelAfter(30500);
                try{
                    var proxy=WebRequest.DefaultWebProxy;
                    // Keep the system's proxy/PAC rules. For a direct connection
                    // use Windows curl's Happy Eyeballs, including IPv6-only LANs.
                    bool direct=proxy==null||proxy.IsBypassed(uri);
                    deadline.Token.ThrowIfCancellationRequested();
                    if(direct&&File.Exists(Curl)){
                        transport="windows-curl";
                        result=RunCurl(uri,key,json,deadline.Token);
                    }else{
                        transport=direct?"framework":"framework-proxy";
                        result=await FrameworkPost(uri,key,json,deadline.Token).ConfigureAwait(false);
                    }
                }catch(OperationCanceledException){result=new Result(408,"timeout");}
                catch(Exception){result=new Result(503,"transport");}
                token.ThrowIfCancellationRequested();
                if(deadline.IsCancellationRequested)result=new Result(408,"timeout");
                result.Transport=transport;
                result.ElapsedMs=clock.ElapsedMilliseconds;
                return result;
            }
        },token);
    }
    async Task<Result> FrameworkPost(Uri uri,string key,string json,CancellationToken token){
        using(var req=new HttpRequestMessage(HttpMethod.Post,uri)){
            req.Content=new StringContent(json,Utf8,"application/json");
            req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",key);
            using(var resp=await legacy.SendAsync(req,token).ConfigureAwait(false)){
                var r=new Result((int)resp.StatusCode);
                if(resp.IsSuccessStatusCode)r.Body=await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
                r.RetryMs=Retry(resp.Headers.RetryAfter);
                return r;
            }
        }
    }
    static string Quote(string s){
        return "\""+s.Replace("\\","\\\\").Replace("\"","\\\"").Replace("\r","\\r").Replace("\n","\\n").Replace("\t","\\t")+"\"";
    }
    static void Stop(Process p){
        try{if(!p.HasExited)p.Kill();}
        catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
    }
    static Result RunCurl(Uri uri,string key,string json,CancellationToken token){
        // -q must be first, so personal curl config cannot enable redirects or tracing.
        // Neither credentials nor the body appear in the command line or temp files.
        var info=new ProcessStartInfo{
            FileName=Curl,WorkingDirectory=Environment.SystemDirectory,
            Arguments=@"-q --silent --proto =https --connect-timeout 7 --max-time 28 --max-filesize 2097152 --include --suppress-connect-headers --write-out ""\n%{http_code} %{time_connect} %{time_appconnect} %{remote_ip}"" --config -",
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,
            RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Utf8
        };
        info.EnvironmentVariables.Remove("SSLKEYLOGFILE");
        var cfg="url = "+Quote(uri.AbsoluteUri)+"\nproxy = \"\"\nheader = \"Content-Type: application/json\"\n"+
                "header = "+Quote("Authorization: Bearer "+key)+"\ndata-binary = "+Quote(json)+"\n";
        token.ThrowIfCancellationRequested();
        using(var p=Process.Start(info))
        using(token.Register(()=>Stop(p))){
            try{
                var err=p.StandardError.ReadToEndAsync();
                var bytes=Utf8.GetBytes(cfg);
                try{using(var stdin=p.StandardInput.BaseStream)stdin.Write(bytes,0,bytes.Length);}
                finally{Array.Clear(bytes,0,bytes.Length);}
                var output=p.StandardOutput.ReadToEnd();
                p.WaitForExit();
                err.GetAwaiter().GetResult();
                token.ThrowIfCancellationRequested();
                return Parse(output,p.ExitCode);
            }finally{Stop(p);}
        }
    }
    internal static Result Parse(string output,int code){
        int mark=output.LastIndexOf('\n');
        string[] meta=output.Substring(mark+1).TrimEnd().Split(' ');
        string family=meta.Length<4?"":meta[3].Contains(":")?"IPv6":"IPv4";
        if(code!=0){
            string why="network";
            switch(code){
                case 5:case 6:why="dns";break;
                case 7:why="connect";break;
                case 28:why=meta.Length>=3&&Regex.IsMatch(meta[2],@"^0([.,]0+)?$")?"connect_timeout":"response_timeout";break;
                case 35:case 51:case 60:case 77:why="tls";break;
                case 63:why="size";break;
            }
            return new Result(code==28?408:503,why){ExitCode=code,Family=family};
        }
        int status;
        if(mark<0||!Int32.TryParse(meta[0],out status)||status<200||status>599)return new Result(503,"protocol");
        var result=new Result(status){Family=family};
        string payload=output.Substring(0,mark);
        // Skip interim 100/103 responses. Read Retry-After only from the final header.
        for(int i=0;i<10;i++){
            var header=Regex.Match(payload,@"\AHTTP/\S+ ([0-9]{3})[^\n]*\n(?:[^\r\n][^\n]*\n)*\r?\n");
            if(!header.Success)break;
            payload=payload.Substring(header.Length);
            int actual=Int32.Parse(header.Groups[1].Value);
            if(actual<200)continue;
            if(actual!=status)break;
            RetryConditionHeaderValue h;
            var delay=Regex.Match(header.Value,@"(?im)^Retry-After:[ \t]*([^\r\n]+)");
            if(delay.Success&&RetryConditionHeaderValue.TryParse(delay.Groups[1].Value.Trim(),out h))result.RetryMs=Retry(h);
            if(status>=200&&status<300)result.Body=payload;
            return result;
        }
        return new Result(503,"protocol");
    }
}
