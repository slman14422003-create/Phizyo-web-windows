/*
 * Persistence layer: connects the PhzStore engine (js/store.js) to the app.
 *
 *  - save()/flushSave(): debounced, serialised writes of only what changed
 *  - multi-tab safety: Web Locks around writes, a BroadcastChannel message
 *    after every save, and a revision check inside the write transaction
 *  - storage health: persist(), quota estimate, QuotaExceededError handling
 *  - initStore(): load, verified migration from the legacy single blob,
 *    recovery from the latest snapshot
 *
 * UI for the banners, snapshot screen and diagnostics is in storage-ui.js.
 */
const REV_KEY = 'myphizyo.rev';
const TAB_ID = uid();
let saveTimer = 0;
let chain = Promise.resolve();
let recovered = false;
let idbKv = null;
let pState = { rev: 0, ser: new Map() };
let lsRev = 0;
let staleBlocked = false;
let inFlight = 0;
let externalRev = 0;
let syncChan = null;
let storageWarned = false;

/* ---------- saving ---------- */

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 250);
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  chain = chain.then(writeNow).catch(onSaveError);
  return chain;
}

/** Runs fn while holding the cross-tab write lock (plain call when unsupported). */
function withWriteLock(fn) {
  if (navigator.locks && navigator.locks.request) {
    return navigator.locks.request('phz-write', fn);
  }
  return fn();
}

async function writeNow(reason) {
  if (staleBlocked) return;
  const why = typeof reason === 'string' ? reason : undefined;
  inFlight++;
  try {
    if (!idb) {
      writeLocal();
      return;
    }
    await withWriteLock(async () => {
      const r = await PhzStore.commit(idbKv, pState, db, {
        schema: SCHEMA,
        build: BUILD.id,
        writer: TAB_ID,
        snapshot: why
      });
      pState = { rev: r.rev, ser: r.ser };
      if (r.writes) announceSaved(r.rev);
    });
  } finally {
    inFlight--;
  }
}

/** localStorage fallback: whole-blob write, still guarded by a revision. */
function writeLocal() {
  const cur = Number(localStorage.getItem(REV_KEY)) || 0;
  if (PhzStore.isStale(cur, lsRev)) throw new PhzStore.StaleError(cur, lsRev);
  localStorage.setItem(KEY, JSON.stringify(db));
  lsRev = cur + 1;
  localStorage.setItem(REV_KEY, String(lsRev));
  announceSaved(lsRev);
}

const isQuotaError = e =>
  !!e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014 || /quota/i.test(e.message || ''));

function onSaveError(e) {
  if (window.phzNote) window.phzNote('save', (e && e.name) + ': ' + (e && e.message));
  if (e && e.name === 'StaleError') {
    staleBlocked = true;
    if (window.storeBanner) window.storeBanner('unsaved');
    return;
  }
  if (isQuotaError(e)) {
    if (window.storeQuotaFull) window.storeQuotaFull();
    else toast(t('err.storage'));
    return;
  }
  toast(t('err.storage'));
}

/* ---------- multi-tab ---------- */

const currentRev = () => (idb ? pState.rev : lsRev);

function announceSaved(rev) {
  try {
    if (syncChan) syncChan.postMessage({ t: 'saved', rev, tab: TAB_ID });
  } catch {}
}

/** True while the person is in the middle of something we must not replace. */
function isUserEditing() {
  return (
    (typeof modalStack !== 'undefined' && modalStack.length > 0) ||
    !!document.querySelector('#onboard') ||
    !!printState ||
    (typeof isTextField === 'function' && isTextField(document.activeElement))
  );
}

function onExternalChange(rev) {
  if (rev <= currentRev() || rev <= externalRev) return;
  externalRev = rev;
  const unsaved = !!saveTimer || inFlight > 0;
  if (unsaved) {
    staleBlocked = true;
    if (window.storeBanner) window.storeBanner('unsaved');
    return;
  }
  if (isUserEditing()) {
    if (window.storeBanner) window.storeBanner('changed');
    return;
  }
  reloadState(true);
}

/** Cheap poll so a missed broadcast (or no BroadcastChannel) is still caught. */
async function checkExternal() {
  if (!db || document.visibilityState === 'hidden') return;
  try {
    if (idb) {
      const meta = await idbKv.tx('r', ops => ops.get(PhzStore.K.meta));
      if (meta) onExternalChange(meta.rev);
    } else {
      onExternalChange(Number(localStorage.getItem(REV_KEY)) || 0);
    }
  } catch {}
}

function setupSync() {
  try {
    syncChan = new BroadcastChannel('phz-sync');
    syncChan.onmessage = e => {
      const m = e.data;
      if (m && m.t === 'saved' && m.tab !== TAB_ID) onExternalChange(Number(m.rev) || 0);
    };
  } catch {
    syncChan = null;
  }
  addEventListener('storage', e => {
    if (e.key === REV_KEY) onExternalChange(Number(e.newValue) || 0);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkExternal();
  });
  addEventListener('focus', checkExternal);
  addEventListener('pageshow', checkExternal);
  addEventListener('online', checkExternal);
}

/** Replaces the in-memory data with what is stored (used after another tab saved). */
function reloadState(auto) {
  chain = chain.then(async () => {
    try {
      if (idb) {
        const r = await PhzStore.load(idbKv);
        if (!r || r.broken) throw new Error('reload');
        db = migrate(r.db);
        pState = r.state;
      } else {
        db = migrate(readLegacy());
        lsRev = Number(localStorage.getItem(REV_KEY)) || 0;
      }
    } catch {
      toast(t('err.storage'));
      return;
    }
    staleBlocked = false;
    externalRev = 0;
    if (window.storeBannerHide) window.storeBannerHide();
    if (LANGS[db.settings.language] && db.settings.language !== lang) {
      try {
        await loadLang(db.settings.language);
        lang = db.settings.language;
      } catch {}
    }
    applyStatic();
    setTheme();
    if (page === 'patient-detail' && !db.patients.some(p => p.id === selectedId)) {
      page = 'patients';
      selectedId = null;
    }
    render();
    fillAcctMenu();
    if (auto) toast(t('st.synced'));
  });
  return chain;
}

/* ---------- storage health ---------- */

async function storageEstimate() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      if (e && e.quota) return { usage: e.usage || 0, quota: e.quota, pct: ((e.usage || 0) / e.quota) * 100 };
    }
  } catch {}
  return null;
}

async function checkStorageHealth() {
  const e = await storageEstimate();
  if (!e || e.pct < 80 || storageWarned) return e;
  storageWarned = true;
  if (window.storeBanner) window.storeBanner('quota80', { pct: Math.round(e.pct) });
  return e;
}

async function requestPersistence() {
  if (!navigator.storage) return;
  try {
    persisted = !!(navigator.storage.persisted && (await navigator.storage.persisted()));
    if (!persisted && navigator.storage.persist) persisted = !!(await navigator.storage.persist());
  } catch {}
}

/* ---------- init ---------- */

async function initStore() {
  try {
    idb = await idbOpen();
  } catch {
    idb = null;
  }
  if (idb) {
    idbKv = PhzStore.idbKV(() => idb);
    try {
      await withWriteLock(loadFromIdb);
    } catch (e) {
      if (window.phzNote) window.phzNote('init', e && e.message);
      idb = null;
      idbKv = null;
    }
  }
  if (!idb) {
    storeMode = 'ls';
    db = migrate(readLegacy());
    lsRev = Number(localStorage.getItem(REV_KEY)) || 0;
  }
  setupSync();
  await requestPersistence();
  whenIdle(checkStorageHealth);
  if (window.__errFlush) window.__errFlush();
}

async function loadFromIdb() {
  let r = await PhzStore.load(idbKv);
  if (r && r.broken) {
    /* Records are damaged: fall back to the newest healthy snapshot. */
    if (window.phzNote) window.phzNote('init', 'broken: ' + r.broken.join(',').slice(0, 120));
    const snap = await PhzStore.latestSnapshot(idbKv);
    if (!snap) throw new Error('broken store, no snapshot');
    db = migrate(snap.data);
    const rep = await PhzStore.replaceAll(idbKv, db, { schema: SCHEMA, build: BUILD.id, writer: TAB_ID });
    pState = { rev: rep.rev, ser: rep.ser };
    recovered = true;
    return;
  }
  if (r) {
    db = migrate(r.db);
    pState = r.state;
    if ((Number(r.meta.schema) || 0) < SCHEMA) await writeNow();
    return;
  }

  /* No per-record data yet: migrate the old blob (verified before it is removed). */
  const mig = await PhzStore.migrateLegacy(idbKv, { migrate, schema: SCHEMA, build: BUILD.id });
  if (mig) {
    db = migrate(mig.db);
    pState = mig.state;
    recovered = mig.from !== 'main';
    return;
  }

  /* Another tab may have finished a migration while we waited: never overwrite it. */
  r = await PhzStore.load(idbKv);
  if (r && !r.broken) {
    db = migrate(r.db);
    pState = r.state;
    return;
  }

  /* Brand new device, or data only in localStorage from the first app version. */
  const legacy = readLegacy();
  db = migrate(legacy);
  const rep = await PhzStore.replaceAll(idbKv, db, { schema: SCHEMA, build: BUILD.id, writer: TAB_ID });
  const back = await PhzStore.load(idbKv);
  if (!back || back.broken || back.db.patients.length !== db.patients.length) throw new Error('verify');
  pState = { rev: rep.rev, ser: rep.ser };
  if (legacy) {
    try {
      localStorage.setItem('myphizyo.migratedAt', String(Date.now()));
    } catch {}
  }
}

/* ---------- exit ---------- */

/* Flush when the page is hidden or going away, not only when the timer fires. */
function flushOnExit() {
  if (typeof commitPending === 'function') commitPending();
  if (saveTimer || inFlight) flushSave();
}
addEventListener('pagehide', flushOnExit);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushOnExit();
});

/* ---------- persistent error log ---------- */

let errTimer = 0;
window.__errFlush = () => {
  if (errTimer || !idbKv) return;
  errTimer = setTimeout(async () => {
    errTimer = 0;
    const batch = (window.__errq || []).splice(0);
    if (!batch.length || !idbKv) return;
    try {
      await PhzStore.appendLog(idbKv, batch, 100);
    } catch {}
  }, 3000);
};
