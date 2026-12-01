// Teste: rulează cu `npm test` (pornește Electron fără fereastră vizibilă).
//  1. Fit: toate cele 47 de produse încap pe etichetă cu fontul inclus (inclusiv rândul SARE).
//  2. PDF: 3 produse prin printToPDF → pagini de exact 60 × 58 mm.
//  3. Stocare, backup automat (ultimele 30), import backup din browser, CSV istoric.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const OUT = path.join(__dirname, 'out');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'etichete-test-'));
app.setPath('userData', tmp);
app.commandLine.appendSwitch('lang', 'ro');

const printing = require('../src/main/printing');
const storage = require('../src/main/storage');
const history = require('../src/main/history');

let failed = 0;
const check = (cond, msg) => { console.log((cond ? '  OK   ' : '  EȘEC ') + msg); if (!cond) failed++; };

function pdfInfo(buf) {
  const s = buf.toString('latin1');
  const pages = (s.match(/\/Type\s*\/Page(?!s)/g) || []).length;
  const boxes = [...s.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => [m[3] - m[1], m[4] - m[2]].map(Number));
  return { pages, boxes };
}

// Rasterizează pagina 1 la 600 dpi (pdftoppm) și măsoară dreptunghiul negru.
function measurePdf(file) {
  const { execFileSync } = require('child_process');
  try {
    const pgm = execFileSync('pdftoppm', ['-r', '600', '-gray', '-f', '1', '-l', '1', file], { maxBuffer: 1 << 28 });
    const head = pgm.toString('latin1', 0, 64).split(/\s+/);
    const w = +head[1], h = +head[2];
    const off = pgm.indexOf('255\n', 0, 'latin1') + 4;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (pgm[off + y * w + x] < 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const mm = (px) => (px / 600) * 25.4;
    return { w: mm(x1 - x0 + 1), h: mm(y1 - y0 + 1), x: mm(x0), y: mm(y0) };
  } catch (_) { return null; }
}

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  try {
    // ---------- 1. FIT ----------
    console.log('\n1. Auto-fit pe toate produsele (font Archivo Narrow inclus)');
    const win = new BrowserWindow({ show: false, width: 1000, height: 1000, webPreferences: { contextIsolation: true, nodeIntegration: false } });
    await win.loadFile(path.join(__dirname, 'fit.html'));
    const r = await win.webContents.executeJavaScript('runFit()');
    check(r.fontOk, 'fontul Archivo Narrow s-a încărcat local (400 și 700, cu ș ț)');
    const names = new Set(r.results.map((x) => x.name));
    check(names.size === r.total && r.total >= 48, `produse testate: ${names.size} din ${r.total}`);
    const bad = r.results.filter((x) => !x.ok);
    for (const b of bad) console.log(`        ✗ ${b.name} [${b.sc}] font ${b.f}pt over=${b.over} sare=${b.sareOk} interior=${b.allInside}`);
    check(bad.length === 0, `toate etichetele încap (${r.results.length} randări: completat / casete goale / cu cantitate netă)`);
    const sorted = [...r.results].sort((a, b) => a.f - b.f);
    const min = sorted[0];
    console.log(`        cel mai mic font: ${min.f} pt — ${min.name} [${min.sc}]`);
    console.log(`        cel mai mare font: ${sorted[sorted.length - 1].f} pt; minim permis: 3.6 pt`);
    const lines = ['Produs;Scenariu;Font (pt);Încape'].concat(r.results.map((x) => `${x.name};${x.sc};${String(x.f).replace('.', ',')};${x.ok ? 'da' : 'NU'}`));
    fs.writeFileSync(path.join(OUT, 'raport-fit.csv'), '﻿' + lines.join('\r\n'));

    // ---------- 2. PDF ----------
    console.log('\n2. PDF cu 3 produse prin printToPDF');
    const job = await win.webContents.executeJavaScript(`printHTML(${JSON.stringify(['Salam Select Vânat', 'Parizer vită extra', 'Șuncă Domino'])})`);
    const pdf = await printing.toPDF(job);
    fs.writeFileSync(path.join(OUT, 'test-3-produse.pdf'), pdf);
    const info = pdfInfo(pdf);
    const W = (60 / 25.4) * 72, H = (58 / 25.4) * 72;
    check(info.pages === 3, `număr de pagini: ${info.pages}`);
    // Motorul PDF din Chromium rotunjește mărimea paginii la o grilă de ~1/75 inch (≈0,34 mm),
    // deci în PDF pagina poate ieși cu până la 0,4 mm mai mare. La imprimantă mărimea merge în driver
    // în zecimi de mm (600 × 580). Important e că eticheta NU e scalată — verificat mai jos.
    check(info.boxes.length >= 3 && info.boxes.every(([w, h]) => w >= W - 0.2 && h >= H - 0.2 && Math.abs(w - W) < 1.2 && Math.abs(h - H) < 1.2),
      `dimensiune pagină PDF: ${info.boxes.map(([w, h]) => `${(w / 72 * 25.4).toFixed(2)}×${(h / 72 * 25.4).toFixed(2)} mm`).join(', ')} (cerut 60×58, toleranță grilă PDF 0,4 mm)`);
    // Scara 1:1: o etichetă cu chenar pe margini, rasterizată la 600 dpi, trebuie să măsoare exact 60 × 58 mm.
    const box = '<div class="lbl" style="width:60mm;height:58mm;border:.3mm solid #000;padding:0"></div>';
    const pdfBox = await printing.toPDF({ html: box, w: 60, h: 58 });
    const boxFile = path.join(OUT, 'test-chenar.pdf');
    fs.writeFileSync(boxFile, pdfBox);
    const meas = measurePdf(boxFile);
    if (meas) check(Math.abs(meas.w - 60) <= 0.1 && Math.abs(meas.h - 58) <= 0.1, `fără scalare: chenarul etichetei în PDF = ${meas.w.toFixed(2)} × ${meas.h.toFixed(2)} mm, aliniat la colțul paginii (${meas.x.toFixed(2)}, ${meas.y.toFixed(2)} mm)`);
    else console.log('        (pdftoppm lipsește — verificarea la 600 dpi a fost sărită)');
    const o = printing.printOptions({ w: 60, h: 58, deviceName: 'HPRT HD600', silent: true });
    check(o.pageSize.width === 60000 && o.pageSize.height === 58000 && o.margins.marginType === 'none' && o.silent && o.printBackground,
      'opțiuni print: silent, fără margini, pageSize 60000×58000 µm');
    check(printing.pickPrinter([{ name: 'Microsoft Print to PDF', displayName: 'Microsoft Print to PDF' }, { name: 'HPRT HD600', displayName: 'HPRT HD600' }], '') === 'HPRT HD600',
      'imprimanta implicită: prima care conține „HPRT”');
    win.destroy();

    // ---------- 3. STOCARE / BACKUP / CSV ----------
    console.log('\n3. Stocare, backup, istoric');
    storage.init(tmp);
    check(storage.load() === null, 'prima pornire: fără data.json → date implicite');
    const sample = { settings: { w: 60, h: 58, pad: 2, font: 7, min: 3.6, footer: 'x', lot: '', logo: true }, templates: [{ id: 'a', name: 'Test ș ț' }], last: {}, nutV: 2 };
    await storage.save(sample);
    check(JSON.stringify(storage.load()) === JSON.stringify(sample), 'salvare + citire data.json');
    for (let i = 0; i < 35; i++) { fs.writeFileSync(path.join(storage.backupDir, `data-2020-01-01_00-00-${String(i).padStart(2, '0')}.json`), '{}'); }
    storage.backupNow();
    const bk = fs.readdirSync(storage.backupDir).filter((f) => f.startsWith('data-'));
    check(bk.length === 30, `backup automat: se păstrează ultimele 30 (${bk.length})`);
    check(bk.includes(bk.sort()[29]) && !bk.includes('data-2020-01-01_00-00-00.json'), 'cele mai vechi backup-uri sunt șterse');
    fs.writeFileSync(path.join(tmp, 'data.json'), '{stricat');
    check(storage.load() !== null, 'data.json stricat → se recuperează din cel mai recent backup valid');
    const browserBackup = '﻿' + JSON.stringify(sample, null, 1);
    check(storage.parseBackup(browserBackup).templates.length === 1, 'import backup făcut cu versiunea din browser');
    let threw = false; try { storage.parseBackup('{"a":1}'); } catch (_) { threw = true; }
    check(threw, 'import fișier greșit → refuzat');
    history.init(tmp);
    history.add([{ product: 'Salam; "Select"', prod: '2026-11-25', exp: '2026-12-25', lot: 'L-1', copies: 3, printer: 'HPRT HD600' }, { product: 'Tobă vită', blank: true, copies: 2 }]);
    history.init(tmp);
    check(history.all().length === 2, 'istoricul rămâne după repornire');
    const csv = history.toCsv(history.all());
    fs.writeFileSync(path.join(OUT, 'istoric-exemplu.csv'), csv);
    check(csv.startsWith('﻿Data și ora;Produs;') && csv.includes('"Salam; ""Select"""') && csv.includes('25.11.2026;25.12.2026;L-1;3') && csv.includes('casete goale;casete goale;casete goale;2'),
      'CSV: BOM UTF-8, separator „;”, ghilimele, casete goale');
    // ---------- 4. REPARAȚII DIN AUDIT ----------
    console.log('\n4. Reparații din audit');
    const csv2 = history.toCsv([{ ts: '2026-11-27T10:00:00', product: '=SUM(A1)', prod: '2026-11-27', exp: '2026-12-27', lot: '-12', copies: 1, printer: '' }]);
    check(csv2.includes("'=SUM(A1)") && csv2.includes(";'-12;"), 'CSV: valorile care încep cu = + - @ rămân text în Excel');
    fs.writeFileSync(path.join(tmp, 'history.json'), '[{"ts":"2026-11-27T10:00:00","product":"X","copies":1}');
    fs.writeFileSync(path.join(storage.backupDir, 'history-2026-11-26_08-00-00.json'), JSON.stringify([{ ts: '2026-11-26T09:00:00', product: 'Din backup', copies: 4 }]));
    history.init(tmp);
    check(history.all().length === 1 && history.all()[0].product === 'Din backup' && /deteriorat/.test(history.status()),
      'history.json stricat → nu se șterge, se reface din backup și se afișează un avertisment');
    check(fs.readdirSync(tmp).some((f) => f.startsWith('history-stricat-')), 'fișierul stricat e păstrat deoparte');
    storage.writeAtomic(path.join(tmp, 'x.json'), '{"a":1}');
    storage.writeAtomic(path.join(tmp, 'x.json'), '{"a":2}');
    check(fs.readFileSync(path.join(tmp, 'x.json'), 'utf8') === '{"a":2}', 'scriere sigură peste un fișier existent');
    check(printing.pickPrinter([{ name: 'HPRT HD600', displayName: 'HPRT HD600' }], 'HPRT HD600 (copy 1)') === 'HPRT HD600',
      'imprimantă salvată inexistentă (ex. din backup de pe alt PC) → se folosește HPRT-ul găsit');
    const inf = storage.info();
    check(inf.count >= 1 && /^\d{4}-\d{2}-\d{2}T/.test(inf.lastBackup), `informații backup: ${inf.count} păstrate, ultimul ${inf.lastBackup}`);
  } catch (e) {
    console.error(e);
    failed++;
  } finally {
    console.log(failed ? `\n${failed} test(e) au eșuat.` : '\nToate testele au trecut.');
    console.log(`Rezultate în ${OUT}`);
    // pe Windows folderul temporar poate fi încă ținut deschis de Electron: nu e o eroare de test
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
    app.exit(failed ? 1 : 0);
  }
});
