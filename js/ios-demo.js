const IDM_LEN = 20;
const IDM_START = [0, 6.2, 9.2, 12.2, 15.2];
const IDM_BOUND = [6, 9, 12, 15, 20];
const IDM_STILL = [5.4, 7.2, 11, 13.8, 17];
const IDM_TAPS = [2.1, 7.3, 11.2, 14, 18.4];
const IDM_HUES = ["#7dd3a8,#2f9e6e", "#ffd666,#f0a500", "#ff8a8a,#d94646", "#9ad0ff,#3a86e0", "#c9b6ff,#7b5cd6", "#ffb3d1,#e0569a", "#bdbdbd,#6e6e73", "#7fe0e0,#2aa3a3", "#ffc58a,#e07b1f", "#a8e08a,#4c9f2a", "#e0e0e0,#9a9aa0"];
const idmE = (x) => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const idmP = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const idmL = (a, b, k) => a + (b - a) * k;
const idmStep = (t) => t < IDM_BOUND[0] ? 0 : t < IDM_BOUND[1] ? 1 : t < IDM_BOUND[2] ? 2 : t < IDM_BOUND[3] ? 3 : 4;
const idmReduced = () => typeof motionReduced === "function" && motionReduced();
const idmHost = () => /^(localhost|127\.|0\.0\.0\.0|\[)/.test(location.hostname) || !location.hostname ? "myphizyo.app" : location.hostname;
const idmLogo = (c, s) => `<div class="idm-logo ${c}" style="${s || ""}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 26h9l5-12 7 21 5-14 3 5h7"/></svg></div>`;
const idmSeg = (a, t) => {
  let i = 0;
  while (i < a.length - 2 && t > a[i + 1][0]) i++;
  const A = a[i], B = a[i + 1], k = idmE(idmP(t, A[0], B[0]));
  return A.map((v, j) => j ? idmL(v, B[j], k) : v);
};
function idmTrack(R) {
  const X = (x) => R ? 260 - x : x;
  return {
    cam: [[0, 1, 130, 290], [1.2, 1, 130, 290], [1.8, 1.7, 97, 460], [2.7, 1.7, 97, 460], [3.2, 1, 130, 290], [3.4, 1, 130, 290], [3.9, 1.6, 130, 440], [5, 1.6, 130, 440], [5.6, 1, 130, 290], [6.1, 1, 130, 290], [6.8, 1.9, 130, 480], [8.2, 1.9, 130, 440], [8.9, 1, 130, 290], [9.3, 1, 130, 290], [9.9, 1.5, 130, 400], [11.5, 1.5, 130, 400], [12.2, 1, 130, 290], [12.5, 1, 130, 290], [13.1, 1.9, X(215), 70], [14.5, 1.9, X(215), 70], [15, 1, 130, 290], [15.2, 1, 130, 290], [15.7, 1.5, 158, 310], [18.2, 1.5, 158, 310], [19.7, 1, 130, 290], [20, 1, 130, 290]],
    fin: [[0, 180, 560, 0], [1.1, 180, 560, 0], [1.3, 150, 540, 1], [2, 97, 477, 1], [2.4, 97, 477, 0], [6.4, 200, 540, 0], [6.6, 200, 540, 1], [7.3, 130, 495, 1], [7.8, 130, 495, 0], [9.4, 190, 450, 0], [10, 190, 450, 1], [11.2, 130, 404, 1], [11.7, 130, 404, 0], [12.8, X(200), 120, 0], [13, X(200), 120, 1], [14, X(228), 48, 1], [14.5, X(228), 48, 0], [17.7, 190, 390, 0], [17.9, 190, 390, 1], [18.4, 158, 310, 1], [18.9, 158, 310, 0]]
  };
}
function idmScreen(R) {
  const cols = [36, 97, 158, 219];
  let icons = "", n = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    if (r === 2 && c === 2) continue;
    if (n >= 11) break;
    icons += `<i class="idm-ic" style="left:${cols[c]}px;top:${70 + r * 80}px;background:linear-gradient(145deg,${IDM_HUES[n]})"></i>`;
    n++;
  }
  const dock = [["#7dd3a8,#2f9e6e", 36], ["safari", 97], ["#ffd666,#f0a500", 158], ["#ff8a8a,#d94646", 219]].map(([k, x]) => k === "safari" ? `<i class="idm-ic idm-saf-ic" style="left:${x}px;top:477px"><svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="15" fill="#fff"/><path d="M23 11l5 12-5 12-5-12z" fill="#e5484d" transform="rotate(40 23 23)"/><circle cx="23" cy="23" r="2" fill="#1a73e8"/></svg></i>` : `<i class="idm-ic" style="left:${x}px;top:477px;background:linear-gradient(145deg,${k})"></i>`).join("");
  const circ = [3, 4, 5, 6, 7].map((i) => `<i style="background:linear-gradient(145deg,${IDM_HUES[i]})"></i>`).join("");
  const rows = [t("id.copy"), t("id.readList"), t("id.bookmark"), t("ht.l.addHome"), t("id.findPage"), t("id.print")].map((s, i) => `<div class="idm-row${i === 3 ? " idm-a2h" : ""}" style="top:${150 + i * 44}px;${i === 0 ? "border-radius:12px 12px 0 0" : i === 5 ? "border-radius:0 0 12px 12px" : ""}"><span>${esc(s)}</span>${i === 3 ? '<b class="idm-plus"></b>' : ""}</div>`).join("");
  const tb = (x, d, c) => `<svg class="${c || ""}" style="left:${x}px" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const host = esc(idmHost());
  return `<div class="idm-scr${R ? " idm-rtl" : ""}">
<div class="idm-island"></div><div class="idm-sb"><b>9:41</b><i></i></div>
<div class="idm-l idm-home"><div class="idm-dock"></div>${icons}${dock}<div class="idm-ic idm-me">${idmLogo("idm-me-logo")}</div><span class="idm-lbl">My Phizyo</span></div>
<div class="idm-l idm-saf">
<div class="idm-page"><div class="idm-pc">${idmLogo("idm-logo-l", "margin:0 auto 14px")}<div class="idm-pn">My Phizyo</div><div class="idm-ps">${esc(t("brand.sub"))}</div><div class="idm-pb">${esc(t("ob.start"))}</div></div></div>
<div class="idm-addr"></div><div class="idm-load"></div>
<div class="idm-tb">${tb(26, "M15 5l-7 7 7 7")}${tb(78, "M9 5l7 7-7 7", "idm-dis")}${tb(130, "M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1")}${tb(182, "M5 4h14v17l-7-4-7 4z")}${tb(234, "M8 3h12v12M4 6h13v13H4z")}</div>
</div>
<div class="idm-l idm-dim"></div>
<div class="idm-l idm-shl"><div class="idm-sheet"><div class="idm-sin">
${idmLogo("idm-sh-logo")}<div class="idm-sh-n">My Phizyo</div><div class="idm-sh-u">${host}</div>
<div class="idm-circ">${circ}</div>${rows}
</div></div></div>
<div class="idm-l idm-dlg"><div class="idm-dh idm-cancel">${esc(t("cancel"))}</div><div class="idm-dh idm-dt">${esc(t("ht.l.addHome"))}</div><div class="idm-dh idm-addb">${esc(t("ht.l.add"))}</div>
<div class="idm-fc">${idmLogo("idm-fc-logo")}<div class="idm-fc-n">My Phizyo</div><div class="idm-fc-u">${host}</div></div><div class="idm-note">${esc(t("id.dlgNote"))}</div></div>
<div class="idm-l idm-app"><div class="idm-ah">${esc(t("nav.home"))}</div>
<div class="idm-card" style="top:104px;height:112px"><i class="idm-sk" style="inset-inline-start:16px;top:18px;width:70px"></i><i class="idm-sk idm-sk2" style="inset-inline-start:16px;top:42px;width:120px;height:14px"></i><div class="idm-pg"><span></span></div></div>
<div class="idm-card" style="top:232px;height:62px"><i class="idm-sk" style="inset-inline-start:16px;top:16px;width:96px"></i><i class="idm-sk" style="inset-inline-start:16px;top:36px;width:56px;height:8px"></i></div>
<div class="idm-card" style="top:308px;height:62px"><i class="idm-sk" style="inset-inline-start:16px;top:16px;width:84px"></i><i class="idm-sk" style="inset-inline-start:16px;top:36px;width:48px;height:8px"></i></div>
<div class="idm-tab"><i class="on"></i><i></i><i></i></div></div>
<div class="idm-glow idm-g1"></div><div class="idm-glow idm-g2"></div><div class="idm-glow idm-g3"></div>
<div class="idm-rip"></div><div class="idm-fing"></div>
</div>`;
}
function idmLayout(root) {
  const inline = root.classList.contains("is-inline"), R = document.documentElement.dir === "rtl";
  const steps = [0, 1, 2, 3, 4].map((i) => `<button type="button" class="idm-st" data-idm="go:${i}" aria-label="${esc(t("ht.ios." + (i + 1) + ".t"))}"><span>${esc(String(i + 1))}</span></button>`).join("");
  return `${inline ? "" : `<p class="ht-sub idm-sub">${esc(t("ht.ios.sub"))}</p>`}
<div class="idm-stagewrap"><div class="idm-stage" data-idm="toggle" role="img" aria-label="${esc(t("id.label"))}"><div class="idm-scale"><div class="idm-cam"><div class="idm-phone">${idmScreen(R)}</div></div></div><div class="idm-bar"><span></span></div></div>
<button type="button" class="idm-pp" data-idm="toggle" aria-label="${esc(t("id.pause"))}"><svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg><svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button></div>
<div class="idm-steps" role="group" aria-label="${esc(t("ht.nav"))}">${steps}</div>
<div class="idm-cap" aria-live="off"><div class="idm-num"></div><div class="idm-txt"><h3 class="idm-t"></h3><p class="idm-b"></p></div></div>
<div class="idm-warn"><span aria-hidden="true">${ico("info", 18)}</span><div><b>${esc(t("ht.ios.6.t"))}</b><p>${esc(t("ht.ios.6.b"))}</p></div></div>`;
}
function idmDraw(root, tt) {
  const s = root._idm, E = s.E, c = idmSeg(s.track.cam, tt), sc = c[1], R = s.R;
  E.cam.style.transform = `translate(${180 - sc * (c[2] + 50)}px,${320 - sc * (c[3] + 30)}px) scale(${sc})`;
  const f = idmSeg(s.track.fin, tt);
  let ts = 1;
  for (const k of IDM_TAPS) if (tt > k && tt < k + .2) ts = .8;
  E.fing.style.opacity = f[3];
  E.fing.style.transform = `translate(${f[1]}px,${f[2]}px) scale(${ts})`;
  let ro = 0, rs = 1;
  for (const k of IDM_TAPS) if (tt >= k && tt < k + .5) {
    const q = (tt - k) / .5;
    ro = 1 - q;
    rs = 1 + q * 2;
    E.rip.style.left = f[1] + "px";
    E.rip.style.top = f[2] + "px";
  }
  E.rip.style.opacity = ro;
  E.rip.style.transform = `scale(${rs})`;
  const homeVis = tt < 2.7 || tt >= 14.7;
  E.home.style.opacity = homeVis ? 1 : 0;
  E.sb.style.color = tt >= 14.7 ? tt >= 18.7 ? "#111" : "#fff" : homeVis && !(tt >= 2.4 && tt < 14.8) ? "#fff" : "#111";
  const sk = idmE(idmP(tt, 2.4, 3));
  E.saf.style.opacity = tt < 2.4 ? 0 : tt < 14.8 ? Math.min(1, sk * 1.5) : 1 - idmP(tt, 14.8, 15.2);
  E.saf.style.transform = `scale(${tt < 14.8 ? idmL(.2, 1, sk) : 1})`;
  E.saf.style.borderRadius = (tt < 3 ? (1 - sk) * 40 : 0) + "px";
  const url = s.host, n = Math.floor(idmP(tt, 3.3, 4.5) * url.length);
  E.addr.textContent = tt < 3.2 ? t("id.search") : tt < 4.6 ? url.slice(0, n) + (Math.floor(tt * 3) % 2 ? "|" : "") : "\u{1F512} " + url;
  E.addr.style.color = tt < 3.2 ? "#888" : "#111";
  E.load.style.width = (tt > 4.5 && tt < 5 ? idmP(tt, 4.5, 4.9) * 232 : 0) + "px";
  E.page.style.opacity = idmE(idmP(tt, 4.7, 5.1));
  E.g1.style.opacity = tt > 6.7 && tt < 7.35 ? .5 + .5 * Math.sin(tt * 14) : 0;
  const sl = idmE(idmP(tt, 7.4, 8.2)), so = tt > 11.9 ? 1 - idmP(tt, 11.9, 12.2) : 1;
  E.shl.style.opacity = tt < 7.3 ? 0 : so;
  E.sheet.style.transform = `translateY(${340 * (1 - sl)}px)`;
  E.dim.style.opacity = tt < 7.3 ? 0 : .35 * sl * so;
  E.sin.style.transform = `translateY(${-90 * idmE(idmP(tt, 9, 9.9))}px)`;
  E.g2.style.opacity = tt > 10 && tt < 11.3 ? .6 + .4 * Math.sin(tt * 12) : 0;
  const dk = idmE(idmP(tt, 12, 12.45)), dc = tt > 14.5 ? 1 - idmP(tt, 14.5, 14.9) : 1;
  E.dlg.style.opacity = tt < 12 ? 0 : dk * dc;
  E.dlg.style.transform = `translateY(${(1 - dk) * 40}px)`;
  E.g3.style.opacity = tt > 13.2 && tt < 14.05 ? .6 + .4 * Math.sin(tt * 12) : 0;
  const p = idmP(tt, 15.6, 16.1), pp = p < .6 ? idmE(p / .6) * 1.25 : 1.25 - .25 * idmE((p - .6) / .4);
  E.me.style.opacity = tt < 15.6 ? 0 : 1;
  E.me.style.transform = `translate(-50%,-50%) scale(${tt < 15.6 ? 0 : pp})`;
  E.me.style.boxShadow = tt > 16 && tt < 17.4 ? `0 0 ${8 + 6 * Math.sin(tt * 8)}px 3px color-mix(in srgb,var(--accent) 80%,transparent)` : "none";
  E.lbl.style.opacity = idmE(idmP(tt, 15.9, 16.3));
  const ap = idmE(idmP(tt, 18.6, 19.2));
  E.app.style.opacity = tt < 18.6 ? 0 : Math.min(1, ap * 2);
  E.app.style.transform = `scale(${idmL(.2, 1, ap)})`;
  E.app.style.borderRadius = (1 - ap) * 40 + "px";
  const st = idmStep(tt);
  if (st !== s.step) idmSetStep(root, st);
  const a = st === 0 ? 0 : IDM_BOUND[st - 1], b = IDM_BOUND[st], k = Math.min(1, Math.max(0, (tt - a) / (b - a)));
  s.cur.style.setProperty("--p", k.toFixed(3));
  E.bar.style.transform = `scaleX(${(tt / IDM_LEN).toFixed(4)})`;
}
function idmSetStep(root, st) {
  const s = root._idm;
  s.step = st;
  root.querySelectorAll(".idm-st").forEach((b, i) => {
    b.classList.toggle("on", i === st);
    b.classList.toggle("done", i < st);
    b.style.setProperty("--p", i < st ? 1 : 0);
    if (i === st) {
      s.cur = b;
      b.setAttribute("aria-current", "step");
    } else b.removeAttribute("aria-current");
  });
  root.querySelector(".idm-num").textContent = String(st + 1);
  const c = root.querySelector(".idm-cap");
  c.classList.remove("swap");
  void c.offsetWidth;
  c.classList.add("swap");
  root.querySelector(".idm-t").textContent = t("ht.ios." + (st + 1) + ".t");
  root.querySelector(".idm-b").textContent = t("ht.ios." + (st + 1) + ".b");
}
function idmPlayUI(root) {
  const s = root._idm, b = root.querySelector(".idm-pp");
  root.classList.toggle("idm-paused", s.paused);
  b.setAttribute("aria-label", t(s.paused ? "id.play" : "id.pause"));
}
function idmLoop(root, now) {
  const s = root._idm;
  if (!s || !root.isConnected) {
    if (s && s.ro) s.ro.disconnect();
    return;
  }
  const dt = Math.min(.1, (now - s.last) / 1000);
  s.last = now;
  if (!s.paused && !document.hidden && !document.documentElement.classList.contains("is-paused")) s.tp = (s.tp + dt) % IDM_LEN;
  idmDraw(root, s.tp);
  s.raf = requestAnimationFrame((n) => idmLoop(root, n));
}
function idmMount(root) {
  root.innerHTML = idmLayout(root);
  const R = document.documentElement.dir === "rtl", reduced = idmReduced(), stage = root.querySelector(".idm-stage"), q = (c) => root.querySelector(".idm-" + c);
  const E = { cam: q("cam"), fing: q("fing"), rip: q("rip"), home: q("home"), sb: q("sb"), saf: q("saf"), addr: q("addr"), load: q("load"), page: q("page"), g1: q("g1"), g2: q("g2"), g3: q("g3"), shl: q("shl"), sheet: q("sheet"), dim: q("dim"), sin: q("sin"), dlg: q("dlg"), me: q("me"), lbl: q("lbl"), app: q("app"), bar: q("bar").firstElementChild };
  root._idm = { E, R, host: idmHost(), track: idmTrack(R), step: -1, tp: reduced ? IDM_STILL[0] : 0, paused: reduced, last: performance.now(), cur: root.querySelector(".idm-st"), reduced };
  const fit = () => stage.style.setProperty("--s", (stage.clientWidth / 360).toFixed(4));
  fit();
  if (typeof ResizeObserver === "function") {
    root._idm.ro = new ResizeObserver(fit);
    root._idm.ro.observe(stage);
  }
  root.classList.toggle("idm-reduced", reduced);
  idmPlayUI(root);
  idmDraw(root, root._idm.tp);
  if (!reduced) root._idm.raf = requestAnimationFrame((n) => idmLoop(root, n));
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-idm]");
  if (!b) return;
  const root = b.closest(".ht");
  if (!root || !root._idm) return;
  const s = root._idm, p = b.dataset.idm.split(":");
  if (p[0] === "toggle") {
    if (s.reduced) return;
    s.paused = !s.paused;
    s.last = performance.now();
    idmPlayUI(root);
  } else if (p[0] === "go") {
    const i = Number(p[1]);
    s.tp = s.reduced ? IDM_STILL[i] : IDM_START[i];
    s.last = performance.now();
    if (!s.reduced && s.paused) {
      s.paused = false;
      idmPlayUI(root);
    }
    idmDraw(root, s.tp);
  }
});
