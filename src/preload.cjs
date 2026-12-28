const { contextBridge, ipcRenderer } = require('electron');

// The page gets these two requests and nothing else. Neither carries anything it was given.
contextBridge.exposeInMainWorld('labTest', {
  getFacts: () => ipcRenderer.invoke('get-facts'),
  startChecks: () => ipcRenderer.invoke('start-checks'),
});
