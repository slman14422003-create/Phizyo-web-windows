const TOP = ["home", "patients", "schedule", "treatment"];
const overlays = [], scrollMap = /* @__PURE__ */ new Map(), qMap = {};
let histSig = null, histIdx = 0, backWaiter = null, histQ = Promise.resolve(), restoring = false, lastSig = null, lastKind = null, annTimer = 0, enterTimer = 0;
const sigOf = (s) => s.page === "treatment" ? "treatment:" + s.treatTab : s.page === "patient-detail" ? "pd:" + s.selectedId : s.page === "program-detail" ? "prg:" + s.progId : s.page;
const pageSig = () => sigOf({ page, treatTab, selectedId, progId });
const pageSnap = () => ({ page, treatTab, selectedId, progId, detailTab });
const isTopSig = (s) => !!s && TOP.includes(s.split(":")[0]);
const histOp = (fn) => {
  histQ = histQ.then(fn).catch(() => {
  });
  return histQ;
};
function histPush() {
  const snap = pageSnap(), o = overlays.length, i = ++histIdx;
  histOp(() => {
    history.pushState({ ph: 1, i, o, snap }, "");
  });
}
function histReplace() {
  const snap = pageSnap(), o = overlays.length, i = histIdx;
  histOp(() => {
    history.replaceState({ ph: 1, i, o, snap }, "");
  });
}
function histBack() {
  histIdx = Math.max(0, histIdx - 1);
  histOp(() => new Promise((res) => {
    const f = () => {
      clearTimeout(tm);
      if (backWaiter === f) backWaiter = null;
      res();
    }, tm = setTimeout(f, 400);
    backWaiter = f;
    history.back();
  }));
}
function histInit() {
  try {
    history.scrollRestoration = "manual";
  } catch {
  }
  histIdx = 0;
  histSig = pageSig();
  try {
    history.replaceState({ ph: 1, i: 0, o: 0, snap: pageSnap() }, "");
  } catch {
  }
}
function ovOpen(close) {
  const tok = { close };
  overlays.push(tok);
  histPush();
  return tok;
}
function ovClose(tok, fromPop) {
  const i = overlays.indexOf(tok);
  if (i < 0) return;
  overlays.splice(i, 1);
  if (!fromPop) histBack();
}
function histPage(prev, sig) {
  if (isTopSig(prev) && isTopSig(sig) && prev !== "home") histReplace();
  else histPush();
}
function histRestore(snap) {
  restoring = true;
  page = snap.page;
  treatTab = snap.treatTab || "protocols";
  selectedId = snap.selectedId || null;
  progId = snap.progId || null;
  detailTab = snap.detailTab || "overview";
  try {
    render();
  } finally {
    restoring = false;
  }
  if (pageSig() !== sigOf(snap)) histReplace();
}
addEventListener("popstate", (e) => {
  if (backWaiter) {
    backWaiter();
    return;
  }
  const st = e.state;
  if (!st || !st.ph) return;
  histIdx = st.i | 0;
  const target = st.o | 0;
  while (overlays.length > target) {
    const tok = overlays.pop();
    try {
      tok.close();
    } catch {
    }
  }
  if (overlays.length < target) {
    history.back();
    return;
  }
  if (st.snap && sigOf(st.snap) !== histSig) histRestore(st.snap);
});
function canGoBack() {
  return histIdx > 0;
}
function goBack() {
  if (canGoBack()) {
    uiNav = true;
    setTimeout(() => {
      uiNav = false;
    }, 700);
    history.back();
    return;
  }
  const up = page === "patient-detail" ? ["patients"] : page === "program-detail" ? ["treatment", "programs"] : ["home"];
  goPage(up[0], up[1]);
}
function goPage(name, tab) {
  const same = name === page && (name !== "treatment" || !tab || tab === treatTab);
  if (name === "treatment" && tab) treatTab = tab;
  page = name;
  selectedId = null;
  if (name === "schedule") {
    calMonth = null;
    calDay = null;
  }
  render();
  if (same) window.scrollTo(0, 0);
}
function listKind() {
  return page === "patients" ? "patients" : page === "treatment" ? treatTab === "programs" ? "programs" : "cases" : null;
}
function normalizePage() {
  if (page === "patient-detail" && !db.patients.some((x) => x.id === selectedId)) {
    page = "patients";
    selectedId = null;
  }
  if (page === "program-detail" && !db.programs.some((x) => x.id === progId)) {
    page = "treatment";
    treatTab = "programs";
    progId = null;
  }
  if (!PAGES[page]) page = "home";
}
const greetKey = () => {
  const h = (/* @__PURE__ */ new Date()).getHours();
  return h >= 5 && h <= 11 ? "morning" : h >= 12 && h <= 17 ? "afternoon" : "evening";
};
const dateLine = () => (/* @__PURE__ */ new Date()).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
const vtOK = () => !!document.startViewTransition && !motionReduced();
let lastPage = null, uiNav = false;
function navDir(prev, next) {
  if (!prev || prev === next) return "fade";
  const pi = TOP.indexOf(prev), ni = TOP.indexOf(next);
  if (pi > -1 && ni > -1) return ni > pi ? "fwd" : "back";
  const pd = pi > -1 ? 0 : 1, nd = ni > -1 ? 0 : 1;
  if (nd > pd) return "fwd";
  if (nd < pd) return "back";
  return "fade";
}
function markNav(dir) {
  const r = document.documentElement;
  r.dataset.navDir = dir;
  const a = $("#app");
  if (a) a.dataset.dir = dir;
}
function render() {
  normalizePage();
  const sig = pageSig(), changed = sig !== lastSig, kind = listKind(), first = lastSig === null;
  const dir = first ? "fade" : navDir(lastPage, page);
  if (changed) markNav(dir);
  if (changed && typeof closeFilterMenu === "function") closeFilterMenu();
  const skipVT = restoring && !uiNav;
  if (changed && !first) {
    scrollMap.set(lastSig, window.scrollY);
    if (lastKind) qMap[lastKind] = query;
    query = kind ? qMap[kind] || "" : "";
    if (!restoring) histPage(lastSig, sig);
  }
  if (changed && lastSig && lastSig.startsWith("pd:") && sig === "patients") vtPatient = lastSig.slice(3);
  lastSig = sig;
  lastKind = kind;
  histSig = sig;
  lastPage = page;
  const useSaved = restoring || TOP.includes(page);
  const draw = () => {
    normalizePage();
    const app = $("#app");
    app.classList.remove("page-enter");
    const html = (PAGES[page] || PAGES.home)();
    navHTML();
    app.innerHTML = html;
    const title = setTop();
    wireSearch();
    if (changed) {
      if (!first) window.scrollTo(0, useSaved ? scrollMap.get(sig) || 0 : 0);
      fnavState.scroll = false;
      fnavApply();
      if (!vtOK() || first || skipVT) {
        void app.offsetWidth;
        app.classList.add("page-enter");
        clearTimeout(enterTimer);
        enterTimer = setTimeout(() => app.classList.remove("page-enter"), 420);
      }
      const an = $("#announcer");
      an.textContent = "";
      clearTimeout(annTimer);
      annTimer = setTimeout(() => {
        an.textContent = title;
      }, 60);
    }
    if (page === "settings") fillUsage();
  };
  if (changed && !first && vtOK() && !skipVT) {
    try {
      const vt = document.startViewTransition(draw);
      /* A newer navigation skips the running transition: that rejects ready and
         updateCallbackDone too, and unhandled rejections reach the error log. */
      vt.ready.catch(() => {
      });
      vt.updateCallbackDone.catch(() => {
      });
      vt.finished.then(() => {
        document.documentElement.removeAttribute("data-nav-dir");
        vtPatient = null;
        $$("[data-vt]").forEach((n) => {
          n.style.viewTransitionName = "";
        });
      }).catch(() => {
      });
    } catch {
      draw();
    }
  } else draw();
}
