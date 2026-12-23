const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs');const {webcrypto}=require('node:crypto');
exports.sleep=ms=>new Promise(r=>setTimeout(r,ms));
exports.boot=function(file,{fetch:F,pre,now,html:H,url}={}){
  const html=H||fs.readFileSync(file.startsWith('/')?file:'/mnt/user-data/outputs/'+file,'utf8');const errs=[],calls=[];
  const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.detail||e.message||e).slice(0,200)));
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:url||('http://localhost/'+file.split('/').pop()),virtualConsole:vc,beforeParse(w){
    const noop=()=>{},g={addColorStop:noop};
    w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(t,k)=>/Gradient/.test(String(k))?()=>g:(k==='measureText'?()=>({width:10}):(k in t?t[k]:noop)),set:(t,k,v)=>{t[k]=v;return true}});
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true});w.TextEncoder=TextEncoder;
    if(now){const N=new Date(now).getTime();w.Date=class extends Date{constructor(...a){a.length?super(...a):super(N)}static now(){return N}};}
    w.fetch=async(u,o)=>{u=String(u);calls.push({url:u,method:o&&o.method,body:o&&o.body,headers:o&&o.headers});
      if(F){const r=await F(u,o);if(r!==undefined)return r;}
      if(u.startsWith('lock.json'))return{ok:true,status:200,json:async()=>({locked:false,school_hours_lock:false})};
      return{ok:true,status:200,json:async()=>[],text:async()=>''};};
    w.open=(u,n)=>{(w.__opens=w.__opens||[]).push([u,n]);return null};
    if(pre)pre(w);}});
  return{w:dom.window,d:dom.window.document,errs,calls,E:s=>dom.window.eval(s)};
};
let pass=0,fail=0;exports.ok=(n,c,x)=>{c?pass++:fail++;console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':'  → '+(JSON.stringify(x)||'').slice(0,300)))};
exports.done=()=>{console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0)};
