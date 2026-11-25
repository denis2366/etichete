// Randarea etichetei și auto-fit — logica e identică cu Etichete-Safiya.html.
// Singura diferență: setările (S) se primesc ca parametru în loc să fie citite din db global,
// ca fișierul să poată fi folosit și în fereastra ascunsă de printare.
// ---- render eticheta ----
const unit=x=>{x=String(x??'').trim();return /\d$/.test(x)?x+' g':x};
function labelHTML(t,v,S){
  const kcal=x=>{x=String(x??'').trim();if(!x)return'';const m=x.match(/([\d.,]+)\s*kcal/i);if(m)return m[1]+' kcal';return /\d$/.test(x)?x+' kcal':x};
  const rows=[['Val. energ.',kcal(t.nEn),0],['Grăsime',unit(t.nFat),0],['-din care acizi grași',unit(t.nSat),1],['Carbohidrați',unit(t.nCarb),0],['-din care zaharuri',unit(t.nSug),1],['Proteine',unit(t.nProt),0],['Sare',unit(t.nSalt),0]];
  const nut=`<div class="nut"><div class="h">Valori nutriționale:<br>(per 100 g)</div><div class="gap"></div>${rows.map(r=>`<div class="r${r[2]?' s':''}"><span>${esc(r[0])}</span><span>${esc(r[1])||'&nbsp;'}</span></div>`).join('')}</div>`;
  return `<div class="lbl" style="width:${S.w}mm;height:${S.h}mm;padding:${S.pad}mm">
    <div class="top"><div class="n">${esc(t.name)}</div>${S.logo!==false?`<div class="logo"><img src="${LOGO}" alt="Safiya"></div>`:''}</div>
    ${t.ing?`<div class="ing">${rich(t.ing)}</div>`:''}
    ${t.extra?`<div class="nop">${rich(t.extra)}</div>`:''}
    ${t.store||v.weight?`<div class="st">${esc(t.store||'')}${t.store&&v.weight?' · ':''}${v.weight?'Cant. netă: '+esc(v.weight):''}</div>`:''}
    <div class="bot${nut?'':' full'}">${nut}
      <div class="dates">
        <div>Produs la:<div class="box">${ro(v.prod)||'&nbsp;'}</div></div>
        <div>${esc(t.expTxt||'Expiră la:')}<div class="box">${ro(v.exp)||'&nbsp;'}</div></div>
        <div>Lot:<div class="box">${esc(v.lot)||'&nbsp;'}</div></div>
      </div>
    </div>
    ${S.footer?`<div class="f">${rich(S.footer)}</div>`:''}
  </div>`;
}
// micșorează fontul până încape tot
const overflows=el=>{
  const L=el.getBoundingClientRect(),cs=getComputedStyle(el),p=parseFloat(cs.paddingLeft)||0,t=.5;
  const inside=(r,B,pad=0)=>r.right<=B.right-pad+t&&r.bottom<=B.bottom-pad+t&&r.left>=B.left+pad-t;
  for(const c of el.children)if(!inside(c.getBoundingClientRect(),L,p))return true;
  const kids=[...el.children];for(let i=1;i<kids.length;i++)if(kids[i].getBoundingClientRect().top<kids[i-1].getBoundingClientRect().bottom-t)return true;
  const bot=el.querySelector('.bot');
  if(bot){const B=bot.getBoundingClientRect();for(const c of bot.querySelectorAll('.nut,.dates,.box'))if(!inside(c.getBoundingClientRect(),B))return true;
    const ds=[...bot.querySelectorAll('.dates>div')];for(const d of ds){const r=d.getBoundingClientRect();if(r.bottom>B.bottom+t)return true}}
  const nut=el.querySelector('.nut');
  if(nut){const N=nut.getBoundingClientRect();for(const r of nut.querySelectorAll('.r,.h')){const R=r.getBoundingClientRect();if(R.bottom>N.bottom-1+t)return true;
    const sp=r.querySelectorAll('span');if(sp.length==2&&!r.classList.contains('e')){const a=sp[0].getBoundingClientRect(),b=sp[1].getBoundingClientRect();if(a.right>b.left-1||b.right>N.right-1)return true}}}
  return false};
function fit(el,S){
  let f=+S.font;
  el.style.fontSize=f+'pt';
  while(overflows(el)&&f>+S.min){f-=.1;el.style.fontSize=f+'pt'}
  if(f<+S.font){f=Math.max(+S.min,f-.25);el.style.fontSize=f+'pt'}
  return f;
}
