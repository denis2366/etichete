// Puntea dintre fereastră și procesul principal (contextIsolation: true).
// API-ul se completează pe etape: stocare (etapa 2), printare (etapa 3), istoric (etapa 5).
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('api', {
  isElectron: true,
});
