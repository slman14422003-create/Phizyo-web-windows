document.addEventListener('submit',e=>e.preventDefault());
const getJSON=p=>fetch(p).then(r=>{if(!r.ok)throw new Error(p);return r.json()});
(async function boot(){
  const iconsP=getJSON('data/icons.json').catch(()=>({}));
  await initStore();
  lang=LANGS[db.settings.language]?db.settings.language:'ar';
  try{await loadLang(lang)}catch{if(lang!=='ar'){lang='ar';try{await loadLang('ar')}catch{}}}
  Object.assign(ICONS,await iconsP);prepareIcons();
  applyStatic();histInit();loadProtocols();render();
  if(!db.settings.onboarded)openOnboarding();
  if(recovered)toast(t('err.recovered'));
  hideSplash();setupOnline();setupSW();midnightTick();try{startAutoBackup()}catch{}
  if(db.settings.onboarded){handleLaunchAction();whatsNewOnce()}
})();
