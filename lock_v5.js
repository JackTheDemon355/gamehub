(function(){
  // GAME HUB LOCK v5 — settings come from lock.json; PASSWORDS ARE CHECKED ON THE SERVER (nothing secret is in the site)
  var FN='https://rxdkdylcfspmiljicwdd.supabase.co/functions/v1/lock-check';
  var KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ4ZGtkeWxjZnNwbWlsamljd2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAzNjQxMDAsImV4cCI6MjEwNTk0MDEwMH0.ifhyyUye28DlGEOcScRDz5lpFW_1soXjzPaS1PrMxmU';
  function isSchoolHours(){var n=new Date(),a=new Date(n.getTime()+28800000),d=a.getUTCDay();if(d===0||d===6)return false;var m=a.getUTCHours()*60+a.getUTCMinutes();return m>=495&&m<915;}
  function unlocked(){try{return sessionStorage.getItem('gh_lock_ok')==='1';}catch(e){return false;}}
  function check(){
    if(unlocked())return;
    fetch('lock.json?nc='+Date.now()).then(function(r){return r.json();}).then(function(d){
      d=d||{};
      if(d.locked===true||(d.school_hours_lock===true&&isSchoolHours()))showLock(d.message||'Locked.');
    }).catch(function(){});
  }
  function verify(pw){
    return fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+KEY},body:JSON.stringify({password:pw})})
      .then(function(r){return r.json().catch(function(){return {};});})
      .then(function(j){return {ok:j.ok===true,err:j.error||'incorrect'};})
      .catch(function(){return {ok:false,err:'network'};});
  }
  function showLock(msg){
    var el=document.createElement('div');
    el.style.cssText='position:fixed;inset:0;background:#03030c;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Consolas,monospace;color:#00fff2;text-align:center;gap:14px;padding:24px;';
    el.innerHTML='<div style="font-size:clamp(26px,6vw,46px);color:#ff003c;letter-spacing:6px;font-weight:bold;text-shadow:0 0 16px #ff003c">LOCKED 🔒</div><div id="lkMsg" style="font-size:13px;color:#888;max-width:460px;line-height:1.7"></div><div style="font-size:11px;color:#334">Hold SHIFT + any key · or tap 3×</div>';
    el.querySelector('#lkMsg').textContent=msg;
    document.body.appendChild(el);document.body.style.overflow='hidden';
    var sh=false;
    function kd(e){if(e.key==='Shift'){sh=true;return;}if(sh){document.removeEventListener('keydown',kd);ask(el);}}
    document.addEventListener('keydown',kd);
    document.addEventListener('keyup',function(e){if(e.key==='Shift')sh=false;});
    var t=0,tc=0;
    el.addEventListener('click',function(){var n=Date.now();if(n-t>700)tc=0;t=n;if(++tc>=3){tc=0;ask(el);}});
  }
  function ask(el){
    el.innerHTML='<div style="font-size:clamp(22px,5vw,34px);color:#ffe600;letter-spacing:6px;font-weight:bold">PASSWORD 🔑</div><input id="lpi" type="password" autocomplete="off" spellcheck="false" style="background:rgba(0,0,0,.65);border:2px solid rgba(0,255,242,.4);color:#fff;padding:13px 20px;font-family:Consolas,monospace;font-size:20px;letter-spacing:6px;border-radius:6px;outline:none;width:280px;max-width:90vw;text-align:center;" placeholder="••••••••"><button id="lpb" style="background:transparent;color:#00fff2;border:2px solid #00fff2;padding:11px 28px;font-family:Consolas,monospace;font-size:14px;letter-spacing:3px;border-radius:4px;cursor:pointer;margin-top:4px;">▶ UNLOCK</button><div id="lpe" style="color:#ff003c;font-size:12px;min-height:18px;"></div>';
    var i=el.querySelector('#lpi'),b=el.querySelector('#lpb'),e=el.querySelector('#lpe'),busy=false;i.focus();
    function go(){
      if(busy||!i.value.trim())return;busy=true;e.style.color='#00fff2';e.textContent='Checking…';
      verify(i.value).then(function(r){
        busy=false;
        if(r.ok){try{sessionStorage.setItem('gh_lock_ok','1');}catch(x){}el.remove();document.body.style.overflow='';return;}
        e.style.color='#ff003c';
        e.textContent=r.err==='network'?'Cannot reach the unlock server — try again':r.err==='locked'?'Too many tries — wait 10 minutes':r.err==='no_passwords'?'No passwords have been set yet (staff must add one)':'Incorrect';
        i.value='';i.focus();setTimeout(function(){e.textContent='';},3500);
      });
    }
    b.addEventListener('click',go);
    i.addEventListener('keydown',function(ev){if(ev.key==='Enter')go();});
  }
  check();
})();