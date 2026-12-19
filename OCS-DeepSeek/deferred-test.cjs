// Isolated, local-only skip tests for the desktop bridge and the userscript.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const hook="window.testAPI={ui,startAutomatic,stop};";
const src={
 desktop:fs.readFileSync('../OCS-Windows/panel.js','utf8').replace('__BRIDGE__','offline').replace('__HAS_KEY__','true').replace('__SELFTEST__',hook),
 script:fs.readFileSync('OCS-DeepSeek.user.js','utf8').replace("bind('auto',startAutomatic);","bind('auto',startAutomatic);key='demo';"+hook)
};
const modes=['unreadable','locked','persistError','native','unknown','uncertain','end'];
async function test(b,client,mode){
 const p=await b.newPage({serviceWorkers:'block'});
 try{
  const missing='<div class=TiMu><div class=Zy_TItle>题干</div><input id=answertype1 value=2 type=hidden></div>';
  const judge='<div class=TiMu><div class=Zy_TItle>测试判断</div><input id=answertype2 value=3 type=hidden><ul><li><label class=after><input name=chk type=radio>对</label></li><li><label class=after><input name=chk type=radio>错</label></li></ul></div>';
  const unreadable=judge.replace('测试判断','测试判断<img>');
  const page={
    '/':'<body><div class="posCatalog_select posCatalog_active" id=cur123><span class=posCatalog_name>9.1 模拟小节</span></div>'+
    (mode==='end'?'':mode==='native'?'<button id=prevNextFocusNext>下一节</button>':'<div class="posCatalog_select '+(mode==='locked'?'locked':'')+'" id=cur124><span class=posCatalog_name>9.2 下一节</span></div>')+
    '<iframe id=card src="/knowledge/cards"></iframe></body>',
    '/knowledge/cards':'<script>window.attachments=[{jobid:"Q",job:true,isPassed:false}]</script><iframe data=\'{"jobid":"Q"}\' src="/quiz"></iframe>',
    '/quiz':'<body>题量：2'+(mode==='unreadable'?unreadable:mode==='uncertain'?judge:missing)+
    (mode==='unknown'?missing:judge.replaceAll('chk','other'))+'<button id=submitBtn>提交</button></body>'
  };
  await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='https://offline.test'&&page[u.pathname]?r.fulfill({body:page[u.pathname],contentType:'text/html; charset=utf-8'}):r.abort()});
  await p.goto('https://offline.test/');
  await p.evaluate(mode=>{
    window.events=[];window.recs=[];window.n=0;window.sent=0;window.store='';
    window.quiz=document.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument;
    quiz.querySelector('button').onclick=()=>sent++;
    const next=document.querySelector('#cur124 span,#prevNextFocusNext');
    if(next)next.onclick=()=>events.push('next');
    window.GM_registerMenuCommand=()=>{};
    window.GM_getValue=(k,d)=>store||d;
    window.GM_setValue=(k,s)=>{if(mode!=='persistError'){store=s;events.push('saved')}};
    const reply=()=>JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify({certain:false,reason:'mock'})}}]});
    window.GM_xmlhttpRequest=req=>{n++;queueMicrotask(()=>req.onload({status:200,responseText:reply()}));return {abort(){}}};
    window.unsafeWindow=window;
    window.chrome.webview=new EventTarget();
    chrome.webview.postMessage=m=>{
      const send=o=>queueMicrotask(()=>chrome.webview.dispatchEvent(new MessageEvent('message',{data:{session:m.session,...o}})));
      if(m.action==='defer'){
        const saved=mode!=='persistError';
        if(saved){events.push('saved');recs.push(m)}
        send({deferredId:m.id,saved});
      }else if(m.q){n++;send({id:m.id,status:200,responseText:reply()})}
    };
  },mode);
  await p.addScriptTag({content:src[client]});
  await p.evaluate(()=>{testAPI.ui('search').checked=false;testAPI.startAutomatic()});
  await p.waitForFunction(()=>events.includes('next')||/已锁定|未保存|目录末尾/.test(testAPI.ui('status').textContent),null,{timeout:12000});
  const res=await p.evaluate(()=>{testAPI.stop();return {events,sent,n,store,recs,selected:quiz.querySelectorAll('input:checked').length}});
  assert.equal(res.sent,0);assert.equal(res.selected,0);
  assert.deepEqual(res.events,mode==='persistError'?[]:['locked','end'].includes(mode)?['saved']:['saved','next']);
  assert.equal(res.n,mode==='uncertain'?4:0);
  if(mode!=='persistError'){
   const numbers=['unknown','uncertain'].includes(mode)?[1,2]:[1];
   if(client==='desktop'){assert.equal(res.recs[0].lesson,'9.1 模拟小节');assert.deepEqual(res.recs[0].numbers,numbers);}
   else {assert.ok(res.store.includes('9.1 模拟小节'));assert.ok(res.store.includes('第 '+numbers.join('、')+' 题'))}
  }
 }catch(e){console.error(client,mode,e.message,await p.evaluate(()=>testAPI.ui('status').textContent).catch(()=>''));throw e;}
 finally{await p.close();}
}
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{for(const client of Object.keys(src)){await Promise.all(modes.map(m=>test(b,client,m)));console.log(client+' defer '+modes.length+'/'+modes.length)}}
 finally{await b.close()}
})().catch(()=>{process.exitCode=1});
