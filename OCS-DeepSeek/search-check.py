"""One paid search and one model call using a synthetic question. No files or key logging."""
import getpass, json, pathlib, requests, subprocess, sys

src = pathlib.Path(__file__).with_name('OCS-DeepSeek.user.js').read_text('utf-8')
common = src.split('// API START')[1].split('// API END')[0]
js = common + """
const [mode,q,raw]=JSON.parse(require('fs').readFileSync(0,'utf8'));
const v=mode==='query'?searchQuery(q):mode==='search'?withSources(q,parseSearch(raw)):
  mode==='chat'?payload(q):parseReply(raw,q);
console.log(JSON.stringify(v));
"""

def core(mode,q,raw=''):
    done = subprocess.run(['node','-e',js],input=json.dumps([mode,q,raw]).encode(),capture_output=True)
    if done.returncode: raise RuntimeError(mode+' parse failed')
    return json.loads(done.stdout)

def check():
    key=getpass.getpass('DeepSeek API key (hidden): ').strip()
    def post(endpoint,body):
        res=requests.post('https://api.deepseek.com/'+endpoint,headers={'Authorization':'Bearer '+key},
                          json=body,timeout=28,allow_redirects=False)
        print(endpoint, res.status_code, flush=True)
        res.raise_for_status()
        return res.content.decode('utf8')
    q={'title':'2022 年冬季奥运会开幕式在哪座城市举行？','type':'单选','options':['北京','东京','巴黎','伦敦']}
    raw=post('v1/tools/search',dict(query=core('query',q),count=6,ori_question=q['title'],need_content=False))
    q=core('search',q,raw)
    if not q.get('evidence'): raise RuntimeError('no evidence')
    print('Summaries:',len(q['evidence']),flush=True)
    raw=post('chat/completions',core('chat',q))
    a=core('answer',q,raw)
    print('Model',json.loads(raw).get('model'),'choices',a['choices'],'cited domains',
          [q['evidence'][n-1]['host'] for n in a['citations']])
    if a['choices']!=[1] or not a['citations']: raise RuntimeError('unverified answer')
    print('PASS search, answer and citations')

if __name__=='__main__':
    try: check()
    except Exception as exc:
        print(type(exc).__name__,str(exc) if isinstance(exc,RuntimeError) else 'request failed')
        sys.exit(1)
