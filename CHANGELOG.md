# Changelog

## 2.0.0: Windows app rebuilt on the Phizyo Web FX design (web 1.3.2)
**Base.** The Windows app now runs the current web source (per-record storage, app lock, encrypted backups, reminders, safe mode, restore snapshots, FX design layers) instead of the old 1.2.0 fork. The desktop layer sits on top and is inert in a browser (`window.phizyoDesktop`).

**Desktop UI** (`css/desktop.css`, `js/desktop.js`)
- Glass sidebar with a sliding active indicator, today badge, backup status and theme toggle; collapses to an icon rail below 1180 px.
- Dashboard home (today list with progress and "next" marker, upcoming week, totals, quick actions), table-style patient list, two-column settings, centred dialogs, toasts in the corner.
- Shortcuts: Ctrl+K search, Ctrl+N quick add, Alt+1..7 pages, `/` focus search. Zoom shortcuts work again (the web build blocks them).
- Patient documents tab (upload, drag and drop, open with the Windows default app, rename, delete with undo).

**Setup wizard (in-app)**
- Opens as a centred window; no "install the app" step on desktop (4 steps).
- Language list shows only fully translated languages (ar, en, fa, tr). French, Spanish and Urdu are still selectable in Settings, marked "partial".
- First launch starts in the language chosen in the installer, else the Windows language (fr/es/ur/others start in English).

**Installer (NSIS)**
- Multi-language wizard with language list (was a single forced LCID), branded sidebar/header artwork, chosen language handed to the app (`resources/install-lang.txt`).
- User data is never deleted on uninstall; the app origin and data folder are unchanged, so upgrading from 1.2.0 keeps all data.

**Stability** (`electron/`)
- Safe close: the window waits (max 4 s) for the page to write pending changes.
- Crash loop guard (3 reloads per minute, then a dialog), unresponsive dialog, GPU crash fallback to software rendering on next start, rotating log in `%APPDATA%\My Phizyo\logs`.
- Native menu, context menu, dialogs and jump list in 7 languages and following the app language.
- All remote requests blocked, permissions allow-listed, single instance with `--action=` launch handling.
- Automatic daily backup writes a SHA-256 in `info.json`; restore verifies it, falls back to the previous folder if a swap was interrupted, and goes through the normal validated restore flow.
- No service worker / web-update polling on desktop (the installer is the update channel).

**Tests**: `scripts/desktop.unit.mjs`, `scripts/main.unit.mjs` (main process against a fake Electron), `scripts/desktop_smoke.py` (56 browser checks, including a Chromium-108 API-absence simulation).

## 1.3.1: cleanup and safer restore
- Fonts: the app now always uses the device's own system font (`system-ui`). The bundled DM Sans and Phizyo Arabic (a DejaVu Sans subset) were removed with their `@font-face` rules, the `fonts/` folder, `scripts/fonts.py` and the `npm run fonts` step, so nothing is downloaded and the look no longer depends on the build machine.
- Restore: an empty file, an unreadable file (FileReader error) and a backup that fails `migrate` are now rejected with the standard message and leave the current data untouched. Before, a read error was silent and a failing `migrate` ran inside the undoable step.
- The first-run restore picker accepts `.json` only; the stale `.phzb` / octet-stream entries (no such format exists) were removed.
- Removed dead code: `js/reports.js` (older copy of `js/lazy/reports.js`, never loaded), `js/ios-guide.js` (never loaded, used `ob.ios*` keys that do not exist), and the shadowed `PAGES.patients`, `PAGES.treatment` and `PAGES.schedule` in `js/pages.js` (the versions in `js/app-chrome.js` always won).
- `scripts/check.mjs` now fails on: i18n placeholder mismatches between languages, keys used in code but missing from `ar.json`, unknown keys in fr/es/ur, scripts under `js/` not loaded by `index.html`, and duplicate `PAGES.x` definitions.
- `scripts/browser-smoke.mjs` repaired and extended. It stopped at the More sheet because the test removed the welcome overlay by hand and left `.shell` inert (now calls `syncInert()`), used an old empty-state selector, did not wait for async renders, and cleared the forced list fault with a re-render that removed the retry button. New cases: empty, corrupt and wrong-shaped backup files are rejected without touching data; a valid backup replaces data after confirmation.
- README: removed claims that app lock and encrypted backup are missing; documented the new checks.

## 1.3.0: reminders, stable menus, iPhone
- Session reminders (`js/reminders.js`, `css/reminders.css`, group `reminders` in Settings): lead times 0/10/30/60/120/1440 minutes, morning and evening summaries at chosen times, names hidden by default and always hidden while app lock is on, sound and vibration switch, 5 second test notification, app badge with today's remaining sessions.
- Delivery: `registration.showNotification` with fallback to `new Notification`, in-app toast with an Open action when the app is in the foreground, one merged notification when several sessions are due together, missed reminders caught up for up to 10 minutes after the session start, delivered ids kept in localStorage `myphizyo.rem` (outside the backup) and pruned after 3 days.
- `sw.js` handles `notificationclick`: focuses the open window and posts `PHZ_OPEN`, or opens `./?action=today`.
- Web limit: without a push server nothing can fire after the system closes the app; the Settings note points to .ics export for guaranteed alerts.
- Filter menu uses a manual popover with its own outside tap, Escape, popstate and page-change handling, so the same button opens and closes it every time. Native light dismiss used to close it on pointer up and the click then reopened it.
- `js/native.js`: 500 ms guard against double activation of opener actions, double click default prevented on controls.
- iOS: 16px minimum for inputs, selects and textareas (also inside the filter menu), tap highlight and touch-action on all controls, `100dvh` shell.
- Settings keys added: remindLeads, remindMorning, remindMorningAt, remindEvening, remindEveningAt, remindNames, remindSound; sanitized by `cleanRemind` in `migrate`.
- Tests: `scripts/reminders.unit.mjs` (Node, no browser).

## Unreleased: dialogs and safe updates
- After an update the app no longer opens the "What's new" modal. It shows a toast with a check mark ("Updated successfully · version"). "What's new" stays available in Settings.
- Patients filter and sort is a dropdown (popover anchored under the button, closes on outside tap or Escape) instead of a bottom sheet. `openFilterSheet(trigger)` in js/patients-list.js, styles in css/dialogs.css.
- New `css/dialogs.css` (layer `pages`, loaded after `motion.css`): one look for every non-page modal. Confirm dialogs (`openModal` with `alert:true`, used by `confirmDialog`) now show a round icon (trash for destructive, info otherwise), a centred title and message, and full-width pill buttons stacked on phones and side by side on desktop. Bottom sheets and info modals share the same head, close button and footer buttons.
- Fixed: destructive button text was dark on red (`#2A0E08`); it now uses `--on-red`. Sheet corners are rounded on top only on phones. The drag handle was off-centre in RTL and is now centred. `confirm-msg` keeps line breaks (`white-space:pre-line`).
- "What's new" is a sheet. Safe Mode no longer uses the native `confirm()`; it has its own styled dialog (ar, en, fa, tr strings).
- Update codes: `update.json` (`level` = `optional` | `required`, `minVersion`) is written into `version.json` by `build.mjs`. A `required` build, or a running version below `minVersion`, cannot be snoozed and shows a different message; it still waits while the person is typing.
- Crash protection: automatic update attempts stop after 3 per target build in 10 minutes (no reload loop); a protected snapshot is written before an update is applied; a missing lazy chunk in an old tab now looks for the new build and updates (`staleRecover`); the service worker retries each precache file once, keeps the newest previous cache for one more generation and falls back to it when a file is missing; if the first start of a new build fails, app caches and the worker are cleared once and the page reloads (data is not touched).

## Unreleased: design system, accessibility, motion (Parts B and C)
- CSS layer order (declared at the top of css/tokens.css): tokens, base, components (nested: design, report, features, redesign, enhance, app), pages, overrides. css/report.css is unlayered in source; build.mjs wraps it in `@layer components.report` for the bundle and writes it raw for the standalone print file. No `!important` remains.
- Token scale: spacing `--sp-0..8` plus half steps, type `--fs-*`, radii `--r-*`, rings `--ring-accent` and `--ring-danger`, z-index `--z-*`, motion `--dur-fast/base/slow/enter/draw` (120/200/320/480/800 ms), `--ease-out`, `--ease-spring`, touch target `--tap` (44px). Off-scale spacing and font values were kept on purpose, because snapping them by 1px broke the schedule toolbar.
- Rename map: v2.js to schedule-tools.js, app-ui.js to app-chrome.js, v2.css to timeline-tools.css, fixes.css to typography.css, modern.css to enhancements.css. New files: js/a11y.js, scripts/contrast.mjs.
- Reduced-motion semantics: reduced means `data-motion=reduce`, or the OS setting when `data-motion` is not `full`. `full` now wins over the OS setting everywhere.
- Home: "Log session" and "Today's sessions" are primary. Schedule, My cases, Favorites and User guide moved into a "More" sheet (closed with qaClose()). Quick-add labels now equal the titles of what they open.
- Accessibility: 44px touch targets, focus rings on search wrappers, `scripts/contrast.mjs` (6 palettes, light and dark, runs in `npm test`), toasts announced through a persistent `#toastLive` region, roving tabindex and arrow keys on tablists, focus trap and focus restore for the quick-add and More sheets.
- Contrast fixes: accent shifted slightly for terracotta, ocean, emerald, rose and graphite (light) and violet (dark); `--btn-ink` now follows `--on-accent` (was light ink on a light accent in dark theme).
- Empty and error states for patients, cases, programs, schedule and favorites. Error state is `role=alert` with a retry button; test it with `phizyoTest.failList("patients")`.
- Motion: only transform and opacity for new animations. mo-pulse and mo-shimmer now animate pseudo-elements with transform/opacity; the @property count-up and `.page-enter .count` are removed (finance stats count up once per view from JS). Documented exceptions: `stroke-dashoffset` for the pain curve and program ring (pathLength=1), the `look-anim` colour transition used only during a theme change, and the sheet backdrop colour driven by drag position.
- New: drag-to-dismiss fades the backdrop and uses rAF, swipe rows use rAF and `--ease-out`, save checkmark on session, payment and patient saves, lock-screen shake and fade, program progress ring, stagger limited to the first 6 items, `will-change` only while animating.
- Visual changes: `.welcome` ink follows the palette, radii snapped to the radius scale (under 1 percent pixel diff), `.skip-chip` padding is logical, accent shades above, Home layout.

## Unreleased: long-running stability (Part A)
- Storage is now per record (`v3:p:<id>`, cases, programs, settings, misc) instead of one blob. A save writes only changed records.
- Verified migration from the old `main`/`prev` blob: new records are written and read back before the old keys are deleted; a failed check rolls back and leaves the old data.
- Multi-tab safety: Web Locks around writes, a BroadcastChannel message after each save, and a revision check inside the write transaction. A stale tab is refused, never overwrites. An idle tab reloads itself; a tab with an open modal or unsaved edits shows a banner (Reload / Download my copy).
- Rolling snapshots (about 1 per 15 min for the last hour, per 4 h for the last day, per day for the last week) plus protected snapshots before deletions and migration; size and count caps. New Settings screen "Restore from snapshot".
- Safe Mode after two failed starts in a row (restore snapshot, export data, export raw records, copy report). One failure shows a retry screen.
- Persistent error log (100 entries, scrubbed) and "Copy diagnostic report" in Settings.
- Storage health: persist() request, warning at 80 percent, QuotaExceededError sheet with export.
- Day rollover and calendar refresh recompute from `Date.now()` on visibility, focus, pageshow and online.
- Fixed unhandled View Transition rejections on fast navigation.
- Source files reformatted from single-line to multi-line.
- Tests: `scripts/store.unit.mjs` (node), `scripts/browser-smoke.mjs`, `scripts/endurance.mjs`, `scripts/visual.mjs` (Playwright, skip when unavailable).
