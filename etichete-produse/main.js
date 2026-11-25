// Procesul principal Electron — „Etichete Safiya”
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

const DEV = process.argv.includes('--dev');
let win = null;

// Interfață în română (formatul datei în câmpurile de tip dată: zz.ll.aaaa).
app.commandLine.appendSwitch('lang', 'ro');

// O singură instanță: a doua pornire aduce fereastra existentă în față.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'Etichete Safiya',
    backgroundColor: '#f4f5f2',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once('ready-to-show', () => win.show());
  // Titlul rămâne fix, nu îl preia din <title>.
  win.on('page-title-updated', (e) => e.preventDefault());
  // Linkurile externe nu se deschid în aplicație.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (DEV) {
    win.webContents.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools();
    });
  }
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
  win.on('closed', () => { win = null; });
}
