function icsFold(line) {
  const enc = new TextEncoder(), out = [];
  let cur = "", bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 75) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}
const icsEsc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utcStamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const floatStamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const dateStamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const icsAlarm = (p) => ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(t("ics.title", { name: p.name })), "TRIGGER:-PT30M", "END:VALARM"];
function icsOne(p) {
  const s = Number(p.nextAppointment);
  return ["BEGIN:VEVENT", "UID:" + p.id + "-" + s + "@myphizyo", "DTSTAMP:" + utcStamp(Date.now()), "DTSTART:" + utcStamp(s), "DTEND:" + utcStamp(s + 36e5), "SUMMARY:" + icsEsc(t("ics.title", { name: p.name })), ...p.diagnosis ? ["DESCRIPTION:" + icsEsc(p.diagnosis)] : [], ...icsAlarm(p), "END:VEVENT"];
}
function icsWeekly(p) {
  const days = daysOf(p);
  if (!days.length) return [];
  const first = /* @__PURE__ */ new Date();
  first.setHours(0, 0, 0, 0);
  while (!days.includes(first.getDay())) first.setDate(first.getDate() + 1);
  const endMs = schedEnd(p), rule = "RRULE:FREQ=WEEKLY;BYDAY=" + days.map((i) => ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][i]).join(",") + (endMs ? ";UNTIL=" + (hasTime(p) ? floatStamp(new Date(endMs - 1e3)) : dateStamp(new Date(endMs - 864e5))) : ""), skips = (Array.isArray(p.skipDates) ? p.skipDates : []).filter((x) => /^\d{8}$|^\d{4}-\d{2}-\d{2}$/.test(x)).map((x) => /* @__PURE__ */ new Date(x + "T00:00:00")).filter((d) => days.includes(d.getDay()) && (!endMs || d.getTime() < endMs));
  const head = ["BEGIN:VEVENT", "UID:" + p.id + "-weekly@myphizyo", "DTSTAMP:" + utcStamp(Date.now())], tail = ["SUMMARY:" + icsEsc(t("ics.title", { name: p.name })), ...p.diagnosis ? ["DESCRIPTION:" + icsEsc(p.diagnosis)] : []];
  if (hasTime(p)) {
    const s = new Date(first);
    s.setHours(Math.floor(p.sessionTimeMin / 60), p.sessionTimeMin % 60, 0, 0);
    const e2 = new Date(s.getTime() + 36e5);
    const ex = skips.map((d) => {
      const x = new Date(d);
      x.setHours(s.getHours(), s.getMinutes(), 0, 0);
      return "EXDATE:" + floatStamp(x);
    });
    return [...head, "DTSTART:" + floatStamp(s), "DTEND:" + floatStamp(e2), rule, ...ex, ...tail, ...icsAlarm(p), "END:VEVENT"];
  }
  const e = new Date(first);
  e.setDate(e.getDate() + 1);
  return [...head, "DTSTART;VALUE=DATE:" + dateStamp(first), "DTEND;VALUE=DATE:" + dateStamp(e), rule, ...skips.map((d) => "EXDATE;VALUE=DATE:" + dateStamp(d)), ...tail, "END:VEVENT"];
}
function icsDownload(events, name) {
  if (!events.length) return;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//My Phizyo//Web//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...events.flat(), "END:VCALENDAR"];
  downloadBlob(new Blob([lines.map(icsFold).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }), fileSafe(name) + ".ics");
  toast(t("ics.exported"));
}
function icsAction(k) {
  const cur = db.patients.find((x) => x.id === selectedId), t0 = startOfToday().getTime();
  if (k === "ics-one" && cur && cur.nextAppointment) icsDownload([icsOne(cur)], cur.name);
  else if (k === "ics-weekly" && cur) icsDownload([icsWeekly(cur)], cur.name + " " + t("ics.weekly"));
  else if (k === "ics-all-one") icsDownload(db.patients.filter((p) => Number(p.nextAppointment) >= t0).map(icsOne), t("sched.all"));
  else if (k === "ics-all-weekly") icsDownload(db.patients.filter((p) => daysOf(p).length).map(icsWeekly), t("sched.weekly"));
}
