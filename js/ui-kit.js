const ICONS = {};
function prepareIcons() {
  for (const k of Object.keys(ICONS)) ICONS[k] = ICONS[k].replace(/<(rect|circle|ellipse) /g, '<$1 class="df" ').replace(/<path d="([^"]*)"/g, (m, d) => /[zZ]/.test(d) ? `<path class="df" d="${d}"` : m);
}
const ico = (name, size = 18) => `<svg class="i-${name}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.file}</svg>`;
const NAV = [["home", "navm.home"], ["patients", "navm.patients"], ["schedule", "nav.appts"], ["treatment", "nav.treatment"]];
let lastBadge = -1;
function appBadge(n) {
  if (n === lastBadge) return;
  lastBadge = n;
  try {
    if (!navigator.setAppBadge) return;
    if (n > 0) navigator.setAppBadge(n).catch(() => {
    });
    else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {
    });
  } catch {
  }
}
let fnavSig = "";
function fillAcctMenu() {
  const m = $("#acctMenu");
  if (!m) return;
  const f = document.activeElement, id = f && m.contains(f) && f.id, sel = f && m.contains(f) && f.dataset && (f.dataset.themeSet ? `[data-theme-set="${f.dataset.themeSet}"]` : null);
  m.innerHTML = acctMenuHTML();
  const n = id ? m.querySelector("#" + id) : sel ? m.querySelector(sel) : null;
  if (n) n.focus({ preventScroll: true });
}
const initials = (s) => (String(s || "?").trim()[0] || "?").toUpperCase();
const avatar = (s, large = false) => `<div class="person-avatar${large ? " large" : ""}">${esc(initials(s))}</div>`;
const empty = (icon, title, desc, b) => `<div class="empty"><div class="empty-icon" aria-hidden="true">${ico(icon, 22)}</div><strong>${title}</strong>${desc ? `<p>${desc}</p>` : ""}${b ? `<div class="empty-actions">${Array.isArray(b) ? b.join("") : b}</div>` : ""}</div>`;
const skelWrap = (inner) => `<div class="skel-wrap" role="status" aria-live="polite"><span class="sr-only">${t("a11y.loading")}</span><div aria-hidden="true">${inner}</div></div>`;
const skelList = (n = 4) => skelWrap(`<div class="skel-list">${Array.from({ length: n }, () => `<div class="skel-item"><span class="skel skel-av"></span><div class="skel-col"><span class="skel skel-line w60"></span><span class="skel skel-line w40"></span></div><span class="skel skel-pill"></span></div>`).join("")}</div>`);
const btn = (label, action, style = "") => `<button type="button" class="btn ${style}" data-action="${action}">${label}</button>`;
const patientTotals = (p) => {
  const charged = sum((p.sessions || []).filter((s) => isDone(s) || s.status === "noshow").map((s) => s.fee)), paid = sum((p.payments || []).map((x) => x.amount));
  return { charged, paid, balance: charged - paid };
};
function occurrences(from, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(from);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    const key = d.toDateString();
    const dk = localISO(d.getTime()).slice(0, 10);
    db.patients.forEach((p) => {
      const one = p.nextAppointment && new Date(Number(p.nextAppointment)).toDateString() === key;
      if (one) out.push({ p, date: new Date(Number(p.nextAppointment)), recurring: false, timed: true });
      if ((p.sessionDaysMask || 0) >> d.getDay() & 1 && schedActive(p, d) && !(Array.isArray(p.skipDates) && p.skipDates.includes(dk))) {
        const dt = new Date(d), timed = hasTime(p);
        if (timed) dt.setHours(Math.floor(p.sessionTimeMin / 60), p.sessionTimeMin % 60);
        else dt.setHours(23, 59, 59);
        if (one && timed && Math.abs(dt - Number(p.nextAppointment)) < 6e4) return;
        if (one && !timed) return;
        out.push({ p, date: dt, recurring: true, timed });
      }
    });
  }
  return out.sort((a, b) => a.date - b.date);
}
const occTime = (x) => x.timed ? fmtTime(x.date) : t("sched.anytime");
const startOfToday = () => {
  const d = /* @__PURE__ */ new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const recurTag = () => `<span class="tag green">${ico("repeat", 11)} ${t("sched.recurring")}</span>`;
const dayKey = (ms) => localISO(ms).slice(0, 10);
const fmtN = (n) => new Intl.NumberFormat(loc()).format(n);
const num1 = (n) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 1 }).format(n);
const avgOf = (a) => {
  const v = a.filter((x) => x != null);
  return v.length ? sum(v) / v.length : null;
};
const fmtAvg = (v) => v == null ? "\u2014" : num1(v);
const r1 = (v) => Math.round(v * 10) / 10;
const clinicName = () => String(db.settings.clinicName || "").trim() || "My Phizyo";
const fileSafe = (s) => String(s || "file").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim().slice(0, 80) || "file";
const dayAt = (n) => {
  const d = /* @__PURE__ */ new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

const LIST_FAIL = new Set();
const errorState = (list) => `<div class="empty is-error" role="alert" data-state="error" data-list="${esc(list)}"><div class="empty-icon" aria-hidden="true">${ico("info", 22)}</div><strong>${t("state.errTitle")}</strong><p>${t("state.errSub")}</p><div class="empty-actions">${btn(t("state.retry"), "list-retry", "secondary small")}</div></div>`;
function safeList(list, fn, fallback) {
  try {
    if (LIST_FAIL.has(list)) throw new Error("forced list failure: " + list);
    return fn();
  } catch (e) {
    if (typeof logError === "function") logError(e);
    return fallback(errorState(list));
  }
}
window.phizyoTest = { failList: (name, on = true) => {
  if (on) LIST_FAIL.add(name);
  else LIST_FAIL.delete(name);
  render();
} };
