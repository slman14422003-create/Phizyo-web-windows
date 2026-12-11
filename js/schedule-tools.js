function applySched(np, old, v) {
  const mask = v.sessionDaysMask || 0, w = v.sessionWeeks;
  if (!mask || !w) {
    np.sessionWeeks = null;
    np.sessionStart = null;
    return;
  }
  const same = old && old.sessionStart && old.sessionWeeks === w;
  np.sessionWeeks = w;
  np.sessionStart = same ? old.sessionStart : startOfToday().getTime();
}
function wireSched(m, p) {
  const wk = m.el.querySelector("[name=sessionWeeks]");
  if (!wk) return;
  const host = wk.closest(".field");
  host.insertAdjacentHTML("afterend", '<div class="sched-sum full" id="schedSum" aria-live="polite" hidden></div>');
  const box = m.el.querySelector("#schedSum"), tmEl = m.el.querySelector("[name=sessionTimeMin]");
  const upd = () => {
    let mask = 0;
    for (let i = 0; i < 7; i++) {
      const c = m.el.querySelector(`[name=day${i}]`);
      if (c && c.checked) mask |= 1 << i;
    }
    if (!mask) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const w = Number(wk.value);
    if (!wk.value.trim() || !Number.isInteger(w) || w < 1) {
      box.className = "sched-sum full is-open";
      box.textContent = t("ws.open");
      return;
    }
    const nd = [0, 1, 2, 3, 4, 5, 6].filter((i) => mask >> i & 1).length, same = p && p.sessionStart && p.sessionWeeks === w, start = same ? p.sessionStart : startOfToday().getTime(), end = start + w * 7 * 864e5;
    let first = 0, last = 0;
    for (let i = 0; i < 7 && !first; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      if (mask >> d.getDay() & 1) first = d.getTime();
    }
    for (let i = 1; i <= 7 && !last; i++) {
      const d = new Date(end);
      d.setDate(d.getDate() - i);
      if (mask >> d.getDay() & 1) last = d.getTime();
    }
    const tm = tmEl && tmEl.value ? parseTime(tmEl.value) : null;
    box.className = "sched-sum full";
    box.textContent = t("ws.sum", { d: fmtN(nd), w: fmtN(w), n: fmtN(nd * w), from: fmtDate(first), to: fmtDate(last) }) + (tm != null ? " \xB7 " + fmtMin(tm) : "");
  };
  m.el.addEventListener("input", upd);
  m.el.addEventListener("change", upd);
  upd();
}
function openRecurring(p) {
  if (!p) return;
  const fields = [{ k: "sessionDaysMask", l: t("p.days"), type: "days" }, { k: "sessionTimeMin", l: t("p.time"), type: "time" }, { k: "sessionWeeks", l: t("p.weeks"), type: "number", ph: t("p.weeksPh") }];
  const vals = { sessionDaysMask: p.sessionDaysMask || 0, sessionTimeMin: p.sessionTimeMin, sessionWeeks: p.sessionWeeks || (p.sessionDaysMask ? "" : 8) };
  let busy = false;
  const skips = new Set(Array.isArray(p.skipDates) ? p.skipDates : []);
  const m = openModal(t("rec.title", { name: p.name }), formBody(fields, vals), { onSave: async (mm) => {
    if (busy) return;
    const v = validate(mm, fields, { sessionWeeks: [rn(1, 104, true)] });
    if (!v) return;
    if (!v.sessionDaysMask) {
      toast(t("rec.pickDays"));
      return;
    }
    const np = { ...p, sessionDaysMask: v.sessionDaysMask, sessionTimeMin: v.sessionTimeMin, skipDates: [...skips].filter((x) => x >= today()).sort() };
    applySched(np, p, v);
    busy = true;
    const ok = await confirmConflicts(np);
    busy = false;
    if (!ok) return;
    Object.assign(p, np);
    save();
    closeModal(mm);
    render();
    toast(t("rec.saved"));
  }, saveLabel: t("save") });
  wireSched(m, p);
  wireSkips(m, skips);
}
function wireSkips(m, skips) {
  const host = m.el.querySelector(".modal-body");
  if (!host) return;
  host.insertAdjacentHTML("beforeend", `<div class="skip-box" id="skipBox"><div class="skip-h">${ico("calendar", 16)} ${t("rec.skipTitle")}</div><p class="hint">${t("rec.skipHint")}</p><div class="skip-list" id="skipList"></div><div class="skip-add"><label class="sr-only" for="skipDate">${t("rec.skipTitle")}</label><input type="date" id="skipDate" min="${today()}"><button type="button" class="btn secondary small" id="skipAdd">${t("rec.skipAdd")}</button></div></div>`);
  const list = m.el.querySelector("#skipList"), inp = m.el.querySelector("#skipDate");
  const draw = () => {
    const a = [...skips].filter((x) => x >= today()).sort();
    list.innerHTML = a.length ? a.map((x) => `<span class="skip-chip">${esc(fmtDate((/* @__PURE__ */ new Date(x + "T12:00:00")).getTime()))}<button type="button" data-skip-del="${esc(x)}" aria-label="${esc(t("rec.skipRemove"))}">\xD7</button></span>`).join("") : `<span class="hint">${t("rec.skipNone")}</span>`;
  };
  m.el.addEventListener("click", (e) => {
    const d = e.target.closest && e.target.closest("[data-skip-del]");
    if (d) {
      skips.delete(d.dataset.skipDel);
      m.dirty = true;
      draw();
      return;
    }
    if (e.target.closest && e.target.closest("#skipAdd")) {
      const v = inp.value;
      if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today()) {
        skips.add(v);
        inp.value = "";
        m.dirty = true;
        draw();
      }
    }
  });
  draw();
}
function findConflicts(np) {
  const dur = slotMin() * 6e4, t0 = startOfToday().getTime(), out = [], seen = /* @__PURE__ */ new Set(), others = db.patients.filter((x) => x.id !== np.id);
  if (!others.length) return out;
  const cands = [], a = Number(np.nextAppointment);
  if (a && a >= t0) cands.push({ at: a, weekly: false });
  const mask = np.sessionDaysMask || 0;
  if (mask && hasTime(np)) {
    const e = schedEnd(np), limit = Math.min(e || Infinity, t0 + 56 * 864e5);
    for (let i = 0; i < 56; i++) {
      const d = new Date(t0);
      d.setDate(d.getDate() + i);
      if (d.getTime() >= limit) break;
      if (mask >> d.getDay() & 1 && schedActive(np, d)) {
        d.setHours(Math.floor(np.sessionTimeMin / 60), np.sessionTimeMin % 60, 0, 0);
        cands.push({ at: d.getTime(), weekly: true });
      }
    }
  }
  if (!cands.length) return out;
  const dayCache = /* @__PURE__ */ new Map(), occOf = (ms) => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    const k = d.getTime();
    if (!dayCache.has(k)) dayCache.set(k, occurrences(d, 1).filter((x) => x.timed && x.p.id !== np.id));
    return dayCache.get(k);
  };
  for (const c of cands) {
    for (const x of occOf(c.at)) {
      if (Math.abs(x.date.getTime() - c.at) >= dur) continue;
      const wd = new Date(c.at).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "short" }), key = x.p.id + "|" + (c.weekly ? new Date(c.at).getDay() : new Date(c.at).toDateString()) + "|" + x.date.getHours() + ":" + x.date.getMinutes();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push("\u2022 " + x.p.name + " \u2014 " + (c.weekly ? dayName(new Date(c.at).getDay(), "long") + " " + fmtTime(x.date) + " (" + t("cf.weekly") + ")" : wd + " " + fmtTime(x.date)));
    }
  }
  return out.length > 4 ? [...out.slice(0, 4), "\u2026"] : out;
}
async function confirmConflicts(np) {
  const cf = findConflicts(np);
  if (!cf.length) return true;
  return confirmDialog({ title: t("cf.title"), message: t("cf.msg", { list: cf.join("\n") }), ok: t("cf.save"), danger: false });
}
function remindMsg(vars) {
  const tpl = String(db.settings.remindTemplate || "").trim();
  return tpl ? tpl.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : t("wa.remindMsg", vars);
}
function openRemindTemplate() {
  const body = `<div class="field"><label for="tplText">${t("tpl.label")}</label><textarea id="tplText" rows="6" dir="auto">${esc(db.settings.remindTemplate || t("wa.remindMsg"))}</textarea></div><p class="hint" style="margin:8px 0 0">${t("tpl.hint")}</p><div class="tpl-prev"><b>${t("tpl.preview")}</b><p id="tplPrev"></p></div>`;
  const m = openModal(t("tpl.title"), body, { saveLabel: t("save"), onSave: (mm) => {
    const v = mm.el.querySelector("#tplText").value.trim();
    db.settings.remindTemplate = v === t("wa.remindMsg") ? "" : v;
    save();
    closeModal(mm);
    toast(t("tpl.saved"));
  } });
  const ta = m.el.querySelector("#tplText"), pv = m.el.querySelector("#tplPrev"), demo = { name: db.patients[0]?.name || t("tpl.demoName"), clinic: clinicName(), when: new Date(Date.now() + 864e5).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }) + " \xB7 " + fmtMin(10 * 60) };
  const upd = () => {
    pv.textContent = ta.value.replace(/\{(\w+)\}/g, (x, k) => demo[k] ?? x);
  };
  ta.addEventListener("input", upd);
  upd();
  m.foot.append(mkBtn(t("tpl.reset"), "secondary small", () => {
    ta.value = t("wa.remindMsg");
    upd();
    m.dirty = true;
  }));
}
function undocBanner(p) {
  const n = (p.sessions || []).filter(isUndoc).length;
  return n ? `<div class="ud-banner" role="status">${ico("info", 16)}<span>${tn("ud.banner", n)}</span></div>` : "";
}
function editSession(pid, sid) {
  const p = db.patients.find((x) => x.id === pid), s = p && (p.sessions || []).find((x) => x.id === sid);
  if (s) openSessionForm(p, { session: s });
}
function patientTools() {
  const p = db.patients.find((x) => x.id === selectedId);
  if (!p) return;
  const items = [["bell", t("tools.remind"), "wa-remind"], ["repeat", t("tools.recurring"), "pd-recurring"], ["download", t("tools.csv"), "pd-csv"], ["edit", t("tools.template"), "pd-template"]];
  openModal(t("tools.title"), `<div class="sheet-list">${items.map(([i, l, a]) => `<button type="button" class="sheet-item" data-action="${a}"><span class="set-ico" aria-hidden="true">${ico(i, 18)}</span><span>${l}</span>${ico("arrow", 16)}</button>`).join("")}</div>`, { sheet: true, hideOk: true });
}
function apMenu(pid, at) {
  const p = db.patients.find((x) => x.id === pid);
  if (!p) return;
  const ph = normPhone(p.phone), call = /^\+?\d{5,20}$/.test(ph), d = new Date(at), timed = at < startOfToday().getTime() + 864e5 * 3650 && d.getHours() !== 23;
  const sub = d.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }) + (d.getHours() === 23 && d.getMinutes() === 59 ? "" : " \xB7 " + fmtTime(d));
  const it = (i, l, attr) => `<button type="button" class="sheet-item" ${attr}><span class="set-ico" aria-hidden="true">${ico(i, 18)}</span><span>${l}</span>${ico("arrow", 16)}</button>`;
  const body = `<p class="apm-sub">${esc(sub)}</p><div class="sheet-list">${it("patients", t("apm.open"), `data-action="ap-open" data-pid="${p.id}"`)}${it("plus", t("apm.log"), `data-action="ap-log" data-pid="${p.id}" data-at="${at}"`)}${it("check", t("apm.done"), `data-action="ap-done" data-pid="${p.id}" data-at="${at}"`)}${call ? `<a class="sheet-item" href="tel:${ph}" data-close><span class="set-ico" aria-hidden="true">${ico("phone", 18)}</span><span>${t("ct.call")}</span>${ico("arrow", 16)}</a>` : ""}</div>`;
  openModal(esc(p.name), body, { sheet: true, hideOk: true });
}
function apDone(pid, at) {
  const p = db.patients.find((x) => x.id === pid);
  if (!p) return;
  const when = at <= Date.now() ? at : Date.now(), dm = Number(db.settings.defaultDuration);
  const s = { id: uid(), status: "done", date: when, protocol: "", durationMin: dm > 0 ? dm : null, painBefore: null, painAfter: null, fee: Number(p.sessionFee || db.settings.defaultFee) || 0, notes: "" };
  undoable(t("apm.doneToast", { name: p.name }), () => {
    p.sessions = p.sessions || [];
    p.sessions.push(s);
  }, () => {
    const i = p.sessions.indexOf(s);
    if (i >= 0) p.sessions.splice(i, 1);
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ap-menu]");
  if (b) {
    e.stopPropagation();
    const [pid, at] = b.dataset.apMenu.split("|");
    apMenu(pid, Number(at));
    return;
  }
  const es = e.target.closest("[data-edit-session]");
  if (es) {
    editSession(selectedId, es.dataset.editSession);
  }
}, true);
function refreshCalendarPanel() {
  if (page === "schedule" && !modalStack.length && document.visibilityState === "visible") {
    const ae = document.activeElement;
    if (ae && ae.closest && ae.closest("#calPanel") && ae.tagName !== "BODY" && ae.matches("[data-cal-day],[data-cal]")) return;
    const el = $("#calPanel");
    if (el) calRefresh();
  }
}
setInterval(refreshCalendarPanel, 6e4);
["visibilitychange", "focus", "pageshow", "online"].forEach((ev) => addEventListener(ev, refreshCalendarPanel));
const selList = () => db.patients.filter((p) => selIds.has(p.id));
function selBarSync() {
  let bar = $("#selBar");
  document.body.classList.toggle("sel-on", selMode && page === "patients");
  if (!selMode || page !== "patients") {
    if (bar) bar.remove();
    return;
  }
  const n = selIds.size, btn1 = (a, i, l) => `<button type="button" class="sel-act" data-action="${a}" ${n ? "" : "disabled"}>${ico(i, 20)}<span>${l}</span></button>`;
  const html = `<div class="sel-count" aria-live="polite">${tn("bulk.count", n)}</div><div class="sel-acts">${btn1("sel-share", "file", t("bulk.share"))}${btn1("sel-remind", "bell", t("bulk.remind"))}${btn1("sel-export", "download", t("bulk.export"))}</div><div class="sel-side"><button type="button" class="sel-link" data-action="sel-all">${t("bulk.all")}</button><button type="button" class="sel-link" data-action="sel-cancel">${t("cancel")}</button></div>`;
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "selBar";
    bar.className = "sel-bar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", t("bulk.toggle"));
    document.body.append(bar);
  }
  bar.innerHTML = html;
}
function selToggleMode(on) {
  selMode = on == null ? !selMode : on;
  if (!selMode) selIds.clear();
  updateResults();
  const b = $(".sel-toggle");
  if (b) {
    b.classList.toggle("on", selMode);
    b.setAttribute("aria-pressed", String(selMode));
  }
  selBarSync();
}
function selToggle(id) {
  if (selIds.has(id)) selIds.delete(id);
  else selIds.add(id);
  const row = $$(".pr-row").find((r) => r.dataset.openPatient === id);
  if (row) {
    const on = selIds.has(id);
    row.setAttribute("aria-pressed", String(on));
    row.parentNode.classList.toggle("is-sel", on);
    const c = row.querySelector(".pr-chk");
    if (c) c.classList.toggle("on", on);
  }
  selBarSync();
}
document.addEventListener("click", (e) => {
  if (!selMode || page !== "patients") return;
  const row = e.target.closest(".pr-row");
  if (!row) return;
  e.stopPropagation();
  e.preventDefault();
  selToggle(row.dataset.openPatient);
}, true);
function selShare() {
  const L = selList().map((p) => {
    const tt = patientTotals(p), w = whenOf(p), parts = [p.name];
    if (p.phone) parts.push(p.phone);
    if (w) parts.push(w);
    if (tt.balance > 5e-3) parts.push(t("d.due", { v: money(tt.balance) }));
    return "\u2022 " + parts.join(" \u2014 ");
  });
  if (!L.length) return;
  shareTextOut(t("bulk.shareTitle"), [t("bulk.shareHead", { clinic: clinicName(), n: fmtN(L.length) }), "", ...L].join("\n"), t("bulk.shareTitle"));
}
function selRemind() {
  const L = selList(), withAppt = L.filter((p) => nextTime(p) !== Infinity);
  if (!withAppt.length) {
    toast(t("bulk.noAppt"));
    return;
  }
  const rows = L.map((p) => {
    const ok = nextTime(p) !== Infinity;
    return `<div class="tr-row${ok ? "" : " is-off"}" ${ok ? `data-bulk-remind="${p.id}" tabindex="0" role="button"` : ""}><span class="up-av" aria-hidden="true">${esc(initials(p.name))}</span><div class="row-main"><div class="row-title">${esc(p.name)}</div><div class="row-sub">${ok ? esc(whenOf(p)) : t("bulk.noApptOne")}</div></div>${ok ? `<span class="row-chev">${ico("arrow", 16)}</span>` : ""}</div>`;
  }).join("");
  openModal(t("bulk.remindTitle"), `<p class="hint" style="margin:0 0 10px">${t("bulk.remindHint")}</p><div class="rows">${rows}</div>`, { sheet: true, hideOk: true });
}
document.addEventListener("click", (e) => {
  const r = e.target.closest("[data-bulk-remind]");
  if (r) remindWa(r.dataset.bulkRemind);
});
function selExport() {
  const L = selList();
  if (!L.length) return;
  exportCsvFor(L, L.length === 1 ? L[0].name : t("bulk.fileTag", { n: L.length }));
}
const _renderV2 = render;
render = function() {
  if (selMode && page !== "patients") {
    selMode = false;
    selIds.clear();
  }
  _renderV2();
  selBarSync();
};
const _updateResultsV2 = updateResults;
updateResults = function() {
  _updateResultsV2();
  if (selMode) {
    const ids = new Set(db.patients.map((p) => p.id));
    [...selIds].forEach((i) => {
      if (!ids.has(i)) selIds.delete(i);
    });
    selBarSync();
  }
};
function suggestions() {
  const out = [], now = Date.now();
  if (!db.patients.length) return out;
  const nx = todayItems().find((x) => !x.done && x.timed && x.date.getTime() + slotMin() * 6e4 > now && x.date.getTime() - now <= 36e5);
  if (nx) {
    const m = Math.max(0, Math.round((nx.date.getTime() - now) / 6e4));
    out.push({ k: "soon", icon: "clock", text: m > 0 ? t("sg.soon", { name: nx.p.name, m: fmtN(m) }) : t("sg.nowSess", { name: nx.p.name }), pid: nx.p.id });
  }
  let ud = 0, udP = null, udN = 0;
  db.patients.forEach((p) => {
    const n = (p.sessions || []).filter(isUndoc).length;
    ud += n;
    if (n > udN) {
      udN = n;
      udP = p;
    }
  });
  if (ud) out.push({ k: "undoc", icon: "edit", text: tn("sg.undoc", ud), pid: udP.id });
  let dp = null, db0 = 0;
  db.patients.forEach((p) => {
    const b = patientTotals(p).balance;
    if (b > db0 + 5e-3) {
      db0 = b;
      dp = p;
    }
  });
  if (dp) out.push({ k: "dues", icon: "wallet", text: t("sg.dues", { name: dp.name, v: money(db0) }), pid: dp.id });
  if (!occurrences(dayAt(1), 1).length) out.push({ k: "tomorrow", icon: "caldots", text: t("sg.noTomorrow") });
  let lp = null, ld = 0;
  db.patients.forEach((p) => {
    const ss = (p.sessions || []).filter(isDone);
    if (!ss.length || nextTime(p) !== Infinity) return;
    const last = Math.max(...ss.map((s) => Number(s.date))), d = Math.floor((now - last) / 864e5);
    if (d >= 21 && d > ld) {
      ld = d;
      lp = p;
    }
  });
  if (lp) out.push({ k: "lapsed", icon: "patients", text: t("sg.lapsed", { name: lp.name, d: fmtN(ld) }), pid: lp.id });
  return out.slice(0, 3);
}
function sgRow() {
  const l = suggestions();
  return l.length ? `<div class="sg-row" role="list" aria-label="${esc(t("sg.title"))}">${l.map((x) => `<button type="button" class="sg-chip" role="listitem" data-action="sg-go" data-sg="${x.k}"${x.pid ? ` data-pid="${x.pid}"` : ""}>${ico(x.icon, 16)}<span>${esc(x.text)}</span></button>`).join("")}</div>` : "";
}
function sgGo(a) {
  const k = a.dataset.sg, p = db.patients.find((x) => x.id === a.dataset.pid);
  if (k === "soon" && p) openSessionForm(p);
  else if (k === "undoc" && p) {
    selectedId = p.id;
    detailTab = "sessions";
    page = "patient-detail";
    render();
  } else if (k === "dues" && p) {
    selectedId = p.id;
    detailTab = "finance";
    page = "patient-detail";
    render();
  } else if (k === "tomorrow") addAppointment();
  else if (k === "lapsed" && p) openWaComposer(p, { title: t("sg.lapsedTitle"), text: t("sg.lapsedMsg", { name: p.name, clinic: clinicName() }), send: t("wa.remindSend"), hint: t("wa.remindHint") });
}
PAGES.favorites = function() {
  return safeList("favorites", favoritesBody, (html) => html);
};
function favoritesBody() {
  const list = db.cases.filter((o) => db.favorites.includes(o.id));
  if (!list.length) return empty("favorites", t("fav.pageNone"), t("fav.pageHint"), btn(ico("folder", 14) + " " + t("fav.browse"), "goto-cases", "secondary small"));
  return `<p class="pt-summary">${tn("fav.count", list.length)}</p><div class="rows">${list.map(protoRow).join("")}</div>`;
};
async function clearCases() {
  if (!db.cases.length) {
    toast(t("cc.none"));
    return;
  }
  if (!await confirmDialog({ title: t("cc.title"), message: t("cc.msg", { n: tn("cnt.cases", db.cases.length) }), ok: t("cc.ok") })) return;
  let snap;
  undoable(t("cc.done"), () => {
    snap = { cases: db.cases, favorites: db.favorites };
    db.cases = [];
    db.favorites = [];
  }, () => {
    db.cases = snap.cases;
    db.favorites = snap.favorites;
  });
}
window.PhizyoExt = window.PhizyoExt || {};
window.PhizyoExt.rows = function(g) {
  return g === "data-after" ? [setRow({ icon: "trash", title: t("cc.row"), sub: t("cc.rowSub"), cls: "danger", ctl: btn(t("cc.btn"), "clear-cases", "danger small") })] : [];
};
Object.assign(window.APP_ACTS, {
  "pd-tools": patientTools,
  "pd-recurring": () => openRecurring(db.patients.find((x) => x.id === selectedId)),
  "pd-csv": () => {
    const p = db.patients.find((x) => x.id === selectedId);
    if (p) exportCsvFor([p], p.name);
  },
  "pd-template": openRemindTemplate,
  "ap-open": (a) => openPatient(a.dataset.pid),
  "ap-log": (a) => {
    const p = db.patients.find((x) => x.id === a.dataset.pid), at = Number(a.dataset.at);
    if (p) openSessionForm(p, { date: at <= Date.now() ? at : Date.now() });
  },
  "ap-done": (a) => apDone(a.dataset.pid, Number(a.dataset.at)),
  "sel-toggle": () => selToggleMode(),
  "sel-cancel": () => selToggleMode(false),
  "sel-all": () => {
    const vis = patientsView();
    const all = vis.every((p) => selIds.has(p.id));
    vis.forEach((p) => all ? selIds.delete(p.id) : selIds.add(p.id));
    updateResults();
    selBarSync();
  },
  "sel-share": selShare,
  "sel-remind": selRemind,
  "sel-export": selExport,
  "sg-go": sgGo,
  "share-program": () => shareProgram(progId),
  "clear-cases": clearCases
});
