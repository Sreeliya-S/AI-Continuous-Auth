const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  nativeImage,
  screen,
  shell,
  systemPreferences,
} = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let alertWindow;
let tray;
let inputHelper;
let permissionPoll;

// Status of system-wide (outside the app) input capture, mirrored to the renderer.
let globalInputStatus = { active: false, source: 'none', needsPermission: false };

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

function sendToMain(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function setGlobalInputStatus(status) {
  globalInputStatus = { ...globalInputStatus, ...status };
  sendToMain('global-input-status', globalInputStatus);
  updateTrayMenu();
}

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
  // When the user leaves the app (minimise, hide, or switch to another app),
  // the renderer moves to the monitoring dashboard so checks keep running.
  mainWindow.on('minimize', () => sendToMain('app-minimized'));
  mainWindow.on('hide', () => sendToMain('app-minimized'));
  mainWindow.on('blur', () => sendToMain('app-minimized'));
  mainWindow.on('focus', () => hideAlert());
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (process.platform === 'darwin' && app.dock) app.dock.show();
  mainWindow.show();
  mainWindow.restore();
  mainWindow.focus();
}

// ---------------------------------------------------------------------------
// Tray / menu-bar status
// ---------------------------------------------------------------------------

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
  let icon = nativeImage.createFromBitmap(pixels, { width, height, scaleFactor: 1 });
  if (process.platform === 'darwin') icon = icon.resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('BioAuth AI');
  tray.on('click', showMainWindow);
  updateTrayMenu();
}

function updateTrayMenu() {
  if (!tray) return;
  const captureLabel = globalInputStatus.active
    ? 'System-wide monitoring: ON'
    : globalInputStatus.needsPermission
    ? 'System-wide monitoring: needs permission'
    : 'System-wide monitoring: OFF';
  const items = [
    { label: 'Open BioAuth AI', click: showMainWindow },
    { type: 'separator' },
    { label: captureLabel, enabled: false },
  ];
  if (globalInputStatus.needsPermission) {
    items.push({ label: 'Grant Accessibility permission…', click: openPermissionSettings });
  }
  items.push({ type: 'separator' }, { label: 'Quit', click: () => { app.isQuiting = true; app.quit(); } });
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

// ---------------------------------------------------------------------------
// System-wide input capture
//
// Only timing information and key *categories* (character / backspace / other)
// leave this process. Which key was pressed is never forwarded, so this is a
// behavioural-timing sensor, not a keylogger.
// ---------------------------------------------------------------------------

function startGlobalInput() {
  if (process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)) {
    // Prompts once with the macOS dialog, then waits for the user to tick the box.
    systemPreferences.isTrustedAccessibilityClient(true);
    setGlobalInputStatus({ active: false, source: 'none', needsPermission: true });
    clearInterval(permissionPoll);
    permissionPoll = setInterval(() => {
      if (systemPreferences.isTrustedAccessibilityClient(false)) {
        clearInterval(permissionPoll);
        startGlobalInput();
      }
    }, 2000);
    return;
  }

  try {
    startUiohook();
    setGlobalInputStatus({ active: true, source: 'uiohook', needsPermission: false });
  } catch (err) {
    console.error('[global-input] uiohook unavailable:', err.message);
    if (process.platform === 'win32') {
      startPowerShellHelper();
      // The fallback lacks pointer coordinates, hold times and key types, so it is
      // not a full replacement: in-app listeners stay on and the helper only
      // contributes activity from other apps (see startPowerShellHelper).
      setGlobalInputStatus({ active: false, source: 'powershell', needsPermission: false });
    } else {
      setGlobalInputStatus({ active: false, source: 'none', needsPermission: false });
    }
  }
}

function startUiohook() {
  const { uIOhook, UiohookKey } = require('uiohook-napi');

  const K = UiohookKey;
  const charKeys = new Set([
    K.Space, K.Comma, K.Period, K.Slash, K.Semicolon, K.Quote, K.BracketLeft,
    K.BracketRight, K.Backslash, K.Minus, K.Equal, K.Backquote,
  ]);
  for (const name of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    if (K[name] !== undefined) charKeys.add(K[name]);
  }

  const pressedAt = new Map();
  let lastMouseSent = 0;

  uIOhook.on('keydown', (e) => {
    if (pressedAt.has(e.keycode)) return; // ignore auto-repeat while a key is held
    const t = Date.now();
    pressedAt.set(e.keycode, t);
    if (e.metaKey || e.ctrlKey) return; // shortcuts are not typing rhythm
    const kind = e.keycode === K.Backspace ? 'backspace' : charKeys.has(e.keycode) ? 'char' : 'other';
    if (kind === 'other') return;
    sendToMain('global-input', { type: 'keyboard', keyDown: true, kind, t });
  });

  uIOhook.on('keyup', (e) => {
    const down = pressedAt.get(e.keycode);
    pressedAt.delete(e.keycode);
    if (down === undefined || e.metaKey || e.ctrlKey) return;
    if (e.keycode !== K.Backspace && !charKeys.has(e.keycode)) return;
    sendToMain('global-input', { type: 'keyboard', keyUp: true, holdMs: Date.now() - down, t: Date.now() });
  });

  uIOhook.on('mousemove', (e) => {
    const t = Date.now();
    if (t - lastMouseSent < 30) return; // ~33 samples/s is plenty for speed/curvature
    lastMouseSent = t;
    sendToMain('global-input', { type: 'mouse', move: true, x: e.x, y: e.y, t });
  });

  uIOhook.on('mousedown', () => sendToMain('global-input', { type: 'click', down: true, t: Date.now() }));
  uIOhook.on('mouseup', () => sendToMain('global-input', { type: 'click', up: true, t: Date.now() }));

  uIOhook.on('wheel', (e) => {
    sendToMain('global-input', {
      type: 'scroll',
      move: true,
      delta: Math.abs((e.rotation || 0) * (e.amount || 1)),
      t: Date.now(),
    });
  });

  uIOhook.start();
  app.on('before-quit', () => {
    try { uIOhook.stop(); } catch {}
  });
}

function startPowerShellHelper() {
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
      setTimeout(startPowerShellHelper, 1500);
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
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) continue; // in-app listeners cover this
        if (input.type === 'mouse' && (input.x === undefined || input.y === undefined)) continue;
        sendToMain('global-input', { ...input, kind: input.type === 'keyboard' ? 'char' : undefined, t: Date.now() });
      } catch {}
    }
  });
}

function openPermissionSettings() {
  if (process.platform === 'darwin') {
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
  }
}

// ---------------------------------------------------------------------------
// Floating alert overlay: shown on top of whatever app the user is in.
// ---------------------------------------------------------------------------

const ALERT_WIDTH = 400;

function createAlertWindow() {
  alertWindow = new BrowserWindow({
    width: ALERT_WIDTH,
    height: 150,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'alert-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  alertWindow.setAlwaysOnTop(true, 'screen-saver');
  alertWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  alertWindow.loadFile(path.join(__dirname, 'alert.html'));
}

function positionAlert(height) {
  if (!alertWindow || alertWindow.isDestroyed()) return;
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { x, y, width } = display.workArea;
  alertWindow.setBounds({
    x: Math.round(x + width - ALERT_WIDTH - 16),
    y: Math.round(y + 16),
    width: ALERT_WIDTH,
    height: Math.round(height),
  });
}

function showAlert(payload) {
  // Inside the app the in-page warning is enough; the overlay is for when the
  // user is working somewhere else.
  const appInFront = mainWindow && mainWindow.isVisible() && mainWindow.isFocused();
  if (appInFront && !payload.force) return;
  if (!alertWindow || alertWindow.isDestroyed()) createAlertWindow();
  positionAlert(150);
  const send = () => {
    alertWindow.webContents.send('alert-data', payload);
    alertWindow.showInactive();
  };
  if (alertWindow.webContents.isLoading()) {
    alertWindow.webContents.once('did-finish-load', send);
  } else {
    send();
  }
}

function hideAlert() {
  if (alertWindow && !alertWindow.isDestroyed()) alertWindow.hide();
}

ipcMain.on('show-alert', (_event, payload) => showAlert(payload || {}));
ipcMain.on('hide-alert', hideAlert);
ipcMain.on('alert-size', (_event, height) => positionAlert(height));
ipcMain.on('alert-action', (_event, action) => {
  hideAlert();
  if (action === 'open') showMainWindow();
});

// ---------------------------------------------------------------------------
// Renderer requests
// ---------------------------------------------------------------------------

ipcMain.handle('get-global-input-status', () => globalInputStatus);
ipcMain.on('open-permission-settings', openPermissionSettings);

ipcMain.on('trust-status', (_event, status) => {
  if (!tray || !status) return;
  const score = Math.round(status.score ?? 0);
  if (process.platform === 'darwin') {
    tray.setTitle(status.monitoring ? ` ${score}%` : '', { fontType: 'monospacedDigit' });
  }
  tray.setToolTip(
    `BioAuth AI — trust ${score}% · risk ${status.risk || 'LOW'} · warnings ${status.warnings ?? 0}/3`,
  );
});

ipcMain.on('show-verification-window', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  hideAlert();
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  showMainWindow();
  mainWindow.moveTop();
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  if (process.platform === 'darwin') app.focus({ steal: true });
});

ipcMain.on('set-verification-visible', (_event, visible) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setAlwaysOnTop(!visible ? false : true, 'screen-saver');
  if (!visible) mainWindow.setVisibleOnAllWorkspaces(false);
});

app.whenReady().then(() => {
  createWindow();
  createTray();
  createAlertWindow();
  startGlobalInput();
  mainWindow.webContents.on('did-finish-load', () => {
    sendToMain('global-input-status', globalInputStatus);
  });
  mainWindow.show();
});

app.on('activate', showMainWindow);
app.on('window-all-closed', (event) => event.preventDefault());
app.on('before-quit', () => {
  app.isQuiting = true;
  clearInterval(permissionPoll);
  if (inputHelper && !inputHelper.killed) inputHelper.kill();
});
