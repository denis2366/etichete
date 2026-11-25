// Istoricul printărilor (trasabilitate): userData/history.json
const fs = require('fs');
const path = require('path');
const { writeAtomic } = require('./storage');

let file;
let list = [];

function init(dir) {
  file = path.join(dir, 'history.json');
  try { list = JSON.parse(fs.readFileSync(file, 'utf8')); if (!Array.isArray(list)) list = []; } catch (_) { list = []; }
}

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
  const s = String(v ?? '');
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

module.exports = { init, add, all, toCsv };
