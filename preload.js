// myoswin arayüzünün masaüstü tarafıyla konuştuğu köprü
const { contextBridge, ipcRenderer } = require('electron');

const on = (ch) => (f) => ipcRenderer.on(ch, (e, v) => f(v));

contextBridge.exposeInMainWorld('myos', {
  platform: process.platform,
  readSettings: () => ipcRenderer.invoke('settings:read'),
  writeSettings: (a) => ipcRenderer.invoke('settings:write', a),
  setProxy: (o) => ipcRenderer.invoke('proxy:set', o),
  clearProxy: () => ipcRenderer.invoke('proxy:clear'),
  checkIp: () => ipcRenderer.invoke('ip:check'),
  panic: () => ipcRenderer.send('panic'),
  onTrackers: on('trackers'),
  onDownload: on('download'),
  onOpenTab: on('open-tab'),
  onShortcut: on('shortcut'),
});
