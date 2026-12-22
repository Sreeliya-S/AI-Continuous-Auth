const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let tray;
let inputHelper;

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'BioAuth AI',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  const startUrl = process.env.ELECTRON_START_URL;
  if (startUrl) {
    mainWindow.loadURL(startUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on('minimize', () => {
    mainWindow.webContents.send('app-minimized');
  });
}

function createTray() {
  const width = 32;
  const height = 32;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const insideShield =
        y >= 4 &&
        y < 28 &&
        x >= 5 &&
        x < 27 &&
        (x + y) % 11 !== 0;
      pixels[offset] = insideShield ? 59 : 30;
      pixels[offset + 1] = insideShield ? 130 : 41;
      pixels[offset + 2] = insideShield ? 246 : 59;
      pixels[offset + 3] = 255;
    }
  }
  tray = new Tray(nativeImage.createFromBitmap(pixels, { width, height, scaleFactor: 1 }));
  const menu = Menu.buildFromTemplate([
    { label: 'Open BioAuth AI', click: () => {
      mainWindow.show();
      mainWindow.restore();
      mainWindow.focus();
    } },
    { label: 'Quit', click: () => { app.isQuiting = true; app.quit(); } },
  ]);
  tray.setToolTip('BioAuth AI');
  tray.setContextMenu(menu);
  tray.on('click', () => {
    mainWindow.show();
    mainWindow.restore();
    mainWindow.focus();
  });
}

function startInputHelper() {
  const helper = path.join(__dirname, 'windows-input-helper.ps1');
  inputHelper = spawn('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy', 'Bypass',
    '-File', helper,
  ], { windowsHide: true });

  inputHelper.stderr.on('data', (chunk) => {
    console.error('[input-helper]', chunk.toString().trim());
  });

  inputHelper.on('exit', (code) => {
    console.error('[input-helper] exited', code);
    if (!app.isQuiting && mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(startInputHelper, 1500);
    }
  });

  let buffer = '';
  inputHelper.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const input = JSON.parse(line);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('global-input', input);
        }
      } catch {}
    }
  });
}

ipcMain.on('show-verification-window', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.show();
  mainWindow.restore();
  mainWindow.moveTop();
  mainWindow.focus();
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
});

ipcMain.on('set-verification-visible', (_event, visible) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setAlwaysOnTop(!visible ? false : true, 'screen-saver');
});

app.whenReady().then(() => {
  createWindow();
  createTray();
  startInputHelper();
  mainWindow.show();
});

app.on('window-all-closed', (event) => event.preventDefault());
app.on('before-quit', () => {
  app.isQuiting = true;
  if (inputHelper && !inputHelper.killed) inputHelper.kill();
});
