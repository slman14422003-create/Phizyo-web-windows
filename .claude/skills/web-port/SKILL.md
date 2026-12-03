---
name: web-port
description: Web/PWA port of the My Phizyo Android app, hosted on GitHub Pages
---

- Single-file PWA: index.html (inline CSS, i18n dictionary and app code), sw.js, manifest.webmanifest, icons, fonts/, data/
- Storage: IndexedDB database myphizyo (store kv, key main, record {schemaVersion, savedAt, data}); schema version constant SCHEMA = 2; migrate() upgrades older data
- Migration: first run reads localStorage myphizyo.web.v2 then phyzio.web.v1, converts patients (sessionDays/sessionTime to sessionDaysMask/sessionTimeMin, pain -1 to null), writes to IndexedDB, leaves the old keys as a backup; falls back to localStorage if IndexedDB is unavailable; navigator.storage.persist() is requested at boot
- Files blobs: separate IndexedDB MyPhizyoFiles
- Search: debounced, updates only #results, fields per type in SEARCH_FIELDS, Arabic/Latin normalization in norm()
- Delete safety: confirmDialog for patient, session, payment, program link, case, program, file, clear all and backup restore; undoable() gives a 7 second undo toast; file blobs are removed only when the undo window ends
- Recurring schedule: patient.sessionDaysMask (bit i = JS getDay(), 0 Sunday) and patient.sessionTimeMin (minutes after midnight or null); shown on home, schedule page, patients table and patient overview
- Language: ar, en, fa, tr fully translated through I18N dictionary, t() helper, dir switches rtl/ltr (ar, fa rtl); guide JSON per language in data/
- Fonts: self-hosted in fonts/ (DM Sans latin, Phizyo Arabic subset of DejaVu Sans as a stand-in for IBM Plex Sans Arabic), cached by sw.js
- Service worker: cache myphizyo-web-v7, no automatic skipWaiting; page shows an update bar and posts SKIP_WAITING; bump CACHE on every release
- Modals: openModal stack with Esc, focus trap, inert background, focus restore, per-field errors via validate() and setErr()
- Ported: patients, sessions, payments, balance, cases, programs, favorites, search, schedule, files, JSON backup and restore, themes, languages
- Not ported yet: PDF viewer and export, OCR, Semo AI, reminders in background, app lock, encrypted backup, IBM Plex Sans Arabic font files (needs network to fetch)
- Deploy: push to main, enable Pages with source GitHub Actions
- Source of truth for fields: Patient.java, CaseItem.java, TreatmentProgram.java in the Android project
- Progress (this round): 91 i18n keys added in all four languages for pain trend (pt.*), calendar (cal.*), home greeting and today card (greet.*, today.*), report and receipt (rp.*), contact and WhatsApp (ct.*, wa.*, acct.*), ics export (ics.*), patient list sort and filters (pl.*), clinic name setting (set.clinic*); cache bumped to myphizyo-web-v7 then v8
- Wired (all six items live): pain trend SVG in patient overview (painChart; last 14 sessions sorted by date, null pain breaks the line, circle markers for before and square for after, dashed overall average, empty state, role img with pt.alt aria-label, viewBox 640x250 with direction ltr); monthly calendar on the schedule page (calInner/calData in panel #calPanel, state calMonth/calDay, weekOrder() header, logged and scheduled badges, scheduled only from today and hidden when the same patient has a logged session that day, day summary and month summary; prev/next/today/day-click and arrow keys refresh only #calPanel and restore focus by selector); today sessions card is the first element on home (todayCard: greeting 5-11 morning, 12-17 afternoon, else evening, progress bar, done/next tags); report and receipt overlay #printRoot (openPrint/closePrint, body.pr-open drives @media print hiding .shell and #modalRoot, styles in <style id=\"reportStyle\"> with @page A4 and reused by downloadReport, clinic name field in settings stored in settings.clinicName, receipt button per payment in the accounts tab); WhatsApp share modal (shareWa, normPhone converts Arabic digits, strips spaces and punctuation, 00 to +, validated with waValid, optional patient.waNumber save), tel and sms links built by heroTools (sms uses & on iOS and ? elsewhere), global click handler ignores a[href]; ics export (icsOne UTC, icsWeekly floating time with RRULE BYDAY, VALARM -PT30M for timed events only, all-day weekly events have no alarm, icsFold folds by octets, icsEsc escapes backslash semicolon comma newline), buttons on patient page and in the schedule lists; patient list sort and filters (plSort, plBal, plAppt held in memory and reset with query on navigation, nextTime includes recurring, table .pl-table and cards .pl-cards both rendered and swapped by CSS at 720px)
- Verified with Chromium at 390px and 1280px in ar and en, light and dark: no horizontal overflow, print media prints only the paper on A4, downloaded HTML keeps reportStyle and dir, ics lines never exceed 75 octets
- Cache bumped to myphizyo-web-v8
- Reference Java files (PainTrendView, SessionCalendarView, ReportPdf, PatientDetailActivity) were not in the uploaded zip, so behavior was derived from the feature descriptions
- Progress (protocol round): done = data/protocols.json (10 built-in protocols with the CaseItem fields, ids prefixed b-, Arabic content with English keywords), sw.js caches it and CACHE is myphizyo-web-v9
- Not done yet in index.html: loadProtocols and allProtocols (library separate from db.cases), smart search (ranking, closest title, favorites boost, recent searches, safety notes), use protocol in session with prefill and link to patient, share protocol as text, patient form (gender select, birthDate with computed age, tabs overview/sessions/plan/finance, default fee settings), program detail page with phases/exercises/follow-up and confirmed link/unlink
- Reference Java files (DataManager, ProtocolParser, CaseItem, TreatmentProgram, TreatmentProgramManager) were not in the uploaded zip
- Progress (design round, partial): six palettes generated as CSS variables (terracotta, ocean, emerald, violet, rose, graphite) selected by html[data-palette] and html[data-theme], light and dark values all checked for WCAG AA contrast; tokens added (--sp-1..8, --r-xs..pill, --shadow-1..3, --ease, --dur, --focus, --on-accent, --on-red, --hero-*, --logo-*); style block id designSystem holds floating nav, sheet, settings rows, swatches, skeleton, empty state art, splash, onboarding, tablet rail and two-column rules, page-enter animations, reduce-motion rules driven by html[data-motion] (reduce, full, system); minimum font size 11px applied to the screen CSS; focus ring uses --focus; 82 i18n keys added in four languages (ob.*, pal.*, set.g.*, set.* row labels and states, nav.more, nav.quickAdd, nav.todayLeft, a11y.loading, empty state subtitles); sw cache myphizyo-web-v10
- Reference Android files (theme_palettes.xml, FloatingNavBar.java, BottomNavigator.java, Motion.java, ClaudeDialog.java, drawables) were not in the uploaded zip, palette values were designed from scratch
- Progress (wiring round, done): settings palette, reduceMotion, onboarded, lastBackupAt in blank() and migrate(); existing users with data get onboarded=true; PALETTES and MOTIONS constants; APP_VERSION v11 and cache myphizyo-web-v11
- setTheme(anim) sets data-theme, data-palette, data-motion (reduce, full, system), meta theme-color from --bg, and mirrors {theme,palette,motion} to localStorage myphizyo.look; a head script applies it before first paint and adds html.no-splash when motion is reduced
- Navigation: .mobile-nav removed; #fnav floating bar (Home with badge from todayItems/todayLeft, Patients, add dock, Schedule, More); openQuickAdd and openMore use openModal with sheet and hideOk; fnavState hides on scroll down, text field focus, visualViewport shrink over 150px; navHTML caches by signature and restores focus
- ico(): duotone class df added at load to rect, circle, ellipse and closed paths; new icons palette, shield, database, folder, info, sparkle, bell, globe, building; .fav-on svg .df keeps full fill
- empty() renders .empty-art and optional .empty-actions; skelCards and skelList (role=status, sr-only text) used in library and guide loading; empty states upgraded in files, schedule, patient sessions and payments
- render(): page-enter only when page changes, #announcer aria-live text and document.title; skip link to #app, main landmark, detail-cols and two-col wrappers
- PAGES.settings has five groups (general, privacy, data, files, about) built with setRow and setGroup, seg controls, swatches, storage estimate (fillUsage), lastBackupAt set on export; replay-tour action in About
- Splash #splash min 650ms and skipped when reduced; openOnboarding(done) four steps (language, theme and palette, clinic name, restore via restoreFile(file,done)); syncInert keeps shell and #onboard inert correctly with modals; onboarding z-index 90 so modals and toasts sit above it
- Contrast fixes: .person-avatar lightness 31 percent, .file-icon uses accent-dark
- Verified with Playwright Chromium at 390, 820 and 1280px, ar and en, six palettes light and dark: 72 matrix combinations over 16 page states with zero JS errors, zero horizontal overflow, zero contrast failures (AA 4.5 and 3 for large text); 111 behavior checks pass (nav hide/show, sheets, onboarding, settings, skeletons, a11y, splash, head script)
- Testing notes: disable motion (reduceMotion on) or wait 700ms before contrast audits because fade-in animations lower sampled contrast; hold route requests and continue them later instead of sleeping in a sync Playwright route handler; seed localStorage key myphizyo.web.v2 to start as an existing user


## Redesign (bottom nav) notes
- Navigation: 4 bottom tabs (home, patients, schedule, treatment[protocols|programs]); one global FAB (#fab); account popover (#acctMenu) holds Settings, Language, Appearance, Backup, Guide. No sidebar, no Files UI (db.files data is kept untouched).
- js/nav.js: history stack (page entries + overlay entries), Back closes topmost overlay first, per-page scroll memory, View Transitions in render(). Modals are native <dialog>; any new overlay must call ovOpen/ovClose.
- Built-in protocols are no longer shown. data/protocols.json is only a migration source: referenced ones (assignments, sessions, favorites) are copied into db.cases with the same id (reconcileProtocols, flag settings.libMigrated).
- css/redesign.css loads last and holds the new layout.

## Optimization pass (build pipeline)
- Source stays unbundled (index.html lists scripts/CSS between build markers); `npm run build` (esbuild) writes dist/ with one hashed JS, one hashed CSS, lazy chunks (reports, ics, palette), per-language data/i18n/*.json, and a generated sw.js (precache list + build fingerprint).
- Deploy dist/ (workflow updated). Fonts: run `npm run fonts` once (needs network + brotli) to create local Cairo woff2 and css/fonts.css; screenshots go in screenshots/ and are added to the manifest automatically.
- Storage: IndexedDB kv store with main/prev/meta records, validation, recovery, verified localStorage migration.
- Update flow: update.js applies a waiting worker only at a safe moment (no edit dialog/onboarding/print), otherwise shows a compact bar.
- Plurals: tn(key,n) with .zero/.one/.two/.few/.many/.other keys.

## Round: transitions, updates, CI (v1.1.0)
- Transitions: render() in js/nav.js computes direction with navDir(prev,next) (tab order for TOP pages, depth for sub pages) and sets html[data-nav-dir] and #app[data-dir]; css/transitions.css animates ::view-transition-old/new(root) with RTL-aware slide through --ds (1 ltr, -1 rtl); topbar, fnav and fab have their own view-transition-name so they stay fixed; fallback uses #app.page-enter[data-dir]; reduced motion gives a short fade only; browser swipe-back (popstate not started by goBack) skips the transition to avoid double animation
- Updates: build writes dist/version.json {id,version,date}; js/update.js polls it (visibility, online, pageshow, every 15 min) with cache no-store and works without a service worker; hardReload() refreshes the HTTP cache entries (index, sw.js, version.json) then deletes myphizyo-* caches and unregisters before reload, because Pages serves max-age=600; SW registers with updateViaCache none and never intercepts version.json; Check for updates only says unavailable when BUILD.id is dev, which means the page was served from the source folder instead of dist
- Deploy: Pages source must be GitHub Actions (workflow builds dist); serving the repo root gives dev mode and no updates
- CI: .github/workflows/pages.yml has build (npm run build, npm test, upload) and deploy jobs, PRs only validate; dependabot.yml for actions and npm; esbuild imported directly in build.mjs; sharp moved to optionalDependencies; scripts/dev.mjs serves dist locally; scripts/check.mjs validates references, JSON, scripts and build id
- Design: css/fixes.css adds @font-face for Phizyo Arabic (files existed but were never declared) as last fallback in --font-ui, bidi-safe ellipsis for names and subtitles (unicode-bidi plaintext), calendar arrow direction rules; transitions.css raises top bar buttons to 44px and adds scroll snap for tabs
- Verified with Playwright Chromium: 7 pages x ar/en x light/dark x 390/1280 with zero JS errors; update flow with SW and without SW moves build A to B and keeps data; directions fwd/back correct in ltr and rtl for both View Transitions and fallback
- Layers: css and js still override each other across files (ui-kit.js vs app-ui.js navHTML and setTop, base/design/app/v2/redesign css); edit the last layer that defines a rule

## Round: fonts
- Font stack: Inter (Latin and Turkish, closest free match to SF) then IBM Plex Sans Arabic (Arabic and Persian), both Google Fonts under OFL; set in css/fixes.css as --font-ui with DM Sans, system Arabic fonts and the old Phizyo Arabic subset as fallbacks
- scripts/fonts.py downloads Inter variable and IBM Plex Sans Arabic 400/500/600/700 from the google/fonts repo, subsets to woff2 with pyftsubset and writes css/fonts.css; build.mjs injects css/fonts.css and preloads woff2 files; the Pages workflow runs pip install fonttools brotli and npm run fonts before the build; generated font files and css/fonts.css are gitignored
- Not verified: the download step could not run in the sandbox (no network), so the first Actions run must be checked; local builds without it fall back to system fonts

## Progress: illustrated iPhone install, backup and restore guides

- js/howto.js and css/howto.css: reusable animated guide component (SVG scenes, steps, dots, swipe, autoplay, tabs). Kinds: ios (6 steps), backup (4), restore (4). Open with openHowto(kind) or data-action howto-ios / howto-backup / howto-restore.
- Onboarding: new install step (skipped when already standalone) with inline autoplay iOS guide; restore step shows an animated preview and buttons to the restore and backup guides.
- Settings: install row always shows the iPhone guide; data group has a backup and restore guide row. installApp opens the guide on iOS.
- exportData uses the iOS share sheet (Save to Files) when files can be shared, otherwise downloads.
- i18n keys ht.* and ob.install*/ob.how* added in ar, en, fa, tr; whatsnew entry added.
- Not yet visually tested in a browser: check scene alignment and text fit on a 390px viewport in light, dark and RTL.

## Progress: install step order, update flow, update screen

- Onboarding order is now lang, look, clinic, restore, install (install is the last step, step 5, shown when not standalone). Skip jumps to the install step; restoring a file in step 4 continues to the install step.
- css/base.css, css/features.css and css/app.css no longer define .update-bar (three conflicting rules stretched it to full height). The single definition lives in css/update.css.
- js/update.js: new update card (title, sub, update now, later) and a full-screen applying overlay. applyUpdate falls back to hardReload if controllerchange does not arrive within 4.5s; hardReload verifies the network before clearing caches and unregistering the service worker; offline attempts are refused with a message. First remote version check runs 1.5 to 4s after launch. A failed apply snoozes retries for 2 minutes.
- i18n keys added: upd.ready, upd.readySub, upd.later, upd.applyingSub, upd.failed, upd.offline (ar, en, fa, tr).
- Not tested in a browser or on a real iPhone.
