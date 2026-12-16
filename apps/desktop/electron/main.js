const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { printHtmlOrCurrent } = require('./printers/printer');

let mainWindow = null;
let backendServer = null;

function startEmbeddedBackend() {
  const { PORT } = require('../../backend/src/config/env');
  const { initDatabase } = require('../../backend/src/database/prisma');
  const backendApp = require('../../backend/src/app');

  return initDatabase().then(
    () =>
      new Promise((resolve) => {
        backendServer = backendApp.listen(PORT, '127.0.0.1', () => {
          console.log(`Embedded MediShop backend running on http://127.0.0.1:${PORT}`);
          resolve();
        });
      })
  );
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'MediShop Pharmacy POS & Inventory',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  if (isDev) {
    mainWindow.loadURL('http://127.0.0.1:5188');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('printer:list', async () => {
  if (!mainWindow) return [];
  return mainWindow.webContents.getPrintersAsync();
});

ipcMain.handle('printer:print', async (_event, options) => {
  return printHtmlOrCurrent(mainWindow, options);
});

app.whenReady().then(async () => {
  // In dev mode via concurrently, backend may already be running on 4500; in packaged mode start it embedded.
  if (app.isPackaged) {
    await startEmbeddedBackend();
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (backendServer) {
    backendServer.close();
  }
  if (process.platform !== 'darwin') app.quit();
});
