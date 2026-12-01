// Logica ferestrei principale. Depinde de: data.js (LOGO, PRODUSE_INITIALE, SETARI_IMPLICITE), util.js, label.js.
// Eticheta, auto-fit-ul și printarea sunt cele din Etichete-Safiya.html; aici e doar interfața (design „A + C”).
(async()=>{
const KEY='safiya-etichete-v3';
// Stocarea: în Electron vine prin preload (window.api.store); în browser rămâne localStorage.
const Store=window.api?.store??{
  load:async()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}},
  save:async d=>{localStorage.setItem(KEY,JSON.stringify(d))}
};
const defaults=()=>({
  settings:{...SETARI_IMPLICITE},
  templates:PRODUSE_INITIALE.map(p=>({id:uid(),expTxt:'Expiră la:',weight:'',extra:'Nu conține carne de porc sau derivate din carne de porc',...p,days:p.days===''?'':String(p.days)})),
  last:{}
});
// Fontul inclus trebuie încărcat înainte de primul auto-fit.
await Promise.all([400,600,700].map(w=>document.fonts.load(`${w} 10pt "Archivo Narrow"`,'ĂÂÎȘȚăâîșț ABC abc 0123').catch(()=>{})));
let db;
try{db=(await Store.load())||defaults()}catch(e){db=defaults()}
const $=id=>document.getElementById(id);

// ---------- mesaje ----------
let toastT=0;
// toast(text, {kind:'ok'|'warn'|'err', action:{label,fn}, sticky})
function toast(m,o={}){
  const t=$('toast'),a=$('toastAct');
  $('toastMsg').textContent=m;
  t.className='toast on'+(o.kind==='warn'?' warn':o.kind==='err'?' err':'');
  a.classList.toggle('hide',!o.action&&!o.sticky);
  a.textContent=o.action?o.action.label:'Închide';
  a.onclick=()=>{hideToast();o.action?.fn()};
  clearTimeout(toastT);
  if(!o.sticky)toastT=setTimeout(hideToast,o.action?6000:Math.min(8000,2500+m.length*60));
}
const hideToast=()=>{clearTimeout(toastT);$('toast').classList.remove('on')};
let modalClose=null;
// modal(titlu, html, [{label, primary, fn}]) — Escape sau clic pe fundal închid
function modal(title,body,acts=[{label:'Am înțeles',primary:true}],o={}){
  const m=$('modal');$('mTitle').textContent=title;$('mBody').innerHTML=body;
  m.querySelector('.mbox').classList.toggle('wide',!!o.wide);
  $('mActs').innerHTML='';
  for(const a of acts){const b=document.createElement('button');b.className='btn sm'+(a.primary?' primary':'');b.textContent=a.label;b.onclick=()=>{closeModal();a.fn?.()};$('mActs').appendChild(b)}
  m.classList.remove('hide');m.classList.add('hide-anim');void m.offsetWidth;m.classList.remove('hide-anim');
  modalClose=o.onClose||null;
  ($('mActs').querySelector('.primary')||$('mActs').lastChild)?.focus();
}
function closeModal(){const m=$('modal');if(m.classList.contains('hide'))return;m.classList.add('hide-anim');setTimeout(()=>{m.classList.add('hide');m.classList.remove('hide-anim')},160);const f=modalClose;modalClose=null;f?.()}
$('modal').onclick=e=>{if(e.target===$('modal'))closeModal()};
const modalOpen=()=>!$('modal').classList.contains('hide');

const save=()=>Store.save(db).catch(()=>toast('Nu s-au putut salva datele. Încearcă din nou; dacă persistă, verifică spațiul pe disc.',{kind:'err',sticky:true}));
db.templates.forEach(t=>{const m=String(t.nEn||'').match(/([\d.,]+)\s*kcal/i);if(m)t.nEn=m[1]});
if(!db.settings.footer||db.settings.footer==='Produs pentru S.C. Bastet Trading SRL')db.settings.footer='Produs pentru S.C. Bastet Trading SRL\nTel: +40 766 059 959 · Str. Popa Nan nr. 119, București';
if(db.nutV!==2){const NK=['nEn','nFat','nSat','nCarb','nSug','nProt','nSalt'];for(const t of db.templates){const p=PRODUSE_INITIALE.find(x=>x.name===t.name);if(p)NK.forEach(k=>t[k]=p[k])}db.nutV=2}
if(!db.last)db.last={};
// produsele noi din PRODUSE_NOI se adaugă o singură dată; dacă le ștergi, nu mai revin
if(!Array.isArray(db.added))db.added=[];
for(const p of PRODUSE_NOI){if(db.added.includes(p.name))continue;
  if(!db.templates.some(t=>t.name===p.name))db.templates.push({id:uid(),expTxt:'Expiră la:',weight:'',extra:'Nu conține carne de porc sau derivate din carne de porc',...p,days:p.days===''?'':String(p.days)});
  db.added.push(p.name)}
for(const c of CORECTURI){if(db.added.includes(c.id))continue;
  const t=db.templates.find(x=>x.name===c.name);if(t&&(t[c.field]===''||t[c.field]==null))t[c.field]=c.value;
  db.added.push(c.id)}
save();

// numere în română: 1 etichetă, 2 etichete, 20 de etichete
const nr=(n,one,many)=>n===1?`1 ${one}`:(n%100>=20||(n>0&&n%100===0))?`${n} de ${many}`:`${n} ${many}`;
const etich=n=>nr(n,'etichetă','etichete');
const hasDays=t=>t&&t.days!==''&&t.days!=null;
const daysTxt=t=>hasDays(t)?`${t.days} zile`:'';

function measure(t,v){
  const m=$('measure');m.innerHTML=labelHTML(t,v,db.settings);const el=m.firstElementChild;const f=fit(el,db.settings);
  const ok=!overflows(el);m.innerHTML='';return{f,ok};
}
// randează eticheta potrivită (fit) și o scalează la lățimea dată
function renderScaled(box,t,v,width){
  box.innerHTML=labelHTML(t,v,db.settings);const el=box.firstElementChild;fit(el,db.settings);
  const s=width/el.offsetWidth;el.style.transform=`scale(${s})`;el.style.transformOrigin='top left';
  box.style.width=width+'px';box.style.height=Math.round(el.offsetHeight*s)+'px';return el;
}
function preview(box,t,v){
  box.innerHTML=labelHTML(t,v,db.settings);const el=box.firstElementChild;fit(el,db.settings);
  const scale=Math.min(3,(box.clientWidth-40)/el.offsetWidth);
  el.style.transform=`scale(${scale})`;box.style.height=(el.offsetHeight*scale+40)+'px';
}

// ---------- printare ----------
function setPage(){const S=db.settings;$('pageStyle').textContent=`@page{size:${S.w}mm ${S.h}mm;margin:0}html,body{margin:0}`}
function paperHelp(){const S=db.settings;return `<ol>
  <li>Deschide <b>Start → Setări → Bluetooth și dispozitive → Imprimante și scanere</b> → <b>HPRT HD600</b> → <b>Preferințe imprimare</b> (Printing preferences).</li>
  <li>În fila <b>Page Setup</b> / <b>Stock</b> apasă <b>New…</b> și creează un stock nou: nume <b>Safiya ${S.w}x${S.h}</b>, lățime <b>${S.w} mm</b>, înălțime <b>${S.h} mm</b>.</li>
  <li>Selectează stock-ul creat, orientare <b>Portrait</b>, apoi <b>Apply / OK</b>. Verifică și tipul de media (etichete cu gap / black mark).</li>
  <li>Revino în aplicație și printează <b>eticheta de test</b> din Setări: linia continuă trebuie să cadă pe marginea etichetei.</li>
  <li>Dacă tot nu merge, folosește <b>Cu fereastră de dialog…</b> și alege acolo mărimea ${S.w} × ${S.h} mm, margini <b>Niciuna</b>, scalare <b>100%</b>.</li>
</ol>`}
function printError(r,retry){
  const acts=[{label:'Închide'}];if(retry)acts.push({label:'Încearcă din nou',primary:true,fn:retry});
  if(r.code==='no-printer')return modal('Imprimanta nu a fost găsită',`<p>${esc(r.reason)}</p><p>Mergi la <b>Setări → Imprimantă</b> și alege imprimanta HPRT. Dacă nu apare, verifică dacă e pornită și dacă driverul HPRT e instalat.</p>`,[{label:'Închide'},{label:'Deschide Setări',primary:true,fn:()=>go('set')}]);
  modal('Printarea nu a reușit',`<p>Imprimanta${r.printer?' <b>'+esc(r.printer)+'</b>':''} a refuzat lucrarea${r.reason?': <i>'+esc(r.reason)+'</i>':''}.</p><p>Cel mai des, driverul nu are mărimea de etichetă. Creează o dată stock-ul în driver:</p>${paperHelp()}`,acts,{wide:true});
}
let busy=false;
// trimite HTML-ul etichetelor la imprimantă — fiecare etichetă e o pagină
async function sendToPrinter(html,{dialog=false}={}){
  const S=db.settings;
  if(!window.api){setPage();$('printArea').innerHTML=html;setTimeout(()=>window.print(),50);return{ok:true,browser:true}}
  const r=await window.api.print.labels({html,w:+S.w,h:+S.h,printer:S.printer||'',silent:!dialog});
  if(r.ok&&r.printer&&r.printer!==S.printer){db.settings.printer=r.printer;save();loadPrinters()}
  if(r.code==='cancelled')toast('Printare anulată');
  return r;
}
let printBtnT=0;
function setPrintBtn(state,n){
  const b=$('btnPrint');clearTimeout(printBtnT);b.classList.remove('done');b.disabled=state==='busy';
  if(state==='busy')b.innerHTML=`<span class="spin" aria-hidden="true"></span>Se printează ${etich(n)}…`;
  else if(state==='done'){b.classList.add('done');b.innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>Trimis · ${etich(n)}`;printBtnT=setTimeout(()=>setPrintBtn('idle'),1400)}
  else b.innerHTML=`Printează ${etich(copies())} <span class="k">↵</span>`;
}
async function doPrint(jobs,opt={}){
  if(busy)return false;
  let html='';const warn=[];const hist=[];let n=0;
  for(const j of jobs){
    const t=db.templates.find(x=>x.id===j.tid);if(!t)continue;
    const {f,ok}=measure(t,j);if(!ok)warn.push(t.name);
    const one=labelHTML(t,j,db.settings).replace('class="lbl" style="','class="lbl" style="font-size:'+f+'pt;');
    const c=Math.max(1,+j.copies||1);n+=c;
    html+=one.repeat(c);
    hist.push({product:t.name,prod:j.prod,exp:j.exp,lot:j.lot,blank:!!j.blank,copies:c});
  }
  if(!html){toast('Nimic de printat');return false}
  busy=true;if(opt.button)setPrintBtn('busy',n);
  let r;
  try{
    r=await sendToPrinter(html,opt);
    if(r.ok&&!r.browser){
      hist.forEach(h=>h.printer=r.printer||'');
      if(opt.button)setPrintBtn('done',n);
      try{await window.api.history.add(hist);freqDirty=true;
        toast(`${etich(n)} ${n===1?'trimisă':'trimise'} la ${r.printer||'imprimantă'}`+(warn.length?` — atenție: textul nu încape complet la ${warn.join(', ')}`:''),warn.length?{kind:'warn',sticky:true}:{})}
      catch(e){toast(`Etichetele s-au printat, dar NU s-au salvat în istoric (${e.message||'eroare la scriere'}). Notează lotul manual.`,{kind:'err',sticky:true})}
    }else{
      if(opt.button)setPrintBtn('idle');
      if(!r.ok&&r.code!=='cancelled')printError(r,()=>doPrint(jobs,opt));
      else if(warn.length)toast('Atenție: textul nu încape complet la '+warn.join(', '),{kind:'warn',sticky:true});
    }
  }catch(e){if(opt.button)setPrintBtn('idle');printError({code:'failed',reason:e.message})}
  finally{busy=false}
  return !!(r&&r.ok);
}
function testLabelHTML(){
  const S=db.settings,d=new Date();
  const when=`${ro(iso(d))} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  return `<div class="lbl" style="width:${S.w}mm;height:${S.h}mm;padding:0;font-size:8pt;position:relative;border:.3mm solid #000;align-items:center;justify-content:center;text-align:center;text-transform:none;gap:1.5mm">
    <div style="position:absolute;inset:${S.pad}mm;border:.2mm dashed #000"></div>
    <div style="position:absolute;left:50%;top:0;height:3mm;border-left:.3mm solid #000"></div><div style="position:absolute;left:50%;bottom:0;height:3mm;border-left:.3mm solid #000"></div>
    <div style="position:absolute;top:50%;left:0;width:3mm;border-top:.3mm solid #000"></div><div style="position:absolute;top:50%;right:0;width:3mm;border-top:.3mm solid #000"></div>
    <b style="font-size:2.2em">TEST ${S.w} × ${S.h} mm</b>
    <div>Linia continuă = marginea etichetei<br>Linia punctată = marginea internă (${S.pad} mm)</div>
    <div>ȘȚĂÎÂ șțăîâ</div>
    <div>${esc(when)}</div>
  </div>`;
}

// ---------- view: printare ----------
let sel=null,queue=[],catSel='',showAll=false,freq=[],freqDirty=true;
const curT=()=>db.templates.find(t=>t.id===sel);
const blank=()=>!!db.settings.lotBlank;
// produsele folosite des: din istoricul ultimelor 30 de zile
async function loadFreq(){
  if(!freqDirty)return;freqDirty=false;
  if(!window.api){freq=[];return}
  const from=addDays(iso(new Date()),-30),cnt={};
  for(const h of await window.api.history.list())if(h.ts.slice(0,10)>=from)cnt[h.product]=(cnt[h.product]||0)+h.copies;
  freq=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([n])=>db.templates.find(t=>t.name===n)).filter(Boolean).slice(0,6);
}
function tileHTML(t){
  const on=t.id===sel;
  const d=!t.ing?'<span class="pill">fără ingrediente</span>':hasDays(t)?(on?'Ales · ':'')+daysTxt(t):'<span class="pill">fără valabilitate</span>';
  return `<button class="tile${on?' on':''}" data-id="${t.id}" aria-pressed="${on}"><span class="tn">${esc(t.name)}</span><span class="td">${d}</span></button>`;
}
function drawTiles(){
  const q=norm($('search').value.trim());
  const filtering=!!q||!!catSel||showAll||!freq.length;
  let list,title;
  if(filtering){
    list=db.templates.filter(t=>(!q||norm(t.name).includes(q))&&(!catSel||(t.cat||'Altele')===catSel)).sort((a,b)=>a.name.localeCompare(b.name,'ro'));
    title=q?`Rezultate · ${list.length}`:catSel?`${catSel} · ${list.length}`:`Toate produsele · ${list.length}`;
  }else{list=freq;title='Folosite des (ultimele 30 de zile)'}
  $('pickTitle').textContent=title;
  const ba=$('btnAll');ba.classList.toggle('hide',!freq.length&&!q&&!catSel);
  ba.textContent=filtering?(freq.length?'← Folosite des':'Șterge filtrul'):`Toate ${db.templates.length} →`;
  $('tiles').classList.toggle('compact',filtering);
  $('tiles').innerHTML=list.map(tileHTML).join('')||'<div class="empty">Niciun produs găsit. Verifică denumirea sau adaugă-l în Template-uri.</div>';
  const cats={};db.templates.forEach(t=>{const c=t.cat||'Altele';cats[c]=(cats[c]||0)+1});
  $('chips').innerHTML=Object.keys(cats).sort((a,b)=>a.localeCompare(b,'ro')).map(c=>`<button class="chip${c===catSel?' on':''}" data-c="${esc(c)}" aria-pressed="${c===catSel}">${esc(c)} · ${cats[c]}</button>`).join('');
  $('tplCount').textContent=db.templates.length;
}
$('tiles').onclick=e=>{const b=e.target.closest('.tile');if(b)selectP(b.dataset.id)};
$('chips').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;catSel=catSel===b.dataset.c?'':b.dataset.c;drawTiles()};
$('btnAll').onclick=()=>{if(showAll||catSel||$('search').value){showAll=false;catSel='';$('search').value=''}else showAll=true;drawTiles()};
$('search').oninput=drawTiles;
$('search').onkeydown=e=>{
  if(e.key==='Enter'){const f=$('tiles').querySelector('.tile');if(f){e.preventDefault();selectP(f.dataset.id)}}
  if(e.key==='Escape'&&$('search').value){e.stopPropagation();$('search').value='';drawTiles()}
};
const copies=()=>Math.max(1,Math.min(999,parseInt($('fCopies').value,10)||1));
function vals(){const b=blank();return{tid:sel,prod:b?'':$('fProd').value,exp:b?'':$('fExp').value,lot:b?'':$('fLot').value,blank:b,weight:$('fWeight').value,copies:copies()}}
function refreshPrev(){
  const t=curT();
  $('panelEmpty').classList.toggle('hide',!!t);$('panelBody').classList.toggle('hide',!t);
  if(!t)return;
  renderScaled($('thumb'),t,vals(),136);
  if(!busy&&!$('btnPrint').classList.contains('done'))setPrintBtn('idle');
}
function autoFill(){
  const t=curT();if(!t)return;const p=$('fProd').value;
  if(hasDays(t)&&p){$('fExp').value=addDays(p,t.days);$('expPlus').textContent=`· +${t.days} z`;$('autoHint').classList.add('hide')}
  else{$('expPlus').textContent='';$('autoHint').textContent='Produsul nu are valabilitate setată — completează expirarea manual (sau setează zilele în Template-uri).';$('autoHint').classList.toggle('hide',blank())}
  if(db.settings.lot)$('fLot').value=lotFrom(db.settings.lot,p);
}
function syncBlank(){
  const b=blank();$('fLotBlank').setAttribute('aria-pressed',b);
  ['fProd','fExp','fLot'].forEach(i=>$(i).disabled=b);['vfProd','vfExp','vfLot'].forEach(i=>$(i).classList.toggle('off',b));
  if(b){clearErr();$('autoHint').classList.add('hide')}else autoFill();
}
function selectP(id){
  sel=id;const t=curT();if(!t)return;
  $('selName').textContent=t.name;$('selCat').textContent=(t.cat||'Altele').toUpperCase();
  $('expLbl').textContent=t.expTxt?.replace(':','')||'Expiră la';
  $('fWeight').value=t.weight||'';$('fCopies').value=1;
  if(!hasDays(t))$('fExp').value=db.last.exp||'';
  clearErr();autoFill();syncBlank();drawTiles();refreshPrev();$('fCopies').focus();$('fCopies').select();
}
$('fLotBlank').onclick=()=>{db.settings.lotBlank=!blank();save();syncBlank();refreshPrev()};
$('fProd').onchange=()=>{clearErr();autoFill();refreshPrev()};
['fExp','fLot','fWeight'].forEach(i=>$(i).addEventListener('input',()=>{clearErr();refreshPrev()}));
$('fCopies').addEventListener('input',()=>{refreshPrev()});
$('fCopies').addEventListener('blur',()=>{$('fCopies').value=copies();refreshPrev()});
$('cMinus').onclick=()=>{$('fCopies').value=Math.max(1,copies()-1);refreshPrev()};
$('cPlus').onclick=()=>{$('fCopies').value=Math.min(999,copies()+1);refreshPrev()};
document.querySelectorAll('.quick [data-n]').forEach(b=>b.onclick=()=>{$('fCopies').value=b.dataset.n;refreshPrev()});
function clearErr(){$('valErr').classList.add('hide');['vfProd','vfExp','vfLot'].forEach(i=>$(i).classList.remove('bad'))}
function fieldErr(ids,msg){clearErr();ids.forEach(i=>$(i).classList.add('bad'));$('valErr').textContent=msg;$('valErr').classList.remove('hide');$(ids[0]).querySelector('input').focus()}
function check(){
  const v=vals();if(!sel){toast('Alege întâi un produs');$('search').focus();return null}
  if(v.blank)return v;
  if(!v.prod)return fieldErr(['vfProd'],'Completează data producției.'),null;
  if(!v.exp)return fieldErr(['vfExp'],'Completează data expirării.'),null;
  if(!v.lot)return fieldErr(['vfLot'],'Completează lotul sau apasă „Casete goale”.'),null;
  if(v.exp<v.prod)return fieldErr(['vfExp'],`Expirarea e înaintea producției (${ro(v.prod)}).`),null;
  db.last={prod:v.prod,exp:v.exp};save();return v;
}
// peste 50 de etichete cerem confirmare, ca o tastă în plus să nu golească rola
function confirmBig(n,what,go){
  if(n<=50)return go();
  modal(`Printezi ${etich(n)}?`,`<p>${what}. Peste 50 de etichete cerem o confirmare, ca o greșeală de tastare să nu golească rola.</p>`,[{label:'Înapoi'},{label:`Da, printează ${n}`,primary:true,fn:go}]);
}
function printCurrent(dialog=false){
  const v=check();if(!v)return;
  confirmBig(v.copies,`${esc(curT().name)}${v.blank?' · casete goale':' · lot '+esc(v.lot)}`,()=>doPrint([v],{dialog,button:true}));
}
$('btnPrint').onclick=()=>printCurrent(false);
$('btnPrintDlg').onclick=()=>printCurrent(true);
$('btnQueue').onclick=()=>{const v=check();if(!v)return;queue.push(v);drawQ();toast(`${curT().name} × ${v.copies} adăugat în listă`);$('search').focus();$('search').select()};
document.querySelectorAll('#panelBody input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(i.id==='fCopies')$('fCopies').value=copies();printCurrent(false)}}));
function drawQ(){
  const q=$('queue');q.classList.toggle('hide',!queue.length);if(!queue.length){q.innerHTML='';return}
  const total=queue.reduce((a,j)=>a+j.copies,0);
  q.innerHTML=`<h2 style="font-size:14px">Listă de printat</h2>`+queue.map((j,i)=>{const t=db.templates.find(x=>x.id===j.tid);return`<span class="qi" title="${j.blank?'Casete goale':`Prod ${ro(j.prod)} · Exp ${ro(j.exp)} · Lot ${esc(j.lot)}`}">${esc(t?.name||'(șters)')} × ${j.copies}${j.blank?' · goale':''}<button data-i="${i}" aria-label="Scoate ${esc(t?.name||'')}">✕</button></span>`}).join('')+
  `<span style="margin-left:auto;display:flex;gap:6px"><button class="btn ghost sm" id="btnClearQ" style="color:var(--err)">Golește</button><button class="btn tint sm" id="btnPrintQ">Printează lista · ${total}</button></span>`;
}
$('queue').onclick=e=>{
  const x=e.target.closest('button[data-i]');if(x){queue.splice(+x.dataset.i,1);drawQ();return}
  if(e.target.closest('#btnClearQ')){const old=queue;queue=[];drawQ();toast('Lista a fost golită',{action:{label:'Anulează',fn:()=>{queue=old;drawQ()}}})}
  if(e.target.closest('#btnPrintQ')){const n=queue.reduce((a,j)=>a+j.copies,0);confirmBig(n,`Lista: ${queue.length} produse`,async()=>{if(await doPrint(queue)){queue=[];drawQ()}})}
};
$('thumb').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();$('btnZoom').click()}};
$('btnZoom').onclick=$('thumb').onclick=()=>{
  const t=curT();if(!t)return;
  modal(t.name,'<div class="big-prev"><div id="bigPrev"></div></div>',[{label:'Închide',primary:true}],{wide:true});
  renderScaled($('bigPrev'),t,vals(),Math.min(560,window.innerWidth*0.8));
};

// ---------- view: template-uri ----------
let tsel=null,tdirty=false;
function drawTList(){
  const q=norm($('tsearch').value);const cats={};
  db.templates.filter(t=>norm(t.name).includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'ro')).forEach(t=>(cats[t.cat||'Altele']??=[]).push(t));
  $('tlist').innerHTML=Object.keys(cats).sort((a,b)=>a.localeCompare(b,'ro')).map(c=>`<div class="cat-h">${esc(c.toUpperCase())}</div>`+cats[c].map(t=>`<button class="it${t.id===tsel?' on':''}" data-id="${t.id}"><span>${esc(t.name)}</span>${!t.ing?'<small>fără ingr.</small>':hasDays(t)?`<small>${t.days} z</small>`:''}</button>`).join('')).join('')||'<div class="empty">Nimic găsit.</div>';
  $('cats').innerHTML=[...new Set(db.templates.map(t=>t.cat).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
}
const fields=[['name','tName'],['cat','tCat'],['ing','tIng'],['store','tStore'],['days','tDays'],['expTxt','tExpTxt'],['weight','tWeight'],['extra','tExtra'],['nEn','nEn'],['nFat','nFat'],['nSat','nSat'],['nCarb','nCarb'],['nSug','nSug'],['nProt','nProt'],['nSalt','nSalt']];
function formT(){const o={};fields.forEach(([k,i])=>o[k]=$(i).value.trim?$(i).value.trim():$(i).value);return o}
function tPrev(){
  const p=iso(new Date());const t=formT();preview($('tprev'),t,{prod:p,exp:t.days!==''?addDays(p,t.days):p,lot:lotFrom(db.settings.lot,p)||'L-001',weight:t.weight});
  const {f,ok}=measure(t,{prod:p,exp:p,lot:'L-000000',weight:t.weight});
  $('tfit').innerHTML=ok?`Încape — font ${f.toFixed(2).replace('.',',')} pt`:'<span style="color:var(--err)">Textul e prea lung pentru etichetă — scurtează-l.</span>';
}
function openT(id){tsel=id;tdirty=false;const t=db.templates.find(x=>x.id===id);if(!t)return;fields.forEach(([k,i])=>$(i).value=t[k]??'');$('tform').classList.remove('hide');$('tempty').classList.add('hide');drawTList();tPrev()}
function closeT(){tsel=null;$('tform').classList.add('hide');$('tempty').classList.remove('hide');$('tprev').innerHTML='';$('tfit').textContent=''}
$('tlist').onclick=e=>{const it=e.target.closest('.it');if(!it)return;
  if(tdirty&&it.dataset.id!==tsel)return modal('Modificări nesalvate',`<p>Ai modificat „${esc($('tName').value)}” fără să salvezi.</p>`,[{label:'Renunță la modificări',fn:()=>openT(it.dataset.id)},{label:'Salvează',primary:true,fn:()=>{saveT();openT(it.dataset.id)}}]);
  openT(it.dataset.id)};
$('tsearch').oninput=drawTList;
fields.forEach(([,i])=>$(i).addEventListener('input',()=>{tdirty=true;tPrev()}));
$('btnNew').onclick=()=>{const t={id:uid(),name:'Produs nou',cat:'',ing:'',store:'Produs refrigerat. A se păstra la 2–6 °C',days:'',expTxt:'Expiră la:',weight:'',extra:'Nu conține carne de porc sau derivate din carne de porc',nEn:'',nFat:'',nSat:'',nCarb:'',nSug:'',nProt:'',nSalt:'',nFib:''};db.templates.push(t);save();openT(t.id);$('tName').select()};
function saveT(){const t=db.templates.find(x=>x.id===tsel);if(!t)return false;const v=formT();if(!v.name){toast('Pune o denumire',{kind:'warn'});$('tName').focus();return false}Object.assign(t,v);save();tdirty=false;drawTList();drawTiles();if(sel===t.id)selectP(t.id);return true}
$('btnSave').onclick=()=>{if(!saveT())return;const t=db.templates.find(x=>x.id===tsel);const{ok}=measure(t,{prod:iso(new Date()),exp:iso(new Date()),lot:'L-000000',weight:t.weight});toast(ok?'Salvat':'Salvat — dar textul e prea lung pentru etichetă, scurtează-l',ok?{}:{kind:'warn',sticky:true})};
$('btnDup').onclick=()=>{const t=db.templates.find(x=>x.id===tsel);if(!t)return;const c={...t,...formT(),id:uid(),name:$('tName').value+' (copie)'};db.templates.push(c);save();openT(c.id);toast('Copie creată')};
$('btnDel').onclick=()=>{
  const i=db.templates.findIndex(x=>x.id===tsel);if(i<0)return;const t=db.templates[i];
  db.templates.splice(i,1);save();closeT();drawTList();
  if(sel===t.id){sel=null;refreshPrev()}queue=queue.filter(j=>j.tid!==t.id);drawQ();drawTiles();
  toast(`„${t.name}” a fost șters`,{action:{label:'Anulează',fn:()=>{db.templates.splice(i,0,t);save();drawTList();drawTiles();openT(t.id)}}});
};

// ---------- view: setări ----------
const num=v=>parseFloat(String(v).replace(',','.'));
const fmt=v=>String(v).replace('.',',');
const sf=[['w','sW'],['h','sH'],['pad','sPad'],['font','sFont'],['min','sMin']];
function loadSet(){
  sf.forEach(([k,i])=>{$(i).value=fmt(db.settings[k]);$(i).classList.remove('bad')});$('setErr').classList.add('hide');
  $('sFooter').value=db.settings.footer||'';$('sLot').value=db.settings.lot||'';$('sLogo').checked=db.settings.logo!==false;
  lotExample();$('paperHelp').innerHTML=paperHelp();loadBackupInfo();
}
function lotExample(){const f=$('sLot').value;$('lotEx').innerHTML=f?`Azi iese: <b>${esc(lotFrom(f,iso(new Date())))}</b>`:'Lotul se scrie de mână la fiecare printare.'}
function flashSaved(){const s=$('savedInd');s.style.opacity='.5';setTimeout(()=>s.style.opacity='',200)}
// validează și salvează câmpurile numerice; o valoare greșită nu se salvează
function saveNums(){
  const v={};sf.forEach(([k,i])=>v[k]=num($(i).value));
  const errs=[];const bad=new Set();
  if(!(v.w>=20&&v.w<=150)){errs.push('Lățimea trebuie să fie între 20 și 150 mm.');bad.add('sW')}
  if(!(v.h>=20&&v.h<=150)){errs.push('Înălțimea trebuie să fie între 20 și 150 mm.');bad.add('sH')}
  if(!(v.pad>=0&&v.pad<=10)){errs.push('Marginea trebuie să fie între 0 și 10 mm.');bad.add('sPad')}
  if(!(v.font>=3&&v.font<=14)){errs.push('Fontul maxim trebuie să fie între 3 și 14 pt.');bad.add('sFont')}
  if(!(v.min>=2&&v.min<=v.font)){errs.push('Fontul minim trebuie să fie între 2 pt și fontul maxim.');bad.add('sMin')}
  sf.forEach(([,i])=>$(i).classList.toggle('bad',bad.has(i)));
  $('setErr').textContent=errs.join(' ')+(errs.length?' Valorile vechi rămân până corectezi.':'');$('setErr').classList.toggle('hide',!errs.length);
  sf.forEach(([k,i])=>{if(!bad.has(i)&&db.settings[k]!==v[k]){db.settings[k]=v[k]}});
  save();flashSaved();refreshPrev();$('paperHelp').innerHTML=paperHelp();
}
sf.forEach(([,i])=>$(i).addEventListener('change',saveNums));
$('sFooter').addEventListener('change',()=>{db.settings.footer=$('sFooter').value;save();flashSaved();refreshPrev()});
$('sLot').addEventListener('input',lotExample);
$('sLot').addEventListener('change',()=>{db.settings.lot=$('sLot').value.trim();save();flashSaved();if(sel)autoFill()});
$('sLogo').addEventListener('change',()=>{db.settings.logo=$('sLogo').checked;save();flashSaved();refreshPrev()});
async function loadBackupInfo(){
  if(!window.api?.store.info){$('bkInfo').textContent='doar în aplicația instalată';return}
  const i=await window.api.store.info();
  $('bkInfo').textContent=i.lastBackup?`ultimul: ${ro(i.lastBackup.slice(0,10))}, ${i.lastBackup.slice(11,16)} · ${i.count} păstrate`:'încă niciunul (se face la următoarea pornire)';
}
$('btnExport').onclick=async()=>{
  if(!window.api){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,1)],{type:'application/json'}));a.download=`etichete-safiya-backup-${iso(new Date())}.json`;a.click();return}
  const r=await window.api.store.exportBackup(db);if(r.ok)toast('Backup salvat')};
// după import: imprimanta rămâne cea de pe acest PC, iar selecțiile vechi se resetează
const afterImport=d=>{
  const printer=db.settings.printer;db=d;if(!db.last)db.last={};db.settings={...SETARI_IMPLICITE,...db.settings,printer};
  sel=null;tsel=null;queue=[];catSel='';showAll=false;freqDirty=true;
  save();loadSet();closeT();drawTList();drawQ();syncBlank();refreshPrev();loadFreq().then(drawTiles);
  toast('Backup importat: '+d.templates.length+' produse');
};
$('btnImport').onclick=async()=>{
  if(!window.api)return $('fileImp').click();
  const r=await window.api.store.importBackup();
  if(r.ok)afterImport(r.data);else if(!r.cancelled)toast('Fișier invalid: '+(r.error||''),{kind:'err'})};
$('fileImp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!d.templates||!d.settings)throw 0;afterImport(d)}catch(_){toast('Fișier invalid',{kind:'err'})}e.target.value=''};
$('btnFolder').onclick=()=>window.api?.store.openFolder();

// ---------- imprimantă ----------
function setFoot(ok,name,info){$('pDot').className='dot'+(ok?'':' err');$('pName').textContent=name;$('pInfo').textContent=info}
async function loadPrinters(){
  const sel_=$('sPrinter');
  if(!window.api){sel_.innerHTML='<option>Doar în aplicația instalată</option>';setFoot(false,'Browser','Printare cu dialog');return}
  const list=await window.api.print.printers();
  let cur=db.settings.printer||'';
  if(!cur){const h=list.find(p=>/hprt/i.test(p.name+' '+p.displayName));if(h){cur=h.name;db.settings.printer=cur;save()}}
  const found=list.some(p=>p.name===cur);
  const opts=list.map(p=>`<option value="${esc(p.name)}">${esc(p.displayName)}${p.isDefault?' (implicită Windows)':''}</option>`);
  if(cur&&!found)opts.unshift(`<option value="${esc(cur)}">${esc(cur)} — negăsită</option>`);
  if(!cur)opts.unshift('<option value="">— alege imprimanta —</option>');
  sel_.innerHTML=opts.join('')||'<option value="">Nicio imprimantă instalată</option>';
  sel_.value=cur;
  const S=db.settings;
  $('printerHint').textContent=!list.length?'Nu am găsit nicio imprimantă instalată.':cur&&!found?'Imprimanta salvată nu mai e disponibilă — alege alta.':!cur?'Nu am găsit automat o imprimantă HPRT — alege-o din listă.':'Pregătită — printează direct, fără dialog.';
  if(cur&&found)setFoot(true,cur,`Pregătită · ${fmt(S.w)} × ${fmt(S.h)} mm`);
  else setFoot(false,list.length?'Alege imprimanta':'Nicio imprimantă','Deschide Setări');
}
$('sPrinter').onchange=()=>{db.settings.printer=$('sPrinter').value;save();loadPrinters();toast('Imprimantă salvată')};
$('btnPrinters').onclick=()=>loadPrinters().then(()=>toast('Lista de imprimante reîncărcată'));
$('btnTest').onclick=async()=>{const r=await sendToPrinter(testLabelHTML());if(r.ok)toast('Eticheta de test a fost trimisă');else if(r.code!=='cancelled')printError(r)};
$('btnTestDlg').onclick=async()=>{const r=await sendToPrinter(testLabelHTML(),{dialog:true});if(r.ok)toast('Eticheta de test a fost trimisă');else if(r.code!=='cancelled')printError(r)};
$('printerFoot').onclick=()=>go('set');

// ---------- view: istoric ----------
let hist=[],hRange='today';
function rangeDates(r){const t=iso(new Date());return r==='today'?[t,t]:r==='7'?[addDays(t,-6),t]:r==='30'?[addDays(t,-29),t]:['','']}
const hRows=()=>{const f=$('hFrom').value,t=$('hTo').value,p=$('hProd').value;
  return hist.filter(h=>{const d=h.ts.slice(0,10);return(!f||d>=f)&&(!t||d<=t)&&(!p||h.product===p)}).sort((a,b)=>b.ts.localeCompare(a.ts))};
async function loadHist(){
  hist=window.api?await window.api.history.list():[];
  // intervalul se recalculează la fiecare deschidere (nu rămâne pe ziua pornirii)
  if(hRange!=='custom'){const[a,b]=rangeDates(hRange);$('hFrom').value=a;$('hTo').value=b}
  const cur=$('hProd').value;
  $('hProd').innerHTML='<option value="">Toate produsele</option>'+[...new Set(hist.map(h=>h.product))].sort((a,b)=>a.localeCompare(b,'ro')).map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
  $('hProd').value=cur;drawHist();
}
function drawHist(){
  document.querySelectorAll('#hSeg button').forEach(b=>b.classList.toggle('on',b.dataset.r===hRange));
  const rows=hRows();const shown=rows.slice(0,1000);const lbls=rows.reduce((a,h)=>a+h.copies,0);
  $('hStats').innerHTML=`<div class="card stat"><div class="k">Printări</div><div class="v">${rows.length}</div></div><div class="card stat"><div class="k">Etichete</div><div class="v">${lbls}</div></div><div class="card stat"><div class="k">Produse diferite</div><div class="v">${new Set(rows.map(h=>h.product)).size}</div></div>`;
  $('hBody').innerHTML=shown.map(h=>`<tr class="row-h"><td class="time">${ro(h.ts.slice(0,10))} ${h.ts.slice(11,16)}</td><td style="font-weight:500">${esc(h.product)}</td>${h.blank?'<td colspan="3"><span class="pill gray">Casete goale · completate cu pixul</span></td>':`<td>${ro(h.prod)}</td><td>${ro(h.exp)}</td><td>${esc(h.lot)}</td>`}<td class="num">${h.copies}</td><td class="time">${esc(h.printer||'')}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">Nicio printare în perioada aleasă.</td></tr>';
  $('hSum').textContent=window.api?`${nr(rows.length,'printare','printări')} · ${etich(lbls)}${rows.length>shown.length?' — se afișează primele 1000; exportul CSV le conține pe toate':''} · exportul CSV conține exact rândurile filtrate`:'Istoricul este disponibil doar în aplicația instalată.';
}
$('hSeg').onclick=e=>{const b=e.target.closest('button');if(!b)return;hRange=b.dataset.r;const[a,c]=rangeDates(hRange);$('hFrom').value=a;$('hTo').value=c;drawHist()};
['hFrom','hTo'].forEach(i=>$(i).onchange=()=>{hRange='custom';drawHist()});
$('hProd').onchange=drawHist;
$('btnCsv').onclick=async()=>{const rows=hRows();if(!rows.length)return toast('Nu există printări de exportat în perioada aleasă');const r=await window.api.history.exportCsv(rows);if(r.ok)toast(`CSV salvat: ${nr(rows.length,'rând','rânduri')}`)};

// ---------- navigare ----------
let view='print';
function go(v){
  if(view==='tpl'&&v!=='tpl'&&tdirty){return modal('Modificări nesalvate',`<p>Ai modificat „${esc($('tName').value)}” fără să salvezi.</p>`,[{label:'Renunță la modificări',fn:()=>{tdirty=false;go(v)}},{label:'Salvează',primary:true,fn:()=>{if(saveT())go(v)}}])}
  view=v;
  document.querySelectorAll('#side .nav').forEach(x=>x.classList.toggle('on',x.dataset.v===v));
  ['print','tpl','hist','set'].forEach(x=>$('v-'+x).classList.toggle('hide',x!==v));
  $('content').scrollTop=0;
  if(v==='print'){loadFreq().then(()=>{drawTiles();refreshPrev()})}
  if(v==='tpl'){drawTList();if(tsel)tPrev()}
  if(v==='set'){loadSet();loadPrinters()}
  if(v==='hist')loadHist();
}
document.querySelectorAll('#side .nav').forEach(b=>b.onclick=()=>go(b.dataset.v));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&modalOpen()){e.preventDefault();closeModal();return}
  if(e.key==='Escape'&&$('toast').classList.contains('on')){hideToast();return}
  if(e.ctrlKey&&(e.key==='f'||e.key==='F')){e.preventDefault();if(view!=='print')go('print');$('search').focus();$('search').select()}
});
window.addEventListener('resize',()=>{if(tsel&&view==='tpl')tPrev()});

// start
$('fProd').value=iso(new Date());
$('tplCount').textContent=db.templates.length;
setPage();syncBlank();drawQ();
await loadFreq();drawTiles();refreshPrev();loadPrinters();
$('search').focus();
if(window.api){const p=await window.api.history.status();if(p)modal('Istoricul a fost refăcut',`<p>${esc(p)}</p>`)}
})();
