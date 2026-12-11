let lookTimer = 0;
function cssColor(v) {
  const p = document.createElement("i");
  p.style.cssText = "position:absolute;width:0;height:0;visibility:hidden;background-color:var(" + v + ")";
  document.body.append(p);
  const c = getComputedStyle(p).backgroundColor;
  p.remove();
  return c;
}
function setTheme(anim) {
  const st = db.settings, r = document.documentElement, th = ["light", "dark", "system"].includes(st.theme) ? st.theme : "light", pal = PALETTES.includes(st.palette) ? st.palette : "terracotta", mo = st.reduceMotion === "on" ? "reduce" : st.reduceMotion === "off" ? "full" : "system";
  if (anim === true && r.dataset.motion !== "reduce") {
    r.classList.add("look-anim");
    clearTimeout(lookTimer);
    lookTimer = setTimeout(() => r.classList.remove("look-anim"), 450);
  }
  r.dataset.theme = th === "system" ? matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light" : th;
  r.dataset.palette = pal;
  r.dataset.motion = mo;
  const bg = cssColor("--bg"), mt = document.querySelector("meta[name=theme-color]");
  if (mt && bg) mt.setAttribute("content", bg);
  try {
    localStorage.setItem("myphizyo.look", JSON.stringify({ theme: th, palette: pal, motion: mo, lang }));
  } catch {
  }
  fillAcctMenu();
}
function applyStatic() {
  const L = LANGS[lang];
  try {
    document.documentElement.dataset.digits = new Intl.NumberFormat(L.loc).resolvedOptions().numberingSystem;
  } catch {
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = L.dir;
  $$("[data-i18n]").forEach((n) => {
    n.textContent = t(n.dataset.i18n);
  });
  const d = document.querySelector("meta[name=description]");
  if (d) d.content = t("meta.desc");
  $("#acctBtn").setAttribute("aria-label", t("am.title"));
  $("#acctBtn").title = t("am.title");
  $("#backBtn").setAttribute("aria-label", t("nav.back"));
  $("#backBtn").title = t("nav.back");
  $("#fab").setAttribute("aria-label", t("nav.quickAdd"));
  $("#fab").title = t("nav.quickAdd");
  $("#fnav").setAttribute("aria-label", t("nav.main"));
  setTheme();
}
async function setLang(l) {
  const n = LANGS[l] ? l : "ar";
  try {
    await loadLang(n);
  } catch {
    toast(t("err.lang"));
    fillAcctMenu();
    return false;
  }
  lang = n;
  db.settings.language = lang;
  try {
    localStorage.setItem("myphizyo.langPicked", "1");
  } catch {
  }
  if (window.phizyoDesktop && window.phizyoDesktop.setLang) window.phizyoDesktop.setLang(lang);
  applyStatic();
  render();
  return true;
}
const chunkFail = () => {
  toast(t("err.chunk"));
  if (typeof checkUpdate === "function") checkUpdate();
  if (typeof staleRecover === "function") staleRecover();
};
const icsGo = (k) => lazy("ics").then(() => icsAction(k)).catch(chunkFail);
const reportGo = (kind, id, pay) => lazy("reports").then(() => openPrint(kind, id, pay)).catch(chunkFail);
document.addEventListener("click", (e) => {
  if (e.target.closest("input[type=file]")) return;
  const sk = e.target.closest("a.skip-link");
  if (sk) {
    e.preventDefault();
    $("#app").focus();
    return;
  }
  if (e.target.closest("a[href]")) return;
  if (modalStack.length && e.target.closest(".is-sheet [data-page],.is-sheet [data-action]")) closeModal(modalStack[modalStack.length - 1]);
  const am = $("#acctMenu");
  if (am && e.target.closest("#acctMenu [data-page],#acctMenu [data-action]") && am.matches(":popover-open")) am.hidePopover();
  if (e.target.closest("#backBtn")) {
    goBack();
    return;
  }
  const lk = e.target.closest("[data-theme-set],[data-palette-set],[data-motion-set]");
  if (lk) {
    const k = lk.dataset.themeSet ? ["theme", lk.dataset.themeSet, "data-theme-set"] : lk.dataset.paletteSet ? ["palette", lk.dataset.paletteSet, "data-palette-set"] : ["reduceMotion", lk.dataset.motionSet, "data-motion-set"];
    db.settings[k[0]] = k[1];
    save();
    setTheme(true);
    render();
    fillAcctMenu();
    const f = $(`[${k[2]}="${k[1]}"]`);
    if (f) f.focus({ preventScroll: true });
    return;
  }
  const n = e.target.closest("[data-page]");
  if (n) {
    goPage(n.dataset.page);
    return;
  }
  const tt = e.target.closest("[data-tr-tab]");
  if (tt) {
    goPage("treatment", tt.dataset.trTab);
    $("#trtab-" + treatTab)?.focus({ preventScroll: true });
    return;
  }
  const av = e.target.closest("[data-ap-view]");
  if (av) {
    calView(av.dataset.apView);
    return;
  }
  const qd = e.target.closest("[data-quick-del]");
  if (qd) {
    swipe.close();
    quickDeletePatient(qd.dataset.quickDel);
    return;
  }
  const a = e.target.closest("[data-action]");
  if (a) {
    const x = a.dataset.action;
    const acts = { "add-patient": () => editPatient(), "add-case": () => editEntity("cases"), "add-program": () => editEntity("programs"), "add-appointment": addAppointment, "add-session": addSession, "add-payment": addPayment, "assign-program": assignProgram, "edit-patient": () => editPatient(selectedId), "delete-patient": () => deletePatient(selectedId), "export": exportData, "import": () => $("#restoreInput")?.click(), "clear-data": clearAll, "enable-notifications": async () => {
      if (!("Notification" in window)) {
        toast(t("notif.unsupported"));
        return;
      }
      const p2 = await Notification.requestPermission();
      db.settings.notifications = p2 === "granted";
      save();
      toast(p2 === "granted" ? t("notif.granted") : t("notif.denied"));
    }, "goto-guide": () => goPage("guide"), "pl-filters": openFilterSheet, "fav-filter": () => {
      favOnly = !favOnly;
      const b = $("#favFilter");
      if (b) {
        b.classList.toggle("fav-on", favOnly);
        b.setAttribute("aria-pressed", favOnly);
      }
      updateResults();
    }, "quick-add": openQuickAdd, "replay-tour": () => openOnboarding(), "goto-patients": () => goPage("patients"), "goto-cases": () => goPage("treatment", "protocols"), "report": () => reportGo("report", selectedId), "wa-remind": () => remindWa(), "install-app": () => installApp(), "check-update": () => checkUpdateNow(), "persist-ask": () => persistAsk(), "show-new": () => showWhatsNew(true), "wa-share": shareWa, "ics-one": () => icsGo("ics-one"), "ics-weekly": () => icsGo("ics-weekly"), "ics-all-one": () => icsGo("ics-all-one"), "ics-all-weekly": () => icsGo("ics-all-weekly"), "pl-reset": plReset, "edit-program": () => editEntity("programs", progId), "delete-program": () => deleteEntity("programs", progId), "link-patient": linkPatient, ...window.APP_ACTS || {} };
    (acts[x] || (() => {
      window.PhizyoExt && window.PhizyoExt.action && window.PhizyoExt.action(x, a);
    }))(a);
    return;
  }
  const pr = e.target.closest("[data-pr]");
  if (pr) {
    const k = pr.dataset.pr;
    if (k === "print") window.print();
    else if (k === "download") downloadReport();
    else closePrint();
    return;
  }
  const rc = e.target.closest("[data-receipt]");
  if (rc) {
    reportGo("receipt", selectedId, rc.dataset.receipt);
    return;
  }
  const cc = e.target.closest("[data-cal]");
  if (cc) {
    calNav(cc.dataset.cal);
    return;
  }
  const cd = e.target.closest("[data-cal-day]");
  if (cd) {
    calPick(cd.dataset.calDay);
    return;
  }
  const sg = e.target.closest("[data-suggest]");
  if (sg) {
    query = sg.dataset.suggest;
    const s = $("#searchInput");
    if (s) {
      s.value = query;
      s.focus();
    }
    updateResults();
    return;
  }
  const ft = e.target.closest("[data-ftab]");
  if (ft) {
    showFormTab(ft.closest(".modal-backdrop"), ft.dataset.ftab);
    return;
  }
  const op = e.target.closest("[data-open-program]");
  if (op) {
    openProgram(op.dataset.openProgram);
    return;
  }
  const ul = e.target.closest("[data-unlink-pp]");
  if (ul) {
    const [pid, aid] = ul.dataset.unlinkPp.split(":");
    unassign(pid, aid);
    return;
  }
  const fav = e.target.closest("[data-fav]");
  if (fav) {
    toggleFav(fav.dataset.fav);
    return;
  }
  const p = e.target.closest("[data-open-patient]");
  if (p) {
    openPatient(p.dataset.openPatient, p);
    return;
  }
  const en = e.target.closest("[data-open-entity]");
  if (en) {
    const [type, id] = en.dataset.openEntity.split(":");
    if (type === "programs") openProgram(id);
    else openProtocol(id);
    return;
  }
  const tab = e.target.closest("[data-detail-tab]");
  if (tab) {
    detailTab = tab.dataset.detailTab;
    render();
    return;
  }
  const ds = e.target.closest("[data-delete-session]");
  if (ds) {
    deleteSession(selectedId, ds.dataset.deleteSession);
    return;
  }
  const dp = e.target.closest("[data-delete-payment]");
  if (dp) {
    deletePayment(selectedId, dp.dataset.deletePayment);
    return;
  }
  const un = e.target.closest("[data-unassign]");
  if (un) {
    unassign(selectedId, un.dataset.unassign);
    return;
  }
});
document.addEventListener("keydown", (e) => {
  if (modalStack.length || e.key !== "Enter" && e.key !== " ") return;
  const el = e.target;
  if (el.matches && el.matches("[role=button][tabindex],tr[data-open-patient]") && el === document.activeElement) {
    e.preventDefault();
    el.click();
  }
});
document.addEventListener("change", (e) => {
  const id = e.target.id;
  if (id === "amLang") {
    setLang(e.target.value).then((ok) => {
      if (ok) {
        save();
        $("#amLang")?.focus();
      }
    });
  }
  if (id === "restoreInput" && e.target.files[0]) {
    restoreFile(e.target.files[0]);
    e.target.value = "";
  }
  if (id === "plSort" || id === "plBal" || id === "plAppt") {
    if (id === "plSort") plSort = e.target.value;
    else if (id === "plBal") plBal = e.target.value;
    else plAppt = e.target.value;
    updateResults();
  }
  if (id === "langSelect") {
    setLang(e.target.value).then((ok) => {
      if (ok) {
        save();
        $("#langSelect")?.focus();
      } else render();
    });
  }
  if (id === "currencySelect") {
    db.settings.currency = e.target.value;
    save();
    render();
    $("#currencySelect")?.focus();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "clinicName") {
    db.settings.clinicName = e.target.value;
    save();
    const cs = $("#clinicState");
    if (cs) cs.textContent = e.target.value.trim() || t("set.notSet");
  }
  if (e.target.id === "defaultFee" || e.target.id === "defaultDuration") {
    const v = e.target.value.trim(), n = Number(v), ok = v !== "" && Number.isFinite(n) && n >= 0 && (e.target.id === "defaultFee" || n > 0 && n <= 1440);
    db.settings[e.target.id] = ok ? n : "";
    save();
    const ds = $("#defaultsState");
    if (ds) ds.textContent = defaultsState();
  }
});
document.addEventListener("keydown", (e) => {
  if (modalStack.length) return;
  const c = e.target.closest && e.target.closest("[data-cal-day]");
  if (!c) return;
  const rtl = LANGS[lang].dir === "rtl", m = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (m == null) return;
  e.preventDefault();
  const d = /* @__PURE__ */ new Date(c.dataset.calDay + "T12:00:00");
  d.setDate(d.getDate() + m);
  const k = dayKey(d.getTime());
  calMonth = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  calDay = k;
  calRefresh(`[data-cal-day="${k}"]`);
});
document.addEventListener("keydown", (e) => {
  if (!printState || modalStack.length) return;
  const r = $("#printRoot");
  if (e.key === "Escape") {
    e.preventDefault();
    closePrint();
    return;
  }
  if (e.key === "Tab") {
    const f = focusables(r);
    if (!f.length) return;
    const a = document.activeElement, fi = f[0], la = f[f.length - 1];
    if (!r.contains(a)) {
      e.preventDefault();
      fi.focus();
    } else if (e.shiftKey && a === fi) {
      e.preventDefault();
      la.focus();
    } else if (!e.shiftKey && a === la) {
      e.preventDefault();
      fi.focus();
    }
  }
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (db.settings.theme === "system") setTheme();
});
/* Flush on pagehide / visibility hidden lives in persist.js (flushOnExit). */
const sheetItems = (list) => `<div class="sheet-list">${list.map(([icon, label, attr]) => `<button type="button" class="sheet-item" ${attr}><span class="set-ico" aria-hidden="true">${ico(icon, 18)}</span><span>${label}</span>${ico("arrow", 16)}</button>`).join("")}</div>`;
const fnavState = { scroll: false, field: false, kbd: false };
function fnavApply() {
  const h = fnavState.field || fnavState.kbd;
  ["#fnav", "#fab"].forEach((q) => {
    const el = $(q);
    if (el) el.classList.toggle("is-hidden", h);
  });
}
const isTextField = (el) => !!el && !!el.matches && el.matches('textarea,[contenteditable=""],[contenteditable="true"],input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=file]):not([type=range]):not([type=color]):not([type=image]):not([type=hidden])');
(function() {
  document.addEventListener("focusin", (e) => {
    fnavState.field = isTextField(e.target);
    fnavApply();
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      fnavState.field = isTextField(document.activeElement);
      fnavApply();
    }, 0);
  });
  const vv = window.visualViewport;
  if (vv) {
    let base = Math.max(window.innerHeight, vv.height), bw = window.innerWidth;
    const chk = () => {
      if (window.innerWidth !== bw) {
        bw = window.innerWidth;
        base = Math.max(window.innerHeight, vv.height);
      }
      base = Math.max(base, window.innerHeight, vv.height);
      fnavState.kbd = vv.scale < 1.05 && base - vv.height > 150;
      fnavApply();
    };
    vv.addEventListener("resize", chk);
    vv.addEventListener("scroll", chk);
  }
})();
const motionReduced = () => {
  const m = document.documentElement.dataset.motion;
  return m === "reduce" || m !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches;
};
function hideSplash() {
  const sp = $("#splash");
  if (!sp) return;
  if (motionReduced()) {
    sp.remove();
    return;
  }
  setTimeout(() => {
    sp.classList.add("out");
    setTimeout(() => sp.remove(), 500);
  }, Math.max(0, 650 - performance.now()));
}
const OB_PAL = { terracotta: "#DE8C73", ocean: "#63B4EE", emerald: "#6DE3B8", violet: "#9D77DF", rose: "#E76A8F", graphite: "#95A5BB" };
const obLogo = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 26h9l5-12 7 21 5-14 3 5h7"/></svg>';
function obHero(s) {
  if (s === "lang") return `<div class="ob-hero ob-h-lang" aria-hidden="true"><span class="obh-ring r1"></span><span class="obh-ring r2"></span><span class="obh-ring r3"></span><div class="obh-logo">${obLogo}</div><span class="obh-chip c1">\u0639</span><span class="obh-chip c2">A</span><span class="obh-chip c3">\u0641</span><span class="obh-chip c4">\u015E</span><span class="obh-chip c5">\u00E9</span><span class="obh-chip c6">\u0627</span></div>`;
  if (s === "look") {
    const cur = PALETTES.includes(db.settings.palette) ? db.settings.palette : "terracotta";
    return `<div class="ob-hero ob-h-look" aria-hidden="true"><div class="obh-orb"><i></i></div>${PALETTES.map((k, i) => `<span class="obh-dot${k === cur ? " cur" : ""}" style="--a:${i * 60}deg;--c:${OB_PAL[k]};--i:${i}"></span>`).join("")}</div>`;
  }
  if (s === "clinic") return `<div class="ob-hero ob-h-clinic" aria-hidden="true"><svg viewBox="0 0 160 120"><ellipse class="obh-sh" cx="80" cy="108" rx="50" ry="5"/><rect class="obh-bld" x="36" y="30" width="88" height="74" rx="16"/><rect class="obh-win" x="50" y="68" width="16" height="14" rx="4"/><rect class="obh-win" x="94" y="68" width="16" height="14" rx="4"/><path class="obh-door" d="M68 104V84a12 12 0 0 1 24 0v20z"/><circle class="obh-badge" cx="80" cy="46" r="15"/><path class="obh-cross" d="M80 38v16M72 46h16"/><path class="obh-pulse" d="M6 114h38l8-16 10 26 9-20 6 10h77"/></svg></div>`;
  return `<div class="ob-hero ob-h-restore" aria-hidden="true"><svg viewBox="0 0 160 120"><rect class="obh-tray" x="26" y="78" width="108" height="30" rx="15"/><g class="obh-doc"><rect x="60" y="10" width="40" height="52" rx="9"/><path d="M69 26h22M69 37h22M69 48h13"/></g><path class="obh-arrow" d="M80 62v22M71 75l9 9 9-9"/><g class="obh-ok"><circle cx="128" cy="34" r="14"/><path d="M121 34l5 5 9-10"/></g><circle class="obh-pip p1" cx="30" cy="44" r="4"/><circle class="obh-pip p2" cx="138" cy="86" r="5"/></svg></div>`;
}
function openOnboarding(done) {
  if ($("#onboard")) return;
  const opener = document.activeElement, replay = !!db.settings.onboarded, root = document.createElement("div"), steps = ["lang", "look", "clinic", "restore"].concat(isStandalone() ? [] : ["install"]), N = steps.length;
  let step = 0, nav = 2;
  root.id = "onboard";
  root.className = "onboard";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "obTitle");
  const commit = () => {
    const c = root.querySelector("#obClinic");
    if (c) {
      db.settings.clinicName = c.value.trim();
      save();
    }
  };
  const body = () => {
    const s = steps[step];
    if (s === "lang") return `${obHero("lang")}<div class="eyebrow">${t("ob.welcome")}</div><h2 class="ob-title" id="obTitle" tabindex="-1">${t("ob.langT")}</h2><p class="ob-sub">${t("ob.langS")}</p><div class="ob-opts" role="radiogroup" aria-labelledby="obTitle">${Object.entries(LANGS).filter(([k, v]) => !(window.phizyoDesktop && v.part)).map(([k, v]) => `<button type="button" class="ob-opt" role="radio" aria-checked="${lang === k}" tabindex="${lang === k ? 0 : -1}" data-ob-lang="${k}" lang="${k}" dir="${v.dir}"><span>${v.name}</span>${lang === k ? ico("check", 20) : ""}</button>`).join("")}</div>`;
    if (s === "look") {
      const st = db.settings, pal = PALETTES.includes(st.palette) ? st.palette : "terracotta";
      return `${obHero("look")}<h2 class="ob-title" id="obTitle" tabindex="-1">${t("ob.lookT")}</h2><p class="ob-sub">${t("ob.lookS")}</p><div class="ob-look"><div class="ob-lbl">${t("set.theme")}</div>${segHTML("data-ob-theme", st.theme, themeOpts(), t("set.theme"))}<div class="ob-lbl">${t("set.palette")}</div>${swatchesHTML("data-ob-pal", pal)}</div><div class="ob-preview" aria-hidden="true"><div class="skel-row"><span class="skel skel-av"></span><div class="skel-col"><span class="skel skel-line w60"></span><span class="skel skel-line w40"></span></div><span class="tag">${t("pal." + pal)}</span></div><div class="progress"><span style="width:62%"></span></div></div>`;
    }
    if (s === "clinic") return `${obHero("clinic")}<h2 class="ob-title" id="obTitle" tabindex="-1">${t("ob.clinicT")}</h2><p class="ob-sub">${t("ob.clinicS")}</p><div class="field ob-field"><label class="sr-only" for="obClinic">${t("set.clinicName")}</label><span class="ob-field-ic" aria-hidden="true">${ico("building", 18)}</span><input id="obClinic" type="text" maxlength="80" autocomplete="organization" value="${esc(db.settings.clinicName || "")}"></div>`;
    if (s === "install") return `<h2 class="ob-title" id="obTitle" tabindex="-1">${t("ob.installT")}</h2><p class="ob-sub">${t("ob.installS")}</p>${htHTML("ios", { inline: true, auto: true })}${window.__bip ? `<button type="button" class="btn" data-action="install-app">${ico("download", 15)} ${t("pwa.install")}</button>` : ""}`;
    return `${obHero("restore")}<h2 class="ob-title" id="obTitle" tabindex="-1">${t("ob.restoreT")}</h2><p class="ob-sub">${t("ob.restoreS")}</p><div class="ob-restore"><button type="button" class="btn secondary" data-ob="restore">${ico("upload", 15)} ${t("ob.restoreBtn")}</button><input type="file" id="obRestore" accept=".json,application/json" hidden><p class="muted" style="font-size:12px;margin:0">${t("ob.restoreNote")}</p></div><div class="ob-help"><button type="button" class="btn secondary" data-action="howto-restore">${ico("upload", 15)} ${t("ob.howRestore")}</button><button type="button" class="btn secondary" data-action="howto-backup">${ico("download", 15)} ${t("ob.howBackup")}</button></div>`;
  };
  function draw(focusSel) {
    const last = step === N - 1;
    root.innerHTML = `<div class="ob-card" data-step="${steps[step]}" data-nav="${nav}"><div class="ob-top"><div class="ob-brand"><div class="brand-logo" aria-hidden="true">${obLogo}</div><span>My Phizyo</span></div><span class="ob-step-n">${t("ob.step", { n: step + 1, total: N })}</span></div><div class="ob-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="${step + 1}" aria-label="${esc(t("ob.step", { n: step + 1, total: N }))}">${Array.from({ length: N }, (_, i) => `<span class="ob-seg${i < step ? " done" : ""}${i === step ? " cur" : ""}"></span>`).join("")}</div><div class="ob-body">${body()}</div><div class="ob-foot">${step > 0 ? `<button type="button" class="ob-back" data-ob="back" aria-label="${esc(t("ob.back"))}">${ico("chevr", 20)}</button>` : ""}<div class="ob-foot-end">${last ? "" : `<button type="button" class="ob-skip" data-ob="skip">${t("ob.skip")}</button>`}<button type="button" class="btn ob-next" data-ob="${last ? "finish" : "next"}"><span>${last ? t("ob.start") : t("ob.next")}</span>${ico("chevr", 18)}</button></div></div></div>`;
    nav = 0;
    htBoot(root);
    const f = focusSel && root.querySelector(focusSel) || root.querySelector("#obTitle");
    if (f) f.focus({ preventScroll: true });
  }
  function finish(restored) {
    if (!restored) commit();
    db.settings.onboarded = true;
    save();
    root.remove();
    syncInert();
    render();
    const back = opener && opener.isConnected && opener !== document.body ? opener : $("#app");
    if (back && back.focus) back.focus({ preventScroll: true });
    if (typeof done === "function") done();
  }
  const look = (k, v, sel) => {
    db.settings[k] = v;
    save();
    setTheme(true);
    draw(sel);
  };
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ob]");
    if (b) {
      const k = b.dataset.ob;
      if (k === "next") {
        commit();
        step = Math.min(N - 1, step + 1);
        nav = 1;
        draw();
      } else if (k === "back") {
        commit();
        step = Math.max(0, step - 1);
        nav = -1;
        draw();
      } else if (k === "skip") {
        const ix = steps.indexOf("install");
        if (ix > step) {
          commit();
          step = ix;
          nav = 1;
          draw();
        } else finish();
      } else if (k === "finish") finish();
      else if (k === "restore") root.querySelector("#obRestore").click();
      return;
    }
    const l = e.target.closest("[data-ob-lang]");
    if (l) {
      setLang(l.dataset.obLang).then(() => {
        save();
        draw(`[data-ob-lang="${l.dataset.obLang}"]`);
      });
      return;
    }
    const th = e.target.closest("[data-ob-theme]");
    if (th) {
      look("theme", th.dataset.obTheme, `[data-ob-theme="${th.dataset.obTheme}"]`);
      return;
    }
    const pl = e.target.closest("[data-ob-pal]");
    if (pl) {
      look("palette", pl.dataset.obPal, `[data-ob-pal="${pl.dataset.obPal}"]`);
    }
  });
  root.addEventListener("change", (e) => {
    if (e.target.id === "obRestore" && e.target.files[0]) {
      const file = e.target.files[0];
      e.target.value = "";
      restoreFile(file, () => {
        db.settings.onboarded = true;
        const ix = steps.indexOf("install");
        if (ix > step) {
          save();
          step = ix;
          nav = 1;
          draw();
        } else finish(true);
      });
    }
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "obClinic") {
      e.preventDefault();
      root.querySelector('[data-ob="next"]').click();
      return;
    }
    if (e.key === "Escape" && replay && !modalStack.length) {
      e.preventDefault();
      finish();
      return;
    }
    if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key) && e.target.matches && e.target.matches("[role=radio]")) {
      e.preventDefault();
      const all = [...root.querySelectorAll("[role=radio]")], i = all.indexOf(e.target), fw = e.key === "ArrowDown" || e.key === (LANGS[lang].dir === "rtl" ? "ArrowLeft" : "ArrowRight"), n = all[(i + (fw ? 1 : all.length - 1)) % all.length];
      n.click();
      return;
    }
    if (e.key === "Tab" && !modalStack.length) {
      const fs = focusables(root);
      if (!fs.length) return;
      const a = document.activeElement, fi = fs[0], la = fs[fs.length - 1];
      if (!root.contains(a)) {
        e.preventDefault();
        fi.focus();
      } else if (e.shiftKey && a === fi) {
        e.preventDefault();
        la.focus();
      } else if (!e.shiftKey && a === la) {
        e.preventDefault();
        fi.focus();
      }
    }
  });
  document.body.append(root);
  syncInert();
  draw();
}
(function() {
  const m = $("#acctMenu");
  if (!m) return;
  let tok = null;
  m.addEventListener("beforetoggle", (e) => {
    if (e.newState === "open") fillAcctMenu();
  });
  m.addEventListener("toggle", (e) => {
    const b = $("#acctBtn");
    if (e.newState === "open") {
      b.setAttribute("aria-expanded", "true");
      if (!tok) tok = ovOpen(() => {
        tok = null;
        if (m.matches(":popover-open")) m.hidePopover();
      });
    } else {
      b.setAttribute("aria-expanded", "false");
      if (tok) {
        const k = tok;
        tok = null;
        ovClose(k);
      }
    }
  });
})();
