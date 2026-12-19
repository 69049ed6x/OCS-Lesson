import json,subprocess,pathlib,getpass,requests,sys
folder=pathlib.Path(__file__).resolve().parent
core=(folder/'OCS-DeepSeek.user.js').read_text('utf8').split('// API START\n')[1].split('// API END')[0]
def js(expr):
    out=subprocess.run(['node','-e',core+'\nconsole.log(JSON.stringify('+expr+'))'],capture_output=True,check=True)
    return json.loads(out.stdout.decode('utf8'))
cases=[({'type':'单选','title':'在标准大气压下，纯水的沸点约是多少摄氏度？','options':['0','50','100','150']},[3]),({'type':'多选','title':'下列哪些是质数？','options':['2','4','7','9']},[1,3]),({'type':'判断','title':'地球是太阳系中的恒星。','options':['对','错']},[2])]
key=getpass.getpass('DeepSeek API key: ').strip()
report=[]
for q,expect in cases:
    payload=js('payload('+json.dumps(q)+')')
    try:
        resp=requests.post('https://api.deepseek.com/chat/completions',json=payload,headers={'Authorization':'Bearer '+key},timeout=28,allow_redirects=False)
        print('HTTP',resp.status_code,flush=True)
        if resp.status_code!=200:break
        answer=js('parseReply('+json.dumps(resp.text)+','+json.dumps(q)+')')
        item={'question':q,'model':resp.json()['model'],'usage':resp.json().get('usage',{}),'answer':answer,'pass':answer['choices']==expect}
        report.append(item)
        print(item['answer']['choices'],item['pass'],flush=True)
    except Exception as e:
        print(type(e).__name__);break
if report:
    (folder/'DeepSeek-live.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
