'use strict';
const { contextBridge, webFrame, ipcRenderer } = require('electron');
const inv = ch => (...a) => ipcRenderer.invoke(ch, ...a);
let boot = {};
try { boot = ipcRenderer.sendSync('app:boot') || {}; } catch (_) {}
const listeners = { action: new Set(), close: new Set() };
ipcRenderer.on('app:action', (_e, a) => listeners.action.forEach(f => { try { f(String(a)); } catch (_) {} }));
ipcRenderer.on('app:before-close', async (_e, id) => {
  for (const f of listeners.close) { try { await Promise.race([f(), new Promise(r => setTimeout(r, 3000))]); } catch (_) {} }
  ipcRenderer.send('app:flushed', id);
});
contextBridge.exposeInMainWorld('phizyoDesktop', {
  isDesktop: true,
  platform: process.platform, arch: process.arch,
  version: boot.version || '', hintLang: boot.hintLang || '', uiLang: boot.uiLang || '', locale: boot.locale || '',
  electron: boot.electron || '', chrome: boot.chrome || '', dataDir: boot.dataDir || '', packaged: !!boot.packaged,
  openFile: inv('file:open'),
  toggleFullscreen: () => ipcRenderer.send('app:fullscreen'),
  setLang: l => ipcRenderer.send('app:setLang', String(l || '')),
  setBg: c => ipcRenderer.send('app:setBg', String(c || '')),
  ready: () => ipcRenderer.send('app:ready'),
  openLogs: inv('app:openLogs'),
  onAction: cb => { if (typeof cb === 'function') listeners.action.add(cb); },
  onBeforeClose: cb => { if (typeof cb === 'function') listeners.close.add(cb); },
  backup: {
    config: inv('backup:config'), setEnabled: inv('backup:setEnabled'), chooseDir: inv('backup:chooseDir'), openDir: inv('backup:openDir'),
    begin: inv('backup:begin'), record: inv('backup:record'), commit: inv('backup:commit'), abort: inv('backup:abort'),
    read: inv('backup:read'), readBlob: inv('backup:readBlob'),
  },
});
try { webFrame.setVisualZoomLevelLimits(1, 3); } catch (_) {}
