const { app, BrowserWindow } = require('electron');

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 750,
    title: 'zoom Workplace Pro',
    icon: 'icon.png',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false
    }
  });
  win.loadURL('https://github.io');
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
