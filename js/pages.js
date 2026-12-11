function openProgram(id) {
  progId = id;
  page = "program-detail";
  render();
}
function parseBlocks(s) {
  const raw = String(s ?? "").replace(/\r/g, "").trim();
  if (!raw) return [];
  let parts = raw.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length === 1) parts = raw.split(/(?<=[^\d][.؛;])\s+/).map((x) => x.trim()).filter(Boolean);
  return parts.map((x) => {
    x = x.replace(/^[-•*▪–—]+\s*/, "").replace(/^\d+\s*[.)]\s+/, "");
    const m = x.match(/^([^:：]{2,48})[:：]\s+([\s\S]+)$/);
    return m ? { head: m[1].trim(), body: m[2].trim() } : { head: "", body: x };
  });
}
const blocksHTML = (s, num) => {
  const b = parseBlocks(s);
  return b.length ? `<ol class="pd-blocks">${b.map((x, i) => `<li class="pd-block">${num ? `<span class="pd-n">${fmtN(i + 1)}</span>` : ""}<div style="min-width:0">${x.head ? `<strong>${esc(x.head)}</strong>` : ""}<p>${esc(x.body)}</p></div></li>`).join("")}</ol>` : "";
};
const isProgLink = (a, id) => a.type !== "protocol" && a.refId === id;
async function linkPatient() {
  const o = db.programs.find((x) => x.id === progId);
  if (!o) return;
  if (!db.patients.length) {
    toast(t("appt.addFirst"));
    return;
  }
  const has = (p) => (p.assignments || []).some((a) => isProgLink(a, o.id)), free = db.patients.filter((p) => !has(p));
  if (!free.length) {
    toast(t("pd.allLinked"));
    return;
  }
  openModal(t("pd.linkTitle"), `<div class="field"><label for="pdPatient">${t("use.choose")}</label><select id="pdPatient">${db.patients.map((x) => `<option value="${x.id}" ${has(x) ? "disabled" : ""}>${esc(x.name)}${has(x) ? " \u2014 " + esc(t("assign.already")) : ""}</option>`).join("")}</select></div>${free.length < db.patients.length ? `<p class="hint" style="margin:8px 0 0">${t("pd.dupHint")}</p>` : ""}`, { saveLabel: t("pd.link"), onSave: async (m) => {
    const p = db.patients.find((x) => x.id === m.el.querySelector("#pdPatient").value);
    if (!p) return;
    if (has(p)) {
      toast(t("assign.dupMsg", { name: p.name, title: o.title || t("untitled") }));
      return;
    }
    closeModal(m);
    if (!await confirmDialog({ title: t("pd.confirmLink.title"), message: t("pd.confirmLink.msg", { name: p.name, title: o.title || t("untitled") }), ok: t("pd.confirmLink.ok"), danger: false })) return;
    p.assignments = p.assignments || [];
    p.assignments.push({ id: uid(), refId: o.id, title: o.title, date: Date.now(), type: "program" });
    save();
    render();
    toast(t("pd.linked"));
  } });
  const sel = $("#pdPatient");
  if (sel) sel.value = free[0].id;
}
PAGES["program-detail"] = function() {
  const o = db.programs.find((x) => x.id === progId);
  const linked = db.patients.map((p) => ({ p, a: (p.assignments || []).find((a) => isProgLink(a, o.id)) })).filter((x) => x.a);
  const meta = [o.audience, o.durationWeeks ? tn("n.weeks", o.durationWeeks) : "", o.sessionsPerWeek ? tn("n.sessionsWeek", o.sessionsPerWeek) : "", o.sessionDuration].filter(Boolean);
  const kv = [["fld.diagnosis", "diagnosis"], ["fld.regions", "regions"], ["fld.stage", "stage"], ["fld.modalities", "modalities"], ["fld.outcomes", "outcomes"]].filter(([, k]) => o[k]).map(([l, k]) => `<div class="kv"><label>${t(l)}</label><strong>${esc(o[k])}</strong></div>`).join("");
  const txt = (l, k) => o[k] ? `<div class="text-block"><label>${t(l)}</label><p>${esc(o[k])}</p></div>` : "";
  const blk = (l, k, num) => {
    const h = blocksHTML(o[k], num);
    return h ? `<div class="detail-section"><h3>${t(l)}</h3>${h}</div>` : "";
  };
  const wrap = (...x) => {
    const h = x.join("");
    return h ? `<div class="detail-section">${h}</div>` : "";
  };
  const ov = kv || o.goals || o.equipment ? `<div class="detail-section"><h3>${t("tab.overview")}</h3>${kv ? `<div class="kv-grid">${kv}</div>` : ""}${txt("fld.goals", "goals")}${txt("fld.equipment", "equipment")}</div>` : "";
  const body = progRing(o, linked) + ov + blk("pd.phases", "phases", true) + blk("pd.exercises", "exercises", true) + blk("fld.sessionsPlan", "sessionsPlan", false) + wrap(txt("fld.progression", "progression"), txt("fld.homeProgram", "homeProgram")) + blk("pd.followUp", "followUp", false) + wrap(txt("fld.precautions", "precautions"), txt("fld.notes", "notes"));
  const pats = `<div class="detail-section"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px"><h3 style="margin:0">${t("pd.patients")}</h3>${btn(ico("plus", 13) + " " + t("pd.link"), "link-patient", "small")}</div>${linked.length ? linked.map(({ p, a }) => `<div class="list-row">${avatar(p.name)}<div class="row-main" role="button" tabindex="0" data-open-patient="${p.id}"><div class="row-title">${esc(p.name)}</div><div class="row-sub">${t("d.linkedOn", { d: fmtDate(a.date) })}</div></div><button type="button" class="btn danger small" data-unlink-pp="${p.id}:${a.id}">${t("pd.unlink")}</button></div>`).join("") : `<p class="muted" style="font-size:11px">${t("pd.noPatients")}</p>`}</div>`;
  return `<div class="panel"><div class="detail-hero">${avatar(o.title, true)}<div><div class="detail-name">${esc(o.title || t("untitled"))}</div><div class="detail-info">${esc(o.diagnosis || o.stage || "")}</div><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${meta.map((x) => `<span class="tag">${esc(x)}</span>`).join("")}<span class="tag green">${fmtN(linked.length)} \xB7 ${t("pd.patients")}</span></div></div><div class="detail-actions">${btn(ico("file", 13) + " " + t("share.btn"), "share-program", "secondary small")}${btn(ico("edit", 13) + " " + t("edit"), "edit-program", "secondary small")}${btn(ico("trash", 13) + " " + t("delete"), "delete-program", "danger small")}</div></div>${body || `<div class="detail-section"><p class="muted" style="font-size:11px">${t("pd.noContent")}</p></div>`}${pats}</div>`;
};
function weekDates() {
  const base = /* @__PURE__ */ new Date();
  base.setHours(0, 0, 0, 0);
  base.setDate(base.getDate() - (base.getDay() - weekOrder()[0] + 7) % 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    return d;
  });
}
const PAL_SW = { terracotta: ["#AE4E31", "#8F4028"], ocean: ["#1A71AF", "#165E92"], emerald: ["#1E7E5B", "#165F44"], violet: ["#7240C9", "#5F31AF"], rose: ["#C22C58", "#A22148"], graphite: ["#5F6D82", "#4D5A6B"] };
const fmtBytes = (n) => {
  n = Number(n) || 0;
  if (n < 1024) return new Intl.NumberFormat(loc()).format(n) + " B";
  const u = ["KB", "MB", "GB", "TB"];
  let i = -1;
  do {
    n /= 1024;
    i++;
  } while (n >= 1024 && i < u.length - 1);
  return new Intl.NumberFormat(loc(), { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n) + " " + u[i];
};
const segHTML = (attr, cur, opts, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" ${attr}="${v}" aria-pressed="${cur === v}">${l}</button>`).join("")}</div>`;
const swatchesHTML = (attr, cur) => `<div class="swatches" role="group" aria-label="${esc(t("set.palette"))}">${PALETTES.map((k) => `<button type="button" class="swatch" ${attr}="${k}" aria-pressed="${cur === k}" style="--sw1:${PAL_SW[k][0]};--sw2:${PAL_SW[k][1]}"><span class="swatch-dot" aria-hidden="true"></span><span class="swatch-name">${t("pal." + k)}</span></button>`).join("")}</div>`;
const themeOpts = () => [["light", t("set.light")], ["dark", t("set.dark")], ["system", t("set.system")]];
const motionOpts = () => [["system", t("set.motionSystem")], ["on", t("set.motionOn")], ["off", t("set.motionOff")]];
const optLabel = (opts, v) => (opts.find((x) => x[0] === v) || opts[0])[1];
function setRow(o) {
  return `<div class="set-row${o.cls ? " " + o.cls : ""}"><div class="set-main"><span class="set-ico" aria-hidden="true">${ico(o.icon, 18)}</span><div class="set-text"><div class="set-title">${o.title}</div>${o.sub ? `<div class="set-sub">${o.sub}</div>` : ""}</div>${o.state != null ? `<span class="set-state ${o.tone || ""}"${o.sid ? ` id="${o.sid}"` : ""}>${o.state}</span>` : ""}</div>${o.ctl ? `<div class="set-ctl">${o.ctl}</div>` : ""}</div>`;
}
const setGroup = (k, rows) => `<section class="set-group" aria-labelledby="sg-${k}"><h2 class="set-gt" id="sg-${k}">${t("set.g." + k)}</h2><div class="set-card">${rows.join("")}</div></section>`;
function notifState() {
  if (!("Notification" in window)) return ["", t("set.notif.na")];
  const p = Notification.permission;
  return p === "granted" ? ["green", t("set.notif.granted")] : p === "denied" ? ["red", t("set.notif.denied")] : ["", t("set.notif.off")];
}
function defaultsState() {
  const f = db.settings.defaultFee, d = db.settings.defaultDuration, a = [];
  if (f !== "" && f != null) a.push(money(f));
  if (d) a.push(tn("n.min", d));
  return a.length ? a.join(" \xB7 ") : t("set.notSet");
}
function fillUsage() {
  if (!$("#usageState") || !(navigator.storage && navigator.storage.estimate)) return;
  navigator.storage.estimate().then((e) => {
    const el = $("#usageState");
    if (!el || !e || !e.quota) return;
    el.textContent = t("set.usageVal", { used: fmtBytes(e.usage), quota: fmtBytes(e.quota) });
    const b = $("#usageBar span");
    if (b) b.style.width = Math.max(1, Math.min(100, e.usage / e.quota * 100)) + "%";
  }).catch(() => {
  });
}
PAGES.settings = function() {
  const s = db.settings, pal = PALETTES.includes(s.palette) ? s.palette : "terracotta";
  const look = setGroup("general", [
    setRow({ icon: "globe", title: t("set.language"), ctl: `<label class="sr-only" for="langSelect">${t("set.language")}</label><select id="langSelect">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${lang === k ? "selected" : ""}>${langLabel(k, v)}</option>`).join("")}</select>` }),
    setRow({ icon: "sun", title: t("set.theme"), ctl: segHTML("data-theme-set", s.theme, themeOpts(), t("set.theme")) }),
    setRow({ icon: "palette", title: t("set.palette"), ctl: swatchesHTML("data-palette-set", pal) }),
    setRow({ icon: "sparkle", title: t("set.motion"), ctl: segHTML("data-motion-set", s.reduceMotion, motionOpts(), t("set.motion")) })
  ]);
  const clinic = setGroup("clinic", [
    setRow({ icon: "building", title: t("set.clinicName"), ctl: `<div class="field"><label class="sr-only" for="clinicName">${t("set.clinicName")}</label><input id="clinicName" type="text" maxlength="80" autocomplete="organization" value="${esc(s.clinicName || "")}"></div>` }),
    setRow({ icon: "wallet", title: t("set.currency"), ctl: `<label class="sr-only" for="currencySelect">${t("set.currency")}</label><select id="currencySelect">${["\u20AC", "\u062F.\u0623", "\u0631.\u0633", "\u062F.\u0625", "$", "\xA3", "\u0644.\u0633", "\u062C.\u0645", "\u20BA"].map((c) => `<option ${s.currency === c ? "selected" : ""}>${c}</option>`).join("")}</select>` }),
    setRow({ icon: "clock", title: t("set.defaults"), ctl: `<div class="field"><label for="defaultFee">${t("set.defaultFee")}</label><input id="defaultFee" type="number" min="0" step="any" inputmode="decimal" value="${esc(s.defaultFee ?? "")}"></div><div class="field"><label for="defaultDuration">${t("set.defaultDuration")}</label><input id="defaultDuration" type="number" min="1" max="1440" step="1" inputmode="numeric" value="${esc(s.defaultDuration ?? "")}"></div>` })
  ]);
  const priv = window.secRows ? setGroup("privacy", window.secRows()) : "";
  const data = setGroup("data", [
    setRow({ icon: "download", title: t("set.export"), state: s.lastBackupAt ? fmtDate(s.lastBackupAt) : t("set.noBackup"), tone: s.lastBackupAt ? "green" : "gold", ctl: btn(ico("download", 14) + " " + t("set.export"), "export", "small") + btn(ico("upload", 14) + " " + t("set.import"), "import", "secondary small") + '<input type="file" id="restoreInput" accept=".json,application/json" hidden>' }),
    setRow({ icon: "guide", title: t("ht.set.help"), sub: t("ht.set.helpSub"), ctl: btn(ico("download", 14) + " " + t("ht.set.howBackup"), "howto-backup", "secondary small") + btn(ico("upload", 14) + " " + t("ht.set.howRestore"), "howto-restore", "secondary small") }),
    setRow({ icon: "database", title: t("set.usage"), sid: "usageState", state: t("set.usageNa"), ctl: '<div class="usage-meter" id="usageMeter"><div class="progress" id="usageBar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="' + esc(t("set.usage")) + '"><span style="width:0"></span></div><div class="usage-legend" id="usageLegend"></div></div>' + (!persisted && navigator.storage && navigator.storage.persist ? btn(t("pwa.persistAsk"), "persist-ask", "secondary small") : "") }),
    ...window.dskRows ? window.dskRows() : [],
    ...window.storageRows ? window.storageRows() : [],
    setRow({ icon: "trash", title: t("set.danger"), cls: "danger", ctl: btn(t("set.clear"), "clear-data", "danger small") })
  ]);
  const about = setGroup("about", [
    setRow({ icon: "info", title: t("set.versionRow"), sid: "updState", state: esc(APP_VERSION), ctl: btn(t("upd.check"), "check-update", "secondary small") }),
    setRow({ icon: "guide", title: t("nav.guide"), ctl: btn(t("nav.guide"), "goto-guide", "secondary small") + btn(ico("sparkle", 14) + " " + t("set.tourBtn"), "replay-tour", "secondary small") }),
    ...installRows()
  ]);
  const rem = typeof rmGroup === "function" ? rmGroup() : "";
  return `<div class="set-simple">${look}${clinic}${rem}${priv}${data}${about}</div>`;
};

function progRing(o, linked) {
  const planned = (Number(o.durationWeeks) || 0) * (Number(o.sessionsPerWeek) || 0);
  if (!planned || !linked.length) return "";
  const avg = linked.reduce((a, x) => a + Math.min(1, (x.p.sessions || []).filter(isDone).length / planned), 0) / linked.length, pct = Math.round(avg * 100);
  return `<div class="detail-section prog-ring-wrap"><svg class="prog-ring" viewBox="0 0 44 44" role="img" aria-label="${pct}%"><circle class="prog-ring-bg" cx="22" cy="22" r="18" pathLength="100"/><circle class="prog-ring-fg" cx="22" cy="22" r="18" pathLength="100" style="--pct:${pct}"/></svg><div class="prog-ring-t"><strong>${fmtN(pct)}%</strong><span>${t("v.done")}</span></div></div>`;
}
