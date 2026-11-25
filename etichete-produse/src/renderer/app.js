// Logica ferestrei principale — portată din Etichete-Safiya.html.
// Depinde de: data.js (LOGO, PRODUSE_INITIALE), util.js, label.js.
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
const save=()=>Store.save(db).catch(()=>toast('Nu s-a putut salva datele!'));
db.templates.forEach(t=>{const m=String(t.nEn||'').match(/([\d.,]+)\s*kcal/i);if(m)t.nEn=m[1]});
if(!db.settings.footer||db.settings.footer==='Produs pentru S.C. Bastet Trading SRL')db.settings.footer='Produs pentru S.C. Bastet Trading SRL\nTel: +40 766 059 959 · Str. Popa Nan nr. 119, București';
if(db.nutV!==2){const NK=['nEn','nFat','nSat','nCarb','nSug','nProt','nSalt'];for(const t of db.templates){const p=PRODUSE_INITIALE.find(x=>x.name===t.name);if(p)NK.forEach(k=>t[k]=p[k])}db.nutV=2}
save();

const $=id=>document.getElementById(id);
const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),1800)};

function measure(t,v){
  const m=$('measure');m.innerHTML=labelHTML(t,v,db.settings);const el=m.firstElementChild;const f=fit(el,db.settings);
  const ok=!overflows(el);m.innerHTML='';return{f,ok};
}
function preview(box,t,v){
  box.innerHTML=labelHTML(t,v,db.settings);const el=box.firstElementChild;fit(el,db.settings);
  const scale=Math.min(3,(box.clientWidth-40)/el.offsetWidth);
  el.style.transform=`scale(${scale})`;box.style.height=(el.offsetHeight*scale+40)+'px';
}

// ---- printare ----
function setPage(){const S=db.settings;$('pageStyle').textContent=`@page{size:${S.w}mm ${S.h}mm;margin:0}html,body{margin:0}`}
const modal=(title,body)=>{$('mTitle').textContent=title;$('mBody').innerHTML=body;$('modal').classList.remove('hide');$('mOk').focus()};
$('mOk').onclick=()=>$('modal').classList.add('hide');
function paperHelp(){const S=db.settings;return `<ol>
  <li>Deschide <b>Start → Setări → Bluetooth și dispozitive → Imprimante și scanere</b> → <b>HPRT HD600</b> → <b>Preferințe imprimare</b> (Printing preferences).</li>
  <li>În fila <b>Page Setup</b> / <b>Stock</b> apasă <b>New…</b> și creează un stock nou: nume <b>Safiya ${S.w}x${S.h}</b>, lățime <b>${S.w} mm</b>, înălțime <b>${S.h} mm</b>.</li>
  <li>Selectează stock-ul creat, orientare <b>Portrait</b>, apoi <b>Apply / OK</b>. Verifică și că tipul de media e setat corect (etichete cu gap / black mark).</li>
  <li>Revino în aplicație și printează <b>eticheta de test</b> din Setări: dreptunghiul trebuie să cadă exact pe marginile etichetei.</li>
  <li>Dacă tot nu merge, folosește <b>Printează cu fereastră de dialog</b> și alege acolo mărimea hârtiei ${S.w} × ${S.h} mm, margini <b>Niciuna</b>, scalare <b>100%</b>.</li>
</ol>`}
function printError(r){
  if(r.code==='no-printer')return modal('Imprimanta nu a fost găsită',`<p>${esc(r.reason)}</p><p>Mergi la <b>Setări → Imprimantă</b> și alege imprimanta HPRT din listă. Dacă nu apare, verifică dacă e pornită și dacă driverul HPRT este instalat.</p>`);
  modal('Printarea nu a reușit',`<p>Imprimanta${r.printer?' <b>'+esc(r.printer)+'</b>':''} a refuzat lucrarea${r.reason?': <i>'+esc(r.reason)+'</i>':''}.</p><p>Cel mai des, driverul nu acceptă mărimea de pagină trimisă de aplicație. Creează o dată stock-ul de etichetă în driver:</p>${paperHelp()}`);
}
let busy=false;
// trimite HTML-ul etichetelor la imprimantă (fără dialog) — fiecare etichetă e o pagină
async function sendToPrinter(html,{dialog=false}={}){
  const S=db.settings;
  if(!window.api){setPage();$('printArea').innerHTML=html;setTimeout(()=>window.print(),50);return{ok:true,browser:true}}
  const r=await window.api.print.labels({html,w:+S.w,h:+S.h,printer:S.printer||'',silent:!dialog});
  if(!r.ok&&r.code!=='cancelled')printError(r);
  if(r.code==='cancelled')toast('Printare anulată');
  return r;
}
async function doPrint(jobs,opt={}){
  if(busy)return;
  let html='';let warn=[];const hist=[];let n=0;
  for(const j of jobs){
    const t=db.templates.find(x=>x.id===j.tid);if(!t)continue;
    const {f,ok}=measure(t,j);if(!ok)warn.push(t.name);
    const one=labelHTML(t,j,db.settings).replace('class="lbl" style="','class="lbl" style="font-size:'+f+'pt;');
    const c=Math.max(1,+j.copies||1);n+=c;
    html+=one.repeat(c);
    hist.push({product:t.name,prod:j.prod,exp:j.exp,lot:j.lot,blank:!!j.blank,copies:c});
  }
  if(!html)return toast('Nimic de printat');
  busy=true;
  try{
    const r=await sendToPrinter(html,opt);
    if(r.ok&&!r.browser){
      hist.forEach(h=>h.printer=r.printer||'');
      await window.api.history.add(hist);
      toast((n===1?'1 etichetă trimisă':n+' etichete trimise')+' la imprimantă'+(warn.length?' — atenție: textul nu încape complet la '+warn.join(', '):''));
    }else if(warn.length)toast('Atenție: textul nu încape complet la '+warn.join(', '));
  }finally{busy=false}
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

// ---- view: printare ----
let sel=null,queue=[];
const curT=()=>db.templates.find(t=>t.id===sel);
function drawPList(){
  const q=norm($('search').value);const cats={};
  db.templates.filter(t=>norm(t.name).includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'ro')).forEach(t=>(cats[t.cat||'Altele']??=[]).push(t));
  $('plist').innerHTML=Object.keys(cats).sort().map(c=>`<div class="cat">${esc(c)}</div>`+cats[c].map(t=>`<div class="item ${t.id===sel?'on':''}" data-id="${t.id}">${esc(t.name)}${!t.ing?'<span class="tag">fără ingr.</span>':t.days?`<small>${t.days} zile</small>`:''}</div>`).join('')).join('')||'<div class="hint">Niciun produs găsit.</div>';
}
function vals(){return{tid:sel,prod:$('fLotBlank').checked?'':$('fProd').value,exp:$('fLotBlank').checked?'':$('fExp').value,lot:$('fLotBlank').checked?'':$('fLot').value,blank:$('fLotBlank').checked,weight:$('fWeight').value,copies:+$('fCopies').value||1}}
function refreshPrev(){
  const t=curT();if(!t){$('prev').innerHTML='<div class="hint">Alege un produs din stânga</div>';return}
  preview($('prev'),t,vals());
}
function autoFill(){
  const t=curT();if(!t)return;const p=$('fProd').value;
  if(t.days!==''&&t.days!=null&&p){$('fExp').value=addDays(p,t.days);$('autoHint').textContent=`Expirare calculată automat: +${t.days} zile. Lot generat din data producției. Le poți modifica manual.`}
  else{$('autoHint').innerHTML=`<span style="color:var(--warn)">Produsul nu are valabilitate setată — completează data expirării manual (sau setează zilele în Template-uri).</span>`}
  if(db.settings.lot)$('fLot').value=lotFrom(db.settings.lot,p);
}
function selectP(id){
  sel=id;const t=curT();$('selName').textContent=t.name;$('expLbl').textContent=t.expTxt?.replace(':','')||'Data expirării';
  $('fWeight').value=t.weight||'';$('fCopies').value=1;
  if(!(t.days!==''&&t.days!=null))$('fExp').value=db.last.exp||'';
  autoFill();drawPList();refreshPrev();$('fCopies').focus();$('fCopies').select();
}
$('plist').onclick=e=>{const it=e.target.closest('.item');if(it)selectP(it.dataset.id)};
$('search').oninput=drawPList;
$('search').onkeydown=e=>{if(e.key==='Enter'){const f=$('plist').querySelector('.item');if(f)selectP(f.dataset.id)}};
{const lb=$('fLotBlank');lb.checked=!!db.settings.lotBlank;
 const dis=()=>['fProd','fExp','fLot'].forEach(i=>$(i).disabled=lb.checked);const sync=()=>{dis();db.settings.lotBlank=lb.checked;save();refreshPrev()};lb.onchange=sync;dis()}
$('fProd').onchange=()=>{autoFill();refreshPrev()};
['fExp','fLot','fWeight'].forEach(i=>$(i).oninput=refreshPrev);
function check(){
  const v=vals();if(!sel){toast('Alege un produs');return null}
  if(v.blank)return v;
  if(!v.prod||!v.exp){toast('Completează data producției și expirarea');return null}
  if(!v.lot){toast('Completează lotul sau bifează „Casete goale”');return null}
  if(v.exp<v.prod){toast('Data expirării e înaintea producției!');return null}
  db.last={prod:v.prod,exp:v.exp};save();return v;
}
$('btnPrint').onclick=()=>{const v=check();if(v)doPrint([v])};
$('btnPrintDlg').onclick=()=>{const v=check();if(v)doPrint([v],{dialog:true})};
$('btnQueue').onclick=()=>{const v=check();if(!v)return;queue.push(v);drawQ();toast('Adăugat în listă');$('search').focus();$('search').select()};
document.querySelectorAll('#v-print input').forEach(i=>{if(i.id!=='search')i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('btnPrint').click()}})});
function drawQ(){
  $('queue').innerHTML=queue.length?queue.map((j,i)=>{const t=db.templates.find(x=>x.id===j.tid);return`<div class="q"><div><b>${esc(t?.name)}</b> × ${j.copies}<small>${j.blank?'Casete goale — se completează cu pixul':`Prod ${ro(j.prod)} · Exp ${ro(j.exp)} · Lot ${esc(j.lot)}`}</small></div><button class="b d" data-i="${i}">✕</button></div>`}).join('')+`<div class="hint">Total: ${queue.reduce((a,j)=>a+j.copies,0)} etichete</div>`:'<div class="hint">Adaugă mai multe produse și printează-le pe toate deodată.</div>';
}
$('queue').onclick=e=>{const b=e.target.closest('button');if(b){queue.splice(+b.dataset.i,1);drawQ()}};
$('btnClearQ').onclick=()=>{queue=[];drawQ()};
$('btnPrintQ').onclick=()=>doPrint(queue);
document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='f'&&!$('v-print').classList.contains('hide')){e.preventDefault();$('search').focus();$('search').select()}});

// ---- view: templates ----
let tsel=null;
function drawTList(){
  const q=norm($('tsearch').value);
  $('tlist').innerHTML=db.templates.filter(t=>norm(t.name).includes(q)).sort((a,b)=>(a.cat||'').localeCompare(b.cat||'')||a.name.localeCompare(b.name,'ro')).map(t=>`<div class="item ${t.id===tsel?'on':''}" data-id="${t.id}">${esc(t.name)}<small>${esc(t.cat||'')}</small></div>`).join('');
  $('cats').innerHTML=[...new Set(db.templates.map(t=>t.cat).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
}
const fields=[['name','tName'],['cat','tCat'],['ing','tIng'],['store','tStore'],['days','tDays'],['expTxt','tExpTxt'],['weight','tWeight'],['extra','tExtra'],['nEn','nEn'],['nFat','nFat'],['nSat','nSat'],['nCarb','nCarb'],['nSug','nSug'],['nProt','nProt'],['nSalt','nSalt']];
function formT(){const o={};fields.forEach(([k,i])=>o[k]=$(i).value.trim?$(i).value.trim():$(i).value);return o}
function tPrev(){const p=iso(new Date());const t=formT();preview($('tprev'),t,{prod:p,exp:t.days!==''?addDays(p,t.days):p,lot:lotFrom(db.settings.lot,p)||'L-001',weight:t.weight})}
function openT(id){tsel=id;const t=db.templates.find(x=>x.id===id);fields.forEach(([k,i])=>$(i).value=t[k]??'');$('tform').classList.remove('hide');$('tempty').classList.add('hide');drawTList();tPrev()}
$('tlist').onclick=e=>{const it=e.target.closest('.item');if(it)openT(it.dataset.id)};
$('tsearch').oninput=drawTList;
fields.forEach(([,i])=>$(i).addEventListener('input',tPrev));
$('btnNew').onclick=()=>{const n='Produs nou',cat='';const t={id:uid(),name:n,cat,ing:'',store:'Produs refrigerat. A se păstra la 2–6 °C',days:'',expTxt:'Expiră la:',weight:'',extra:'Nu conține carne de porc sau derivate din carne de porc',nEn:'',nFat:'',nSat:'',nCarb:'',nSug:'',nProt:'',nSalt:'',nFib:''};db.templates.push(t);save();openT(t.id);$('tName').select()};
$('btnSave').onclick=()=>{const t=db.templates.find(x=>x.id===tsel);if(!t)return;const v=formT();if(!v.name)return toast('Pune o denumire');Object.assign(t,v);save();drawTList();drawPList();toast('Salvat');const{ok}=measure(t,{prod:iso(new Date()),exp:iso(new Date()),lot:'L-000000',weight:t.weight});if(!ok)toast('Salvat — dar textul e prea lung pentru etichetă, scurtează-l')};
$('btnDup').onclick=()=>{const t=db.templates.find(x=>x.id===tsel);if(!t)return;const c={...t,id:uid(),name:t.name+' (copie)'};db.templates.push(c);save();openT(c.id)};
let delArm=0;
$('btnDel').onclick=()=>{if(Date.now()-delArm>3000){delArm=Date.now();toast('Apasă încă o dată ca să ștergi');return}db.templates=db.templates.filter(x=>x.id!==tsel);save();tsel=null;$('tform').classList.add('hide');$('tempty').classList.remove('hide');$('tprev').innerHTML='';drawTList();drawPList()};

// ---- view: setari ----
const sf=[['w','sW'],['h','sH'],['pad','sPad'],['font','sFont'],['min','sMin'],['footer','sFooter'],['lot','sLot']];
function loadSet(){sf.forEach(([k,i])=>$(i).value=db.settings[k]);$('sLogo').checked=db.settings.logo!==false}
$('btnSaveSet').onclick=()=>{sf.forEach(([k,i])=>db.settings[k]=['footer','lot'].includes(k)?$(i).value:+$(i).value);db.settings.logo=$('sLogo').checked;save();toast('Setări salvate');refreshPrev()};
$('btnExport').onclick=async()=>{
  if(!window.api){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,1)],{type:'application/json'}));a.download=`etichete-safiya-backup-${iso(new Date())}.json`;a.click();return}
  const r=await window.api.store.exportBackup(db);if(r.ok)toast('Backup salvat')};
const afterImport=d=>{db=d;if(!db.last)db.last={};save();loadSet();drawPList();drawTList();$('fLotBlank').checked=!!db.settings.lotBlank;$('fLotBlank').onchange();toast('Backup importat: '+d.templates.length+' produse')};
$('btnImport').onclick=async()=>{
  if(!window.api)return $('fileImp').click();
  const r=await window.api.store.importBackup();
  if(r.ok)afterImport(r.data);else if(!r.cancelled)toast('Fișier invalid: '+(r.error||''))};
$('fileImp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!d.templates||!d.settings)throw 0;afterImport(d)}catch(_){toast('Fișier invalid')}e.target.value=''};
$('btnFolder').onclick=()=>window.api?.store.openFolder();

// ---- imprimantă ----
async function loadPrinters(){
  const sel=$('sPrinter');
  if(!window.api){sel.innerHTML='<option>Doar în aplicația instalată</option>';return}
  const list=await window.api.print.printers();
  let cur=db.settings.printer||'';
  if(!cur){const h=list.find(p=>/hprt/i.test(p.name+' '+p.displayName));if(h){cur=h.name;db.settings.printer=cur;save()}}
  const opts=list.map(p=>`<option value="${esc(p.name)}">${esc(p.displayName)}${p.isDefault?' (implicită Windows)':''}</option>`);
  if(cur&&!list.some(p=>p.name===cur))opts.unshift(`<option value="${esc(cur)}">${esc(cur)} — negăsită</option>`);
  if(!cur)opts.unshift('<option value="">— alege imprimanta —</option>');
  sel.innerHTML=opts.join('')||'<option value="">Nicio imprimantă instalată</option>';
  sel.value=cur;
  $('printerHint').textContent=!list.length?'Nu am găsit nicio imprimantă instalată.':cur&&!list.some(p=>p.name===cur)?'Imprimanta salvată nu mai este disponibilă — alege alta.':!cur?'Nu am găsit automat o imprimantă HPRT — alege-o din listă.':'Etichetele se printează direct pe această imprimantă, fără fereastră de dialog.';
}
$('sPrinter').onchange=()=>{db.settings.printer=$('sPrinter').value;save();loadPrinters();toast('Imprimantă salvată')};
$('btnPrinters').onclick=()=>loadPrinters().then(()=>toast('Lista de imprimante reîncărcată'));
$('btnTest').onclick=async()=>{const r=await sendToPrinter(testLabelHTML());if(r.ok)toast('Eticheta de test a fost trimisă')};
$('btnTestDlg').onclick=async()=>{const r=await sendToPrinter(testLabelHTML(),{dialog:true});if(r.ok)toast('Eticheta de test a fost trimisă')};

// ---- view: istoric ----
let hist=[];
const hRows=()=>{const f=$('hFrom').value,t=$('hTo').value,p=$('hProd').value;
  return hist.filter(h=>{const d=h.ts.slice(0,10);return(!f||d>=f)&&(!t||d<=t)&&(!p||h.product===p)}).sort((a,b)=>b.ts.localeCompare(a.ts))};
async function loadHist(){
  hist=window.api?await window.api.history.list():[];
  const cur=$('hProd').value;
  $('hProd').innerHTML='<option value="">Toate produsele</option>'+[...new Set(hist.map(h=>h.product))].sort((a,b)=>a.localeCompare(b,'ro')).map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
  $('hProd').value=cur;drawHist();
}
function drawHist(){
  const rows=hRows();const shown=rows.slice(0,1000);
  $('hBody').innerHTML=shown.map(h=>`<tr><td>${ro(h.ts.slice(0,10))} ${h.ts.slice(11,16)}</td><td>${esc(h.product)}</td><td>${h.blank?'<i>casete goale</i>':ro(h.prod)}</td><td>${h.blank?'<i>casete goale</i>':ro(h.exp)}</td><td>${h.blank?'<i>casete goale</i>':esc(h.lot)}</td><td>${h.copies}</td><td>${esc(h.printer||'')}</td></tr>`).join('')||'<tr><td colspan="7" class="hint">Nicio printare în perioada aleasă.</td></tr>';
  $('hSum').textContent=window.api?`${rows.length} printări · ${rows.reduce((a,h)=>a+h.copies,0)} etichete${rows.length>shown.length?' (se afișează primele 1000; exportul CSV le conține pe toate)':''}`:'Istoricul este disponibil doar în aplicația instalată.';
}
['hFrom','hTo','hProd'].forEach(i=>$(i).onchange=drawHist);
$('btnHAll').onclick=()=>{$('hFrom').value='';$('hTo').value='';drawHist()};
$('btnCsv').onclick=async()=>{const rows=hRows();if(!rows.length)return toast('Nu există printări de exportat');const r=await window.api.history.exportCsv(rows);if(r.ok)toast('CSV salvat: '+rows.length+' rânduri')};
$('hFrom').value=addDays(iso(new Date()),-30);$('hTo').value=iso(new Date());

// ---- nav ----
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
  ['print','tpl','hist','set'].forEach(v=>$('v-'+v).classList.toggle('hide',v!==b.dataset.v));
  if(b.dataset.v==='print'){drawPList();refreshPrev()}
  if(b.dataset.v==='tpl'){drawTList();if(tsel)tPrev()}
  if(b.dataset.v==='set'){loadSet();loadPrinters();$('paperHelp').innerHTML=paperHelp()}
  if(b.dataset.v==='hist')loadHist();
});
window.addEventListener('resize',()=>{refreshPrev();if(tsel)tPrev()});

// start
$('fProd').value=iso(new Date());
drawPList();refreshPrev();loadSet();setPage();$('search').focus();
$('paperHelp').innerHTML=paperHelp();
loadPrinters();
})();
