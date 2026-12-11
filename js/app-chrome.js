const tm12 = (d) => d.toLocaleTimeString(loc(), { hour: "numeric", minute: "2-digit" });
const dateLine2 = () => {
  const d = /* @__PURE__ */ new Date();
  return d.toLocaleDateString(loc(), { weekday: "long" }) + " " + pad(d.getDate()) + "/" + pad(d.getMonth() + 1);
};
function dayWord(d) {
  const k = new Date(d);
  k.setHours(0, 0, 0, 0);
  const diff = Math.round((k - startOfToday()) / 864e5);
  return diff === 0 ? t("v.today") : diff === 1 ? t("v.tomorrow") : d.toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" });
}
function whenOf(p) {
  const n = nextTime(p);
  if (n === Infinity) return "";
  const d = new Date(n), a = Number(p.nextAppointment), timed = a && a >= startOfToday().getTime() && n === a || hasTime(p);
  return dayWord(d) + (timed ? " \xB7 " + tm12(d) : "");
}
let ecgSeq = 0;
function ecg(o = {}) {
  const id = "ecgG" + ++ecgSeq, base = 64, starts = o.dot ? [-31, 30, 91, 152] : [-31, 30, 91, 152, 213, 274, 335, 396];
  let d = "M0 " + base;
  starts.forEach((x) => {
    const c = x === 152, h = c ? 44 : Math.abs(x - 152) < 70 ? 34 : 26;
    d += ` L${Math.max(0, x)} ${base} h6 l4 -7 l4 7 h8 l2 5 l4 -${h + 5} l4 ${h + 14} l3 -14 h10 l5 -9 l5 9 h6`;
  });
  d += o.dot ? " h9" : " H360";
  const r = o.big ? 1 : 1;
  return `<svg class="ecg" viewBox="0 0 360 100" role="img" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="360" y1="0" y2="0"><stop offset="0" stop-color="var(--accent)" stop-opacity="0"/><stop offset=".2" stop-color="var(--accent)" stop-opacity=".95"/><stop offset="${o.dot ? ".62" : ".8"}" stop-color="var(--accent)" stop-opacity=".95"/><stop offset="1" stop-color="var(--accent)" stop-opacity="${o.dot ? ".95" : "0"}"/></linearGradient></defs><g class="ecg-halo"><circle cx="180" cy="40" r="${50 * r}"/><circle cx="180" cy="40" r="${37 * r}"/><circle cx="180" cy="40" r="${25 * r}"/></g><path class="ecg-line" style="stroke:url(#${id})" d="${d}"/><path class="ecg-heart" d="M180 25C167 16 165 5 172 3C176 1.6 180 4.2 180 7C180 4.2 184 1.6 188 3C195 5 193 16 180 25Z"/>${o.dot ? `<circle class="ecg-ring" cx="180" cy="15" r="17"/><circle class="ecg-dot" cx="${o.dotX || 221}" cy="${base + 1}" r="3.4"/>` : ""}</svg>`;
}
const emptyArt = (title, desc, label, action) => `<div class="empty-art-wrap">${ecg({ dot: action === "add-case" })}<h2>${title}</h2><p>${desc}</p><button type="button" class="big-btn" data-action="${action}">${label}</button></div>`;
function curTab() {
  if (page === "home") return "home";
  if (page === "patients" || page === "schedule" || page === "patient-detail") return "patients";
  if (page === "treatment") return treatTab === "programs" ? "programs" : "protocols";
  if (page === "program-detail") return "programs";
  return "";
}
function navHTML() {
  const cur = curTab(), act = document.activeElement, host = act && act.closest && act.closest("#fnav"), keep = host && act.dataset.k ? `[data-k="${act.dataset.k}"]` : null;
  const left = todayLeft();
  appBadge(left);
  const items = [["home", "home", t("navm.home"), 'data-page="home"'], ["patients", "patients", t("navm.patients"), 'data-page="patients"'], null, ["protocols", "clipboard", t("nav.protocols"), 'data-tr-tab="protocols"'], ["programs", "calcheck", t("nav.programs"), 'data-tr-tab="programs"']];
  const html = items.map((it) => {
    if (!it) return '<span class="fnav-gap" aria-hidden="true"></span>';
    const [k, icon, lbl, attr] = it, on = cur === k, badge = k === "patients" ? left : 0;
    return `<button type="button" class="fnav-item${on ? " active" : ""}" data-k="${k}" ${attr} aria-label="${esc(badge ? lbl + ", " + tn("nav.todayLeft", badge) : lbl)}"${on ? ' aria-current="page"' : ""}><span class="fnav-ico">${ico(icon, 24)}${badge ? `<span class="fnav-badge" aria-hidden="true">${badge > 99 ? "99+" : fmtN(badge)}</span>` : ""}</span>${on ? `<span class="fnav-lbl">${lbl}</span>` : ""}</button>`;
  }).join("");
  if (fnavSig !== html) {
    fnavSig = html;
    const fh = $("#fnav");
    let fb = fh.querySelector(".fnav-bar");
    if (!fb) {
      fh.innerHTML = '<div class="fnav-bar"></div>';
      fb = fh.firstChild;
    }
    fb.innerHTML = html;
  }
  if (keep) {
    const b = host.querySelector(keep);
    if (b && b !== document.activeElement) b.focus({ preventScroll: true });
  }
}
function pageTitle() {
  switch (page) {
    case "home":
      return clinicName();
    case "patients":
    case "schedule":
      return t("pt.title");
    case "treatment":
      return treatTab === "programs" ? t("pg.title") : t("cs.title");
    case "favorites":
      return t("nav.favorites");
    case "patient-detail":
      return t("d.title");
    case "program-detail":
      return t("kind.program");
    case "settings":
      return t("nav.settings");
    case "guide":
      return t("nav.guide");
  }
  return t("nav.home");
}
function pageSub() {
  if (page === "patients") return t("pt.count", { n: fmtN(db.patients.length) });
  if (page === "schedule") return t("pt.tabS");
  return "";
}
function setTop() {
  const title = pageTitle(), h = $("#pageTitle"), s = $("#pageSub"), home = page === "home", sub = pageSub();
  h.textContent = title;
  h.classList.remove("is-greet");
  s.textContent = sub;
  s.hidden = !sub;
  $("#topbar").dataset.pg = home ? "home" : "sub";
  $("#backBtn").hidden = home;
  $("#acctBtn").hidden = !home;
  $("#topSearch").hidden = !home;
  $("#topMore").hidden = page !== "patients";
  document.title = (home ? t("nav.home") : title) + " \xB7 " + clinicName();
  return title;
}
const _goBack = goBack;
goBack = function() {
  if (page === "patients" || page === "schedule" || page === "treatment" || page === "favorites") {
    goPage("home");
    return;
  }
  _goBack();
};
function acctMenuHTML() {
  const st = db.settings, dark = document.documentElement.dataset.theme !== "light", last = st.lastBackupAt ? t("m.last", { d: fmtDate(st.lastBackupAt) }) : t("m.noBackup");
  return `<div class="am-list"><button type="button" class="am-item" data-page="settings"><span class="am-box">${ico("settings", 22)}</span><span class="am-lbl">${t("nav.settings")}</span></button>
<button type="button" class="am-item" data-page="favorites"><span class="am-box">${ico("star", 22)}</span><span class="am-lbl">${t("nav.favorites")}</span></button>
<hr class="am-sep"><div class="am-look"><div class="am-lookh"><span>${t("m.look")}</span><span class="am-ico">${ico(dark ? "moon" : "sun", 22)}</span></div>
<div class="am-seg" role="group" aria-label="${esc(t("m.look"))}"><button type="button" data-theme-set="dark" aria-pressed="${dark}"><span>${t("m.night")}</span>${ico("moon", 22)}</button><button type="button" data-theme-set="light" aria-pressed="${!dark}">${ico("sun", 22)}<span>${t("m.day")}</span></button></div></div>
<hr class="am-sep"><button type="button" class="am-item" data-action="export"><span class="am-box">${ico("cloudup", 22)}</span><span class="am-main"><span class="am-lbl">${t("m.backup")}</span><small>${esc(last)}</small></span></button></div>`;
}
const homeStat = (cls, label, n) => `<div class="hm-stat${cls}"><b>${fmtN(n)}</b><span class="l">${label}</span></div>`;
const todayCard = (items) => {
  const rows = items.map((x) => `<div class="up-row${x.done ? " is-done" : ""}" data-open-patient="${x.p.id}" tabindex="0" role="button"><span class="up-av" aria-hidden="true">${esc(initials(x.p.name))}</span><span class="up-name">${esc(x.p.name)}</span><span class="up-when">${x.timed ? tm12(x.date) : t("sched.anytime")}</span>${x.done ? `<span class="ap-ok">${ico("check", 16)}<span class="sr-only">${t("today.done")}</span></span>` : ""}</div>`).join("");
  const none = `<div class="hm-none"><p class="empty-line">${t("today.none")}</p><p class="empty-sub">${t("today.noneSub")}</p><button type="button" class="btn secondary small" data-page="schedule">${t("pt.tabS")}</button></div>`;
  return `<section class="hm-card hm-today" aria-labelledby="hmToday"><div class="hm-card-h"><span class="hm-card-ico" aria-hidden="true">${ico("patients", 20)}</span><h3 class="hm-card-t" id="hmToday">${t("v.todayN")}</h3><button type="button" class="hm-link" data-page="schedule">${t("v.all")}</button></div>${items.length ? `<div class="hm-list">${rows}</div>` : none}</section>`;
};
PAGES.home = function() {
  const items = todayItems(), done = items.filter((x) => x.done && x.status === "done").length, left = items.filter((x) => !x.done).length;
  return `${backupBanner()}<h2 class="hm-greet">${t("greet." + greetKey())}</h2><p class="hm-date">${dateLine2()}</p>${sgRow()}
<div class="hm-stats">${homeStat("", t("v.todayN"), items.length)}${homeStat(" ok", t("v.done"), done)}${homeStat(" left", t("v.remaining"), left)}</div>
<button type="button" class="big-btn hm-log" data-action="qa-session">${ico("plus", 20)}<span>${t("v.log")}</span></button>${todayCard(items)}<button type="button" class="hm-more" data-action="home-more" aria-haspopup="dialog">${ico("more", 20)}<span>${t("v.more")}</span></button>`;
};
const segTabs = (cur) => `<div class="pg-seg" role="tablist"><button type="button" role="tab" data-page="patients" aria-selected="${cur === "patients"}">${ico("patients", 24)}<span>${t("pt.tabP")}</span></button><button type="button" role="tab" data-page="schedule" aria-selected="${cur === "schedule"}">${ico("caldots", 24)}<span>${t("pt.tabS")}</span></button></div>`;
function monthSessions() {
  const n = /* @__PURE__ */ new Date(), y = n.getFullYear(), m = n.getMonth();
  return db.patients.reduce((a, p) => a + (p.sessions || []).filter((s) => {
    const d = new Date(Number(s.date));
    return d.getFullYear() === y && d.getMonth() === m;
  }).length, 0);
}
const duesTotal = () => Math.max(0, sum(db.patients.map((p) => Math.max(0, patientTotals(p).balance))));
const sortOpts = [["next", "pl.sortNext"], ["recent", "pl.sortRecent"], ["name", "pl.sortName"], ["dues", "pl.sortDues"]];
function toolbarHTML(kind) {
  const ph = kind === "patients" ? t("pat.search") : kind === "cases" ? t("case.search") : t("prog.search");
  const extra = kind === "patients" ? `<button type="button" class="icon-btn sel-toggle${selMode ? " on" : ""}" data-action="sel-toggle" aria-pressed="${selMode}" aria-label="${esc(t("bulk.toggle"))}" title="${esc(t("bulk.toggle"))}">${ico("check", 20)}</button><label class="sortbox"><span class="sr-only">${t("pl.sort")}</span><select id="plSortQuick">${sortOpts.map(([v, k]) => `<option value="${v}"${plSort === v ? " selected" : ""}>${t(k)}</option>`).join("")}</select>${ico("chevd", 20)}</label>` : kind === "cases" ? `<button type="button" class="icon-btn fav-filter${favOnly ? " fav-on" : ""}" id="favFilter" data-action="fav-filter" aria-pressed="${favOnly}" aria-label="${esc(t("fav.only"))}" title="${esc(t("fav.only"))}">${ico("star", 20)}</button>` : "";
  return `<div class="toolbar"><div class="searchbar" role="search">${ico("search")}<input id="searchInput" type="search" autocomplete="off" enterkeyhint="search" aria-label="${esc(ph)}" placeholder="${esc(ph)}" value="${esc(query)}"></div>${extra}</div><span class="sr-only" id="resultCount" role="status" aria-live="polite"></span>`;
}
PAGES.patients = () => `${segTabs("patients")}<p class="pt-summary">${t("pt.summary", { p: fmtN(db.patients.length), s: fmtN(monthSessions()), d: money(duesTotal()) })}</p>${toolbarHTML("patients")}<div id="results">${listResults("patients").html}</div>`;
PAGES.schedule = () => `${segTabs("schedule")}<div id="calPanel">${calInner()}</div>${icsBar()}`;
function patientRow(p) {
  const tt = patientTotals(p), owes = tt.balance > 5e-3, w = whenOf(p), ph = normPhone(p.phone), call = /^\+?\d{5,20}$/.test(ph), vt = vtPatient === p.id && !!document.startViewTransition;
  return `<div class="pr-wrap${selMode && selIds.has(p.id) ? " is-sel" : ""}" style="--n:${call ? 2 : 1}"><div class="pr-actions">${call ? `<a class="pr-act call" href="tel:${ph}" tabindex="0" aria-label="${esc(t("pl.swipeCall") + ": " + p.name)}">${ico("phone", 20)}<span>${t("pl.swipeCall")}</span></a>` : ""}<button type="button" class="pr-act del" data-quick-del="${p.id}" aria-label="${esc(t("delete") + ": " + p.name)}">${ico("trash", 20)}<span>${t("delete")}</span></button></div><div class="pr-row" data-open-patient="${p.id}" tabindex="0" role="button"${selMode ? ` aria-pressed="${selIds.has(p.id)}"` : ""}>${selMode ? `<span class="pr-chk${selIds.has(p.id) ? " on" : ""}" aria-hidden="true">${ico("check", 16)}</span>` : ""}<span class="pr-av" aria-hidden="true">${esc(initials(p.name))}</span><div class="pr-main"><div class="pr-name"${vt ? ' data-vt style="view-transition-name:pt-name"' : ""}>${esc(p.name)}</div>${p.diagnosis ? `<div class="pr-sub">${esc(p.diagnosis)}</div>` : ""}${w ? `<span class="pr-pill">${esc(w)}</span>` : ""}</div>${owes ? `<div class="pr-bal">${money(tt.balance)}</div>` : ""}</div></div>`;
}
function groupedPatients(pl) {
  const d1 = dayAt(1), d2 = dayAt(2), g = [[t("v.today"), []], [t("v.tomorrow"), []], [t("v.later"), []], [t("v.noAppt"), []]];
  pl.forEach((p) => {
    const n = nextTime(p);
    g[n === Infinity ? 3 : n < d1 ? 0 : n < d2 ? 1 : 2][1].push(p);
  });
  return g.filter((x) => x[1].length).map(([h, a]) => `<div class="grp"><span class="grp-t">${h}</span><span class="grp-line"></span><span class="grp-n">${fmtN(a.length)}</span></div><div class="rows">${a.map(patientRow).join("")}</div>`).join("");
}
const _listResults = listResults;
listResults = function(type) {
  if (type === "patients") {
    const pl = patientsView(), f = filtersActive();
    if (!pl.length) return { count: 0, html: db.patients.length || query || f ? empty("patients", f ? t("pl.filtered") : query ? t("noResults") : t("pat.none"), f || query ? t("tryOther") : t("pat.noneSub"), f ? btn(t("pl.reset"), "pl-reset", "secondary small") : "") : emptyArt(t("pat.none"), t("pat.noneSub"), t("q.patient"), "add-patient") };
    return { count: pl.length, html: plSort === "next" && !query ? groupedPatients(pl) : `<div class="rows">${pl.map(patientRow).join("")}</div>` };
  }
  return _listResults(type);
};
const _listResults2 = listResults;
listResults = function(type) {
  return safeList(type, () => _listResults2(type), (html) => ({ count: 0, html }));
};
const _calInner = calInner;
calInner = function() {
  if (!db.patients.length) return empty("schedule", t("pat.none"), t("pat.noneSub"), btn(ico("plus", 15) + " " + t("q.patient"), "add-patient"));
  return safeList("schedule", _calInner, (html) => html);
};
const _updateResults = updateResults;
updateResults = function() {
  _updateResults();
  const q = $("#plSortQuick");
  if (q && q.value !== plSort) q.value = plSort;
};
function protoRow(o) {
  const fav = db.favorites.includes(o.id), m = protoMeta(o);
  return `<div class="tr-row" data-open-entity="cases:${o.id}" tabindex="0" role="button"><div class="row-main"><div class="row-title">${esc(o.title || t("untitled"))}</div>${m ? `<div class="row-sub">${esc(m)}</div>` : ""}</div><button type="button" class="icon-btn star${fav ? " fav-on" : ""}" data-fav="${o.id}" title="${esc(t("nav.favorites"))}" aria-label="${esc(t("nav.favorites"))}" aria-pressed="${fav}">${ico("star", 20)}</button></div>`;
}
PAGES.treatment = function() {
  const prog = treatTab === "programs", kind = listKind();
  if (prog && !db.programs.length) return emptyArt(t("pg.none"), t("pg.noneSub"), t("pg.add"), "add-program");
  if (!prog && !db.cases.length) return emptyArt(t("cs.none"), t("cs.noneSub"), t("cs.add"), "add-case");
  return `${toolbarHTML(kind)}<div id="results">${listResults(kind).html}</div>${!prog && db.cases.length ? `<div class="cc-row"><button type="button" class="link-btn danger-link" data-action="clear-cases">${ico("trash", 14)} ${t("cc.btn")}</button></div>` : ""}`;
};
let qaTok = null, qaOpener = null;
function qaClose(fromPop) {
  const r = $("#qaRoot");
  if (r) r.remove();
  const f = $("#fab");
  if (f) f.setAttribute("aria-expanded", "false");
  if (qaOpener && r) {
    const o = qaOpener;
    qaOpener = null;
    if (o.isConnected && !o.closest("[inert]")) o.focus({ preventScroll: true });
  }
  if (qaTok) {
    const k = qaTok;
    qaTok = null;
    if (!fromPop) ovClose(k);
  }
}
function qaSheet(titleKey, list) {
  if ($("#qaRoot")) {
    qaClose();
    return;
  }
  qaOpener = document.activeElement;
  const r = document.createElement("div");
  r.id = "qaRoot";
  r.className = "qa-root";
  r.innerHTML = `<div class="qa-sheet" role="dialog" aria-modal="true" aria-label="${esc(t(titleKey))}"><p class="qa-title">${t(titleKey)}</p>${list.map(([i, l, a]) => `<button type="button" class="qa-item" ${a}><span class="qa-ico" aria-hidden="true">${ico(i, 21)}</span><span>${l}</span></button>`).join("")}</div>`;
  r.addEventListener("click", (e) => {
    if (e.target === r || e.target.closest("[data-action],[data-page],[data-tr-tab]")) qaClose();
  });
  document.body.append(r);
  const fab = $("#fab");
  if (fab) fab.setAttribute("aria-expanded", "true");
  qaTok = ovOpen(() => {
    qaTok = null;
    qaClose(true);
  });
  const f = r.querySelector(".qa-item");
  if (f) f.focus({ preventScroll: true });
}
const qaAct = (a) => `data-action="${a}"`;
function openQuickAdd() {
  qaSheet("q.title", [["useradd", t("q.patient"), qaAct("add-patient")], ["folder", t("q.device"), qaAct("add-case")], ["clipboard", t("q.program"), qaAct("add-program")], ["plus", t("q.session"), qaAct("qa-session")], ["calcheck", t("q.recurring"), qaAct("qa-recurring")], ["bell", t("q.remind"), qaAct("qa-remind")], ["download", t("q.csv"), qaAct("qa-csv")]]);
}
function openHomeMore() {
  qaSheet("hm.moreTitle", [["caldots", t("pt.tabS"), 'data-page="schedule"'], ["folder", t("cs.title"), 'data-tr-tab="protocols"'], ["star", t("nav.favorites"), qaAct("fav-open")], ["guide", t("nav.guide"), qaAct("goto-guide")]]);
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#qaRoot")) {
    e.preventDefault();
    qaClose();
    const f = $("#fab");
    if (f) f.focus({ preventScroll: true });
  }
});
function pickPatient(cb) {
  if (!db.patients.length) {
    toast(t("appt.addFirst"));
    return;
  }
  if (db.patients.length === 1) {
    cb(db.patients[0]);
    return;
  }
  openModal(t("q.pick"), `<div class="field"><label for="qaPatient">${t("use.choose")}</label><select id="qaPatient">${db.patients.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></div>`, { saveLabel: t("q.pickGo"), onSave: (m) => {
    const p = db.patients.find((x) => x.id === m.el.querySelector("#qaPatient").value);
    closeModal(m);
    if (p) cb(p);
  } });
}
function tomorrowRemind() {
  const occ = occurrences(dayAt(1), 1);
  if (!occ.length) {
    toast(t("q.noTomorrow"));
    return;
  }
  openModal(t("q.remindTitle"), `<div class="rows">${occ.map((x) => `<div class="tr-row" data-qa-wa="${x.p.id}" tabindex="0" role="button"><span class="up-av" aria-hidden="true">${esc(initials(x.p.name))}</span><div class="row-main"><div class="row-title">${esc(x.p.name)}</div><div class="row-sub">${x.timed ? tm12(x.date) : t("sched.anytime")}</div></div><span class="row-chev">${ico("arrow", 16)}</span></div>`).join("")}</div>`, { sheet: true, hideOk: true });
}
function remindTomorrow(id) {
  const x = occurrences(dayAt(1), 1).find((o) => o.p.id === id);
  if (!x) return;
  const when = x.date.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }) + (x.timed ? " \xB7 " + tm12(x.date) : "");
  openWaComposer(x.p, { title: t("wa.remindTitle"), text: remindMsg({ name: x.p.name, clinic: clinicName(), when }), send: t("wa.remindSend"), hint: t("wa.remindHint") });
}
document.addEventListener("click", (e) => {
  const w = e.target.closest("[data-qa-wa]");
  if (!w) return;
  const id = w.dataset.qaWa;
  closeModal();
  remindTomorrow(id);
});
function exportCsv() {
  exportCsvFor(db.patients);
}
function exportCsvFor(list, tag) {
  const rows = [];
  list.forEach((p) => (p.sessions || []).forEach((s) => rows.push([p.name, localISO(Number(s.date)).replace("T", " "), t("st." + (s.status || "done")), s.protocol || "", s.durationMin ?? "", s.painBefore ?? "", s.painAfter ?? "", s.fee ?? 0, s.notes || ""])));
  if (!rows.length) {
    toast(t("q.noSessions"));
    return;
  }
  rows.sort((a, b) => a[1] < b[1] ? 1 : -1);
  const q = (v) => {
    v = String(v ?? "");
    return /[",\n\r]/.test(v) || /^[=+\-@]/.test(v) ? '"' + (/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""') + '"' : v;
  };
  const head = [t("th.patient"), t("s.date"), t("s.status"), t("s.protocol"), t("s.duration"), t("s.painBefore"), t("s.painAfter"), t("s.fee"), t("s.notes")];
  downloadBlob(new Blob(["\uFEFF" + [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), "myphizyo-" + (tag ? fileSafe(tag) + "-" : "") + "sessions-" + today() + ".csv");
  toast(t("q.csvDone"));
}
document.addEventListener("change", (e) => {
  if (e.target.id === "plSortQuick") {
    plSort = e.target.value;
    updateResults();
  }
});
window.APP_ACTS = {
  "open-palette": () => {
    lazy("palette").then(() => openPalette()).catch(chunkFail);
  },
  "log-session": (a) => {
    const p = db.patients.find((x) => x.id === a.dataset.pid);
    if (p) openSessionForm(p);
  },
  "fav-open": () => goPage("favorites"),
  "home-more": openHomeMore,
  "list-retry": () => render(),
  "qa-session": () => pickPatient((p) => openSessionForm(p)),
  "qa-recurring": () => pickPatient((p) => openRecurring(p)),
  "qa-remind": tomorrowRemind,
  "qa-csv": exportCsv
};
(function() {
  const vv = window.visualViewport, r = document.documentElement.style;
  const sync = () => {
    if (!vv) return;
    r.setProperty("--vvh", vv.height + "px");
    r.setProperty("--vvt", vv.offsetTop + "px");
  };
  if (vv) {
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    sync();
  }
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    if (el.matches && el.matches("input,textarea,select") && el.closest(".is-page")) setTimeout(() => {
      try {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch {
      }
    }, 280);
  });
})();
