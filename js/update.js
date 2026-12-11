const upd = { reg: null, worker: null, applying: false, bar: null, hadController: false, pendingReload: false, snooze: 0, ov: null, fallback: 0 };
const remote = { id: null, timer: 0, busy: false, ok: true, level: "optional", min: "" };
/* Update codes come from version.json: level "optional" | "required" and
   minVersion. A required update cannot be snoozed; it waits only while the
   person is typing, then applies. */
const verParts = (v) => String(v || "0").split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
function cmpVer(a, b) {
  const x = verParts(a), y = verParts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}
const updRequired = () => remote.level === "required" || !!remote.min && cmpVer(BUILD.version, remote.min) < 0;
/* Loop guard: at most 3 automatic attempts per target build in 10 minutes.
   A CDN that serves a stale index next to a new version.json would otherwise
   reload the app forever. */
const UPD_TRY = "myphizyo.updTry";
function updTries(id) {
  try {
    const r = JSON.parse(sessionStorage.getItem(UPD_TRY) || "null");
    return r && r.id === id && Date.now() - r.t < 6e5 ? r.n : 0;
  } catch {
    return 0;
  }
}
function updNote(id) {
  try {
    sessionStorage.setItem(UPD_TRY, JSON.stringify({ id, n: updTries(id) + 1, t: Date.now() }));
  } catch {
  }
}
const updTarget = () => remote.id || (upd.worker ? "sw" : "reload");
const srcMode = () => BUILD.id === "dev" && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(location.hostname);
const canCheck = () => !window.phizyoDesktop && (BUILD.id !== "dev" || srcMode());
const src = { base: "", p: null };
function strHash(str) {
  let h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}
async function srcAssets(mode) {
  const r = await fetch("./index.html", { cache: mode });
  if (!r.ok) throw new Error("index");
  const h = await r.text();
  return { h, urls: [...h.matchAll(/(?:src|href)="((?:js|css|data)\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]) };
}
async function srcFingerprint(mode) {
  const { h, urls } = await srcAssets(mode);
  const parts = await Promise.all(urls.map(async (u) => {
    const r = await fetch(u, { cache: mode });
    if (!r.ok) throw new Error(u);
    return u + ":" + strHash(await r.text());
  }));
  return strHash(strHash(h) + "|" + parts.join("|"));
}
function srcBaseline() {
  if (!srcMode() || src.p) return src.p;
  src.p = srcFingerprint("default").then((f) => {
    src.base = f;
    return f;
  }).catch(() => {
    src.p = null;
    return "";
  });
  return src.p;
}
async function fetchRemoteBuild() {
  if (srcMode()) {
    try {
      await srcBaseline();
      const id = await srcFingerprint("no-store");
      remote.ok = true;
      return { id, version: BUILD.version, level: "optional", minVersion: "" };
    } catch {
      remote.ok = false;
      return null;
    }
  }
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    remote.ok = r.ok;
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.id === "string" ? j : null;
  } catch {
    remote.ok = false;
    return null;
  }
}
async function checkRemote() {
  if (remote.busy || !canCheck() || navigator.onLine === false) return false;
  remote.busy = true;
  try {
    const j = await fetchRemoteBuild();
    const cur = srcMode() ? src.base : BUILD.id;
    if (j && (!cur ? false : j.id !== cur)) {
      remote.id = j.id;
      remote.level = j.level === "required" ? "required" : "optional";
      remote.min = typeof j.minVersion === "string" ? j.minVersion : "";
      upd.pendingReload = true;
      return true;
    }
  } finally {
    remote.busy = false;
  }
  return false;
}
async function hardReload() {
  try {
    const r = await fetch("./index.html", { cache: "reload" });
    if (!r.ok) return false;
  } catch {
    return false;
  }
  try {
    await Promise.all(["./", "./sw.js", "./version.json"].map((u) => fetch(u, { cache: "reload" }).catch(() => {
    })));
  } catch {
  }
  if (srcMode()) {
    try {
      const { urls } = await srcAssets("reload");
      await Promise.all(urls.map((u) => fetch(u, { cache: "reload" }).catch(() => {
      })));
    } catch {
    }
  }
  try {
    if (window.caches) {
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k.startsWith("myphizyo-")).map((k) => caches.delete(k)));
    }
  } catch {
  }
  try {
    if (navigator.serviceWorker) {
      const rs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(rs.map((r) => r.unregister()));
    }
  } catch {
  }
  location.reload();
  return true;
}
function editingNow() {
  if (printState || $("#onboard")) return true;
  if (modalStack.some((m) => m.edit)) return true;
  const a = document.activeElement;
  return !!a && isTextField(a) && !!a.closest && !!a.closest("#app") && String(a.value || "").length > 0 && a.id !== "searchInput";
}
function hideUpdateBar() {
  if (upd.bar) {
    upd.bar.remove();
    upd.bar = null;
  }
}
function showUpdateOverlay() {
  if (upd.ov) return;
  const o = document.createElement("div");
  o.id = "updateOverlay";
  o.className = "upd-ov";
  o.setAttribute("role", "alert");
  o.setAttribute("aria-busy", "true");
  o.innerHTML = `<div class="upd-ov-in"><div class="brand-logo" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 25h9l5-12 8 24 6-17 4 5h7"/></svg></div><h2>${esc(t("upd.applying"))}</h2><p>${esc(t("upd.applyingSub"))}</p><div class="upd-prog" aria-hidden="true"><span></span></div></div>`;
  document.body.append(o);
  upd.ov = o;
}
function hideUpdateOverlay() {
  if (upd.ov) {
    upd.ov.remove();
    upd.ov = null;
  }
}
function showUpdateBar() {
  const req = updRequired();
  if (upd.bar || !req && Date.now() < upd.snooze) return;
  const b = document.createElement("div");
  b.id = "updateBar";
  b.className = "update-bar";
  b.setAttribute("role", "status");
  b.innerHTML = `<div class="upd-ic" aria-hidden="true">${ico("cloudup", 24)}</div><div class="upd-tx"><strong>${esc(t(req ? "upd.required" : "upd.ready"))}</strong><span>${esc(t(req ? "upd.requiredSub" : "upd.readySub"))}</span></div><div class="upd-act"><button type="button" class="btn small" data-u="go">${esc(t(upd.pendingReload && !upd.worker ? "upd.reload" : "update.now"))}</button>${req ? "" : `<button type="button" class="btn secondary small" data-u="later">${esc(t("upd.later"))}</button>`}</div>`;
  document.body.append(b);
  upd.bar = b;
  b.addEventListener("click", (e) => {
    if (e.target.closest("[data-u=go]")) applyUpdate(true);
    else if (e.target.closest("[data-u=later]")) {
      upd.snooze = Date.now() + 6e5;
      hideUpdateBar();
    }
  });
}
function applyFailed() {
  clearTimeout(upd.fallback);
  upd.applying = false;
  updating = false;
  hideUpdateOverlay();
  upd.snooze = Date.now() + 12e4;
  toast(t("upd.failed"));
  if (updRequired()) showUpdateBar();
}
async function applyUpdate(manual) {
  if (upd.applying) return;
  const w = upd.worker || upd.reg && upd.reg.waiting;
  const ready = !!w && w.state === "installed";
  if (navigator.onLine === false && !ready) {
    if (manual) toast(t("upd.offline"));
    return;
  }
  const target = updTarget();
  if (!manual && updTries(target) >= 3) {
    upd.snooze = Date.now() + 6e5;
    showUpdateBar();
    return;
  }
  updNote(target);
  upd.applying = true;
  updating = true;
  hideUpdateBar();
  while (modalStack.length) closeModal();
  showUpdateOverlay();
  commitPending();
  try {
    await flushSave();
    await writeNow("pre-update");
  } catch {
  }
  if (ready) {
    upd.fallback = setTimeout(async () => {
      if (!await hardReload()) applyFailed();
    }, 4500);
    try {
      w.postMessage({ type: "SKIP_WAITING" });
    } catch {
      clearTimeout(upd.fallback);
      if (!await hardReload()) applyFailed();
    }
    return;
  }
  if (upd.pendingReload && !remote.id) {
    location.reload();
    return;
  }
  if (!await hardReload()) applyFailed();
}
function tryApply() {
  if (upd.applying || !upd.worker && !upd.pendingReload) return;
  if (Date.now() < upd.snooze && !updRequired()) return;
  if (editingNow()) {
    showUpdateBar();
    return;
  }
  applyUpdate(false);
}
function updateSafePoint() {
  if (upd.worker || upd.pendingReload) setTimeout(tryApply, 60);
}
let lastSw = 0;
function checkUpdate() {
  if (!upd.reg) return Promise.resolve();
  const n = Date.now();
  if (n - lastSw < 6e5) return Promise.resolve();
  lastSw = n;
  return upd.reg.update().catch(() => {
  });
}
async function checkUpdateNow() {
  const el = $("#updState");
  if (window.phizyoDesktop) {
    toast(t("dsk.updInfo"));
    return;
  }
  const say = (k) => {
    if (el) el.textContent = t(k);
  };
  if (!canCheck()) {
    say("upd.na");
    toast(t("upd.na"));
    return;
  }
  say("upd.checking");
  upd.snooze = 0;
  let found = false;
  if (upd.reg) {
    try {
      await upd.reg.update();
    } catch {
    }
    await new Promise((r) => setTimeout(r, 600));
    if (upd.worker || upd.reg.waiting || upd.reg.installing) {
      if (upd.reg.waiting && !upd.worker) upd.worker = upd.reg.waiting;
      found = true;
    }
  }
  if (!found) found = await checkRemote();
  if (found) {
    say("update.msg");
    tryApply();
    if (upd.bar === null && !upd.applying) showUpdateBar();
  } else {
    say("upd.latest");
    toast(t("upd.latest"));
  }
}
function setupSW() {
  if (window.phizyoDesktop) return;
  if (srcMode()) srcBaseline();
  if (canCheck() && location.protocol !== "file:") {
    let last = 0, fails = 0;
    const poll = () => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      const now = Date.now();
      if (now - last < 6e5 * (1 + Math.min(fails, 5))) return;
      last = now;
      checkRemote().then((f) => {
        fails = remote.ok ? 0 : fails + 1;
        if (f) tryApply();
      });
    };
    document.addEventListener("visibilitychange", poll);
    addEventListener("online", poll);
    addEventListener("pageshow", (e) => {
      if (e.persisted) poll();
    });
    setInterval(poll, 9e5);
    setTimeout(poll, 1500 + Math.random() * 2500);
  }
  if (!("serviceWorker" in navigator) || location.protocol === "file:" || BUILD.id === "dev") return;
  upd.hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!upd.hadController) {
      upd.hadController = true;
      return;
    }
    if (updating) {
      location.reload();
      return;
    }
    upd.pendingReload = true;
    tryApply();
  });
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((reg) => {
    upd.reg = reg;
    const watch = (w) => {
      if (!w) return;
      w.addEventListener("statechange", () => {
        if (w.state === "installed" && navigator.serviceWorker.controller) {
          upd.worker = w;
          tryApply();
        }
      });
    };
    if (reg.waiting && navigator.serviceWorker.controller) {
      upd.worker = reg.waiting;
      tryApply();
    }
    reg.addEventListener("updatefound", () => watch(reg.installing));
    if (reg.installing) watch(reg.installing);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        checkUpdate();
        tryApply();
      }
    });
    addEventListener("online", () => checkUpdate());
    setInterval(() => {
      if (document.visibilityState === "visible") checkUpdate();
    }, 36e5);
    setInterval(() => {
      if (upd.worker || upd.pendingReload) tryApply();
    }, 2e4);
    checkUpdate();
  }).catch(() => {
  });
}
/* A tab that is older than the deployed build asks for chunks that no longer
   exist. Instead of a dead button, look for the new build and apply it. */
async function staleRecover() {
  if (!canCheck()) return;
  const found = upd.worker || upd.pendingReload || await checkRemote();
  if (!found) return;
  upd.snooze = 0;
  tryApply();
  if (!upd.applying) showUpdateBar();
}
async function showWhatsNew(force) {
  let data = null;
  try {
    const r = await fetch("data/whatsnew.json");
    if (r.ok) data = await r.json();
  } catch {
  }
  const items = data && data.items && (data.items[lang] || data.items.en || data.items.ar);
  if (!Array.isArray(items) || !items.length) {
    if (force) toast(t("upd.na"));
    return;
  }
  openModal(t("new.title"), `<p class="muted" style="margin:0 0 .6rem">${t("new.ver", { v: esc(APP_VERSION) })}</p><ul class="new-list">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`, { hideOk: true, sheet: true });
}
function whatsNewOnce() {
  if (BUILD.id === "dev") return;
  let seen = null;
  try {
    seen = localStorage.getItem("myphizyo.seenBuild");
  } catch {
  }
  const hadData = db.settings.onboarded || db.patients.length > 0;
  try {
    localStorage.setItem("myphizyo.seenBuild", BUILD.id);
  } catch {
  }
  if (seen && seen !== BUILD.id && hadData) showToast(t("upd.done") + " \xB7 " + BUILD.version, { check: true, ms: 3600 });
}
