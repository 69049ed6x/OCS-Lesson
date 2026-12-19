// No browser, screen capture, desktop input, API calls or account access.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const read=name=>fs.readFileSync(path.join(__dirname,name));
const src=read('OCS-DeepSeek.user.js').toString();
const lib=src.slice(src.indexOf('function visiblePart('),src.indexOf('function describeRows('));
const data='data:application/octet-stream;base64,'+read('font_ref_cx.bin').toString('base64');
const reader=new Function('GM_getResourceURL','requireOK',lib+'\nreturn {bestGlyph,readRows,verifyGlyph}')(
  ()=>data,(ok,msg)=>{if(!ok)throw Error(msg)}
);
// Render independently, from the local Windows font, not the FRB2 reference.
const sample='越野滑雪男子项目包括以下四项中的哪一项个人短距离十公里集体出发冬季两项比赛中会插入几次射击至六八个人赛中脱靶一发加罚几分钟年举行瓦萨城市是长春北京奥第届对错';
const letters=[...new Set(sample)];
const alphabet=[...new Set(sample+'雷冒百月置吕日自口')];
const py=`import sys
from PIL import Image,ImageDraw,ImageFont
font=ImageFont.truetype("C:/Windows/Fonts/NotoSansSC-VF.ttf",360)
chars=sys.stdin.buffer.read().decode('utf8')
for weight in (350,400):
 font.set_variation_by_axes([weight])
 for c in chars:
  im=Image.new("L",(480,480))
  ImageDraw.Draw(im).text((240,384),c,font=font,anchor="ms",fill=255)
  sys.stdout.buffer.write(im.tobytes())`;
const pixels=480*480;
const out=spawnSync('python',['-c',py],{input:Buffer.from(alphabet.join('')),windowsHide:true,maxBuffer:2*pixels*alphabet.length+65536});
assert.equal(out.status,0,String(out.stderr));
assert.equal(out.stdout.length,2*pixels*alphabet.length);
function glyph(c,reference=false){
  const n=alphabet.indexOf(c),a=new Uint8ClampedArray(pixels*4);
  assert.ok(n>=0,'Add alternate glyph to test: '+c);
  const start=(n+(reference?alphabet.length:0))*pixels;
  for(let j=0;j<pixels;j++)a[j*4+3]=out.stdout[start+j];
  return a;
}
const checked=[];
for(const c of letters){
  const r=reader.bestGlyph(glyph(c),v=>glyph(v,true));
  assert.equal(r.value,c);
  assert.ok(r.verified||r.best<=68&&r.best<r.second*.87,c);
  if(r.verified)checked.push(c);
}
assert.equal(reader.verifyGlyph(glyph('目'),['甲','乙'],()=>glyph('目')),undefined);
// Encode each text node with unrelated characters. Simulate only the canvas
// and markup interfaces. Production readRows must reconstruct the input.
const encode=s=>[...s].map(c=>String.fromCharCode(0x5400+letters.indexOf(c))).join('');
const paint={font:'',clearRect(){},measureText(){return {width:360}},fillText(c){this.c=c},
  getImageData(x,y,n){
    const custom=this.font.includes('cxsecret');
    if(n===60)return {data:new Uint8Array([custom?1:0])};
    return {data:custom?glyph(letters[this.c.charCodeAt(0)-0x5400]):glyph(this.c,true)};
  }};
const doc={fonts:[{family:'font-cxsecret',status:'loaded',load:async()=>{}}],
  defaultView:{getComputedStyle:()=>({visibility:'visible',fontFamily:'font-cxsecret'})},
  createElement:()=>({getContext:()=>paint}),
  createTreeWalker(el){let next={data:el.innerText,parentElement:el};return {nextNode(){const n=next;next=null;return n}}}};
const part=s=>({ownerDocument:doc,innerText:encode(s),getClientRects:()=>[{}],querySelectorAll:()=>[],
  querySelector:()=>null,closest:()=>null});
const rows=Array.from({length:10},(_,i)=>{
  const title=part(sample.slice(i*6,i*6+10)),options=(i<6?['个人','十公里','冬季','雪']:['对','错']).map(part);
  options.forEach(el=>{
    el.isConnected=true;
    el.control={checked:false,matches:()=>true};
    el.click=()=>{el.control.checked=true};
  });
  return {ownerDocument:doc,isConnected:true,querySelector:s=>s.includes('Zy_TItle')?title:s.includes('answertype')?{value:i<6?'0':'3'}:null,
    querySelectorAll:s=>s.includes('.after')?options:[]};
});
const result=reader.readRows(rows,false);
for(const [i,r] of result.entries()){
  assert.ok(r.q,r.unsupported);
  assert.equal(r.q.title,sample.slice(i*6,i*6+10));
  assert.deepEqual(r.q.options,i<6?['个人','十公里','冬季','雪']:['对','错']);
}
const report={mode:'offline synthetic glyphs and text nodes',desktopControl:false,apiRequests:0,
  glyphs:letters.length,secondPass:checked,rows:result.length,options:result.reduce((n,r)=>n+r.q.options.length,0),rejectsTies:true};
// Invoke the same run -> answer -> ask chain in memory. The network is stubbed.
const vm=require('node:vm');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+a.length));
const fields={answers:{},count:{},fill:{checked:true},submit:{checked:false},next:{checked:false}};
const d=Object.assign(doc,{querySelectorAll:s=>s==='.TiMu'?rows:[],addEventListener(){},removeEventListener(){}}),messages=[];
let done=false;
const task={d,quiz:true,id:'demo',done:()=>done,frame:{isConnected:true,contentDocument:d}};
const page={tasks:[task],doc:d,card:{isConnected:true,contentDocument:d}};
const env={atob,GM_getResourceURL:()=>data,ui:id=>fields[id],generation:1,key:'test',calls:0,cache:new Map(),
  pending:null,wait:async()=>{},status(){},stop:msg=>{report.status=msg},chapter:()=>null,activeTab:()=>({index:1}),
  snapshot:()=>page,routeSnapshot:()=>page,sectionKey:()=>'demo',recordQuizCounts:(...args)=>{messages.push(args);if(args[5]==='waiting')done=true},guard:g=>assert.equal(g,1),
  requireOK:(v,msg)=>assert.ok(v,msg),GM_xmlhttpRequest:req=>{
    const q=JSON.parse(JSON.parse(req.data).messages[1].content);
    assert.ok(result.some(r=>r.q.title===q.title&&r.q.options.join()===q.options.join()));
    const content=JSON.stringify({certain:true,choices:[1],reason:'fixture'});
    req.onload({status:200,responseText:JSON.stringify({choices:[{finish_reason:'stop',message:{content}}]})});
  }};
const test=section('// API START','// API END')+lib+
  section('const endpoint=',"bind('check'")+section('function sameQuestion(','async function questionsOnly(')+
  section('function visibleComplete(','function sectionKey(')+section('async function run(g)',"bind('go'")+
  'run(1);';
vm.runInNewContext(test,env).then(()=>{
  assert.deepEqual(messages.at(-1).slice(0,6),[10,10,10,10,10,'confirmed']);
  assert.equal(messages.at(-1)[6].missing.length,0);
  assert.ok(rows.every(r=>r.querySelectorAll('ul li .after')[0].control.checked));
  report.mockModel=true;report.mockPrefill=messages.at(-1)[3];
  console.log(JSON.stringify(report));
}).catch(err=>{console.error(err);process.exitCode=1});
