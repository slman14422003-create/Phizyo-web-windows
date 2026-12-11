const filtersActive = () => plSort !== "next" || plBal !== "all" || plAppt !== "all";
function patientsView() {
  let list = listItems("patients");
  if (plBal === "dues") list = list.filter((p) => patientTotals(p).balance > 5e-3);
  else if (plBal === "clear") list = list.filter((p) => patientTotals(p).balance <= 5e-3);
  if (plAppt !== "all") {
    const d1 = dayAt(1), d7 = dayAt(7);
    list = list.filter((p) => {
      const n = nextTime(p);
      return plAppt === "today" ? n < d1 : plAppt === "week" ? n < d7 : n === Infinity;
    });
  }
  const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), loc());
  const cmp = { recent: (a, b) => (b.createdAt || 0) - (a.createdAt || 0), name: byName, dues: (a, b) => patientTotals(b).balance - patientTotals(a).balance || byName(a, b), next: (a, b) => {
    const x = nextTime(a), y = nextTime(b);
    return x === y ? byName(a, b) : x === Infinity ? 1 : y === Infinity ? -1 : x - y;
  } };
  return [...list].sort(cmp[plSort] || cmp.recent);
}
function patientFilters() {
  const sel = (id, label, cur, opts) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, k]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${t(k)}</option>`).join("")}</select></div>`;
  return `<div class="sheet-filters">${sel("plSort", t("pl.sort"), plSort, [["recent", "pl.sortRecent"], ["name", "pl.sortName"], ["dues", "pl.sortDues"], ["next", "pl.sortNext"]])}${sel("plBal", t("th.balance"), plBal, [["all", "pl.all"], ["dues", "pl.dues"], ["clear", "pl.clear"]])}${sel("plAppt", t("pl.fAppt"), plAppt, [["all", "pl.all"], ["today", "pl.apptToday"], ["week", "pl.apptWeek"], ["none", "pl.apptNone"]])}<button type="button" class="btn ghost small" data-action="pl-reset">${t("pl.reset")}</button></div>`;
}
const filterMenuEl = () => document.getElementById("filterMenu");
const filterMenuOpen = (m) => !!m && (m.classList.contains("popover-open") || (() => {
  try {
    return m.matches(":popover-open");
  } catch {
    return false;
  }
})());
function placeFilterMenu(m, a) {
  const r = a.getBoundingClientRect(), vw = document.documentElement.clientWidth, gap = 8, pad = 12;
  const w = Math.min(304, vw - pad * 2);
  const fromStart = r.left + r.width / 2 < vw / 2;
  const left = Math.max(pad, Math.min(fromStart ? r.left : r.right - w, vw - w - pad));
  m.style.width = w + "px";
  m.style.left = left + "px";
  m.style.right = "auto";
  m.style.top = Math.round(r.bottom + gap) + "px";
  m.style.setProperty("--fm-origin", `${fromStart ? "left" : "right"} top`);
}
function closeFilterMenu() {
  const m = filterMenuEl();
  if (!filterMenuOpen(m)) return;
  try {
    m.hidePopover();
  } catch {
  }
}
function openFilterSheet(trigger) {
  let m = filterMenuEl();
  if (filterMenuOpen(m)) {
    closeFilterMenu();
    return;
  }
  if (!m) {
    m = document.createElement("div");
    m.id = "filterMenu";
    m.className = "filter-menu";
    m.setAttribute("popover", "manual");
    m.setAttribute("role", "dialog");
    document.body.append(m);
    m.addEventListener("toggle", (e) => {
      if (e.newState === "closed" && m._anchor && m._anchor.isConnected) m._anchor.setAttribute("aria-expanded", "false");
    });
  }
  const a = trigger && trigger.getBoundingClientRect && trigger.getClientRects().length ? trigger : document.getElementById("topMore");
  m.setAttribute("aria-label", t("pl.filter"));
  m.innerHTML = patientFilters();
  m._anchor = a;
  if (a) {
    a.setAttribute("aria-expanded", "true");
    placeFilterMenu(m, a);
  }
  try {
    m.showPopover();
  } catch {
  }
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
    const first = m.querySelector("select");
    if (first) first.focus({ preventScroll: true });
  }
}
document.addEventListener("pointerdown", (e) => {
  const m = filterMenuEl();
  if (!filterMenuOpen(m)) return;
  const x = e.target;
  if (m.contains(x) || m._anchor && m._anchor.contains(x)) return;
  closeFilterMenu();
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const m = filterMenuEl();
  if (!filterMenuOpen(m)) return;
  e.preventDefault();
  closeFilterMenu();
  if (m._anchor && m._anchor.isConnected) m._anchor.focus({ preventScroll: true });
});
addEventListener("popstate", closeFilterMenu);
addEventListener("pagehide", closeFilterMenu);
addEventListener("orientationchange", closeFilterMenu);
addEventListener("resize", () => {
  const m = filterMenuEl();
  if (filterMenuOpen(m) && m._anchor && m._anchor.isConnected) placeFilterMenu(m, m._anchor);
});
function plReset() {
  plSort = "next";
  plBal = "all";
  plAppt = "all";
  [["plSort", plSort], ["plBal", plBal], ["plAppt", plAppt]].forEach(([id, v]) => {
    const s = document.getElementById(id);
    if (s) s.value = v;
  });
  updateResults();
}
function nextLabel(p) {
  const n = nextTime(p);
  if (n === Infinity) return "";
  const d = new Date(n), a = Number(p.nextAppointment), timed = a && a >= startOfToday().getTime() && n === a || hasTime(p), day = d.toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" });
  return timed ? day + " \xB7 " + fmtTime(d) : day;
}
function quickDeletePatient(id) {
  const p = db.patients.find((x) => x.id === id);
  if (!p) return;
  let r;
  undoable(t("del.patient.done"), () => {
    r = removeItem(db.patients, id);
  }, () => restoreItem(r));
}
const swipe = (() => {
  let st = null, openRow = null, suppress = 0;
  const sgn = () => LANGS[lang].dir === "rtl" ? 1 : -1, trayW = (row) => row.parentNode.querySelector(".pr-actions").offsetWidth;
  let frame = 0, queued = null;
  const flush = () => {
    frame = 0;
    if (!queued) return;
    const { row, a } = queued;
    queued = null;
    row.style.transform = a ? `translateX(${sgn() * a}px)` : "";
  };
  const setX = (row, a, anim) => {
    if (anim) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      queued = null;
      row.style.willChange = "transform";
      row.style.transition = "transform var(--dur-base) var(--ease-out)";
      row.style.transform = a ? `translateX(${sgn() * a}px)` : "";
      const done = () => {
        row.style.willChange = "";
        row.removeEventListener("transitionend", done);
      };
      row.addEventListener("transitionend", done);
      return;
    }
    row.style.transition = "none";
    row.style.willChange = "transform";
    queued = { row, a };
    if (!frame) frame = requestAnimationFrame(flush);
  };
  const close = () => {
    if (openRow) {
      setX(openRow, 0, true);
      openRow.parentNode.classList.remove("is-open");
      openRow = null;
    }
  };
  document.addEventListener("pointerdown", (e) => {
    const row = e.target.closest && e.target.closest(".pr-row");
    if (openRow && row !== openRow && !e.target.closest(".pr-actions")) close();
    if (!row || selMode || e.pointerType === "mouse" || e.button > 0) return;
    st = { row, x: e.clientX, y: e.clientY, t: e.timeStamp, a0: row === openRow ? trayW(row) : 0, a: 0, lock: false, id: e.pointerId };
  });
  document.addEventListener("pointermove", (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.lock) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        st = null;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        st.lock = true;
        try {
          st.row.setPointerCapture(e.pointerId);
        } catch {
        }
      } else return;
    }
    const w = trayW(st.row);
    st.a = Math.max(0, Math.min(w * 1.12, st.a0 + dx * sgn()));
    setX(st.row, st.a, false);
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const s = st;
    st = null;
    if (!s.lock) return;
    suppress = e.timeStamp + 350;
    const w = trayW(s.row), v = (s.a - s.a0) / Math.max(1, e.timeStamp - s.t);
    if (s.a > w * 0.45 || v > 0.5) {
      if (openRow && openRow !== s.row) close();
      openRow = s.row;
      setX(s.row, w, true);
      s.row.parentNode.classList.add("is-open");
    } else {
      if (openRow === s.row) openRow = null;
      setX(s.row, 0, true);
      s.row.parentNode.classList.remove("is-open");
    }
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
  document.addEventListener("click", (e) => {
    if (suppress && e.timeStamp < suppress) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const row = e.target.closest && e.target.closest(".pr-row");
    if (openRow && row === openRow) {
      close();
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (openRow && e.target.closest(".pr-act")) close();
  }, true);
  return { close };
})();
