const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'OCS-DeepSeek.user.js'),'utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+a.length));
const code=section('// API START','// API END')+section('const endpoint=',"bind('check'");
const q={title:'测试',type:'单选',options:['甲','乙']};
function make(results,citations,statusCode=200){
  const events=[],settings={search:{checked:true},count:{}};
  function mock(req){
    const search=req.url.endsWith('/tools/search'),body=JSON.parse(req.data);
    events.push(search?'search':'answer');
    const content=JSON.stringify({choices:[1],certain:true,reason:'fixture',citations});
    if(!search){
      const evidence=JSON.parse(body.messages.at(-1).content).evidence;
      if(settings.search.checked&&results.length)assert.equal(evidence[0].host,'docs.test');
      else assert.equal(evidence,undefined);
    }
    req.onload({status:search?statusCode:200,responseText:JSON.stringify(search?{results}:{choices:[{finish_reason:'stop',message:{content}}]})});
    return {abort(){}};
  }
  const app=new Function('GM_xmlhttpRequest','ui',`let calls=0,key='dummy',pending=null;const cache=new Map(),status=()=>{},guard=()=>{},wait=async()=>{},requireOK=(c,m)=>{if(!c)throw Error(m)};`+code+'return {ask,sourceNote,parseSearch};')(mock,id=>settings[id]);
  return {...app,events,settings};
}
(async()=>{
  const good={title:'Source',url:'https://docs.test/news',summary:'Fact'};
  const app=make([good,good,{...good,url:'javascript:alert(1)'}],[1,1,50]);
  const a=await app.ask(q,1);
  assert.equal(a.sources.length,1);assert.deepEqual(a.citations,[1]);assert.ok(app.sourceNote(a).includes(good.url));
  await app.ask(q,1);assert.deepEqual(app.events,['search','answer','search','answer']);
  app.settings.search.checked=false;assert.equal((await app.ask(q,1)).sources,undefined);
  assert.deepEqual(app.events,['search','answer','search','answer','answer']);
  const empty=make([],[]);assert.match(empty.sourceNote(await empty.ask(q,1)),/无可用摘要/);
  const uncited=make([good],[0,3]);assert.match(uncited.sourceNote(await uncited.ask(q,1)),/未引用/);
  for(const status of [429,503]){
    const failure=make([],[],status);
    const answer=await failure.ask(q,1);
    assert.match(answer.searchError,new RegExp('搜索 '+status));assert.deepEqual(failure.events,['search','search','search','answer']);
  }
  for(const status of [401,402,403]){
    const failure=make([],[],status);await assert.rejects(failure.ask(q,1),new RegExp('搜索 '+status));
    assert.deepEqual(failure.events,['search']);
  }
  assert.throws(()=>app.parseSearch('{}'),/格式异常/);
  console.log('PASS search filters, citations, repeated requests, toggle, empty results, no citation, malformed data, 401/402/429/503');
})().catch(e=>{console.error(e);process.exitCode=1});
