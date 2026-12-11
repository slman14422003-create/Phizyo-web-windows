(function() {
  const d = document.documentElement, ua = navigator.userAgent;
  if (/iP(hone|ad|od)/.test(ua) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) {
    d.classList.add("is-ios");
    if (navigator.standalone === true || matchMedia("(display-mode: standalone)").matches) d.classList.add("is-standalone");
  }
  if ("showPopover" in HTMLElement.prototype) return;
  d.classList.add("no-popover");
  const E = Element.prototype, m = E.matches, c = E.closest, fix = (s) => typeof s === "string" ? s.replace(/:popover-open/g, ".popover-open") : s;
  E.matches = function(s) {
    return m.call(this, fix(s));
  };
  E.closest = function(s) {
    return c.call(this, fix(s));
  };
  const emit = (el, o, n) => {
    const e = new Event("toggle");
    e.oldState = o;
    e.newState = n;
    el.dispatchEvent(e);
  }, P = HTMLElement.prototype;
  P.showPopover = function() {
    if (this.classList.contains("popover-open")) return;
    this.classList.add("popover-open");
    emit(this, "closed", "open");
  };
  P.hidePopover = function() {
    if (!this.classList.contains("popover-open")) return;
    this.classList.remove("popover-open");
    emit(this, "open", "closed");
  };
  P.togglePopover = function() {
    this.classList.contains("popover-open") ? this.hidePopover() : this.showPopover();
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[popovertarget]");
    if (b) {
      const t = document.getElementById(b.getAttribute("popovertarget"));
      if (t) t.togglePopover();
      return;
    }
    document.querySelectorAll("[popover].popover-open").forEach((p) => {
      if (p.getAttribute("popover") !== "manual" && !p.contains(e.target)) p.hidePopover();
    });
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll("[popover].popover-open").forEach((p) => {
      if (p.getAttribute("popover") !== "manual") p.hidePopover();
    });
  });
})();
