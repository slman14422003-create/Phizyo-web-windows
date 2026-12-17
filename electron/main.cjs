'use strict';
// My Phizyo — Electron 22 shell (the last Electron that runs on Windows 7 / 8 / 8.1; also runs on 10 / 11, 32 + 64 bit).
const { app, BrowserWindow, Menu, protocol, shell, session, dialog, screen, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const log = require('./log.cjs');
const N = require('./native-i18n.cjs');
const backup = require('./backup.cjs');

const SCHEME = 'app', HOST = 'phizyo', ORIGIN = `${SCHEME}://${HOST}`;   // fixed origin => localStorage / IndexedDB survive every update
const WEB_ROOT = path.join(__dirname, '..', 'web');
const ICON = path.join(__dirname, 'icon.png');
const ACTIONS = new Set(['add-patient', 'today']);

// Keep the exact data folder of earlier versions (%APPDATA%\My Phizyo) whatever the package name is.
app.setName('My Phizyo');
app.setPath('userData', path.join(app.getPath('appData'), 'My Phizyo'));
log.init(path.join(app.getPath('userData'), 'logs'));
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
app.setAppUserModelId('com.phizyo.desktop');

// If the GPU process keeps crashing (old drivers, Windows 7) the next start uses software rendering.
const GPU_FLAG = path.join(app.getPath('userData'), 'disable-gpu.flag');
if (fs.existsSync(GPU_FLAG) || process.argv.includes('--disable-gpu-acceleration')) app.disableHardwareAcceleration();

process.on('uncaughtException', e => log.error('uncaughtException', e));
process.on('unhandledRejection', e => log.error('unhandledRejection', e));

let win = null, rendererReady = false, closing = false, flushing = false, flushSeq = 0;
const pending = [];

/* ------------------------------ persisted shell state ------------------------------ */
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')) || {}; } catch (_) { return {}; } };
let state = readState();
function writeState(patch) {
  state = { ...state, ...patch };
  try { const t = stateFile() + '.tmp'; fs.writeFileSync(t, JSON.stringify(state)); fs.renameSync(t, stateFile()); } catch (e) { log.warn('state write', e); }
}
function saveBounds() {
  if (!win || win.isDestroyed()) return;
  try { writeState({ ...win.getNormalBounds(), maximized: win.isMaximized() }); } catch (_) {}
}
const onScreen = b => screen.getAllDisplays().some(d => {
  const a = d.workArea;
  return b.x < a.x + a.width - 40 && b.x + b.width > a.x + 40 && b.y < a.y + a.height - 40 && b.y + b.height > a.y;
});

/* ------------------------------ language ------------------------------ */
function installerLang() {                      // written by the setup wizard (build/installer.nsh)
  try { return fs.readFileSync(path.join(process.resourcesPath, 'install-lang.txt'), 'utf8').trim(); } catch (_) { return null; }
}
const hintLang = () => N.toAppLang(installerLang() || app.getLocale());       // what the in-app setup wizard starts with
const shellLang = () => N.norm(state.lang) || N.norm(installerLang()) || N.norm(app.getLocale()) || 'en';
const L = k => N.make(shellLang())(k);

/* ------------------------------ helpers ------------------------------ */
function openExternalSafe(url) {
  try {
    const u = new URL(url);
    if (['http:', 'https:', 'mailto:', 'tel:', 'whatsapp:', 'sms:'].includes(u.protocol)) shell.openExternal(url);
  } catch (_) {}
}
function registerAppProtocol() {
  protocol.registerFileProtocol(SCHEME, (request, callback) => {
    try {
      const u = new URL(request.url);
      if (u.hostname !== HOST) return callback({ error: -6 });
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/' || rel === '') rel = '/index.html';
      const full = path.normalize(path.join(WEB_ROOT, rel));
      if (full !== WEB_ROOT && !full.startsWith(WEB_ROOT + path.sep)) return callback({ error: -10 });
      callback({ path: full });
    } catch (_) { callback({ error: -2 }); }
  });
}
const parseAction = argv => {
  for (const a of argv || []) { const m = /^--action=([\w-]+)$/.exec(a); if (m && ACTIONS.has(m[1])) return m[1]; }
  return null;
};
function sendAction(a) {
  if (!win || win.isDestroyed()) return;
  if (rendererReady) win.webContents.send('app:action', a); else pending.push(a);
}
function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

/* ------------------------------ menu / jump list / context menu ------------------------------ */
function buildMenu() {
  const go = (key, id) => ({ label: L(key), accelerator: `Alt+${id}`, registerAccelerator: false, click: () => sendAction('go:' + key) });
  const tpl = [
    { label: L('file'), submenu: [
      { label: L('backupNow'), click: () => sendAction('backup-now') },
      { label: L('openBackup'), click: () => sendAction('open-backup') },
      { type: 'separator' },
      { role: 'quit', label: L('exit') },
    ] },
    { label: L('edit'), submenu: [
      { role: 'undo', label: L('undo') }, { role: 'redo', label: L('redo') }, { type: 'separator' },
      { role: 'cut', label: L('cut') }, { role: 'copy', label: L('copy') }, { role: 'paste', label: L('paste') }, { role: 'selectAll', label: L('selectAll') },
    ] },
    { label: L('view'), submenu: [
      { role: 'zoomIn', label: L('zoomIn') }, { role: 'zoomOut', label: L('zoomOut') }, { role: 'resetZoom', label: L('zoomReset') }, { type: 'separator' },
      { role: 'togglefullscreen', label: L('fullscreen') },
      ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload', label: L('reload') }, { role: 'toggleDevTools' }]),
    ] },
    { label: L('go'), submenu: [go('home', 1), go('patients', 2), go('schedule', 3), go('protocols', 4), go('programs', 5), go('favorites', 6), go('settings', 7)] },
    { label: L('help'), submenu: [
      { label: L('guide'), click: () => sendAction('go:guide') },
      { label: L('openLogs'), click: () => { const d = log.dir(); if (d) shell.openPath(d); } },
      { type: 'separator' },
      { label: L('about'), click: showAbout },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}
function showAbout() {
  dialog.showMessageBox(win, {
    type: 'info', title: 'My Phizyo', message: 'My Phizyo', noLink: true, buttons: [L('ok')],
    detail: `${L('aboutVersion')}: ${app.getVersion()}\nElectron ${process.versions.electron} · Chromium ${process.versions.chrome}\n${process.platform} ${process.arch}\n${L('aboutData')}: ${app.getPath('userData')}`,
  });
}
function setTasks() {
  if (process.platform !== 'win32') return;
  try {
    app.setUserTasks([
      { program: process.execPath, arguments: '--action=add-patient', iconPath: process.execPath, iconIndex: 0, title: L('newPatient'), description: L('newPatient') },
      { program: process.execPath, arguments: '--action=today', iconPath: process.execPath, iconIndex: 0, title: L('todayTask'), description: L('todayTask') },
    ]);
  } catch (e) { log.warn('setUserTasks', e); }
}

/* ------------------------------ crash / hang handling ------------------------------ */
const crashes = [];
let hangShown = false;
function crashDialog() {
  const r = dialog.showMessageBoxSync(win && !win.isDestroyed() ? win : null, {
    type: 'error', title: 'My Phizyo', message: L('crashTitle'), detail: L('crashMsg'), noLink: true,
    buttons: [L('crashReload'), L('crashLogs'), L('exit')], defaultId: 0, cancelId: 2,
  });
  if (r === 1) { const d = log.dir(); if (d) shell.openPath(d); }
  if (r === 0) { app.relaunch(); }
  closing = true; app.exit(0);
}
let gpuCrashes = 0;
function hookProcessEvents() {
  app.on('child-process-gone', (_e, d) => {
    log.error('child-process-gone', d);
    if (d.type === 'GPU' && d.reason !== 'clean-exit' && ++gpuCrashes >= 2) { try { fs.writeFileSync(GPU_FLAG, String(Date.now())); log.warn('GPU disabled for next start'); } catch (_) {} }
  });
}

/* ------------------------------ window ------------------------------ */
function flushRenderer() {
  return new Promise(res => {
    if (flushing) return res();
    flushing = true;
    const id = ++flushSeq;
    const done = () => { clearTimeout(tm); ipcMain.removeListener('app:flushed', on); flushing = false; res(); };
    const on = (_e, rid) => { if (rid === id) done(); };
    const tm = setTimeout(done, 4000);                    // never block the exit longer than this
    ipcMain.on('app:flushed', on);
    try { win.webContents.send('app:before-close', id); } catch (_) { done(); }
  });
}
function createWindow() {
  const opts = {
    width: 1280, height: 800, minWidth: 960, minHeight: 620,
    show: false, backgroundColor: /^#[0-9a-f]{6}$/i.test(state.bg || '') ? state.bg : '#191916', title: 'My Phizyo',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      allowRunningInsecureContent: false, spellcheck: false,
      devTools: !app.isPackaged || process.env.PHIZYO_DEVTOOLS === '1',
    },
  };
  if (fs.existsSync(ICON)) opts.icon = ICON;
  if (state.width && state.height) {
    opts.width = Math.max(state.width, opts.minWidth);
    opts.height = Math.max(state.height, opts.minHeight);
    if (Number.isFinite(state.x) && Number.isFinite(state.y) && onScreen({ x: state.x, y: state.y, width: opts.width, height: opts.height })) { opts.x = state.x; opts.y = state.y; }
  }
  win = new BrowserWindow(opts);
  win.on('leave-full-screen', () => win.maximize());

  let shown = false;
  const reveal = () => { if (!shown && win && !win.isDestroyed()) { shown = true; win.show(); win.setFullScreen?.(true); } };
  win.once('ready-to-show', reveal);
  setTimeout(reveal, 6000);                                // never stay invisible, whatever happens
  win.on('resize', saveBounds); win.on('move', saveBounds);
  win.on('close', e => {
    saveBounds();
    if (closing || !rendererReady) return;
    e.preventDefault();                                    // let the page write its pending changes first
    flushRenderer().then(() => { closing = true; if (win && !win.isDestroyed()) win.close(); });
  });
  win.on('closed', () => { win = null; rendererReady = false; });
  win.on('unresponsive', () => {
    if (hangShown) return;
    hangShown = true;
    const r = dialog.showMessageBoxSync(win, { type: 'warning', title: 'My Phizyo', message: L('hangTitle'), detail: L('hangMsg'), noLink: true, buttons: [L('hangWait'), L('hangReload')], defaultId: 0, cancelId: 0 });
    hangShown = false;
    if (r === 1 && win && !win.isDestroyed()) win.webContents.reload();
  });

  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) { e.preventDefault(); openExternalSafe(url); } });
  wc.on('did-start-loading', () => { rendererReady = false; });
  wc.on('render-process-gone', (_e, d) => {
    log.error('render-process-gone', d);
    if (d.reason === 'clean-exit' || d.reason === 'killed') return;
    const now = Date.now();
    crashes.push(now);
    while (crashes.length && now - crashes[0] > 60000) crashes.shift();
    if (crashes.length > 3) crashDialog(); else wc.reload();
  });
  wc.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    log.error('did-fail-load', code, desc, url);
    dialog.showErrorBox(L('loadFail'), `${L('loadFailMsg')}\n(${desc})`);
  });
  wc.on('context-menu', (_e, p) => {
    const t = [];
    if (p.isEditable) t.push({ role: 'undo', label: L('undo') }, { role: 'redo', label: L('redo') }, { type: 'separator' }, { role: 'cut', label: L('cut') }, { role: 'copy', label: L('copy') }, { role: 'paste', label: L('paste') }, { role: 'selectAll', label: L('selectAll') });
    else if (p.selectionText) t.push({ role: 'copy', label: L('copy') });
    if (t.length) Menu.buildFromTemplate(t).popup({ window: win });
  });
  const act = parseAction(process.argv);
  win.loadURL(`${ORIGIN}/index.html${act ? '?action=' + act : ''}`);
}

/* ------------------------------ IPC ------------------------------ */
function registerIpc() {
  ipcMain.on('app:boot', e => {
    e.returnValue = { version: app.getVersion(), hintLang: hintLang(), uiLang: shellLang(), packaged: app.isPackaged, electron: process.versions.electron, chrome: process.versions.chrome, locale: app.getLocale(), dataDir: app.getPath('userData') };
  });
  ipcMain.on('app:ready', () => { rendererReady = true; for (const a of pending.splice(0)) sendAction(a); });
  ipcMain.on('app:setLang', (_e, l) => {
    const n = N.norm(l);
    if (!n || n === state.lang) return;
    writeState({ lang: n }); buildMenu(); setTasks();
  });
  ipcMain.on('app:setBg', (_e, c) => {
    if (!/^#[0-9a-f]{6}$/i.test(c || '')) return;
    writeState({ bg: c });
    if (win && !win.isDestroyed()) win.setBackgroundColor(c);
  });
  ipcMain.on('app:fullscreen', () => { if (win && !win.isDestroyed()) win.setFullScreen(!win.isFullScreen()); });
  ipcMain.handle('app:openLogs', async () => { const d = log.dir(); return d ? !(await shell.openPath(d)) : false; });
  backup.register({ app, ipcMain, dialog, shell, getWin: () => win, log, L });
}

/* ------------------------------ boot ------------------------------ */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    showWindow();
    const a = parseAction(argv);
    if (a) sendAction(a);
  });
  app.whenReady().then(() => {
    registerAppProtocol();
    registerIpc();
    hookProcessEvents();
    state = readState();
    buildMenu();
    setTasks();

    // the app is fully offline: refuse every remote request (defence in depth next to the page CSP)
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'ftp://*/*'] }, (_d, cb) => cb({ cancel: true }));
    const allowed = new Set(['notifications', 'fullscreen', 'clipboard-sanitized-write']);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.has(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
    session.defaultSession.on('will-download', (_e, item) => {
      try { item.setSaveDialogOptions({ title: L('saveAs'), defaultPath: path.join(app.getPath('documents'), backup.safeName(item.getFilename(), 'file')) }); } catch (_) {}
    });

    createWindow();
    log.info('started', app.getVersion(), 'electron', process.versions.electron, process.platform, process.arch, 'locale', app.getLocale());
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('web-contents-created', (_e, contents) => { contents.on('will-attach-webview', e => e.preventDefault()); });
  app.on('will-quit', () => { try { fs.rmSync(path.join(app.getPath('temp'), 'MyPhizyo-open'), { recursive: true, force: true }); } catch (_) {} });
  app.on('window-all-closed', () => app.quit());
}
