const ts=require('/mnt/user-data/work/node_modules/typescript'),fs=require('fs');const stub='declare const Deno:any; declare function createClient(...a:any[]):any; declare const Stripe:any;\n';let bad=0;
for(const f of ['staffadmin','getdownload','stripewebhook','lockcheck']){if(!fs.existsSync('/mnt/user-data/outputs/'+f+'.ts'))continue;let src=fs.readFileSync('/mnt/user-data/outputs/'+f+'.ts','utf8').replace(/^import .*$/mg,'');const p='/tmp/tc_'+f+'.ts';fs.writeFileSync(p,stub+src);
 const prog=ts.createProgram([p],{noEmit:true,target:ts.ScriptTarget.ES2022,lib:['lib.es2022.d.ts','lib.dom.d.ts'],skipLibCheck:true,strict:false});
 const d=ts.getPreEmitDiagnostics(prog).filter(x=>x.file&&x.file.fileName===p);console.log('type check',f+'.ts:',d.length?d.length+' problem(s)':'clean');
 d.slice(0,4).forEach(x=>{const {line}=x.file.getLineAndCharacterOfPosition(x.start);console.log('   line',line,ts.flattenDiagnosticMessageText(x.messageText,'\n').slice(0,150));bad++;});}
process.exit(bad?1:0);
