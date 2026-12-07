// Ufuk OS arayüzünün Windows tarafıyla konuştuğu köprü
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ufuk', {
  desktop: true,
  setProxy: (o) => ipcRenderer.invoke('proxy:set', o),
  clearProxy: () => ipcRenderer.invoke('proxy:clear'),
  checkIp: () => ipcRenderer.invoke('ip:check'),
  onOpenTab: (f) => ipcRenderer.on('open-tab', (e, url) => f(url)),
  quit: () => ipcRenderer.send('app:quit'),
});
