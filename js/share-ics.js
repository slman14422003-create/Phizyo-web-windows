const normPhone = (s) => {
  let v = String(s ?? "").replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 1776).replace(/[\s\-().\u200e\u200f\u202a-\u202e]/g, "");
  if (v.startsWith("00")) v = "+" + v.slice(2);
  return v;
};
const waValid = (v) => /^\+[1-9]\d{7,14}$/.test(v);
function acctText(p) {
  const tt = patientTotals(p), lines = [t("acct.hello", { name: p.name }), t("acct.intro", { clinic: clinicName() }), "", t("acct.sessions", { n: (p.sessions || []).filter(isDone).length }), t("acct.charged", { v: money(tt.charged) }), t("acct.paid", { v: money(tt.paid) })];
  if (tt.balance > 5e-3) lines.push(t("acct.balance", { v: money(tt.balance) }));
  else if (tt.balance < -5e-3) lines.push(t("acct.credit", { v: money(-tt.balance) }));
  else lines.push(t("acct.settled"));
  const lp = [...p.payments || []].sort((a, b) => b.date - a.date)[0];
  if (lp) lines.push(t("acct.lastPay", { v: money(lp.amount), d: fmtDate(lp.date) }));
  const na = Number(p.nextAppointment);
  if (na && na >= Date.now()) lines.push(t("acct.next", { d: fmtDate(na) + " " + fmtTime(new Date(na)) }));
  lines.push("", t("acct.thanks"));
  return lines.join("\n");
}
function openWaComposer(p, o) {
  const body = `<form class="form-grid" novalidate>${fieldHTML({ k: "num", l: t("wa.number"), type: "tel", full: 1, req: 1, ph: "+962791234567" }, p.waNumber || normPhone(p.phone))}<div class="hint" style="grid-column:1/-1;margin-top:-6px">${o.hint}</div>${fieldHTML({ k: "msg", l: t("wa.message"), type: "area", full: 1 }, o.text)}<label class="check-row" style="grid-column:1/-1"><input type="checkbox" name="saveNum" ${p.waNumber ? "checked" : ""}> ${t("wa.save")}</label></form>`;
  openModal(esc(o.title), body, { saveLabel: o.send, onSave: (m) => {
    const num = m.el.querySelector("[name=num]"), msg = m.el.querySelector("[name=msg]"), n = normPhone(num.value);
    num.value = n;
    if (!waValid(n)) {
      setErr(num, t("wa.err"));
      num.focus();
      return;
    }
    setErr(num, null);
    if (m.el.querySelector("[name=saveNum]").checked) {
      p.waNumber = n;
      save();
    }
    window.open("https://wa.me/" + n.slice(1) + "?text=" + encodeURIComponent(msg.value), "_blank", "noopener,noreferrer");
    closeModal(m);
  } });
}
function shareWa() {
  const p = db.patients.find((x) => x.id === selectedId);
  if (!p) return;
  openWaComposer(p, { title: t("wa.title"), text: acctText(p), send: t("wa.send"), hint: t("wa.hint") });
}
function remindText(p) {
  const n = nextTime(p);
  if (n === Infinity) return "";
  const d = new Date(n), a = Number(p.nextAppointment), timed = a && a >= startOfToday().getTime() && n === a || hasTime(p), when = d.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }) + (timed ? " \xB7 " + fmtTime(d) : "");
  return remindMsg({ name: p.name, clinic: clinicName(), when });
}
function remindWa(id) {
  const p = db.patients.find((x) => x.id === (id || selectedId));
  if (!p) return;
  const text = remindText(p);
  if (!text) {
    toast(t("wa.noAppt"));
    return;
  }
  openWaComposer(p, { title: t("wa.remindTitle"), text, send: t("wa.remindSend"), hint: t("wa.remindHint") });
}
function heroTools(p) {
  const n = normPhone(p.phone), ok = /^\+?\d{5,20}$/.test(n);
  let h = "";
  if (ok) h += `<a class="btn secondary small" href="tel:${n}">${ico("phone", 13)} ${t("ct.call")}</a><a class="btn secondary small" href="sms:${n}${isIos() ? "&" : "?"}body=${encodeURIComponent(acctText(p))}">${t("ct.sms")}</a>`;
  h += btn(t("ct.wa"), "wa-share", "secondary small");
  h += btn(ico("file", 13) + " " + t("rp.reportBtn"), "report", "secondary small");
  if (p.nextAppointment) h += btn(ico("calendar", 13) + " " + t("ics.btn"), "ics-one", "secondary small");
  if (daysOf(p).length) h += btn(ico("repeat", 13) + " " + t("ics.weekly"), "ics-weekly", "secondary small");
  h += btn(ico("more", 13) + " " + t("tools.btn"), "pd-tools", "secondary small");
  return `<div class="hero-tools">${h}</div>`;
}
function nextTime(p) {
  const t0 = startOfToday().getTime();
  let best = Infinity;
  const a = Number(p.nextAppointment);
  if (a && a >= t0) best = a;
  if (p.sessionDaysMask) {
    for (let i = 0; i < 7; i++) {
      const d = new Date(t0);
      d.setDate(d.getDate() + i);
      if (p.sessionDaysMask >> d.getDay() & 1 && schedActive(p, d)) {
        if (hasTime(p)) d.setHours(Math.floor(p.sessionTimeMin / 60), p.sessionTimeMin % 60);
        else d.setHours(23, 59, 59);
        best = Math.min(best, d.getTime());
        break;
      }
    }
  }
  return best;
}
