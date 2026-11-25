// Printare directă: un BrowserWindow ascuns încarcă doar etichetele (același CSS și același font)
// și le trimite la imprimantă fără fereastra de dialog.
const { BrowserWindow } = require('electron');
const path = require('path');

const PRINT_HTML = path.join(__dirname, '..', 'print', 'print.html');

async function openLabels({ html, w, h }) {
  const win = new BrowserWindow({
    show: false,
    width: 800,
    height: 800,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  await win.loadFile(PRINT_HTML);
  await win.webContents.executeJavaScript(`window.setLabels(${JSON.stringify({ html, w, h })})`);
  return win;
}

// Opțiunile de printare: fără margini, fără scalare, pagina exact cât eticheta (în microni).
function printOptions({ w, h, deviceName, silent }) {
  const o = {
    silent: !!silent,
    printBackground: true,
    margins: { marginType: 'none' },
    pageSize: { width: Math.round(w * 1000), height: Math.round(h * 1000) },
    scaleFactor: 100,
    landscape: false,
  };
  if (deviceName) o.deviceName = deviceName;
  return o;
}

async function getPrinters(webContents) {
  try {
    const list = await webContents.getPrintersAsync();
    return list.map((p) => ({ name: p.name, displayName: p.displayName || p.name, isDefault: !!p.isDefault }));
  } catch (_) {
    return [];
  }
}

// Imprimanta salvată în setări; dacă lipsește, prima care conține „HPRT”.
function pickPrinter(printers, wanted) {
  if (wanted && printers.some((p) => p.name === wanted)) return wanted;
  const hprt = printers.find((p) => /hprt/i.test(p.name) || /hprt/i.test(p.displayName));
  return hprt ? hprt.name : '';
}

async function print(mainContents, { html, w, h, printer, silent }) {
  const printers = await getPrinters(mainContents);
  const deviceName = pickPrinter(printers, printer);
  if (silent && !deviceName) {
    return { ok: false, code: 'no-printer', reason: printers.length ? 'Imprimanta aleasă nu a fost găsită.' : 'Nu este instalată nicio imprimantă.' };
  }
  if (printer && deviceName !== printer && silent) {
    return { ok: false, code: 'no-printer', reason: `Imprimanta „${printer}” nu mai este disponibilă.` };
  }
  let win;
  try {
    win = await openLabels({ html, w, h });
    const res = await new Promise((resolve) => {
      win.webContents.print(printOptions({ w, h, deviceName, silent }), (success, failureReason) =>
        resolve({ ok: success, reason: failureReason || '' }));
    });
    if (!res.ok && /cancel/i.test(res.reason)) return { ok: false, code: 'cancelled', reason: res.reason };
    if (!res.ok) return { ok: false, code: 'failed', reason: res.reason || 'Eroare necunoscută', printer: deviceName };
    return { ok: true, printer: deviceName };
  } catch (e) {
    return { ok: false, code: 'failed', reason: e.message, printer: deviceName };
  } finally {
    if (win && !win.isDestroyed()) win.destroy();
  }
}

// PDF cu aceleași etichete și aceeași dimensiune de pagină (pentru verificare).
async function toPDF({ html, w, h }) {
  const win = await openLabels({ html, w, h });
  try {
    return await win.webContents.printToPDF({
      printBackground: true,
      pageSize: { width: w / 25.4, height: h / 25.4 }, // în inci
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      preferCSSPageSize: false,
      landscape: false,
    });
  } finally {
    win.destroy();
  }
}

module.exports = { print, toPDF, getPrinters, pickPrinter, printOptions };
