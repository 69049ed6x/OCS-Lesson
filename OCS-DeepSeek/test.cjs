const pw=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
const script=fs.readFileSync(__dirname+'/OCS-DeepSeek.user.js','utf8'),clip=fs.readFileSync(__dirname+'/sample.webm');
const fixture=JSON.parse(fs.readFileSync(__dirname+'/test-questions.json','utf8'));
const cases=['custom','customProtect','oneUnsure','outside','decorative','hiddenImage','plainClass','actualFont','inspectQuiz','differentIssues','badChar','optionImg','formula','visibleQuiz','tabClick','recheck','changedJob','native','latePopup','listUpdate','onlyQuiz','mixed','noQuiz','chain','popup','401','402','429','timeout','invalid','uncertain','range','missingId','unknown','stop','rateReset','pause','done','missingKey','changed','partial','image','protect','noFill','manual','connect','feedback','noMarker'];
const base='https://mooc1.chaoxing.com';
function doc(path,c){
 const isVideo=['visibleQuiz','tabClick','recheck','changedJob','native','latePopup','listUpdate','noQuiz','popup','chain','rateReset','pause','done','manual','noMarker'].includes(c);
 if(path.startsWith('/mycourse/studentstudy'))return `<!doctype html><title>fixture</title><body>
 <script>window.calls=0;window.actions=[];window.getTeacherAjax=(a,b,id)=>actions.push('chapter'+id);window.PCount={next(){actions.push('next');document.querySelectorAll('li').forEach(x=>x.classList.toggle('active'));document.querySelector('iframe').src='/knowledge/cards?quiz'}};</script>
 <div id=prev_tab ${['native','listUpdate'].includes(c)?'hidden':''}><ul class=prev_ul><li class="${isVideo?'active':''}">视频</li><li class="${isVideo?'':'active'}">章节测验</li></ul></div>
 ${c==='tabClick'?'<script>const goToQuiz=PCount.next;window.PCount=null;document.querySelectorAll("#prev_tab li")[1].onclick=goToQuiz</script>':''}
 ${['native','listUpdate','visibleQuiz','tabClick'].includes(c)?'<button id=prevNextFocusNext onclick="actions.push(\'native\');document.querySelector(\'iframe\').src=\'/knowledge/cards?quiz\'">下一节</button>':''}
 <input id=curChapterId value=1><input id=curCourseId value=2><input id=curClazzId value=3>
 ${[1,2,3].map(n=>`<div class="posCatalog_select ${n===1?'posCatalog_active':''}" id=cur${n}><a onclick="getTeacherAjax('2','3','${n}')">1.${n}</a><input class="jobUnfinishCount" value="${n===2?0:1}"></div>`).join('')}
 <iframe style="margin-left:340px;width:650px;height:550px" src="/knowledge/cards${isVideo?'':'?quiz'}"></iframe>`;
 if(path.startsWith('/knowledge/cards'))return `<!doctype html><script>
 const refreshed=top.actions.includes('ended')&&!location.search;
 if(refreshed)top.actions.push('recheck');
 const job=refreshed&&'${c}'==='changedJob'?'otherJob':'test';
 window.attachments=[{jobid:job,job:true,isPassed:${path.includes('?quiz')?c==='feedback':c==='done'}||refreshed&&'${c}'==='recheck'}]</script>
 <iframe width="600" height="500" data='{"jobid":"${c==='missingId'?'bad':'test'}"}' src="/${path.includes('?quiz')?'quiz':'video'}"></iframe><script>if(job!=='test')document.querySelector('iframe').setAttribute('data',JSON.stringify({jobid:job}));</script>`;
 if(path==='/video')return `<!doctype html><div id=video><video muted src="/clip"></video>
 ${['popup','latePopup'].includes(c)?'<div class="ans-videoquiz"><p class="tkItem_title">二加三是多少</p><div class="ans-videoquiz-opt"><label><input type="radio" name="r">四</label><label><input type="radio" name="r">五</label></div><button id="videoquiz-submit">提交</button></div>':''}</div>
 <script>document.querySelector('button')?.addEventListener('click',()=>top.actions.push('submit'));document.addEventListener('change',()=>top.actions.push('pop'));
 let m=document.querySelector('video');if('${c}'==='latePopup'){const pop=document.querySelector('.ans-videoquiz');pop.hidden=true;m.addEventListener('playing',()=>setTimeout(()=>{m.pause();setTimeout(()=>pop.hidden=false,420)},300),{once:true});}m.onplay=()=>top.actions.push('play');m.onplaying=()=>{${c==='pause'?'setTimeout(()=>m.pause(),400);':c==='rateReset'?'setTimeout(()=>m.playbackRate=1,400);':''}};m.onended=()=>{top.actions.push('ended');${c==='listUpdate'?'parent.attachments=[{jobid:"test",job:false,isPassed:"1"}];':!['recheck','changedJob','noMarker'].includes(c)?'parent.attachments[0].isPassed=true;':''}};m.onratechange=()=>top.actions.push('rate'+m.playbackRate);</script>`;
 const quizHtml=`<!doctype html><meta charset=utf-8><body><script>window.noSubmit=()=>top.actions.push('save');window.btnBlueSubmit=()=>top.actions.push('submit');window.submitCheckTimes=()=>top.actions.push('confirm');document.addEventListener('change',e=>top.actions.push(e.target.id));</script>`+
 fixture.map(({question:q},i)=>`<div class="${c==='unknown'?'other':'TiMu'}"><div class=Zy_TItle><div class=clearfix>${q.title}${['image','mixed'].includes(c)&&(c==='image'||i===2)?'<img>':''}</div></div>
 <input type=hidden id=answertype${i} value="${[0,1,3][i]}"><ul>${q.options.map((x,j)=>`<li><label class=after><input type="${i===1?'checkbox':'radio'}" name="r${i}" id="q${i}-${j+1}" ${c==='protect'&&i===0&&j===0?'checked':''}>${x}</label></li>`).join('')}</ul></div>`).join('');
 return quizHtml+`<script>
   document.querySelectorAll('.TiMu').forEach((root,i)=>{
     const title=root.querySelector('.clearfix'),opt=root.querySelector('.after');
     switch('${c}'){
      case 'custom':
      case 'customProtect':
        root.querySelectorAll('li').forEach((li,j)=>{
          const input=li.querySelector('input'),link=document.createElement('a'),id=input.id;
          link.className='after'; link.href='javascript:void(0);';link.textContent=li.textContent;
          li.setAttribute('role',input.type==='radio'?'radio':'checkbox');
          li.setAttribute('aria-checked',String('${c}'==='customProtect'&&i===0&&j===0));
          li.replaceChildren(link);
          link.onclick=()=>{li.setAttribute('aria-checked','true');top.actions.push(id)};
        });break;
      case 'outside':root.insertAdjacentHTML('beforeend','<button><svg></svg></button>');break;
      case 'decorative':opt.insertAdjacentHTML('beforeend','<svg aria-hidden="true"></svg>');break;
      case 'hiddenImage':title.insertAdjacentHTML('beforeend','<div hidden><img>不应读取隐藏文字</div>');break;
      case 'plainClass':title.classList.add('font-cxsecret');break;
      case 'actualFont':root.style.fontFamily='font-cxsecret';break;
      case 'badChar':title.append(String.fromCodePoint(0xe143));break;
      case 'optionImg':opt.insertAdjacentHTML('beforeend','<img>');break;
      case 'formula':title.insertAdjacentHTML('beforeend','<math><mi>x</mi></math>');break;
      case 'inspectQuiz':if(i===0)opt.insertAdjacentHTML('beforeend','<img>');break;
      case 'differentIssues':
        if(i===0)opt.insertAdjacentHTML('beforeend','<img>');
        if(i===1)title.style.fontFamily='font-cxsecret';
        if(i===2)title.insertAdjacentHTML('beforeend','<math><mi>x</mi></math>');
        break;
     }
   });
 </script>`;
}
function init({c,fixture}){
 if(window.top!==window)return;
 const original=Element.prototype.attachShadow;
 Element.prototype.attachShadow=function(cfg){const root=original.call(this,cfg);if(this.id==='ocs-ds-local')window.panel=root;return root};
 window.unsafeWindow=window;window.GM_registerMenuCommand=()=>{};
 window.GM_xmlhttpRequest=opts=>{
   if(opts.url==='https://api.deepseek.com/v1/tools/search'){
     const search=JSON.parse(opts.data);
     if(!search.query||search.need_content!==false||!search.ori_question)throw Error('invalid search');
     queueMicrotask(()=>opts.onload({status:200,responseText:JSON.stringify({results:[{title:'offline',url:'https://ref.test/math',summary:'local example'}]})}));
     return {abort(){}};
   }
   if(opts.url!=='https://api.deepseek.com/chat/completions')throw Error('wrong endpoint');
   window.calls++;const q=JSON.parse(JSON.parse(opts.data).messages.at(-1).content);
   if(q.evidence?.[0]?.summary!=='local example')throw Error('missing evidence');
   const item=fixture.find(x=>x.question.title===q.title);
   let a=item?{...item.answer,certain:true}:{choices:[2],certain:true,reason:'五'};
   if(q.type==='多选')a.checks=q.options.map((_,i)=>a.choices.includes(i+1));
   if(c==='range')a.choices=[100];if(c==='uncertain'||c==='oneUnsure'&&calls<=2)a.certain=false;
   if(c==='changed')document.querySelector('iframe').contentDocument.querySelector('iframe').contentDocument.querySelector('.clearfix').textContent='题干变化';
   const t=setTimeout(()=>c==='timeout'?opts.ontimeout():opts.onload({status:c==='partial'&&calls===2?429:Number(c)||200,responseText:c==='invalid'?'invalid':JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(a)}}]})}),c==='stop'?500:30);
   return {abort(){clearTimeout(t);opts.onabort()}};
 };
}
async function one(browser,c){
 const p=await browser.newPage({serviceWorkers:'block'});const errors=[]; p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.route('**/*',r=>{const u=new URL(r.request().url()); if(u.origin!==base)return r.abort();
 if(u.pathname==='/clip')return r.fulfill({body:clip,contentType:'video/webm'});
 return r.fulfill({contentType:'text/html; charset=utf-8',body:doc(u.pathname+u.search,c)})});
 await p.addInitScript({content:'if(window===top){('+init.toString()+')('+JSON.stringify({c,fixture})+');}'});
 await p.goto(base+'/mycourse/studentstudy?chapterId=1');await p.addScriptTag({content:script});
 async function click(id){const xy=await p.evaluate(id=>{const r=panel.getElementById(id).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},id);await p.mouse.click(...xy);}
 if(c!=='missingKey'){await click('key');await p.keyboard.insertText(['sk','mock-not-a-real-key'].join('-'));await click('apply');}if(c==='manual')await click('next');if(c==='noFill')await click('fill');
 await click(c==='inspectQuiz'?'inspect':c==='connect'?'check':['onlyQuiz','noQuiz'].includes(c)?'solve':'go');
 if(c==='stop'){await p.waitForFunction(()=>calls>0);await click('stop');await p.waitForTimeout(700);}
 const wait=['429','timeout'].includes(c)?12500:['missingId','unknown'].includes(c)?9100:c==='noMarker'?53300:['recheck','changedJob'].includes(c)?23500:['visibleQuiz','tabClick','native','listUpdate','chain','manual'].includes(c)?8000:c==='feedback'?2200:c==='partial'?5000:3500;
 if(['native','listUpdate','visibleQuiz','tabClick','chain','done','recheck'].includes(c))
   await p.waitForFunction(()=>actions.includes('q2-2'),null,{timeout:c==='recheck'?45000:20000});
 else await p.waitForTimeout(wait);
 const data=await p.evaluate(()=>({actions,calls,paused:document.querySelector('iframe')?.contentDocument?.querySelector('iframe')?.contentDocument?.querySelector('video')?.paused,msg:panel.getElementById('status').textContent,notes:panel.getElementById('answers').textContent}));
 if(c==='chain')await p.locator('#ocs-ds-local').screenshot({path:__dirname+'/preview.png'});
 const {actions:a,calls:n,msg}=data;
 console.log(c,msg,a.join(','),n,errors.join(','));
 assert.deepEqual(errors,[]);assert(!a.some(s=>['submit','save','confirm'].includes(s)));
 const answers=['q0-3','q1-1','q1-3','q2-2'];
 if(['native','listUpdate'].includes(c))assert.deepEqual(a.slice(-5),['native',...answers]);
 else if(['onlyQuiz','outside','hiddenImage','decorative','plainClass'].includes(c)){assert.deepEqual(a,answers);assert.equal(n,3)}
 else if(['actualFont','badChar','optionImg','formula','differentIssues','inspectQuiz'].includes(c)){
   assert.equal(n,0);assert.deepEqual(a,[]);assert.equal(data.notes.split('\n').length,3);
   if(c==='inspectQuiz'){assert(msg.includes('可读取 2 / 3'));assert(data.notes.includes('选项 1 含图片')||data.notes.includes('选项 1含图片'))}
   else if(c==='differentIssues'){assert(msg.includes('可读取 0 / 3'));for(const word of ['图片','特殊字体','公式'])assert(data.notes.includes(word))}
   else assert(msg.includes(({actualFont:'特殊字体',badChar:'特殊字符',optionImg:'图片',formula:'公式'})[c]));
 }
 else if(c==='noQuiz'){assert.equal(n,0);assert(msg.includes('没有待答题'));}
 else if(c==='mixed'){assert.deepEqual(a,answers.slice(0,3));assert(msg.includes('手动处理'))}
 else if(c==='recheck'){assert.deepEqual(a,['rate2','play','ended','recheck','next',...answers]);}
 else if(c==='changedJob'){assert.deepEqual(a,['rate2','play','ended','recheck']);assert(msg.includes('任务已改变'));}
 else if(['visibleQuiz','tabClick','chain','done'].includes(c)){assert.deepEqual(a.slice(-5),['next',...answers]);assert.equal(a.includes('play'),c!=='done');assert(!a.includes('native'));if(c==='chain')assert(a.includes('rate2'));}
 else if(c==='popup')assert.deepEqual(a,['pop']);
 else if(c==='latePopup')assert.deepEqual(a,['rate2','play','pop']);
 else if(c==='feedback')assert.deepEqual(a,['chapter3']);
 else if(c==='partial'){assert.deepEqual(a,answers);assert.equal(n,4)}
 else if(c==='custom')assert.deepEqual(a,answers);
 else if(['range','invalid','uncertain'].includes(c)){assert.equal(n,7);assert.deepEqual(a,[]);assert.ok(data.notes.includes(({invalid:'响应格式',uncertain:'无法确定',range:'不匹配'})[c]))}
 else if(['timeout','429'].includes(c)){assert.equal(n,9);assert.deepEqual(a,[]);assert.ok(msg.includes(c==='timeout'?'超时':'429'))}
 else if(c==='changed'){assert.ok(msg.includes('改变'));assert.deepEqual(a,answers.slice(1))}
 else if(['protect','customProtect','oneUnsure'].includes(c))assert.deepEqual(a,answers.slice(1));
 else if(c==='manual'||c==='noMarker'){assert(a.includes('ended'));assert(!a.includes('next'));assert.equal(a.filter(x=>x==='recheck').length,c==='manual'?0:1);assert(msg.includes(c==='manual'?'手动切换':'完成标记'))}
 else if(['pause','rateReset'].includes(c)){assert.equal(data.paused,true);assert.equal(a.filter(x=>x==='play').length,1);assert(msg.includes(c==='pause'?'暂停':'实际倍速'))}
 else{assert.deepEqual(a,[]);assert(msg.includes(({stop:'停止',noFill:'已预填 0',missingId:'不匹配',unknown:'未识别',missingKey:'未配置',partial:'429',invalid:'响应格式',timeout:'超时',uncertain:'无法确定',range:'不匹配',connect:'样题通过',changed:'改变',image:'图片'})[c]||c));}
 return {case:c,...data,pass:true};
 }catch(e){console.error(c,e.message);return {case:c,pass:false,error:e.message}}finally{await p.close()}
}
(async()=>{const b=await pw.chromium.launch({channel:'msedge',headless:true});try{
 const selected=process.argv.slice(2),all=selected.length?selected:cases,results=[];
 // Give video timers and navigation time to run even on machines with few CPU cores.
 for(let i=0;i<all.length;i+=16)results.push(...await Promise.all(all.slice(i,i+16).map(c=>one(b,c))));
 if(!selected.length)fs.writeFileSync(__dirname+'/regression.json',JSON.stringify({edge:b.version(),results},null,2));
 if(results.some(r=>!r.pass))process.exitCode=1;
}finally{await b.close()}})();
