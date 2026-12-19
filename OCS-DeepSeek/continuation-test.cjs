// Run the exact desktop panel with local frames and an in-memory WebView bridge.
// No user browser profile, mouse, login or network.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,name));
const panel=read('../OCS-Windows/panel.js').toString()
  .replace('__BRIDGE__','local').replace('__HAS_KEY__','true')
  .replace('__SELFTEST__','window.app={ui,startReview,stop,questionsOnly,startAutomatic};');
const clip=read('sample.webm');
const cases=['auto','manual','dialog','rerender','missingMarker','unanswered','changed','cancel','onePage','wrongCount','existing','stopWaiting','noNext','noFill','popup','manualPopup','optional','blockedDialog'];
const more=['eightNew','allExisting','partialMulti','completeMulti','invalidRadio','uncertain','retryOnce','manualFinish','enableLater','noButton','lateButton','topDialog','topWarning','lateConfirm','lateAck','repeated','cancelCountdown','editedExisting','changedText','changedControl','autoStart','hiddenComplete','duplicateButton','customExisting'];
const advances=['auto','manual','dialog','rerender','popup','manualPopup','optional','existing','eightNew','allExisting','completeMulti','retryOnce','manualFinish','enableLater','lateButton','topDialog','lateConfirm','lateAck','autoStart','customExisting'];
const confirmed=['dialog','topDialog','lateConfirm'];
const delayed=['delayedNext','delayedConfirm','fillLater','sixRequests','multiFinish'];
more.push(...delayed,'noAckTimeout');
advances.push(...delayed,'partialMulti');
confirmed.push('delayedConfirm');
const sends=[...advances.filter(s=>!['manual','manualPopup'].includes(s)),'missingMarker','noNext','blockedDialog','topWarning','repeated','hiddenComplete','noAckTimeout'];
const recovery=['unsureFirst','unsureBoth','unsureMulti','unsureEnabledLater','badReply','outOfRange','incompleteMulti','timeoutOnce','unsurePopup','authError','timeoutAlways','cancelGuess','userAnswered'];
more.push(...recovery);
const recovered=recovery.slice(0,9).filter(c=>!['unsureMulti','incompleteMulti'].includes(c));
advances.push(...recovered,'userAnswered');
sends.push(...recovered,'userAnswered');
const randomCases=['randomSingle','randomAll','randomMulti','randomExisting','randomThird','randomJudge','randomBlocked','randomNoType','randomAnalyze','randomOff'];
more.push(...randomCases);
const randomAdvances=randomCases.slice(0,6).filter(c=>c!=='randomMulti');
advances.push(...randomAdvances);sends.push(...randomAdvances);
const emptyCases=['emptyTop','emptyOtherFrame','emptyNoId','emptyResume','emptyLateTask','emptyChapterChanged','emptyAudition','emptyRequiredAudio','emptyVisibleAudio'];
const resourceCases=['staleCatalog','resourceRedirect','resourceResume','resourceRequired','sameQuizRefresh','delayedNextResource',...emptyCases];
const resumes=['resourceResume','resourceRequired','emptyResume'];
more.push(...resourceCases);
advances.push(...resourceCases.filter(c=>!['resourceRequired','emptyLateTask','emptyChapterChanged','emptyRequiredAudio','emptyVisibleAudio'].includes(c)));
sends.push(...resourceCases.filter(c=>!resumes.includes(c)));
function html(url,c){
  const pop=/popup/i.test(c);
  const resume=resumes.includes(c);
  if(url==='/')return `<body>
    <div id=prev_tab><ul class=prev_ul><li class="${resume?'':'active'}">课程测验</li>${c==='optional'||resourceCases.includes(c)?'<li id="extra" class="'+(resume?'active':'')+'">3 资源拓展</li>':''}</ul></div>
    <div class=posCatalog_active id=first><input class=jobUnfinishCount value=1></div>
    <button id=prevNextFocusNext>下一节</button><iframe id=card src="/knowledge/cards${resume?'?extra':''}"></iframe>
    <script>
    window.events=[]; window.stages=[]; window.records=[];window.routes=[];window.searches=0;
    document.getElementById('extra')?.addEventListener('click',()=>events.push('clickedResource'));
    window.chrome.webview=new EventTarget();
    chrome.webview.postMessage=m=>{
      if(m.action==='counts'){stages.push(m.phase);const {session,action,...detail}=m;records.push(detail)}
      if(m.action==='route')routes.push(m.stage);
      if(!m.q)return;
      if(m.query){
        searches++;
        const responseText=JSON.stringify({results:[{title:'资料',url:'https://reference.test/example',summary:'检索摘要'}]});
        queueMicrotask(()=>chrome.webview.dispatchEvent(new MessageEvent('message',{data:{session:'local',id:m.id,status:200,responseText}})));
        return;
      }
      if(m.q.evidence?.[0]?.summary!=='检索摘要')throw Error('search evidence missing');
      events.push('request');
      const body={choices:[2],certain:true,reason:'mock',citations:[1]};
      if(m.q.title==='单选题2'&&(['uncertain','manualFinish'].includes('${c}')||'${c}'==='retryOnce'&&events.length===2)){
        body.certain=false;body.choices=[];
      }
      const test='${c}',first=m.q.title==='单选题1';
      if(['unsureBoth','unsurePopup'].includes(test)||first&&['unsureFirst','unsureEnabledLater','unsureMulti','cancelGuess','userAnswered'].includes(test)){
        body.certain=false;body.choices=[];
      }
      if(m.q.type==='多选'&&test!=='incompleteMulti'&&body.certain){body.choices=[1,2];body.checks=[true,true];}
      if(test==='outOfRange'&&first)body.choices=[27];
      const responseText=test==='badReply'&&first?'{}':JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(body)}}]});
      const status=test==='authError'?401:test==='timeoutAlways'||test==='timeoutOnce'&&events.length===1?408:200;
      queueMicrotask(()=>chrome.webview.dispatchEvent(new MessageEvent('message',{data:{session:'local',id:m.id,status,responseText}})));
    };
    if('${c}'==='emptyResume'){
      card.remove();document.body.insertAdjacentHTML('beforeend','<p id=empty>暂无内容</p>');
    }
    prevNextFocusNext.onclick=()=>{
      if('${c}'.startsWith('empty')&&'${c}'!=='emptyResume'&&!events.includes('redirect')){
        events.push('redirect');document.querySelector('li.active').className='';extra.className='active';
        if('${c}'==='emptyOtherFrame'){card.src='/no-content';return;}
        if(['emptyAudition','emptyRequiredAudio','emptyVisibleAudio'].includes('${c}')){card.src='/mooc-ans/knowledge/cards?resource';return;}
        card.remove();document.body.insertAdjacentHTML('beforeend','<p id=empty>暂无内容</p>');
        if('${c}'==='emptyNoId')document.getElementById('prevNextFocusNext').removeAttribute('id');
        if('${c}'==='emptyLateTask')setTimeout(()=>document.body.insertAdjacentHTML('beforeend','<div class=ans-job-icon>必做任务</div>'),850);
        if('${c}'==='emptyChapterChanged')document.getElementById('first').id='newchapter';
        return;
      }
      if('${c}'==='resourceRedirect'&&!events.includes('redirect')){
        events.push('redirect');document.querySelector('li.active').className='';extra.className='active';card.src='/knowledge/cards?extra';return;
      }
      if('${c}'==='sameQuizRefresh'&&!events.includes('refresh')){
        events.push('refresh');card.src='/knowledge/cards?result';return;
      }
      events.push('next');document.getElementById('first').id='second';
      document.getElementById('empty')?.remove();
      if(!document.getElementById('card'))document.body.insertAdjacentHTML('beforeend','<iframe id=card></iframe>');
      card.src='/knowledge/cards?second';
    };
    </script>`;
  if(url==='/no-content')return '<div>暂无内容</div>';
  if(url==='/mooc-ans/knowledge/cards?resource')return `<script>window.attachments=[]</script>
    <div class="ans-cc"><div class="nullpage"><dl><dt>                                   </dt><dd>暂无内容</dd></dl></div></div>
    <audio id="${c==='emptyRequiredAudio'?'audio':'auditionAudio'}" ${c==='emptyVisibleAudio'?'controls':'hidden'}></audio>`;
  if(url.startsWith('/knowledge/cards')){
    if(url.includes('?extra'))return '<script>window.attachments='+(c==='resourceRequired'?'[{job:true,isPassed:false,jobid:"pdf"}]':'[]')+'</script>阅读资料';
    if(url.includes('?result'))return `<script>window.attachments=[{job:true,jobid:'one',isPassed:true}]</script><iframe data='{"jobid":"one"}' src="/result"></iframe>`;
    const second=url.includes('second'),id=second?'two':'one';
    return `<script>window.attachments=[{job:true,jobid:'${id}',isPassed:false}]</script>
      <iframe data='{"jobid":"${id}"}' src="/${second?'next':pop?'pop':'quiz'}"></iframe>`;
  }
  if(url==='/next')return '<div id="video"><video muted src="/sample.webm" onplay="top.events.push(\'playing\')"></video></div>';
  if(url==='/pop')return `<div id="video"><video muted src="/sample.webm" onplay="top.events.push('resumed')" onended="parent.attachments[0].isPassed=true"></video>
      <div class=ans-videoquiz><div class=tkItem_title>二加三</div><div class=ans-videoquiz-opt>
      <label><input type=radio name=q>四</label><label><input type=radio name=q>五</label></div>
      <button id=videoquiz-submit onclick="top.events.push('send');this.parentElement.remove()">提交</button></div></div>`;
  if(url==='/result')return '<div class="testTit_status_complete">已完成</div>';
  if(url!=='/quiz')throw Error(url);
  const num=['eightNew','sixRequests'].includes(c)?10:c==='randomThird'?5:2;
  return `<body>题量: ${c==='wrongCount'?3:num}
    ${Array.from({length:num},(_,j)=>{
      const i=j+1,multi=i===1&&['partialMulti','completeMulti','multiFinish','randomMulti','unsureMulti','incompleteMulti'].includes(c),invalid=i===1&&c==='invalidRadio';
      const existing=c==='allExisting'||(num===10&&i<=2)||i===1&&['existing','editedExisting','customExisting','randomExisting'].includes(c)||multi&&['partialMulti','completeMulti','multiFinish'].includes(c)||invalid;
      const type=multi?'checkbox':'radio';
      const opaque=c==='unanswered'&&i===2||randomCases.includes(c)&&(c==='randomAll'||i===(c==='randomThird'?3:1));
      return `<div class=TiMu><div class=Zy_TItle>单选题${c==='sixRequests'&&i>8?i-6:i}${opaque?(c==='randomThird'?'&#xE101;':'<img>'):''}</div>
    <input id=answertype${i} type=hidden value=${multi?1:opaque&&c==='randomJudge'?3:opaque&&c==='randomNoType'?4:0}><ul>
    <li><label class=after><input type=${type} ${existing?'checked':''} ${opaque&&c==='randomBlocked'?'disabled':''} name=r${i}>四</label></li>
    ${opaque&&c==='randomThird'?'<li><label class=after><input type=radio name=r3>六</label></li><li><label class=after><input type=radio name=r3>七</label></li>':''}
    <li><label class=after><input type=${type} name=r${i}${invalid?'b':''} ${invalid||multi&&c==='completeMulti'?'checked':''}>五</label></li></ul></div>`}).join('')}
    <a id="submitTest" ${['noButton','lateButton'].includes(c)?'hidden':''} onclick="btnBlueSubmit()">提交</a>
    ${c==='duplicateButton'?'<button id=submitWork>提交</button>':''}
    ${c==='hiddenComplete'?'<div class=testTit_status_complete hidden>已完成</div>':''}
    <div role="dialog" hidden>${c==='blockedDialog'?'还有未答题':'是否提交'}<button onclick="submitCheckTimes()">确定</button></div>
    <script>
    if('${c}'==='customExisting')document.querySelector('.TiMu ul').innerHTML='<li role=radio aria-checked=true><a class=after>四</a></li><li role=radio aria-checked=false><a class=after>五</a></li>';
    function mark(){
      top.events.push('ack');top.document.querySelector('.jobUnfinishCount').value=${resourceCases.includes(c)?1:0};
      if(['delayedNext','delayedNextResource'].includes('${c}')){
        const next=top.document.getElementById('prevNextFocusNext');next.disabled=true;setTimeout(()=>next.disabled=false,1300);
      }
      if('${c}'==='rerender'){location.replace('/result');return;}
      parent.attachments=[{jobid:'one',job:true,isPassed:true}];
    }
    function btnBlueSubmit(){
      top.events.push('send');
      top.selected=[...document.querySelectorAll('.TiMu')].map(q=>[...q.querySelectorAll('li')].flatMap((li,i)=>li.querySelector(':checked')||li.ariaChecked==='true'?[i+1]:[]));
      if(['dialog','blockedDialog'].includes('${c}'))document.querySelector('[role=dialog]').hidden=false;
      else if(['topDialog','topWarning','lateConfirm','delayedConfirm'].includes('${c}'))setTimeout(()=>{
        const box=top.document.createElement('div');box.id='workpop';
        box.innerHTML='${c==='topWarning'?'您还有未作答的题，是否提交？':'确定提交？'}<button>确定</button>';
        top.document.body.append(box);box.querySelector('button').onclick=()=>{box.remove();submitCheckTimes()};
        if('${c}'==='delayedConfirm'){box.querySelector('button').disabled=true;setTimeout(()=>box.querySelector('button').disabled=false,1300)}
      },'${c}'==='lateConfirm'?4800:350);
      else if(!['missingMarker','repeated','hiddenComplete','noAckTimeout'].includes('${c}'))setTimeout(mark,'${c}'==='lateAck'?4500:450);
    }
    function submitCheckTimes(){top.events.push('confirm');setTimeout(mark,450)}
    </script>`;
}
async function run(browser,c){
  const p=await browser.newPage({serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!=='https://lesson.test')return r.abort();
      if(u.pathname==='/sample.webm')return r.fulfill({body:clip,contentType:'video/webm'});
      return r.fulfill({body:html(u.pathname+u.search,c),contentType:'text/html; charset=utf-8'});
    });
    await p.goto('https://lesson.test/');
    await p.addScriptTag({content:panel});
    await p.evaluate(c=>{
      const form=()=>document.getElementById('card').contentDocument.querySelector('iframe').contentDocument;
      app.ui('next').checked=!['noNext','autoStart'].includes(c);
      app.ui('fill').checked=!['noFill','autoStart','fillLater'].includes(c);
      // Exercise the optional legacy retry/randomize path. Default skip mode has its own tests.
      app.ui('skipUnknown').checked=false;
      app.ui('submit').checked=!['manual','manualPopup','stopWaiting','enableLater','autoStart'].includes(c);
      if(['unanswered','randomOff','uncertain','manualFinish','unsureEnabledLater','userAnswered'].includes(c))app.ui('random').checked=false;
      if(['unsureEnabledLater','cancelGuess','userAnswered'].includes(c)){
        const id=setInterval(()=>{
          if(c==='cancelGuess'?records.at(-1)?.phase!=='countdown':records.at(-1)?.reason!=='uncertain')return;
          clearInterval(id);
          if(c==='userAnswered')form().querySelector('input[name=r1]').click();
          app.ui('random').checked=c!=='cancelGuess';
        },50);
      }
      if(['onePage','randomAnalyze'].includes(c))app.questionsOnly();else if(c==='autoStart')app.startAutomatic();else app.startReview();
      if(['manual','manualPopup','cancel','changed','stopWaiting','manualFinish','enableLater','lateButton','repeated','cancelCountdown','editedExisting','changedText','changedControl','multiFinish','fillLater','noAckTimeout'].includes(c)){
        const timer=setInterval(()=>{
          if(!/手动提交|秒后提交|模型无法确定|等待按钮就绪|已点击提交|未答齐/.test(app.ui('status').textContent))return;
          if(['repeated','noAckTimeout'].includes(c)&&!events.includes('send'))return;
          clearInterval(timer);
          if(c==='manualFinish')form().querySelector('input[name=r2]').click();
          if(c==='enableLater'||c==='fillLater')app.startAutomatic();
          if(c==='multiFinish'&&!form().querySelectorAll('input[name=r1]')[1].checked)throw Error('multi incomplete');
          if(c==='noAckTimeout'){const real=Date.now;Date.now=()=>real()+35000}
          if(c==='lateButton')form().querySelector('#submitTest').hidden=false;
          if(c==='cancelCountdown')app.ui('submit').checked=false;
          if(c==='editedExisting')form().querySelectorAll('input[name=r1]')[1].click();
          if(c==='changedText')form().querySelector('.Zy_TItle').textContent='题干已修改';
          if(c==='changedControl'){const a=form().querySelector('input[name=r1]');a.replaceWith(a.cloneNode(true))}
          if(c==='repeated'){app.stop();app.startAutomatic()}
          if(c==='manual')form().defaultView.mark();
          if(c==='manualPopup')form().querySelector('.ans-videoquiz').remove();
          if(c==='cancel')app.stop();
          if(c==='changed')form().querySelector('input[type=radio]').click();
          if(c==='stopWaiting'){app.stop();form().defaultView.mark();}
        },80);
      }
    },c);
    const goes=advances.includes(c);
    if(goes)await p.waitForFunction(()=>events.includes('playing')&&routes.includes('playing'),null,{timeout:20000});
    else if(c==='timeoutAlways')await p.waitForFunction(()=>records.at(-1)?.phase==='stopped',null,{timeout:16000});
    else await p.waitForTimeout(7200);
    const r=await p.evaluate(()=>({events,stages,routes,searches,status:app.ui('status').textContent,selected:window.selected,record:records.at(-1)}));
    assert.deepEqual(errors,[]);
    const n=name=>r.events.filter(e=>e===name).length;
    assert.equal(n('next'),goes?1:0);
    assert.equal(n('clickedResource'),0);
    if(randomCases.includes(c)){
      const expected=c==='randomThird'?[3]:c==='randomAll'?[1,2]:goes&&c!=='randomExisting'?[1]:[];
      assert.deepEqual(r.record.randomized,expected);
      assert.equal(n('request'),c==='randomThird'?4:c==='randomAll'?0:1);
      assert.equal(r.searches,n('request'));
      if(goes)assert.ok(r.selected.every(v=>v.length>0));
      if(c==='randomExisting')assert.deepEqual(r.selected[0],[1]);
      if(c==='randomMulti')assert.deepEqual(r.record.missing,[1]);
      if(c==='randomThird')assert.ok(r.selected[2].length===1&&r.selected[2][0]<=4&&r.record.filled===5&&r.record.readable===4);
    }
    if(c==='resourceRedirect')assert.ok(r.routes.includes('extra')&&n('redirect')===1);
    if(emptyCases.includes(c)&&goes&&c!=='emptyResume'){
      assert.ok(r.routes.includes('empty_resource'));
      assert.deepEqual(r.events.filter(a=>a!=='request'),['send','ack','redirect','next','playing']);
      assert.equal(r.routes.filter(a=>a==='next_requested').length,2);
    }
    if(c==='sameQuizRefresh')assert.ok(r.routes.includes('same_quiz')&&n('refresh')===1);
    if(resumes.includes(c))assert.equal(n('request'),0);
    assert.equal(n('send'),sends.includes(c)?1:0);
    assert.equal(n('confirm'),confirmed.includes(c)?1:0);
    if(c==='eightNew'||c==='sixRequests'){
      assert.equal(r.searches,n('request'));assert.equal(r.record.searches,r.searches);
      assert.equal(r.record.existing,2);assert.equal(r.record.filled,8);assert.equal(n('request'),10);
      assert.deepEqual(r.selected,Array.from({length:10},(_,i)=>i<2?[1]:[2]));
    }
    if(c==='existing'||c==='customExisting')assert.deepEqual(r.selected,[[1],[2]]);
    if(c==='allExisting'){assert.equal(n('request'),2);assert.deepEqual(r.selected,[[1],[1]])}
    if(['partialMulti','completeMulti','multiFinish'].includes(c))assert.deepEqual(r.selected,[[1,2],[2]]);
    if(c==='noAckTimeout')assert.equal(r.record.reason,'no_ack');
    if(c==='noNext')assert.equal(r.record.navigation,'off');
    if(c==='fillLater'){assert.equal(n('request'),2);assert.equal(r.record.filled,2)}
    if(c==='invalidRadio')assert.deepEqual(r.record.missing,[1]);
    if(['uncertain','manualFinish','retryOnce'].includes(c))assert.equal(n('request'),3);
    if(['uncertain','manualFinish','retryOnce'].includes(c)){assert.equal(r.searches,3);assert.deepEqual(r.record.supplemented,[2]);}
    if(c==='uncertain'){assert.deepEqual(r.record.missing,[2]);assert.deepEqual(r.record.uncertain,[2]);}
    if(c==='manualFinish')assert.deepEqual(r.selected,[[2],[1]]);
    if(c==='unsureFirst'||c==='unsureEnabledLater'){
      assert.equal(r.searches,3);assert.deepEqual(r.record.supplemented,[1]);assert.equal(n('request'),3);assert.equal(r.record.suggestions,1);
      assert.deepEqual(r.record.uncertain,[1]);assert.deepEqual(r.record.retried,[1]);assert.deepEqual(r.record.randomized,[1]);
      assert.equal(r.record.filled,2);assert.deepEqual(r.record.missing,[]);
    }
    if(c==='unsureBoth'){assert.deepEqual(r.record.randomized,[1,2]);assert.equal(n('request'),4);}
    if(c==='unsurePopup'){assert.deepEqual(r.record.randomized,[1]);assert.equal(n('request'),2);}
    if(c==='unsureMulti'||c==='incompleteMulti'){assert.deepEqual(r.record.missing,[1]);assert.deepEqual(r.record.randomized,[]);assert.deepEqual(c==='unsureMulti'?r.record.uncertain:r.record.invalid,[1]);}
    if(['badReply','outOfRange'].includes(c)){assert.deepEqual(r.record.invalid,[1]);assert.deepEqual(r.record.randomized,[1]);}
    if(c==='userAnswered'){assert.deepEqual(r.selected[0],[1]);assert.deepEqual(r.record.randomized,[]);}
    if(c==='timeoutOnce'){assert.equal(n('request'),3);assert.deepEqual(r.record.randomized,[]);}
    if(c==='authError'||c==='timeoutAlways'){
      assert.equal(n('request'),c==='authError'?1:6);assert.deepEqual(r.record.randomized,[]);
      assert.equal(r.record.phase,'stopped');assert.equal(r.record.reason,c==='authError'?'credentials':'service');
    }
    if(c==='cancelGuess')assert.equal(r.record.reason,'random_off');
    if(['noButton','duplicateButton'].includes(c))assert.equal(r.record.reason,'button_missing');
    if(['blockedDialog','topWarning'].includes(c))assert.equal(r.record.reason,'confirm_blocked');
    if(c==='cancelCountdown')assert.equal(r.record.reason,'auto_off');
    if(c==='repeated')assert.equal(r.record.reason,'already_sent');
    if(c==='autoStart')assert.ok(r.record.autoSubmit&&r.record.fill&&r.record.advance);
    if(c==='wrongCount')assert.equal(r.record.reason,'count_mismatch');
    if(['changed','editedExisting','changedText','changedControl'].includes(c))assert.equal(r.record.reason,'changed');
    if(goes&&!/popup/i.test(c)&&!resumes.includes(c)){
      assert.ok(r.events.indexOf('ack')>=0&&r.events.indexOf('ack')<r.events.indexOf('next'));
      assert.ok(r.stages.includes('confirmed'));
      assert.equal(r.record.navigation,'changed');
    }
    if(/popup/i.test(c))assert.equal(n('resumed'),1);
    if(c==='noNext')assert.equal(n('ack'),1);
    if(c==='missingMarker')assert.equal(n('ack'),0);
    return {case:c,pass:true,...r};
  }catch(e){
    const data=await p.evaluate(()=>({events,stages,status:window.app?.ui('status').textContent})).catch(()=>({}));
    console.error(c,e.message,JSON.stringify(data),errors);
    return {case:c,pass:false,...data,errors};
  }finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
   const selected=process.argv.slice(2),all=selected.length?selected:cases.concat(more),results=[];
   for(let start=0;start<all.length;start+=12)results.push(...await Promise.all(all.slice(start,start+12).map(c=>run(b,c))));
   if(!selected.length)fs.writeFileSync(path.join(__dirname,'continuation-result.json'),JSON.stringify({offline:true,results},null,2));
   console.log(results.filter(r=>r.pass).length+'/'+results.length);
   if(results.some(r=>!r.pass))process.exitCode=1;
 } finally{await b.close()}
})();
