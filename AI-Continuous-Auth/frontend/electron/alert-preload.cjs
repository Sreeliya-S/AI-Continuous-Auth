const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('alertAPI', {
  onData: (callback) => ipcRenderer.on('alert-data', (_event, data) => callback(data)),
  resize: (height) => ipcRenderer.send('alert-size', height),
  action: (name) => ipcRenderer.send('alert-action', name),
});
