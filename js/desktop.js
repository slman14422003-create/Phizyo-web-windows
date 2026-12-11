/* ---------- Windows desktop layer (runs only inside the Electron shell) ----------
   Sidebar + dashboard home + keyboard shortcuts + native bridge (safe close, menu actions, theme colour).
   Everything is guarded by window.phizyoDesktop, so this file is inert in a browser. */
const DSK = !!(window.phizyoDesktop && window.phizyoDesktop.isDesktop);
const DSK_NAV = [
  ["home", "home", "nav.home", 'data-page="home"'],
  ["patients", "patients", "nav.patients", 'data-page="patients"'],
  ["schedule", "caldots", "nav.schedule", 'data-page="schedule"'],
  ["protocols", "clipboard", "nav.protocols", 'data-tr-tab="protocols"'],
  ["programs", "calcheck", "nav.programs", 'data-tr-tab="programs"'],
  ["favorites", "star", "nav.favorites", 'data-page="favorites"']
];
const DSK_FOOT = [
  ["settings", "settings", "nav.settings", 'data-page="settings"'],
  ["guide", "guide", "nav.guide", 'data-page="guide"']
];
const DSK_LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 25h9l5-12 8 24 6-17 4 5h7"/></svg>';
let dskSig = "", dskInd = null;

function dskCur() {
  if (page === "home") return "home";
  if (page === "patients" || page === "patient-detail") return "patients";
  if (page === "schedule") return "schedule";
  if (page === "treatment") return treatTab === "programs" ? "programs" : "protocols";
  if (page === "program-detail") return "programs";
  return page;
}
function dskItem(it, badge) {
  const [k, icon, key, attr] = it, lbl = t(key);
  const label = badge ? lbl + ", " + tn("nav.todayLeft", badge) : lbl;
  return `<button type="button" class="dsk-item" data-k="${k}" ${attr} title="${esc(lbl)}" aria-label="${esc(label)}"><span class="dsk-ico">${ico(icon, 20)}</span><span class="dsk-lbl">${esc(lbl)}</span>${badge ? `<span class="dsk-badge" aria-hidden="true">${badge > 99 ? "99+" : fmtN(badge)}</span>` : ""}</button>`;
}
function dskSideHTML() {
  const left = todayLeft(), dark = document.documentElement.dataset.theme !== "light";
  const st = db.settings, last = st.lastBackupAt ? t("m.last", { d: fmtDate(st.lastBackupAt) }) : t("m.noBackup");
  const due = typeof backupDue === "function" && backupDue();
  return `<div class="dsk-brand"><span class="dsk-logo">${DSK_LOGO}</span><span class="dsk-bt"><b>${esc(clinicName())}</b><small>${esc(t("brand.sub"))}</small></span></div>
<nav class="dsk-nav" aria-label="${esc(t("nav.main"))}"><i class="dsk-ind" aria-hidden="true"></i>${DSK_NAV.map((it) => dskItem(it, it[0] === "patients" ? left : 0)).join("")}</nav>
<div class="dsk-foot"><div class="dsk-nav">${DSK_FOOT.map((it) => dskItem(it, 0)).join("")}</div>
<button type="button" class="dsk-item dsk-bk${due ? " is-due" : ""}" data-action="export" title="${esc(t("m.backup"))}"><span class="dsk-ico">${ico("cloudup", 20)}</span><span class="dsk-lbl"><span>${esc(t("m.backup"))}</span><small>${esc(last)}</small></span></button>
<button type="button" class="dsk-item" data-theme-set="${dark ? "light" : "dark"}" title="${esc(t("m.look"))}"><span class="dsk-ico">${ico(dark ? "sun" : "moon", 20)}</span><span class="dsk-lbl">${esc(t(dark ? "m.day" : "m.night"))}</span></button></div>`;
}
function dskMount() {
  if ($("#dskSide")) return;
  const a = document.createElement("aside");
  a.id = "dskSide";
  a.className = "dsk-side";
  document.querySelector(".shell").prepend(a);
  const nw = document.createElement("button");
  nw.type = "button";
  nw.id = "topNew";
  nw.className = "btn dsk-new";
  nw.dataset.action = "quick-add";
  nw.setAttribute("aria-haspopup", "dialog");
  $("#topbar").append(nw);
}
function dskMarkActive() {
  const host = $("#dskSide");
  if (!host) return;
  const cur = dskCur();
  let on = null;
  host.querySelectorAll(".dsk-item[data-k]").forEach((b) => {
    const is = b.dataset.k === cur;
    b.classList.toggle("active", is);
    if (is) {
      b.setAttribute("aria-current", "page");
      if (b.closest(".dsk-nav") === host.querySelector(".dsk-nav")) on = b;
    } else b.removeAttribute("aria-current");
  });
  const ind = host.querySelector(".dsk-ind");
  if (!ind) return;
  dskInd = ind;
  if (!on) {
    ind.classList.remove("on");
    return;
  }
  const first = !ind.classList.contains("on");
  ind.style.setProperty("--y", on.offsetTop + "px");
  ind.style.setProperty("--h", on.offsetHeight + "px");
  if (first) {
    ind.style.transition = "none";
    ind.classList.add("on");
    void ind.offsetWidth;
    ind.style.transition = "";
  }
}
const dskNavHTML = function() {
  dskMount();
  const host = $("#dskSide"), act = document.activeElement, inSide = act && host.contains(act);
  const keep = inSide && act.dataset.k ? `[data-k="${act.dataset.k}"]` : inSide && act.dataset.themeSet ? "[data-theme-set]" : inSide && act.dataset.action ? `[data-action="${act.dataset.action}"]` : null;
  const html = dskSideHTML();
  if (dskSig !== html) {
    dskSig = html;
    host.innerHTML = html;
  }
  dskMarkActive();
  appBadge(todayLeft());
  if (keep) {
    const b = host.querySelector(keep);
    if (b && b !== document.activeElement) b.focus({ preventScroll: true });
  }
};
const _dskTitle = pageTitle, _dskSub = pageSub, _dskTop = setTop, _dskBack = goBack;
const dskPageTitle = function() {
  if (page === "home") return t("greet." + greetKey());
  return _dskTitle();
};
const dskPageSub = function() {
  if (page === "home") return new Date().toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return _dskSub();
};
const dskSetTop = function() {
  const title = _dskTop(), top = $("#topbar"), sub = pageSub();
  const deep = page === "patient-detail" || page === "program-detail";
  $("#backBtn").hidden = !deep;
  $("#acctBtn").hidden = true;
  $("#topSearch").hidden = false;
  $("#topMore").hidden = page !== "patients";
  top.dataset.pg = deep ? "deep" : "main";
  const s = $("#pageSub");
  s.textContent = sub;
  s.hidden = !sub;
  const ts = $("#topSearch"), ph = t("srch.ph");
  ts.title = ph + " (Ctrl+K)";
  ts.setAttribute("aria-label", ph);
  ts.innerHTML = `${ico("search", 18)}<span class="dsk-sph">${esc(ph)}</span><kbd>Ctrl K</kbd>`;
  const nw = $("#topNew");
  if (nw) {
    nw.innerHTML = `${ico("plus", 18)}<span>${esc(t("nav.quickAdd"))}</span><kbd>Ctrl N</kbd>`;
    nw.title = t("nav.quickAdd") + " (Ctrl+N)";
  }
  const tm = $("#topMore");
  tm.title = t("pl.filter");
  tm.setAttribute("aria-label", t("pl.filter"));
  return title;
};
const dskGoBack = function() {
  if (["patients", "schedule", "treatment", "favorites", "settings", "guide"].includes(page)) {
    goPage("home");
    return;
  }
  _dskBack();
};

/* ---------- dashboard home ---------- */
function dhState(x) {
  if (x.done && x.status === "done") return `<span class="dt-st ok">${ico("check", 14)}${esc(t("today.done"))}</span>`;
  if (x.done) return stBadge(x.status);
  return "";
}
function dhRow(x, nextP) {
  const isNext = !x.done && x.p.id === nextP;
  return `<div class="dt-row${x.done ? " is-done" : ""}${isNext ? " is-next" : ""}" data-open-patient="${x.p.id}" tabindex="0" role="button"><span class="dt-time">${x.timed ? esc(fmtTime(x.date)) : esc(t("sched.anytime"))}</span><span class="dt-av" aria-hidden="true">${esc(initials(x.p.name))}</span><span class="dt-who"><b>${esc(x.p.name)}</b>${x.p.diagnosis ? `<small>${esc(x.p.diagnosis)}</small>` : ""}</span>${isNext ? `<span class="dt-st next">${esc(t("today.next"))}</span>` : dhState(x)}</div>`;
}
function dhUpRow(x) {
  return `<div class="dt-row up" data-open-patient="${x.p.id}" tabindex="0" role="button"><span class="dt-time">${esc(dayWord(x.date))}</span><span class="dt-av" aria-hidden="true">${esc(initials(x.p.name))}</span><span class="dt-who"><b>${esc(x.p.name)}</b>${x.p.diagnosis ? `<small>${esc(x.p.diagnosis)}</small>` : ""}</span><span class="dt-st">${x.timed ? esc(tm12(x.date)) : esc(t("sched.anytime"))}</span></div>`;
}
const dhAct = (icon, label, attr) => `<button type="button" class="dh-act" ${attr}><span class="dh-act-i">${ico(icon, 18)}</span><span class="dh-act-t">${esc(label)}</span></button>`;
const dskHome = function() {
  const items = todayItems(), total = items.length, done = items.filter((x) => x.done && x.status === "done").length;
  const nx = items.find((x) => !x.done), nextP = nx && nx.p.id;
  const up = occurrences(dayAt(1), 7).slice(0, 8), week = occurrences(weekDates()[0], 7).length;
  const bal = Math.max(0, sum(db.patients.map((p) => Math.max(0, patientTotals(p).balance))));
  const pct = total ? Math.round(done / total * 100) : 0, noPat = !db.patients.length;
  const todayBody = noPat ? empty("patients", t("pat.none"), t("pat.noneSub"), btn(t("q.patient"), "add-patient")) : total ? items.map((x) => dhRow(x, nextP)).join("") : empty("caldots", t("today.none"), t("today.noneSub"), btn(t("q.recurring"), "qa-recurring", "secondary small"));
  return `${backupBanner()}${sgRow()}<div class="dh-grid"><div class="dh-main">
<section class="dh-panel" aria-labelledby="dhT"><header class="dh-ph"><h2 id="dhT">${esc(t("stat.today"))}</h2>${total ? `<span class="dh-sub">${esc(t("today.sub", { done: fmtN(done), n: fmtN(total) }))}</span>` : ""}</header>${total ? `<div class="dh-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-label="${esc(t("stat.today"))}"><i style="width:${pct}%"></i></div>` : ""}<div class="dt-list">${todayBody}</div></section>
<section class="dh-panel" aria-labelledby="dhU"><header class="dh-ph"><h2 id="dhU">${esc(t("home.upcoming"))}</h2><button type="button" class="hm-link" data-page="schedule">${esc(t("v.all"))}</button></header><div class="dt-list">${up.length ? up.map(dhUpRow).join("") : `<p class="dh-none">${esc(t("home.noUpcoming"))}</p>`}</div></section></div>
<aside class="dh-side"><section class="dh-panel dh-sum" aria-label="${esc(t("home.accounts"))}"><dl><div><dt>${esc(t("stat.patients"))}</dt><dd>${fmtN(db.patients.length)}</dd></div><div><dt>${esc(t("stat.weekly"))}</dt><dd>${fmtN(week)}</dd></div><div class="${bal > 0 ? "due" : ""}"><dt>${esc(t("stat.outstanding"))}</dt><dd>${money(bal)}</dd></div></dl></section>
<section class="dh-panel" aria-labelledby="dhQ"><header class="dh-ph"><h2 id="dhQ">${esc(t("home.quick"))}</h2></header><div class="dh-acts">${dhAct("useradd", t("q.patient"), 'data-action="add-patient"')}${dhAct("plus", t("q.session"), 'data-action="qa-session"')}${dhAct("calcheck", t("q.recurring"), 'data-action="qa-recurring"')}${dhAct("bell", t("q.remind"), 'data-action="qa-remind"')}${dhAct("download", t("q.csv"), 'data-action="qa-csv"')}</div></section></aside></div>`;
};

if (DSK) {
  navHTML = dskNavHTML;
  pageTitle = dskPageTitle;
  pageSub = dskPageSub;
  setTop = dskSetTop;
  goBack = dskGoBack;
  PAGES.home = dskHome;
}

/* ---------- keyboard shortcuts ---------- */
const dskTyping = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const dskBlocked = () => modalStack.length || $("#onboard") || printState || $("#srchRoot") || document.querySelector("#lockScreen[open]");
const DSK_GO = { home: ["home"], patients: ["patients"], schedule: ["schedule"], protocols: ["treatment", "protocols"], programs: ["treatment", "programs"], favorites: ["favorites"], settings: ["settings"], guide: ["guide"] };
document.addEventListener("keydown", (e) => {
  if (!DSK || dskBlocked()) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.altKey && !e.shiftKey && (e.key === "n" || e.key === "N" || e.code === "KeyN")) {
    e.preventDefault();
    openQuickAdd();
    return;
  }
  if (e.altKey && !mod && !e.shiftKey && !dskTyping(e.target)) {
    const m = ["home", "patients", "schedule", "protocols", "programs", "favorites", "settings"][Number(e.key) - 1];
    if (m) {
      e.preventDefault();
      goPage(...DSK_GO[m]);
    }
  }
  if (e.key === "/" && !mod && !e.altKey && !dskTyping(e.target)) {
    const s = $("#searchInput");
    if (s) {
      e.preventDefault();
      s.focus();
      s.select();
    }
  }
});

/* ---------- native bridge ---------- */
function dskAction(a) {
  if (dskBlocked()) return;
  if (a === "add-patient") return void editPatient();
  if (a === "today") return void goPage("home");
  if (a === "backup-now") return void (window.APP_ACTS["ab-now"] && window.APP_ACTS["ab-now"]());
  if (a === "open-backup") return void (window.APP_ACTS["ab-open"] && window.APP_ACTS["ab-open"]());
  if (a.startsWith("go:") && DSK_GO[a.slice(3)]) goPage(...DSK_GO[a.slice(3)]);
}
function dskStart() {
  if (!DSK) return;
  const D = window.phizyoDesktop;
  D.onBeforeClose(async () => {          // the window is closing: write pending changes first
    try {
      await flushSave();
    } catch {
    }
  });
  D.onAction(dskAction);
  D.setLang(lang);
  if (typeof startAutoBackup === "function") startAutoBackup();
  const mt = document.querySelector("meta[name=theme-color]");
  const sendBg = () => {
    const c = mt && mt.getAttribute("content");
    if (/^#[0-9a-f]{6}$/i.test(c || "")) D.setBg(c);
  };
  if (mt) new MutationObserver(sendBg).observe(mt, { attributes: true, attributeFilter: ["content"] });
  sendBg();
  addEventListener("resize", () => dskMarkActive());
  D.ready();
}
