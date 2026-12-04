'use strict';
const { contextBridge, webFrame, ipcRenderer } = require('electron');
const inv = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('phizyoDesktop', {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  openFile: inv('file:open'),
  backup: {
    config: inv('backup:config'), setEnabled: inv('backup:setEnabled'), chooseDir: inv('backup:chooseDir'), openDir: inv('backup:openDir'),
    begin: inv('backup:begin'), record: inv('backup:record'), commit: inv('backup:commit'), abort: inv('backup:abort'),
    read: inv('backup:read'), readBlob: inv('backup:readBlob'),
  },
});
try { webFrame.setVisualZoomLevelLimits(1, 1); } catch (_) {}
