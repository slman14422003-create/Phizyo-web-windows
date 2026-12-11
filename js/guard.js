(function() {
  const LOG = [], MAX = 30;
  let lastToast = 0, burst = 0, burstAt = 0;
  /* Messages are cut and scrubbed (long digit runs, emails) so the persistent
     log never carries patient data. Entries wait in __errq until persist.js
     writes them to IndexedDB (capped at 100 there). */
  const scrub = (m) => String(m || "").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>").replace(/\d{5,}/g, "#").slice(0, 160);
  const note = (kind, msg) => {
    const entry = { k: kind, m: scrub(msg), t: Date.now(), p: typeof page === "string" ? page : "" };
    LOG.push(entry);
    if (LOG.length > MAX) LOG.shift();
    window.__errlog = LOG;
    (window.__errq = window.__errq || []).push(entry);
    if (window.__errq.length > 200) window.__errq.shift();
    if (window.__errFlush) window.__errFlush();
  };
  window.phzNote = note;
  const tell = () => {
    const n = Date.now();
    if (n - lastToast < 15e3) return;
    lastToast = n;
    try {
      if (typeof toast === "function" && typeof t === "function") toast(t("err.runtime"));
    } catch {
    }
  };
  const benign = (m) => /ResizeObserver|AbortError|Script error|Non-Error promise|The operation was aborted|NetworkError|Load failed|Failed to fetch/i.test(m || "");
  addEventListener("error", (e) => {
    const m = e && e.message;
    note("error", m);
    if (benign(m)) return;
    const n = Date.now();
    if (n - burstAt > 5e3) {
      burstAt = n;
      burst = 0;
    }
    if (++burst > 20) return;
    tell();
  });
  addEventListener("unhandledrejection", (e) => {
    const r = e && e.reason, m = r && r.message || String(r);
    note("reject", m);
    if (benign(m)) {
      e.preventDefault();
      return;
    }
    tell();
  });
  const GUARDED = /* @__PURE__ */ new Set(["export", "import", "clear-data", "install-app", "check-update", "persist-ask", "replay-tour"]), lastClick = /* @__PURE__ */ new Map();
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-action]");
    if (!b || !GUARDED.has(b.dataset.action)) return;
    const k = b.dataset.action, n = Date.now();
    if (n - (lastClick.get(k) || 0) < 700) {
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
    lastClick.set(k, n);
  }, true);
  const q = [];
  let idle = false;
  window.whenIdle = (fn) => {
    q.push(fn);
    if (idle) return;
    idle = true;
    const run = () => {
      idle = false;
      const d = q.splice(0, q.length);
      d.forEach((f) => {
        try {
          f();
        } catch (x) {
          note("idle", x && x.message);
        }
      });
    };
    "requestIdleCallback" in window ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 200);
  };
  window.safeJSON = (s, d = null) => {
    try {
      return JSON.parse(s);
    } catch {
      return d;
    }
  };
  addEventListener("offline", () => note("net", "offline"));
})();
