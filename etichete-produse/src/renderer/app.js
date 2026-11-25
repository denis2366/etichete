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
  settings:{w:60,h:58,pad:2,font:7,min:3.6,footer:'Produs pentru S.C. Bastet Trading SRL\nTel: +40 766 059 959 · Str. Popa Nan nr. 119, București',lot:'',logo:true},
  templates:PRODUSE_INITIALE.map(p=>({id:uid(),expTxt:'Expiră la:',weight:'',extra:'Nu conține carne de porc sau derivate din carne de porc',...p,days:p.days===''?'':String(p.days)})),
  last:{}
});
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
function doPrint(jobs){
  setPage();
  let html='';let warn=[];
  for(const j of jobs){
    const t=db.templates.find(x=>x.id===j.tid);if(!t)continue;
    const {f,ok}=measure(t,j);if(!ok)warn.push(t.name);
    const one=labelHTML(t,j,db.settings).replace('class="lbl" style="','class="lbl" style="font-size:'+f+'pt;');
    html+=one.repeat(Math.max(1,+j.copies||1));
  }
  if(!html)return toast('Nimic de printat');
  if(warn.length)toast('Atenție: textul nu încape complet la '+warn.join(', '));
  $('printArea').innerHTML=html;
  setTimeout(()=>window.print(),50);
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
{const lb=$('fLotBlank');try{lb.checked=localStorage.getItem('lotBlank')==='1'}catch(e){}
 const dis=()=>['fProd','fExp','fLot'].forEach(i=>$(i).disabled=lb.checked);const sync=()=>{dis();try{localStorage.setItem('lotBlank',lb.checked?'1':'0')}catch(e){};refreshPrev()};lb.onchange=sync;dis()}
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
$('btnExport').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,1)],{type:'application/json'}));a.download=`etichete-kompus-backup-${iso(new Date())}.json`;a.click()};
$('btnImport').onclick=()=>$('fileImp').click();
$('fileImp').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!d.templates||!d.settings)throw 0;db=d;save();loadSet();drawPList();drawTList();toast('Backup importat: '+d.templates.length+' produse')}catch(_){toast('Fișier invalid')}e.target.value=''};

// ---- nav ----
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
  ['print','tpl','set'].forEach(v=>$('v-'+v).classList.toggle('hide',v!==b.dataset.v));
  if(b.dataset.v==='print'){drawPList();refreshPrev()}
  if(b.dataset.v==='tpl'){drawTList();if(tsel)tPrev()}
  if(b.dataset.v==='set')loadSet();
});
window.addEventListener('resize',()=>{refreshPrev();if(tsel)tPrev()});

// start
$('fProd').value=iso(new Date());
drawPList();refreshPrev();loadSet();setPage();$('search').focus();
})();
