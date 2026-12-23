const fs=require('fs'),crypto=require('crypto'),cp=require('child_process'),JSZip=require('jszip'),{boot,sleep,ok,done}=require('./h');
const gsha=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
const B=s=>Buffer.from(s);
function server({files,token='tok'}){
  const S={blobs:new Map(),trees:{},commits:{},head:'c0',n:0,calls:[],failPatch:false};
  S.trees.t0=new Map(Object.entries(files).map(([k,v])=>[k,Buffer.isBuffer(v)?v:B(v)]));S.commits.c0={tree:'t0',parents:[],message:'init'};
  const R=(j,st=200)=>({ok:st<300,status:st,json:async()=>j});
  S.fetch=async(url,o={})=>{if(!url.startsWith('https://api.github.com/'))return undefined;const u=new URL(url),m=(o.method||'GET'),p=u.pathname;S.calls.push(m+' '+p);
    if((o.headers||{}).Authorization!=='Bearer '+token)return R({message:'Bad credentials'},401);
    if(!p.startsWith('/repos/JackTheDemon355/gamehub'))return R({message:'Not Found'},404);
    const body=o.body?JSON.parse(o.body):null,head=S.commits[S.head],snap=S.trees[head.tree];
    if(p==='/repos/JackTheDemon355/gamehub'&&m==='GET')return R({full_name:'JackTheDemon355/gamehub',permissions:{push:true}});
    if(p.endsWith('/git/trees/main')&&m==='GET')return R({tree:[...snap.entries()].map(([k,v])=>({path:k,type:'blob',sha:gsha(v)})),truncated:false});
    if(p.endsWith('/git/ref/heads/main')&&m==='GET')return R({object:{sha:S.head}});
    if(/\/git\/commits\/[^/]+$/.test(p)&&m==='GET')return R({tree:{sha:S.commits[p.split('/').pop()].tree}});
    if(p.endsWith('/git/blobs')&&m==='POST'){const buf=Buffer.from(body.content,'base64'),s=gsha(buf);S.blobs.set(s,buf);return R({sha:s},201);}
    if(p.endsWith('/git/trees')&&m==='POST'){const base=new Map(S.trees[S.commits[S.head].tree]);for(const e of body.tree)base.set(e.path,S.blobs.get(e.sha));const id='t'+(++S.n);S.trees[id]=base;return R({sha:id},201);}
    if(p.endsWith('/git/commits')&&m==='POST'){const id='c'+(++S.n);S.commits[id]={tree:body.tree,parents:body.parents,message:body.message};return R({sha:id,html_url:'https://github.com/x/commit/'+id},201);}
    if(p.endsWith('/git/refs/heads/main')&&m==='PATCH'){if(S.failPatch||S.commits[body.sha].parents[0]!==S.head)return R({message:'Update is not a fast forward'},422);S.head=body.sha;return R({object:{sha:S.head}});}
    if(p.endsWith('/contents/lock.json')&&m==='GET'){const f=snap.get('lock.json');return f?R({content:f.toString('base64')}):R({message:'Not Found'},404);}
    return R({message:'Not Found'},404);};
  S.cur=()=>S.trees[S.commits[S.head].tree];return S;
}
const OLD={'index.html':'<h1>old</h1>','snake.html':'<h1>snake</h1>','archive/pong.html':'OLD PONG (never touch)','google9be2bae2c0a345cd.html':'google-site-verification: google9be2bae2c0a345cd.html','lock.json':'{"passwords":["gamehub234"],"school_hours_lock":false}','Game Hub Main Logo.png':Buffer.from([137,80,78,71,0,1,2,255,254])};
const PNG=Buffer.from([137,80,78,71,13,10,26,10,0,255,128,64,32,0,0,1]);
setTimeout(()=>{console.log('TIMEOUT: a test step hung');process.exit(2)},100000);
process.on('unhandledRejection',e=>{console.log('UNHANDLED:',e&&e.message||e);process.exit(3)});
(async()=>{
 const html=fs.readFileSync('/mnt/user-data/outputs/staff-only/gamehub-deploy.html','utf8');
 const mk=(S)=>boot('/tmp/deploy.html',{html,fetch:S&&S.fetch,pre:w=>{w.confirm=()=>true;w.setImmediate=(f,...a)=>setTimeout(f,0,...a);w.clearImmediate=clearTimeout;w.localStorage.setItem('gh_deploy_cfg',JSON.stringify({token:'tok',repo:'JackTheDemon355/gamehub',branch:'main'}));}});
 let t=mk(null);await sleep(60);const D=t.w.__DEPLOY;
 console.log('WHAT GETS UPLOADED (rules)');
 const c=p=>D.classify(p).kind;
 for(const [p,k] of [['index.html','ok'],['simon.html','ok'],['sitewide.js','ok'],['games.json','ok'],['version.json','ok'],['favicon.ico','ok'],['README.md','ok'],['.github/workflows/newsletter.yml','ok'],['archive/index.html','ok'],['lock.json','ok'],
   ['archive/pong.html','protected'],['google9be2bae2c0a345cd.html','protected'],['LICENSE','protected'],['Game Hub Main Logo.png','protected'],
   ['supabase_setup.sql','skip'],['staffadmin.ts','skip'],['lockcheck.ts','skip'],['stripewebhook.ts','skip'],['staff-only/Playbook.docx','skip'],['staff-only/gamehub-deploy.html','skip'],['_dev/h.js','skip'],['_dev/t_lock_all.js','skip'],['platformer.html','skip'],['zombie.html','skip'],['galaxia-shooter.html','skip'],['gamehub-logo.svg','skip'],['notes.zip','skip'],['sub/page.html','skip'],['archive/other.html','skip'],['evil.exe','skip'],['../../etc/passwd','skip'],['auth.js','ok'],['t_panel.js','skip'],['t_lock_all.js','skip'],['h.js','skip'],['fakedb.js','skip'],['lock_v5.js','skip'],['tscheck.js','skip'],['gamehub-deploy.html','skip'],['staff-only/gamehub-deploy.html','skip'],['random.js','skip'],['data.json','skip'],['package.json','skip'],['notes.txt','skip'],['robots.txt','ok'],['status.html','ok'],['changelog.html','ok']])
   ok(`${p} → ${k}`,c(p)===k,c(p));
 console.log('CHANGE DETECTION MATCHES REAL GIT');
 const tmp='/tmp/gtest';fs.mkdirSync(tmp,{recursive:true});
 for(const [n,buf] of [['a.txt',B('hello\n')],['empty',B('')],['bin',PNG],['unicode.html',B('<p>café ☕ 🎮</p>')],['big',crypto.randomBytes(300000)]]){fs.writeFileSync(tmp+'/'+n,buf);const real=cp.execSync('git hash-object '+tmp+'/'+n).toString().trim();ok(`file "${n}" (${buf.length} bytes): tool fingerprint = git's`,(await D.gitSha(new t.w.Uint8Array(buf)))===real);}
 console.log('READING A DOWNLOAD');
 const z=new JSZip();z.file('outputs/index.html','x');z.file('outputs/archive/index.html','y');z.file('outputs/.github/workflows/n.yml','z');z.file('__MACOSX/._x','junk');z.file('outputs/.DS_Store','junk');
 const zb=new t.w.Uint8Array(await z.generateAsync({type:'uint8array'}));let list=await D.readZip(zb);list=D.stripRoot(list);
 ok('a wrapping folder ("outputs/") is removed',list.map(f=>f.path).sort().join()==='.github/workflows/n.yml,archive/index.html,index.html',list.map(f=>f.path));
 const z2=new JSZip();z2.file('index.html','a');z2.file('archive/index.html','b');list=D.stripRoot(await D.readZip(new t.w.Uint8Array(await z2.generateAsync({type:'uint8array'}))));
 ok('a flat download is left alone',list.map(f=>f.path).sort().join()==='archive/index.html,index.html');
 console.log('ANALYSIS + ONE-CLICK DEPLOY');
 const S=server({files:OLD});t=mk(S);await sleep(80);const D2=t.w.__DEPLOY;
 const z3=new JSZip();
 z3.file('outputs/index.html','<h1>NEW home</h1>');z3.file('outputs/snake.html','<h1>snake</h1>');z3.file('outputs/simon.html','<h1>simon</h1>');z3.file('outputs/logo.png',PNG);
 z3.file('outputs/lock.json','{"locked":false,"school_hours_lock":false,"message":"m"}');z3.file('outputs/archive/pong.html','SHOULD NOT UPLOAD');z3.file('outputs/archive/index.html','<meta http-equiv="refresh" content="0;url=../index.html">');
 z3.file('outputs/google9be2bae2c0a345cd.html','HACKED');z3.file('outputs/supabase_setup.sql','sql');z3.file('outputs/staffadmin.ts','ts');z3.file('outputs/_dev/h.js','dev');z3.file('outputs/staff-only/x.docx','doc');
 const files=D2.stripRoot(await D2.readZip(new t.w.Uint8Array(await z3.generateAsync({type:'uint8array'}))));
 await D2.handleFiles(files);const rows=D2.state.rows,by=p=>rows.find(r=>r.path===p)||{};
 ok('index.html → CHANGED',by('index.html').status==='changed');ok('snake.html → up to date (not re-uploaded)',by('snake.html').status==='same'&&!by('snake.html').pick);
 ok('simon.html + logo.png + archive/index.html → NEW',['simon.html','logo.png','archive/index.html'].every(p=>by(p).status==='new'));
 ok('archive/pong.html + google file → PROTECTED (never uploaded)',by('archive/pong.html').status==='protected'&&by('google9be2bae2c0a345cd.html').status==='protected');
 ok('SQL, .ts, _dev, .docx → left alone',['supabase_setup.sql','staffadmin.ts','_dev/h.js','staff-only/x.docx'].every(p=>by(p).status==='skip'));
 ok('lock.json whose LIVE copy still has passwords → auto-ticked + flagged',by('lock.json').risky===true&&by('lock.json').pick===true);
 const picked=rows.filter(r=>r.pick).map(r=>r.path).sort();ok('exactly the right files are ticked',picked.join()==='archive/index.html,index.html,lock.json,logo.png,simon.html',picked);
 ok('page shows the summary and a table',/to upload/.test(t.d.getElementById('summary').textContent)&&t.d.querySelectorAll('#list input[type=checkbox]').length===5);
 const before=S.cur(),beforeCommits=Object.keys(S.commits).length;
 t.d.getElementById('deployBtn').click();await sleep(400);
 const after=S.cur();
 ok('ONE new commit was made',Object.keys(S.commits).length===beforeCommits+1&&S.commits[S.head].parents[0]==='c0',S.commits);
 ok('new + changed files are on GitHub with exact contents (PNG bytes identical)',after.get('index.html').toString()==='<h1>NEW home</h1>'&&after.get('simon.html').toString()==='<h1>simon</h1>'&&Buffer.compare(after.get('logo.png'),PNG)===0&&after.get('archive/index.html').toString().includes('refresh'));
 ok('your classic Pong is byte-for-byte unchanged',after.get('archive/pong.html').toString()==='OLD PONG (never touch)');
 ok('Google verification file untouched',after.get('google9be2bae2c0a345cd.html').toString().startsWith('google-site-verification'));
 ok('snake.html and the logo are untouched',after.get('snake.html')===before.get('snake.html')&&Buffer.compare(after.get('Game Hub Main Logo.png'),before.get('Game Hub Main Logo.png'))===0);
 ok('live lock.json no longer contains passwords',!/password/i.test(after.get('lock.json').toString())&&after.get('lock.json').toString().includes('school_hours_lock'));
 ok('nothing was deleted',[...before.keys()].every(k=>after.has(k)));
 ok('SQL / TypeScript / dev files never reached GitHub',![...after.keys()].some(k=>/\.ts$|\.sql$|^_dev|^staff-only/.test(k)));
 ok('success message with commit link + status page link',/Deployed 5 file/.test(t.d.getElementById('deployMsg').textContent)&&t.d.getElementById('deployMsg').innerHTML.includes('status.html'),t.d.getElementById('deployMsg').textContent);
 ok('files now show as up to date; deploy button disabled',D2.state.rows.filter(r=>r.status==='new'||r.status==='changed').length===0&&t.d.getElementById('deployBtn').disabled);
 await D2.handleFiles(files);ok('dropping the SAME download again → "nothing to do"',/already on GitHub/.test(t.d.getElementById('list').textContent)&&D2.state.rows.every(r=>!r.pick));
 ok('no page errors',t.errs.length===0,t.errs);
 console.log('ERRORS ARE EXPLAINED, NOT CRYPTIC');
 let S2=server({files:OLD,token:'other'});t=mk(S2);await sleep(60);await t.w.__DEPLOY.handleFiles([{path:'index.html',bytes:B('x')}]);
 ok('wrong/expired token → plain-English message',/rejected the token/.test(t.d.getElementById('dropMsg').textContent),t.d.getElementById('dropMsg').textContent);
 t=boot('/tmp/d2.html',{html,pre:w=>{w.confirm=()=>true;w.setImmediate=(f,...a)=>setTimeout(f,0,...a);w.clearImmediate=clearTimeout;}});await sleep(50);await t.w.__DEPLOY.handleFiles([{path:'index.html',bytes:B('x')}]);
 ok('no token yet → tells you to do Setup first',/Setup first/.test(t.d.getElementById('dropMsg').textContent));
 S2=server({files:OLD});t=mk(S2);await sleep(60);await t.w.__DEPLOY.handleFiles([{path:'index.html',bytes:B('NEW')}]);S2.failPatch=true;t.d.getElementById('deployBtn').click();await sleep(250);
 ok('repo changed while deploying → "Check again" advice, repo not corrupted',/changed while you were working/.test(t.d.getElementById('deployMsg').textContent)&&S2.cur().get('index.html').toString()==='<h1>old</h1>',t.d.getElementById('deployMsg').textContent);
 t.w.__DEPLOY.cfg.repo='nobody/nothing';await t.w.__DEPLOY.handleFiles([{path:'index.html',bytes:B('x')}]);ok('wrong repository name → helpful 404 message',/Not found/.test(t.d.getElementById('dropMsg').textContent));
 S2=server({files:OLD});t=mk(S2);await sleep(60);await t.w.__DEPLOY.handleFiles([{path:'index.html',bytes:B('NEW')},{path:'snake.html',bytes:B('<h1>snake</h1>')}]);
 t.d.querySelector('#list input[type=checkbox]').click();ok('un-ticking a file removes it from the deploy',t.d.getElementById('deployBtn').textContent.includes('0 FILES')&&t.d.getElementById('deployBtn').disabled);
 t.w.confirm=()=>false;t.d.querySelector('#list input[type=checkbox]').click();t.d.getElementById('deployBtn').click();await sleep(150);ok('answering "Cancel" in the confirm box uploads nothing',Object.keys(S2.commits).length===1);

 console.log('"UPLOAD ANYWAY" OVERRIDE');
 {const S3=server({files:OLD});t=mk(S3);await sleep(60);const D3=t.w.__DEPLOY;
  await D3.handleFiles([{path:'t_extra.js',bytes:B('console.log(1)')},{path:'index.html',bytes:B('NEW')},{path:'supabase_setup.sql',bytes:B('sql')}]);
  ok('a blocked file is listed under "not uploaded" with a tick-box',D3.state.rows.find(r=>r.path==='t_extra.js').status==='skip'&&t.d.querySelectorAll('#skipped input[data-s]').length===2);
  ok('blocked files are NOT ticked by default',D3.state.rows.filter(r=>r.pick).map(r=>r.path).join()==='index.html');
  const cb=[...t.d.querySelectorAll('#skipped input[data-s]')].find(x=>D3.state.rows[+x.getAttribute('data-s')].path==='t_extra.js');cb.click();
  ok('ticking "upload anyway" adds exactly that file to the deploy',D3.state.rows.filter(r=>r.pick).map(r=>r.path).sort().join()==='index.html,t_extra.js'&&/2 FILES/.test(t.d.getElementById('deployBtn').textContent));
  t.d.getElementById('deployBtn').click();await sleep(400);
  ok('…and it is uploaded; the unticked SQL file is not',S3.cur().has('t_extra.js')&&!S3.cur().has('supabase_setup.sql'));
  const S4=server({files:OLD});t=mk(S4);await sleep(60);await t.w.__DEPLOY.handleFiles([{path:'archive/pong.html',bytes:B('HACK')}]);
  ok('PROTECTED files get no "upload anyway" option at all',t.d.querySelectorAll('#skipped input[data-s]').length===0);}
 console.log(`\n`);done();
})();
