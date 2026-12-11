(function(root) {
  "use strict";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const subtle = () => root.crypto && root.crypto.subtle;
  const FORMAT = "PHZE", VERSION = 1, ITER = 31e4, ITER_MIN = 1e5, ITER_MAX = 2e6;
  function b64(buf) {
    const a = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768));
    return btoa(s);
  }
  function unb64(s) {
    const bin = atob(String(s));
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  async function deriveKey(password, salt, iter, usage) {
    const base = await subtle().importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    return subtle().deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, usage);
  }
  const headerOf = (e) => JSON.stringify({ format: e.format, v: e.v, kdf: { name: e.kdf.name, hash: e.kdf.hash, iter: e.kdf.iter, salt: e.kdf.salt }, cipher: { name: e.cipher.name, iv: e.cipher.iv }, meta: e.meta });
  async function encryptBackup(obj, password, iter) {
    if (!subtle()) throw new Error("nocrypto");
    iter = iter || ITER;
    const salt = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12));
    const meta = { exportedAt: (/* @__PURE__ */ new Date()).toISOString(), patients: (obj.patients || []).length, cases: (obj.cases || []).length, programs: (obj.programs || []).length };
    const env = { format: FORMAT, v: VERSION, kdf: { name: "PBKDF2", hash: "SHA-256", iter, salt: b64(salt) }, cipher: { name: "AES-GCM", iv: b64(iv) }, meta };
    const key = await deriveKey(password, salt, iter, ["encrypt"]);
    const ct = await subtle().encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(headerOf(env)) }, key, enc.encode(JSON.stringify(obj)));
    env.ct = b64(ct);
    return env;
  }
  function validateEnvelope(e) {
    if (!e || typeof e !== "object" || e.format !== FORMAT) throw new Error("format");
    if (!Number.isInteger(e.v) || e.v < 1) throw new Error("format");
    if (e.v > VERSION) throw new Error("newer");
    const k = e.kdf, c = e.cipher;
    if (!k || k.name !== "PBKDF2" || k.hash !== "SHA-256" || !Number.isInteger(k.iter) || k.iter < ITER_MIN || k.iter > ITER_MAX) throw new Error("format");
    if (!c || c.name !== "AES-GCM" || typeof k.salt !== "string" || typeof c.iv !== "string" || typeof e.ct !== "string") throw new Error("format");
    if (unb64(k.salt).length !== 16 || unb64(c.iv).length !== 12) throw new Error("format");
    if (e.ct.length < 24 || e.ct.length > 90 * 1048576) throw new Error("format");
    if (!e.meta || typeof e.meta !== "object") throw new Error("format");
  }
  async function decryptBackup(env, password) {
    if (!subtle()) throw new Error("nocrypto");
    validateEnvelope(env);
    const key = await deriveKey(password, unb64(env.kdf.salt), env.kdf.iter, ["decrypt"]);
    let pt;
    try {
      pt = await subtle().decrypt({ name: "AES-GCM", iv: unb64(env.cipher.iv), additionalData: enc.encode(headerOf(env)) }, key, unb64(env.ct));
    } catch {
      throw new Error("wrong");
    }
    const obj = JSON.parse(dec.decode(pt));
    if (!obj || !Array.isArray(obj.patients) || !Array.isArray(obj.cases) || !Array.isArray(obj.programs)) throw new Error("schema");
    const m = env.meta;
    if (Number(m.patients) !== obj.patients.length || Number(m.cases) !== obj.cases.length || Number(m.programs) !== obj.programs.length) throw new Error("schema");
    return obj;
  }
  function passwordScore(p) {
    p = String(p || "");
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return p.length < 8 ? Math.min(s, 1) : s;
  }
  const PIN_ITER = 21e4;
  async function pinHash(pin, salt, iter) {
    const base = await subtle().importKey("raw", enc.encode("phz-pin:" + pin), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, 256));
  }
  function sameBytes(a, b) {
    if (a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
    return d === 0;
  }
  const delayFor = (fails) => fails < 5 ? 0 : [30, 60, 300, 900][Math.min(fails - 5, 3)] * 1e3;
  const Sec = { FORMAT, VERSION, ITER, encryptBackup, decryptBackup, validateEnvelope, passwordScore, pinHash, sameBytes, delayFor, b64, unb64 };
  root.PhzSec = Sec;
  if (typeof document === "undefined" || !root.document) return;
  const LK = "myphizyo.lock", COVER_GRACE = 6e4, IDLE_MS = 3e5;
  const rdLock = () => {
    try {
      const o = JSON.parse(localStorage.getItem(LK) || "null");
      return o && o.hash && o.salt ? o : null;
    } catch {
      return null;
    }
  };
  const wrLock = (o) => {
    try {
      if (o) localStorage.setItem(LK, JSON.stringify(o));
      else localStorage.removeItem(LK);
      return true;
    } catch {
      return false;
    }
  };
  const lockOn = () => !!rdLock();
  const T = (k, p) => typeof t === "function" ? t(k, p) : k;
  async function makeLock(pin) {
    const salt = root.crypto.getRandomValues(new Uint8Array(16)), h = await pinHash(pin, salt, PIN_ITER);
    return { v: 1, salt: b64(salt), hash: b64(h), iter: PIN_ITER, fails: 0, until: 0 };
  }
  async function checkPin(pin) {
    const st = rdLock();
    if (!st) return true;
    const h = await pinHash(pin, unb64(st.salt), st.iter || PIN_ITER);
    return sameBytes(h, unb64(st.hash));
  }
  let el = null, locked = false, hiddenAt = 0, lastActive = Date.now(), tick = 0;
  const openEl = () => {
    if (!el.open) {
      try {
        el.showModal();
      } catch {
        el.setAttribute("open", "");
      }
    }
  };
  function build() {
    el = document.createElement("dialog");
    el.id = "lockScreen";
    el.className = "lock-screen";
    el.setAttribute("aria-labelledby", "lkTitle");
    el.innerHTML = `<div class="lock-card"><div class="lock-logo" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 25h9l5-12 8 24 6-17 4 5h7"/></svg></div><h2 id="lkTitle" class="lock-title"></h2><p class="lock-sub" id="lkSub"></p><label class="sr-only" for="lkPin"></label><input id="lkPin" class="lock-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" pattern="[0-9]*" dir="ltr"><p class="lock-err" id="lkErr" role="alert"></p><button type="button" class="btn lock-go" id="lkGo"></button><button type="button" class="link-btn lock-forgot" id="lkForgot"></button><div class="lock-wipe" id="lkWipe" hidden><p class="hint" id="lkWipeHint"></p><input id="lkWipeIn" class="lock-pin" type="text" autocomplete="off" dir="auto"><button type="button" class="btn danger-solid lock-go" id="lkWipeGo"></button></div></div>`;
    document.body.append(el);
    el.addEventListener("cancel", (e) => e.preventDefault());
    el.addEventListener("click", (e) => {
      const id = e.target.closest("button") && e.target.closest("button").id;
      if (id === "lkGo") tryUnlock();
      else if (id === "lkForgot") {
        el.querySelector("#lkWipe").hidden = false;
        el.querySelector("#lkWipeIn").focus();
      } else if (id === "lkWipeGo") wipe();
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        if (e.target.id === "lkPin") tryUnlock();
        else if (e.target.id === "lkWipeIn") wipe();
      } else if (e.key === "Tab") {
        const f = [...el.querySelectorAll("input,button")].filter((x) => !x.hidden && x.offsetParent !== null && !x.disabled);
        if (!f.length) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    });
    el.querySelector("#lkPin").addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/\D/g, "");
      el.querySelector("#lkErr").textContent = "";
    });
  }
  function label() {
    if (!el) return;
    el.querySelector("#lkTitle").textContent = T("lock.enter");
    el.querySelector("#lkSub").textContent = T("lock.sub");
    el.querySelector("label").textContent = T("lock.pin");
    el.querySelector("#lkGo").textContent = T("lock.unlock");
    el.querySelector("#lkForgot").textContent = T("lock.forgot");
    el.querySelector("#lkWipeHint").textContent = T("lock.wipeHint", { w: T("lock.wipeWord") });
    el.querySelector("#lkWipeGo").textContent = T("lock.wipeBtn");
  }
  function showLock() {
    if (!lockOn()) return;
    if (!el) build();
    locked = true;
    label();
    el.classList.remove("is-cover");
    openEl();
    el.querySelector(".lock-card").hidden = false;
    el.querySelector("#lkPin").value = "";
    el.querySelector("#lkErr").textContent = "";
    el.querySelector("#lkWipe").hidden = true;
    countdown();
    setTimeout(() => {
      try {
        el.querySelector("#lkPin").focus({ preventScroll: true });
      } catch {
      }
    }, 50);
  }
  function showCover() {
    if (!lockOn() || locked) return;
    if (!el) build();
    label();
    el.classList.add("is-cover");
    openEl();
    el.querySelector(".lock-card").hidden = true;
  }
  function hideLock() {
    locked = false;
    lastActive = Date.now();
    clearInterval(tick);
    if (el) {
      const done = () => {
        try {
          el.close();
        } catch {
        }
        el.removeAttribute("open");
        el.classList.remove("is-cover", "is-leaving");
      };
      const dm = document.documentElement.dataset.motion;
      const still = dm === "reduce" || dm !== "full" && matchMedia("(prefers-reduced-motion:reduce)").matches;
      if (still || !el.open) done();
      else {
        el.classList.add("is-leaving");
        setTimeout(done, 220);
      }
    }
  }
  function countdown() {
    clearInterval(tick);
    const st = rdLock();
    if (!st || !el) return;
    const go = el.querySelector("#lkGo"), inp = el.querySelector("#lkPin"), err2 = el.querySelector("#lkErr");
    const upd = () => {
      const left = Math.ceil(((st.until || 0) - Date.now()) / 1e3);
      if (left > 0) {
        go.disabled = true;
        inp.disabled = true;
        err2.textContent = T("lock.wait", { s: left });
      } else {
        go.disabled = false;
        inp.disabled = false;
        if (err2.dataset.w === "1") {
          err2.textContent = "";
          err2.dataset.w = "";
        }
        clearInterval(tick);
      }
      if (left > 0) err2.dataset.w = "1";
    };
    upd();
    if ((st.until || 0) > Date.now()) tick = setInterval(upd, 500);
  }
  let trying = false;
  async function tryUnlock() {
    if (trying) return;
    const st = rdLock();
    if (!st) {
      hideLock();
      return;
    }
    if ((st.until || 0) > Date.now()) return countdown();
    const inp = el.querySelector("#lkPin"), err2 = el.querySelector("#lkErr"), pin = inp.value;
    if (pin.length < 4) {
      err2.textContent = T("lock.err.len");
      return;
    }
    trying = true;
    try {
      if (await checkPin(pin)) {
        st.fails = 0;
        st.until = 0;
        wrLock(st);
        hideLock();
        return;
      }
      st.fails = (st.fails || 0) + 1;
      st.until = Date.now() + delayFor(st.fails);
      wrLock(st);
      inp.value = "";
      err2.textContent = T("lock.err.wrong");
      const card = el.querySelector(".lock-card");
      if (card) {
        card.classList.remove("is-shake");
        void card.offsetWidth;
        card.classList.add("is-shake");
        card.addEventListener("animationend", () => card.classList.remove("is-shake"), { once: true });
      }
      if (st.until > Date.now()) countdown();
      else inp.focus();
    } finally {
      trying = false;
    }
  }
  async function wipe() {
    const v = el.querySelector("#lkWipeIn").value.trim();
    if (v !== T("lock.wipeWord")) return;
    try {
      if (typeof idb !== "undefined" && idb) idb.close();
    } catch {
    }
    try {
      if (typeof filesDb !== "undefined" && filesDb) filesDb.close();
    } catch {
    }
    const names = ["myphizyo", "MyPhizyoFiles"];
    try {
      if (indexedDB.databases) {
        const l = await indexedDB.databases();
        l.forEach((d) => d.name && !names.includes(d.name) && names.push(d.name));
      }
    } catch {
    }
    await Promise.all(names.map((n) => new Promise((r) => {
      try {
        const q = indexedDB.deleteDatabase(n);
        q.onsuccess = q.onerror = q.onblocked = () => r();
      } catch {
        r();
      }
    })));
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
    }
    location.reload();
  }
  document.addEventListener("visibilitychange", () => {
    if (!lockOn()) return;
    if (document.hidden) {
      hiddenAt = Date.now();
      showCover();
    } else if (!locked) {
      if (Date.now() - hiddenAt > COVER_GRACE) showLock();
      else hideLock();
    }
  });
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => document.addEventListener(ev, () => {
    if (!locked) lastActive = Date.now();
  }, { capture: true, passive: true }));
  setInterval(() => {
    if (lockOn() && !locked && !document.hidden && Date.now() - lastActive > IDLE_MS) showLock();
  }, 15e3);
  root.lockNow = showLock;
  if (lockOn()) showCover();
  root.lockStart = () => {
    if (lockOn()) showLock();
  };
  const err = (m, msg) => {
    const e = m.el.querySelector(".sec-err");
    if (e) {
      e.textContent = msg;
      e.hidden = !msg;
    }
  };
  const secErr = '<p class="sec-err" role="alert" hidden></p>';
  const pinField = (id, l, ac) => `<div class="field"><label for="${id}">${l}</label><input id="${id}" type="password" inputmode="numeric" autocomplete="${ac || "off"}" maxlength="8" pattern="[0-9]*" dir="ltr"></div>`;
  function openLockSetup(change) {
    const has = lockOn();
    const body = `<form class="form-grid" novalidate>${has ? pinField("lsCur", T("lock.cur")) : ""}${pinField("lsNew", T("lock.new"), "new-password")}${pinField("lsNew2", T("lock.new2"), "new-password")}</form><p class="hint">${T("lock.note")}</p>${secErr}`;
    const m = openModal(T(change ? "lock.change" : "lock.setup"), body, { saveLabel: T("save"), onSave: async (mm) => {
      const g = (id) => mm.el.querySelector("#" + id), a = g("lsNew").value, b = g("lsNew2").value;
      if (has && !await checkPin(g("lsCur").value)) {
        err(mm, T("lock.err.wrong"));
        return;
      }
      if (!/^\d{4,8}$/.test(a)) {
        err(mm, T("lock.err.len"));
        return;
      }
      if (a !== b) {
        err(mm, T("lock.err.match"));
        return;
      }
      const st = await makeLock(a);
      if (!wrLock(st)) {
        toast(T("err.storage"));
        return;
      }
      closeModal(mm);
      toast(T("lock.saved"));
      lastActive = Date.now();
      if (page === "settings") render();
    } });
    return m;
  }
  function openLockOff() {
    const m = openModal(T("lock.disable"), `<form class="form-grid" novalidate>${pinField("lsCur", T("lock.cur"))}</form>${secErr}`, { saveLabel: T("lock.disable"), danger: true, onSave: async (mm) => {
      if (!await checkPin(mm.el.querySelector("#lsCur").value)) {
        err(mm, T("lock.err.wrong"));
        return;
      }
      wrLock(null);
      closeModal(mm);
      toast(T("lock.removed"));
      if (page === "settings") render();
    } });
    return m;
  }
  function openEncExport() {
    if (!subtle()) {
      toast(T("enc.unsupported"));
      return;
    }
    const body = `<form class="form-grid" novalidate><div class="field full"><label for="exPw">${T("enc.pw")}</label><input id="exPw" type="password" autocomplete="new-password" dir="auto"></div><div class="field full"><label for="exPw2">${T("enc.pw2")}</label><input id="exPw2" type="password" autocomplete="new-password" dir="auto"></div></form><div class="pw-meter" id="pwMeter" aria-live="polite"><span class="pw-bar"><i></i></span><b id="pwTxt"></b></div><p class="hint">${T("enc.note")}</p>${secErr}`;
    const m = openModal(T("enc.title"), body, { saveLabel: T("enc.export"), onSave: async (mm) => {
      if (mm.busy) return;
      const g = (id) => mm.el.querySelector("#" + id), a = g("exPw").value, b = g("exPw2").value;
      if (a.length < 8) {
        err(mm, T("enc.err.short"));
        return;
      }
      if (a !== b) {
        err(mm, T("enc.err.match"));
        return;
      }
      mm.busy = true;
      err(mm, "");
      try {
        const now = Date.now(), snap = { ...db, settings: { ...db.settings, lastBackupAt: now }, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), app: "My Phizyo Web" };
        const env = await encryptBackup(snap, a);
        const back = await decryptBackup(env, a);
        if (back.patients.length !== db.patients.length) throw new Error("verify");
        db.settings.lastBackupAt = now;
        save();
        downloadBlob(new Blob([JSON.stringify(env)], { type: "application/json" }), "myphizyo-backup-enc-" + today() + ".json");
        closeModal(mm);
        toast(T("enc.done"));
        if (page === "settings" || page === "home") render();
      } catch {
        err(mm, T("enc.err.fail"));
      } finally {
        mm.busy = false;
      }
    } });
    const pw = m.el.querySelector("#exPw"), bar = m.el.querySelector("#pwMeter .pw-bar i"), txt = m.el.querySelector("#pwTxt");
    pw.addEventListener("input", () => {
      const s = passwordScore(pw.value);
      bar.style.width = (pw.value ? Math.max(12, s * 20) : 0) + "%";
      bar.dataset.s = s <= 1 ? "weak" : s <= 3 ? "ok" : "strong";
      txt.textContent = pw.value ? T("enc.s." + bar.dataset.s) : "";
    });
    return m;
  }
  function askDecrypt(env) {
    return new Promise((res) => {
      let done = false;
      const fin = (v) => {
        if (!done) {
          done = true;
          res(v);
        }
      };
      try {
        validateEnvelope(env);
      } catch (e) {
        toast(T(e.message === "newer" ? "enc.newer" : "backup.invalid"));
        return fin(null);
      }
      if (!subtle()) {
        toast(T("enc.unsupported"));
        return fin(null);
      }
      const mt = env.meta || {};
      const info = T("enc.ask", { p: Number(mt.patients) || 0, d: mt.exportedAt ? fmtDate(Date.parse(mt.exportedAt)) : "\u2014" });
      const m = openModal(T("enc.askTitle"), `<p class="confirm-msg">${esc(info)}</p><form class="form-grid" novalidate><div class="field full"><label for="dxPw">${T("enc.askPw")}</label><input id="dxPw" type="password" autocomplete="current-password" dir="auto"></div></form>${secErr}`, { saveLabel: T("enc.decrypt"), onClose: () => fin(null), onSave: async (mm) => {
        if (mm.busy) return;
        const pw = mm.el.querySelector("#dxPw").value;
        if (!pw) return;
        mm.busy = true;
        err(mm, "");
        try {
          const obj = await decryptBackup(env, pw);
          fin(obj);
          closeModal(mm);
        } catch (e) {
          err(mm, T(e.message === "wrong" ? "enc.wrong" : "backup.invalid"));
        } finally {
          mm.busy = false;
        }
      } });
      void m;
    });
  }
  Sec.askDecrypt = askDecrypt;
  function secRows() {
    const on = lockOn();
    return [
      setRow({ icon: "shield", title: T("lock.row"), sub: T("lock.rowSub"), state: on ? T("lock.on") : T("lock.off"), tone: on ? "green" : "", ctl: on ? btn(T("lock.change"), "lock-change", "secondary small") + btn(T("lock.disable"), "lock-off", "secondary small") + btn(T("lock.now"), "lock-now", "small") : btn(T("lock.setup"), "lock-setup", "small") }),
      setRow({ icon: "cloudup", title: T("enc.row"), sub: T("enc.rowSub"), ctl: btn(ico("download", 14) + " " + T("enc.export"), "export-enc", "small") })
    ];
  }
  root.secRows = secRows;
  const ACTS = { "lock-setup": () => openLockSetup(false), "lock-change": () => openLockSetup(true), "lock-off": openLockOff, "lock-now": showLock, "export-enc": openEncExport };
  root.PhizyoExt = root.PhizyoExt || {};
  const prevAct = root.PhizyoExt.action;
  root.PhizyoExt.action = (x, a) => {
    if (ACTS[x]) return ACTS[x](a);
    if (prevAct) return prevAct(x, a);
  };
})(typeof window !== "undefined" ? window : globalThis);
