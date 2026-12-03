'use strict';
// My Phizyo — Electron 22 shell (the last Electron that runs on Windows 7 / 8 / 8.1).
const { app, BrowserWindow, Menu, protocol, shell, session, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const SCHEME = 'app';
const HOST = 'phizyo';
const ORIGIN = `${SCHEME}://${HOST}`;
const WEB_ROOT = path.join(__dirname, '..', 'web');
const ICON = path.join(__dirname, 'icon.png');

// A fixed, privileged origin => localStorage / IndexedDB stay stable between versions.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

app.setAppUserModelId('com.phizyo.desktop');

let win = null;

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')) || {}; } catch (_) { return {}; }
}
function saveState() {
  if (!win || win.isDestroyed()) return;
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() }));
  } catch (_) {}
}
function visible(b) {
  return screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return b.x < a.x + a.width - 40 && b.x + b.width > a.x + 40 && b.y < a.y + a.height - 40 && b.y + b.height > a.y;
  });
}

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
    } catch (_) {
      callback({ error: -2 });
    }
  });
}

function buildMenu() {
  const tpl = [
    { label: 'File', submenu: [{ role: 'quit', label: 'Exit' }] },
    { label: 'Edit', submenu: [
      { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
    ] },
    { label: 'View', submenu: [
      { role: 'reload' }, { role: 'forceReload' }, { type: 'separator' },
      { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' },
      { role: 'togglefullscreen' },
      ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'toggleDevTools' }]),
    ] },
    { label: 'Help', submenu: [{
      label: 'About My Phizyo',
      click: () => dialog.showMessageBox(win, {
        type: 'info', title: 'My Phizyo', message: 'My Phizyo',
        detail: `Version ${app.getVersion()}\nElectron ${process.versions.electron} · Chromium ${process.versions.chrome}\n${process.platform} ${process.arch}`,
        buttons: ['OK'],
      }),
    }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

function createWindow() {
  const st = loadState();
  const opts = {
    width: 1180, height: 800, minWidth: 400, minHeight: 600,
    show: false, backgroundColor: '#111111', title: 'My Phizyo',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      spellcheck: false, devTools: !app.isPackaged,
    },
  };
  if (fs.existsSync(ICON)) opts.icon = ICON;
  if (st.width && st.height) {
    opts.width = Math.max(st.width, opts.minWidth);
    opts.height = Math.max(st.height, opts.minHeight);
    if (Number.isFinite(st.x) && Number.isFinite(st.y) && visible({ x: st.x, y: st.y, width: opts.width, height: opts.height })) {
      opts.x = st.x; opts.y = st.y;
    }
  }
  win = new BrowserWindow(opts);
  if (st.maximized) win.maximize();

  win.once('ready-to-show', () => win.show());
  win.on('close', saveState);
  win.on('closed', () => { win = null; });

  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => {
    if (!url.startsWith(ORIGIN + '/')) { e.preventDefault(); openExternalSafe(url); }
  });
  wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') wc.reload(); });
  wc.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) dialog.showErrorBox('My Phizyo', `Failed to load the app (${desc}).`);
  });
  wc.on('context-menu', (_e, p) => {
    const t = [];
    if (p.isEditable) t.push({ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' });
    else if (p.selectionText) t.push({ role: 'copy' });
    if (t.length) Menu.buildFromTemplate(t).popup({ window: win });
  });

  win.loadURL(`${ORIGIN}/index.html`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
  });

  app.whenReady().then(() => {
    registerAppProtocol();
    buildMenu();

    const allowed = new Set(['notifications', 'fullscreen', 'clipboard-sanitized-write']);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.has(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));

    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });

  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', e => e.preventDefault());
  });
  app.on('window-all-closed', () => app.quit());
}
