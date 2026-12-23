module.exports=function makeDB(){
  const names=['profiles','pending_pro','game_saves','subscribers','announced_games','site_settings','help_codes','webhook_log','analytics_events','staff_audit','staff_login_attempts','lock_passwords'];
  const T={};names.forEach(n=>T[n]=[]);
  const KEY={profiles:'id',pending_pro:'email',subscribers:'email',announced_games:'slug',site_settings:'key',help_codes:'code'};
  const authUsers=[];let seq=1;const fail={};const rpcs={};const authLog=[];
  function from(t){
    const st={mode:'select',f:[],opts:null,patch:null,rows:null,oc:null,order:null,limit:null,single:false,sel:false};
    const q={
      select(c,o){if(st.mode==='select'){st.opts=o||null;st.cols=c;}else st.sel=true;return q},insert(r){st.mode='insert';st.rows=[].concat(r);return q},
      upsert(r,o){st.mode='upsert';st.rows=[].concat(r);st.oc=o&&o.onConflict;return q},update(p){st.mode='update';st.patch=p;return q},delete(){st.mode='delete';return q},
      eq(c,v){st.f.push(r=>r[c]===v);return q},neq(c,v){st.f.push(r=>r[c]!==v);return q},is(c,v){st.f.push(r=>(r[c]===undefined?null:r[c])===v);return q},
      lt(c,v){st.f.push(r=>r[c]<v);return q},gt(c,v){st.f.push(r=>r[c]>v);return q},gte(c,v){st.f.push(r=>r[c]>=v);return q},in(c,v){st.f.push(r=>v.includes(r[c]));return q},
      ilike(c,v){const re=new RegExp('^'+String(v).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*')+'$','i');st.f.push(r=>re.test(String(r[c]||'')));return q},
      order(c,o){st.order=[c,(o&&o.ascending)===false?-1:1];return q},limit(n){st.limit=n;return q},maybeSingle(){st.single=true;return q},single(){st.single=true;st.must=true;return q},
      then(res,rej){return Promise.resolve(exec()).then(res,rej)}};
    const match=r=>st.f.every(fn=>fn(r));
    const defaults=r=>{const o={...r};if(t==='subscribers'){if(!o.token)o.token=require('crypto').randomUUID();if(!o.created_at)o.created_at=new Date().toISOString();}
      if(!KEY[t]&&o.id===undefined&&t!=='game_saves')o.id=seq++;if(t==='game_saves'&&o.id===undefined)o.id=seq++;
      if(['webhook_log','analytics_events','staff_audit','staff_login_attempts','lock_passwords'].includes(t)&&!o.ts&&t!=='lock_passwords')o.ts=new Date().toISOString();if(t==='lock_passwords'&&!o.created_at)o.created_at=new Date().toISOString();return o;};
    function exec(){
      if(fail[t])return{data:null,error:{message:fail[t]},count:null};const rows=T[t];
      if(st.mode==='select'){let r=rows.filter(match);if(st.order)r.sort((a,b)=>(a[st.order[0]]>b[st.order[0]]?1:-1)*st.order[1]);if(st.limit)r=r.slice(0,st.limit);
        if(st.opts&&st.opts.head)return{count:r.length,data:null,error:null};if(st.cols&&st.cols!=='*'){const keys=st.cols.split(',').map(s=>s.trim());r=r.map(x=>{const o={};keys.forEach(k=>{if(k in x)o[k]=x[k];});return o;});}return{data:st.single?(r[0]||null):r,error:(st.must&&!r[0])?{message:'no rows'}:null,count:r.length};}
      if(st.mode==='insert'){for(const r of st.rows){const o=defaults(r);if(t==='webhook_log'&&o.ok&&o.event_id&&rows.some(x=>x.ok&&x.event_id===o.event_id))return{data:null,error:{message:'duplicate key',code:'23505'}};
        const k=KEY[t];if(k&&rows.some(x=>x[k]===o[k]))return{data:null,error:{message:'duplicate key',code:'23505'}};rows.push(o);}return{data:null,error:null};}
      if(st.mode==='upsert'){const ks=(st.oc||KEY[t]||'id').split(',').map(s=>s.trim());st.rows.forEach(r=>{const ex=rows.find(x=>ks.every(k=>x[k]===r[k]));if(ex)Object.assign(ex,r);else rows.push(defaults(r))});return{data:null,error:null};}
      if(st.mode==='update'){const m=rows.filter(match);m.forEach(r=>Object.assign(r,st.patch));return{data:st.sel?m.map(x=>({...x})):null,error:null};}
      if(st.mode==='delete'){T[t]=rows.filter(r=>!match(r));return{data:null,error:null};}}
    return q;}
  const admin={listUsers:async()=>({data:{users:authUsers},error:null}),
    getUserById:async id=>{const u=authUsers.find(x=>x.id===id);return u?{data:{user:u},error:null}:{data:{user:null},error:{message:'User not found'}}},
    updateUserById:async(id,patch)=>{authLog.push({op:'update',id,patch:{...patch,password:patch.password?'<hidden>':undefined}});const u=authUsers.find(x=>x.id===id);if(!u)return{data:null,error:{message:'User not found'}};
      if(patch.email)u.email=patch.email;if(patch.password)u._pw=patch.password;if(patch.ban_duration!==undefined)u.banned_until=patch.ban_duration==='none'?null:'2999-01-01';return{data:{user:u},error:null}},
    deleteUser:async id=>{const i=authUsers.findIndex(x=>x.id===id);if(i<0)return{data:null,error:{message:'User not found'}};authUsers.splice(i,1);T.profiles=T.profiles.filter(p=>p.id!==id);T.game_saves=T.game_saves.filter(s=>s.user_id!==id);return{data:{},error:null}}};
  return{T,client:{from,rpc:async(fn,a)=>rpcs[fn]?{data:await rpcs[fn](a),error:null}:{data:null,error:{message:'function '+fn+' not found'}},auth:{admin,getUser:async jwt=>{const u=authUsers.find(x=>x._jwt===jwt);return u?{data:{user:u},error:null}:{data:{user:null},error:{message:'invalid JWT'}}}}},authUsers,fail,rpcs,authLog};
};
