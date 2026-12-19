// New desktop panel tested with synthetic questions and an isolated message bridge.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const panel=fs.readFileSync(path.resolve(__dirname,'../OCS-Windows/panel.js'),'utf8')
 .replace('__BRIDGE__','qa').replace('__HAS_KEY__','true')
 .replace('__SELFTEST__','window.app={ui,stop,startAutomatic,questionsOnly};');
const text=(name,content,type=2)=>'<div class=TiMu><div class=Zy_TItle>【'+(type===2?'填空':'简答')+'题】'+name+
 '</div><input type=hidden id=answertypeT value='+type+'>'+content+'</div>';
const rich='<iframe src="/editor"></iframe><textarea hidden></textarea>';
const blank=text('填空示例（ ）',rich);
const essay=text('简答示例','<textarea></textarea>',4);
const multi=(selected=[])=>'<div class=TiMu><div class=Zy_TItle>多选示例</div><input type=hidden id=answertypeM value=1><ul>'+
 [1,2,3,4,5].map(n=>'<li><label class=after><input name=m type=checkbox '+(selected.includes(n)?'checked':'')+'>第'+n+'项</label></li>').join('')+'</ul></div>';
const judge=n=>'<div class=TiMu><div class=Zy_TItle>判断'+n+'</div><input type=hidden id=answertype'+n+' value=3><ul>'+
 ['正确','错误'].map(s=>'<li><label class=after><input type=radio name=group'+n+'>'+s+'</label></li>').join('')+'</ul></div>';
// Four long options model the layout. Indices below are synthetic, not an answer key.
const four='<div class=TiMu><div class=Zy_TItle>演示题可采用如下三种方式。</div><input type=hidden id=answertype42 value=1><ul>'+
 ['方法甲','方法乙','方法丙','方法丁'].map(n=>'<li><label class=after><input name=m type=checkbox>'+n+'：这是一条超过二十四个字且只用于本地模拟的选项说明文字。</label></li>').join('')+'</ul></div>';
const numbered=(order,size=4)=>text('四要素是什么？',order.map(n=>
  '<div class=blankItemDiv><span class=tiankong>第'+n+'空：</span><div class=blankItemInp><div class=InpDIV style="min-height:20px"></div>'+
  '<div class=textDIV hidden><div class=edui-editor-iframeholder><iframe src="/editor"></iframe></div><textarea name="answerEditor'+n+'"></textarea></div></div></div>'
 ).join('')+'<input type=hidden name=tiankongsize42 value='+size+'>');
const runCases=[
 ['fourBlanks',[numbered([1,2,3,4]),text('已有简答','<textarea>原有简答</textarea>',4)],2,2,'confirmed'],
 ['orderBlanks',[numbered([4,2,1,3])],1,1,'confirmed'],
 ['partialNumbered',[numbered([1,2,3,4])],1,1,'confirmed'],
 ['duplicateNumbered',[numbered([1,1,3,4])],0,0,'stopped'],
 ['absentNumbered',[numbered([1,2,3])],0,0,'stopped'],
 ['differentMirror',[numbered([1,2,3,4])],0,0,'stopped'],
 ['reviewSuccess',[blank,judge(2),four],4,4,'confirmed'],
 ['manualThree',[blank,judge(2),four],5,5,'waiting'],
 ['finalBlank',[blank,judge(2),judge(3)],5,5,'confirmed'],
 ['finalBlankOffline',[blank,judge(2)],0,4,'confirmed'],
 ['secondEssay',[essay],2,2,'confirmed'],
 ['secondJudge',[judge(1)],2,2,'confirmed'],
 ['lastMulti',[four],3,3,'confirmed'],
 ['targeted',[blank,judge(2),judge(3)],5,5,'waiting'],
 ['editing',[essay],3,3,'waiting'],
 ['targetedEdit',[blank,judge(2)],4,4,'waiting'],
 ['targetedStop',[blank,judge(2)],4,4,'waiting'],
 ['targetedPage',[blank,judge(2)],4,4,'waiting'],
 ['searchRecovery',[blank],4,2,'confirmed'],
 ['supplementFailed',[blank],4,2,'confirmed'],
 ['partialBlank',[text('多空示例','<input value="本机内容"><input>')],3,3,'confirmed'],
 ['invalidCount',[four],3,3,'waiting'],
 ['flagMissing',[four],3,3,'waiting'],
 ['manualUnknown',[multi()],3,3,'waiting'],
 ['reviewOffline',[four],0,2],
 ['mixed',[blank,judge(2),multi()],3,3,'confirmed'],
 ['native',[text('多空示例','<input type=text placeholder=第2空><input placeholder=第1空>'),essay],2,2],
 ['inline',[text('先<input type=text>再<input type=text>','')],1,1],
 ['richMulti',[text('多空示例','<div>'+rich+'</div><div>'+rich+'</div>')],1,1],
 ['ue',[blank],1,1],
 ['richEssay',[text('简答示例',rich,4)],1,1],
 ['editable',[text('简答示例','<div contenteditable=true style="min-height:20px"></div>',4)],1,1],
 ['existing',[text('多空示例','<input value="已有文字"><input>'),multi([1,3]),judge(1)],3,3],
 ['partial',[multi([3])],1,1],
 ['conflict',[multi([2]),judge(2)],2,2,'stopped'],
 ['badMulti',[multi()],3,3,'waiting'],
 ['badCount',[text('多空示例','<input><input>')],3,3,'waiting'],
 ['manualText',[blank],3,3,'waiting'],
 ['mismatch',[text('共 2 空','<input>')],0,0,'stopped'],
 ['doubleMirror',[text('示例',rich+'<textarea hidden></textarea>')],0,0,'stopped'],
 ['stale',[text('示例','<iframe src="/editor"></iframe><textarea hidden>未同步</textarea>')],1,1,'stopped'],
 ['tooLong',[text('示例','<input maxlength=1>')],1,1,'stopped'],
 ['redraw',[blank,judge(2)],2,2,'stopped'],
 ['delayed',[text('示例','<div id=late></div>')],1,1],
 ['searchOff',[blank],0,1],
 ['emptySearch',[blank],1,1],
 ['badSearch',[blank],3,1],
 ['search503',[blank],3,1],
 ['first429',[blank],1,2],
 ['exhausted',[judge(1),judge(2),judge(3)],3,5,'stopped'],
 ['cancelRetry',[judge(1),judge(2)],1,1,'cancel'],
 ['auth',[judge(1),judge(2)],1,1,'stopped'],
 ['longDelay',[judge(1)],1,1,'stopped'],
 ['over30',Array.from({length:34},(_,i)=>judge(i+1)),34,34],
 ['duplicate',[essay,essay],2,2],
 ['textChanged',[blank],1,1,'countdown'],
 ['autoTimeout',[blank],3,3,'waiting'],
 ['ackTimeout',[blank],1,1,'countdown'],
 ['blankNumber',[text('多空示例','<input placeholder=第1空><input placeholder=第1空>')],0,0,'stopped'],
 ['noSubmit',[blank],1,1,'finished']
];
function setup(mode){
  const quiz=window.quiz=()=>document.getElementById('card').contentDocument.querySelector('iframe').contentDocument;
  window.records=[];window.sent=0;window.nexts=0;window.queries=[];window.answers=[];window.inputs=0;
  window.chrome.webview=new EventTarget();
  const doc=quiz();
  if(mode==='delayed')setTimeout(()=>doc.querySelector('#late').innerHTML='<input>',800);
  if(doc.querySelector('.blankItemDiv')){
    const instants={};doc.defaultView.UE={instants};
    [...doc.querySelectorAll('.blankItemDiv')].forEach((row,i)=>{
      const body=row.querySelector('iframe').contentDocument.body,textarea=row.querySelector('textarea');
      if(mode==='partialNumbered'&&i===1)row.querySelector('.InpDIV').textContent=textarea.value=body.textContent='保留';
      instants[i]={isReady:true,body,textarea:mode==='differentMirror'?null:textarea,
        setContent(html){body.innerHTML=html},sync(){textarea.value=body.innerHTML}};
    });
  }
  if(mode==='ue'){
    const body=doc.querySelector('iframe').contentDocument.body,textarea=doc.querySelector('textarea');
    doc.defaultView.UE={instants:{exam:{body,textarea,setContent(html){body.innerHTML=html},sync(){textarea.value=body.innerHTML;window.synced=true}}}};
  }
  if(mode==='mixed')doc.querySelector('iframe').contentDocument.addEventListener('input',()=>inputs++);
  doc.querySelector('#submitBtn').onclick=()=>{sent++;if(mode!=='ackTimeout')doc.defaultView.parent.attachments[0].isPassed=true};
  document.getElementById('prevNextFocusNext').onclick=()=>nexts++;
  chrome.webview.postMessage=m=>{
    if(m.action==='counts')records.push(m);
    if(!m.q)return;
    const search=!!m.query,q=m.q;
    if(search)queries.push({...q,query:m.query});else answers.push(q);
    if(mode==='redraw'&&!search&&answers.length===1)doc.querySelector('iframe').replaceWith(doc.createElement('iframe'));
    let status=200;
    if(mode==='search503'&&search)status=503;
    if(search&&(mode==='searchRecovery'&&queries.length<=3||mode==='supplementFailed'&&queries.length>1))status=503;
    if(!search){
      if(mode==='auth')status=401;
      if((mode==='first429'&&answers.length===1)||mode==='exhausted'&&q.title==='判断2'||['cancelRetry','longDelay'].includes(mode))status=429;
    }
    const a={certain:true,reason:'模拟理由',citations:[1]};
    if(q.blanks){
      a.answers=q.type==='简答'?['第一行\n第二行 <em>纯文本</em>']:Array.from({length:q.blanks},(_,i)=>'空位'+(i+1));
      if(mode==='badCount')a.answers.pop();
      if(mode==='manualText'||mode==='autoTimeout'||mode==='editing')a.certain=false;
    }else if(q.type==='多选'){
      a.choices=[5,3,1];a.checks=[true,false,true,false,true];
      if(mode==='badMulti')a.checks[0]=false;
      if(mode==='manualUnknown')a.certain=false;
      if(q.options.length===4){
        a.choices=[1,3,4];a.checks=[true,false,true,true];
        if(!q.review||mode==='manualThree')a.certain=false;
        if(mode==='invalidCount'){a.certain=true;a.choices=[1,3];a.checks=[true,false,true,false];}
        if(mode==='flagMissing')delete a.certain;
      }
    }else a.choices=[1];
    if(q.blanks){
      const attempt=answers.filter(x=>x.blanks).length;
      if(mode.startsWith('targeted'))a.certain=attempt>=4;
      if(['finalBlank','finalBlankOffline','partialBlank'].includes(mode))a.certain=!!q.finalReview;
      if(['secondEssay','searchRecovery','supplementFailed'].includes(mode))a.certain=!!q.review;
      if(!a.certain)a.terms=['填空示例','https://bad.example','本机内容','abc'];
    }
    if(mode==='secondJudge')a.certain=!!q.review;
    if(mode==='lastMulti')a.certain=!!q.finalReview;
    const refs=mode==='emptySearch'?[]:[{title:'demo',url:'https://ref.test/a',summary:'demo'}];
    const responseText=JSON.stringify(search?(mode==='badSearch'?{}:{results:refs}):
      {choices:[{finish_reason:'stop',message:{content:JSON.stringify(a)}}]});
    const defer=!search&&mode.startsWith('targeted')&&q.blanks&&answers.filter(x=>x.blanks).length===4;
    const deliver=defer?fn=>setTimeout(fn,700):queueMicrotask;
    deliver(()=>chrome.webview.dispatchEvent(new MessageEvent('message',
      {data:{id:m.id,session:'qa',status,responseText,retryAfterMs:mode==='longDelay'?35000:0}})));
  };
}
async function run(browser,[name,rows,searches,requests,phase='countdown']){
 const p=await browser.newPage({serviceWorkers:'block'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
  const html={
    '/':'<body><div class=posCatalog_active id=c></div><button id=prevNextFocusNext>下一节</button><iframe id=card src="/knowledge/cards"></iframe></body>',
    '/knowledge/cards':'<script>window.attachments=[{jobid:"T",job:true,isPassed:false}]</script><iframe data=\'{"jobid":"T"}\' src="/quiz"></iframe>',
    '/quiz':'<body>题量：'+rows.length+rows.join('')+'<button id=submitBtn>提交</button></body>',
    '/editor':'<body contenteditable=true></body>'};
  await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='https://study.test'&&html[u.pathname]?r.fulfill({body:html[u.pathname],contentType:'text/html; charset=utf-8'}):r.abort()});
  await p.goto('https://study.test/');
  await p.evaluate(setup,name);
  await p.addScriptTag({content:panel});
  await p.evaluate(n=>{
    app.ui('skipUnknown').checked=false;
    if(n==='searchOff'||n==='reviewOffline'||n==='finalBlankOffline')app.ui('search').checked=false;
    if(n==='noSubmit')app.questionsOnly();else app.startAutomatic();
  },name);
  if(phase==='cancel'){
    await p.waitForFunction(()=>answers.length>0);
    await p.evaluate(()=>app.stop());
    await p.waitForTimeout(1300);
  }else await p.waitForFunction(goal=>goal==='confirmed'?nexts>0||records.at(-1)?.phase==='stopped':
      ['waiting','stopped','countdown',goal].includes(records.at(-1)?.phase),phase,{timeout:16000});
  const snap=await p.evaluate(()=>({
    r:records.at(-1),sent,nexts,inputs,synced:window.synced,answers,queries,
    fields:[...quiz().querySelectorAll('textarea,input:not([type=hidden]):not([type=radio]):not([type=checkbox])')].map(n=>n.value),
    choice:[...quiz().querySelectorAll('input[type=checkbox]')].map(n=>n.checked),
    checked:[...quiz().querySelectorAll('input:checked')].map(n=>n.name),
    rawHTML:!!quiz().querySelector('em')||!!quiz().querySelector('iframe')?.contentDocument?.querySelector('em'),
    body:quiz().querySelector('iframe')?.contentDocument?.body?.innerText
  }));
  const {r}=snap;
  assert.equal(snap.queries.length,searches,'searches');assert.equal(snap.answers.length,requests,'requests');
  assert.deepEqual(errors,[]);
  if(phase!=='cancel'){
    assert.equal(r.phase,phase);assert.equal(r.searches,searches);assert.equal(r.requests,requests);
  }
  assert.equal(snap.sent,phase==='confirmed'?1:0);assert.equal(snap.nexts,snap.sent);
  if(['mixed','partial','existing'].includes(name))assert.deepEqual(snap.choice,[true,false,true,false,true]);
  if(['fourBlanks','orderBlanks','partialNumbered'].includes(name)){
    const expected=name==='orderBlanks'?['空位4','空位2','空位1','空位3']:['空位1',name==='partialNumbered'?'保留':'空位2','空位3','空位4'];
    assert.deepEqual(await p.evaluate(()=>[...quiz().querySelectorAll('.InpDIV')].map(e=>e.textContent)),expected);
    assert.deepEqual(await p.evaluate(()=>[...quiz().querySelectorAll('.blankItemDiv iframe')].map(e=>e.contentDocument.body.textContent)),expected);
    assert.deepEqual(snap.fields.slice(0,4).map(v=>v.replace(/<[^>]+>/g,'')),expected);
    assert.equal(snap.answers[0].blanks,4);
    if(name==='fourBlanks')assert.equal(snap.fields.at(-1),'原有简答');
  }
  if(name==='mixed'){
    assert.equal(snap.inputs,1);assert.equal(snap.body,'空位1');assert.match(snap.fields[0],/空位1/);
    assert.deepEqual(snap.answers.map(q=>q.type),['填空','判断','多选']);assert.equal(r.filled,3);
  }
  if(name==='native')assert.deepEqual(snap.fields,['空位2','空位1','第一行\n第二行 <em>纯文本</em>']);
  if(name==='inline'){assert.deepEqual(snap.fields,['空位1','空位2']);assert.match(snap.answers[0].title,/先〔空1〕再〔空2〕/)}
  if(name==='richMulti'){assert.match(snap.fields[0],/空位1/);assert.match(snap.fields[1],/空位2/);}
  if(name==='ue')assert.ok(snap.synced);
  if(name==='richEssay'||name==='editable'){assert.equal(snap.rawHTML,false);assert.equal(r.filled,1);}
  if(name==='existing'){assert.deepEqual(snap.fields,['已有文字','空位2']);assert.ok(!JSON.stringify(snap.answers).includes('已有文字'));}
  if(name==='conflict'){assert.deepEqual(snap.choice,[false,true,false,false,false]);assert.equal(r.filled,1);}
  if(['badMulti','badCount','manualText'].includes(name)){assert.deepEqual(r.missing,[1]);assert.equal(r.filled,0);assert.deepEqual(r.randomized,[]);}
  if(['reviewSuccess','manualThree','invalidCount','flagMissing','reviewOffline'].includes(name)){
    assert.equal(snap.answers.at(-1).expectedCount,3);
    assert.equal(snap.answers.at(-1).review,true);
    if(searches){const qs=snap.queries.filter(q=>q.type==='多选').map(q=>q.query);assert.equal(new Set(qs).size,qs.length);assert.match(qs[1],/方法甲 方法乙 方法丙 方法丁/);}
    if(['invalidCount','flagMissing'].includes(name)){assert.deepEqual(r.invalid,[1]);assert.deepEqual(r.uncertain,[]);assert.deepEqual(snap.choice,[false,false,false,false]);}
    if(['reviewSuccess','reviewOffline'].includes(name))assert.deepEqual(snap.choice,[true,false,true,true]);
  }
  if(name==='manualThree'||name==='manualUnknown'){
    await p.evaluate(()=>{const fields=quiz().querySelectorAll('input[type=checkbox]');fields[0].click();fields[1].click()});
    await p.waitForTimeout(650);
    assert.equal(await p.evaluate(()=>records.at(-1).phase),'waiting');
    if(name==='manualThree'){
      assert.deepEqual(r.uncertain,[3]);assert.equal(r.filled,2);
      await p.evaluate(()=>quiz().querySelectorAll('input[type=checkbox]')[3].click());
    }else{
      const xy=await p.evaluate(()=>{app.ui('approveMulti').scrollIntoView({block:'center'});const box=app.ui('approveMulti').getBoundingClientRect();return [box.x+5,box.y+5]});
      await p.mouse.click(...xy);
    }
    await p.waitForFunction(()=>nexts===1,null,{timeout:7000});
    assert.deepEqual(await p.evaluate(()=>[sent,nexts,answers.length]),[1,1,requests]);
  }
  if(name==='manualText'){
    await p.evaluate(()=>{quiz().querySelector('iframe').contentDocument.body.textContent=quiz().querySelector('textarea').value='人工补齐';});
    await p.waitForFunction(()=>records.at(-1)?.phase==='countdown',null,{timeout:3000});
  }
  if(['finalBlank','finalBlankOffline','partialBlank','lastMulti'].includes(name)){
    assert.deepEqual(r.recovered,[1]);assert.deepEqual(r.finalReview,[1]);assert.equal(r.filled,rows.length);
    assert.equal(snap.answers.at(-1).finalReview,true);
    if(searches){assert.equal(new Set(snap.queries.map(q=>q.query)).size,searches);assert.deepEqual(r.supplemented,[1]);}
    else assert.deepEqual(r.supplemented,[]);
    if(name==='finalBlank')assert.deepEqual(snap.answers.map(q=>q.type),['填空','填空','判断','判断','填空']);
    if(name==='partialBlank')assert.deepEqual(snap.fields,['本机内容','空位2']);
    assert.ok(!JSON.stringify([snap.queries,snap.answers]).match(/bad\.example|本机内容/));
  }
  if(['secondEssay','secondJudge','searchRecovery','supplementFailed'].includes(name)){
    assert.deepEqual(r.recovered,[1]);assert.deepEqual(r.finalReview,[]);
    assert.equal(snap.answers.at(-1).review,true);assert.ok(snap.answers.at(-1).evidence?.length);
    assert.notEqual(snap.queries[0].query,snap.queries.at(-1).query);
    assert.deepEqual(r.searchFailed,name==='supplementFailed'?[1]:[]);
  }
  if(name==='autoTimeout'||name.startsWith('targeted')){
    await p.evaluate(()=>{const now=Date.now;Date.now=()=>now()+125000;});
    await p.waitForTimeout(800);
    assert.deepEqual(await p.evaluate(()=>[records.at(-1).phase,sent,answers.length,app.ui('retryMissing').hidden]),['waiting',0,requests,false]);
    if(name==='autoTimeout'){
      await p.evaluate(()=>{quiz().querySelector('iframe').contentDocument.body.textContent=quiz().querySelector('textarea').value='人工补齐';});
    }else{
      const xy=await p.evaluate(()=>{const el=app.ui('retryMissing');el.scrollIntoView();const box=el.getBoundingClientRect();return [box.x+8,box.y+8]});
      await p.mouse.click(...xy);
      await p.waitForFunction(n=>answers.length===n+1,requests,{timeout:3500});
      if(name==='targetedStop')await p.evaluate(()=>app.stop());
      if(name==='targetedPage')await p.evaluate(()=>quiz().querySelector('.Zy_TItle').textContent='别的题目');
      if(name==='targetedEdit')await p.evaluate(()=>{quiz().querySelector('iframe').contentDocument.body.textContent=quiz().querySelector('textarea').value='人工补齐';});
    }
    if(['targetedStop','targetedPage'].includes(name)){
      await p.waitForTimeout(1400);
      assert.deepEqual(await p.evaluate(()=>[sent,nexts,quiz().querySelector('textarea').value,app.ui('retryMissing').hidden]),[0,0,'',true]);
    }else{
      await p.waitForFunction(()=>nexts===1,null,{timeout:7000});
      const delta=name==='autoTimeout'?0:1;
      assert.deepEqual(await p.evaluate(()=>[sent,nexts,answers.length,queries.length,quiz().querySelector('iframe').contentDocument.body.textContent]),[1,1,requests+delta,searches+delta,name==='targeted'?'空位1':'人工补齐']);
    }
  }
  if(name==='editing'){
    await p.evaluate(()=>{const el=quiz().querySelector('textarea');el.focus();el.value='初稿';});
    await p.waitForFunction(()=>records.at(-1)?.reason==='editing',null,{timeout:3000});
    await p.evaluate(()=>{const now=Date.now;Date.now=()=>now()+70000;});
    await p.waitForTimeout(700);
    assert.deepEqual(await p.evaluate(()=>[sent,nexts,records.at(-1)?.reason]),[0,0,'editing']);
    await p.evaluate(()=>{const el=quiz().querySelector('textarea');el.value='完成';el.blur();});
    await p.waitForFunction(()=>nexts===1,null,{timeout:7000});
    assert.deepEqual(await p.evaluate(()=>[sent,nexts,answers.length,quiz().querySelector('textarea').value]),[1,1,3,'完成']);
  }
  if(name==='ackTimeout'){
    await p.waitForFunction(()=>sent===1,null,{timeout:6000});
    await p.evaluate(()=>{const now=Date.now;Date.now=()=>now()+61000;});
    await p.waitForFunction(()=>records.at(-1).phase==='stopped',null,{timeout:3500});
    assert.deepEqual(await p.evaluate(()=>[records.at(-1).reason,sent,nexts]),['no_ack',1,0]);
  }
  if(name==='textChanged'){
    await p.evaluate(()=>{quiz().querySelector('iframe').contentDocument.body.textContent=quiz().querySelector('textarea').value='已改';});
    await p.waitForFunction(()=>records.at(-1)?.reason==='changed',null,{timeout:3000});
    assert.equal(await p.evaluate(()=>sent),0);
  }
  if(name==='over30'){assert.equal(r.filled,34);assert.equal(snap.checked.length,34);}
  if(name==='auth')assert.equal(r.reason,'credentials');
  if(name==='longDelay')assert.equal(r.reason,'limit');
  if(name==='exhausted'){assert.deepEqual(r.failed,[2]);assert.deepEqual(snap.checked,['group1','group3']);}
  if(name==='first429')assert.deepEqual(r.retried,[1]);
  if(['search503','badSearch'].includes(name)){assert.deepEqual(r.searchFailed,[1]);assert.ok(!snap.answers[0].evidence);}
  if(['mismatch','doubleMirror'].includes(name))assert.equal(r.reason,'unsupported');
  if(name==='stale')assert.equal(snap.fields[0],'未同步');
  if(name==='redraw')assert.equal(r.filled,1);
  return true;
 }catch(e){
   console.error(name,e.message,await p.evaluate(()=>[window.app?.ui('status').textContent,window.app?.ui('answers').textContent.slice(0,150)]).catch(()=>null),errors);return false;
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
   const selected=process.argv.slice(2),tests=runCases.filter(t=>!selected.length||selected.includes(t[0])),result=[];
   for(let i=0;i<tests.length;i+=8)result.push(...await Promise.all(tests.slice(i,i+8).map(t=>run(browser,t))));
   console.log('Quiz 1.6 offline: '+result.filter(Boolean).length+'/'+tests.length);
   if(!result.every(Boolean)||!result.length)process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
