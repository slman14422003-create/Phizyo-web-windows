const CF_IDS = { goal: ["pain", "swell", "rom", "str", "bal", "func", "adh"], aud: ["adult", "child", "elder", "ath", "post", "preg"], reg: ["neck", "shoulder", "elbow", "wrist", "upback", "lowback", "hip", "knee", "ankle", "full"], stage: ["acute", "sub", "chronic", "post", "prev"], meth: ["ex", "manual", "estim", "us", "laser", "heat", "cold", "trac", "tape", "hydro", "edu"], eq: ["band", "wt", "ball", "bike", "mat", "bars", "pack"], crit: ["pain", "rom", "str", "adl", "sport", "re"], contra: ["tumor", "ref", "fever", "dvt", "preg", "pace", "wound"], home: ["str", "cold", "warm", "lift", "post", "walk"], cat: ["msk", "neuro", "sport", "spine", "post", "child", "elder", "temp", "chronic", "other"], sev: ["mild", "mod", "sev"], sym: ["pain", "swell", "stiff", "weak", "limit", "spasm", "instab", "numb"], exam: ["vas", "rom", "mmt", "spec", "func", "gait", "girth", "post"] };
const CF_TPL = { tplph: ["cf.tpl.ph1", "cf.tpl.ph2", "cf.tpl.ph3", "cf.tpl.ph4"], tplex: ["cf.tpl.ex1", "cf.tpl.ex2", "cf.tpl.ex3", "cf.tpl.ex4"] };
const CF_MEAS = ["VAS", "ROM", "MMT", "Oswestry", "DASH", "Berg", "TUG", "6MWT"];
const CF_DUR = [15, 20, 30, 45, 60];
const CF_SPEC = {
  prog: { title: "cf.title.prog", banner: "cf.banner.prog", icon: "calendar", save: "cf.save.prog", secs: [
    { t: "cf.s.about", i: "info", f: [{ k: "title", l: "cf.f.ptitle", type: "text", req: 1 }, { k: "diagnosis", l: "cf.f.diagnosis", type: "text" }, { k: "goals", l: "cf.f.goals", type: "area", chips: "goal" }] },
    { t: "cf.s.audience", i: "patients", f: [{ k: "audience", l: "cf.f.audience", type: "multi", chips: "aud" }, { k: "regions", l: "cf.f.region", type: "multi", chips: "reg" }, { k: "stage", l: "cf.f.stage", type: "single", chips: "stage" }] },
    { t: "cf.s.schedule", i: "calendar", f: [{ k: "durationWeeks", l: "cf.f.weeks", type: "step", unit: "cf.u.week", min: 1, max: 104, def: 8 }, { k: "sessionsPerWeek", l: "cf.f.perweek", type: "step", unit: "cf.u.sessionWeek", min: 1, max: 14, def: 3 }, { k: "sessionDuration", l: "cf.f.sdur", type: "single", chips: "dur" }, { k: "modalities", l: "cf.f.methods", type: "multi", chips: "meth" }] },
    { t: "cf.s.phases", i: "activity", f: [{ k: "phases", l: "cf.f.phases", type: "area", chips: "tplph", tpl: 1, ph: "cf.ph.phases" }, { k: "exercises", l: "cf.f.exercises", type: "area", chips: "tplex", tpl: 1, rep: 1 }, { k: "equipment", l: "cf.f.equipment", type: "area", chips: "eq" }, { k: "sessionsPlan", l: "cf.f.splan", type: "area" }] },
    { t: "cf.s.measure", i: "pulse", f: [{ k: "outcomes", l: "cf.f.measures", type: "multi", chips: "meas" }, { k: "progression", l: "cf.f.criteria", type: "area", chips: "crit" }, { k: "followUp", l: "cf.f.followup", type: "area" }] },
    { t: "cf.s.safety", i: "shield", f: [{ k: "precautions", l: "cf.f.contra", type: "area", chips: "contra" }, { k: "homeProgram", l: "cf.f.homeTips", type: "area", chips: "home" }, { k: "notes", l: "cf.f.notes", type: "area" }] }
  ] },
  case: { title: "cf.title.case", banner: "cf.banner.case", icon: "clipboard", save: "cf.save.case", secs: [
    { t: "cf.s.basic", i: "edit", f: [{ k: "keywords", l: "cf.f.keywords", type: "text", ph: "cf.ph.keywords" }, { k: "title", l: "cf.f.ctitle", type: "text" }, { k: "explanation", l: "cf.f.explain", type: "area", ph: "cf.ph.explain", req: 1 }] },
    { t: "cf.s.class", i: "filter", f: [{ k: "category", l: "cf.f.category", type: "multi", chips: "cat" }, { k: "regions", l: "cf.f.region", type: "multi", chips: "reg" }, { k: "stage", l: "cf.f.stage", type: "single", chips: "stage" }, { k: "severity", l: "cf.f.severity", type: "single", chips: "sev" }] },
    { t: "cf.s.exam", i: "clipboard", f: [{ k: "symptoms", l: "cf.f.symptoms", type: "area", chips: "sym" }, { k: "assessment", l: "cf.f.exam", type: "area", chips: "exam" }] },
    { t: "cf.s.plan", i: "pulse", f: [{ k: "goals", l: "cf.f.goals", type: "area", chips: "goal" }, { k: "modalities", l: "cf.f.methods", type: "multi", chips: "meth" }, { k: "dosage", l: "cf.f.dosage", type: "area", ph: "cf.ph.dosage" }] },
    { t: "cf.s.dose", i: "clock", f: [{ k: "sessionsPerWeek", l: "cf.f.perweek", type: "step", unit: "cf.u.sessionWeek", min: 1, max: 14, def: 3 }, { k: "totalSessions", l: "cf.f.total", type: "step", unit: "cf.u.session", min: 1, max: 200, def: 12 }, { k: "duration", l: "cf.f.sdur", type: "single", chips: "dur" }, { k: "sessionsPlan", l: "cf.f.splan", type: "area" }] },
    { t: "cf.s.home", i: "home", f: [{ k: "homeExercises", l: "cf.f.homeTips", type: "area", chips: "home" }, { k: "progression", l: "cf.f.criteria", type: "area", chips: "crit" }, { k: "tip", l: "cf.f.tip", type: "area" }] },
    { t: "cf.s.contra", i: "shield", f: [{ k: "precautions", l: "cf.f.contra", type: "area", chips: "contra" }] }
  ] }
};
const cfEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cfVals = (k) => [.../* @__PURE__ */ new Set([t(k), ...Object.values(I18N).map((d) => d && d[k]).filter(Boolean)])];
function cfItems(g) {
  if (g === "dur") return CF_DUR.map((n) => ({ v: t("cf.min", { n }), vars: [...new Set(["cf.min"].flatMap(cfVals).map((s) => s.replace("{n}", n)))] }));
  if (g === "meas") return CF_MEAS.map((s) => ({ v: s, vars: [s] }));
  if (CF_TPL[g]) return CF_TPL[g].map((k) => ({ v: t(k), vars: cfVals(k) }));
  return CF_IDS[g].map((i) => {
    const k = "cf.c." + g + "." + i;
    return { v: t(k), vars: cfVals(k) };
  });
}
const cfTok = (v) => String(v || "").split(/[،,\n]/).map((s) => s.trim()).filter(Boolean);
const cfHas = (v, vars) => {
  const tk = cfTok(v).map((s) => s.toLowerCase());
  return vars.some((x) => tk.includes(x.trim().toLowerCase()));
};
function cfDel(v, vars) {
  let o = String(v || "");
  vars.forEach((x) => {
    o = o.replace(new RegExp("(^|[\u060C,\\n])\\s*" + cfEsc(x.trim()) + "\\s*(?=[\u060C,\\n]|$)", "gi"), "$1");
  });
  return o.replace(/([،,])(\s*[،,])+/g, "$1").replace(/^[\s،,]+|[\s،,]+$/g, "");
}
const cfAdd = (v, s) => {
  const b = String(v || "").replace(/[\s،,]+$/, "");
  return b ? b + "\u060C " + s : s;
};
function cfChipHTML(f) {
  const tpl = !!f.tpl;
  return `<div class="cf-chips" role="group" aria-label="${esc(t(f.l))}" data-cf-chips="${f.k}" data-mode="${f.type === "single" ? "single" : tpl ? f.rep ? "rep" : "tpl" : "list"}">${cfItems(f.chips).map((it, i) => `<button type="button" class="cf-chip" aria-pressed="false" style="--ci:${i}" data-v="${esc(it.v)}" data-vars="${esc(JSON.stringify(it.vars))}">${esc(it.v.trim())}</button>`).join("")}</div>`;
}
const cfPlus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const cfMinus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>';
function cfFieldHTML(f, val) {
  const id = "f_" + f.k, lab = t(f.l), req = f.req ? '<span class="req" aria-hidden="true">*</span>' : "", v = val ?? "";
  const err = `<div class="field-error" id="${id}_e" role="alert" hidden></div>`;
  if (f.type === "step") {
    return `<div class="cf-f cf-fs" data-cf-field="${f.k}"><label id="${id}_l">${lab}</label><div class="cf-step" role="group" aria-labelledby="${id}_l" data-cf-step="${f.k}" data-min="${f.min}" data-max="${f.max}" data-def="${f.def}"><span class="cf-su">${t(f.unit)}</span><button type="button" class="cf-sb" data-d="1" aria-label="${t("cf.inc")}">${cfPlus}</button><output class="cf-sv" for="${id}">${v === "" || v == null ? "\u2014" : esc(v)}</output><button type="button" class="cf-sb" data-d="-1" aria-label="${t("cf.dec")}">${cfMinus}</button><input type="hidden" id="${id}" name="${f.k}" value="${esc(v)}"></div></div>`;
  }
  if (f.type === "multi" || f.type === "single") {
    return `<div class="cf-f" data-cf-field="${f.k}"><label id="${id}_l">${lab}</label><input type="hidden" id="${id}" name="${f.k}" value="${esc(v)}">${cfChipHTML(f)}</div>`;
  }
  const ph = esc(t(f.ph || "cf.hint"));
  const ctl = f.type === "area" ? `<textarea id="${id}" name="${f.k}" rows="3" placeholder="${ph}" ${f.req ? 'aria-required="true"' : ""}>${esc(v)}</textarea>` : `<input id="${id}" name="${f.k}" type="text" placeholder="${ph}" value="${esc(v)}" ${f.req ? 'aria-required="true"' : ""}>`;
  return `<div class="cf-f" data-cf-field="${f.k}"><label for="${id}">${lab}${req}</label>${ctl}${err}${f.chips ? cfChipHTML(f) : ""}</div>`;
}
function cfFormHTML(spec, vals) {
  return `<form class="cf-form cf-enter" novalidate><div class="cf-prog" role="progressbar" aria-label="${esc(t("cf.progress"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><div class="cf-banner"><span class="cf-bi">${ico(spec.icon, 22)}</span><p>${t(spec.banner)}</p></div><div class="cf-draft" hidden><span>${t("cf.draft.restored")}</span><button type="button" data-cf-clear>${t("cf.draft.clear")}</button></div>${spec.secs.map((s, i) => `<section class="cf-sec" style="--i:${i}"><h3 class="cf-sh"><span class="cf-si">${ico(s.i, 16)}</span>${t(s.t)}</h3><div class="cf-card">${s.f.map((f) => cfFieldHTML(f, vals[f.k])).join("")}</div></section>`).join("")}</form>`;
}
function cfVars(b) {
  try {
    const v = JSON.parse(b.dataset.vars);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function cfSyncChips(root, name) {
  const box = root.querySelector(`[data-cf-chips="${name}"]`);
  if (!box) return;
  const c = root.querySelector(`[name="${name}"]`), v = c ? c.value : "", mode = box.dataset.mode;
  box.querySelectorAll(".cf-chip").forEach((b) => {
    const vars = cfVars(b);
    let on;
    if (mode === "tpl" || mode === "rep") {
      const pre = b.dataset.v.trim().split(":")[0] + ":";
      on = String(v).split("\n").some((l) => l.trim().startsWith(pre));
    } else on = cfHas(v, vars);
    if (b.getAttribute("aria-pressed") !== String(on)) b.setAttribute("aria-pressed", String(on));
  });
}
function cfGrow(ta) {
  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight + 2, 420) + "px";
}
function cfProgress(root) {
  const names = [...root.querySelectorAll("[data-cf-field] [name]")];
  if (!names.length) return;
  const n = names.filter((c) => String(c.value).trim() !== "").length, p = Math.round(n / names.length * 100), bar = root.querySelector(".cf-prog");
  if (!bar) return;
  bar.setAttribute("aria-valuenow", p);
  bar.firstElementChild.style.width = p + "%";
  bar.classList.toggle("done", p >= 100);
}
function cfStepSet(el, val) {
  const k = el.dataset.cfStep, inp = el.querySelector("input"), out = el.querySelector(".cf-sv");
  inp.value = val == null ? "" : String(val);
  out.textContent = val == null ? "\u2014" : String(val);
  out.classList.remove("bump");
  void out.offsetWidth;
  out.classList.add("bump");
  inp.dispatchEvent(new Event("input", { bubbles: true }));
}
function cfStepClick(b) {
  const el = b.closest("[data-cf-step]"), min = +el.dataset.min, max = +el.dataset.max, def = +el.dataset.def, d = +b.dataset.d, cur = el.querySelector("input").value === "" ? null : Number(el.querySelector("input").value);
  if (cur == null) {
    if (d > 0) cfStepSet(el, def);
    return;
  }
  const nx = cur + d;
  if (nx < min) {
    cfStepSet(el, null);
    return;
  }
  if (nx > max) return;
  cfStepSet(el, nx);
}
function cfChipClick(b, root) {
  const box = b.closest("[data-cf-chips]"), name = box.dataset.cfChips, mode = box.dataset.mode, c = root.querySelector(`[name="${name}"]`), vars = cfVars(b), label = b.dataset.v;
  let v = c.value;
  if (mode === "single") {
    const on = cfHas(v, vars);
    c.value = on ? "" : label.trim();
  } else if (mode === "tpl" || mode === "rep") {
    const pre = label.trim().split(":")[0] + ":", has = v.split("\n").some((l) => l.trim().startsWith(pre));
    if (has && mode === "tpl") {
      c.focus();
      return;
    }
    c.value = (v.trim() ? v.replace(/\s+$/, "") + "\n" : "") + label;
  } else {
    c.value = cfHas(v, vars) ? cfDel(v, vars) : cfAdd(v, label.trim());
  }
  c.dispatchEvent(new Event("input", { bubbles: true }));
  if (c.tagName === "TEXTAREA") cfGrow(c);
  if (c.tagName === "TEXTAREA" && (mode === "tpl" || mode === "rep")) {
    c.focus({ preventScroll: true });
    const n = c.value.length;
    c.setSelectionRange(n, n);
    c.scrollTop = c.scrollHeight;
  }
}
const cfDraftKey = (t2) => "myphizyo.draft." + t2;
function cfDraftRead(el) {
  const o = {};
  el.querySelectorAll("[data-cf-field] [name]").forEach((c) => {
    o[c.name] = c.value;
  });
  return o;
}
function cfDraftSave(type, el) {
  try {
    const o = cfDraftRead(el);
    if (Object.values(o).every((v) => String(v).trim() === "")) {
      localStorage.removeItem(cfDraftKey(type));
      return;
    }
    localStorage.setItem(cfDraftKey(type), JSON.stringify(o));
  } catch {
  }
}
function cfDraftLoad(type) {
  try {
    const o = JSON.parse(localStorage.getItem(cfDraftKey(type)) || "null");
    return o && typeof o === "object" && Object.values(o).some((v) => String(v).trim() !== "") ? o : null;
  } catch {
    return null;
  }
}
function cfDraftDrop(type) {
  try {
    localStorage.removeItem(cfDraftKey(type));
  } catch {
  }
}
function cfApply(root, vals) {
  root.querySelectorAll("[data-cf-field] [name]").forEach((c) => {
    const v = vals[c.name] ?? "";
    c.value = v;
    const st = c.closest("[data-cf-step]");
    if (st) st.querySelector(".cf-sv").textContent = v === "" ? "\u2014" : v;
    if (c.tagName === "TEXTAREA") cfGrow(c);
  });
  root.querySelectorAll("[data-cf-chips]").forEach((b) => cfSyncChips(root, b.dataset.cfChips));
  cfProgress(root);
}
function cfEntity(type, id, seed) {
  const arr = type === "cases" ? db.cases : db.programs, old = id ? arr.find((x) => x.id === id) : null, spec = CF_SPEC[type === "cases" ? "case" : "prog"], dk = type === "cases" ? "case" : "prog";
  const flat = spec.secs.flatMap((s) => s.f), fields = flat.map((f) => ({ k: f.k, type: f.type === "step" ? "number" : f.type === "area" ? "area" : "text" })), rules = {};
  flat.forEach((f) => {
    if (f.req) rules[f.k] = [rq];
    if (f.type === "step") rules[f.k] = [rn(f.min, f.max, true)];
  });
  const vals = { ...old || seed || {} };
  const title = old ? type === "cases" ? t("case.editTitle") : t("prog.editTitle") : seed ? t("case.dup") : t(spec.title);
  const m = openModal(title, cfFormHTML(spec, vals), { saveLabel: t(spec.save), onSave: (mm) => {
    const v = validate(mm, fields, rules);
    if (!v) return;
    if (type === "cases" && !String(v.title || "").trim()) {
      v.title = cfTok(v.keywords)[0] || String(v.explanation).trim().slice(0, 48);
    }
    const o = { ...old || {}, ...v, id: old ? old.id : uid(), createdAt: old?.createdAt || Date.now() };
    const i = arr.findIndex((x) => x.id === o.id);
    if (i >= 0) arr[i] = o;
    else arr.unshift(o);
    cfDraftDrop(dk);
    save();
    closeModal(mm);
    render();
    toast(t("saved"));
  } });
  m.box.classList.add("cf-modal");
  const head = m.el.querySelector(".pg-head [data-close]");
  if (head) head.innerHTML = ico("close", 20);
  const root = m.el, form = root.querySelector(".cf-form"), canDraft = !old && !seed;
  let dt = 0;
  const refresh = () => {
    root.querySelectorAll("[data-cf-chips]").forEach((b) => cfSyncChips(root, b.dataset.cfChips));
    root.querySelectorAll("textarea").forEach(cfGrow);
    cfProgress(root);
  };
  if (canDraft) {
    const d = cfDraftLoad(dk);
    if (d) {
      cfApply(root, d);
      root.querySelector(".cf-draft").hidden = false;
      toast(t("cf.draft.restored"));
    }
  }
  root.addEventListener("click", (e) => {
    const c = e.target.closest(".cf-chip");
    if (c && root.contains(c)) {
      cfChipClick(c, root);
      return;
    }
    const s = e.target.closest(".cf-sb");
    if (s && root.contains(s)) {
      cfStepClick(s);
      return;
    }
    if (e.target.closest("[data-cf-clear]")) {
      cfApply(root, {});
      cfDraftDrop(dk);
      root.querySelector(".cf-draft").hidden = true;
      toast(t("cf.draft.cleared"));
    }
  });
  form.addEventListener("input", (e) => {
    const c = e.target;
    if (c.tagName === "TEXTAREA") cfGrow(c);
    const f = c.closest("[data-cf-field]");
    if (f) cfSyncChips(root, f.dataset.cfField);
    cfProgress(root);
    if (canDraft) {
      clearTimeout(dt);
      dt = setTimeout(() => cfDraftSave(dk, root), 350);
    }
  });
  setTimeout(() => form.classList.remove("cf-enter"), 1800);
  requestAnimationFrame(() => {
    refresh();
    const first = form.querySelector("input[type=text],textarea");
    if (first && !matchMedia("(pointer:coarse)").matches) first.focus({ preventScroll: true });
  });
  return m;
}
