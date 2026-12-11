function editPatient(id) {
  const p = id ? db.patients.find((x) => x.id === id) : null;
  const F = {
    overview: [{ k: "name", l: t("p.name"), req: 1, full: 1 }, { k: "phone", l: t("p.phone"), type: "tel" }, { k: "gender", l: t("p.gender"), type: "select", opts: [["", t("g.unset")], ["male", t("g.male")], ["female", t("g.female")]] }, { k: "birthDate", l: t("p.birth"), type: "date" }, { k: "age", l: t("p.age"), type: "number" }],
    sessions: [{ k: "nextAppointment", l: t("p.next"), type: "datetime-local", full: 1 }, { section: t("p.weekly") }, { k: "sessionDaysMask", l: t("p.days"), type: "days" }, { k: "sessionTimeMin", l: t("p.time"), type: "time" }, { k: "sessionWeeks", l: t("p.weeks"), type: "number", ph: t("p.weeksPh") }],
    plan: [{ k: "diagnosis", l: t("p.diagnosis"), full: 1 }, { k: "notes", l: t("p.notes"), type: "area", full: 1 }],
    finance: [{ k: "sessionFee", l: t("p.fee"), type: "number", full: 1 }]
  };
  const tabs = ["overview", "sessions", "plan", "finance"].map((k) => ({ k, l: t("tab." + k), fields: F[k] }));
  const fields = tabs.flatMap((x) => x.fields);
  const flat = [...F.overview, { section: t("tab.sessions") }, ...F.sessions, { section: t("tab.plan") }, ...F.plan, { section: t("tab.finance") }, ...F.finance];
  const vals = p ? { ...p, gender: normGender(p.gender), age: ageFromBirth(p.birthDate) ?? p.age, nextAppointment: p.nextAppointment ? localISO(Number(p.nextAppointment)) : "", sessionWeeks: p.sessionWeeks || "" } : { sessionFee: db.settings.defaultFee || "", sessionWeeks: 8 };
  const rules = { name: [rq], phone: [rphone], age: [rn(0, 120, true)], birthDate: [rbirth], sessionFee: [rn(0)], nextAppointment: [rdateOpt], sessionWeeks: [rn(1, 104, true)] };
  let busy = false;
  const m = openModal(p ? t("p.editTitle") : t("p.addTitle"), p ? tabbedBody(tabs, vals) : formBody(flat, vals), { onSave: async (mm) => {
    if (busy) return;
    const v = validate(mm, fields, rules);
    if (!v) return;
    const ba = ageFromBirth(v.birthDate);
    const np = { ...p || {}, ...v, age: ba != null ? ba : v.age, id: p ? p.id : uid(), createdAt: p?.createdAt || Date.now(), sessions: p?.sessions || [], payments: p?.payments || [], assignments: p?.assignments || [], nextAppointment: v.nextAppointment ? new Date(v.nextAppointment).getTime() : 0 };
    applySched(np, p, v);
    busy = true;
    const ok = await confirmConflicts(np);
    busy = false;
    if (!ok) return;
    const i = db.patients.findIndex((x) => x.id === np.id);
    if (i >= 0) db.patients[i] = np;
    else db.patients.unshift(np);
    save();
    closeModal(mm);
    selectedId = np.id;
    detailTab = "overview";
    page = "patient-detail";
    render();
    toast(t("p.saved"));
  } });
  const bd = m.el.querySelector("[name=birthDate]"), ag = m.el.querySelector("[name=age]");
  const syncAge = () => {
    const a = ageFromBirth(bd.value);
    if (a != null) {
      ag.value = a;
      ag.readOnly = true;
    } else ag.readOnly = false;
  };
  bd.addEventListener("input", syncAge);
  syncAge();
  wireSched(m, p);
}
function entityFields(type) {
  const defs = type === "cases" ? caseFields : programFields;
  const map = (x) => ({ k: x[0], l: t(x[1]), type: x[2], full: x[2] === "area", req: x[0] === "title" });
  return [{ section: t("sec.main") }, ...defs.filter((x) => x[3] === "main" || x[3] === "plan").map(map), { section: t("sec.clinical") }, ...defs.filter((x) => x[3] === "device" || x[3] === "clinical").map(map)];
}
function editEntity(type, id, seed) {
  if (typeof cfEntity === "function") return cfEntity(type, id, seed);
  const arr = type === "cases" ? db.cases : db.programs, old = id ? arr.find((x) => x.id === id) : null, fields = entityFields(type);
  const rules = { title: [rq] };
  fields.forEach((f) => {
    if (f.type === "number") rules[f.k] = [rn(0)];
  });
  openModal(old ? type === "cases" ? t("case.editTitle") : t("prog.editTitle") : seed ? t("case.dup") : type === "cases" ? t("case.addTitle") : t("prog.addTitle"), formBody(fields, old || seed || {}), { onSave: (m) => {
    const v = validate(m, fields, rules);
    if (!v) return;
    const o = { ...old || {}, ...v, id: old ? old.id : uid(), createdAt: old?.createdAt || Date.now() };
    const i = arr.findIndex((x) => x.id === o.id);
    if (i >= 0) arr[i] = o;
    else arr.unshift(o);
    save();
    closeModal(m);
    render();
    toast(t("saved"), { check: true });
  } });
}
const mkBtn = (label, cls, fn) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn " + cls;
  b.textContent = label;
  b.onclick = fn;
  return b;
};
function openProtocol(id) {
  const o = findProtocol(id);
  if (!o) return;
  const hv = (v) => v !== void 0 && v !== null && String(v).trim() !== "", skip = ["title", "precautions", "poles", "channel"];
  const defs = caseFields.filter((f) => !skip.includes(f[0]) && hv(o[f[0]]));
  const block = (f) => `<div class="text-block"><label>${t(f[1])}</label><p>${esc(o[f[0]])}</p></div>`;
  const fld = (k) => caseFields.find((f) => f[0] === k);
  const elec = ["poles", "channel"].filter((k) => hv(o[k])).map((k) => `<div class="pc-kv"><span>${t(fld(k)[1])}</span><strong>${esc(o[k])}</strong></div>`).join("");
  const safeList = getGeneralSafetyNote(o).map((k) => `<li>${t("safe." + k)}</li>`).join("");
  const body = `<div class="detail-section" style="padding:0">${defs.map(block).join("") || `<p class="muted">${t("noDetails")}</p>`}</div>${elec ? `<section class="proto-card pc-elec"><h3>${ico("pulse", 18)} ${t("elec.title")}</h3><div class="pc-kvs">${elec}</div></section>` : ""}<section class="proto-card pc-safe"><h3>${ico("shield", 18)} ${t("safe.title")}</h3>${hv(o.precautions) ? `<div class="text-block"><label>${t("fld.precautions")}</label><p>${esc(o.precautions)}</p></div>` : ""}<ul>${safeList}</ul></section>`;
  const m = openModal(esc(o.title || t("untitled")), body, { saveLabel: t("edit"), onSave: (mm) => {
    closeModal(mm);
    editEntity("cases", id);
  } });
  m.foot.append(mkBtn(t("use.btn"), "secondary small", () => {
    closeModal(m);
    useProtocol(id);
  }), mkBtn(t("case.dup"), "secondary small", () => {
    closeModal(m);
    duplicateProtocol(id);
  }), mkBtn(t("share.btn"), "secondary small", () => shareProtocol(id)), mkBtn(db.favorites.includes(id) ? t("fav.remove") : t("fav.add"), "secondary small", () => {
    toggleFav(id);
    closeModal(m);
  }));
  const del = mkBtn(t("delete"), "danger small", async () => {
    if (await deleteEntity("cases", id)) closeModal(m);
  });
  m.foot.append(del);
}
function duplicateProtocol(id) {
  const o = findProtocol(id);
  if (!o) return;
  const seed = {};
  caseFields.forEach((f) => {
    if (o[f[0]] !== void 0) seed[f[0]] = o[f[0]];
  });
  seed.title = ((o.title || "") + " " + t("case.dupSuffix")).trim();
  editEntity("cases", null, seed);
}
function useProtocol(id) {
  const o = findProtocol(id);
  if (!o) return;
  if (!db.patients.length) {
    toast(t("use.noPatients"));
    return;
  }
  const cur = db.patients.some((x) => x.id === selectedId) ? selectedId : db.patients[0].id;
  openModal(t("use.title"), `<div class="field"><label for="usePatient">${t("use.choose")}</label><select id="usePatient">${db.patients.map((x) => `<option value="${x.id}" ${x.id === cur ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>`, { saveLabel: t("use.next"), onSave: (m) => {
    const p = db.patients.find((x) => x.id === m.el.querySelector("#usePatient").value);
    closeModal(m);
    if (p) openSessionForm(p, { protocol: o.title, protocolId: o.id, durationMin: parseDuration(o.duration) });
  } });
}
const clean = (l) => t(l).replace(/\s*[(（][^)）]*[)）]\s*$/, "");
function protocolText(o) {
  const L = ["*" + o.title + "*"], sub = [o.category, o.regions, o.stage].filter(Boolean).join(" \xB7 ");
  if (sub) L.push("_" + sub + "_");
  caseFields.forEach((f) => {
    if (["title", "category", "regions", "stage"].includes(f[0])) return;
    const v = o[f[0]];
    if (v === void 0 || v === null || v === "") return;
    L.push("", "*" + clean(f[1]) + "*", String(v));
  });
  L.push("", "*" + t("safe.title") + "*");
  getGeneralSafetyNote(o).forEach((k) => L.push("\u2022 " + t("safe." + k)));
  L.push("", t("share.footer", { clinic: clinicName() }));
  return L.join("\n");
}
function programText(o) {
  const L = ["*" + (o.title || t("untitled")) + "*"], sub = [o.diagnosis, o.audience, o.stage].filter(Boolean).join(" \xB7 ");
  if (sub) L.push("_" + sub + "_");
  const meta = [o.durationWeeks ? tn("n.weeks", o.durationWeeks) : "", o.sessionsPerWeek ? tn("n.sessionsWeek", o.sessionsPerWeek) : "", o.sessionDuration].filter(Boolean).join(" \xB7 ");
  if (meta) L.push(meta);
  programFields.forEach((f) => {
    if (["title", "diagnosis", "audience", "stage", "durationWeeks", "sessionsPerWeek", "sessionDuration"].includes(f[0])) return;
    const v = o[f[0]];
    if (v === void 0 || v === null || String(v).trim() === "") return;
    L.push("", "*" + clean(f[1]) + "*", String(v));
  });
  L.push("", t("share.footer", { clinic: clinicName() }));
  return L.join("\n");
}
async function shareTextOut(title, text, mt) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      toast(t("share.copied2"));
      return;
    } catch {
    }
  }
  const m = openModal(mt || t("share.title"), `<div class="field"><label for="shareText">${t("share.manual")}</label><textarea id="shareText" readonly rows="14" dir="auto">${esc(text)}</textarea></div>`, { saveLabel: t("close"), onSave: (mm) => closeModal(mm), focus: "#shareText" });
  setTimeout(() => {
    const a = m.el.querySelector("#shareText");
    if (a) a.select();
  }, 0);
}
function shareProtocol(id) {
  const o = findProtocol(id);
  if (o) return shareTextOut(o.title, protocolText(o), t("share.title"));
}
function shareProgram(id) {
  const o = db.programs.find((x) => x.id === id);
  if (o) return shareTextOut(o.title, programText(o), t("share.titleP"));
}
function toggleFav(id) {
  db.favorites = db.favorites.includes(id) ? db.favorites.filter((x) => x !== id) : [...db.favorites, id];
  save();
  if (page === "treatment") {
    updateResults();
    const b = document.querySelector(`[data-fav="${id}"]`);
    if (b) b.focus({ preventScroll: true });
  } else render();
}
