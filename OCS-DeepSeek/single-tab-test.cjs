const fs=require('node:fs'), assert=require('node:assert/strict'), vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'OCS-DeepSeek.user.js'),'utf8');
const fn=code.slice(code.indexOf('function activeTab()'),code.indexOf('async function run(g)'));
const helpers=['function text(el)','function requireOK('].map(k=>code.split('\n').find(l=>l.startsWith(k))).join('\n');
for(const state of ['normal','missing','hidden','disabled','wrong']){
 let clicks=0;
 const btn={innerText:state==='wrong'?'返回课程':'下一节',getClientRects:()=>state==='hidden'?[]:[{}],matches:()=>state==='disabled',click:()=>clicks++};
 const env={bind:()=>{},snapshot:()=>({tasks:[{video:{},done:()=>false}]}),document:{querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>state==='missing'?null:btn}};
 const summary=vm.runInNewContext(helpers+'\n'+fn+'\ndescribePage()',env);
 assert.match(summary,/视频或音频 1 项，测验 0 项，页面标记完成 0 项/);
 assert.equal(clicks,0);
 const next=vm.runInNewContext(helpers+'\n'+fn+'\nnextPage',env);
 if(state==='normal')assert.equal(next(),true);else assert.throws(next,/下一节/);
 assert.equal(clicks,state==='normal'?1:0);console.log(state,'PASS');
}
