const RM_LS = "myphizyo.rem", RM_LOCK = "myphizyo.lock", RM_LEADS = [0, 10, 30, 60, 120, 1440], RM_MIN = 6e4;
const RM_DEF = { remindLeads: [30], remindMorning: false, remindMorningAt: 480, remindEvening: false, remindEveningAt: 1200, remindNames: false, remindSound: true };
const rmMinutes = (v, d) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1440 ? Math.round(n) : d;
};
function cleanRemind(s) {
  const leads = Array.isArray(s.remindLeads) ? [...new Set(s.remindLeads.map(Number).filter((n) => RM_LEADS.includes(n)))].sort((a, b) => a - b) : RM_DEF.remindLeads.slice();
  s.remindLeads = leads;
  s.remindMorning = s.remindMorning === true;
  s.remindEvening = s.remindEvening === true;
  s.remindNames = s.remindNames === true;
  s.remindSound = s.remindSound !== false;
  s.remindMorningAt = rmMinutes(s.remindMorningAt, RM_DEF.remindMorningAt);
  s.remindEveningAt = rmMinutes(s.remindEveningAt, RM_DEF.remindEveningAt);
  s.notifications = s.notifications === true;
  return s;
}
const rmKey = (ms) => {
  const d = new Date(ms);
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
};
function rmPlan(now, S, today, upcoming, st, hide) {
  const since = st.since || 0, done = st.done || {}, leads = Array.isArray(S.remindLeads) ? S.remindLeads : [];
  const day0 = new Date(now);
  day0.setHours(0, 0, 0, 0);
  const d0 = day0.getTime(), day1 = new Date(day0);
  day1.setDate(day1.getDate() + 1);
  const d1 = day1.getTime(), times = [], slots = new Map(), groups = [];
  const timed = [...today.filter((x) => x.timed && !x.done), ...upcoming.filter((x) => x.timed)];
  timed.forEach((x) => {
    const date = x.date.getTime();
    leads.forEach((L) => {
      const at = date - L * RM_MIN, id = "l|" + x.p.id + "|" + date + "|" + L;
      if (done[id]) return;
      if (at >= since && at <= now && now <= date + 10 * RM_MIN) {
        const sk = x.p.id + "|" + date, cur = slots.get(sk);
        if (!cur) slots.set(sk, { p: x.p, date: x.date, L, ids: [id] });
        else {
          cur.ids.push(id);
          if (L < cur.L) cur.L = L;
        }
      } else if (at > now) times.push(at);
    });
  });
  if (slots.size) {
    const items = [...slots.values()].sort((a, b) => a.date - b.date);
    groups.push({ kind: "lead", items, ids: items.flatMap((x) => x.ids) });
  }
  if (S.remindMorning) {
    const at = d0 + rmMinutes(S.remindMorningAt, 480) * RM_MIN, id = "m|" + rmKey(d0), items = today.filter((x) => !x.done);
    if (!done[id]) {
      if (items.length && at >= since && at <= now && now <= at + 6 * 36e5) groups.push({ kind: "morning", items, ids: [id] });
      else if (at > now) times.push(at);
    }
  }
  if (S.remindEvening) {
    const at = d0 + rmMinutes(S.remindEveningAt, 1200) * RM_MIN, id = "e|" + rmKey(d1);
    const items = upcoming.filter((x) => x.date.getTime() >= d1 && x.date.getTime() < d1 + 864e5);
    if (!done[id]) {
      if (items.length && at >= since && at <= now && now <= Math.min(at + 4 * 36e5, d1)) groups.push({ kind: "evening", items, ids: [id] });
      else if (at > now) times.push(at);
    }
  }
  return { groups, next: times.length ? Math.min(...times) : null };
}
function rmWhen(rem) {
  let f;
  try {
    f = new Intl.RelativeTimeFormat(loc(), { numeric: "auto", style: "long" });
  } catch {
    return rem + "";
  }
  if (rem < 60) return f.format(rem, "minute");
  if (rem < 1380) return f.format(Math.round(rem / 60), "hour");
  return f.format(Math.max(1, Math.round(rem / 1440)), "day");
}
function rmList(a) {
  try {
    return new Intl.ListFormat(loc(), { style: "short", type: "conjunction" }).format(a);
  } catch {
    return a.join(", ");
  }
}
function rmMessage(g, now, names) {
  const n = g.items.length, nm = (x) => String(x.p.name || "").trim() || "\u2014", url = "./?action=today";
  if (g.kind === "morning" || g.kind === "evening") {
    const m = g.kind === "morning", first = g.items.find((x) => x.timed), parts = [tn(m ? "rm.countToday" : "rm.countTomorrow", n)];
    if (first) parts.push(t("rm.firstAt", { time: fmtTime(first.date) }));
    let body = parts.join(" \xB7 ");
    if (names) body += "\n" + rmList(g.items.slice(0, 5).map((x) => nm(x)));
    return { title: t(m ? "rm.morningNotif" : "rm.eveningNotif"), body, tag: "phz-" + g.kind, url };
  }
  const first = g.items[0], rem = Math.round((first.date.getTime() - now) / RM_MIN), soon = rem <= 1;
  const when = soon ? "" : rmWhen(rem);
  if (n === 1) {
    return { title: soon ? t("rm.nowTitle") : t("rm.soonTitle", { when }), body: names ? nm(first) + " \xB7 " + fmtTime(first.date) : t("rm.atTime2", { time: fmtTime(first.date) }), tag: "phz-" + first.p.id + "-" + first.date.getTime(), url };
  }
  const title = soon ? tn("rm.multiNow", n) : tn("rm.multiSoon", n, { when });
  const body = names ? g.items.map((x) => nm(x) + " " + fmtTime(x.date)).join(" \xB7 ") : t("rm.atTime2", { time: g.items.map((x) => fmtTime(x.date)).join(", ") });
  return { title, body, tag: "phz-group-" + Math.floor(now / RM_MIN), url };
}
function rmState() {
  try {
    const o = JSON.parse(localStorage.getItem(RM_LS));
    if (o && typeof o === "object") return { since: Number(o.since) || 0, done: o.done && typeof o.done === "object" ? o.done : {} };
  } catch {
  }
  return { since: 0, done: {} };
}
function rmSave(st) {
  const lim = Date.now() - 3 * 864e5, done = {};
  Object.keys(st.done).forEach((k) => {
    if (Number(st.done[k]) > lim) done[k] = st.done[k];
  });
  try {
    localStorage.setItem(RM_LS, JSON.stringify({ since: st.since, done }));
  } catch {
  }
}
function rmTouch() {
  const st = rmState();
  st.since = Date.now();
  rmSave(st);
}
const rmActive = () => db.settings.notifications === true;
const rmHide = () => {
  try {
    return !!localStorage.getItem(RM_LOCK);
  } catch {
    return false;
  }
};
const rmPerm = () => "Notification" in window ? Notification.permission : "unsupported";
const rmSafe = (p) => p && typeof p.catch === "function" ? p.catch(() => {
}) : p;
async function rmShow(msg) {
  const S = db.settings, o = { body: msg.body, tag: msg.tag, icon: "icon-192.png", badge: "icon-192.png", lang, dir: LANGS[lang].dir, renotify: true, silent: !S.remindSound, data: { url: msg.url || "./?action=today" } };
  if (S.remindSound) o.vibrate = [120, 60, 120];
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg && reg.showNotification) {
      await reg.showNotification(msg.title, o);
      return true;
    }
  } catch {
  }
  try {
    new Notification(msg.title, o);
    return true;
  } catch {
  }
  return false;
}
function rmToast(msg) {
  if (pending) return false;
  showToast(msg.title + (msg.body ? " \u2014 " + msg.body.replace(/\n/g, " \xB7 ") : ""), { ms: 7e3, action: t("rm.open"), onAction: () => {
    hideToast();
    goPage("home");
  } });
  if (db.settings.remindSound && navigator.vibrate) {
    try {
      navigator.vibrate([120, 60, 120]);
    } catch {
    }
  }
  return true;
}
async function rmDeliver(g, now) {
  const msg = rmMessage(g, now, db.settings.remindNames && !rmHide()), fg = document.visibilityState === "visible" && document.hasFocus();
  if (fg) return rmToast(msg);
  if (rmPerm() !== "granted") return false;
  return rmShow(msg);
}
function rmBadge() {
  if (!navigator.setAppBadge) return;
  try {
    if (!rmActive() || rmPerm() !== "granted") {
      if (navigator.clearAppBadge) rmSafe(navigator.clearAppBadge());
      return;
    }
    const n = todayLeft();
    rmSafe(n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge());
  } catch {
  }
}
let rmTimer = 0, rmBusy = false;
async function rmTick() {
  clearTimeout(rmTimer);
  if (rmBusy) {
    rmTimer = setTimeout(rmTick, 1500);
    return;
  }
  rmBusy = true;
  let next = null;
  try {
    if (!rmActive()) {
      rmBadge();
      return;
    }
    const now = Date.now(), st = rmState();
    if (!st.since) {
      st.since = now;
      rmSave(st);
    }
    const res = rmPlan(now, db.settings, todayItems(), occurrences(dayAt(1), 2), st, rmHide());
    next = res.next;
    for (const g of res.groups) {
      if (await rmDeliver(g, now)) {
        g.ids.forEach((id) => {
          st.done[id] = now;
        });
        rmSave(st);
      }
    }
    rmBadge();
  } catch {
  } finally {
    rmBusy = false;
    if (rmActive()) rmTimer = setTimeout(rmTick, next ? Math.min(Math.max(next - Date.now(), 1e3), 6e4) + 300 : 6e4);
  }
}
let rmKickT = 0;
function rmKick() {
  clearTimeout(rmKickT);
  rmKickT = setTimeout(rmTick, 150);
}
function rmStart() {
  rmTick();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") rmKick();
  });
  addEventListener("focus", rmKick);
  addEventListener("pageshow", rmKick);
  addEventListener("online", rmKick);
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.type === "PHZ_OPEN") goPage("home");
    });
  }
}
const rmTimeStr = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
function rmLeadLabel(L) {
  if (L === 0) return t("rm.atTime");
  const unit = L >= 1440 ? "day" : L >= 60 ? "hour" : "minute", v = L >= 1440 ? L / 1440 : L >= 60 ? L / 60 : L;
  try {
    return new Intl.NumberFormat(loc(), { style: "unit", unit, unitDisplay: "short" }).format(v);
  } catch {
    return v + " " + unit;
  }
}
function rmRows() {
  const S = db.settings, on = rmActive(), perm = rmPerm(), onOff = (k, cur) => segHTML("data-rm", cur ? k + ":on" : k + ":off", [[k + ":on", t("rm.on")], [k + ":off", t("rm.off")]], t("rm." + k + "Title"));
  const st = !on ? ["", t("rm.off")] : perm === "granted" ? ["green", t("rm.on")] : perm === "denied" ? ["red", t("rm.stBlocked")] : ["gold", t("rm.stInApp")];
  const rows = [setRow({ icon: "bell", title: t("rm.title"), sub: on && perm === "denied" ? t("rm.denied") : on && perm === "unsupported" ? t("rm.unsupported") : t("rm.sub"), state: st[1], tone: st[0], ctl: `<button type="button" class="btn small${on ? " secondary" : ""}" data-rm="master" aria-pressed="${on}">${on ? t("rm.turnOff") : t("rm.turnOn")}</button>` })];
  if (on) {
    const chips = `<div class="rm-chips" role="group" aria-label="${esc(t("rm.leadTitle"))}">${RM_LEADS.map((L) => `<button type="button" class="rm-chip" data-rm="lead:${L}" aria-pressed="${S.remindLeads.includes(L)}">${esc(rmLeadLabel(L))}</button>`).join("")}</div>`;
    const timeField = (id, on2, m, k) => on2 ? `<div class="field rm-time"><label class="sr-only" for="${id}">${esc(t("rm." + k + "Title"))}</label><input id="${id}" type="time" step="300" value="${rmTimeStr(m)}"></div>` : "";
    rows.push(
      setRow({ icon: "clock", title: t("rm.leadTitle"), sub: t("rm.leadSub"), ctl: chips }),
      setRow({ icon: "sun", title: t("rm.morningTitle"), sub: t("rm.morningSub"), ctl: onOff("morning", S.remindMorning) + timeField("rmMorningAt", S.remindMorning, S.remindMorningAt, "morning") }),
      setRow({ icon: "moon", title: t("rm.eveningTitle"), sub: t("rm.eveningSub"), ctl: onOff("evening", S.remindEvening) + timeField("rmEveningAt", S.remindEvening, S.remindEveningAt, "evening") }),
      setRow({ icon: "patients", title: t("rm.namesTitle"), sub: rmHide() ? t("rm.namesLock") : t("rm.namesSub"), ctl: onOff("names", S.remindNames && !rmHide()) }),
      setRow({ icon: "pulse", title: t("rm.soundTitle"), ctl: onOff("sound", S.remindSound) }),
      setRow({ icon: "check", title: t("rm.testTitle"), sub: t("rm.testSub"), ctl: `<button type="button" class="btn small secondary" data-rm="test">${t("rm.testBtn")}</button>` })
    );
  }
  const ios = typeof isIos === "function" && isIos(), std = document.documentElement.classList.contains("is-standalone");
  rows.push(setRow({ icon: "info", title: t("rm.noteTitle"), sub: t("rm.note") + (ios && !std ? " " + t("rm.iosNote") : ""), ctl: ios && !std ? btn(t("rm.iosBtn"), "howto-ios", "secondary small") : "" }));
  return rows;
}
const rmGroup = () => setGroup("reminders", rmRows());
function rmRefresh(sel) {
  if (page !== "settings") return;
  render();
  if (sel) {
    const el = document.querySelector(sel);
    if (el) el.focus({ preventScroll: true });
  }
}
async function rmMaster() {
  const S = db.settings;
  if (S.notifications) {
    S.notifications = false;
    save();
    rmTick();
    rmBadge();
    rmRefresh('[data-rm="master"]');
    toast(t("rm.toastOff"));
    return;
  }
  let perm = rmPerm();
  if (perm === "default") {
    try {
      perm = await Notification.requestPermission();
    } catch {
      perm = "denied";
    }
  }
  S.notifications = true;
  rmTouch();
  save();
  rmTick();
  rmRefresh('[data-rm="master"]');
  toast(perm === "granted" ? t("rm.toastOn") : perm === "denied" ? t("rm.denied") : t("rm.toastInApp"));
}
let rmTesting = false;
function rmTest() {
  if (rmTesting) return;
  rmTesting = true;
  toast(t("rm.testWait"));
  setTimeout(async () => {
    const msg = { title: t("rm.testTitle2"), body: t("rm.testBody"), tag: "phz-test", url: "./?action=today" };
    if (rmPerm() === "granted") await rmShow(msg);
    if (document.visibilityState === "visible") {
      hideToast();
      rmToast(msg);
    }
    rmTesting = false;
  }, 5e3);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-rm]");
  if (!b || b.disabled) return;
  const [k, v] = b.dataset.rm.split(":"), S = db.settings;
  if (k === "master") {
    rmMaster();
    return;
  }
  if (k === "test") {
    rmTest();
    return;
  }
  if (k === "lead") {
    const L = Number(v), set = new Set(S.remindLeads);
    if (set.has(L)) set.delete(L);
    else set.add(L);
    S.remindLeads = [...set].sort((a, c) => a - c);
    rmTouch();
  } else if (k === "morning" || k === "evening") {
    S[k === "morning" ? "remindMorning" : "remindEvening"] = v === "on";
    rmTouch();
  } else if (k === "names") S.remindNames = v === "on";
  else if (k === "sound") S.remindSound = v === "on";
  else return;
  save();
  rmKick();
  rmRefresh(`[data-rm="${b.dataset.rm}"]`);
});
document.addEventListener("change", (e) => {
  const id = e.target.id;
  if (id !== "rmMorningAt" && id !== "rmEveningAt") return;
  const m = /^(\d{1,2}):(\d{2})$/.exec(e.target.value || "");
  if (!m) return;
  const v = Number(m[1]) * 60 + Number(m[2]);
  db.settings[id === "rmMorningAt" ? "remindMorningAt" : "remindEveningAt"] = rmMinutes(v, 480);
  rmTouch();
  save();
  rmKick();
});
