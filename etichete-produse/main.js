// Procesul principal Electron — „Etichete Safiya”
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const storage = require('./src/main/storage');
const history = require('./src/main/history');
const printing = require('./src/main/printing');
const windowState = require('./src/main/window-state');

const DEV = process.argv.includes('--dev');
let win = null;

// Interfață în română (formatul datei în câmpurile de tip dată: zz.ll.aaaa).
app.commandLine.appendSwitch('lang', 'ro');
// Pentru teste: un folder de date separat.
if (process.env.ETICHETE_USER_DATA) app.setPath('userData', process.env.ETICHETE_USER_DATA);

// O singură instanță: a doua pornire aduce fereastra existentă în față.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    const dir = app.getPath('userData');
    storage.init(dir);
    storage.backupNow(); // backup automat la fiecare pornire
    history.init(dir);
    registerIpc();
    Menu.setApplicationMenu(null);
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}

function createWindow() {
  const st = windowState.load(app.getPath('userData'));
  win = new BrowserWindow({
    x: st.x,
    y: st.y,
    width: st.width,
    height: st.height,
    minWidth: 900,
    minHeight: 600,
    title: 'Etichete Safiya',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#f4f5f2',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (st.maximized) win.maximize();
  windowState.track(win);
  win.once('ready-to-show', () => win.show());
  // Titlul rămâne fix, nu îl preia din <title>.
  win.on('page-title-updated', (e) => e.preventDefault());
  // Linkurile externe nu se deschid în aplicație.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (_e, input) => {
    if (DEV && input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools();
  });
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
  win.on('closed', () => { win = null; });
}

const today = () => storage.stamp().slice(0, 10);

function registerIpc() {
  // ---- stocare ----
  ipcMain.handle('store:load', () => storage.load());
  ipcMain.handle('store:save', (_e, data) => storage.save(data));
  ipcMain.handle('store:export', async (_e, data) => {
    const r = await dialog.showSaveDialog(win, {
      title: 'Exportă backup',
      defaultPath: `etichete-safiya-backup-${today()}.json`,
      filters: [{ name: 'Backup etichete (JSON)', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, cancelled: true };
    fs.writeFileSync(r.filePath, JSON.stringify(data, null, 1), 'utf8');
    return { ok: true, path: r.filePath };
  });
  ipcMain.handle('store:import', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Importă backup',
      properties: ['openFile'],
      filters: [{ name: 'Backup etichete (JSON)', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
    try {
      const data = storage.parseBackup(fs.readFileSync(r.filePaths[0], 'utf8'));
      storage.backupNow('_inainte-de-import'); // datele curente rămân într-un backup
      return { ok: true, data };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });
  ipcMain.handle('store:openFolder', () => shell.openPath(storage.dir));
  ipcMain.handle('store:info', () => storage.info());
  ipcMain.handle('history:status', () => history.status());

  // ---- printare ----
  ipcMain.handle('print:printers', () => printing.getPrinters(win.webContents));
  ipcMain.handle('print:labels', (_e, job) => printing.print(win.webContents, job));

  // ---- istoric ----
  ipcMain.handle('history:add', (_e, entries) => history.add(entries));
  ipcMain.handle('history:list', () => history.all());
  ipcMain.handle('history:exportCsv', async (_e, rows) => {
    const r = await dialog.showSaveDialog(win, {
      title: 'Exportă istoricul',
      defaultPath: `istoric-etichete-${today()}.csv`,
      filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, cancelled: true };
    fs.writeFileSync(r.filePath, history.toCsv(rows), 'utf8');
    return { ok: true, path: r.filePath };
  });
}
