const modalStack = [];
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
function syncInert() {
  const ob = $("#onboard"), mod = modalStack.length > 0;
  $(".shell").inert = mod || !!ob || !!printState;
  if (ob) ob.inert = mod;
}
function focusables(el) {
  return [...el.querySelectorAll(FOCUSABLE)].filter((x) => !x.hidden && x.getClientRects().length);
}
function openModal(title, body, o = {}) {
  const root = $("#modalRoot"), id = "m" + uid(), el = document.createElement("dialog"), page = !!o.onSave && !o.hideOk && !o.sheet && !o.alert;
  el.className = "modal-backdrop" + (page ? " is-page-bd" : "") + (o.alert ? " is-confirm-bd" : "");
  const pageHead = `<div class="modal-head pg-head"><button type="button" class="tb-btn" data-close aria-label="${t("cancel")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button><div class="modal-title" id="${id}t">${title}</div><button type="button" class="pg-save" data-ok>${o.saveLabel || t("save")}</button></div>`;
  const confirmHead = `<div class="modal-head"><span class="sheet-grab" aria-hidden="true"></span><div class="dlg-ico" aria-hidden="true">${ico(o.icon || (o.danger ? "trash" : "info"), 26)}</div><div class="modal-title" id="${id}t">${title}</div></div>`;
  const sheetHead = `<div class="modal-head"><span class="sheet-grab" aria-hidden="true"></span><div class="modal-title" id="${id}t">${title}</div><button type="button" class="icon-btn" data-close aria-label="${t("close")}">${ico("close")}</button></div>`;
  const cls = "modal" + (o.sheet ? " is-sheet" : "") + (o.sheet && o.hideOk ? " no-ok" : "") + (page ? " is-page" : "") + (o.alert ? " is-confirm" + (o.danger ? " is-danger" : "") : "");
  const foot = `<div class="modal-foot">${o.hideOk ? "" : `<button type="button" class="btn ${o.danger ? "danger-solid" : ""}" data-ok>${o.saveLabel || t("save")}</button>`}<button type="button" class="btn secondary" data-close>${o.hideOk ? t("close") : t("cancel")}</button></div>`;
  el.innerHTML = `<div class="${cls}" tabindex="-1">${page ? pageHead : o.alert ? confirmHead : sheetHead}<div class="modal-body" id="${id}b">${body}</div>${foot}</div>`;
  if (o.alert) el.setAttribute("aria-describedby", id + "b");
  el.setAttribute("aria-labelledby", id + "t");
  if (o.alert) el.setAttribute("role", "alertdialog");
  const m = { el, edit: !!o.onSave && !o.hideOk, dirty: false, opener: document.activeElement, foot: el.querySelector(".modal-foot"), onSave: o.onSave, onClose: o.onClose, box: el.querySelector(".modal") };
  modalStack.push(m);
  root.append(el);
  try {
    el.showModal();
  } catch {
    el.setAttribute("open", "");
  }
  syncInert();
  m.tok = ovOpen(() => closeModal(m, true));
  let downOnBackdrop = false;
  el.addEventListener("pointerdown", (e) => {
    downOnBackdrop = e.target === el;
  });
  el.addEventListener("click", (e) => {
    if (e.target === el && downOnBackdrop) {
      closeModal(m);
      return;
    }
    const c = e.target.closest("[data-close]");
    if (c && el.contains(c)) {
      closeModal(m);
      return;
    }
    const ok = e.target.closest("[data-ok]");
    if (ok && m.onSave) m.onSave(m);
  });
  el.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (modalStack[modalStack.length - 1] === m) closeModal(m);
  });
  el.addEventListener("input", (e) => {
    m.dirty = true;
    if (e.target.getAttribute && e.target.getAttribute("aria-invalid")) setErr(e.target, null);
  });
  el.addEventListener("change", (e) => {
    if (e.target.getAttribute && e.target.getAttribute("aria-invalid")) setErr(e.target, null);
  });
  if (!page) swipeDismiss(m);
  const first = o.focus && el.querySelector(o.focus) || el.querySelector(".modal-body input:not([type=checkbox]):not([type=hidden]),.modal-body select,.modal-body textarea") || el.querySelector("[data-ok]") || el.querySelector(".sheet-item") || el.querySelector("[data-close]");
  if (page && matchMedia("(pointer:coarse)").matches) m.box.focus({ preventScroll: true });
  else first.focus();
  return m;
}
function swipeDismiss(m) {
  const head = m.el.querySelector(".modal-head"), box = m.box;
  let y0 = 0, t0 = 0, dy = 0, drag = false, pid = null;
  const narrow = () => matchMedia("(max-width:720px)").matches;
  const dim = (v) => m.el.style.setProperty("--drag-fade", String(v));
  let frame = 0;
  head.addEventListener("pointerdown", (e) => {
    if (!narrow() || e.button > 0 || e.target.closest("button")) return;
    drag = true;
    pid = e.pointerId;
    y0 = e.clientY;
    t0 = e.timeStamp;
    dy = 0;
    head.setPointerCapture(pid);
    box.style.transition = "none";
    box.style.willChange = "transform";
  });
  head.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== pid) return;
    dy = Math.max(0, e.clientY - y0);
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      box.style.transform = `translateY(${dy}px)`;
      dim(Math.max(0, 1 - dy / Math.max(1, box.offsetHeight)));
    });
  });
  const end = (e) => {
    if (!drag || e.pointerId !== pid) return;
    drag = false;
    try {
      head.releasePointerCapture(pid);
    } catch {
    }
    const v = dy / Math.max(1, e.timeStamp - t0);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    box.style.transition = "transform var(--dur-base) var(--ease-out)";
    const clear = () => {
      box.style.willChange = "";
      box.style.transition = "";
      box.removeEventListener("transitionend", clear);
    };
    if (dy > 96 || dy > 36 && v > 0.6) {
      dim(0);
      box.style.transform = "translateY(100%)";
      setTimeout(() => closeModal(m), 150);
    } else {
      dim(1);
      box.style.transform = "";
      box.addEventListener("transitionend", clear);
    }
  };
  head.addEventListener("pointerup", end);
  head.addEventListener("pointercancel", end);
}
function closeModal(m, fromPop) {
  m = m || modalStack[modalStack.length - 1];
  if (!m) return;
  const i = modalStack.indexOf(m);
  if (i < 0) return;
  modalStack.splice(i, 1);
  if (m.tok) ovClose(m.tok, !!fromPop);
  try {
    m.el.close();
  } catch {
  }
  m.el.remove();
  syncInert();
  if (m.onClose) m.onClose();
  const top = modalStack[modalStack.length - 1], back = m.opener;
  if (top) {
    const f = focusables(top.el)[0];
    (f || top.box).focus();
  } else if (back && back.isConnected) back.focus();
  if (typeof updateSafePoint === "function") updateSafePoint();
}
document.addEventListener("keydown", (e) => {
  const m = modalStack[modalStack.length - 1];
  if (!m || e.key !== "Enter") return;
  if (m.onSave && e.target.tagName === "INPUT" && e.target.type !== "checkbox" && e.target.type !== "file" && m.el.contains(e.target)) {
    e.preventDefault();
    m.onSave(m);
  }
});
function confirmDialog({ title, message, ok, danger = true, icon }) {
  return new Promise((res) => {
    let done = false;
    openModal(esc(title), `<p class="confirm-msg">${esc(message)}</p>`, { alert: true, danger, icon, saveLabel: ok || t("delete"), focus: danger ? ".btn.secondary" : "[data-ok]", onSave: (m) => {
      done = true;
      res(true);
      closeModal(m);
    }, onClose: () => {
      if (!done) res(false);
    } });
  });
}
function fieldHTML(f, val) {
  const id = "f_" + f.k, req = f.req ? '<span class="req" aria-hidden="true">*</span>' : "";
  if (f.type === "days") {
    return `<fieldset class="field full day-field"><legend>${f.l}</legend><div class="day-picks">${weekOrder().map((i) => `<label class="day-pick"><input type="checkbox" name="day${i}" ${(val || 0) >> i & 1 ? "checked" : ""}><span>${dayName(i)}</span></label>`).join("")}</div></fieldset>`;
  }
  if (f.type === "select") {
    const ov = String(val ?? ""), opts = f.opts.some((o) => o[0] === ov) || !ov ? f.opts : [...f.opts, [ov, ov]];
    return `<div class="field ${f.full ? "full" : ""}"><label for="${id}">${f.l}${req}</label><select id="${id}" name="${f.k}">${opts.map(([v2, l]) => `<option value="${esc(v2)}" ${v2 === ov ? "selected" : ""}>${esc(l)}</option>`).join("")}</select><div class="field-error" id="${id}_e" role="alert" hidden></div></div>`;
  }
  const common = `id="${id}" name="${f.k}" ${f.req ? 'aria-required="true"' : ""} ${f.ph ? `placeholder="${esc(f.ph)}"` : ""}`;
  let v = val;
  if (f.type === "time") v = typeof val === "number" && val >= 0 ? `${pad(Math.floor(val / 60))}:${pad(val % 60)}` : "";
  const ctl = f.type === "area" ? `<textarea ${common}>${esc(v)}</textarea>` : `<input ${common} type="${f.type || "text"}" value="${esc(v)}" ${f.type === "number" ? 'step="any" inputmode="decimal"' : ""}>`;
  return `<div class="field ${f.full ? "full" : ""}"><label for="${id}">${f.l}${req}</label>${ctl}<div class="field-error" id="${id}_e" role="alert" hidden></div></div>`;
}
const formBody = (fields, values = {}) => `<form class="form-grid" novalidate>${fields.map((f) => f.section ? `<div class="section-label">${f.section}</div>` : fieldHTML(f, values[f.k] ?? "")).join("")}</form>`;
function showFormTab(root, k) {
  root.querySelectorAll("[data-ftab]").forEach((b) => {
    const on = b.dataset.ftab === k;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
  });
  root.querySelectorAll("[data-fpane]").forEach((p) => {
    p.hidden = p.dataset.fpane !== k;
  });
}
const tabbedBody = (tabs, values = {}) => `<form class="ftab-form" novalidate><div class="tabs ftabs" role="tablist">${tabs.map((x, i) => `<button type="button" role="tab" id="ft_${x.k}" aria-selected="${i === 0}" aria-controls="fp_${x.k}" tabindex="${i === 0 ? 0 : -1}" class="tab ${i === 0 ? "active" : ""}" data-ftab="${x.k}">${x.l}</button>`).join("")}</div>${tabs.map((x, i) => `<div class="form-grid ftab-pane" id="fp_${x.k}" role="tabpanel" aria-labelledby="ft_${x.k}" data-fpane="${x.k}" ${i ? "hidden" : ""}>${x.fields.map((f) => f.section ? `<div class="section-label">${f.section}</div>` : fieldHTML(f, values[f.k] ?? "")).join("")}</div>`).join("")}</form>`;
document.addEventListener("keydown", (e) => {
  const b = e.target.closest && e.target.closest("[data-ftab]");
  if (!b) return;
  const rtl = LANGS[lang].dir === "rtl", d = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
  if (d == null) return;
  e.preventDefault();
  const all = [...b.parentElement.querySelectorAll("[data-ftab]")], n = all[(all.indexOf(b) + d + all.length) % all.length];
  showFormTab(b.closest(".modal-backdrop"), n.dataset.ftab);
  n.focus();
});
function collect(m, fields) {
  const o = {};
  fields.forEach((f) => {
    if (f.section) return;
    if (f.type === "days") {
      let mask = 0;
      for (let i = 0; i < 7; i++) if (m.el.querySelector(`[name=day${i}]`).checked) mask |= 1 << i;
      o[f.k] = mask;
      return;
    }
    const v = m.el.querySelector(`[name="${f.k}"]`).value;
    o[f.k] = f.type === "number" ? v.trim() === "" ? null : Number(v) : f.type === "time" ? v ? parseTime(v) : null : f.type === "area" || f.type === "text" || f.type === "tel" ? v.trim() : v;
  });
  return o;
}
function setErr(ctl, msg) {
  const box = document.getElementById(ctl.id + "_e");
  if (!box) return;
  if (msg) {
    ctl.setAttribute("aria-invalid", "true");
    ctl.setAttribute("aria-describedby", box.id);
    box.textContent = msg;
    box.hidden = false;
  } else {
    ctl.removeAttribute("aria-invalid");
    ctl.removeAttribute("aria-describedby");
    box.textContent = "";
    box.hidden = true;
  }
}
function validate(m, fields, rules) {
  const v = collect(m, fields);
  let firstBad = null;
  Object.entries(rules).forEach(([k, fns]) => {
    const ctl = m.el.querySelector(`[name="${k}"]`);
    let msg = null;
    for (const fn of fns) {
      msg = fn(v[k], v);
      if (msg) break;
    }
    setErr(ctl, msg);
    if (msg && !firstBad) firstBad = ctl;
  });
  if (firstBad) {
    const pn = firstBad.closest("[data-fpane]");
    if (pn && pn.hidden) showFormTab(m.el, pn.dataset.fpane);
    firstBad.focus();
    return null;
  }
  return v;
}
const rq = (v) => v == null || String(v).trim() === "" ? t("err.required") : null;
const rn = (min, max, int) => (v) => {
  if (v == null) return null;
  if (!Number.isFinite(v)) return t("err.number");
  if (int && !Number.isInteger(v)) return t("err.integer");
  if (min != null && v < min) return t("err.min", { n: min });
  if (max != null && v > max) return t("err.max", { n: max });
  return null;
};
const rpos = (v) => v == null ? t("err.required") : !Number.isFinite(v) ? t("err.number") : v <= 0 ? t("err.positive") : null;
const rphone = (v) => v && !/^[+()\-\s\d]{5,20}$/.test(norm(v)) ? t("err.phone") : null;
const rdate = (v) => !v || Number.isNaN(new Date(v).getTime()) ? t("err.date") : null;
const rdateOpt = (v) => v && Number.isNaN(new Date(v).getTime()) ? t("err.date") : null;
const rbirth = (v) => {
  if (!v) return null;
  const d = /* @__PURE__ */ new Date(v + "T12:00:00");
  if (Number.isNaN(d.getTime())) return t("err.date");
  if (d.getTime() > Date.now()) return t("err.birth");
  return ageFromBirth(v) == null ? t("err.date") : null;
};
