let I18N = { ar: {}, en: {}, fa: {}, tr: {}, fr: {}, es: {}, ur: {} }, REPORT_CSS = "";
const EXT_ROWS = (g) => window.PhizyoExt && window.PhizyoExt.rows ? window.PhizyoExt.rows(g) : [];
const KEY = "myphizyo.web.v2", LEGACY = "phyzio.web.v1", SCHEMA = 2, DB_NAME = "myphizyo", DB_VERSION = 1, UNDO_MS = 7e3;
const PALETTES = ["terracotta", "ocean", "emerald", "violet", "rose", "graphite"], MOTIONS = ["system", "on", "off"], BUILD = window.__BUILD || { id: "dev", version: "dev", date: "" }, APP_VERSION = BUILD.id === "dev" ? "dev" : BUILD.version + " \xB7 " + BUILD.id, PREV_MS = 6e5;
const LANGS = { ar: { dir: "rtl", loc: "ar-u-nu-latn", name: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" }, en: { dir: "ltr", loc: "en", name: "English" }, fa: { dir: "rtl", loc: "fa", name: "\u0641\u0627\u0631\u0633\u06CC" }, tr: { dir: "ltr", loc: "tr", name: "T\xFCrk\xE7e" }, fr: { dir: "ltr", loc: "fr", name: "Fran\xE7ais", part: 1 }, es: { dir: "ltr", loc: "es", name: "Espa\xF1ol", part: 1 }, ur: { dir: "rtl", loc: "ur-u-nu-latn", name: "\u0627\u0631\u062F\u0648", part: 1 } };
const PAGES = {};
const langLabel = (k, v) => v.name + (v.part ? " \xB7 " + t("lang.partial") : "");
const SESSION_STATUS = ["done", "cancelled", "noshow", "postponed"];
const isDone = (s) => !s || !s.status || s.status === "done";
const isUndoc = (s) => isDone(s) && !String(s.notes || "").trim() && !String(s.protocol || "").trim();
const slotMin = () => Number(db.settings.defaultDuration) > 0 ? Number(db.settings.defaultDuration) : 45;
const schedEnd = (p) => {
  if (!(p && p.sessionStart && p.sessionWeeks)) return 0;
  const d = new Date(p.sessionStart);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + p.sessionWeeks * 7);
  return d.getTime();
};
const schedActive = (p, d) => {
  const e = schedEnd(p);
  if (!e) return true;
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  return x.getTime() >= p.sessionStart && x.getTime() < e;
};
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
let lang = "ar";
const loc = () => LANGS[lang].loc;
const t = (k, p) => {
  let s = (I18N[lang] && I18N[lang][k]) ?? I18N.en[k] ?? I18N.ar[k] ?? k;
  if (p) s = s.replace(/\{(\w+)\}/g, (m, n) => p[n] ?? "");
  return s;
};
const pad = (n) => String(n).padStart(2, "0");
const localISO = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const today = () => localISO(Date.now()).slice(0, 10);
const fmtDate = (v) => v ? new Date(Number(v)).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" }) : "\u2014";
const fmtTime = (d) => d.toLocaleTimeString(loc(), { hour: "numeric", minute: "2-digit" });
const fmtMin = (m) => fmtTime(new Date(2e3, 0, 1, Math.floor(m / 60), m % 60));
const dayName = (i, style = "short") => new Date(2023, 0, 1 + i).toLocaleDateString(loc(), { weekday: style });
const money = (n) => "\u2066" + new Intl.NumberFormat(loc(), { maximumFractionDigits: 2 }).format(Number(n) || 0) + "\u2069 " + (db.settings.currency || "\u20AC");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sum = (a) => a.reduce((n, x) => n + (Number(x) || 0), 0);
const AR_MARKS = /[ً-ٰٟۖ-ۭـ̀-ͯ]/g;
const AR_MAP = { "\u0671": "\u0627", "\u0649": "\u064A", "\u06CC": "\u064A", "\u06D0": "\u064A", "\u0626": "\u064A", "\u0624": "\u0648", "\u0629": "\u0647", "\u06C1": "\u0647", "\u06BE": "\u0647", "\u06A9": "\u0643", "\u06AA": "\u0643", "\u0621": "", "\u0131": "i" };
function norm(s) {
  return String(s ?? "").replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627").normalize("NFKD").toLowerCase().replace(AR_MARKS, "").replace(/[٠-٩۰-۹]/g, (c) => {
    const n = c.charCodeAt(0);
    return String(n >= 1776 ? n - 1776 : n - 1632);
  }).replace(/[ٱىیېئؤةہھکڪءı]/g, (c) => AR_MAP[c] ?? c).replace(/\s+/g, " ").trim();
}
const DAYWORDS = [["\u0627\u062D\u062F", "sunday", "sun", "pazar", "\u064A\u0643\u0634\u0646\u0628\u0647"], ["\u0627\u062B\u0646\u064A\u0646", "monday", "mon", "pazartesi", "\u062F\u0648\u0634\u0646\u0628\u0647"], ["\u062B\u0644\u0627\u062B\u0627\u0621", "tuesday", "tue", "sali", "\u0633\u0647\u0634\u0646\u0628\u0647"], ["\u0627\u0631\u0628\u0639\u0627\u0621", "wednesday", "wed", "carsamba", "\u0686\u0647\u0627\u0631\u0634\u0646\u0628\u0647"], ["\u062E\u0645\u064A\u0633", "thursday", "thu", "persembe", "\u067E\u0646\u062C\u0634\u0646\u0628\u0647"], ["\u062C\u0645\u0639\u0647", "friday", "fri", "cuma"], ["\u0633\u0628\u062A", "saturday", "sat", "cumartesi", "\u0634\u0646\u0628\u0647"]];
const DAYLOOKUP = DAYWORDS.flatMap((ws, i) => ws.map((w) => [norm(w), i])).sort((a, b) => b[0].length - a[0].length);
const dayIndexOf = (s) => {
  const n = norm(s);
  if (!n) return -1;
  const h = DAYLOOKUP.find(([w]) => n.includes(w));
  return h ? h[1] : -1;
};
const parseTime = (s) => {
  const m = norm(s).match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  return h < 24 && mi < 60 ? h * 60 + mi : null;
};
const cleanPain = (v) => v == null || v === "" || Number(v) < 0 || !Number.isFinite(Number(v)) ? null : Number(v);
const DAY_SHORT = { ar: ["\u062D", "\u0646", "\u062B", "\u0631", "\u062E", "\u062C", "\u0633"], fa: ["\u06CC", "\u062F", "\u0633", "\u0686", "\u067E", "\u062C", "\u0634"], en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], tr: ["Pz", "Pt", "Sa", "\xC7a", "Pe", "Cu", "Ct"] };
const dayShort = (i) => {
  const a = DAY_SHORT[lang];
  if (a) return a[i];
  try {
    return new Intl.DateTimeFormat(loc(), { weekday: "short" }).format(new Date(2023, 0, 1 + i));
  } catch {
    return DAY_SHORT.en[i];
  }
};
const weekOrder = () => lang === "ar" || lang === "fa" ? [6, 0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0];
const daysOf = (p) => [0, 1, 2, 3, 4, 5, 6].filter((i) => (p.sessionDaysMask || 0) >> i & 1);
const hasTime = (p) => typeof p.sessionTimeMin === "number" && p.sessionTimeMin >= 0 && p.sessionTimeMin < 1440;
const GM_SET = ["\u0630\u0643\u0631", "male", "m", "\u0645\u0631\u062F", "erkek"].map(norm), GF_SET = ["\u0623\u0646\u062B\u0649", "female", "f", "\u0632\u0646", "kadin", "kad\u0131n"].map(norm);
function normGender(g) {
  const s = String(g ?? "").trim();
  if (!s) return "";
  if (s === "male" || s === "female") return s;
  const n = norm(s);
  if (GM_SET.includes(n)) return "male";
  if (GF_SET.includes(n)) return "female";
  return s;
}
const genderLabel = (g) => g === "male" ? t("g.male") : g === "female" ? t("g.female") : g || "";
function ageFromBirth(v) {
  if (!v || typeof v !== "string") return null;
  const d = /* @__PURE__ */ new Date(v + "T12:00:00");
  if (Number.isNaN(d.getTime())) return null;
  const n = /* @__PURE__ */ new Date();
  let a = n.getFullYear() - d.getFullYear();
  const m = n.getMonth() - d.getMonth();
  if (m < 0 || m === 0 && n.getDate() < d.getDate()) a--;
  return a >= 0 && a <= 130 ? a : null;
}
const patientAge = (p) => {
  const a = ageFromBirth(p.birthDate);
  return a != null ? a : p.age ?? "";
};
function blank() {
  return { schemaVersion: SCHEMA, patients: [], cases: [], programs: [], favorites: [], files: [], settings: { theme: "system", palette: "terracotta", reduceMotion: "system", onboarded: false, lastBackupAt: 0, currency: "\u20AC", language: "ar", clinicName: "", notifications: false, remindLeads: [30], remindMorning: false, remindMorningAt: 480, remindEvening: false, remindEveningAt: 1200, remindNames: false, remindSound: true, recentSearches: [], defaultFee: "", defaultDuration: "", remindTemplate: "" } };
}
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
function upgradePatient(p) {
  const o = { ...(isObj(p) ? p : {}) };
  o.id = o.id || uid();
  ["sessions", "payments", "assignments"].forEach((k) => {
    if (!Array.isArray(o[k])) o[k] = [];
  });
  if (typeof o.sessionDaysMask !== "number") {
    let mask = 0;
    const src = Array.isArray(o.sessionDays) ? o.sessionDays : typeof o.sessionDays === "string" ? o.sessionDays.split(/[،,;]/) : [];
    src.forEach((s) => {
      const i = dayIndexOf(s);
      if (i >= 0) mask |= 1 << i;
    });
    o.sessionDaysMask = mask;
  }
  if (typeof o.sessionTimeMin !== "number") o.sessionTimeMin = parseTime(o.sessionTime);
  delete o.sessionDays;
  delete o.sessionTime;
  o.sessions = o.sessions.filter(isObj).map((s) => ({ ...s, id: s.id || uid(), status: SESSION_STATUS.includes(s.status) ? s.status : "done", painBefore: cleanPain(s.painBefore), painAfter: cleanPain(s.painAfter) }));
  o.payments = o.payments.filter(isObj).map((x) => ({ ...x, id: x.id || uid() }));
  o.assignments = o.assignments.filter(isObj);
  return o;
}
const BAD_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
function cleanDeep(v, d = 0) {
  if (d > 40) return null;
  if (Array.isArray(v)) return v.map((x) => cleanDeep(x, d + 1));
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) {
      if (BAD_KEYS.has(k)) continue;
      o[k] = cleanDeep(v[k], d + 1);
    }
    return o;
  }
  return v;
}
function cleanSettings(s) {
  const o = { ...s };
  if (!["light", "dark", "system"].includes(o.theme)) delete o.theme;
  if (typeof o.palette !== "string" || !/^[a-z]{3,12}$/.test(o.palette)) delete o.palette;
  if (!["reduce", "full", "system"].includes(o.reduceMotion)) delete o.reduceMotion;
  if (!LANGS[o.language]) delete o.language;
  ["currency", "clinicName"].forEach((k) => {
    if (k in o) o[k] = String(o[k] ?? "").slice(0, 80);
  });
  return o;
}
function migrate(d) {
  const src = d && typeof d === "object" ? cleanDeep(d) : {};
  const v = Number(src.schemaVersion) || 0;
  const base = blank();
  const o = { ...base, ...src, settings: { ...base.settings, ...cleanSettings(src.settings && typeof src.settings === "object" ? src.settings : {}) } };
  delete o.exportedAt;
  delete o.app;
  ["patients", "cases", "programs", "favorites", "files"].forEach((k) => {
    if (!Array.isArray(o[k])) o[k] = [];
  });
  o.patients = o.patients.filter(isObj).map(upgradePatient);
  o.cases = o.cases.filter(isObj).map((x) => x.id ? x : { ...x, id: uid() });
  o.programs = o.programs.filter(isObj).map((x) => x.id ? x : { ...x, id: uid() });
  if (!LANGS[o.settings.language]) o.settings.language = "ar";
  if (!Array.isArray(o.settings.recentSearches)) o.settings.recentSearches = [];
  o.patients.forEach((p) => {
    const g = normGender(p.gender);
    if (g !== p.gender) p.gender = g;
    p.skipDates = Array.isArray(p.skipDates) ? [...new Set(p.skipDates.filter((x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x)))].sort().slice(0, 400) : [];
  });
  if (!PALETTES.includes(o.settings.palette)) o.settings.palette = "terracotta";
  if (!MOTIONS.includes(o.settings.reduceMotion)) o.settings.reduceMotion = "system";
  o.settings.lastBackupAt = Number(o.settings.lastBackupAt) || 0;
  if (typeof cleanRemind === "function") cleanRemind(o.settings);
  const hadFlag = !!(src.settings && typeof src.settings.onboarded === "boolean");
  o.settings.onboarded = hadFlag ? src.settings.onboarded : o.patients.length + o.cases.length + o.programs.length + o.files.length > 0;
  o.schemaVersion = SCHEMA;
  return o;
}
let selMode = false, selIds = /* @__PURE__ */ new Set(), db = blank(), page = "home", query = "", selectedId = null, detailTab = "overview", idb = null, persisted = false, storeMode = "idb", filesDb = null, updating = false, calMonth = null, calDay = null, plSort = "next", plBal = "all", plAppt = "all", printState = null, treatTab = "protocols", favOnly = false, apView = "week", vtPatient = null, progId = null;
const guideCache = {};
const CHUNKS = window.__CHUNKS || {}, lazyP = {}, langP = {};
function lazy(n) {
  return lazyP[n] || (lazyP[n] = new Promise((res, rej) => {
    let tries = 0;
    const go = () => {
      const e = document.createElement("script");
      e.src = CHUNKS[n] || "js/lazy/" + n + ".js";
      e.onload = () => res();
      e.onerror = () => {
        e.remove();
        if (++tries < 3) return setTimeout(go, 500 * tries * tries);
        delete lazyP[n];
        rej(new Error(n));
      };
      document.head.append(e);
    };
    go();
  }));
}
function loadLang(l) {
  return CORE_LANGS.includes(l) ? loadOne(l) : Promise.all([loadOne(l), loadOne("en")]).then(() => {
  });
}
const CORE_LANGS = ["ar", "en", "fa", "tr"];
function loadOne(l) {
  if (I18N[l] && Object.keys(I18N[l]).length) return Promise.resolve();
  return langP[l] || (langP[l] = (window.__lang0 && window.__lang0.l === l && window.__lang0.p || Promise.resolve(null)).then((d) => d || fetch("data/i18n/" + l + ".json").then((r) => {
    if (!r.ok) throw new Error(l);
    return r.json();
  })).then((d) => {
    if (!d) throw new Error(l);
    I18N[l] = d;
  }).catch((e) => {
    delete langP[l];
    throw e;
  }));
}
const PR = {};
const hasKey = (k) => !!I18N[lang] && k in I18N[lang];
function tn(k, n, p) {
  n = Number(n) || 0;
  const lc = loc();
  const c = (PR[lc] || (PR[lc] = new Intl.PluralRules(lc))).select(n), key = hasKey(k + "." + c) ? k + "." + c : hasKey(k + ".other") ? k + ".other" : k;
  return t(key, { ...p, n: fmtN(n) });
}
function idbOpen() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("none"));
    let r;
    try {
      r = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      return rej(e);
    }
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => {
        try {
          r.result.close();
        } catch {
        }
        if (typeof staleBlocked !== "undefined") staleBlocked = true;
        if (window.storeBanner) window.storeBanner("unsaved");
      };
      res(r.result);
    };
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error("blocked"));
  });
}
function readLegacy() {
  for (const k of [KEY, LEGACY]) {
    try {
      const v = JSON.parse(localStorage.getItem(k) || "null");
      if (v && typeof v === "object") return v;
    } catch {
    }
  }
  return null;
}
