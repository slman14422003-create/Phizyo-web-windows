/* ---------- Patient documents (desktop): upload / open / download / rename / delete ----------
   metadata -> db.files [{id,patientId,name,type,size,addedAt}]  (kept in the normal store and in every JSON backup)
   binary   -> IndexedDB "MyPhizyoFiles" store "files" {id,patientId,name,type,size,addedAt,blob}
   The automatic daily backup (autobackup.js) copies the binaries to disk too. */
const PF_MAX = 50 * 1048576;
const PF_OPEN_OK = /\.(pdf|jpe?g|png|gif|webp|bmp|tiff?|heic|txt|csv|rtf|docx?|xlsx?|pptx?|odt|ods|odp|mp4|webm|mov|mp3|wav|m4a)$/i;
const pfDesk = () => !!(window.phizyoDesktop && window.phizyoDesktop.openFile);
const pfList = (pid) => (db.files || []).filter((f) => f && f.patientId === pid).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
const pfIsImg = (f) => /^image\/(png|jpe?g|gif|webp|bmp)$/.test(f.type || "") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name || "");

async function pfTx(mode, fn) {
  const s = await fileStore();
  if (!s) throw new Error("nostore");
  return new Promise((res, rej) => {
    const tx = s.transaction("files", mode);
    let out;
    try {
      out = fn(tx.objectStore("files"));
    } catch (e) {
      rej(e);
      return;
    }
    tx.oncomplete = () => res(out && "result" in out ? out.result : out);
    tx.onerror = tx.onabort = () => rej(tx.error || new Error("tx"));
  });
}
const pfGet = (id) => pfTx("readonly", (st) => st.get(id));

async function pfAdd(p, fileList) {
  if (!p) return;
  let ok = 0;
  for (const f of [...fileList]) {
    if (f.size > PF_MAX) {
      toast(t("pf.tooBig", { name: f.name }));
      continue;
    }
    const id = uid(), meta = { id, patientId: p.id, name: f.name || "file", type: f.type || "", size: f.size, addedAt: Date.now() };
    try {
      await pfTx("readwrite", (st) => st.put({ ...meta, blob: new Blob([f], { type: f.type || "" }) }));
    } catch {
      toast(t("pf.fail"));
      continue;
    }
    db.files = db.files || [];
    db.files.push(meta);
    ok++;
  }
  if (ok) {
    save();
    render();
    toast(t("pf.added", { n: fmtN(ok) }));
  }
}

function pfRow(f) {
  const id = esc(f.id);
  return `<div class="list-row pf-row" data-fid="${id}"><div class="file-icon">${ico("file", 18)}</div><div class="row-main"><div class="row-title" dir="auto">${esc(f.name)}<span class="pf-miss tag red" hidden> ${esc(t("pf.missing"))}</span></div><div class="row-sub">${esc(fmtBytes(f.size))} · ${esc(fmtDate(f.addedAt))}</div></div><div class="pf-acts"><button type="button" class="btn small" data-action="pf-open" data-fid="${id}">${t("pf.open")}</button><button type="button" class="btn secondary small" data-action="pf-dl" data-fid="${id}">${ico("download", 13)} ${t("pf.dl")}</button><button type="button" class="btn secondary small" data-action="pf-ren" data-fid="${id}" title="${esc(t("pf.rename"))}">${ico("edit", 13)}<span class="sr-only">${t("pf.rename")}</span></button><button type="button" class="btn danger small" data-action="pf-del" data-fid="${id}">${t("delete")}</button></div></div>`;
}
function pfTab(p) {
  const list = pfList(p.id), add = btn(ico("upload", 13) + " " + t("pf.add"), "pf-add", "small");
  return `<div class="detail-section" id="pfDrop"><div class="pf-head"><h3>${t("pf.title")}${list.length ? ` <span class="tag">${esc(tn("pf.count", list.length))}</span>` : ""}</h3>${add}</div><input type="file" id="pfInput" multiple hidden>${list.length ? `<div class="list">${list.map(pfRow).join("")}</div><p class="hint pf-hint">${t("pf.drop")}</p>` : empty("folder", t("pf.empty"), t("pf.emptySub"), add)}</div>`;
}
async function pfMarkMissing() {
  if (!$("#pfDrop")) return;
  let keys;
  try {
    keys = new Set(await pfTx("readonly", (st) => st.getAllKeys()));
  } catch {
    return;
  }
  $$("#pfDrop .pf-row").forEach((r) => {
    if (keys.has(r.dataset.fid)) return;
    const m = r.querySelector(".pf-miss");
    if (m) m.hidden = false;
    r.querySelectorAll("[data-action=pf-open],[data-action=pf-dl]").forEach((b) => {
      b.disabled = true;
    });
  });
}

/* tab injection: wraps the original patient page renderer (desktop only) */
if (pfDesk()) {
  const pfOrig = PAGES["patient-detail"];
  PAGES["patient-detail"] = function() {
    const p = db.patients.find((x) => x.id === selectedId);
    if (!p) return pfOrig();
    const on = detailTab === "files";
    if (on) detailTab = "overview";
    let h;
    try {
      h = pfOrig();
    } finally {
      if (on) detailTab = "files";
    }
    const n = pfList(p.id).length;
    const tab = `<button type="button" role="tab" aria-selected="${on}" class="tab ${on ? "active" : ""}" data-detail-tab="files">${t("tab.files")}${n ? " (" + fmtN(n) + ")" : ""}</button>`;
    const mark = '</div><div class="detail-cols">', i = h.indexOf(mark);
    if (i < 0) return h;
    h = h.slice(0, i) + tab + h.slice(i);
    if (on) {
      h = h.replace('aria-selected="true" class="tab active"', 'aria-selected="false" class="tab "');
      const j = h.indexOf('<div class="detail-cols">');
      h = h.slice(0, j) + '<div class="detail-cols">' + pfTab(p) + "</div></div>";
      setTimeout(pfMarkMissing, 0);
    }
    return h;
  };
}

/* actions */
const pfFind = (a) => (db.files || []).find((x) => x.id === a.dataset.fid);
async function pfBlob(f) {
  let r = null;
  try {
    r = await pfGet(f.id);
  } catch {
  }
  if (!r || !r.blob) {
    toast(t("pf.missing"));
    return null;
  }
  return r.blob;
}
Object.assign((window.APP_ACTS = window.APP_ACTS || {}), {
  "pf-add": () => {
    const i = $("#pfInput");
    if (i) i.click();
  },
  "pf-dl": async (a) => {
    const f = pfFind(a);
    if (!f) return;
    const b = await pfBlob(f);
    if (b) downloadBlob(b, f.name);
  },
  "pf-open": async (a) => {
    const f = pfFind(a);
    if (!f) return;
    const b = await pfBlob(f);
    if (!b) return;
    if (pfIsImg(f)) {
      const u = URL.createObjectURL(b);
      openModal(esc(f.name), `<div class="pf-preview"><img src="${u}" alt="${esc(f.name)}"></div>`, { sheet: true, hideOk: true, onClose: () => URL.revokeObjectURL(u) });
      return;
    }
    if (pfDesk() && PF_OPEN_OK.test(f.name)) {
      let r = null;
      try {
        r = await window.phizyoDesktop.openFile({ name: f.name, data: new Uint8Array(await b.arrayBuffer()) });
      } catch {
      }
      if (r && r.ok) return;
    }
    downloadBlob(b, f.name);
    toast(t("pf.saved"));
  },
  "pf-ren": (a) => {
    const f = pfFind(a);
    if (!f) return;
    const fields = [{ k: "name", l: t("pf.name"), req: 1, full: 1 }];
    openModal(t("pf.rename"), formBody(fields, { name: f.name }), { saveLabel: t("save"), onSave: async (m) => {
      const v = validate(m, fields, { name: [rq] });
      if (!v) return;
      const nm = String(v.name).trim().slice(0, 150);
      try {
        const r = await pfGet(f.id);
        if (r) {
          r.name = nm;
          await pfTx("readwrite", (st) => st.put(r));
        }
      } catch {
      }
      f.name = nm;
      save();
      closeModal(m);
      render();
    } });
  },
  "pf-del": async (a) => {
    const f = pfFind(a);
    if (!f) return;
    if (!await confirmDialog({ title: t("pf.delTitle"), message: t("pf.delMsg", { name: f.name }), ok: t("delete") })) return;
    let r;
    undoable(t("pf.deleted"), () => {
      r = removeItem(db.files, f.id);
    }, () => restoreItem(r), () => {
      if (!db.files.some((x) => x.id === f.id)) pfTx("readwrite", (st) => st.delete(f.id)).catch(() => {
      });
    });
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id !== "pfInput") return;
  const p = db.patients.find((x) => x.id === selectedId), fl = [...e.target.files];
  e.target.value = "";
  if (p && fl.length) pfAdd(p, fl);
});
const pfHasFiles = (e) => !!e.dataTransfer && [...e.dataTransfer.types || []].includes("Files");
document.addEventListener("dragover", (e) => {
  if (pfDesk() && pfHasFiles(e)) e.preventDefault();      // never let a dropped file navigate the window away
});
document.addEventListener("drop", (e) => {
  if (!pfDesk() || !pfHasFiles(e)) return;
  e.preventDefault();
  if (page === "patient-detail" && detailTab === "files" && e.target.closest && e.target.closest("#pfDrop")) {
    const p = db.patients.find((x) => x.id === selectedId);
    if (p && e.dataTransfer.files.length) pfAdd(p, e.dataTransfer.files);
  }
});

/* drop metadata of deleted patients (their blobs go too); blobs without metadata are never touched */
function pfGc() {
  try {
    if (!db.patients.length) return;                       // never clean up while the patient list looks empty (load problem)
    const ids = new Set(db.patients.map((p) => p.id)), dead = (db.files || []).filter((f) => f && f.patientId && !ids.has(f.patientId));
    if (!dead.length) return;
    db.files = db.files.filter((f) => !dead.includes(f));
    save();
    dead.forEach((f) => pfTx("readwrite", (st) => st.delete(f.id)).catch(() => {
    }));
  } catch {
  }
}
if (pfDesk()) setTimeout(() => {
  try {
    pfGc();
  } catch {
  }
}, 6000);
