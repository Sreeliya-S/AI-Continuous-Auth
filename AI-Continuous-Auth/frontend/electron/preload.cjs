const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  onGlobalInput: (callback) => {
    const listener = (_event, input) => callback(input);
    ipcRenderer.on('global-input', listener);
    return () => ipcRenderer.removeListener('global-input', listener);
  },
  getGlobalInputStatus: () => ipcRenderer.invoke('get-global-input-status'),
  onGlobalInputStatus: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('global-input-status', listener);
    return () => ipcRenderer.removeListener('global-input-status', listener);
  },
  openPermissionSettings: () => ipcRenderer.send('open-permission-settings'),
  showAlert: (payload) => ipcRenderer.send('show-alert', payload),
  hideAlert: () => ipcRenderer.send('hide-alert'),
  sendTrustStatus: (status) => ipcRenderer.send('trust-status', status),
  showVerificationWindow: () => ipcRenderer.send('show-verification-window'),
  setVerificationVisible: (visible) => ipcRenderer.send('set-verification-visible', visible),
  onAppMinimized: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('app-minimized', listener);
    return () => ipcRenderer.removeListener('app-minimized', listener);
  },
});
