(() => {
  if (!window.phizyoDesktop) return;
  const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  let pop = null, anchor = null;
  function close(refocus) {
    if (!pop) return;
    pop.remove();
    pop = null;
    if (refocus && anchor.isConnected) anchor.focus();
  }
  function place() {
    const a = anchor.getBoundingClientRect(), s = pop.style;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const x = Math.max(8, Math.min(document.dir === "rtl" ? a.right - w : a.left, innerWidth - w - 8));
    const y = a.bottom + h + 14 < innerHeight ? a.bottom + 6 : Math.max(8, a.top - h - 6);
    s.left = x + "px";
    s.top = y + "px";
    const r = pop.getBoundingClientRect();
    s.left = x * 2 - r.left + "px";
    s.top = y * 2 - r.top + "px";
  }
  function open(el, cls) {
    close();
    anchor = el;
    pop = document.createElement("div");
    pop.className = "pk-pop " + cls;
    pop.dir = document.documentElement.dir;
    (el.closest("dialog") || document.body).append(pop);
    return pop;
  }
  function btn(text, cls, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = text;
    b.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    };
    return b;
  }
  function emit(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function menu(sel) {
    open(sel, "pk-menu").style.minWidth = sel.offsetWidth + "px";
    [...sel.options].forEach((o) => {
      const b = btn(o.textContent, "pk-opt" + (o.selected ? " on" : ""), () => {
        sel.value = o.value;
        emit(sel);
        close(true);
      });
      b.disabled = o.disabled;
      pop.append(b);
    });
    place();
    (pop.querySelector(".on") || pop.firstChild)?.focus();
  }
  function calendar(input, trigger) {
    const type = input.type, raw = input.value;
    const [datePart, timePart] = type === "time" ? ["", raw] : raw.split("T");
    let picked = datePart || "";
    let [hh, mm] = (timePart || "09:00").split(":").map(Number);
    const view = picked ? new Date(picked + "T12:00") : new Date();
    view.setDate(1);
    open(trigger, "pk-cal");
    const commit = (value) => {
      input.value = value;
      emit(input);
      close(true);
    };
    const result = () => type === "time" ? `${pad(hh)}:${pad(mm)}` : type === "date" ? picked : `${picked || iso(new Date())}T${pad(hh)}:${pad(mm)}`;
    const shift = (months) => {
      view.setMonth(view.getMonth() + months);
      draw();
    };
    function draw() {
      pop.textContent = "";
      if (type !== "time") {
        const head = document.createElement("div");
        head.className = "pk-head";
        const title = document.createElement("span");
        title.textContent = view.toLocaleDateString(loc(), { month: "long" });
        const year = document.createElement("input");
        year.className = "pk-num";
        year.inputMode = "numeric";
        year.maxLength = 4;
        year.value = view.getFullYear();
        year.oninput = (e) => e.stopPropagation();
        year.onchange = (e) => {
          e.stopPropagation();
          const n = Number(year.value);
          if (n > 1899 && n < 2101) view.setFullYear(n);
          draw();
        };
        head.append(btn("‹", "pk-nav", () => shift(-1)), title, year, btn("›", "pk-nav", () => shift(1)));
        const grid = document.createElement("div");
        grid.className = "pk-grid";
        const order = weekOrder();
        order.forEach((i) => {
          const s = document.createElement("small");
          s.textContent = dayName(i, "narrow");
          grid.append(s);
        });
        const blank = (view.getDay() - order[0] + 7) % 7;
        for (let i = 0; i < blank; i++) grid.append(document.createElement("span"));
        const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
        const today = iso(new Date());
        for (let d = 1; d <= days; d++) {
          const key = iso(new Date(view.getFullYear(), view.getMonth(), d));
          const b = btn(d, "pk-day" + (key === picked ? " on" : "") + (key === today ? " now" : ""), () => {
            picked = key;
            type === "date" ? commit(key) : draw();
          });
          b.disabled = !!input.min && key < input.min.slice(0, 10);
          grid.append(b);
        }
        pop.append(head, grid);
      }
      if (type !== "date") {
        const row = document.createElement("div");
        row.className = "pk-time";
        row.dir = "ltr";
        const num = (value, max, set) => {
          const n = document.createElement("input");
          n.type = "number";
          n.className = "pk-num";
          n.min = 0;
          n.max = max;
          n.value = pad(value);
          n.oninput = (e) => {
            e.stopPropagation();
            set(Math.max(0, Math.min(max, Number(n.value) || 0)));
          };
          n.onchange = (e) => e.stopPropagation();
          return n;
        };
        row.append(num(hh, 23, (v) => hh = v), ":", num(mm, 59, (v) => mm = v));
        pop.append(row);
      }
      const foot = document.createElement("div");
      foot.className = "pk-foot";
      const todayText = new Intl.RelativeTimeFormat(loc(), { numeric: "auto" }).format(0, "day");
      if (type !== "time") foot.append(btn(todayText, "pk-act", () => {
        picked = iso(new Date());
        type === "date" ? commit(picked) : (view.setTime(Date.now()), view.setDate(1), draw());
      }));
      foot.append(btn("✕", "pk-act", () => commit("")));
      if (type !== "date") foot.append(btn("✓", "pk-act main", () => commit(result())));
      pop.append(foot);
      place();
    }
    draw();
  }
  function enhance(input) {
    if (input.dataset.pk) return;
    input.dataset.pk = "1";
    const trigger = btn("", "pk-btn", () => calendar(input, trigger));
    const paint = () => {
      const v = proto.get.call(input);
      const d = v ? new Date(input.type === "time" ? "2000-01-01T" + v : input.type === "date" ? v + "T12:00" : v) : null;
      const opts = input.type === "time" ? { hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "long", year: "numeric", ...input.type === "date" ? {} : { hour: "numeric", minute: "2-digit" } };
      trigger.textContent = d && !isNaN(d) ? d.toLocaleString(loc(), opts) : "—";
    };
    Object.defineProperty(input, "value", { configurable: true, get: () => proto.get.call(input), set: (v) => {
      proto.set.call(input, v);
      paint();
    } });
    input.addEventListener("change", paint);
    input.addEventListener("focus", () => trigger.focus());
    input.classList.add("pk-src");
    input.tabIndex = -1;
    input.after(trigger);
    input.labels?.forEach((l) => l.addEventListener("click", (e) => {
      e.preventDefault();
      trigger.focus();
    }));
    paint();
  }
  const scan = () => document.querySelectorAll("input[type=date]:not([data-pk]),input[type=datetime-local]:not([data-pk]),input[type=time]:not([data-pk])").forEach(enhance);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
  const isSelect = (el) => el instanceof HTMLSelectElement && !el.multiple && !el.disabled;
  document.addEventListener("mousedown", (e) => {
    if (pop && !pop.contains(e.target)) close();
    if (e.button === 0 && isSelect(e.target)) {
      e.preventDefault();
      e.target.focus();
      menu(e.target);
    }
  }, true);
  window.addEventListener("keydown", (e) => {
    if (pop && (e.key === "Escape" || e.key === "Tab")) {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (pop && pop.contains(e.target) && (e.key === "ArrowDown" || e.key === "ArrowUp") && e.target.classList.contains("pk-opt")) {
      e.preventDefault();
      (e.key === "ArrowDown" ? e.target.nextElementSibling : e.target.previousElementSibling)?.focus();
    } else if (isSelect(e.target) && ["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      menu(e.target);
    }
  }, true);
  window.addEventListener("resize", () => close());
  window.addEventListener("scroll", (e) => {
    if (pop && !pop.contains(e.target)) close();
  }, true);
})();
