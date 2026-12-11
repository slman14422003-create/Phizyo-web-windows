document.addEventListener("submit", (e) => e.preventDefault());
const getJSON = (p) => fetch(p).then((r) => {
  if (!r.ok) throw new Error(p);
  return r.json();
});

async function boot() {
  const iconsP = getJSON("data/icons.json").catch(() => ({}));
  await initStore();
  const hint = window.phizyoDesktop && window.phizyoDesktop.hintLang;
  if (hint && LANGS[hint] && !LANGS[hint].part && !db.settings.onboarded && !db.patients.length) {
    let picked = false;
    try {
      picked = !!localStorage.getItem("myphizyo.langPicked");
    } catch {
    }
    if (!picked) db.settings.language = hint;
  }
  lang = LANGS[db.settings.language] ? db.settings.language : "ar";
  try {
    await loadLang(lang);
  } catch {
    if (lang !== "ar") {
      lang = "ar";
      try {
        await loadLang("ar");
      } catch {
      }
    }
  }
  Object.assign(ICONS, await iconsP);
  prepareIcons();
  applyStatic();
  histInit();
  loadProtocols();
  render();
  window.lockStart && window.lockStart();
  if (!db.settings.onboarded) openOnboarding();
  if (recovered) toast(t("err.recovered"));
  hideSplash();
  setupOnline();
  setupSW();
  midnightTick();
  if (typeof rmStart === "function") rmStart();
  if (typeof dskStart === "function") dskStart();
  PhzSafe.ok();
  if (db.settings.onboarded) {
    handleLaunchAction();
    whatsNewOnce();
  }
}

/* Two failed starts in a row show Safe Mode; one shows a retry screen. */
(async function start() {
  if (PhzSafe.guardBoot()) return;
  try {
    await boot();
  } catch (e) {
    PhzSafe.fail(e);
  }
})();
