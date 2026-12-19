from pathlib import Path
import shutil,re,io,hashlib,zipfile,urllib.request
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parent
raw=root.parent/'OCS-DeepSeek'
out=root/'app'
out.mkdir(exist_ok=True)
dll='Microsoft.Web.WebView2.Core.dll'
if not (out/dll).exists():
    package=urllib.request.urlopen('https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4402.50/microsoft.web.webview2.1.0.4402.50.nupkg',timeout=35).read()
    if hashlib.sha256(package).hexdigest()!='ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b':raise ValueError('Unexpected WebView2 package')
    f=zipfile.ZipFile(io.BytesIO(package))
    for name in ('lib/net462/'+dll,'lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt'):
        (out/Path(name).name).write_bytes(f.read(name))
shutil.copyfile(raw/'LICENSE',out/'OCS-LICENSE.txt')
shutil.copyfile(raw/'sample.webm',root/'sample.webm')
img=Image.new('RGBA',(256,256))
p=ImageDraw.Draw(img)
p.rounded_rectangle((8,8,248,248),radius=56,fill='#14395d')
p.polygon([(44,66),(119,80),(119,202),(44,188)],fill='#f0fafb')
p.polygon([(136,80),(212,66),(212,188),(136,202)],fill='#55dfce')
p.polygon([(158,104),(158,159),(196,126)],fill='#14395d')
img.save(root/'lesson.ico')
src=(raw/'OCS-DeepSeek.user.js').read_text('utf-8')
(root/'system-prompt.txt').write_text(re.search(r"const systemPrompt='([^']+)';",src).group(1),encoding='utf-8')
(root/'search-prompt.txt').write_text(re.search(r"const searchPrompt='([^']+)';",src).group(1),encoding='utf-8')
import base64
font=(raw/'font_ref_cx.bin').read_bytes()
assert hashlib.sha256(font).hexdigest()=='ccd62711c2b401b8c851c28fd51b9903f14fb9d10ee6bae2c043eb51cf05ec4f'
src=src.replace("typeof GM_getResourceURL==='function'?GM_getResourceURL('cxGlyphs').split(',')[1]:''","'"+base64.b64encode(font).decode()+"'")
def sub(a,b,s):
    global src
    i=src.index(a);j=src.index(b,i+1)
    src=src[:i]+s+'\n'+src[j:]
sub('// The key lives','const host=',"""let running=false,busy=false,generation=0,pending=null,media=null,calls=0;
const unsafeWindow=window;
const nonce='__BRIDGE__';
let serial=0;
function request(q,g,query){
  return new Promise((resolve,reject)=>{
    const id=++serial;
    const finish=()=>{clearTimeout(timer);window.chrome.webview.removeEventListener('message',recv)};
    function recv(ev){
      if(ev.data?.id!==id || ev.data?.session!==nonce)return;
      finish(); resolve(ev.data);
    }
    function abort(timeout=false){finish();window.chrome.webview.postMessage({session:nonce,id,cancel:true});reject(Error(timeout?'客户端通信超时':'请求已取消'))}
    const timer=setTimeout(()=>abort(true),35000);
    pending={abort};
    window.chrome.webview.addEventListener('message',recv);
    window.chrome.webview.postMessage({session:nonce,id,q,query});
  });
}""")
sub("'<div class=\"row\"><button id=\"key\"", "'<div id=\"status\"", """'<div class="row"><button id="check">测试 DeepSeek</button><button id="forget">清空本页答案</button></div>'+""")
src=src.replace('脚本 1.6.5 已加载。可先检查本页，无需密钥。','1.6.5 已就绪。已支持 DeepSeek 联网搜索。')
src=src.replace('/* desktop navigation log */',"""try{
    window.chrome.webview.postMessage({session:nonce,action:'route',stage});
  }catch{}""")
src=src.replace('/* desktop counters */',"""try{
    window.chrome.webview.postMessage({session:nonce,action:'counts',total,readable,suggestions,filled,requests,phase,...detail});
  }catch{}""")
src=src.replace('function planNavigation(enable){/* desktop handoff */}',"""function planNavigation(enable){
  window.chrome.webview.postMessage({session:nonce,action:enable?'next':'stop',skipUnknown:ui('skipUnknown').checked,rate:Number(ui('speed').value),fill:ui('fill').checked,autoSubmit:ui('submit').checked,webSearch:ui('search').checked,randomFill:ui('random').checked});
}
function keyState(ready){
  ui('ai').textContent=ready?'DeepSeek Flash · 非思考模式':'未配置 DeepSeek · 请点窗口顶部设置';
  ui('ai').style.color=ready?'#10755c':'#99501a';
  if(!ready&&(running||busy))stop("密钥已清除，当前任务已暂停");
}
window.chrome.webview.addEventListener('message',e=>{
  if(e.data?.session===nonce && e.data.action==='key')keyState(e.data.ready);
  if(e.data?.session===nonce && e.data.action==='locked' && (running||busy))
    stop('检测到 Windows 锁屏，已暂停。解锁后请核对进度并点「开始 / 继续」。',true);
});
keyState(__HAS_KEY__);
""")
sub('function changeKey()','function bind(','''function forget(){ui('answers').textContent='';stop('已清空本页答案');}''')
sub("bind('apply',","bind('min',","bind('forget',forget);bind('stop',()=>stop());")
sub('async function saveDeferred(item){','function randomEnabled(){', """async function saveDeferred(item){
  const id=++serial;
  await new Promise((resolve,reject)=>{
    const finish=ok=>{
      clearTimeout(timer);
      window.chrome.webview.removeEventListener('message',recv);
      if(ok)resolve();else reject(Error('待补记录未保存，已留在本页，未提交。'));
    };
    function recv(e){
      if(e.data?.session===nonce&&e.data?.deferredId===id)finish(e.data.saved===true);
    }
    const timer=setTimeout(()=>finish(false),4000);
    window.chrome.webview.addEventListener('message',recv);
    window.chrome.webview.postMessage({action:'defer',id,session:nonce,...item});
  });
}""")
sub('GM_registerMenuCommand(', "let leaving=false",'')
sub('  const res=await new Promise(', '  guard(g);pending=null;', '  const res=await request(q,g,query);')
src=src.replace("  requireOK(key,'未配置密钥，已暂停。请设置后继续');",'')
src=src.replace("401:'请检查密钥'","401:'请在顶部设置或检查密钥'")
src=src.replace("  closeEditor();","")
src=src.replace("408:'连接超时'","408:'服务端请求超时'")
src=src.replace("  const h=res.responseHeaders", """  const local={dns:'域名解析失败',connect:'无法建立连接',tls:'安全连接或证书校验失败',
    connect_timeout:'本机建立连接超时',response_timeout:'已连接，等待响应超时',timeout:'本机请求超时',
    size:'响应过大',transport:'网络组件异常',protocol:'响应格式异常',network:'网络传输失败'};
  if(res.networkFailure)return Object.assign(Error((search?'DeepSeek 搜索':'DeepSeek')+' · '+(local[res.networkFailure]||'本机网络异常')),
    {status:res.status,retryable:!['tls','size','protocol','transport'].includes(res.networkFailure)});
  const h=res.responseHeaders""")
src=src.replace('OCS · DeepSeek 核对版','课程助手　·　核对')
src=src.replace('\n})();\n\n/*','\n__SELFTEST__\nreturn "ready";\n})();\n\n/*')
assert '__SELFTEST__' in src and 'GM_registerMenuCommand(' not in src and 'GM_xmlhttpRequest(' not in src and 'function changeKey' not in src
(root/'panel.js').write_text(src,encoding='utf-8')
