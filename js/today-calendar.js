function painChart(p) {
  const all = [...p.sessions || []].filter(isDone).sort((a, b) => a.date - b.date).slice(-14);
  if (!all.some((s) => s.painBefore != null || s.painAfter != null)) return `<div class="detail-section"><h3>${t("pt.title")}</h3><p class="muted" style="font-size:11px;margin:0">${t("pt.empty")}</p></div>`;
  const W = 640, H = 250, L0 = 34, R0 = 14, T0 = 14, B0 = 34, n = all.length, iw = W - L0 - R0, ih = H - T0 - B0;
  const X = (i) => r1(L0 + (n === 1 ? iw / 2 : iw * i / (n - 1))), Y = (v) => r1(T0 + ih * (1 - Math.min(10, Math.max(0, v)) / 10));
  const bs = all.map((s) => s.painBefore), as = all.map((s) => s.painAfter);
  const line = (vals) => {
    let d = "", pen = false;
    vals.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      d += (pen ? "L" : "M") + X(i) + " " + Y(v) + " ";
      pen = true;
    });
    return d.trim();
  };
  const ab = avgOf(bs), aa = avgOf(as), av = avgOf([...bs, ...as]);
  const dl = avgOf(all.filter((s) => s.painBefore != null && s.painAfter != null).map((s) => s.painBefore - s.painAfter));
  const trend = dl == null ? "" : Math.abs(dl) < 0.05 ? `<span class="tag">${t("pt.noChange")}</span>` : dl > 0 ? `<span class="tag green">${t("pt.improved", { v: num1(dl) })}</span>` : `<span class="tag red">${t("pt.worsened", { v: num1(-dl) })}</span>`;
  const grid = [0, 2, 4, 6, 8, 10].map((v) => `<line class="pc-grid" x1="${L0}" x2="${W - R0}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L0 - 8}" y="${Y(v) + 3}" text-anchor="end">${fmtN(v)}</text>`).join("");
  const step = Math.ceil(n / 7);
  const xl = all.map((s, i) => i % step === 0 ? `<text x="${X(i)}" y="${H - 12}" text-anchor="middle">${new Date(Number(s.date)).toLocaleDateString(loc(), { day: "numeric", month: "numeric" })}</text>` : "").join("");
  const dots = all.map((s, i) => {
    const d = new Date(Number(s.date)).toLocaleDateString(loc(), { day: "numeric", month: "short" });
    const tt = esc(t("pt.point", { d, b: s.painBefore == null ? "\u2014" : fmtN(s.painBefore), a: s.painAfter == null ? "\u2014" : fmtN(s.painAfter) }));
    return `<g><title>${tt}</title>${s.painBefore == null ? "" : `<circle class="pc-dot-b" cx="${X(i)}" cy="${Y(s.painBefore)}" r="4.5"/>`}${s.painAfter == null ? "" : `<rect class="pc-dot-a" x="${r1(X(i) - 4)}" y="${r1(Y(s.painAfter) - 4)}" width="8" height="8" rx="1.5"/>`}</g>`;
  }).join("");
  const legend = `<div class="pc-legend"><span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle class="pc-dot-b" cx="7" cy="7" r="4.5"/></svg>${t("pt.before")}</span><span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect class="pc-dot-a" x="3" y="3" width="8" height="8" rx="1.5"/></svg>${t("pt.after")}</span><span><svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true"><line class="pc-avg" x1="0" x2="22" y1="7" y2="7"/></svg>${t("pt.avg")}</span></div>`;
  const kv = [[t("pt.avgBefore"), ab], [t("pt.avgAfter"), aa], [t("pt.avg"), av]].map(([a, b]) => `<div class="kv"><label>${a}</label><strong>${fmtAvg(b)}</strong></div>`).join("");
  return `<div class="detail-section"><div class="pc-top"><div><h3 style="margin:0">${t("pt.title")}</h3><div class="panel-sub">${t("pt.sub")} \xB7 ${tn("pt.lastN", n)}</div></div>${trend}</div><div class="pc-wrap"><svg class="pc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("pt.alt", { n, avg: fmtAvg(av) }))}">${grid}${xl}<line class="pc-avg" x1="${L0}" x2="${W - R0}" y1="${Y(av)}" y2="${Y(av)}"/><path class="pc-line-b" pathLength="1" d="${line(bs)}"/><path class="pc-line-a" pathLength="1" d="${line(as)}"/>${dots}</svg></div>${legend}<div class="kv-grid">${kv}</div></div>`;
}
function todayItems() {
  const t0 = startOfToday(), tk = dayKey(t0.getTime());
  const logged = /* @__PURE__ */ new Map();
  db.patients.forEach((p) => {
    const s = (p.sessions || []).filter((x) => dayKey(Number(x.date)) === tk).sort((a, b) => a.date - b.date)[0];
    if (s) logged.set(p.id, s);
  });
  const items = occurrences(t0, 1).map((x) => ({ p: x.p, date: x.date, timed: x.timed, done: logged.has(x.p.id), status: logged.has(x.p.id) ? logged.get(x.p.id).status || "done" : "" }));
  const ids = new Set(items.map((x) => x.p.id));
  db.patients.forEach((p) => {
    if (logged.has(p.id) && !ids.has(p.id)) items.push({ p, date: new Date(Number(logged.get(p.id).date)), timed: true, done: true, status: logged.get(p.id).status || "done" });
  });
  items.sort((a, b) => a.date - b.date);
  return items;
}
const todayLeft = () => todayItems().filter((x) => !x.done).length;
function calInit() {
  if (calMonth == null) {
    const n = /* @__PURE__ */ new Date();
    calMonth = new Date(n.getFullYear(), n.getMonth(), 1).getTime();
  }
  const d = new Date(calMonth), mk = d.getFullYear() + "-" + pad(d.getMonth() + 1);
  if (!calDay || calDay.slice(0, 7) !== mk) {
    const tk = today();
    calDay = tk.slice(0, 7) === mk ? tk : mk + "-01";
  }
}
function calData(ms) {
  const first = new Date(ms), y = first.getFullYear(), m = first.getMonth(), days = new Date(y, m + 1, 0).getDate(), logged = {}, sched = {};
  db.patients.forEach((p) => (p.sessions || []).forEach((s) => {
    const d = new Date(Number(s.date));
    if (d.getFullYear() === y && d.getMonth() === m) {
      const k = dayKey(d.getTime());
      (logged[k] = logged[k] || []).push({ p, s });
    }
  }));
  const t0 = startOfToday().getTime();
  for (let i = 1; i <= days; i++) {
    const d = new Date(y, m, i);
    if (d.getTime() < t0) continue;
    const k = dayKey(d.getTime()), done = new Set((logged[k] || []).map((x) => x.p.id)), list = occurrences(d, 1).filter((x) => !done.has(x.p.id));
    if (list.length) sched[k] = list;
  }
  return { y, m, days, logged, sched };
}
const wkStartOf = (k) => {
  const d = /* @__PURE__ */ new Date(k + "T12:00:00");
  d.setDate(d.getDate() - (d.getDay() - weekOrder()[0] + 7) % 7);
  return d;
};
function apInit() {
  if (!calDay) calDay = today();
  if (apView === "week") {
    const d = /* @__PURE__ */ new Date(calDay + "T12:00:00");
    calMonth = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  } else calInit();
}
const shortDay = (d) => d.toLocaleDateString(loc(), { day: "numeric", month: "short" });
const ptHue = (p) => {
  let h = 0;
  for (const c of String(p && (p.id || p.name) || "")) h = (h * 37 + c.charCodeAt(0)) % 360;
  return h;
};
const ptColor = (p) => `hsl(${ptHue(p)} 62% 58%)`;
const stBadge = (st) => {
  st = SESSION_STATUS.includes(st) ? st : "done";
  return `<span class="st-badge st-${st}">${t("st." + st)}</span>`;
};
function tlRow(it, now, dur, isToday) {
  const p = it.p, sch = it.kind === "sch", timed = sch ? it.x.timed : true;
  let state, time, sub = "", tags = "";
  if (sch) {
    const at = it.at;
    state = !timed ? "upcoming" : at > now ? "upcoming" : now < at + dur ? "now" : "ended";
    time = timed ? fmtTime(it.x.date) : "\u2013";
    sub = p.diagnosis ? esc(p.diagnosis) : "";
    tags += `<span class="tl-state s-${state}">${t("tl." + state)}</span>`;
    if (it.x.recurring) tags += `<span class="ap-rec">${ico("repeat", 14)}<span class="sr-only">${t("sched.recurring")}</span></span>`;
    if (it.clash) tags += `<span class="tl-clash">${ico("info", 13)} ${t("cf.badge")}</span>`;
  } else {
    const s = it.s;
    state = "logged";
    time = fmtTime(new Date(Number(s.date)));
    const b = s.painBefore, a = s.painAfter, pain = b == null && a == null ? "" : `${t("d.pain")} ${b == null ? "?" : fmtN(b)} ${ico("arrow", 10)} ${a == null ? "?" : fmtN(a)}`;
    sub = [s.protocol ? esc(s.protocol) : "", pain].filter(Boolean).join(" \xB7 ");
    tags += `<span class="tl-state s-logged">${t("tl.logged")}</span>${stBadge(s.status)}${isUndoc(s) ? `<span class="st-badge st-undoc">${t("ud.badge")}</span>` : ""}`;
  }
  return `<div class="tl-row tl-${state}" style="--pc:${ptColor(p)}"><span class="tl-time">${time}</span><span class="tl-dot" aria-hidden="true"></span><div class="tl-card" data-open-patient="${p.id}" tabindex="0" role="button"><div class="tl-main"><span class="row-title">${esc(p.name)}</span>${sub ? `<span class="row-sub">${sub}</span>` : ""}</div><div class="tl-tags">${tags}</div></div>${sch ? `<button type="button" class="tl-more" data-ap-menu="${p.id}|${it.at}" aria-haspopup="dialog" aria-label="${esc(t("apm.title") + ": " + p.name)}">${ico("more", 20)}</button>` : ""}</div>`;
}
function dayRowsHTML(D, k) {
  const now = Date.now(), isToday = k === today(), dur = slotMin() * 6e4, items = [];
  (D.logged[k] || []).forEach(({ p, s }) => items.push({ at: Number(s.date), p, s, kind: "log" }));
  (D.sched[k] || []).forEach((x) => items.push({ at: x.date.getTime(), p: x.p, x, kind: "sch" }));
  items.sort((a, b) => a.at - b.at);
  const sch = items.filter((i) => i.kind === "sch" && i.x.timed);
  sch.forEach((a) => {
    if (sch.some((b) => b !== a && b.p.id !== a.p.id && Math.abs(b.at - a.at) < dur)) a.clash = true;
  });
  let html = "", nowDone = !isToday;
  const nowLine = () => `<div class="tl-nowline" role="separator" aria-label="${esc(t("tl.now"))}"><span>${t("tl.now")} \xB7 ${fmtTime(/* @__PURE__ */ new Date())}</span></div>`;
  items.forEach((it) => {
    if (!nowDone && it.at > now) {
      html += nowLine();
      nowDone = true;
    }
    html += tlRow(it, now, dur, isToday);
  });
  if (!nowDone) html += nowLine();
  return html;
}
const wkDots = (l, s) => {
  const m = /* @__PURE__ */ new Map();
  [...(l || []).map((x) => x.p), ...(s || []).map((x) => x.p)].forEach((p) => m.set(p.id, p));
  return `<span class="wk-dots" aria-hidden="true">${[...m.values()].slice(0, 3).map((p) => `<i style="background:${ptColor(p)}"></i>`).join("")}</span>`;
};
function monthSummary(D) {
  const all = Object.values(D.logged).flat().filter((x) => isDone(x.s)), fees = sum(all.map((x) => x.s.fee)), pats = new Set(all.map((x) => x.p.id)).size;
  const coll = sum(db.patients.flatMap((p) => (p.payments || []).filter((x) => {
    const d = new Date(Number(x.date));
    return d.getFullYear() === D.y && d.getMonth() === D.m;
  }).map((x) => x.amount)));
  const avg = avgOf(all.flatMap((x) => [x.s.painBefore, x.s.painAfter]));
  return [[t("th.sessions"), fmtN(all.length)], [t("nav.patients"), fmtN(pats)], [t("d.totalFees"), money(fees)], [t("cal.collected"), money(coll)], [t("pt.avg"), fmtAvg(avg)]].filter((x) => x[1] !== "\u2014").map(([a, b]) => `<span class="sl-i"><b>${b}</b> ${a}</span>`).join("");
}
function calInner() {
  apInit();
  const month = apView === "month", sel = calDay, tk = today(), selD = /* @__PURE__ */ new Date(sel + "T12:00:00"), selStart = new Date(selD.getFullYear(), selD.getMonth(), 1).getTime();
  let body, label, data;
  if (month) {
    data = calData(calMonth);
    const D = data, order = weekOrder(), lead = (new Date(D.y, D.m, 1).getDay() - order[0] + 7) % 7, cells = [];
    label = new Date(calMonth).toLocaleDateString(loc(), { month: "long", year: "numeric" });
    for (let i = 0; i < lead; i++) cells.push('<span class="cal-cell blank" aria-hidden="true"></span>');
    for (let i = 1; i <= D.days; i++) {
      const k = D.y + "-" + pad(D.m + 1) + "-" + pad(i), nl = (D.logged[k] || []).length, na = (D.sched[k] || []).length, on = k === sel, dl = new Date(D.y, D.m, i).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
      cells.push(`<button type="button" class="cal-cell${k === tk ? " is-today" : ""}${on ? " is-sel" : ""}" data-cal-day="${k}" aria-pressed="${on}" tabindex="${on ? 0 : -1}" aria-label="${esc(t("cal.cellAria", { d: dl, n: tn("cal.logged", nl), a: tn("cal.sched", na) }))}"><span class="cal-n">${fmtN(i)}</span><span class="cal-dots" aria-hidden="true">${nl ? '<i class="dot l"></i>' : ""}${na ? '<i class="dot s"></i>' : ""}</span></button>`);
    }
    body = `<div class="cal-wd" aria-hidden="true">${order.map((i) => `<span>${dayShort(i)}</span>`).join("")}</div><div class="cal-grid" role="group" aria-label="${esc(label)}">${cells.join("")}</div>`;
  } else {
    const start = wkStartOf(sel), days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    }), ms = [...new Set(days.map((d) => d.getFullYear() * 12 + d.getMonth()))], logged = {}, sched = {};
    ms.forEach((m) => {
      const D = calData(new Date(Math.floor(m / 12), m % 12, 1).getTime());
      Object.assign(logged, D.logged);
      Object.assign(sched, D.sched);
    });
    data = null;
    label = shortDay(days[0]) + " \u2013 " + shortDay(days[6]);
    body = `<div class="wk-strip" role="group" aria-label="${esc(label)}">${days.map((d) => {
      const k = dayKey(d.getTime()), nl = (logged[k] || []).length, na = (sched[k] || []).length, on = k === sel, dl = d.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
      return `<button type="button" class="wk-day${k === tk ? " is-today" : ""}${on ? " is-sel" : ""}" data-cal-day="${k}" aria-pressed="${on}" aria-label="${esc(t("cal.cellAria", { d: dl, n: tn("cal.logged", nl), a: tn("cal.sched", na) }))}"><span class="wk-n" aria-hidden="true">${dayShort(d.getDay())}</span><span class="wk-d" aria-hidden="true">${fmtN(d.getDate())}</span>${wkDots(logged[k], sched[k])}</button>`;
    }).join("")}</div>`;
  }
  const D2 = calData(selStart), rows = dayRowsHTML(D2, sel), mlabel = new Date(selStart).toLocaleDateString(loc(), { month: "long", year: "numeric" });
  const prevL = month ? t("cal.prev") : t("ap.prevWeek"), nextL = month ? t("cal.next") : t("ap.nextWeek");
  return `<div class="ap-bar"><div class="ap-nav"><button type="button" class="icon-btn cal-prev" data-cal="prev" title="${esc(prevL)}" aria-label="${esc(prevL)}">${ico("arrow", 16)}</button><span class="ap-label" aria-live="polite">${label}</span><button type="button" class="icon-btn" data-cal="next" title="${esc(nextL)}" aria-label="${esc(nextL)}">${ico("arrow", 16)}</button>${sel !== tk ? `<button type="button" class="btn ghost small" data-cal="today">${t("cal.today")}</button>` : ""}</div><div class="seg" role="group" aria-label="${esc(t("ap.view"))}"><button type="button" data-ap-view="week" aria-pressed="${!month}">${t("ap.week")}</button><button type="button" data-ap-view="month" aria-pressed="${month}">${t("ap.month")}</button></div></div>${body}<section class="ap-day" aria-live="polite"><h2 class="ap-dayh">${selD.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })}</h2>${rows ? `<div class="tl">${rows}</div>` : `<p class="empty-line">${t("cal.nothing")}</p>`}</section><div class="sum-line" role="group" aria-label="${esc(t("ap.summary") + ": " + mlabel)}">${monthSummary(D2)}</div>`;
}
function icsBar() {
  const rec = db.patients.some((p) => daysOf(p).length), one = db.patients.some((p) => p.nextAppointment);
  if (!rec && !one) return "";
  return `<div class="ap-export">${rec ? btn(ico("calendar", 13) + " " + t("ics.weekly"), "ics-all-weekly", "secondary small") : ""}${one ? btn(ico("calendar", 13) + " " + t("ics.btn"), "ics-all-one", "secondary small") : ""}</div>`;
}
function calRefresh(sel) {
  const el = $("#calPanel");
  if (!el) return;
  el.innerHTML = calInner();
  const f = sel && el.querySelector(sel);
  if (f) f.focus({ preventScroll: true });
}
function calNav(k) {
  apInit();
  if (k === "today") {
    calMonth = null;
    calDay = null;
  } else if (apView === "week") {
    const d = /* @__PURE__ */ new Date(calDay + "T12:00:00");
    d.setDate(d.getDate() + (k === "next" ? 7 : -7));
    calDay = dayKey(d.getTime());
  } else {
    const d = new Date(calMonth), dn = Number(calDay.slice(8));
    calMonth = new Date(d.getFullYear(), d.getMonth() + (k === "next" ? 1 : -1), 1).getTime();
    const nd = new Date(calMonth), dim = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
    calDay = nd.getFullYear() + "-" + pad(nd.getMonth() + 1) + "-" + pad(Math.min(dn, dim));
  }
  calRefresh(`[data-cal="${k}"]`);
}
function calPick(k) {
  calDay = k;
  calRefresh(`[data-cal-day="${k}"]`);
}
function calView(v) {
  apView = v;
  calRefresh(`[data-ap-view="${v}"]`);
}
const kvRow = (a, b) => `<div><dt>${a}</dt><dd><bdi>${esc(b == null || b === "" ? "\u2014" : b)}</bdi></dd></div>`;
