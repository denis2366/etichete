// Puntea dintre fereastră și procesul principal (contextIsolation: true, fără nodeIntegration).
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('api', {
  isElectron: true,
  store: {
    load: call('store:load'),
    save: call('store:save'),
    exportBackup: call('store:export'),
    importBackup: call('store:import'),
    openFolder: call('store:openFolder'),
  },
  print: {
    printers: call('print:printers'),
    labels: call('print:labels'), // {html, w, h, printer, silent}
  },
  history: {
    add: call('history:add'),
    list: call('history:list'),
    exportCsv: call('history:exportCsv'),
  },
});
