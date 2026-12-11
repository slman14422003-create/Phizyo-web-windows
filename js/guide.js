const GD = { d: {}, s: {}, q: "" };
const GD_ICONS = { smartphone: "home", info: "info", check: "check", book: "cases", zap: "sparkle", clipboard: "clipboard", folder: "folder", pulse: "pulse", lock: "shield", globe: "calendar", help: "file", refresh: "repeat", sliders: "settings", alert: "bell", shield: "shield", trash: "trash", phone: "phone" };
const gdFile = (l) => l === "ar" ? "user_guide.json" : ["en", "fa", "tr"].includes(l) ? `user_guide_${l}.json` : "user_guide_en.json";
function gdFetch(l) {
  return fetch("data/" + gdFile(l)).then((r) => {
    if (!r.ok) throw new Error("http");
    return r.json();
  }).then((d) => {
    if (!Array.isArray(d) || !d.length) throw new Error("empty");
    return d;
  });
}
function gdLoad(l) {
  if (GD.s[l] === "loading" || GD.s[l] === "ok") return;
  GD.s[l] = "loading";
  gdFetch(l).catch(() => l === "ar" ? Promise.reject() : gdFetch("ar")).then((d) => {
    GD.d[l] = d;
    GD.s[l] = "ok";
  }).catch(() => {
    GD.s[l] = "err";
  }).then(gdPaint);
}
function gdPaint() {
  if (page !== "guide") return;
  const b = document.getElementById("gdBody");
  if (b) {
    b.innerHTML = gdBodyHTML();
    gdFilter();
  }
}
function gdStep(s) {
  const x = String(s), i = x.indexOf(":");
  if (i > 0 && i < 34) return `<strong>${esc(x.slice(0, i))}:</strong>${esc(x.slice(i + 1))}`;
  return esc(x);
}
function gdCard(x, i) {
  const kind = x.warning ? " gd-warn" : x.tip ? " gd-tip" : "", ic = GD_ICONS[x.icon] || "info", tag = x.warning ? `<span class="gd-tag">${t("guide.warn")}</span>` : x.tip ? `<span class="gd-tag">${t("guide.tip")}</span>` : "";
  const scenes = (x.scenes || []).map((sc) => `<div class="gd-scene">${sc.caption ? `<h4>${esc(sc.caption)}</h4>` : ""}<ol>${(sc.steps || []).map((s) => `<li>${gdStep(s)}</li>`).join("")}</ol></div>`).join("");
  const bullets = Array.isArray(x.bullets) && x.bullets.length ? `<ul class="gd-list">${x.bullets.map((b) => `<li>${gdStep(b)}</li>`).join("")}</ul>` : "";
  const raw = [x.title, x.body, ...x.bullets || [], ...(x.scenes || []).flatMap((sc) => [sc.caption, ...sc.steps || []])].join(" ");
  return `<details class="gd-card${kind}" ${i === 0 ? "open" : ""} data-gd-text="${esc(norm(raw))}"><summary><span class="gd-ic">${ico(ic, 20)}</span><span class="gd-t">${esc(x.title || t("guide.section", { n: i + 1 }))}${tag}</span><span class="gd-chev">${ico("chevd", 18)}</span></summary><div class="gd-body">${x.body ? `<p class="gd-lead">${esc(x.body)}</p>` : ""}${scenes}${bullets}</div></details>`;
}
function gdBodyHTML() {
  const s = GD.s[lang];
  if (s === "err") return `<div class="gd-state"><p>${t("guide.failed")}</p><button type="button" class="btn" data-gd-retry>${t("guide.retry")}</button></div>`;
  const d = GD.d[lang];
  if (!d) return skelList(5);
  return d.map(gdCard).join("") + `<div class="gd-state gd-none" hidden><p>${t("guide.none")}</p></div>`;
}
function gdFilter() {
  const root = document.getElementById("gdBody");
  if (!root) return;
  const q = norm(GD.q || "").trim(), cards = [...root.querySelectorAll(".gd-card")];
  let n = 0;
  cards.forEach((c) => {
    const ok = !q || c.dataset.gdText.includes(q);
    c.hidden = !ok;
    if (ok) n++;
    if (q && ok) c.open = true;
  });
  const none = root.querySelector(".gd-none");
  if (none) none.hidden = n > 0 || !cards.length;
  const cnt = document.getElementById("gdCount");
  if (cnt) cnt.textContent = cards.length ? t("guide.sections", { n: fmtN(n) }) : "";
}
PAGES.guide = function() {
  gdLoad(lang);
  return `<section class="gd-page"><header class="gd-head"><span class="gd-eyebrow">${t("guide.eyebrow")}</span><p>${t("guide.desc")}</p></header><div class="gd-tools"><label class="gd-search"><span aria-hidden="true">${ico("search", 18)}</span><input id="gdQ" type="search" value="${esc(GD.q)}" placeholder="${esc(t("guide.search"))}" aria-label="${esc(t("guide.search"))}" autocomplete="off" enterkeyhint="search"></label><div class="gd-bar"><span id="gdCount" class="gd-count" aria-live="polite"></span><button type="button" class="link-btn" data-gd-all="open">${t("guide.expand")}</button><button type="button" class="link-btn" data-gd-all="close">${t("guide.collapse")}</button></div></div><div id="gdBody" class="gd-list-wrap">${gdBodyHTML()}</div></section>`;
};
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "gdQ") {
    GD.q = e.target.value;
    gdFilter();
  }
});
document.addEventListener("click", (e) => {
  const el = e.target.closest && e.target.closest("[data-gd-retry],[data-gd-all]");
  if (!el) return;
  if (el.hasAttribute("data-gd-retry")) {
    GD.s[lang] = null;
    gdLoad(lang);
    gdPaint();
    return;
  }
  const open = el.dataset.gdAll === "open";
  document.querySelectorAll("#gdBody .gd-card:not([hidden])").forEach((c) => {
    c.open = open;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.target && e.target.id === "gdQ" && e.target.value) {
    e.target.value = "";
    GD.q = "";
    gdFilter();
    e.stopPropagation();
  }
});
