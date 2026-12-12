// The only things the page can ask of the Windows app: the update status, a check, and a switch to the new version.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('appUpdate', {
  state: () => ipcRenderer.invoke('update:state'), check: () => ipcRenderer.invoke('update:check'), apply: () => ipcRenderer.invoke('update:apply'),
  started: () => ipcRenderer.send('update:started'), openPage: () => ipcRenderer.send('update:page'), onState: f => ipcRenderer.on('update:state', (e, s) => f(s)),
});
