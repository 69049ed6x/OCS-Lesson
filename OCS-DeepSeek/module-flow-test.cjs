// Isolated chapter routing test. No user profile, platform requests or API calls.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const read=name=>fs.readFileSync(path.resolve(__dirname,name),'utf8');
const client=process.argv.includes('--user')?'userscript':'desktop';
const probe=process.argv.includes('--observe');
const input=process.argv.filter(x=>!x.startsWith('--')).slice(2);
const hook='window.audit={ui,startReview,startAutomatic,stop,activeTab,routeSnapshot};';
const src=client==='desktop'?read('../OCS-Windows/panel.js').replace('__BRIDGE__','local')
  .replace('__HAS_KEY__','false').replace('__SELFTEST__',hook)
  :read('OCS-DeepSeek.user.js').replace('bind(\'auto\',startAutomatic);',"bind('auto',startAutomatic);"+hook);
const cases=[
 ['videoOnly',['v'],'N'],
 ['noExtra',['v','q'],'T1 N'],
 ['noQuiz',['v','e'],'N N'],
 ['common',['v','q','e'],'T1 N N'],
 ['twoExtras',['v','q','e','e'],'T1 N N N'],
 ['slowExtra',['q','e','e'],'N N N'],
 ['manyExtras',['q','e','e','e','e'],'N N N N N'],
 ['hidden',['v','hidden','q'],'T2 N'],
 ['extraBeforeQuiz',['v','e','q'],'T1 T2 N'],
 ['quizAfterQuiz',['q','q'],'T1 N'],
 ['postQuizVideo',['q','v','q'],'T1 T2 N'],
 ['mixed',['v','q','empty','extraName','q'],'T1 T2 T3 T4 N'],
 ['customOptional',['q','optional','q'],'T1 T2 N'],
 ['lateMandatory',['q','late'],'N','pause'],
 ['required',['v','required','q'],'T1','pause'],
 ['locked',['q','locked','q'],'','pause'],
 ['popup',['v'],'','pause'],
 ['quizWithoutExtra',['q'],'N'],
 ['sameID',['v'],'N'],
 ['requiredString',['v'],'','pause'],
 ['unrecognized',['q','unknown'],'T1','pause'],
 ['emptyWithoutNext',['empty','q'],'T1 N'],
 ['cycle',['e','e'],'N N','pause'],
 ['samePlace',['q'],'N','pause'],
 ['hiddenEnd',['v','hidden'],'N'],
 ['mixedRole',['v','hidden','q'],'T2 N'],
 ['optionalMedia',['q','e','v'],'T1 T2 N']
];
const titles={v:'课程视频',q:'课堂测验',e:'拓展学习',extraName:'延伸阅读',empty:'补充资料',optional:'附加模块',unknown:'课堂讨论',
 late:'拓展阅读',hidden:'过期资料',required:'章节作业',locked:'第二次测验'};
const label=i=>titles[i];
async function run(b,[name,list,expected,result='arrive']){
 const p=await b.newPage({serviceWorkers:'block'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
   const tabs=list.map((k,i)=>'<li '+(name==='mixedRole'?'role=tab ':'')+(i===0?'class=active ':'')+(k==='hidden'?'hidden ':'')+(k==='locked'?'aria-disabled=true ':'')+'>'+label(k)+'</li>').join('');
   const dir='<div id=prev_tab><ul class=prev_ul>'+tabs+'</ul></div><div class="posCatalog_active" id="c1"><input class=jobUnfinishCount value=0></div>';
   const body='<body>'+dir+'<button id=prevNextFocusNext '+(name==='emptyWithoutNext'?'hidden':'')+'>下一节</button><iframe id=card src="/knowledge/cards?i=0"></iframe></body>';
   const html=u=>{
     if(u.pathname==='/')return body;
     const i=Number(u.searchParams.get('i')),k=i===99?'v':list[i],id=name==='sameID'?'v0':k+i;
     if(i===99&&u.pathname==='/task')return '<div id=video><video muted></video></div><script>document.querySelector("video").play=()=>{top.arrived=true;return new Promise(()=>{})}</script>';
     if(u.pathname==='/task')return k==='q'?'<div class=testTit_status_complete>本地已完成</div>':
       '<div id=video><video muted></video></div>'+(name==='popup'?'<div role=dialog>请先处理</div>':'');
     if(u.pathname!=='/knowledge/cards')return '';
     let data=[],inner='<p>暂无内容</p>';
     if(k==='v'||k==='q'){
       data=[{jobid:id,job:true,isPassed:i!==99}];
       if(name==='requiredString')data.push({jobid:'required',job:'true',isPassed:'false'});
       inner="<iframe data='"+JSON.stringify({jobid:id})+"' src='/task?i="+i+"'></iframe>";
     }
     if(k==='required')data=[{job:true,isPassed:false,jobid:'assignment'}];
     if(k==='optional'){data=[{job:false,jobid:'handout'}];inner='<p>选读材料</p>'}
     if(k==='unknown')inner='<div>请在本节发表意见</div>';
     if(k==='late')inner+='<script>setTimeout(()=>attachments.push({jobid:"pdf",job:true,isPassed:false}),1100)</script>';
     return '<script>window.attachments='+JSON.stringify(data)+'</script>'+inner;
   };
   await p.route('**/*',r=>{
     const u=new URL(r.request().url());
     return u.origin==='https://module.test'?r.fulfill({body:html(u),contentType:'text/html; charset=utf-8'}):r.abort()
   });
   await p.goto('https://module.test/');
   await p.evaluate(({name,list})=>{
     window.events=[];window.routes=[];window.at=0;window.finished=false;
     window.unsafeWindow=window;window.GM_registerMenuCommand=()=>{};
     window.chrome.webview=new EventTarget();
     chrome.webview.postMessage=m=>{if(m.action==='route')routes.push(m.stage);if(m.q)throw Error('no API requests allowed')};
     const tabs=[...document.querySelectorAll('#prev_tab li')],next=document.getElementById('prevNextFocusNext');
     function open(index){
       if(index>=list.length){
         document.querySelector('.posCatalog_active').id='c2';
         finished=true;window.at=index;
         document.querySelector('.jobUnfinishCount').value='1';window.card.src='/knowledge/cards?i=99';
         if(name==='emptyWithoutNext')return;
         return;
       }
       at=index;tabs.forEach((tab,i)=>tab.classList.toggle('active',i===index));
       next.hidden=false;
       if(name==='slowExtra'&&index===2){
         setTimeout(()=>{window.card.src='/knowledge/cards?i='+index},1600);
       }else window.card.src='/knowledge/cards?i='+index;
     }
     tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{events.push('T'+i);open(i)}));
     next.onclick=()=>{
       events.push('N');
       if(name==='samePlace')return;
       if(name==='cycle')return open(1-at);
       if(['extraBeforeQuiz','quizAfterQuiz','postQuizVideo','mixed','customOptional','hidden','mixedRole','locked','unrecognized','optionalMedia'].includes(name))return open(list.length);
       let i=at+1;while(list[i]==='hidden')i++;
       open(i);
     };
   },{name,list});
   await p.addScriptTag({content:src});
   await p.evaluate(()=>{
     window.ended=false;
     window.arrived=false;
     audit.startReview().then(()=>window.ended=true);
   });
   await p.waitForFunction(()=>ended||window.arrived||events.length>9,null,{timeout:29000});
   const info=await p.evaluate(()=>({events:events.join(' '),routes,finished,ended,arrived,status:audit.ui('status').textContent}));
   await p.evaluate(()=>audit.stop());
   assert.deepEqual(errors,[]);
   const reached=info.finished&&info.arrived;
   const ok=info.events===expected&&(result==='pause'?info.ended&&!info.finished:reached);
   return {name,ok,expected,result,...info};
 }catch(e){return {name,ok:false,error:e.message,errors}}
 finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  const tests=cases.filter(s=>!input.length||input.includes(s[0])),results=[];
  for(let start=0;start<tests.length;start+=8)results.push(...await Promise.all(tests.slice(start,start+8).map(t=>run(b,t))));
  const data={client,results};
  fs.writeFileSync(path.join(__dirname,'module-'+client+(probe?'-observed':'')+'.json'),JSON.stringify(data,null,2));
  for(const r of results.filter(x=>!x.ok))console.error(JSON.stringify(r));
  console.log(client+' modules '+results.filter(t=>t.ok).length+'/'+tests.length);
  if(!tests.length||!probe&&results.some(t=>!t.ok))process.exitCode=1;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
