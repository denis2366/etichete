// Fereastra ascunsă de printare: primește etichetele gata randate (cu fontul deja potrivit)
// și așteaptă fontul și logo-ul înainte de printare.
window.setLabels = async ({ html, w, h }) => {
  document.getElementById('pageStyle').textContent =
    `@page{size:${w}mm ${h}mm;margin:0}html,body{margin:0;padding:0;background:#fff}`;
  const area = document.getElementById('printArea');
  area.innerHTML = html;
  const sample = 'ĂÂÎȘȚăâîșț ABC abc 0123';
  await Promise.all([400, 600, 700].map((wt) => document.fonts.load(`${wt} 10pt "Archivo Narrow"`, sample).catch(() => {})));
  await Promise.all([...area.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  return true;
};
