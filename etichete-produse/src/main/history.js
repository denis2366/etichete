// Istoricul printărilor (trasabilitate): userData/history.json
const fs = require('fs');
const path = require('path');
const { writeAtomic } = require('./storage');

let file;
let list = [];

let problem = '';
// Un history.json stricat NU se suprascrie: se păstrează deoparte și se reia cel mai recent backup bun.
function init(dir) {
  file = path.join(dir, 'history.json');
  problem = '';
  list = [];
  if (!fs.existsSync(file)) return;
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(d)) throw new Error('format greșit');
    list = d;
  } catch (e) {
    const p2 = (n) => String(n).padStart(2, '0'), d = new Date();
    const keep = path.join(dir, `history-stricat-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.json`);
    try { fs.copyFileSync(file, keep); } catch (_) {}
    const bdir = path.join(dir, 'backups');
    const files = fs.existsSync(bdir) ? fs.readdirSync(bdir).filter((f) => f.startsWith('history-')).sort().reverse() : [];
    let restored = '';
    for (const f of files) {
      try { const b = JSON.parse(fs.readFileSync(path.join(bdir, f), 'utf8')); if (Array.isArray(b)) { list = b; restored = f; break; } } catch (_) {}
    }
    problem = `Fișierul de istoric era deteriorat (păstrat ca ${path.basename(keep)}). ` +
      (restored ? `Am refăcut istoricul din backup-ul ${restored}; printările de după acel backup lipsesc.` : 'Nu am găsit un backup bun; istoricul pornește gol.');
  }
}
const status = () => problem;

const p2 = (n) => String(n).padStart(2, '0');
const localTs = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;

function add(entries) {
  const ts = localTs();
  for (const e of entries || []) {
    list.push({
      ts,
      product: String(e.product || ''),
      prod: e.blank ? '' : String(e.prod || ''),
      exp: e.blank ? '' : String(e.exp || ''),
      lot: e.blank ? '' : String(e.lot || ''),
      blank: !!e.blank,
      copies: Math.max(1, Number(e.copies) || 1),
      printer: String(e.printer || ''),
    });
  }
  writeAtomic(file, JSON.stringify(list));
  return true;
}

const all = () => list;

// CSV pentru Excel: separator „;”, UTF-8 cu BOM, rânduri CRLF.
const roDate = (s) => (s ? s.slice(0, 10).split('-').reverse().join('.') : '');
const cell = (v) => {
  let s = String(v ?? '');
  // Excel ar citi „=…”, „+…”, „-…”, „@…” ca formulă: le prefixăm cu apostrof, ca să rămână text.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
function toCsv(rows) {
  const head = ['Data și ora', 'Produs', 'Data producției', 'Data expirării', 'Lot', 'Nr. etichete', 'Imprimantă'];
  const lines = [head.map(cell).join(';')];
  for (const r of rows) {
    lines.push([
      `${roDate(r.ts)} ${String(r.ts || '').slice(11, 16)}`,
      r.product,
      r.blank ? 'casete goale' : roDate(r.prod),
      r.blank ? 'casete goale' : roDate(r.exp),
      r.blank ? 'casete goale' : r.lot,
      r.copies,
      r.printer,
    ].map(cell).join(';'));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

module.exports = { init, add, all, toCsv, status };
