/* ---------- Automatic daily backup (Windows desktop app) ----------
   Once per calendar day the app writes ONE backup folder (data + every stored document) and replaces the
   previous one, so copies never pile up. Needs window.phizyoDesktop.backup (Electron). The main process
   verifies a SHA-256 of data.json before a restore. */
const AB = { busy: false, cfg: null, tick: 0 };
const abApi = () => window.phizyoDesktop && window.phizyoDesktop.backup || null;
const abSameDay = (a, b) => {
  if (!a) return false;
  const x = new Date(a), y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};
const abIsBin = (v) => typeof Blob !== "undefined" && v instanceof Blob || v instanceof ArrayBuffer || ArrayBuffer.isView(v);
const abWhen = (ms) => fmtDate(ms) + " " + fmtTime(new Date(ms));
const abHasData = () => !!db && db.patients.length + db.cases.length + db.programs.length + (db.files || []).length > 0;

async function abReadFiles() {
  const s = await fileStore();
  if (!s) return [];
  return new Promise((res) => {
    try {
      const r = s.transaction("files").objectStore("files").getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => res([]);
    } catch {
      res([]);
    }
  });
}
async function abSplit(rec) {
  const meta = {}, blobs = [], base = String(rec.name || rec.fileName || rec.title || "file-" + rec.id);
  for (const [k, v] of Object.entries(rec)) {
    if (abIsBin(v)) {
      const isBlob = typeof Blob !== "undefined" && v instanceof Blob, isView = ArrayBuffer.isView(v);
      const data = isBlob ? await v.arrayBuffer() : isView ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v;
      blobs.push({ field: k, type: isBlob && v.type || rec.type || rec.mime || "", name: blobs.length ? k + "_" + base : base, data });
      meta[k] = { __bin: true, kind: isBlob ? "blob" : isView ? "view" : "buf" };
    } else meta[k] = v;
  }
  return { meta, blobs };
}

async function runAutoBackup(force) {
  const api = abApi();
  if (!api || AB.busy) return { ok: false, skipped: true };
  AB.busy = true;
  let prevAt = null;
  try {
    const cfg = await api.config();
    AB.cfg = cfg;
    if (!force && (!cfg.enabled || abSameDay(cfg.lastAt, Date.now()))) return { ok: true, skipped: true };
    if (!abHasData() && cfg.lastAt) return { ok: false, skipped: true, empty: true };   // never replace a good backup with an empty database
    prevAt = db.settings.lastBackupAt;
    db.settings.lastBackupAt = Date.now();
    await flushSave();
    const json = JSON.stringify({ ...db, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), app: "My Phizyo Web" });
    let r = await api.begin(json);
    if (!r || !r.ok) throw new Error(r && r.error || "begin");
    for (const rec of await abReadFiles()) {
      r = await api.record(await abSplit(rec));
      if (!r || !r.ok) throw new Error(r && r.error || "record");
    }
    r = await api.commit({ patients: db.patients.length });
    if (!r || !r.ok) throw new Error(r && r.error || "commit");
    save();
    AB.cfg = await api.config();
    abPaint();
    return r;
  } catch (e) {
    try {
      await api.abort();
    } catch {
    }
    if (prevAt !== null) {
      db.settings.lastBackupAt = prevAt;
      save();
    }
    return { ok: false, error: String(e && e.message || e) };
  } finally {
    AB.busy = false;
  }
}
function startAutoBackup() {
  if (!abApi()) return;
  const go = () => runAutoBackup(false).then((r) => {
    if (r && r.ok === false && !r.skipped) toast(t("ab.fail"));
  }).catch(() => {
  });
  setTimeout(go, 4000);                                          // shortly after launch
  clearInterval(AB.tick);
  AB.tick = setInterval(go, 20 * 60000);                         // catches midnight while the app stays open
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") go();
  });
}

/* settings row */
function abStateText() {
  const c = AB.cfg;
  if (c && !c.enabled) return t("ab.off");
  return c && c.lastAt ? t("ab.last", { d: abWhen(c.lastAt) }) : t("ab.never");
}
function abRow() {
  const c = AB.cfg, on = !c || c.enabled, ok = c && c.enabled && abSameDay(c.lastAt, Date.now());
  return setRow({
    icon: "database", title: t("ab.title"), sub: esc(t("ab.sub")) + '<br><bdi dir="ltr" id="abPath">' + esc(c ? c.dir : "") + "</bdi>", sid: "abState", state: esc(abStateText()), tone: ok ? "green" : "gold",
    ctl: btn(t("ab.now"), "ab-now", "small") + btn(on ? t("ab.turnOff") : t("ab.turnOn"), "ab-toggle", "secondary small") + btn(t("ab.change"), "ab-dir", "secondary small") + btn(t("ab.open"), "ab-open", "secondary small") + btn(t("ab.restore"), "ab-restore", "secondary small")
  });
}
function abPaint() {
  const api = abApi();
  if (!api || page !== "settings" || !$("#abState")) return;
  api.config().then((c) => {
    AB.cfg = c;
    const s = $("#abState"), p = $("#abPath"), ok = c.enabled && abSameDay(c.lastAt, Date.now());
    if (s) {
      s.textContent = abStateText();
      s.classList.toggle("green", ok);
      s.classList.toggle("gold", !ok);
    }
    if (p) p.textContent = c.dir;
  }).catch(() => {
  });
}
window.dskRows = () => abApi() ? [abRow()] : [];
const abFillUsage = fillUsage;
fillUsage = function() {
  abFillUsage();
  abPaint();
};

/* restore the newest automatic backup (data + documents) through the normal, validated restore flow */
async function abRestore() {
  const api = abApi();
  if (!api) return;
  const r = await api.read();
  if (!r || !r.ok) {
    toast(t("ab.noBackup"));
    return;
  }
  const file = new File([r.json], "auto-backup.json", { type: "application/json" });
  restoreFile(file, async () => {
    const recs = [];
    for (const e of r.index || []) {
      const rec = { ...e.meta };
      for (const b of e.blobs || []) {
        const rb = await api.readBlob(b.file);
        if (!rb || !rb.ok) continue;
        const kind = e.meta && e.meta[b.field] && e.meta[b.field].kind || "blob", u8 = rb.data instanceof Uint8Array ? rb.data : new Uint8Array(rb.data);
        rec[b.field] = kind === "buf" ? u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) : kind === "view" ? u8 : new Blob([u8], { type: b.type });
      }
      recs.push(rec);
    }
    const s = await fileStore();
    if (s && recs.length) await new Promise((res) => {
      const tx = s.transaction("files", "readwrite"), st = tx.objectStore("files");
      recs.forEach((rec) => {
        try {
          st.put(rec);
        } catch {
        }
      });
      tx.oncomplete = tx.onerror = tx.onabort = () => res();
    });
    if (page === "settings") render();
  });
}
Object.assign((window.APP_ACTS = window.APP_ACTS || {}), {
  "ab-now": async () => {
    toast(t("ab.running"));
    const r = await runAutoBackup(true);
    if (r.ok && !r.skipped) toast(t("ab.done", { n: fmtN(r.files || 0) }));
    else if (r.empty) toast(t("ab.empty"));
    else toast(t("ab.fail"));
    render();
  },
  "ab-toggle": async () => {
    const c = await abApi().config();
    AB.cfg = await abApi().setEnabled(!c.enabled);
    render();
    if (AB.cfg.enabled) runAutoBackup(false);
  },
  "ab-dir": async () => {
    AB.cfg = await abApi().chooseDir();
    render();
  },
  "ab-open": async () => {
    if (!await abApi().openDir()) toast(t("ab.noBackup"));
  },
  "ab-restore": abRestore
});
