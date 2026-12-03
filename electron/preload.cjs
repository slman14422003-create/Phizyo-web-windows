'use strict';
const { contextBridge, webFrame } = require('electron');
contextBridge.exposeInMainWorld('phizyoDesktop', {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
});
try { webFrame.setVisualZoomLevelLimits(1, 1); } catch (_) {}
