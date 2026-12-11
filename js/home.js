const backupDue = () => {
  const has = db.patients.length + db.cases.length + db.programs.length > 0;
  return has && Date.now() - (db.settings.lastBackupAt || 0) > 7 * 864e5;
};
const backupBanner = () => backupDue() ? `<div class="note-bar" role="status"><span>${t(db.settings.lastBackupAt ? "bk.remind" : "bk.never")}</span><button type="button" class="link-btn" data-action="export">${t("bk.now")}</button></div>` : "";
