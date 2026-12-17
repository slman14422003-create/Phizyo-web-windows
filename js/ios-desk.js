(() => {
  if (!window.phizyoDesktop) return;
  if ((navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 8) <= 2) document.documentElement.classList.add("lite");
  const bar = document.createElement("div");
  bar.className = "win-ctl";
  [["⛶", "F11", () => window.phizyoDesktop.toggleFullscreen?.()], ["✕", "Alt+F4", () => window.close()]].forEach(([text, title, fn]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.onclick = fn;
    bar.append(b);
  });
  document.body.append(bar);
  if (typeof dskStart !== "function") return;
  const start = dskStart;
  dskStart = (...args) => {
    start(...args);
    try {
      if (!localStorage.getItem("myphizyo.themeAuto")) {
        localStorage.setItem("myphizyo.themeAuto", "1");
        db.settings.theme = "system";
        save();
        setTheme();
      }
    } catch {
    }
  };
})();
