const fs=require('fs'),path=require('path'),{boot,sleep,ok,done}=require('./h');
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},170000);
const O='/mnt/user-data/outputs/';const V=JSON.parse(fs.readFileSync(O+'version.json','utf8'));const pages=V.pages;
const read=f=>fs.readFileSync(O+f,'utf8');
(async()=>{
 console.log('EVERY PAGE LOADS CLEANLY ('+pages.length+' pages, build '+V.build+')');
 const problems={errors:[],leak:[],mobile:[],stamp:[],fav:[],sitewide:[]};
 const MOBILE=/ghMobile|GHMobile|ghDpad|ghSettingsBtn|mobile-controls|dpad|touchstart|touchmove|touchend/i;
 for(const f of pages){
   const html=read(f);
   const t=boot(f,{fetch:async u=>{if(/site_settings|log_event|profiles|get-download/.test(u))return{ok:true,status:200,json:async()=>[],text:async()=>''};}});await sleep(f==='status.html'?50:90);
   const errs=t.errs.filter(e=>!(f==='login.html'&&/createClient/.test(e)));   /* login.html needs the Supabase library from the internet (not available in this offline test) */
   if(errs.length)problems.errors.push(f+': '+errs[0].slice(0,110));
   const clone=t.d.body.cloneNode(true);clone.querySelectorAll('script,style,noscript').forEach(e=>e.remove());
   const visible=clone.textContent.replace(/\s+/g,' ');
   if(/\bfunction\s*\(|=>\s*[{(a-z]|\bconst\s+\w+\s*=|\bvar\s+\w+\s*=|\blet\s+\w+\s*=|document\.getElementById|addEventListener/.test(visible))problems.leak.push(f+': …'+(visible.match(/.{20}(function\s*\(|=>|const |var |getElementById|addEventListener).{20}/)||[''])[0]);
   if(f!=='staff.html'&&/\s\+\s*$|^\s*\+\s/.test(visible.trim().slice(0,3)))problems.leak.push(f+': starts with "+"');
   if(MOBILE.test(html)&&!/^(index|status|staff|login|pro|contact|changelog|unsubscribe)\.html$/.test(f))problems.mobile.push(f+': '+(html.match(MOBILE)||[])[0]);
   const m=/<meta name="gh-build" content="([^"]+)">/.exec(html);if(!m||m[1]!==V.build)problems.stamp.push(f);
   if((html.match(/<link rel="(?:shortcut )?icon"/g)||[]).length!==3)problems.fav.push(f);
   const needs=!/^(staff|status)\.html$/.test(f);if(needs&&!html.includes('src="sitewide.js"'))problems.sitewide.push(f);if(!needs&&html.includes('src="sitewide.js"'))problems.sitewide.push(f+' (should NOT load it)');
 }
 ok('no JavaScript errors on any page',problems.errors.length===0,problems.errors);
 ok('no raw code leaked onto any page as visible text (this was the old "+" / stray-text bug)',problems.leak.length===0,problems.leak);
 ok('no leftover mobile-control code in any game',problems.mobile.length===0,problems.mobile);
 ok('every page carries the newest version tag',problems.stamp.length===0,problems.stamp);
 ok('every page has the 3 standard favicon links',problems.fav.length===0,problems.fav);
 ok('sitewide.js is on every page that should have it (and not on staff/status)',problems.sitewide.length===0,problems.sitewide);
 console.log('LINKS');
 const missing=[];for(const f of pages){const html=read(f);for(const m of html.matchAll(/\s(?:href|src)="([^"#?]+)(?:[?#][^"]*)?"/g)){const u=m[1];if(/['+]/.test(u))continue;if(/^(https?:|mailto:|data:|javascript:|\/\/)/.test(u))continue;const target=u.startsWith('archive/')||u.startsWith('../')?u.replace(/^\.\.\//,''):u;if(!fs.existsSync(O+target)&&!/^(Game Hub Main Logo\.png|google9be2bae2c0a345cd\.html|archive\/pong\.html)$/.test(target))missing.push(f+' → '+u);}}
 ok('every local link / script / image points at a file that exists',missing.length===0,missing);
 const g=JSON.parse(read('games.json'));ok('games.json matches the hub',g.length===28&&g.every(x=>fs.existsSync(O+x.file)));
 ok('version.json lists every page',pages.length===fs.readdirSync(O).filter(x=>x.endsWith('.html')&&!/^(platformer|zombie|galaxia-shooter)\.html$/.test(x)).length);
 console.log('SECRETS SCAN (everything that goes to GitHub)');
 const pub=[...pages,'sitewide.js','auth.js','games.json','version.json','lock.json','README.md','.github/workflows/newsletter.yml','archive/index.html'].filter(f=>fs.existsSync(O+f));
 const found=[];const jwtRole=s=>{try{return JSON.parse(Buffer.from(s.split('.')[1],'base64').toString()).role}catch(_){return null}};
 for(const f of pub){const s=read(f);
   for(const m of s.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)){if(jwtRole(m[0])!=='anon')found.push(f+': a non-anon JWT ('+jwtRole(m[0])+')');}
   const pats=[[/sk_(live|test)_[A-Za-z0-9]{10,}/,'Stripe secret key'],[/whsec_[A-Za-z0-9]{10,}/,'Stripe webhook secret'],[/xkeysib-[A-Za-z0-9-]{10,}/,'Brevo key'],[/gamehub234|oscarmccumstie|user13579/i,'old lock password'],[/@JackTheDemon355\b(?!\/)/,'old staff password'],[/jvanwijk/i,'old personal email'],[/download\.dskfr\.com|dskfr\.com\/[0-9a-f-]{20,}/i,'Pro download link'],[/password_hashes/,'password hashes'],[/service_role\s*[:=]\s*['"]?ey/i,'service key'],[/STAFF_PASSWORD\s*[:=]\s*['"][^'"]+/,'staff password value']];
   for(const [re,name] of pats)if(re.test(s))found.push(f+': '+name);}
 ok('no keys, passwords, hashes or download links in anything uploaded to GitHub ('+pub.length+' files scanned)',found.length===0,found);
 console.log('');done();
})();
