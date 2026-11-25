// Utilitare comune (fereastra principală și fereastra de printare)
const uid=()=>Math.random().toString(36).slice(2,10);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rich=s=>esc(s).replace(/\*([^*]+)\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

// ---- date ----
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const ro=s=>{if(!s)return'';const[y,m,d]=s.split('-');return`${d}.${m}.${y}`};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+Number(n));return iso(d)};
const lotFrom=(fmt,s)=>{if(!fmt||!s)return'';const d=parse(s);const start=new Date(d.getFullYear(),0,0);const doy=Math.floor((d-start)/864e5);
  return fmt.replace(/AAAA/g,d.getFullYear()).replace(/NNN/g,String(doy).padStart(3,'0')).replace(/ZZ/g,String(d.getDate()).padStart(2,'0')).replace(/LL/g,String(d.getMonth()+1).padStart(2,'0')).replace(/AA/g,String(d.getFullYear()).slice(2))};
