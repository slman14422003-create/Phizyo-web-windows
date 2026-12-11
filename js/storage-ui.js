/*
 * Storage UI: non-blocking banners (data changed in another tab, storage
 * nearly full), the quota-exceeded sheet, the "Restore from snapshot" screen
 * and the diagnostic report. The engine is in store.js, wiring in persist.js.
 */
const fmtStamp = ms =>
  new Date(ms).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/* ---------- banner ---------- */

function storeBannerHide() {
  const el = document.getElementById('storeBanner');
  if (el) el.remove();
}

function storeBanner(kind, o) {
  o = o || {};
  storeBannerHide();
  const el = document.createElement('div');
  el.id = 'storeBanner';
  el.className = 'store-banner';
  el.dataset.kind = kind;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  const msg = document.createElement('span');
  msg.className = 'sb-msg';
  msg.textContent =
    kind === 'unsaved' ? t('st.banner.unsaved')
    : kind === 'quota80' ? t('st.warn80', { pct: fmtN(o.pct || 80) })
    : t('st.banner.changed');
  el.append(msg);
  const add = (label, action, cls) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sb-btn' + (cls ? ' ' + cls : '');
    b.dataset.action = action;
    b.textContent = label;
    el.append(b);
  };
  if (kind === 'quota80') add(t('set.export'), 'export');
  else add(t('st.reload'), 'store-reload');
  if (kind === 'unsaved') add(t('st.downloadMine'), 'store-download', 'is-quiet');
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'sb-x';
  x.dataset.action = 'store-dismiss';
  x.setAttribute('aria-label', t('st.dismiss'));
  x.innerHTML = ico('close', 16);
  el.append(x);
  document.body.append(el);
}

/* ---------- raw export (works even when saving is blocked or storage is full) ---------- */

function exportRaw() {
  const blob = new Blob([JSON.stringify({ ...db, exportedAt: new Date().toISOString(), app: 'My Phizyo Web' }, null, 2)], {
    type: 'application/json'
  });
  downloadBlob(blob, 'myphizyo-copy-' + today() + '.json');
}

function storeQuotaFull() {
  if (document.getElementById('quotaSheet')) return;
  const body =
    '<div id="quotaSheet"><p class="confirm-msg">' + esc(t('st.quota.msg')) + '</p>' +
    '<div class="sheet-actions">' + btn(ico('download', 14) + ' ' + t('st.quota.export'), 'store-export-raw', 'small') + '</div></div>';
  openModal(t('st.quota.title'), body, { sheet: true, hideOk: true });
}

/* ---------- snapshots ---------- */

const snapReasonLabel = r => t('snap.reason.' + (['interval', 'shrink', 'migration', 'manual', 'pre-restore'].includes(r) ? r : 'interval'));

function snapRowHTML(m) {
  return (
    '<div class="snap-row"><div class="snap-main"><strong>' + esc(fmtStamp(m.ts)) + '</strong>' +
    '<span>' + esc(snapReasonLabel(m.reason)) + ' · ' + esc(tn('cnt.patients', m.counts ? m.counts.patients : 0)) +
    ' · ' + esc(fmtBytes(m.bytes)) + '</span></div>' +
    '<button type="button" class="btn secondary small" data-action="snap-restore" data-ts="' + m.ts + '">' + esc(t('snap.restore')) + '</button></div>'
  );
}

async function snapListHTML() {
  if (!idbKv) return '<p class="empty-note">' + esc(t('snap.na')) + '</p>';
  let list = [];
  try {
    list = await PhzStore.listSnapshots(idbKv);
  } catch {
    return '<p class="empty-note">' + esc(t('snap.na')) + '</p>';
  }
  if (!list.length) return '<p class="empty-note">' + esc(t('snap.empty')) + '</p>';
  return '<div class="snap-list">' + list.map(snapRowHTML).join('') + '</div>';
}

async function openSnapshots() {
  const body =
    '<p class="hint">' + esc(t('snap.intro')) + '</p><div id="snapBody" aria-live="polite">' + esc(t('st.loading')) + '</div>' +
    '<div class="sheet-actions">' + btn(ico('plus', 14) + ' ' + t('snap.now'), 'snap-now', 'secondary small') + '</div>';
  openModal(t('snap.title'), body, { sheet: true, hideOk: true });
  refreshSnapshots();
}

async function refreshSnapshots() {
  const el = document.getElementById('snapBody');
  if (el) el.innerHTML = await snapListHTML();
}

async function snapshotNowAction() {
  if (!idbKv) {
    toast(t('snap.na'));
    return;
  }
  await flushSave();
  try {
    const m = await PhzStore.snapshotNow(idbKv, pState, 'manual');
    toast(t(m ? 'snap.taken' : 'snap.same'));
  } catch {
    toast(t('snap.failed'));
  }
  refreshSnapshots();
}

async function restoreSnapshot(ts) {
  if (!idbKv) return;
  let data;
  let meta;
  try {
    const list = await PhzStore.listSnapshots(idbKv);
    meta = list.find(x => x.ts === ts);
    const raw = await PhzStore.readSnapshot(idbKv, ts);
    if (!raw || !meta) throw new Error('missing');
    data = migrate(PhzStore.snapshotToDb(raw));
  } catch {
    toast(t('snap.failed'));
    return;
  }
  const ok = await confirmDialog({
    title: t('snap.confirmTitle'),
    message: t('snap.confirm', {
      date: fmtStamp(ts),
      n: tn('cnt.patients', data.patients.length),
      cur: tn('cnt.patients', db.patients.length)
    }),
    ok: t('snap.restore'),
    danger: false
  });
  if (!ok) return;
  await flushSave();
  db = data;
  staleBlocked = false;
  chain = chain
    .then(() => writeNow('pre-restore'))
    .catch(onSaveError);
  await chain;
  while (modalStack.length) closeModal(modalStack[modalStack.length - 1]);
  applyStatic();
  setTheme();
  page = 'home';
  selectedId = null;
  render();
  toast(t('snap.restored'));
}

/* ---------- diagnostic report ---------- */

async function diagnosticReport() {
  const est = await storageEstimate();
  let saved = [];
  let snaps = [];
  if (idbKv) {
    try {
      saved = await PhzStore.readLog(idbKv);
    } catch {}
    try {
      snaps = await PhzStore.listSnapshots(idbKv);
    } catch {}
  }
  const errs = saved.concat(window.__errq || []).slice(-30);
  const mode = matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser';
  const on = v => (v ? 'yes' : 'no');
  const L = [];
  L.push('My Phizyo diagnostic report');
  L.push('Generated: ' + new Date().toISOString());
  L.push('Version: ' + APP_VERSION + ' (schema ' + SCHEMA + ')');
  L.push('Storage mode: ' + (idb ? 'IndexedDB per-record (v3)' : 'localStorage fallback') + ', persistent: ' + on(persisted));
  if (est) L.push('Quota: ' + fmtBytes(est.usage) + ' of ' + fmtBytes(est.quota) + ' (' + est.pct.toFixed(1) + '%)');
  L.push('Records: ' + db.patients.length + ' patients, ' + db.cases.length + ' cases, ' + db.programs.length + ' programs, ' + (db.files || []).length + ' files');
  L.push('Revision: ' + currentRev() + ', blocked by newer data: ' + on(staleBlocked));
  L.push('Snapshots: ' + snaps.length + (snaps[0] ? ', newest ' + new Date(snaps[0].ts).toISOString() : ''));
  L.push('Web Locks: ' + on(navigator.locks) + ', BroadcastChannel: ' + on(syncChan) + ', View Transitions: ' + on(document.startViewTransition));
  L.push('Display: ' + mode + ', language ' + lang + ', theme ' + (db.settings.theme || '') + ', palette ' + (db.settings.palette || '') + ', motion ' + (db.settings.reduceMotion || ''));
  L.push('Online: ' + on(navigator.onLine) + ', boot failures: ' + (window.PhzSafe ? window.PhzSafe.count() : 0));
  L.push('User agent: ' + navigator.userAgent);
  L.push('');
  L.push('Recent errors (' + errs.length + ')');
  errs.forEach(e => L.push(new Date(e.t).toISOString() + ' | ' + e.k + ' | ' + (e.p || '-') + ' | ' + e.m));
  return L.join('\n');
}

async function copyDiagnostics() {
  const text = await diagnosticReport();
  try {
    await navigator.clipboard.writeText(text);
    toast(t('diag.copied'));
    return;
  } catch {}
  openModal(
    t('diag.title'),
    '<p class="hint">' + esc(t('diag.copyFail')) + '</p><textarea class="diag-text" readonly rows="12" dir="ltr" id="diagText">' + esc(text) + '</textarea>',
    { sheet: true, hideOk: true }
  );
  const ta = document.getElementById('diagText');
  if (ta) ta.select();
}

/* ---------- settings rows and actions ---------- */

window.storageRows = () => [
  setRow({
    icon: 'database',
    title: t('snap.row'),
    sub: t('snap.rowSub'),
    ctl: btn(ico('clock', 14) + ' ' + t('snap.btn'), 'snap-open', 'secondary small')
  }),
  setRow({
    icon: 'info',
    title: t('diag.row'),
    sub: t('diag.rowSub'),
    ctl: btn(ico('clipboard', 14) + ' ' + t('diag.btn'), 'diag-copy', 'secondary small')
  })
];

Object.assign((window.APP_ACTS = window.APP_ACTS || {}), {
  'store-reload': () => reloadState(false),
  'store-download': exportRaw,
  'store-export-raw': exportRaw,
  'store-dismiss': storeBannerHide,
  'snap-open': openSnapshots,
  'snap-now': snapshotNowAction,
  'snap-restore': a => restoreSnapshot(Number(a.dataset.ts)),
  'diag-copy': copyDiagnostics
});
