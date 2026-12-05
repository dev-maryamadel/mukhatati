"use strict";
const PlannerStore = (() => {
  const localKey = 'mukhatati.records.v1';
  const linkKey = 'mukhatati.link.v1';
  const endpoint = 'https://mukhatati-sync.sale-7960.chatgpt.site/v1/planner';
  const enc = new TextEncoder();
  const bytes64 = bytes => btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
  const from64 = str => Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
  let records = JSON.parse(localStorage.getItem(localKey) || '{}');
  let secret = localStorage.getItem(linkKey) || '';
  let busy = false, pending = false;
  function merge(a,b) {
    const out = {...a};
    for (const [id,record] of Object.entries(b)) {
      if (!out[id] || record.stamp > out[id].stamp) out[id] = record;
    }
    return out;
  }
  function persist() {
    records = merge(records,JSON.parse(localStorage.getItem(localKey)||'{}'));
    localStorage.setItem(localKey,JSON.stringify(records));
    window.dispatchEvent(new Event('plannerchange'));
  }
  function set(record) {
    const old = records[record.id];
    const time = Math.max(Date.now(),(Number(old?.stamp?.slice(0,13))||0)+1);
    records[record.id] = {...record,stamp:time+'-'+crypto.randomUUID()};
    persist();
    sync();
  }
  const status = msg => { document.querySelector('#sync-status').textContent = msg; };
  async function credentials(code) {
    const bytes = Uint8Array.from(code.match(/../g),s=>parseInt(s,16));
    const key = await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('access:'+code)));
    return {key,token:Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')};
  }
  async function read(key,token) {
    const response = await fetch(endpoint,{headers:{'X-Planner-Key':token},cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(response.status===404) return {missing:true,rows:{},version:''};
    if(!response.ok) throw Error('read');
    const packet = await response.json();
    const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(packet.iv)},key,from64(packet.cipher));
    return {rows:JSON.parse(new TextDecoder().decode(plain)),version:response.headers.get('X-Planner-Version')};
  }
  async function sync() {
    if(!secret) {status('مزامنة الأجهزة');return;}
    if(busy){pending=true;return;}
    busy=true;status('جارٍ التزامن…');
    try {
      const code=secret;
      const {key,token}=await credentials(code);
      for(let attempt=0;attempt<4;attempt++){
        const remote=await read(key,token);
        if(secret!==code)return;
        records=merge(records,remote.rows);persist();
        const newer=Object.keys(records).some(id=>records[id].stamp!==remote.rows[id]?.stamp);
        if (!newer && !remote.missing) {status('تمّت المزامنة ✓');return;}
        const iv=crypto.getRandomValues(new Uint8Array(12));
        const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(records)));
        if(secret!==code)return;
        const response=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json','X-Planner-Key':token,'X-Planner-Version':remote.version||''},body:JSON.stringify({iv:bytes64(iv),cipher:bytes64(new Uint8Array(cipher))}),signal:AbortSignal.timeout(20000)});
        if(response.status===412)continue;
        if(!response.ok)throw Error('save');
        status('تمّت المزامنة ✓');return;
      }
      throw Error('conflict');
    } catch {status('محفوظ هنا · بانتظار المزامنة');}
    finally {busy=false;if(pending){pending=false;setTimeout(sync,100);}}
  }
  async function connect(code,existing) {
    if(!/^[0-9a-f]{64}$/.test(code))throw Error('تحققي من رمز المخطط.');
    if(existing){
      const {key,token}=await credentials(code);
      const remote=await read(key,token);
      if(remote.missing)throw Error('لم يُعثر على هذا المخطط. تأكدي من اكتمال المزامنة على الجهاز الأول.');
      records=merge(records,remote.rows);
    }
    secret=code;localStorage.setItem(linkKey,code);persist();await sync();
  }
  window.addEventListener('online',sync);
  window.addEventListener('focus',()=>{if(!busy)sync();});
  window.addEventListener('storage',event=>{if(event.key===localKey){records=merge(records,JSON.parse(event.newValue||'{}'));window.dispatchEvent(new Event('plannerchange'));}});
  setInterval(()=>{if(!document.hidden&&!busy)sync();},30000);
  return {list:()=>Object.values(records).filter(r=>!r.deleted),set,sync,connect,code:()=>secret,
    generate:()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')};
})();
