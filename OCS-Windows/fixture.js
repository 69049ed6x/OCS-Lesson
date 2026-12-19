(async()=>{
try{
  if(location.search==='?review-test'){
    try{
      const root=document.createElement('div');
      root.className='TiMu';
      root.innerHTML='<div class=Zy_TItle>中国古代数学中，直角三角形两直角边平方和等于斜边平方的定理称为（ ）定理，填两个汉字。</div><input id=answertypeT type=hidden value=2><input type=text>';
      document.body.append(root);
      const receipt={};
      await answer([root],false,++generation,()=>root.isConnected,receipt);
      const row=receipt.rows[0],ok=row.filled&&row.trace.finalReview&&row.a.sources?.length>0&&root.querySelector('input[type=text]').value==='勾股';
      host.dataset.outcome=(ok?'PASS ':'FAIL ')+'final review with live search and completion, sources='+(row.a?.sources?.length||0)+' correct='+!!ok;
    }catch{host.dataset.outcome='FAIL live final review';}
    return;
  }
  if(location.search==='?api-test'){
    // Exercise the actual bridge, search, completion and JS parser without opening a course.
    try{
      const a=await ask({type:'单选',title:'二加三等于几？',options:['4','5','6']},++generation);
      const ok=a.choices[0]===2&&!a.searchError&&Array.isArray(a.sources);
      host.dataset.outcome=(ok?'PASS ':'FAIL ')+'API search='+searches+' answers='+calls+' sources='+(a.sources?.length||0)+' correct='+(a.choices[0]===2);
    }catch(e){host.dataset.outcome='FAIL API search='+searches+' answers='+calls+' status='+(Number(e.status)||0);}
    return;
  }
  let d;
  for(let n=0;n<30;n++){
    try{d=describePage();break;}catch{await wait(150)}
  }
  if(location.search==='?skip'){
    const doc=snapshot().tasks[0].d;
    const current=document.querySelector('.posCatalog_active');
    current.classList.add('posCatalog_select');
    current.innerHTML='<span class=posCatalog_name>9.1 本地模拟</span>';
    current.insertAdjacentHTML('afterend','<div class=posCatalog_select id=cur2><span class=posCatalog_name>9.2 测试视频</span></div>');
    const next=document.querySelector('#cur2');
    let submitted=0,clicks=0;
    doc.body.innerHTML='题量：2<div class=TiMu><div class=Zy_TItle>无法识别</div></div><div class=TiMu><div class=Zy_TItle>第二题</div></div><button id=submitBtn>提交</button>';
    doc.querySelector('#submitBtn').onclick=()=>submitted++;
    next.firstChild.onclick=()=>{
      clicks++;current.classList.remove('posCatalog_active');next.classList.add('posCatalog_active');
      document.querySelector('#card').src='/knowledge/cards.html';
    };
    startAutomatic();
    for(let n=0;n<90;n++){
      await wait(150);
      let video;try{video=snapshot().tasks[0].video;}catch{continue;}
      if(video?.currentTime>.5){
        stop('本地跳过测试');
        if(submitted||clicks!==1||calls||searches)throw Error('unsafe skip');
        host.dataset.outcome='PASS recorded unresolved quiz, zero submits, zero API calls, next video playing';
        return;
      }
    }
    throw Error(ui('status').textContent);
  }
  if(location.search==='?submit'){
    ui('skipUnknown').checked=false;
    const t=snapshot().tasks[0],doc=t.d,example=doc.querySelector('.TiMu');
    if(!example)throw Error('missing local quiz');
    doc.body.replaceChildren('题量：34');
    for(let i=0;i<31;i++){
      const row=example.cloneNode(true);
      if(i===2)row.querySelector('.Zy_TItle').textContent='模拟无确定答案';
      row.querySelector('input[type=hidden]').id='answertype'+i;
      for(const input of row.querySelectorAll('input[type=radio]'))input.name='answer'+i;
      if(i<2)row.querySelector('input[type=radio]').checked=true;
      doc.body.append(row);
    }
    doc.body.insertAdjacentHTML('beforeend',
      '<div class=TiMu><div class=Zy_TItle>本地填空测试</div><input id=answertype32 type=hidden value=2><iframe srcdoc="<body contenteditable=true></body>"></iframe><textarea id=back hidden></textarea><input id=slot2></div>'+
      '<div class=TiMu><div class=Zy_TItle>本地简答测试</div><input id=answertype33 type=hidden value=4><textarea id=essay></textarea></div>'+
      '<div class=TiMu><div class=Zy_TItle>本地多选测试</div><input id=answertype34 type=hidden value=1><ul>'+
      ['甲','乙','丙','丁'].map((item,i)=>'<li><label class=after><input type=checkbox '+(i<2?'checked':'')+'>'+item+'</label></li>').join('')+'</ul></div>');
    const events=[];
    document.body.insertAdjacentHTML('afterbegin','<div id="prev_tab"><ul class="prev_ul"><li class="active">章节测验</li><li>3 资源拓展</li></ul></div>');
    const tabs=document.querySelectorAll('#prev_tab li');
    tabs[1].onclick=()=>{
      events.push('extra');
      tabs[0].classList.remove('active');tabs[1].classList.add('active');
      document.getElementById('card').src='/knowledge/cards.html?extra';
    };
    doc.body.insertAdjacentHTML('beforeend','<button id="submitBtn">提交</button>');
    document.body.insertAdjacentHTML('beforeend','<div id="workpop" hidden>确认提交本次测验？<button>确定</button></div>');
    const modal=document.getElementById('workpop');
    doc.getElementById('submitBtn').onclick=()=>{
      if(!doc.querySelector('#back').value.includes('甲')||doc.querySelector('#slot2').value!=='乙'||
          doc.querySelector('#essay').value!=='离线简答示例'||
          [...doc.querySelectorAll('input[type=checkbox]')].map(e=>Number(e.checked)).join('')!=='1101'){
        events.push('invalid data');return;
      }
      events.push('submit');modal.hidden=false;
    };
    modal.querySelector('button').onclick=()=>{
      events.push('confirm');modal.hidden=true;
      setTimeout(()=>{
        events.push('ack');
        document.getElementById('card').contentWindow.attachments[0].isPassed=true;
      },650);
    };
    document.getElementById('prevNextFocusNext').onclick=()=>{
      if(!events.includes('next-to-extra')){
        events.push('next-to-extra');
        tabs[0].classList.remove('active');tabs[1].classList.add('active');
        document.getElementById('card').src='/knowledge/cards.html?extra';
        return;
      }
      events.push('next');
      document.querySelector('.posCatalog_active').id='cur2';
      document.getElementById('prev_tab').remove();
      document.getElementById('card').src='/knowledge/cards.html';
    };
    startAutomatic();
    for(let n=0;n<110;n++){
      await wait(150);
      let next;
      try{next=snapshot().tasks[0].video;}catch{continue;}
      if(next&&!next.paused&&next.currentTime>0.65&&ui('status').textContent.includes('正在播放')){
        stop('结束提交测试');
        if(events.join()!=='submit,confirm,ack,next-to-extra,next'||calls!==38||searches!==38)throw Error(events.join()+' calls '+calls);
        host.dataset.outcome='PASS 34 rows, 38 answers, iframe+mirror, two blanks, essay, multi, alternate lookup, final pass, one confirmation, two Next clicks, video advanced';
        return;
      }
    }
    throw Error(events.join()+' '+ui('status').textContent);
  }
  if(!d||!d.includes('视频或音频 1 项'))throw Error('not recognized');
  if(location.search==='?lock'){
    const video=snapshot().tasks[0].video;
    video.addEventListener('playing',()=>host.dataset.playing='yes',{once:true});
    await startReview();
    if(!video.paused||running||calls!==0||!ui('status').textContent.includes('锁屏'))throw Error('lock did not pause playback');
    host.dataset.outcome='PASS simulated session lock pauses playback without navigating';return;
  }
  const task=startReview();
  for(let n=0;n<250&&running;n++){
    await wait(100);
    if(ui('status').textContent.includes('手动提交')){stop('结束模拟测验');break;}
  }
  await task;
  const t=snapshot().tasks[0];
  if(!t.quiz||!t.d.querySelectorAll('input[type=radio]')[1].checked||calls!==1)
    throw Error(ui('status').textContent);
  if(location.search==='?recheck'){
    if(window.videoCardCount!==2)throw Error('expected exactly one refresh');
    host.dataset.outcome='PASS rechecked once, confirmed saved progress, opened quiz, filled one answer';return;
  }
  host.dataset.outcome='PASS WebView2, local 2x video, completion check, next section, simulated model response, choice and stop';
}catch(e){host.dataset.outcome='FAIL '+e.message;}
})();
