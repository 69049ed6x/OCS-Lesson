using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Reflection;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

[assembly: AssemblyVersion("1.6.5.0")]
[assembly: AssemblyFileVersion("1.6.5.0")]

sealed class Lesson : Form {
    const string Home="https://i.chaoxing.com/";
    readonly WebView2 view=new WebView2();
    readonly Label state=new Label();
    readonly Button keyBtn=new Button();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly DeepSeekClient http=new DeepSeekClient();
    object lastSearch,lastAnswer;
    string key="",session="",profile,mode,log,localDir;
    Uri resumePage;
    int count=0,searchCount=0;
    string nextScope="",oldChapter="";
    DateTime resumeUntil=DateTime.MinValue;
    double requestedRate=1;
    bool requestedFill=false,requestedSubmit=false,requestedSearch=true,requestedRandom=true,requestedSkip=true;
    static string Param(Uri url,string name){return System.Web.HttpUtility.ParseQueryString(url.Query)[name]??"";}
    static string Scope(Uri url){
        string c=Param(url,"courseId"),b=Param(url,"clazzid");
        return c.Length>0&&b.Length>0?url.Host+"|"+c+"|"+b:"";
    }
    void NotifyKey(){
        if(web!=null&&session!="")web.PostWebMessageAsJson(json.Serialize(new {session=session,action="key",ready=key!=""}));
    }
    long requestId;
    CancellationTokenSource active;
    bool test,finished;
    bool ApiTest {get{return mode=="--api-test"||mode=="--review-test";}}
    bool Fixture {get{return ApiTest||mode=="--skip-test"||mode=="--self-test"||mode=="--switch-test"||mode=="--recheck-test"||mode=="--lock-test"||mode=="--submit-test";}}
    void PauseForLock(){
        nextScope="";
        if(web==null||session==""||!Study(web.Source))return;
        web.PostWebMessageAsJson(json.Serialize(new {session=session,action="locked"}));
        state.Text="已锁屏。请解锁后核对任务进度，按课程要求在前台观看。";
    }
    void SessionChanged(object sender,SessionSwitchEventArgs e){
        if(e.Reason!=SessionSwitchReason.SessionLock||IsDisposed||!IsHandleCreated)return;
        try{BeginInvoke(new Action(PauseForLock));}catch(InvalidOperationException){}
    }
    CoreWebView2 web;
    [STAThread] static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Lesson(args));
    }
    static string Read(string name) {
        using(var sr=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(name),Encoding.UTF8))return sr.ReadToEnd();
    }
    static bool Official(Uri u) {
        return u!=null && u.IsAbsoluteUri && u.Scheme=="https" && u.IsDefaultPort && (u.Host=="chaoxing.com"||u.Host.EndsWith(".chaoxing.com",StringComparison.OrdinalIgnoreCase));
    }
    bool Study(string s) {
        Uri u;
        if(!Uri.TryCreate(s,UriKind.Absolute,out u))return false;
        if(test)return Fixture && u.Host=="lesson.test" && u.AbsolutePath=="/study.html";
        return Official(u) && (u.AbsolutePath=="/mycourse/studentstudy" || u.AbsolutePath=="/mooc-ans/mycourse/studentstudy");
    }
    Button Tool(string name,Action run, Button b=null){
        b=b??new Button();
        b.Text=name;b.AutoSize=true;b.Height=36;b.Width=82;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
        b.BackColor=Color.FromArgb(34,71,101);b.ForeColor=Color.White;
        b.Cursor=Cursors.Hand;b.Margin=new Padding(4,6,4,6);
        b.Click+=(s,e)=>{if(web!=null)run();};
        return b;
    }
    public Lesson(string[] args) {
        mode=args.Length==1?args[0]:"";
        test=Fixture||mode=="--login-check";
        if((ApiTest||mode=="--with-key")&&Console.IsInputRedirected){
            var provided=Console.ReadLine()??"";
            if(Regex.IsMatch(provided,@"\Ask-[A-Za-z0-9_-]{12,180}\z"))key=provided;
        }
        if(mode=="--resume-study"&&Console.IsInputRedirected){
            Uri page;
            string url=Console.ReadLine();
            if(Uri.TryCreate(url,UriKind.Absolute,out page)&&page.Host=="mooc1.chaoxing.com"&&
               page.UserInfo==""&&Study(url)&&Scope(page)!=""&&Param(page,"chapterId")!=""){
                resumePage=page;
                var provided=Console.ReadLine()??"";
                if(Regex.IsMatch(provided,@"\Ask-[A-Za-z0-9_-]{12,180}\z"))key=provided;
            }
        }
        string parent=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"OCSLesson");
        Directory.CreateDirectory(parent);
        profile=Path.Combine(parent,test?"TestProfile":"WebProfile");
        log=Path.Combine(parent,test?mode.Substring(2)+".txt":"status.txt");
        Text="学习通课程助手  ·  本地独立版 1.6.5"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleMode=AutoScaleMode.Dpi; Font=new Font("Microsoft YaHei UI",9.5f);
        StartPosition=FormStartPosition.CenterScreen;Width=1360;Height=900;MinimumSize=new Size(840,550);
        if(!test)WindowState=FormWindowState.Maximized;
        else {ShowInTaskbar=false;Opacity=0;}
        var bar=new FlowLayoutPanel{Dock=DockStyle.Top, Height=53, BackColor=Color.FromArgb(18,43,65),Padding=new Padding(10,1,0,0),WrapContents=false};
        bar.Controls.Add(new Label{Text="课程助手",Font=new Font(Font,FontStyle.Bold),ForeColor=Color.FromArgb(109,230,211),TextAlign=ContentAlignment.MiddleCenter,Width=90,Height=43});
        bar.Controls.Add(Tool("我的课程",()=>web.Navigate(Home)));
        bar.Controls.Add(Tool("返回",()=>{if(web.CanGoBack)web.GoBack();}));
        bar.Controls.Add(Tool("刷新",()=>web.Reload()));
        bar.Controls.Add(Tool(key==""?"DeepSeek 未设置":"DeepSeek 已设置",Setup,keyBtn));
        bar.Controls.Add(Tool("待补记录",ShowPending));
        bar.Controls.Add(Tool("使用说明",()=>MessageBox.Show(this,"1. 登录超星，进入课程章节。左下角点「检查本页」可以预览题目。\n2. 在顶部设置本次运行的 DeepSeek 密钥。仅在允许使用 AI 的练习中使用，题目与选项会发送到 DeepSeek。\n3. 点「自动提交并继续」开启预填、提交和切章。保留原答、补齐漏选，所有可读题逐题请求，无本地调用次数上限。答齐后三秒提交，可能计分并消耗次数。点「停止」可以取消倒计时。\n4. 默认「开始 / 继续」需手动提交。「仅分析本页」不会提交或切章。\n5. 退出程序清除密钥。要退出账号，请使用学习通的退出登录。","使用说明")));
        state.Dock=DockStyle.Bottom;state.Height=34;state.Padding=new Padding(15,0,0,0);state.TextAlign=ContentAlignment.MiddleLeft;
        state.BackColor=Color.FromArgb(238,245,250);state.ForeColor=Color.FromArgb(20,55,82);state.Text="正在启动 Microsoft Edge WebView2…";
        view.Dock=DockStyle.Fill;Controls.Add(view);Controls.Add(bar);Controls.Add(state);
        Shown+=(s,e)=>{if(!test)SystemEvents.SessionSwitch+=SessionChanged;Start();};
        FormClosed+=(s,e)=>{if(!test)SystemEvents.SessionSwitch-=SessionChanged;key="";Cancel();http.Dispose();};
    }
    void Cancel(){if(active!=null)active.Cancel();active=null;}
    void Setup(){
        using(var f=new Form{Text="DeepSeek 设置",StartPosition=FormStartPosition.CenterParent,ClientSize=new Size(485,200),MaximizeBox=false,MinimizeBox=false,FormBorderStyle=FormBorderStyle.FixedDialog,Font=Font}){
            var note=new Label{Left=18,Top=15,Width=454,Height=60,Text="仅本次运行有效，密钥不会写入文件或发给课程页面。\n使用 AI 时会发送题目和选项，按量计费。请粘贴新的 API Key。"};
            var field=new TextBox{Left=18,Top=83,Width=446,UseSystemPasswordChar=true,MaxLength=190};
            var ok=new Button{Text="本次使用",Left=356,Top=140,Width=108,Height=37,DialogResult=DialogResult.OK};
            var clear=new Button{Text="清除密钥",Left=18,Top=140,Width=100,Height=37,DialogResult=DialogResult.No};
            f.Controls.AddRange(new Control[]{note,field,ok,clear});f.AcceptButton=ok;
            DialogResult r=f.ShowDialog(this);
            if(r==DialogResult.No){Cancel();key="";keyBtn.Text="DeepSeek 未设置";state.Text="密钥已清除。";}
            if(r==DialogResult.OK){
                if(!Regex.IsMatch(field.Text.Trim(),@"^sk-[A-Za-z0-9_-]{12,180}$")){MessageBox.Show(this,"密钥格式无效，未更改设置。");return;}
                Cancel();key=field.Text.Trim();keyBtn.Text="DeepSeek 已设置";state.Text="密钥仅用于本次运行。进入小节可点测试 DeepSeek。";
            }
            field.Clear();NotifyKey();
        }
    }
    void Log(string s){try{File.WriteAllText(log,DateTime.Now.ToString("s")+" "+s,Encoding.UTF8);}catch{}}
    void Finish(string msg,bool ok){
        if(finished)return;
        Log(msg);if(!test)return;
        finished=true;Environment.ExitCode=ok?0:1;BeginInvoke(new Action(Close));
    }
    async void Start(){
        try{
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await view.EnsureCoreWebView2Async(env);
            web=view.CoreWebView2;
            web.Settings.IsPasswordAutosaveEnabled=false;web.Settings.IsGeneralAutofillEnabled=false;
            web.Settings.AreHostObjectsAllowed=false;
            web.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};
            web.NewWindowRequested+=(s,e)=>{
                e.Handled=true;
                Uri to;
                if(Uri.TryCreate(e.Uri,UriKind.Absolute,out to)&&Official(to))BeginInvoke(new Action(()=>web.Navigate(to.AbsoluteUri)));
                else state.Text="该链接不属于超星站点，未打开。";
            };
            web.NavigationStarting+=(s,e)=>{
                Uri u;
                if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out u)||!(Official(u)||(Fixture&&u.Host=="lesson.test"))){
                    e.Cancel=true;state.Text="仅允许超星 HTTPS 页面。";return;
                }
                session="";Cancel();state.Text="正在打开 "+u.Host+" …";
            };
            web.WebMessageReceived+=OnMessage;
            web.NavigationCompleted+=Loaded;
            if(Fixture){
                localDir=Path.Combine(Path.GetDirectoryName(profile),"OfflineFixture");Directory.CreateDirectory(localDir);
                foreach(string name in new[]{"study.html","video.html","quiz.html","cards.html"}){
                    Directory.CreateDirectory(Path.Combine(localDir,"knowledge"));
                    File.WriteAllText(Path.Combine(localDir,name=="cards.html"?"knowledge/cards.html":name),Read(name),Encoding.UTF8);
                }
                using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("sample.webm"))
                using(var f=File.Create(Path.Combine(localDir,"sample.webm")))s.CopyTo(f);
                web.SetVirtualHostNameToFolderMapping("lesson.test",localDir,CoreWebView2HostResourceAccessKind.DenyCors);
                web.Navigate("https://lesson.test/study.html"+(mode=="--review-test"?"?review-test":ApiTest?"?api-test":mode=="--switch-test"?"?courseId=501&clazzid=401&chapterId=1":mode=="--skip-test"?"?skip":mode=="--submit-test"?"?submit":mode=="--recheck-test"?"?recheck":mode=="--lock-test"?"?lock":""));
            }else web.Navigate(resumePage==null?Home:resumePage.AbsoluteUri);
            if(test){await Task.Delay(ApiTest?200000:32000);if(!finished&&!IsDisposed)Finish("TIMEOUT",false);}
        }catch(Exception e){
            Finish("Startup error "+e.GetType().Name,false);
            if(!test)MessageBox.Show(this,"无法启动 WebView2。"+e.Message);
        }
    }

    async void Loaded(object sender,CoreWebView2NavigationCompletedEventArgs e){
        try{
            if(!e.IsSuccess){
                if(e.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                state.Text="加载失败，请刷新。"+e.WebErrorStatus;Finish("Failed "+e.WebErrorStatus,false);return;
            }
            var uri=new Uri(web.Source);
            var launch=resumePage;
            resumePage=null;
            state.Text=uri.Host+"    请从「我学的课」进入课程章节。";
            if(!Study(web.Source)){
                if(mode=="--login-check"&&uri.Host=="passport2.chaoxing.com"&&web.DocumentTitle.Contains("登录")){
                    Finish("PASS official login page "+uri.Host,true);return;
                }
                if(!test)Log("Ready "+uri.Host);
                return;
            }
            string id=Guid.NewGuid().ToString("N");
            session=id;
            string chapter=Param(uri,"chapterId");
            bool resume=nextScope!="" && Scope(uri)==nextScope && DateTime.UtcNow<resumeUntil &&
                chapter!="" && oldChapter!="" && oldChapter!=chapter;
            nextScope="";
            string onready=test?Read("fixture.js"):"";
            if(launch!=null&&Scope(launch)==Scope(uri)&&Param(launch,"chapterId")==chapter)
                onready=key!=""?"startAutomatic();":"startReview();";
            if(test&&mode=="--switch-test"&&chapter=="2"&&!resume){Finish("FAIL resume was not armed",false);return;}
            if(resume)onready="ui('speed').value='"+requestedRate.ToString(System.Globalization.CultureInfo.InvariantCulture)+"';ui('fill').checked="+(requestedFill?"true":"false")+";ui('submit').checked="+(requestedSubmit?"true":"false")+";ui('search').checked="+(requestedSearch?"true":"false")+";ui('random').checked="+(requestedRandom?"true":"false")+";ui('skipUnknown').checked="+(requestedSkip?"true":"false")+";refreshSkip();startReview();";
            if(test&&resume)onready+="(async()=>{for(let i=0;i<65;i++){await wait(200);if(!running||ui('status').textContent.includes('手动提交'))break;}const ok=document.querySelector('#card').contentDocument.querySelector('iframe').contentDocument.querySelectorAll('input[type=radio]')[1]?.checked;host.dataset.outcome=(ok&&calls===1?'PASS full navigation to next lesson and answer':'FAIL '+ui('status').textContent);})();";
            string code=Read("panel.js").Replace("__BRIDGE__",id).Replace("__HAS_KEY__",key!=""||test?"true":"false").Replace("__SELFTEST__",onready);
            string result=await web.ExecuteScriptAsync(code);
            if(session!=id)return;
            bool ok=result=="\"ready\"";
            state.Text=ok?"已加载课程助手 1.6.5。左下角点「自动提交并继续」可在答齐后提交并切章。":"助手加载失败，请刷新章节。";
            if(!ok){Finish("panel initialization error",false);return;}
            if(test){
                bool sentLock=false;
                for(int i=0;i<(ApiTest?390:55);i++){
                    await Task.Delay(500);
                    if(finished||IsDisposed||session!=id)return;
                    if(mode=="--lock-test"&&!sentLock&&await web.ExecuteScriptAsync("document.querySelector('#ocs-ds-local')?.dataset.playing==='yes'")=="true"){
                        sentLock=true;PauseForLock();
                    }
                    string s=await web.ExecuteScriptAsync("document.querySelector('#ocs-ds-local')?.dataset.outcome||''");
                    if(s!="\"\""&&s!="null"){Finish(s,s.Contains("PASS "));return;}
                }
                Finish("no local result",false);
            }else Log("Chapter panel ready");
        }catch(Exception ex){Finish("client error "+ex.GetType().Name,false);}
    }
    public sealed class Input {public string action{get;set;} public double rate{get;set;} public bool fill{get;set;} public bool autoSubmit{get;set;} public string session{get;set;} public long id{get;set;} public bool cancel{get;set;} public Question q{get;set;}
        public int total{get;set;} public int readable{get;set;} public int suggestions{get;set;}
        public int filled{get;set;} public int requests{get;set;} public string phase{get;set;}
        public string stage{get;set;} public string lesson{get;set;} public string section{get;set;}
        public bool skipUnknown{get;set;} public bool popup{get;set;} public int[] numbers{get;set;}
        public string query{get;set;} public bool webSearch{get;set;} public int searches{get;set;}
        public int existing{get;set;} public int[] failed{get;set;} public int[] searchFailed{get;set;} public int[] missing{get;set;} public int[] uncertain{get;set;} public int[] unsupported{get;set;} public int[] randomized{get;set;} public int[] retried{get;set;}
        public int[] reviewed{get;set;} public int[] supplemented{get;set;} public int[] recovered{get;set;} public int[] finalReview{get;set;} public int[] invalid{get;set;} public bool randomFill{get;set;}
        public string reason{get;set;} public string navigation{get;set;} public bool advance{get;set;} public bool? buttonFound{get;set;} public bool confirmClicked{get;set;}
    }
    static bool ValidIndices(int[] indices,int total){
        return indices!=null&&indices.Length<=total&&Array.TrueForAll(indices,i=>i>0&&i<=total);
    }
    string PendingPath {get{return Path.Combine(Path.GetDirectoryName(log),test?"pending-test.txt":"待补记录.txt");}}
    void ShowPending(){
        try{
            if(!File.Exists(PendingPath)){MessageBox.Show(this,"暂无待补记录。");return;}
            using(var f=new Form{Text="待补记录 · 历史记录，完成状态以学习通为准",StartPosition=FormStartPosition.CenterParent,Size=new Size(830,460),Font=Font}){
                var box=new TextBox{Multiline=true,ReadOnly=true,ScrollBars=ScrollBars.Vertical,Dock=DockStyle.Fill,Text=File.ReadAllText(PendingPath,Encoding.UTF8)};
                f.Controls.Add(box);
                f.Shown+=(s,e)=>{box.SelectionStart=box.TextLength;box.ScrollToCaret();};
                f.ShowDialog(this);
            }
        }catch(IOException){state.Text="无法读取待补记录。";}catch(UnauthorizedAccessException){state.Text="无法读取待补记录。";}
    }
    void RecordPending(Input m){
        bool saved=false;
        try{
            if(m.total<1||m.total>9999||!ValidIndices(m.numbers,m.total)||m.numbers.Length==0||
              String.IsNullOrWhiteSpace(m.lesson)||m.lesson.Length>140||Regex.IsMatch(m.lesson,@"[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]|sk-[A-Za-z0-9_-]{12,}")||
              !Regex.IsMatch(m.reason??"",@"\A(unsupported|controls|uncertain)\z"))return;
            string why=m.reason=="unsupported"?"未识别":m.reason=="controls"?"无法核对写入":"未获得有效答案";
            string section=Regex.IsMatch(m.section??"",@"\A(?:cur)?\d{1,20}\z")?"（章节 "+m.section+"）":"";
            string line=DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")+"　"+m.lesson+section+(m.popup?"　视频弹题":"　章节测验")+
                "　第 "+String.Join("、",m.numbers)+" 题　"+why+"　整页未提交"+Environment.NewLine;
            File.AppendAllText(PendingPath,line,Encoding.UTF8);
            saved=true;
        }catch(IOException){}catch(UnauthorizedAccessException){}
        finally{if(!IsDisposed&&session==m.session)web.PostWebMessageAsJson(json.Serialize(new {session=session,deferredId=m.id,saved=saved}));}
    }
    void RecordCounts(Input m){
        if((test&&mode!="--submit-test")||m.total<1||m.total>9999||m.readable>m.total||m.suggestions>m.readable||m.randomized==null||m.filled>m.suggestions+m.randomized.Length||
            m.existing<0||m.existing>m.total||m.filled<0||m.filled>m.total||m.requests<0||m.searches<0)return;
        if(!ValidIndices(m.reviewed,m.total)||!ValidIndices(m.supplemented,m.total)||!ValidIndices(m.recovered,m.total)||!ValidIndices(m.finalReview,m.total))return;
        if(!ValidIndices(m.failed,m.total)||!ValidIndices(m.searchFailed,m.total)||!ValidIndices(m.missing,m.total)||!ValidIndices(m.uncertain,m.total)||!ValidIndices(m.unsupported,m.total)||!ValidIndices(m.randomized,m.total)||!ValidIndices(m.retried,m.total)||!ValidIndices(m.invalid,m.total))return;
        if(!Regex.IsMatch(m.phase??"",@"\A(reading|advice|stopped|prefill|finished|waiting|countdown|submitted|confirmed|skipped)\z"))return;
        if(m.reason!=null&&!Regex.IsMatch(m.reason,@"\A(unsupported|credentials|limit|service|random_off|controls|changed|editing|uncertain|missing|count_mismatch|fill_off|auto_off|button_missing|dialog_open|manual_submit|already_sent|ready|waiting_ack|waiting_confirm|confirm_clicked|confirm_blocked|no_ack|ack|popup_closed)\z"))return;
        if(m.navigation!=null&&!Regex.IsMatch(m.navigation,@"\A(off|waiting|blocked|end|requested|changed|timeout)\z"))return;
        var summary=new {time=DateTime.Now.ToString("s"),version="1.6.5",m.phase,m.reason,m.total,m.readable,m.existing,m.suggestions,m.filled,m.requests,
            m.failed,m.searchFailed,m.missing,m.uncertain,m.unsupported,m.randomized,m.randomFill,m.retried,m.reviewed,m.supplemented,m.recovered,m.finalReview,m.invalid,m.autoSubmit,m.fill,m.advance,m.buttonFound,m.confirmClicked,m.navigation,m.webSearch,m.searches};
        try{File.WriteAllText(Path.Combine(Path.GetDirectoryName(log),test?"submit-test.json":"last-quiz.json"),json.Serialize(summary),Encoding.UTF8);}
        catch(IOException){}catch(UnauthorizedAccessException){}
    }
    void RecordRoute(string stage){
        if((test&&mode!="--submit-test")||!Regex.IsMatch(stage??"",@"\A(starting|play_blocked|playing|tab_requested|next_requested|catalog_requested|extra|empty_resource|video_ready|quiz_ready|same_quiz|retry_next|timeout|dialog|blocked|unknown)\z"))return;
        var record=new {time=DateTime.Now.ToString("s"),version="1.6.5",stage};
        try{File.WriteAllText(Path.Combine(Path.GetDirectoryName(log),test?"submit-route-test.json":"last-navigation.json"),json.Serialize(record),Encoding.UTF8);}
        catch(IOException){}catch(UnauthorizedAccessException){}
    }
    public sealed class Evidence {public int id{get;set;} public string host{get;set;} public string title{get;set;} public string summary{get;set;}}
    public sealed class MatchInfo {public int index{get;set;} public int ordinal{get;set;} public int second{get;set;}}
    public sealed class Question {public MatchInfo[] courseMatches{get;set;} public string title{get;set;} public string type{get;set;} public string[] options{get;set;} public int blanks{get;set;} public int expectedCount{get;set;} public bool review{get;set;} public bool finalReview{get;set;} public Evidence[] evidence{get;set;}}
    void RecordNetwork(bool search,DeepSeekClient.Result r){
        var info=new {time=DateTime.Now.ToString("s"),transport=r.Transport,ip=r.Family,elapsedMs=r.ElapsedMs,
            status=r.Status,failure=r.Failure,exitCode=r.ExitCode};
        if(search)lastSearch=info;else lastAnswer=info;
        try{
            string path=Path.Combine(Path.GetDirectoryName(log),ApiTest?mode.Substring(2)+".json":"last-network.json");
            File.WriteAllText(path,json.Serialize(new {version="1.6.5",search=lastSearch,answer=lastAnswer}),Encoding.UTF8);
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    void Reply(Input msg,int status,string response,double retryAfterMs=0,string failure=""){
        if(!IsDisposed && session==msg.session && Study(web.Source))web.PostWebMessageAsJson(json.Serialize(new {id=msg.id,session=session,status=status,responseText=response,retryAfterMs=retryAfterMs,networkFailure=failure}));
    }
    async void OnMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        try{
            if(session==""||!Study(e.Source)||!Study(web.Source))return;
            if(e.WebMessageAsJson.StartsWith("\"ocr:"+session+":")){
                string data=e.TryGetWebMessageAsString(),id=session;
                int end=data.IndexOf(':',5+session.Length);
                if(end<0||end>60||data.Length>1800100)return;
                string line=await LessonOCR.Read(data.Substring(end+1));
                if(!IsDisposed&&id==session)web.PostWebMessageAsJson(json.Serialize(new {tag=data.Substring(0,end+1),line=line}));
                return;
            }
            if(e.WebMessageAsJson.Length>24000)return;
            var msg=json.Deserialize<Input>(e.WebMessageAsJson);
            if(msg==null||msg.session!=session)return;
            if(msg.action=="defer"){RecordPending(msg);return;}
            if(msg.action=="counts"){RecordCounts(msg);return;}
            if(msg.action=="route"){RecordRoute(msg.stage);return;}
            if(msg.action=="stop"){nextScope="";return;}
            if(msg.action=="next"){
                Uri page=new Uri(e.Source);
                nextScope=Scope(page);oldChapter=Param(page,"chapterId");
                resumeUntil=DateTime.UtcNow.AddSeconds(18);
                requestedRate=msg.rate==2||msg.rate==1.5?msg.rate:1;
                requestedFill=msg.fill;requestedSubmit=msg.autoSubmit;requestedSearch=msg.webSearch;requestedRandom=msg.randomFill;requestedSkip=msg.skipUnknown;return;
            }
            if(msg.cancel){if(msg.id==requestId)Cancel();return;}
            if(active!=null){Reply(msg,429,"");return;}
            var q=msg.q;bool search=!String.IsNullOrWhiteSpace(msg.query);
            if(q==null||String.IsNullOrWhiteSpace(q.title)||q.options==null||
               json.Serialize(new{q.title,q.options,q.type,q.blanks}).Length>10000||(search&&msg.query.Length>240)){Reply(msg,400,"");return;}
            if(q.finalReview&&!q.review||q.expectedCount!=0&&q.type!="多选"||
               q.expectedCount!=0&&(q.expectedCount<2||q.expectedCount>q.options.Length)){Reply(msg,400,"");return;}
            if(q.courseMatches!=null&&(q.type!="多选"||q.courseMatches.Length!=q.expectedCount||
                !Array.TrueForAll(q.courseMatches,x=>x!=null&&x.index>=1&&x.index<=q.options.Length&&
                x.ordinal>=1&&x.ordinal<=q.expectedCount&&x.second>=0))){Reply(msg,400,"");return;}
            bool textQuestion=q.type=="填空"||q.type=="简答";
            if(textQuestion){
                if(q.options.Length!=0||q.blanks<1||q.blanks>9999||(q.type=="简答"&&q.blanks!=1)){Reply(msg,400,"");return;}
            }else if(q.blanks!=0||q.options.Length<2||q.options.Length>12||!(q.type=="单选"||q.type=="判断"||q.type=="多选")||
                !Array.TrueForAll(q.options,s=>!String.IsNullOrWhiteSpace(s))){Reply(msg,400,"");return;}
            if(q.evidence!=null&&(search||q.evidence.Length>4||!Array.TrueForAll(q.evidence,r=>r!=null&&r.id>=1&&r.id<=4&&
               r.title!=null&&r.title.Length<=100&&r.host!=null&&r.host.Length<=150&&!String.IsNullOrWhiteSpace(r.summary)&&r.summary.Length<=650))){
                Reply(msg,400,"");return;
            }
            if(mode=="--review-test"){
                if(q.type!="填空"||q.blanks!=1||q.title!="中国古代数学中，直角三角形两直角边平方和等于斜边平方的定理称为（ ）定理，填两个汉字。"||
                   searchCount+count>=6){Reply(msg,400,"");return;}
                // Deterministic uncertainty before the final live search and completion.
                if(search&&searchCount==0&&msg.query.IndexOf("教材 解释",StringComparison.Ordinal)<0){Reply(msg,200,"{\"results\":[]}");return;}
                if(!search&&!q.finalReview){
                    Reply(msg,200,json.Serialize(new {choices=new[]{new {finish_reason="stop",message=new {content=json.Serialize(new {certain=false,reason="test"})}}}}));return;
                }
            }else if(ApiTest&&(q.title!="二加三等于几？"||q.type!="单选"||String.Join(",",q.options)!="4,5,6"||
                (search&&msg.query!=q.title)||searchCount+count>=6)){Reply(msg,400,"");return;}
            if(test&&!ApiTest){
                bool uncertain=mode=="--submit-test"&&q.title=="模拟无确定答案";
                bool extra=mode=="--submit-test"&&((q.title=="本地填空测试"&&q.type=="填空"&&q.blanks==2)||
                    (q.title=="本地简答测试"&&q.type=="简答")||(q.title=="本地多选测试"&&q.type=="多选"&&q.options.Length==4));
                if(!Fixture||(!extra&&!uncertain&&q.title!="二加三等于几？")){Reply(msg,400,"");return;}
                if(search){
                    Reply(msg,200,json.Serialize(new {results=new[]{new {title="离线算术示例",url="https://lesson.test/math",summary="二加三等于五",authority=4}}}));return;
                }
                if(q.evidence==null||q.evidence.Length!=1||q.evidence[0].summary!="二加三等于五"){Reply(msg,400,"");return;}
                if(extra&&textQuestion&&(!q.review||(q.type=="填空"&&!q.finalReview))){
                    Reply(msg,200,json.Serialize(new {choices=new[]{new {finish_reason="stop",message=new {content=json.Serialize(new {certain=false,reason="offline review"})}}}}));return;
                }
                if(extra){
                    string answer=textQuestion?json.Serialize(new {certain=true,answers=q.blanks==2?new[]{"甲","乙"}:new[]{"离线简答示例"},reason="mock"}):
                        json.Serialize(new {certain=true,choices=new[]{1,2,4},checks=new[]{true,true,false,true},reason="mock"});
                    Reply(msg,200,json.Serialize(new {choices=new[]{new {finish_reason="stop",message=new {content=answer}}}}));return;
                }
                if(uncertain){
                    Reply(msg,200,json.Serialize(new {choices=new[]{new {finish_reason="stop",message=new {content="{\"certain\":false,\"choices\":[],\"reason\":\"无法确定\"}"}}}}));return;
                }
                Reply(msg,200,json.Serialize(new {choices=new[]{new {finish_reason="stop",message=new {content="{\"certain\":true,\"choices\":[2],\"reason\":\"二加三等于五\",\"citations\":[1]}"}}}}));return;
            }
            if(key==""){Reply(msg,401,"");state.Text="尚未配置 DeepSeek。请使用顶部按钮设置本次运行的密钥。";return;}
            var system=Read("system-prompt.txt");
            if(q.evidence!=null)system+=Read("search-prompt.txt");
            object obj;
            if(search)obj=new {query=msg.query,count=6,ori_question=q.title,need_content=false};
            else obj=new {model="deepseek-flash",stream=false,max_tokens=textQuestion?Math.Min(8192,Math.Max(2048,q.blanks*100)):900,thinking=new {type="disabled"},response_format=new {type="json_object"},messages=new[]{new {role="system",content=system},new {role="user",content=json.Serialize(q)}}};
            requestId=msg.id;
            using(var token=new CancellationTokenSource()){
                active=token;
                try{
                    state.Text=search?"正在联网搜索 · 本次运行搜索 "+(++searchCount)+" 次":"正在请求 DeepSeek · 本次运行答题 "+(++count)+" 次";
                    var result=await http.SendAsync(search,key,json.Serialize(obj),token.Token);
                    if(token.IsCancellationRequested||IsDisposed||msg.session!=session)return;
                    RecordNetwork(search,result);
                    Reply(msg,result.Status,result.Body,result.RetryMs,result.Failure);
                    state.Text="DeepSeek"+(search?" 搜索":" 答题")+" · "+(result.Failure==""?"HTTP "+result.Status:"本机连接异常")+
                        " · "+result.Family+" · "+result.ElapsedMs+" ms。本次运行搜索 "+searchCount+" 次，答题 "+count+" 次。";
                }catch(OperationCanceledException){if(!token.IsCancellationRequested)Reply(msg,408,"",0,"timeout");}
                catch{if(!token.IsCancellationRequested)Reply(msg,503,"",0,"transport");}
                finally{if(active==token)active=null;}
            }
        }catch{if(!IsDisposed)state.Text="请求未完成，请检查网络或刷新页面。";}
    }
}
