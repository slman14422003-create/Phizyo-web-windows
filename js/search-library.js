const SEARCH_FIELDS = { patients: ["name", "phone", "diagnosis", "notes"], cases: ["title", "category", "regions", "keywords", "mode", "stage", "severity"], programs: ["title", "diagnosis", "audience", "regions", "stage", "modalities"] };
const hayCache = /* @__PURE__ */ new WeakMap();
function hay(type, o) {
  let h = hayCache.get(o);
  if (h === void 0) {
    h = norm(SEARCH_FIELDS[type].map((k) => o[k] ?? "").join(" \n "));
    hayCache.set(o, h);
  }
  return h;
}
function listItems(type) {
  const toks = norm(query).split(" ").filter(Boolean);
  return toks.length ? db[type].filter((o) => {
    const h = hay(type, o);
    return toks.every((x) => h.includes(x));
  }) : db[type];
}
const ptext = (s) => norm(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const pcache = /* @__PURE__ */ new WeakMap();
function pnorm(o) {
  let h = pcache.get(o);
  if (!h) {
    h = { title: ptext(o.title || ""), kw: ptext(o.keywords || ""), mid: ptext([o.category, o.regions].filter(Boolean).join(" ")), rest: ptext([o.mode, o.stage, o.severity, o.modalities, o.explanation, o.symptoms, o.goals].filter(Boolean).join(" ")) };
    pcache.set(o, h);
  }
  return h;
}
function scoreProtocol(o, toks) {
  const h = pnorm(o);
  let s = 0;
  for (const x of toks) {
    let ts = 0;
    if (h.title.includes(x)) ts = h.title.split(" ").some((w) => w.startsWith(x)) ? 14 : 10;
    else if (h.kw.includes(x)) ts = 6;
    else if (h.mid.includes(x)) ts = 4;
    else if (h.rest.includes(x)) ts = 2;
    if (!ts) return 0;
    s += ts;
  }
  if (toks.length > 1 && h.title.includes(toks.join(" "))) s += 8;
  if (db.favorites.includes(o.id)) s += 3;
  return s;
}
function caseView() {
  const list = favOnly ? db.cases.filter((o) => db.favorites.includes(o.id)) : db.cases, toks = ptext(query).split(" ").filter(Boolean), fav = (o) => db.favorites.includes(o.id) ? 1 : 0;
  if (!toks.length) return list.map((o, i) => ({ o, i })).sort((a, b) => fav(b.o) - fav(a.o) || a.i - b.i).map((x) => x.o);
  return list.map((o, i) => ({ o, i, s: scoreProtocol(o, toks) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.o);
}
function lev(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function suggestTitle() {
  const toks = ptext(query).split(" ").filter(Boolean);
  if (!toks.length) return null;
  const whole = toks.join(" ");
  let best = null, bd = Infinity;
  for (const o of db.cases) {
    const h = pnorm(o), words = [...new Set((h.title + " " + h.kw).split(" ").filter((w) => w.length > 1))];
    let tot = 0, ok = true;
    for (const x of toks) {
      let m = Infinity;
      for (const w of words) {
        const d2 = lev(x, w);
        if (d2 < m) m = d2;
      }
      const lim = x.length <= 3 ? 1 : x.length <= 6 ? 2 : 3;
      if (m > lim) {
        ok = false;
        break;
      }
      tot += m;
    }
    let d = Infinity;
    if (ok) d = tot;
    else {
      const w = lev(whole, h.title);
      if (w <= Math.max(2, Math.ceil(h.title.length * 0.25))) d = w;
    }
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}
const SAFE_FIELDS = ["title", "mode", "modalities", "dosage", "keywords", "freq", "channel", "poles", "sessionsPlan", "homeExercises", "progression"];
const SAFE_KINDS = [["elec", ["tens=", "nmes=", "ems=", "ifc=", "estim=", "electr", "interferential", "iontophoresis", "\u0643\u0647\u0631\u0628", "\u062A\u064A\u0627\u0631"]], ["heat", ["heat", "hot", "warm", "diathermy", "paraffin", "thermal", "\u062D\u0631\u0627\u0631", "\u062F\u0627\u0641\u0626", "\u0633\u062E\u0646", "\u0634\u0645\u0639"]], ["cold", ["cold", "cryo", "cooling", "ice=", "\u0628\u0631\u062F", "\u0628\u0631\u0648\u062F", "\u0628\u0627\u0631\u062F", "\u062A\u0628\u0631\u064A\u062F", "\u062B\u0644\u062C", "\u062C\u0644\u064A\u062F"]], ["mob", ["mobiliz", "mobilis", "manipul", "maitland", "mulligan", "glid", "\u062A\u062D\u0631\u064A\u0643", "\u0627\u0646\u0632\u0644\u0627\u0642", "\u062A\u0644\u0627\u0639\u0628"]], ["ex", ["exercis", "strength", "stretch", "training", "balance", "\u062A\u0645\u0631\u064A\u0646", "\u062A\u0645\u0627\u0631\u064A\u0646", "\u062A\u0642\u0648\u064A\u0629", "\u0625\u0637\u0627\u0644\u0629", "\u0627\u0637\u0627\u0644\u0647", "\u062A\u062F\u0631\u064A\u0628", "\u062A\u0648\u0627\u0632\u0646"]]].map(([k, ps]) => [k, ps.map((p) => {
  const e = p.endsWith("=");
  return [norm(e ? p.slice(0, -1) : p), e];
})]);
function getGeneralSafetyNote(o) {
  const toks = ptext(SAFE_FIELDS.map((k) => o[k] ?? "").join(" ")).split(" ").filter(Boolean);
  const keys = SAFE_KINDS.filter(([, ps]) => toks.some((tk) => ps.some(([w, e]) => e ? tk === w : tk.startsWith(w) || tk.startsWith("\u0627\u0644" + w)))).map((x) => x[0]);
  return [...keys, "general"];
}
function parseDuration(s) {
  const m = ptext(s || "").match(/\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const n = Math.round(Number(m[0].replace(",", ".")));
  return n > 0 && n <= 1440 ? n : null;
}
const caseFields = [["title", "fld.case.title", "text", "main"], ["category", "fld.category", "text", "main"], ["regions", "fld.regions", "text", "main"], ["stage", "fld.stage", "text", "main"], ["severity", "fld.severity", "text", "main"], ["mode", "fld.mode", "text", "main"], ["freq", "fld.freq", "text", "device"], ["channel", "fld.channel", "text", "device"], ["duration", "fld.duration", "text", "device"], ["poles", "fld.poles", "text", "device"], ["keywords", "fld.keywords", "text", "main"], ["explanation", "fld.explanation", "area", "device"], ["symptoms", "fld.symptoms", "area", "clinical"], ["assessment", "fld.assessment", "area", "clinical"], ["goals", "fld.goals", "area", "clinical"], ["modalities", "fld.modalities", "text", "clinical"], ["dosage", "fld.dosage", "area", "clinical"], ["sessionsPerWeek", "fld.sessionsPerWeek", "number", "clinical"], ["totalSessions", "fld.totalSessions", "number", "clinical"], ["sessionsPlan", "fld.sessionsPlan", "area", "clinical"], ["homeExercises", "fld.homeExercises", "area", "clinical"], ["precautions", "fld.precautions", "area", "clinical"], ["progression", "fld.progression", "area", "clinical"], ["tip", "fld.tip", "area", "clinical"]];
const programFields = [["title", "fld.prog.title", "text", "main"], ["diagnosis", "fld.diagnosis", "text", "main"], ["audience", "fld.audience", "text", "main"], ["regions", "fld.regions", "text", "main"], ["stage", "fld.stage", "text", "main"], ["durationWeeks", "fld.durationWeeks", "number", "plan"], ["sessionsPerWeek", "fld.sessionsPerWeek", "number", "plan"], ["sessionDuration", "fld.sessionDuration", "text", "plan"], ["modalities", "fld.modalities", "text", "plan"], ["equipment", "fld.equipment", "area", "plan"], ["goals", "fld.goals", "area", "clinical"], ["phases", "fld.phases", "area", "clinical"], ["exercises", "fld.exercises", "area", "clinical"], ["sessionsPlan", "fld.sessionsPlan", "area", "clinical"], ["outcomes", "fld.outcomes", "text", "clinical"], ["progression", "fld.progression", "area", "clinical"], ["homeProgram", "fld.homeProgram", "area", "clinical"], ["followUp", "fld.followUp", "area", "clinical"], ["precautions", "fld.precautions", "area", "clinical"], ["notes", "fld.notes", "area", "clinical"]];
let legacyLib = null;
async function loadProtocols() {
  try {
    const r = await fetch("data/protocols.json");
    if (!r.ok) throw new Error("http");
    const d = await r.json();
    legacyLib = (Array.isArray(d) ? d : []).filter((x) => x && x.id && x.title);
  } catch {
    legacyLib = null;
  }
  reconcileProtocols();
}
function protocolRefs() {
  const ids = new Set(db.favorites);
  db.patients.forEach((p) => {
    (p.assignments || []).forEach((a) => {
      if (a.type === "protocol") ids.add(a.refId);
    });
    (p.sessions || []).forEach((x) => {
      if (x.protocolId) ids.add(x.protocolId);
    });
  });
  return ids;
}
function reconcileProtocols() {
  if (!legacyLib || db.settings.libMigrated) return;
  const refs = protocolRefs();
  let n = 0;
  legacyLib.forEach((x) => {
    if (refs.has(x.id) && !db.cases.some((c) => c.id === x.id)) {
      const c = { ...x, createdAt: Date.now() - n };
      delete c.builtin;
      db.cases.push(c);
      n++;
    }
  });
  db.settings.libMigrated = true;
  save();
  if (n && page === "treatment") render();
}
const findProtocol = (id) => db.cases.find((x) => x.id === id);
const listToolbar = (kind) => {
  const ph = kind === "patients" ? t("pat.search") : kind === "cases" ? t("case.search") : t("prog.search");
  return `<div class="toolbar"><div class="searchbar" role="search">${ico("search")}<input id="searchInput" type="search" autocomplete="off" enterkeyhint="search" aria-label="${esc(ph)}" placeholder="${esc(ph)}" value="${esc(query)}"></div>${kind === "patients" ? `<button type="button" class="icon-btn filter-btn${filtersActive() ? " on" : ""}" id="filterBtn" data-action="pl-filters" aria-haspopup="dialog" aria-label="${esc(t("pl.filter"))}" title="${esc(t("pl.filter"))}">${ico("filter", 18)}</button>` : kind === "cases" ? `<button type="button" class="icon-btn fav-filter${favOnly ? " fav-on" : ""}" id="favFilter" data-action="fav-filter" aria-pressed="${favOnly}" aria-label="${esc(t("fav.only"))}" title="${esc(t("fav.only"))}">${ico("star", 18)}</button>` : ""}</div><span class="sr-only" id="resultCount" role="status" aria-live="polite"></span>`;
};
const protoMeta = (o) => [o.mode, o.freq, o.duration].filter((x) => x != null && String(x).trim() !== "").map((x) => String(x).trim()).join(" \xB7 ");
const progMeta = (o) => [o.audience, o.durationWeeks ? tn("n.weeks", o.durationWeeks) : "", o.sessionsPerWeek ? tn("n.sessionsWeek", o.sessionsPerWeek) : ""].filter(Boolean).join(" \xB7 ");
function progRow(o) {
  const m = progMeta(o);
  return `<div class="tr-row" data-open-entity="programs:${o.id}" tabindex="0" role="button"><div class="row-main"><div class="row-title">${esc(o.title || t("untitled"))}</div>${m ? `<div class="row-sub">${esc(m)}</div>` : ""}</div><span class="row-chev">${ico("arrow", 16)}</span></div>`;
}
function listResults(type) {
  if (type === "patients") {
    const pl = patientsView(), f = filtersActive();
    return { count: pl.length, html: pl.length ? `<div class="rows">${pl.map(patientRow).join("")}</div>` : empty("patients", f ? t("pl.filtered") : query ? t("noResults") : t("pat.none"), f || query ? t("tryOther") : t("pat.noneSub"), f ? btn(t("pl.reset"), "pl-reset", "secondary small") : "") };
  }
  if (type === "cases") {
    const list2 = caseView();
    if (list2.length) return { count: list2.length, html: `<div class="rows">${list2.map(protoRow).join("")}</div>` };
    if (query) {
      const sug = suggestTitle();
      return { count: 0, html: empty("cases", t("noResults"), t("tryOther"), sug ? `<button type="button" class="btn secondary small" data-suggest="${esc(sug.title)}">${t("srch.didYouMean")} ${esc(sug.title)}</button>` : "") };
    }
    if (favOnly && db.cases.length) return { count: 0, html: empty("favorites", t("fav.none"), "") };
    return { count: 0, html: empty("cases", t("case.none"), "", btn(ico("plus", 15) + " " + t("case.createFirst"), "add-case")) };
  }
  const list = listItems("programs");
  return { count: list.length, html: list.length ? `<div class="rows">${list.map(progRow).join("")}</div>` : empty("programs", query ? t("noResults") : t("prog.none"), query ? t("tryOther") : "") };
}
function updateResults() {
  const kind = listKind();
  if (!kind) return;
  const r = $("#results");
  if (!r) return;
  const x = listResults(kind);
  r.innerHTML = x.html;
  const c = $("#resultCount");
  if (c) c.textContent = tn("records", x.count);
  const fb = $("#filterBtn");
  if (fb) fb.classList.toggle("on", filtersActive());
}
function wireSearch() {
  const s = $("#searchInput");
  if (!s) return;
  let tm = 0;
  s.addEventListener("input", () => {
    query = s.value;
    clearTimeout(tm);
    tm = setTimeout(updateResults, 150);
  });
}
