function srchActs() {
  const go = (p, tab) => () => goPage(p, tab);
  return [
    { id: "add-patient", icon: "useradd", label: t("home.qPatient"), fn: () => editPatient(), g: "new" },
    { id: "add-appt", icon: "caldots", label: t("sched.new"), fn: () => addAppointment(), g: "new" },
    { id: "add-case", icon: "folder", label: t("home.qCase"), fn: () => editEntity("cases"), g: "new" },
    { id: "add-prog", icon: "clipboard", label: t("home.qProgram"), fn: () => editEntity("programs"), g: "new" },
    { id: "fav", icon: "star", label: t("nav.favorites"), fn: go("favorites"), g: "go" },
    { id: "settings", icon: "settings", label: t("nav.settings"), fn: go("settings"), g: "go" },
    { id: "home", icon: "home", label: t("nav.home"), fn: go("home") },
    { id: "patients", icon: "patients", label: t("nav.patients"), fn: go("patients") },
    { id: "schedule", icon: "caldots", label: t("nav.appts"), fn: go("schedule") },
    { id: "cases", icon: "clipboard", label: t("nav.protocols"), fn: go("treatment", "protocols") },
    { id: "programs", icon: "calcheck", label: t("nav.programs"), fn: go("treatment", "programs") },
    { id: "files", icon: "folder", label: t("m.files"), fn: go("files") },
    { id: "guide", icon: "guide", label: t("nav.guide"), fn: go("guide") },
    { id: "export", icon: "download", label: t("set.export"), fn: () => exportData() },
    { id: "theme", icon: "sun", label: t("cmd.theme"), fn: () => {
      db.settings.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      save();
      setTheme(true);
      render();
    } }
  ];
}
function srchHL(text, toks) {
  const s = String(text ?? "");
  if (!toks.length) return esc(s);
  let nm = "";
  const map = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = /\s/.test(c) ? " " : norm(c);
    for (let k = 0; k < n.length; k++) {
      nm += n[k];
      map.push(i);
    }
  }
  const rg = [];
  toks.forEach((tk) => {
    if (!tk) return;
    let from = 0, at;
    while ((at = nm.indexOf(tk, from)) >= 0) {
      rg.push([map[at], map[at + tk.length - 1] + 1]);
      from = at + tk.length;
    }
  });
  if (!rg.length) return esc(s);
  rg.sort((a, b) => a[0] - b[0]);
  const mg = [];
  rg.forEach((r) => {
    const l = mg[mg.length - 1];
    if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]);
    else mg.push([...r]);
  });
  let out = "", p = 0;
  mg.forEach(([a, b]) => {
    out += esc(s.slice(p, a)) + '<mark class="srch-hl">' + esc(s.slice(a, b)) + "</mark>";
    p = b;
  });
  return out + esc(s.slice(p));
}
function openPalette() {
  if (document.getElementById("srchRoot")) return;
  const root = document.createElement("div");
  root.id = "srchRoot";
  root.className = "srch-root";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", t("srch.title"));
  const opener = document.activeElement;
  const FL = [["all", "srch.fAll"], ["patients", "nav.patients"], ["cases", "nav.protocols"], ["programs", "nav.programs"], ["acts", "srch.fActs"]];
  root.innerHTML = `<div class="srch-head"><button type="button" class="srch-back" data-srch="close" aria-label="${esc(t("nav.back"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button><div class="srch-field">${ico("search", 20)}<input id="srchInput" type="search" role="combobox" aria-expanded="true" aria-controls="srchBody" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="${esc(t("srch.ph"))}" aria-label="${esc(t("srch.title"))}"><button type="button" class="srch-clear" data-srch="clear" hidden aria-label="${esc(t("srch.clear"))}">${ico("close", 14)}</button></div></div><div class="srch-filters" role="tablist" aria-label="${esc(t("srch.filter"))}">${FL.map(([k, l], i) => `<button type="button" role="tab" class="srch-chip" data-flt="${k}" aria-selected="${i === 0}">${t(l)}</button>`).join("")}</div><div class="srch-body" id="srchBody" role="listbox" aria-label="${esc(t("srch.title"))}"><div class="srch-inner" id="srchInner"></div></div>`;
  document.body.append(root);
  $(".shell").inert = true;
  const input = root.querySelector("#srchInput"), inner = root.querySelector("#srchInner"), body = root.querySelector("#srchBody"), clr = root.querySelector(".srch-clear");
  let flt = "all", items = [], cur = -1, tok = null, closed = false, tm = 0;
  const saveRecent = (q) => {
    q = q.trim();
    if (q.length < 2) return;
    const r = (db.settings.recentSearches || []).filter((x) => norm(x) !== norm(q));
    r.unshift(q);
    db.settings.recentSearches = r.slice(0, 6);
    save();
  };
  const close = (fromPop) => {
    if (closed) return;
    closed = true;
    clearTimeout(tm);
    root.remove();
    $(".shell").inert = modalStack.length > 0 || !!$("#onboard") || !!printState;
    if (tok) {
      const k = tok;
      tok = null;
      if (!fromPop) ovClose(k);
    }
    if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
  };
  tok = ovOpen(() => {
    tok = null;
    close(true);
  });
  const row = (x) => {
    const i = items.length;
    items.push(x);
    const lead = x.av ? `<span class="srch-av" style="--pc:${x.av}" aria-hidden="true">${esc(initials(x.label))}</span>` : `<span class="srch-ico" aria-hidden="true">${ico(x.icon, 20)}</span>`;
    return `<div class="srch-row" role="option" id="sro${i}" data-ri="${i}" aria-selected="false" tabindex="-1">${lead}<span class="srch-main"><span class="srch-t">${x.labelHTML || esc(x.label)}</span>${x.sub ? `<span class="srch-s">${x.subHTML || esc(x.sub)}</span>` : ""}</span>${x.pill ? `<span class="srch-pill">${esc(x.pill)}</span>` : ""}${x.star ? `<span class="srch-star" aria-hidden="true">${ico("star", 16)}</span>` : ""}</div>`;
  };
  const sec = (title, n) => `<div class="srch-sec"><span>${esc(title)}</span>${n != null ? `<span class="srch-n">${fmtN(n)}</span>` : ""}</div>`;
  const patItem = (p, toks) => ({ kind: "patient", label: p.name || "", labelHTML: srchHL(p.name || "", toks), sub: [p.diagnosis, p.phone].filter(Boolean).join(" \xB7 "), subHTML: srchHL([p.diagnosis, p.phone].filter(Boolean).join(" \xB7 "), toks), av: `hsl(${ptHue(p)} 62% 46%)`, pill: whenOf(p), fn: () => openPatient(p.id) });
  const caseItem = (o, toks) => {
    const sub = [o.category, o.regions, o.mode].filter(Boolean).join(" \xB7 ");
    return { kind: "case", label: o.title || t("untitled"), labelHTML: srchHL(o.title || t("untitled"), toks), sub, subHTML: srchHL(sub, toks), icon: "clipboard", star: db.favorites.includes(o.id), fn: () => openProtocol(o.id) };
  };
  const progItem = (o, toks) => {
    const sub = [o.diagnosis, o.audience].filter(Boolean).join(" \xB7 ");
    return { kind: "program", label: o.title || t("untitled"), labelHTML: srchHL(o.title || t("untitled"), toks), sub, subHTML: srchHL(sub, toks), icon: "calcheck", fn: () => openProgram(o.id) };
  };
  const actItem = (a, toks) => ({ kind: "act", label: a.label, labelHTML: srchHL(a.label, toks), icon: a.icon, fn: a.fn });
  const nextPatients = (n) => [...db.patients].filter((p) => nextTime(p) !== Infinity).sort((a, b) => nextTime(a) - nextTime(b)).slice(0, n);
  function draw() {
    items = [];
    const q = input.value.trim(), toks = norm(q).split(" ").filter(Boolean), ptoks = ptext(q).split(" ").filter(Boolean);
    clr.hidden = !q;
    let html = "";
    const want = (k) => flt === "all" || flt === k;
    if (!toks.length) {
      if (flt === "all") {
        const rec = db.settings.recentSearches || [];
        if (rec.length) html += `<div class="srch-sec"><span>${t("srch.recent")}</span><button type="button" class="srch-link" data-srch="clr-recent">${t("srch.clearRecent")}</button></div><div class="srch-recent">${rec.map((r, i) => `<button type="button" class="srch-rchip" data-recent="${i}">${ico("clock", 14)}<span>${esc(r)}</span></button>`).join("")}</div>`;
        const A = srchActs().filter((a) => a.g);
        html += sec(t("srch.quick")) + `<div class="srch-tiles">${A.map((a) => {
          const i = items.length;
          items.push({ kind: "act", label: a.label, fn: a.fn });
          return `<button type="button" class="srch-tile" role="option" id="sro${i}" data-ri="${i}" aria-selected="false"><span class="srch-ico" aria-hidden="true">${ico(a.icon, 20)}</span><span>${esc(a.label)}</span></button>`;
        }).join("")}</div>`;
        const np = nextPatients(4);
        if (np.length) html += sec(t("srch.upcoming")) + np.map((p) => row(patItem(p, []))).join("");
      } else if (flt === "patients") {
        const l = [...db.patients].sort((a, b) => {
          const x = nextTime(a), y = nextTime(b);
          return x === y ? String(a.name).localeCompare(String(b.name), loc()) : x - y;
        }).slice(0, 40);
        html += l.length ? sec(t("nav.patients"), db.patients.length) + l.map((p) => row(patItem(p, []))).join("") : "";
      } else if (flt === "cases") {
        const l = [...db.cases].sort((a, b) => (db.favorites.includes(b.id) ? 1 : 0) - (db.favorites.includes(a.id) ? 1 : 0)).slice(0, 40);
        html += l.length ? sec(t("nav.protocols"), db.cases.length) + l.map((o) => row(caseItem(o, []))).join("") : "";
      } else if (flt === "programs") {
        const l = db.programs.slice(0, 40);
        html += l.length ? sec(t("nav.programs"), db.programs.length) + l.map((o) => row(progItem(o, []))).join("") : "";
      } else {
        html += sec(t("srch.fActs")) + srchActs().map((a) => row(actItem(a, []))).join("");
      }
      if (!items.length) html = `<div class="srch-empty">${ico("search", 28)}<strong>${t("srch.nothingYet")}</strong><p>${t("srch.nothingSub")}</p></div>`;
    } else {
      if (want("patients")) {
        const l = db.patients.filter((p) => {
          const h = hay("patients", p);
          return toks.every((k) => h.includes(k));
        }).map((p) => {
          const n = norm(p.name || "");
          return { p, s: n.startsWith(toks[0]) ? 3 : n.includes(" " + toks[0]) ? 2 : 1 };
        }).sort((a, b) => b.s - a.s || String(a.p.name).localeCompare(String(b.p.name), loc())).slice(0, 12).map((x) => x.p);
        if (l.length) html += sec(t("nav.patients"), l.length) + l.map((p) => row(patItem(p, toks))).join("");
      }
      if (want("cases")) {
        const l = db.cases.map((o, i) => ({ o, i, s: scoreProtocol(o, ptoks) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 10).map((x) => x.o);
        if (l.length) html += sec(t("nav.protocols"), l.length) + l.map((o) => row(caseItem(o, toks))).join("");
      }
      if (want("programs")) {
        const l = db.programs.filter((o) => {
          const h = hay("programs", o);
          return toks.every((k) => h.includes(k));
        }).slice(0, 8);
        if (l.length) html += sec(t("nav.programs"), l.length) + l.map((o) => row(progItem(o, toks))).join("");
      }
      if (want("acts")) {
        const l = srchActs().filter((a) => {
          const h = norm(a.label);
          return toks.every((k) => h.includes(k));
        }).slice(0, 8);
        if (l.length) html += sec(t("srch.fActs"), l.length) + l.map((a) => row(actItem(a, toks))).join("");
      }
      if (!items.length) {
        const sug = flt === "all" || flt === "cases" ? suggestTitle() : null;
        const mk = [];
        if (flt === "all" || flt === "patients") {
          const i = items.length;
          items.push({ kind: "act", label: t("srch.addPatientNamed", { q }), fn: () => {
            editPatient();
            const n = document.querySelector(".modal [name=name]");
            if (n) {
              n.value = q;
              n.dispatchEvent(new Event("input", { bubbles: true }));
            }
          } });
          mk.push(`<button type="button" class="srch-tile" role="option" id="sro${i}" data-ri="${i}" aria-selected="false"><span class="srch-ico" aria-hidden="true">${ico("useradd", 20)}</span><span>${esc(t("srch.addPatientNamed", { q }))}</span></button>`);
        }
        html = `<div class="srch-empty">${ico("search", 28)}<strong>${esc(t("srch.noneFor", { q }))}</strong><p>${t("tryOther")}</p>${sug ? `<button type="button" class="srch-did" data-did="${esc(sug.title)}">${t("srch.didYouMean")} <b>${esc(sug.title)}</b></button>` : ""}</div>${mk.length ? `<div class="srch-tiles one">${mk.join("")}</div>` : ""}`;
      }
    }
    inner.innerHTML = html;
    if (cur >= items.length) cur = items.length - 1;
    mark();
    const live = document.getElementById("announcer");
    if (live && toks.length) live.textContent = tn("records", items.length);
  }
  function mark() {
    root.querySelectorAll("[data-ri]").forEach((n) => {
      const on = Number(n.dataset.ri) === cur;
      n.classList.toggle("is-cur", on);
      n.setAttribute("aria-selected", String(on));
    });
    if (cur >= 0) {
      input.setAttribute("aria-activedescendant", "sro" + cur);
      const n = root.querySelector(`[data-ri="${cur}"]`);
      if (n && n.scrollIntoView) n.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }
  function choose(i) {
    const x = items[i];
    if (!x) return;
    saveRecent(input.value);
    close();
    setTimeout(() => x.fn(), 0);
  }
  input.addEventListener("input", () => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      cur = -1;
      draw();
    }, 120);
    clr.hidden = !input.value;
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!items.length) return;
      cur = e.key === "ArrowDown" ? (cur + 1) % items.length : cur <= 0 ? items.length - 1 : cur - 1;
      mark();
    } else if (e.key === "Enter") {
      e.preventDefault();
      clearTimeout(tm);
      draw();
      if (cur >= 0) choose(cur);
      else if (items.length && input.value.trim()) choose(0);
    }
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === "Tab") {
      const f = focusables(root);
      if (!f.length) return;
      const a = document.activeElement, fi = f[0], la = f[f.length - 1];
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
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-ri]")) {
      e.preventDefault();
      choose(Number(e.target.dataset.ri));
    }
  });
  root.addEventListener("click", (e) => {
    const s = e.target.closest("[data-srch]");
    if (s) {
      const k = s.dataset.srch;
      if (k === "close") close();
      else if (k === "clear") {
        input.value = "";
        cur = -1;
        draw();
        input.focus();
      } else if (k === "clr-recent") {
        db.settings.recentSearches = [];
        save();
        draw();
      }
      return;
    }
    const f = e.target.closest("[data-flt]");
    if (f) {
      flt = f.dataset.flt;
      root.querySelectorAll("[data-flt]").forEach((b) => b.setAttribute("aria-selected", String(b === f)));
      cur = -1;
      draw();
      return;
    }
    const r = e.target.closest("[data-recent]");
    if (r) {
      input.value = (db.settings.recentSearches || [])[Number(r.dataset.recent)] || "";
      cur = -1;
      draw();
      input.focus();
      return;
    }
    const d = e.target.closest("[data-did]");
    if (d) {
      input.value = d.dataset.did;
      cur = -1;
      draw();
      input.focus();
      return;
    }
    const o = e.target.closest("[data-ri]");
    if (o) choose(Number(o.dataset.ri));
  });
  body.addEventListener("pointermove", (e) => {
    const o = e.target.closest("[data-ri]");
    if (o && e.pointerType === "mouse" && Number(o.dataset.ri) !== cur) {
      cur = Number(o.dataset.ri);
      mark();
    }
  });
  let ty = 0;
  body.addEventListener("touchstart", (e) => {
    ty = e.touches[0].clientY;
  }, { passive: true });
  body.addEventListener("touchmove", (e) => {
    if (Math.abs(e.touches[0].clientY - ty) > 24 && document.activeElement === input) input.blur();
  }, { passive: true });
  draw();
  input.focus({ preventScroll: true });
}
