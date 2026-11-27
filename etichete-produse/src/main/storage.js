// Stocare în fișier JSON: userData/data.json (structura {settings, templates, last, nutV}).
// Backup automat la fiecare pornire în userData/backups (se păstrează ultimele 30).
const fs = require('fs');
const path = require('path');

const KEEP_BACKUPS = 30;
let dir, dataFile, backupDir;
let writing = Promise.resolve();

const stamp = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
};

// Scriere sigură: întâi într-un fișier temporar, apoi redenumire (nu rămâne un fișier pe jumătate scris).
// Pe Windows, antivirusul sau indexarea pot ține fișierul deschis câteva milisecunde (EPERM/EBUSY):
// reîncercăm redenumirea de câteva ori înainte să renunțăm.
function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; } catch (e) {
      if (i >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      const until = Date.now() + 40 * (i + 1);
      while (Date.now() < until) { /* pauză scurtă */ }
    }
  }
}

function init(userDataDir) {
  dir = userDataDir;
  dataFile = path.join(dir, 'data.json');
  backupDir = path.join(dir, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
}

// Copie datată a datelor (și a istoricului), apoi șterge copiile vechi.
function backupNow(suffix = '') {
  const s = stamp() + suffix;
  for (const name of ['data', 'history']) {
    const src = path.join(dir, name + '.json');
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(backupDir, `${name}-${s}.json`));
  }
  prune();
}

function prune() {
  for (const name of ['data', 'history']) {
    const files = fs.readdirSync(backupDir).filter((f) => f.startsWith(name + '-') && f.endsWith('.json')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - KEEP_BACKUPS))) {
      try { fs.unlinkSync(path.join(backupDir, f)); } catch (_) {}
    }
  }
}

const valid = (d) => d && typeof d === 'object' && Array.isArray(d.templates) && d.settings && typeof d.settings === 'object';

function load() {
  if (!fs.existsSync(dataFile)) return null; // prima pornire → datele implicite din PRODUSE_INITIALE
  try {
    const d = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (valid(d)) return d;
    throw new Error('structură invalidă');
  } catch (e) {
    // Fișier stricat: îl păstrăm deoparte și revenim la cel mai recent backup valid.
    try { fs.copyFileSync(dataFile, path.join(dir, `data-stricat-${stamp()}.json`)); } catch (_) {}
    const files = fs.readdirSync(backupDir).filter((f) => f.startsWith('data-')).sort().reverse();
    for (const f of files) {
      try {
        const d = JSON.parse(fs.readFileSync(path.join(backupDir, f), 'utf8'));
        if (valid(d)) return d;
      } catch (_) {}
    }
    return null;
  }
}

// Scrierile se fac pe rând, ca să nu se suprapună.
function save(data) {
  if (!valid(data)) return Promise.reject(new Error('Date invalide'));
  const text = JSON.stringify(data, null, 1);
  const p = writing.then(() => writeAtomic(dataFile, text));
  writing = p.catch(() => {});
  return p;
}

// Acceptă și backup-urile făcute cu versiunea din browser (aceeași structură).
function parseBackup(text) {
  const d = JSON.parse(text.replace(/^﻿/, ''));
  if (!valid(d)) throw new Error('Fișierul nu este un backup de etichete');
  return d;
}

// Informații pentru Setări: ultimul backup automat și câte sunt păstrate.
function info() {
  const files = fs.readdirSync(backupDir).filter((f) => f.startsWith('data-') && f.endsWith('.json')).sort();
  const last = files[files.length - 1];
  const m = last && last.match(/data-(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})/);
  return { dir, count: files.length, lastBackup: m ? `${m[1]}T${m[2]}:${m[3]}:${m[4]}` : '' };
}

module.exports = { init, backupNow, load, save, parseBackup, writeAtomic, stamp, info, get dir() { return dir; }, get backupDir() { return backupDir; } };
