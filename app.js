{
const API=(window.EWE_CONFIG&&window.EWE_CONFIG.API_URL)||'';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KINDS={lift:['Lift','strength training'],pose:['Pose','yoga and breath'],book:['Book','private sessions'],host:['Host','gatherings'],love:['Love','community'],make:['Make','creative workshops']};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const ss={get(k){try{return sessionStorage.getItem(k)||''}catch(e){return''}},set(k,v){try{v?sessionStorage.setItem(k,v):sessionStorage.removeItem(k)}catch(e){}}};
let feedback=[],lists=[],signups=[],mine=ls.get('eweMine',[]),me=ls.get('eweMe',{}),key=ss.get('eweKey'),admin=false,preview=false,openForm=null,editing=null,armed=null,busy=false,loaded=false;
const owner=()=>admin&&!preview;
const status=t=>{$('#status').textContent=t||''};

async function api(method,body){
  if(!API||/PASTE/.test(API))throw new Error('setup');
  const r=method==='GET'?await fetch(API+'?'+new URLSearchParams(body)):await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)});
  const j=await r.json();if(!j.ok)throw new Error(j.error||'error');return j;
}
async function load(){
  try{
    const j=admin?await api('GET',{action:'admin',key}):await api('GET',{action:'public'});
    lists=j.lists||[];signups=j.signups||[];feedback=j.feedback||[];loaded=true;fbTopics();renderFeedback();
    const ids=new Set(signups.map(s=>s.id));mine=mine.filter(m=>ids.has(m.id));ls.set('eweMine',mine);
    status('');render();
  }catch(e){
    if(String(e.message)==='setup')status('This page is almost ready: the sign-up sheet has not been connected yet.');
    else if(String(e.message)==='passcode'){admin=false;key='';ss.set('eweKey','');status('That passcode did not work.');showAdmin();load()}
    else status('The sign-up sheet could not load. Check your connection and refresh.');
    console.error(e);
  }
}
const people=lid=>signups.filter(s=>s.listId===lid).sort((a,b)=>a.at-b.at);
const myEntry=lid=>mine.find(m=>m.listId===lid);
// A list whose Where names several places, like "Eden Fitness, Tantara or Glow", lets people pick one
const choices=l=>{const w=String(l.where||'');if(!/\s+or\s+/i.test(w))return[];return w.split(/\s+or\s+/i).flatMap(x=>x.split(/\s*,\s*/)).map(x=>x.trim()).filter(Boolean)};

function joinForm(lid,full,forAdmin){
  const c=forAdmin?{}:me,ch=choices(lists.find(x=>x.id===lid)||{});
  return `<form class="join" data-${forAdmin?'addname':'join'}="${esc(lid)}">
    <div class="two"><label>First name<input name="first" required maxlength="40" autocomplete="${forAdmin?'off':'given-name'}" value="${esc(c.first)}"></label>
    <label>Last name<input name="last" required maxlength="40" autocomplete="${forAdmin?'off':'family-name'}" value="${esc(c.last)}"></label></div>
    <label>Email<input name="email" type="email" ${forAdmin?'':'required'} maxlength="80" autocomplete="${forAdmin?'off':'email'}" value="${esc(c.email)}"></label>
    <label>Phone<input name="phone" type="tel" ${forAdmin?'':'required'} maxlength="25" autocomplete="${forAdmin?'off':'tel'}" value="${esc(c.phone)}"></label>
    ${ch.length?`<label>Where would you like to train?<select name="location" ${forAdmin?'':'required'}><option value="">Choose a location</option>${ch.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>`:''}
    <label class="chk"><input type="checkbox" name="deposit"> ${forAdmin?'Deposit paid':"I've paid my deposit"}</label>
    <label class="chk"><input type="checkbox" name="texts"> ${forAdmin?'OK to text updates':'Text me updates about this list'}</label>
    <label>${forAdmin?'Note (optional)':'Anything Erica should know? (optional)'}<input name="note" maxlength="120"></label>
    ${forAdmin?'':'<p class="fine">Only Erica sees your name, email and phone. Everyone else sees your initials.</p>'}
    <div class="row"><button class="btn" type="submit">${forAdmin?'Add to list':full?'Join the waitlist':'Add my name'}</button><button class="btn ghost" type="button" data-cancel>Cancel</button></div></form>`;
}

function render(){
  const box=$('#lists');if(!loaded)return;
  const shown=lists.filter(l=>owner()||l.open).sort((a,b)=>(a.order||0)-(b.order||0)||String(a.title).localeCompare(b.title));
  if(!shown.length){box.innerHTML=`<p class="empty">${owner()?'No lists yet. Post your first one below.':'No lists are open right now. Check back soon, or message Erica.'}</p>`;return}
  box.innerHTML=shown.map(l=>{
    const k=KINDS[l.kind]?l.kind:'pose',[lab,sub]=KINDS[k];
    const ps=people(l.id),spots=+l.spots||0,n=ps.length,inC=spots?Math.min(n,spots):n,wait=spots?Math.max(0,n-spots):0;
    const my=myEntry(l.id),meta=[l.when,l.where].filter(Boolean).map(esc).join(' · ');
    const wl=i=>spots&&i>=spots?` <small>· waitlist ${i-spots+1}</small>`:'';
    let names;
    if(!n)names=`<p class="empty">No names yet. Be the first.</p>`;
    else if(owner())names=`<ol class="roster">${ps.map((p,i)=>`<li class="${spots&&i>=spots?'wait':''}">
        <span class="who"><b>${i+1}. ${esc([p.first,p.last].join(' '))}</b>${wl(i)}
        <small>${esc(p.email||'')}${p.email&&p.phone?' · ':''}${esc(p.phone||'')}</small>${p.location?`<small class="loc">Location: ${esc(p.location)}</small>`:''}${p.note?`<small class="nt">“${esc(p.note)}”</small>`:''}
        <small class="tx">${p.textOk&&p.phone?`OK to text · <a href="${esc(smsLink(p,l))}">Text ${esc(p.first)}</a>`:'No texts'}</small></span>
        <label class="chk dep"><input type="checkbox" data-dep="${esc(p.id)}" ${p.deposit?'checked':''}> Deposit paid</label>
        <button class="x" data-rm="${esc(p.id)}" aria-label="Remove ${esc(p.first)}">×</button></li>`).join('')}</ol>`;
    else names=`<ol class="names">${ps.map((p,i)=>{const own=mine.some(m=>m.id===p.id);return `<li class="${own?'me ':''}${spots&&i>=spots?'wait':''}"><span class="n">${own?'You · ':''}${esc(p.initials)}${wl(i)}</span></li>`}).join('')}</ol>`;
    const full=spots&&n>=spots;let act='';
    if(!l.open)act=`<span class="closed">This list is closed.</span>`;
    else if(my&&!owner())act=`<span class="ok">✓ You're on this list</span><button class="btn ghost sm" data-leave="${esc(my.id)}">Take my name off</button>`;
    else if(openForm===l.id&&!owner())act=joinForm(l.id,full,false);
    else if(!owner())act=`<button class="btn" data-open="${esc(l.id)}">${full?'Join the waitlist':'Put my name down'}</button>`;
    const nd=ps.filter(p=>p.deposit).length,deps=owner()&&n?` · ${nd} deposit${nd===1?'':'s'}`:'';
    const tools=owner()?`<div class="row"><button class="btn ghost sm" data-add="${esc(l.id)}">Add a person</button><button class="btn ghost sm" data-copy="${esc(l.id)}">Copy list</button><button class="btn ghost sm" data-edit="${esc(l.id)}">Edit</button><button class="btn ghost sm" data-toggle="${esc(l.id)}">${l.open?'Close':'Reopen'}</button><button class="btn ghost sm" data-del="${esc(l.id)}">${armed===l.id?'Tap again to delete':'Delete'}</button></div>`:'';
    return `<article class="card k-${k}">
      <div class="top"><span class="badge ic ic-${k}" role="img" aria-label="${lab}"></span><div><p class="eyebrow">${lab} · ${sub}</p><h3>${esc(l.title||'Untitled')}</h3>${meta?`<p class="meta">${meta}</p>`:''}</div></div>
      <div class="body">${l.blurb?`<p class="blurb">${esc(l.blurb)}</p>`:''}
        <div class="count"><span><b>${inC}</b>${spots?`of ${spots} spots taken`:(n===1?'name':'names')}${deps}</span>${wait?`<span>${wait} waiting</span>`:''}</div>
        ${spots?`<div class="meter"><i style="width:${Math.round(inC/spots*100)}%"></i></div>`:''}
        ${names}${act?`<div class="act">${act}</div>`:''}${tools}</div></article>`;
  }).join('');
  const f=box.querySelector('form.join input[name=first]');if(f&&!f.value)f.focus();
}

async function act(fn,msg){if(busy)return;busy=true;document.body.classList.add('busy');try{await fn();await load()}catch(e){status(e.message&&e.message.length<120&&e.message!=='passcode'?e.message:(msg||'That did not save. Please try again.'));console.error(e)}finally{busy=false;document.body.classList.remove('busy')}}
const readForm=f=>({first:f.first.value.trim(),last:f.last.value.trim(),email:f.email.value.trim(),phone:f.phone.value.trim(),deposit:f.deposit.checked,texts:f.texts.checked,location:f.location?f.location.value:'',note:f.note.value.trim()});
const smsLink=(p,l)=>{const n=String(p.phone||'').replace(/[^\d+]/g,'');return 'sms:'+n+'?&body='+encodeURIComponent(`Hi ${p.first}, it's Erica from Exhale with Erica! Quick update about ${l.title}: `)};

$('#lists').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.open){openForm=d.open;render()}
  else if('cancel' in d){openForm=null;const a=b.closest('[data-addname]');if(a)a.remove();else render()}
  else if(d.leave)act(async()=>{const m=mine.find(x=>x.id===d.leave);await api('POST',{action:'leave',id:m.id,token:m.token});mine=mine.filter(x=>x.id!==m.id);ls.set('eweMine',mine)});
  else if(d.rm)act(()=>api('POST',{action:'remove',key,id:d.rm}));
  else if(d.add){const card=b.closest('.card'),ex=card.querySelector('[data-addname]');if(ex){ex.remove();return}
    const w=document.createElement('div');w.innerHTML=joinForm(d.add,false,true);b.parentElement.after(w.firstElementChild);card.querySelector('[data-addname] input').focus()}
  else if(d.copy){const txt=people(d.copy).map((p,i)=>`${i+1}. ${p.first} ${p.last} | ${p.email||''} | ${p.phone||''} | Deposit: ${p.deposit?'yes':'no'} | Texts OK: ${p.textOk?'yes':'no'}${p.location?` | Location: ${p.location}`:''}${p.note?` | ${p.note}`:''}`).join('\n')||'No names yet';
    navigator.clipboard.writeText(txt).then(()=>{b.textContent='Copied';setTimeout(render,1500)},()=>status('Copy was blocked by the browser.'))}
  else if(d.edit){const l=lists.find(x=>x.id===d.edit);if(!l)return;editing=l.id;
    $('#fTitle').value=l.title||'';$('#fKind').value=KINDS[l.kind]?l.kind:'pose';$('#fWhen').value=l.when||'';$('#fWhere').value=l.where||'';$('#fSpots').value=l.spots||'';$('#fBlurb').value=l.blurb||'';
    $('#formTitle').textContent='Edit this list.';$('#fSave').textContent='Save changes';$('#fCancel').hidden=false;$('#tools').scrollIntoView({behavior:'smooth'})}
  else if(d.toggle)act(()=>api('POST',{action:'toggleList',key,id:d.toggle}));
  else if(d.del){if(armed!==d.del){armed=d.del;render();setTimeout(()=>{if(armed===d.del){armed=null;render()}},3500);return}
    armed=null;act(()=>api('POST',{action:'deleteList',key,id:d.del}))}
});
$('#lists').addEventListener('change',ev=>{const t=ev.target;if(t.dataset&&t.dataset.dep)act(()=>api('POST',{action:'deposit',key,id:t.dataset.dep,value:t.checked}))});
$('#lists').addEventListener('submit',ev=>{
  ev.preventDefault();const f=ev.target,info=readForm(f);if(!info.first||!info.last)return;
  if(f.dataset.join){const lid=f.dataset.join;act(async()=>{const r=await api('POST',{action:'join',listId:lid,...info});
      mine.push({id:r.id,token:r.token,listId:lid});ls.set('eweMine',mine);me={first:info.first,last:info.last,email:info.email,phone:info.phone};ls.set('eweMe',me);openForm=null})}
  else if(f.dataset.addname){const lid=f.dataset.addname;act(()=>api('POST',{action:'addPerson',key,listId:lid,...info}))}
});

const resetForm=()=>{editing=null;$('#listForm').reset();$('#formTitle').textContent='Open a new list.';$('#fSave').textContent='Post the list';$('#fCancel').hidden=true};
$('#fCancel').addEventListener('click',resetForm);
$('#listForm').addEventListener('submit',ev=>{ev.preventDefault();
  const list={id:editing||'',title:$('#fTitle').value.trim(),kind:$('#fKind').value,when:$('#fWhen').value.trim(),where:$('#fWhere').value.trim(),spots:$('#fSpots').value,blurb:$('#fBlurb').value.trim()};
  if(!list.title)return;act(async()=>{await api('POST',{action:'saveList',key,list});resetForm();$('#lists').scrollIntoView({behavior:'smooth'})})});

/* Anonymous feedback */
function fbTopics(){const s=$('#fbAbout'),cur=s.value,opts=['General','Erica\'s coaching','The sign-up page'].concat(lists.filter(l=>l.open).map(l=>l.title));
  s.innerHTML=opts.map(o=>`<option>${esc(o)}</option>`).join('');if(opts.includes(cur))s.value=cur}
function renderFeedback(){const box=$('#fbList');if(!box)return;
  box.innerHTML=feedback.length?feedback.map(f=>`<li><small>${esc(new Date(f.at).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))} · ${esc(f.about)}</small><p>${esc(f.text)}</p></li>`).join(''):'<li class="empty">No feedback yet.</li>'}
$('#fbForm').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,btn=f.querySelector('button'),msg=$('#fbMsg');
  const text=f.text.value.trim();if(text.length<3){msg.textContent='Please write a little more.';return}
  btn.disabled=true;msg.textContent='Sending…';
  try{await api('POST',{action:'feedback',about:f.about.value,text,website:f.website.value});f.reset();fbTopics();msg.textContent='Thank you. Your feedback was sent anonymously.'}
  catch(e){msg.textContent='That did not send. Please try again.'}finally{btn.disabled=false}});

/* Erica's login: open the page with #erica at the end of the address */
function showAdmin(){
  const on=admin;$('#fbAdmin').hidden=!owner();$('#tools').hidden=!owner();$('#asClient').hidden=!on;$('#logout').hidden=!on;$('#banner').hidden=!(on&&preview);
  $('#login').hidden=on||location.hash!=='#erica';
}
$('#loginForm').addEventListener('submit',ev=>{ev.preventDefault();key=$('#pass').value;admin=true;ss.set('eweKey',key);showAdmin();load().then(()=>{if(admin)status('')})});
$('#logout').addEventListener('click',()=>{admin=false;preview=false;key='';ss.set('eweKey','');history.replaceState(null,'',location.pathname);showAdmin();load()});
$('#asClient').addEventListener('click',()=>{preview=!preview;$('#asClient').textContent=preview?'Back to my view':'See it as a client';openForm=null;showAdmin();render()});
window.addEventListener('hashchange',showAdmin);
if(key)admin=true;
showAdmin();load();
setInterval(()=>{if(!busy&&!document.hidden&&!openForm&&!document.querySelector('[data-addname]')&&!editing)load()},60000);
}
