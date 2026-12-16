const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  apiBaseUrl: 'http://127.0.0.1:4500/api',
  listPrinters: () => ipcRenderer.invoke('printer:list'),
  printReceipt: (options) => ipcRenderer.invoke('printer:print', options),
});
