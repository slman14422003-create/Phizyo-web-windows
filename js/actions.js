let toastEl = null, toastTimer = 0, pending = null;
function hideToast() {
  clearTimeout(toastTimer);
  if (toastEl) toastEl.remove();
  toastEl = null;
}
let toastAnn = 0;
function announceToast(text) {
  const live = document.getElementById("toastLive");
  if (!live) return;
  live.textContent = "";
  clearTimeout(toastAnn);
  toastAnn = setTimeout(() => {
    live.textContent = text;
  }, 50);
}
function showToast(msg, o = {}) {
  hideToast();
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("popover", "manual");
  const ic = document.createElement("span");
  ic.className = "toast-ico";
  ic.setAttribute("aria-hidden", "true");
  ic.innerHTML = ico("check", 16);
  const s = document.createElement("span");
  s.className = "toast-msg";
  s.textContent = msg;
  el.append(ic, s);
  if (o.action) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "toast-btn";
    b.textContent = o.action;
    b.onclick = o.onAction;
    el.append(b);
  }
  document.body.append(el);
  try {
    el.showPopover();
  } catch {
  }
  if (o.check) el.classList.add("is-check");
  toastEl = el;
  announceToast(msg + (o.action ? ". " + o.action : ""));
  toastTimer = setTimeout(hideToast, o.ms || 2700);
}
function toast(msg) {
  commitPending();
  showToast(msg);
}
function commitPending() {
  if (pending) pending.finish();
}
function undoable(label, apply, revert, commit) {
  commitPending();
  apply();
  save();
  render();
  let done = false;
  const rec = { finish() {
    if (done) return;
    done = true;
    clearTimeout(tm);
    if (pending === rec) pending = null;
    if (commit) commit();
  } };
  const tm = setTimeout(() => {
    rec.finish();
    hideToast();
  }, UNDO_MS);
  pending = rec;
  showToast(label, { ms: UNDO_MS, action: t("undo"), onAction: () => {
    if (done) return;
    done = true;
    clearTimeout(tm);
    if (pending === rec) pending = null;
    revert();
    save();
    render();
    hideToast();
    showToast(t("restored"));
  } });
}
function removeItem(arr, id) {
  const i = arr.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [item] = arr.splice(i, 1);
  return { arr, item, i };
}
const restoreItem = (r) => {
  if (r) r.arr.splice(Math.min(r.i, r.arr.length), 0, r.item);
};
async function deletePatient(id) {
  const p = db.patients.find((x) => x.id === id);
  if (!p) return;
  if (!await confirmDialog({ title: t("del.patient.title"), message: t("del.patient.msg", { name: p.name, s: tn("cnt.sessions", (p.sessions || []).length), p: tn("cnt.payments", (p.payments || []).length) }) })) return;
  let r;
  undoable(t("del.patient.done"), () => {
    r = removeItem(db.patients, id);
    page = "patients";
    selectedId = null;
  }, () => restoreItem(r));
}
async function deleteSession(pid, id) {
  const p = db.patients.find((x) => x.id === pid);
  if (!p || !await confirmDialog({ title: t("del.session.title"), message: t("del.session.msg") })) return;
  let r;
  undoable(t("del.session.done"), () => {
    r = removeItem(p.sessions, id);
  }, () => restoreItem(r));
}
async function deletePayment(pid, id) {
  const p = db.patients.find((x) => x.id === pid);
  if (!p || !await confirmDialog({ title: t("del.payment.title"), message: t("del.payment.msg") })) return;
  let r;
  undoable(t("del.payment.done"), () => {
    r = removeItem(p.payments, id);
  }, () => restoreItem(r));
}
async function unassign(pid, id) {
  const p = db.patients.find((x) => x.id === pid), a = p && (p.assignments || []).find((x) => x.id === id);
  if (!a) return;
  const k = a.type === "protocol" ? "del.unlinkP" : "del.unassign";
  if (!await confirmDialog({ title: t(k + ".title"), message: t(k + ".msg"), ok: t("remove") })) return;
  let r;
  undoable(t(k + ".done"), () => {
    r = removeItem(p.assignments, id);
  }, () => restoreItem(r));
}
async function deleteEntity(type, id) {
  const arr = type === "cases" ? db.cases : db.programs, o = arr.find((x) => x.id === id);
  if (!o) return false;
  const k = type === "cases" ? "case" : "program";
  if (!await confirmDialog({ title: t("del." + k + ".title"), message: t("del." + k + ".msg", { name: o.title || t("untitled") }) })) return false;
  let r, wasFav;
  undoable(t("del." + k + ".done"), () => {
    r = removeItem(arr, id);
    wasFav = db.favorites.includes(id);
    db.favorites = db.favorites.filter((x) => x !== id);
  }, () => {
    restoreItem(r);
    if (wasFav) db.favorites.push(id);
  });
  return true;
}
async function clearAll() {
  if (!await confirmDialog({ title: t("del.all.title"), message: t("del.all.msg"), ok: t("set.clear") })) return;
  let snap;
  undoable(t("del.all.done"), () => {
    snap = db;
    db = blank();
    db.settings = { ...snap.settings };
    page = "home";
    selectedId = null;
  }, () => {
    db = snap;
  }, async () => {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(LEGACY);
    } catch {
    }
    const s = await fileStore();
    if (s) try {
      s.transaction("files", "readwrite").objectStore("files").clear();
    } catch {
    }
  });
}
async function exportData() {
  const prevAt = db.settings.lastBackupAt;
  db.settings.lastBackupAt = Date.now();
  save();
  const name = "myphizyo-backup-" + today() + ".json", blob = new Blob([JSON.stringify({ ...db, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), app: "My Phizyo Web" }, null, 2)], { type: "application/json" });
  let shared = false;
  if (isIos() && navigator.share && navigator.canShare && typeof File === "function") {
    try {
      const f = new File([blob], name, { type: "application/json" });
      if (navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: name });
        shared = true;
      }
    } catch (e) {
      if (e && e.name === "AbortError") {
        db.settings.lastBackupAt = prevAt;
        save();
        return;
      }
    }
  }
  if (!shared) downloadBlob(blob, name);
  toast(t("backup.ready"));
  if (page === "settings" || page === "home") render();
}
function downloadBlob(blob, name) {
  const a = document.createElement("a"), u = URL.createObjectURL(blob);
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1500);
}
function restoreFile(file, done) {
  if (!file || !file.size || file.size > 60 * 1048576) {
    toast(t("backup.invalid"));
    return;
  }
  const r = new FileReader();
  r.onerror = () => toast(t("backup.invalid"));
  r.onload = async () => {
    let x;
    try {
      x = JSON.parse(r.result);
    } catch {
      toast(t("backup.invalid"));
      return;
    }
    if (x && x.format === "PHZE" && window.PhzSec) {
      try {
        x = await window.PhzSec.askDecrypt(x);
      } catch {
        toast(t("backup.invalid"));
        return;
      }
      if (!x) return;
    }
    if (!x || !Array.isArray(x.patients) || !Array.isArray(x.cases) || !Array.isArray(x.programs)) {
      toast(t("backup.invalid"));
      return;
    }
    if (!await confirmDialog({ title: t("backup.confirmTitle"), message: t("backup.confirm"), ok: t("backup.replace"), danger: false })) return;
    let prev, next;
    try {
      next = migrate(x);
    } catch (err) {
      toast(t("backup.invalid"));
      return;
    }
    undoable(t("backup.restored"), () => {
      prev = db;
      db = next;
      reconcileProtocols();
    }, () => {
      db = prev;
    });
    setLang(db.settings.language).catch(() => {
    }).then(() => {
      if (typeof done === "function") done();
    });
  };
  r.readAsText(file);
}
function openSessionForm(p, pre = {}) {
  const ed = pre.session || null;
  const fields = [{ k: "status", l: t("s.status"), type: "select", opts: SESSION_STATUS.map((k) => [k, t("st." + k)]), full: 1 }, { k: "date", l: t("s.date"), type: "datetime-local", req: 1 }, { k: "protocol", l: t("s.protocol") }, { k: "durationMin", l: t("s.duration"), type: "number" }, { k: "painBefore", l: t("s.painBefore"), type: "number" }, { k: "painAfter", l: t("s.painAfter"), type: "number" }, { k: "fee", l: t("s.fee"), type: "number" }, { k: "notes", l: t("s.notes"), type: "area", full: 1 }];
  const rules = { date: [rdate], durationMin: [rn(0, 1440)], painBefore: [rn(0, 10, true)], painAfter: [rn(0, 10, true)], fee: [rn(0)] };
  const vals = ed ? { ...ed, status: ed.status || "done", date: localISO(Number(ed.date)) } : { status: pre.status || "done", date: localISO(pre.date || Date.now()), protocol: pre.protocol || "", durationMin: pre.durationMin ?? db.settings.defaultDuration ?? "", fee: p.sessionFee || db.settings.defaultFee || "" };
  const m = openModal(ed ? t("s.editTitle") : t("s.title"), formBody(fields, vals), { onSave: (m2) => {
    const v = validate(m2, fields, rules);
    if (!v) return;
    v.date = new Date(v.date).getTime();
    v.fee = v.status === "cancelled" || v.status === "postponed" ? 0 : v.fee || 0;
    p.sessions = p.sessions || [];
    if (ed) {
      Object.assign(ed, v);
      if (ed.protocolId && ed.protocol !== (pre.protocol ?? ed.protocol)) delete ed.protocolId;
    } else {
      v.id = uid();
      if (pre.protocolId && v.protocol === pre.protocol) v.protocolId = pre.protocolId;
      p.sessions.push(v);
      if (v.protocolId && !(p.assignments || []).some((a) => a.type === "protocol" && a.refId === v.protocolId)) {
        p.assignments = p.assignments || [];
        p.assignments.push({ id: uid(), refId: v.protocolId, title: v.protocol, date: Date.now(), type: "protocol" });
      }
    }
    save();
    closeModal(m2);
    if (pre.protocolId) {
      selectedId = p.id;
      detailTab = "sessions";
      page = "patient-detail";
    }
    render();
    toast(t("s.saved"), { check: true });
  } });
  const st = m.el.querySelector("[name=status]"), fee = m.el.querySelector("[name=fee]");
  st.addEventListener("change", () => {
    if (st.value === "cancelled" || st.value === "postponed") {
      if (fee.dataset.prev === void 0) fee.dataset.prev = fee.value;
      fee.value = "0";
    } else if (fee.dataset.prev !== void 0) {
      fee.value = fee.dataset.prev;
      delete fee.dataset.prev;
    }
  });
}
function addSession() {
  const p = db.patients.find((x) => x.id === selectedId);
  if (p) openSessionForm(p);
}
function addPayment() {
  const p = db.patients.find((x) => x.id === selectedId);
  const fields = [{ k: "amount", l: t("pay.amount"), type: "number", req: 1 }, { k: "date", l: t("pay.date"), type: "date", req: 1 }, { k: "note", l: t("pay.note"), full: 1 }];
  openModal(t("pay.title"), formBody(fields, { date: today() }), { onSave: (m) => {
    const v = validate(m, fields, { amount: [rpos], date: [rdate] });
    if (!v) return;
    v.id = uid();
    v.date = (/* @__PURE__ */ new Date(v.date + "T12:00:00")).getTime();
    p.payments = p.payments || [];
    p.payments.push(v);
    save();
    closeModal(m);
    render();
    toast(t("pay.saved"), { check: true });
  } });
}
function addAppointment() {
  if (!db.patients.length) {
    toast(t("appt.addFirst"));
    return;
  }
  const fields = [{ k: "patientId", l: t("appt.patient"), type: "select", full: 1, req: 1 }, { k: "when", l: t("appt.when"), type: "datetime-local", full: 1, req: 1 }];
  const body = `<form class="form-grid" novalidate><div class="field full"><label for="f_patientId">${t("appt.patient")}</label><select id="f_patientId" name="patientId">${db.patients.map((p) => `<option value="${p.id}" ${p.id === selectedId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>${fieldHTML({ k: "when", l: t("appt.when"), type: "datetime-local", full: 1, req: 1 }, localISO(Date.now() + 36e5))}</form>`;
  openModal(t("appt.title"), body, { onSave: (m) => {
    const when = m.el.querySelector("[name=when]");
    const msg = rdate(when.value);
    setErr(when, msg);
    if (msg) {
      when.focus();
      return;
    }
    const p = db.patients.find((x) => x.id === m.el.querySelector("[name=patientId]").value), at = new Date(when.value).getTime();
    confirmConflicts({ ...p, nextAppointment: at }).then((ok) => {
      if (!ok) return;
      p.nextAppointment = at;
      save();
      closeModal(m);
      render();
      toast(t("appt.saved"));
    });
  } });
}
function assignProgram() {
  const p = db.patients.find((x) => x.id === selectedId);
  if (!p) return;
  if (!db.programs.length) {
    toast(t("assign.createFirst"));
    return;
  }
  const has = (x) => (p.assignments || []).some((a) => a.type !== "protocol" && a.refId === x.id), free = db.programs.filter((x) => !has(x));
  if (!free.length) {
    toast(t("assign.allDone", { name: p.name }));
    return;
  }
  openModal(t("assign.title"), `<div class="field"><label for="programChoice">${t("assign.choose")}</label><select id="programChoice">${db.programs.map((x) => `<option value="${x.id}" ${has(x) ? "disabled" : ""}>${esc(x.title)}${has(x) ? " \u2014 " + esc(t("assign.already")) : ""}</option>`).join("")}</select></div><p class="hint" style="margin:8px 0 0">${t("assign.dupHint")}</p>`, { onSave: (m) => {
    const sel2 = m.el.querySelector("#programChoice"), x = db.programs.find((y) => y.id === sel2.value);
    if (!x) return;
    if (has(x)) {
      toast(t("assign.dupMsg", { name: p.name, title: x.title || t("untitled") }));
      return;
    }
    p.assignments = p.assignments || [];
    p.assignments.push({ id: uid(), refId: x.id, title: x.title, date: Date.now(), type: "program" });
    save();
    closeModal(m);
    render();
    toast(t("assign.done"));
  } });
  const sel = $("#programChoice");
  if (sel) {
    const f = free[0];
    if (f) sel.value = f.id;
  }
}
function fileStore() {
  if (filesDb) return Promise.resolve(filesDb);
  return new Promise((res) => {
    try {
      const r = indexedDB.open("MyPhizyoFiles", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id" });
      r.onsuccess = () => {
        filesDb = r.result;
        res(filesDb);
      };
      r.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}
