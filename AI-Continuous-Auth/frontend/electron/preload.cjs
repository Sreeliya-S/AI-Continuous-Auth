const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  onGlobalInput: (callback) => {
    const listener = (_event, input) => callback(input);
    ipcRenderer.on('global-input', listener);
    return () => ipcRenderer.removeListener('global-input', listener);
  },
  showVerificationWindow: () => ipcRenderer.send('show-verification-window'),
  setVerificationVisible: (visible) => ipcRenderer.send('set-verification-visible', visible),
  onAppMinimized: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('app-minimized', listener);
    return () => ipcRenderer.removeListener('app-minimized', listener);
  },
});
