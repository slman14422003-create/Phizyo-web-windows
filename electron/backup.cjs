'use strict';
// Automatic backup + document opening (IPC). One folder that is REPLACED on every run, so copies never pile up.
//   <dir>/MyPhizyo-AutoBackup/data.json      full export (importable with "Import")
//   <dir>/MyPhizyo-AutoBackup/files/...      every stored document + files/index.json
//   <dir>/MyPhizyo-AutoBackup/info.json      { at, files, bytes, sha256(data.json) }  -> checked before a restore
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BK_NAME = 'MyPhizyo-AutoBackup';
const OPEN_OK = /\.(pdf|jpe?g|png|gif|webp|bmp|tiff?|heic|txt|csv|rtf|docx?|xlsx?|pptx?|odt|ods|odp|mp4|webm|mov|mp3|wav|m4a)$/i;
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const safeName = (n, fb) => {
  let s = String(n || fb || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').replace(/[. ]+$/, '');
  if (!s) s = fb || 'file';
  return s.length > 120 ? s.slice(0, 120) : s;
};

function register({ app, ipcMain, dialog, shell, getWin, log, L }) {
  const cfgFile = () => path.join(app.getPath('userData'), 'backup-config.json');
  const defaultDir = () => path.join(app.getPath('documents'), 'My Phizyo Backup');
  const load = () => {
    let c = {};
    try { c = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) || {}; } catch (_) {}
    return { enabled: c.enabled !== false, dir: typeof c.dir === 'string' && c.dir ? c.dir : defaultDir(), lastAt: Number(c.lastAt) || 0, lastFiles: Number(c.lastFiles) || 0, lastBytes: Number(c.lastBytes) || 0 };
  };
  const save = c => {
    try { const tmp = cfgFile() + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(c)); fs.renameSync(tmp, cfgFile()); } catch (e) { log.warn('backup config save', e); }
  };
  const fin = dir => path.join(dir, BK_NAME), tmpD = dir => path.join(dir, BK_NAME + '.tmp'), oldD = dir => path.join(dir, BK_NAME + '.old');
  // newest COMPLETE backup whose data.json still matches its recorded hash (falls back to .old if a swap was interrupted)
  const current = dir => {
    for (const d of [fin(dir), oldD(dir)]) {
      try {
        const data = fs.readFileSync(path.join(d, 'data.json'));
        let info = null; try { info = JSON.parse(fs.readFileSync(path.join(d, 'info.json'), 'utf8')); } catch (_) {}
        if (info && info.sha256 && info.sha256 !== sha(data)) { log.warn('backup hash mismatch', d); continue; }
        return d;
      } catch (_) {}
    }
    return null;
  };
  let sess = null;

  // open a stored document with the default Windows app (allow-listed extensions only, never executables)
  ipcMain.handle('file:open', async (_e, f) => {
    try {
      const name = safeName(f && f.name, 'file');
      if (!OPEN_OK.test(name)) return { ok: false, error: 'type' };
      const dir = path.join(app.getPath('temp'), 'MyPhizyo-open', String(Date.now()) + Math.random().toString(36).slice(2, 6));
      fs.mkdirSync(dir, { recursive: true });
      const full = path.join(dir, name);
      fs.writeFileSync(full, Buffer.from(f.data));
      const err = await shell.openPath(full);
      return { ok: !err, error: err || '' };
    } catch (err) { log.warn('file:open', err); return { ok: false, error: String(err && err.message || err) }; }
  });

  ipcMain.handle('backup:config', () => load());
  ipcMain.handle('backup:setEnabled', (_e, on) => { const c = load(); c.enabled = !!on; save(c); return c; });
  ipcMain.handle('backup:chooseDir', async () => {
    const c = load();
    const r = await dialog.showOpenDialog(getWin(), { defaultPath: c.dir, properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return c;
    c.dir = r.filePaths[0]; save(c); return c;
  });
  ipcMain.handle('backup:openDir', async () => {
    const c = load(), cur = current(c.dir) || (fs.existsSync(c.dir) ? c.dir : null);
    if (!cur) return false;
    return !(await shell.openPath(cur));
  });

  ipcMain.handle('backup:begin', async (_e, json) => {
    try {
      if (typeof json !== 'string' || json.length < 2) throw new Error('bad data');
      const c = load();
      fs.mkdirSync(c.dir, { recursive: true });
      const tmp = tmpD(c.dir);
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(path.join(tmp, 'files'), { recursive: true });
      const buf = Buffer.from(json, 'utf8');
      fs.writeFileSync(path.join(tmp, 'data.json'), buf);
      sess = { dir: c.dir, tmp, index: [], bytes: buf.length, used: new Set(), n: 0, hash: sha(buf) };
      return { ok: true };
    } catch (err) { sess = null; log.warn('backup:begin', err); return { ok: false, error: String(err && err.message || err) }; }
  });
  // one stored record = metadata (blob fields replaced by markers) + its binary parts
  ipcMain.handle('backup:record', async (_e, rec) => {
    try {
      if (!sess) throw new Error('no session');
      const entry = { meta: rec && rec.meta, blobs: [] };
      for (const b of (rec && rec.blobs) || []) {
        const buf = Buffer.from(b.data instanceof ArrayBuffer ? new Uint8Array(b.data) : b.data);
        const base = safeName(b.name, 'file');
        let name = ++sess.n + '_' + base;
        while (sess.used.has(name.toLowerCase())) name = ++sess.n + '_' + base;
        sess.used.add(name.toLowerCase());
        fs.writeFileSync(path.join(sess.tmp, 'files', name), buf);
        sess.bytes += buf.length;
        entry.blobs.push({ field: String(b.field), file: name, type: String(b.type || ''), size: buf.length, sha256: sha(buf) });
      }
      sess.index.push(entry);
      return { ok: true };
    } catch (err) { log.warn('backup:record', err); return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:commit', async (_e, info) => {
    try {
      if (!sess) throw new Error('no session');
      const s = sess; sess = null;
      fs.writeFileSync(path.join(s.tmp, 'files', 'index.json'), JSON.stringify(s.index));
      const at = Date.now();
      fs.writeFileSync(path.join(s.tmp, 'info.json'), JSON.stringify({ at, app: 'My Phizyo', version: app.getVersion(), files: s.index.length, bytes: s.bytes, sha256: s.hash, ...(info || {}) }));
      // swap: the previous backup is replaced, never duplicated
      const f = fin(s.dir), o = oldD(s.dir);
      fs.rmSync(o, { recursive: true, force: true });
      if (fs.existsSync(f)) fs.renameSync(f, o);
      fs.renameSync(s.tmp, f);
      fs.rmSync(o, { recursive: true, force: true });
      const c = load(); c.lastAt = at; c.lastFiles = s.index.length; c.lastBytes = s.bytes; save(c);
      return { ok: true, at, files: s.index.length, bytes: s.bytes, dir: f };
    } catch (err) { log.warn('backup:commit', err); return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:abort', () => { if (sess) { try { fs.rmSync(sess.tmp, { recursive: true, force: true }); } catch (_) {} sess = null; } return true; });

  ipcMain.handle('backup:read', async () => {
    try {
      const c = load(), cur = current(c.dir);
      if (!cur) return { ok: false, error: 'none' };
      const json = fs.readFileSync(path.join(cur, 'data.json'), 'utf8');
      let index = [];
      try { index = JSON.parse(fs.readFileSync(path.join(cur, 'files', 'index.json'), 'utf8')) || []; } catch (_) {}
      return { ok: true, json, index, dir: cur };
    } catch (err) { log.warn('backup:read', err); return { ok: false, error: String(err && err.message || err) }; }
  });
  ipcMain.handle('backup:readBlob', async (_e, file) => {
    try {
      const c = load(), cur = current(c.dir);
      if (!cur) throw new Error('none');
      const root = path.join(cur, 'files'), full = path.normalize(path.join(root, String(file)));
      if (!full.startsWith(root + path.sep)) throw new Error('path');
      return { ok: true, data: new Uint8Array(fs.readFileSync(full)) };
    } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  });
}
module.exports = { register, safeName };
