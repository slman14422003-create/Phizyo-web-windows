function paperHead(title) {
  return `<header class="rp-head"><div><div class="rp-clinic">${esc(clinicName())}</div><h1>${title}</h1></div><div class="rp-meta">${t("rp.issued", { d: fmtDate(Date.now()) })}</div></header>`;
}
function reportHTML(p) {
  const tt = patientTotals(p), ss = [...p.sessions || []].sort((a, b) => a.date - b.date), pp = [...p.payments || []].sort((a, b) => a.date - b.date);
  const ab = avgOf(ss.map((s) => s.painBefore)), aa = avgOf(ss.map((s) => s.painAfter)), av = avgOf(ss.flatMap((s) => [s.painBefore, s.painAfter]));
  const nx = p.nextAppointment ? fmtDate(p.nextAppointment) + " " + fmtTime(new Date(Number(p.nextAppointment))) : "";
  const sRows = ss.length ? ss.map((s) => `<tr><td>${fmtDate(s.date)}</td><td>${esc(s.protocol || t("d.session"))}</td><td>${tn("n.min", s.durationMin || s.duration || 0)}</td><td><span class="rp-ltr">${s.painBefore == null ? "\u2014" : fmtN(s.painBefore)} \u2192 ${s.painAfter == null ? "\u2014" : fmtN(s.painAfter)}</span></td><td>${money(s.fee)}</td></tr>`).join("") : `<tr><td colspan="5">${t("d.noSessions")}</td></tr>`;
  const pRows = pp.length ? pp.map((x) => `<tr><td>${fmtDate(x.date)}</td><td>${money(x.amount)}</td><td>${esc(x.note || t("d.payment"))}</td></tr>`).join("") : `<tr><td colspan="3">${t("d.noPayments")}</td></tr>`;
  return `${paperHead(t("rp.report"))}<section><h2>${t("rp.patientData")}</h2><dl class="rp-kv">${kvRow(t("p.name"), p.name)}${kvRow(t("p.phone"), p.phone)}${kvRow(t("p.age"), patientAge(p))}${kvRow(t("p.gender"), genderLabel(p.gender))}${kvRow(t("p.diagnosis"), p.diagnosis)}${kvRow(t("p.next"), nx)}</dl></section><section><h2>${t("tab.sessions")}</h2><table class="rp-tbl"><thead><tr><th>${t("s.date")}</th><th>${t("s.protocol")}</th><th>${t("s.duration")}</th><th>${t("pt.before")} \u2192 ${t("pt.after")}</th><th>${t("s.fee")}</th></tr></thead><tbody>${sRows}</tbody></table></section><section><h2>${t("rp.painSummary")}</h2><dl class="rp-kv">${kvRow(t("rp.sessionsCount"), fmtN(ss.length))}${kvRow(t("pt.avgBefore"), fmtAvg(ab))}${kvRow(t("pt.avgAfter"), fmtAvg(aa))}${kvRow(t("pt.avg"), fmtAvg(av))}</dl></section><section><h2>${t("d.payments")}</h2><table class="rp-tbl"><thead><tr><th>${t("pay.date")}</th><th>${t("pay.amount")}</th><th>${t("pay.note")}</th></tr></thead><tbody>${pRows}</tbody></table></section><section><h2>${t("rp.account")}</h2><dl class="rp-kv">${kvRow(t("d.totalFees"), money(tt.charged))}${kvRow(t("home.paid"), money(tt.paid))}${kvRow(t("th.balance"), money(tt.balance))}</dl></section>`;
}
function receiptHTML(p, x) {
  const tt = patientTotals(p), no = dayKey(Number(x.date)).replace(/-/g, "") + "-" + String(x.id).slice(0, 4).toUpperCase();
  return `${paperHead(t("rp.receipt"))}<section><dl class="rp-kv">${kvRow(t("rp.receiptNo"), no)}${kvRow(t("pay.date"), fmtDate(x.date))}${kvRow(t("rp.receivedFrom"), p.name)}</dl></section><section><h2>${t("rp.amountReceived")}</h2><div class="rp-big">${esc(money(x.amount))}</div>${x.note ? `<p class="rp-note">${esc(x.note)}</p>` : ""}</section><section><h2>${t("rp.account")}</h2><dl class="rp-kv">${kvRow(t("d.totalFees"), money(tt.charged))}${kvRow(t("home.paid"), money(tt.paid))}${kvRow(t("th.balance"), money(tt.balance))}</dl></section><div class="rp-sign"><div>${t("rp.signature")}</div></div>`;
}
function openPrint(kind, pid, payId) {
  const p = db.patients.find((x) => x.id === pid);
  if (!p) return;
  let html, title;
  if (kind === "receipt") {
    const x = (p.payments || []).find((y) => y.id === payId);
    if (!x) return;
    html = receiptHTML(p, x);
    title = t("rp.receipt") + " \u2014 " + p.name;
  } else {
    html = reportHTML(p);
    title = t("rp.report") + " \u2014 " + p.name;
  }
  printState = { html, title, opener: document.activeElement };
  const r = $("#printRoot");
  r.innerHTML = `<div class="pr-bar"><span class="pr-title">${esc(title)}</span><button type="button" class="btn small" data-pr="print">${ico("file", 14)} ${t("rp.print")}</button><button type="button" class="btn secondary small" data-pr="download">${ico("download", 14)} ${t("rp.download")}</button><button type="button" class="icon-btn" data-pr="close" title="${esc(t("close"))}" aria-label="${esc(t("close"))}">${ico("close")}</button></div><div class="pr-scroll" tabindex="0" role="region" aria-label="${esc(title)}"><article class="rp-paper">${html}</article></div>`;
  printState.tok = ovOpen(() => closePrint(true));
  r.setAttribute("aria-label", title);
  r.hidden = false;
  document.body.classList.add("pr-open");
  $(".shell").inert = true;
  r.querySelector("[data-pr=print]").focus();
}
function closePrint(fromPop) {
  if (!printState) return;
  const o = printState.opener, tok = printState.tok;
  printState = null;
  if (tok) ovClose(tok, fromPop === true);
  const r = $("#printRoot");
  r.hidden = true;
  r.innerHTML = "";
  document.body.classList.remove("pr-open");
  if (!modalStack.length) $(".shell").inert = false;
  if (o && o.isConnected) o.focus();
}
async function downloadReport() {
  if (!printState) return;
  if (!REPORT_CSS) REPORT_CSS = await fetch("css/report.css").then((x) => x.ok ? x.text() : "").catch(() => "");
  const L = LANGS[lang], css = REPORT_CSS;
  const doc = `<!doctype html><html lang="${lang}" dir="${L.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(printState.title)}</title><style id="reportStyle">${css}</style><style>body{margin:0;padding:24px 12px;background:#efece3}@media print{body{padding:0;background:#fff}}</style></head><body><article class="rp-paper">${printState.html}</article></body></html>`;
  downloadBlob(new Blob([doc], { type: "text/html;charset=utf-8" }), fileSafe(printState.title) + ".html");
}
