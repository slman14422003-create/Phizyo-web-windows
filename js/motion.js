(function() {
  const SEL = ".gd-card,.entity-card,.pl-card,.proto-card,.stat,.list-row,.empty,.detail-section,.set-group,.panel,.cards-grid>*,.stats-grid>*,.today-card,.home-section>*";
  const off = () => {
    const d = document.documentElement.dataset.motion;
    return d === "reduce" || d !== "full" && matchMedia("(prefers-reduced-motion:reduce)").matches;
  };
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.remove("mo-hold");
      e.target.classList.add("mo-rise", "mo-seen");
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 }) : null;
  let q = /* @__PURE__ */ new Set(), raf = 0;
  function flush() {
    raf = 0;
    const list = [...q];
    q.clear();
    if (off()) {
      return;
    }
    let n = 0;
    list.forEach((el) => {
      if (!el.isConnected || el.dataset.mo) return;
      el.dataset.mo = "1";
      const r = el.getBoundingClientRect(), inView = r.top < innerHeight * 0.98 && r.bottom > 0;
      if (inView || !io) {
        if (n >= 6) return;
        el.style.setProperty("--mo-i", n++);
        el.classList.add("mo-rise", "mo-anim");
        el.addEventListener("animationend", () => el.classList.remove("mo-anim"), { once: true });
      } else {
        el.classList.add("mo-hold");
        io.observe(el);
      }
    });
  }
  function enqueue(el) {
    if (el.nodeType !== 1) return;
    if (el.matches && el.matches(SEL)) q.add(el);
    if (el.querySelectorAll) el.querySelectorAll(SEL).forEach((x) => q.add(x));
    if (q.size && !raf) raf = requestAnimationFrame(flush);
  }
  function watch() {
    const app = document.getElementById("app");
    if (!app) return;
    enqueue(app);
    new MutationObserver((ms) => {
      ms.forEach((m) => m.addedNodes.forEach(enqueue));
    }).observe(app, { childList: true, subtree: true });
  }
  if (document.readyState !== "loading") watch();
  else document.addEventListener("DOMContentLoaded", watch);
  const seenCounts = /* @__PURE__ */ new Set();
  const countUp = (el) => {
    const key = el.dataset.cuKey, to = Number(el.dataset.countup);
    if (!key || seenCounts.has(key) || !to) return;
    seenCounts.add(key);
    if (off()) return;
    const t0 = performance.now(), dur = 800, ease = (x) => 1 - Math.pow(1 - x, 3);
    const step = (now) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (now - t0) / dur);
      el.firstChild.nodeValue = money(to * ease(k));
      if (k < 1) requestAnimationFrame(step);
    };
    el.firstChild.nodeValue = money(0);
    requestAnimationFrame(step);
  };
  new MutationObserver((ms) => ms.forEach((x) => x.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.matches("[data-countup]")) countUp(n);
    n.querySelectorAll("[data-countup]").forEach(countUp);
  }))).observe(document.body, { childList: true, subtree: true });
  const RIP = ".btn,.pg-save,.cf-chip,.cf-sb,.tab,.sheet-item,.chip";
  document.addEventListener("pointerdown", (e) => {
    if (off() || e.button > 0) return;
    const b = e.target.closest && e.target.closest(RIP);
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2, x = e.clientX - r.left - s / 2, y = e.clientY - r.top - s / 2, sp = document.createElement("span");
    sp.className = "mo-ripple";
    sp.style.cssText = `width:${s}px;height:${s}px;left:${x}px;top:${y}px`;
    b.append(sp);
    sp.addEventListener("animationend", () => sp.remove(), { once: true });
    setTimeout(() => sp.remove(), 900);
  }, { passive: true });
  const fab = () => document.getElementById("fab");
  addEventListener("load", () => {
    const f = fab();
    if (f && !off()) {
      f.classList.add("mo-attn");
      setTimeout(() => f.classList.remove("mo-attn"), 5200);
    }
  });
})();
