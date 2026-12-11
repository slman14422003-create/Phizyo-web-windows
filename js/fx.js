(function() {
  const root = document.documentElement;
  const off = () => {
    const d = root.dataset.motion;
    return d === "reduce" || d !== "full" && matchMedia("(prefers-reduced-motion:reduce)").matches;
  };
  const syncOn = () => root.classList.toggle("fx-on", !off());
  syncOn();
  new MutationObserver(syncOn).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
  try {
    matchMedia("(prefers-reduced-motion:reduce)").addEventListener("change", syncOn);
  } catch {
  }
  const raf = (fn) => {
    let id = 0;
    return () => {
      if (id) return;
      id = requestAnimationFrame(() => {
        id = 0;
        fn();
      });
    };
  };
  const ROWS = ".tl-row,.up-row,.ap-row,.tr-row,.pr-row,.set-row,.person-avatar,.up-av,.kv,.dt-row,.pf-row";
  const boot = () => {
    const app = document.getElementById("app"), fnav = document.getElementById("fnav"), top = document.getElementById("topbar"), title = document.getElementById("pageTitle"), mroot = document.getElementById("modalRoot"), menu = document.getElementById("acctMenu");
    if (!document.querySelector(".fx-aura")) document.body.insertAdjacentHTML("afterbegin", '<div class="fx-aura" aria-hidden="true"><i></i><i></i><i></i></div>');
    let freshTimer = 0;
    const fresh = () => {
      if (!app || off()) return;
      let n = 0;
      app.querySelectorAll(ROWS).forEach((el) => {
        el.style.setProperty("--fx-i", Math.min(n++, 12));
      });
      app.classList.remove("fx-fresh");
      void app.offsetWidth;
      app.classList.add("fx-fresh");
      clearTimeout(freshTimer);
      freshTimer = setTimeout(() => app.classList.remove("fx-fresh"), 1400);
    };
    if (title) {
      let last = title.textContent;
      new MutationObserver(() => {
        const now = title.textContent;
        if (now === last) return;
        last = now;
        fresh();
        if (off()) return;
        title.classList.remove("fx-swap");
        void title.offsetWidth;
        title.classList.add("fx-swap");
      }).observe(title, { childList: true, characterData: true, subtree: true });
      fresh();
    }
    const placeNav = () => {
      const bar = fnav && fnav.querySelector(".fnav-bar");
      if (!bar) return;
      const a = bar.querySelector(".fnav-item.active");
      if (!a) {
        bar.classList.remove("fx-ind", "fx-ind-go");
        return;
      }
      const f = bar.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (!r.width || !f.width) return;
      const first = !bar.classList.contains("fx-ind");
      bar.style.setProperty("--fx-nx", Math.round(r.left - f.left - bar.clientLeft) + "px");
      bar.style.setProperty("--fx-ny", Math.round(r.top - f.top - bar.clientTop) + "px");
      bar.style.setProperty("--fx-nw", Math.round(r.width) + "px");
      bar.style.setProperty("--fx-nh", Math.round(r.height) + "px");
      bar.classList.add("fx-ind");
      if (first) {
        void bar.offsetWidth;
        requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add("fx-ind-go")));
      }
    };
    const placeNavQ = raf(placeNav);
    if (fnav) {
      new MutationObserver(placeNavQ).observe(fnav, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
      addEventListener("resize", placeNavQ);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeNavQ);
      placeNavQ();
    }
    const SEGS = ".pg-seg,.am-seg,.seg-tabs";
    const segMemo = {};
    const segVars = (g, v) => {
      g.style.setProperty("--fx-sx", v.x + "px");
      g.style.setProperty("--fx-sy", v.y + "px");
      g.style.setProperty("--fx-sw", v.w + "px");
      g.style.setProperty("--fx-sh", v.h + "px");
    };
    const placeSeg = (g) => {
      const b = g.querySelector('[aria-selected="true"],[aria-pressed="true"]');
      if (!b || !g.isConnected) {
        g.classList.remove("fx-seg-on");
        return;
      }
      const gr = g.getBoundingClientRect(), br = b.getBoundingClientRect();
      if (!br.width) return;
      const cs = getComputedStyle(g), bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
      const cur = { x: Math.round(br.left - gr.left - bl), y: Math.round(br.top - gr.top - bt), w: Math.round(br.width), h: Math.round(br.height) };
      const c0 = g.classList[0], key = c0 + ":" + [...document.getElementsByClassName(c0)].indexOf(g), prev = segMemo[key];
      segMemo[key] = { ...cur, t: Date.now() };
      const first = !g.classList.contains("fx-seg");
      if (!first) {
        segVars(g, cur);
        return;
      }
      g.classList.add("fx-seg", "fx-seg-on");
      if (prev && Date.now() - prev.t < 2500 && !off() && (prev.x !== cur.x || prev.w !== cur.w)) {
        segVars(g, prev);
        void g.offsetWidth;
        requestAnimationFrame(() => {
          g.classList.add("fx-seg-go");
          segVars(g, cur);
        });
        return;
      }
      segVars(g, cur);
      void g.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add("fx-seg-go")));
    };
    const placeSegs = raf(() => document.querySelectorAll(SEGS).forEach(placeSeg));
    const watch = (el, attrs) => {
      if (!el) return;
      new MutationObserver((ms) => {
        if (ms.some((m) => m.type === "attributes" || m.addedNodes.length)) placeSegs();
      }).observe(el, { childList: true, subtree: true, attributes: attrs, attributeFilter: ["aria-selected", "aria-pressed"] });
    };
    watch(app, true);
    watch(mroot, true);
    addEventListener("resize", placeSegs);
    placeSegs();
    if (mroot) {
      new MutationObserver((ms) => {
        if (off()) return;
        ms.forEach((m) => m.addedNodes.forEach((d) => {
          if (d.nodeType !== 1) return;
          d.querySelectorAll(".modal-body>*").forEach((el, i) => el.style.setProperty("--fx-i", Math.min(i, 10)));
        }));
      }).observe(mroot, { childList: true });
    }
    if (menu) {
      menu.addEventListener("toggle", (e) => {
        if (e.newState !== "open") return;
        [...menu.children].forEach((el, i) => el.style.setProperty("--fx-i", Math.min(i, 10)));
      });
    }
    let sy = 0, stuck = false;
    const onScroll = raf(() => {
      sy = window.scrollY || 0;
      const s = sy > 8;
      if (s !== stuck && top) {
        stuck = s;
        top.classList.toggle("fx-stuck", s);
      }
    });
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    if (matchMedia("(hover:hover)").matches) {
      const CARD = ".entity-card,.pl-card,.proto-card,.stat,.set-card,.list-row,.dh-panel";
      let tgt = null, pos = null;
      const paint = raf(() => {
        if (!tgt || !pos) return;
        const r = tgt.getBoundingClientRect();
        tgt.style.setProperty("--fx-mx", Math.round(pos.x - r.left) + "px");
        tgt.style.setProperty("--fx-my", Math.round(pos.y - r.top) + "px");
      });
      document.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || off()) return;
        const c = e.target.closest && e.target.closest(CARD);
        if (!c) return;
        tgt = c;
        pos = { x: e.clientX, y: e.clientY };
        paint();
      }, { passive: true });
    }
  };
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
