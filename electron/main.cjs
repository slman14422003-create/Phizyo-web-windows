'use strict';
// My Phizyo — Electron 22 shell (the last Electron that runs on Windows 7 / 8 / 8.1).
const { app, BrowserWindow, Menu, protocol, shell, session, dialog, screen, ipcMain } = require('electron');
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


// ---------------------------------------------------------------------------
// Automatic daily backup (data + patient files). ONE folder that is replaced
// on every run, so copies never pile up.
//   <dir>/MyPhizyo-AutoBackup/data.json        full export (importable with "Import")
//   <dir>/MyPhizyo-AutoBackup/files/...        every stored file + files/index.json
// ---------------------------------------------------------------------------
const BK_NAME = 'MyPhizyo-AutoBackup';
const bkConfigFile = () => path.join(app.getPath('userData'), 'backup-config.json');
const bkDefaultDir = () => path.join(app.getPath('documents'), 'My Phizyo Backup');
function bkLoad() {
  let c = {};
  try { c = JSON.parse(fs.readFileSync(bkConfigFile(), 'utf8')) || {}; } catch (_) {}
  return {
    enabled: c.enabled !== false,                       // ON by default
    dir: typeof c.dir === 'string' && c.dir ? c.dir : bkDefaultDir(),
    lastAt: Number(c.lastAt) || 0,
    lastFiles: Number(c.lastFiles) || 0,
    lastBytes: Number(c.lastBytes) || 0,
  };
}
function bkSave(c) {
  try { fs.writeFileSync(bkConfigFile(), JSON.stringify(c)); } catch (_) {}
}
const bkFinal = dir => path.join(dir, BK_NAME);
const bkTmp = dir => path.join(dir, BK_NAME + '.tmp');
const bkOld = dir => path.join(dir, BK_NAME + '.old');
// the folder that holds the newest complete backup (falls back to .old if a swap was interrupted)
function bkCurrent(dir) {
  for (const d of [bkFinal(dir), bkOld(dir)]) if (fs.existsSync(path.join(d, 'data.json'))) return d;
  return null;
}
const safeName = (n, fb) => {
  let s = String(n || fb || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').replace(/[. ]+$/, '');
  if (!s) s = fb || 'file';
  return s.length > 120 ? s.slice(0, 120) : s;
};
let bkSess = null;

function registerBackupIpc() {
  // open a stored document with the default Windows app (allow-listed extensions only, never executables)
  ipcMain.handle('file:open', async (_e, f) => {
    try {
      const name = safeName(f && f.name, 'file');
      if (!/\.(pdf|jpe?g|png|gif|webp|bmp|tiff?|heic|txt|csv|rtf|docx?|xlsx?|pptx?|odt|ods|odp|mp4|webm|mov|mp3|wav|m4a)$/i.test(name)) return { ok: false, error: 'type' };
      const dir = path.join(app.getPath('temp'), 'MyPhizyo-open', String(Date.now()) + Math.random().toString(36).slice(2, 6));
      fs.mkdirSync(dir, { recursive: true });
      const full = path.join(dir, name);
      fs.writeFileSync(full, Buffer.from(f.data));
      const err = await shell.openPath(full);
      return { ok: !err, error: err || '' };
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:config', () => bkLoad());
  ipcMain.handle('backup:setEnabled', (_e, on) => { const c = bkLoad(); c.enabled = !!on; bkSave(c); return c; });
  ipcMain.handle('backup:chooseDir', async () => {
    const c = bkLoad();
    const r = await dialog.showOpenDialog(win, { defaultPath: c.dir, properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return c;
    c.dir = r.filePaths[0]; bkSave(c); return c;
  });
  ipcMain.handle('backup:openDir', async () => {
    const c = bkLoad();
    try { fs.mkdirSync(c.dir, { recursive: true }); } catch (_) {}
    const err = await shell.openPath(bkCurrent(c.dir) || c.dir);
    return !err;
  });

  ipcMain.handle('backup:begin', async (_e, json) => {
    try {
      if (typeof json !== 'string' || json.length < 2) throw new Error('bad data');
      const c = bkLoad();
      fs.mkdirSync(c.dir, { recursive: true });
      const tmp = bkTmp(c.dir);
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(path.join(tmp, 'files'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'data.json'), json);
      bkSess = { dir: c.dir, tmp, index: [], bytes: Buffer.byteLength(json), used: new Set(), n: 0 };
      return { ok: true };
    } catch (err) { bkSess = null; return { ok: false, error: String(err && err.message || err) }; }
  });
  // one stored record = metadata (blob fields replaced by markers) + its binary parts
  ipcMain.handle('backup:record', async (_e, rec) => {
    try {
      if (!bkSess) throw new Error('no session');
      const entry = { meta: rec && rec.meta, blobs: [] };
      for (const b of (rec && rec.blobs) || []) {
        const buf = Buffer.from(b.data instanceof ArrayBuffer ? new Uint8Array(b.data) : b.data);
        const base = safeName(b.name, 'file');
        let name = ++bkSess.n + '_' + base;
        while (bkSess.used.has(name.toLowerCase())) name = ++bkSess.n + '_' + base;
        bkSess.used.add(name.toLowerCase());
        fs.writeFileSync(path.join(bkSess.tmp, 'files', name), buf);
        bkSess.bytes += buf.length;
        entry.blobs.push({ field: String(b.field), file: name, type: String(b.type || ''), size: buf.length });
      }
      bkSess.index.push(entry);
      return { ok: true };
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:commit', async (_e, info) => {
    try {
      if (!bkSess) throw new Error('no session');
      const s = bkSess; bkSess = null;
      fs.writeFileSync(path.join(s.tmp, 'files', 'index.json'), JSON.stringify(s.index));
      const at = Date.now();
      fs.writeFileSync(path.join(s.tmp, 'info.json'), JSON.stringify({ at, app: 'My Phizyo', version: app.getVersion(), files: s.index.length, ...(info || {}) }));
      // swap: the previous backup is replaced, never duplicated
      const fin = bkFinal(s.dir), old = bkOld(s.dir);
      fs.rmSync(old, { recursive: true, force: true });
      if (fs.existsSync(fin)) fs.renameSync(fin, old);
      fs.renameSync(s.tmp, fin);
      fs.rmSync(old, { recursive: true, force: true });
      const c = bkLoad(); c.lastAt = at; c.lastFiles = s.index.length; c.lastBytes = s.bytes; bkSave(c);
      return { ok: true, at, files: s.index.length, bytes: s.bytes, dir: fin };
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:abort', () => { if (bkSess) { try { fs.rmSync(bkSess.tmp, { recursive: true, force: true }); } catch (_) {} bkSess = null; } return true; });

  ipcMain.handle('backup:read', async () => {
    try {
      const c = bkLoad(), cur = bkCurrent(c.dir);
      if (!cur) return { ok: false, error: 'none' };
      const json = fs.readFileSync(path.join(cur, 'data.json'), 'utf8');
      let index = [];
      try { index = JSON.parse(fs.readFileSync(path.join(cur, 'files', 'index.json'), 'utf8')) || []; } catch (_) {}
      return { ok: true, json, index, dir: cur };
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:readBlob', async (_e, file) => {
    try {
      const c = bkLoad(), cur = bkCurrent(c.dir);
      if (!cur) throw new Error('none');
      const root = path.join(cur, 'files'), full = path.normalize(path.join(root, String(file)));
      if (!full.startsWith(root + path.sep)) throw new Error('path');
      return { ok: true, data: new Uint8Array(fs.readFileSync(full)) };
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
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
    width: 1280, height: 800, minWidth: 960, minHeight: 600,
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
    registerBackupIpc();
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
  app.on('will-quit', () => { try { fs.rmSync(path.join(app.getPath('temp'), 'MyPhizyo-open'), { recursive: true, force: true }); } catch (_) {} });
  app.on('window-all-closed', () => app.quit());
}
