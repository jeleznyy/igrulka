const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');

if (process.argv.includes('--uncapped')) {
  app.commandLine.appendSwitch('disable-frame-rate-limit');
  app.commandLine.appendSwitch('disable-gpu-vsync');
}

app.whenReady().then(() => {
  const win = new BrowserWindow({
    title: 'Сбой ритма',
    backgroundColor: '#111312',
    frame: false,
    fullscreen: true,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'dist', 'index.html'));
  ipcMain.on('quit-game', () => app.quit());
});

app.on('window-all-closed', () => app.quit());
