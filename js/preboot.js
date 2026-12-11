(function() {
  try {
    var l = JSON.parse(localStorage.getItem("myphizyo.look") || "null"), d = document.documentElement, D = window.phizyoDesktop;
    if (D && D.isDesktop) d.classList.add("desk");
    if ((!l || typeof l !== "object") && D && /^(ar|en|fa|tr)$/.test(D.hintLang || "")) l = { lang: D.hintLang };
    if (l && typeof l === "object") {
      var th = l.theme === "system" ? matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light" : l.theme;
      if (th === "dark" || th === "light") d.dataset.theme = th;
      if (/^[a-z]+$/.test(l.palette || "")) d.dataset.palette = l.palette;
      if (l.motion === "reduce" || l.motion === "full" || l.motion === "system") d.dataset.motion = l.motion;
      if (/^(ar|en|fa|tr|fr|es|ur)$/.test(l.lang || "")) {
        d.lang = l.lang;
        d.dir = l.lang === "ar" || l.lang === "fa" || l.lang === "ur" ? "rtl" : "ltr";
        window.__lang0 = { l: l.lang, p: fetch("data/i18n/" + l.lang + ".json").then(function(r) {
          return r.ok ? r.json() : null;
        }).catch(function() {
          return null;
        }) };
      }
    }
    if (d.dataset.motion === "reduce" || d.dataset.motion !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches) d.classList.add("no-splash");
  } catch (e) {
  }
})();
if (!window.phizyoDesktop) addEventListener("beforeinstallprompt", function(e) {
  e.preventDefault();
  window.__bip = e;
  dispatchEvent(new Event("phz-bip"));
});
(function() {
  if (window.phizyoDesktop) return;
  var stop = function(e) {
    if (e.cancelable) e.preventDefault();
  };
  ["gesturestart", "gesturechange", "gestureend"].forEach(function(n) {
    document.addEventListener(n, stop, { passive: false });
  });
  document.addEventListener("touchmove", function(e) {
    if (e.touches && e.touches.length > 1) stop(e);
  }, { passive: false });
  document.addEventListener("wheel", function(e) {
    if (e.ctrlKey) stop(e);
  }, { passive: false });
  document.addEventListener("keydown", function(e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "+" || e.key === "-" || e.key === "=" || e.key === "_" || e.key === "0")) stop(e);
  });
})();
