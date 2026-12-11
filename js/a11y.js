(function() {
  const LISTS = ".pg-seg,.seg-tabs,.tabs:not(.ftabs)";
  let raf = 0;
  const rove = () => {
    raf = 0;
    document.querySelectorAll("[role=tablist]").forEach((list) => {
      const tabs = [...list.querySelectorAll(":scope > [role=tab]")];
      if (!tabs.length) return;
      const cur = tabs.find((x) => x.getAttribute("aria-selected") === "true") || tabs[0];
      tabs.forEach((x) => {
        const v = x === cur ? "0" : "-1";
        if (x.getAttribute("tabindex") !== v) x.setAttribute("tabindex", v);
      });
    });
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(rove);
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
  schedule();
  document.addEventListener("keydown", (e) => {
    const tab = e.target.closest && e.target.closest("[role=tab]");
    if (!tab || e.altKey || e.ctrlKey || e.metaKey) return;
    const list = tab.parentElement;
    if (!list || !list.matches(LISTS)) return;
    const tabs = [...list.querySelectorAll(":scope > [role=tab]")], i = tabs.indexOf(tab), rtl = getComputedStyle(list).direction === "rtl";
    let n = -1;
    if (e.key === "ArrowRight") n = i + (rtl ? -1 : 1);
    else if (e.key === "ArrowLeft") n = i + (rtl ? 1 : -1);
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    else return;
    n = (n + tabs.length) % tabs.length;
    e.preventDefault();
    const lists = [...document.querySelectorAll("[role=tablist]")], li = lists.indexOf(list);
    tabs[n].focus({ preventScroll: true });
    tabs[n].click();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const nl = document.querySelectorAll("[role=tablist]")[li], nt = nl && nl.querySelectorAll(":scope > [role=tab]")[n];
      if (nt && document.activeElement !== nt) nt.focus({ preventScroll: true });
    }));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const sheet = document.querySelector("#qaRoot .qa-sheet");
    if (!sheet) return;
    const items = [...sheet.querySelectorAll(".qa-item")];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (!e.shiftKey && (i === -1 || i === items.length - 1)) {
      e.preventDefault();
      items[0].focus();
    }
  });
})();
