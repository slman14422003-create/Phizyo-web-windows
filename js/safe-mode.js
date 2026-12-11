/*
 * Safe Mode. Loads before the rest of the app and depends only on PhzStore.
 *
 * A counter in localStorage ("myphizyo.bootfail") goes up every time the app
 * fails to start (an exception in boot(), or no success within 25 s) and is
 * cleared by PhzSafe.ok() after a successful boot. At two failures in a row
 * the next start shows this screen instead of the app:
 *   - restore from a snapshot
 *   - export the raw data
 *   - copy a diagnostic report
 * One failure shows a simple retry screen. The person never sees a blank page.
 */
const PhzSafe = (() => {
  const KEY = 'myphizyo.bootfail';
  const WATCHDOG_MS = 25000;
  let watchdog = 0;
  let done = false;

  const STR = {
    ar: {
      title: 'الوضع الآمن',
      retryTitle: 'تعذّر تشغيل التطبيق',
      sub: 'فشل التشغيل مرتين متتاليتين. بياناتك لم تُحذف. يمكنك استعادة نسخة سابقة أو تصدير بياناتك أو نسخ تقرير للدعم.',
      retrySub: 'حدث خطأ أثناء التشغيل. جرّب إعادة التحميل.',
      retry: 'إعادة التحميل',
      normal: 'جرّب التشغيل العادي',
      snaps: 'استعادة من لقطة',
      noSnaps: 'لا توجد لقطات محفوظة على هذا الجهاز.',
      restore: 'استعادة',
      confirm: 'ستُستبدل البيانات الحالية بهذه اللقطة. المتابعة؟',
      cancel: 'إلغاء',
      restored: 'تمت الاستعادة. جارٍ إعادة التشغيل…',
      exportB: 'تصدير البيانات (ملف نسخة احتياطية)',
      exportR: 'تصدير السجلات الخام',
      copy: 'نسخ تقرير التشخيص',
      copied: 'تم نسخ التقرير',
      failed: 'تعذّرت العملية',
      patients: 'مريض'
    },
    en: {
      title: 'Safe Mode',
      retryTitle: 'The app could not start',
      sub: 'Startup failed twice in a row. Your data has not been deleted. You can restore a snapshot, export your data or copy a report for support.',
      retrySub: 'Something went wrong while starting. Try reloading.',
      retry: 'Reload',
      normal: 'Try normal start',
      snaps: 'Restore from a snapshot',
      noSnaps: 'No snapshots are stored on this device.',
      restore: 'Restore',
      confirm: 'Current data will be replaced by this snapshot. Continue?',
      cancel: 'Cancel',
      restored: 'Restored. Restarting…',
      exportB: 'Export data (backup file)',
      exportR: 'Export raw records',
      copy: 'Copy diagnostic report',
      copied: 'Report copied',
      failed: 'The operation failed',
      patients: 'patients'
    },
    fa: {
      title: 'حالت ایمن',
      retryTitle: 'برنامه اجرا نشد',
      sub: 'اجرای برنامه دو بار پشت‌سرهم ناموفق بود. داده‌های شما حذف نشده است. می‌توانید یک نسخهٔ لحظه‌ای را بازیابی کنید، داده‌ها را خروجی بگیرید یا گزارش پشتیبانی را کپی کنید.',
      retrySub: 'هنگام اجرا خطایی رخ داد. دوباره بارگذاری کنید.',
      retry: 'بارگذاری دوباره',
      normal: 'اجرای عادی را امتحان کن',
      snaps: 'بازیابی از نسخهٔ لحظه‌ای',
      noSnaps: 'نسخهٔ لحظه‌ای‌ای روی این دستگاه ذخیره نشده است.',
      restore: 'بازیابی',
      confirm: 'داده‌های فعلی با این نسخه جایگزین می‌شود. ادامه می‌دهید؟',
      cancel: 'انصراف',
      restored: 'بازیابی شد. در حال راه‌اندازی مجدد…',
      exportB: 'خروجی داده‌ها (فایل پشتیبان)',
      exportR: 'خروجی رکوردهای خام',
      copy: 'کپی گزارش عیب‌یابی',
      copied: 'گزارش کپی شد',
      failed: 'عملیات ناموفق بود',
      patients: 'بیمار'
    },
    tr: {
      title: 'Güvenli Mod',
      retryTitle: 'Uygulama başlatılamadı',
      sub: 'Başlatma art arda iki kez başarısız oldu. Verileriniz silinmedi. Bir anlık görüntüyü geri yükleyebilir, verilerinizi dışa aktarabilir veya destek için rapor kopyalayabilirsiniz.',
      retrySub: 'Başlatırken bir sorun oluştu. Yeniden yüklemeyi deneyin.',
      retry: 'Yeniden yükle',
      normal: 'Normal başlatmayı dene',
      snaps: 'Anlık görüntüden geri yükle',
      noSnaps: 'Bu cihazda kayıtlı anlık görüntü yok.',
      restore: 'Geri yükle',
      confirm: 'Mevcut veriler bu anlık görüntüyle değiştirilecek. Devam edilsin mi?',
      cancel: 'İptal',
      restored: 'Geri yüklendi. Yeniden başlatılıyor…',
      exportB: 'Verileri dışa aktar (yedek dosyası)',
      exportR: 'Ham kayıtları dışa aktar',
      copy: 'Tanılama raporunu kopyala',
      copied: 'Rapor kopyalandı',
      failed: 'İşlem başarısız oldu',
      patients: 'hasta'
    }
  };
  const S = () => STR[document.documentElement.lang] || STR.ar;

  const count = () => {
    try {
      return Number(localStorage.getItem(KEY)) || 0;
    } catch {
      return 0;
    }
  };
  const setCount = n => {
    try {
      if (n) localStorage.setItem(KEY, String(n));
      else localStorage.removeItem(KEY);
    } catch {}
  };

  function openKv() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('no idb'));
      const r = indexedDB.open('myphizyo');
      r.onsuccess = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('kv')) {
          d.close();
          rej(new Error('no kv'));
          return;
        }
        res(PhzStore.idbKV(() => d));
      };
      r.onerror = () => rej(r.error);
    });
  }

  function download(obj, name) {
    const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  const stamp = () => new Date().toISOString().slice(0, 10);

  /** Best-effort db from whatever can still be parsed. */
  async function recoverDb(kv) {
    const rows = await kv.tx('r', ops => ops.all('v3:'));
    if (rows.length) return PhzStore.join(new Map(rows.filter(r => r[0] !== 'v3:meta')), null).db;
    const legacy = await kv.tx('r', async ops => (await ops.get('main')) || (await ops.get('prev')));
    return legacy && legacy.data ? legacy.data : null;
  }

  async function exportBackup() {
    const kv = await openKv();
    const db = await recoverDb(kv);
    if (!db) throw new Error('nothing');
    download({ ...db, exportedAt: new Date().toISOString(), app: 'My Phizyo Web (safe mode)' }, 'myphizyo-backup-' + stamp() + '.json');
  }

  async function exportRaw() {
    const kv = await openKv();
    const rows = await kv.tx('r', async ops => {
      const out = {};
      for (const p of ['v3:', 'main', 'prev', 'meta', 'errlog']) {
        for (const [k, v] of await ops.all(p)) out[k] = v;
      }
      return out;
    });
    download({ format: 'myphizyo-raw', exportedAt: new Date().toISOString(), records: rows }, 'myphizyo-raw-' + stamp() + '.json');
  }

  async function report() {
    const L = ['My Phizyo diagnostic report (safe mode)', 'Generated: ' + new Date().toISOString()];
    const b = window.__BUILD || {};
    L.push('Version: ' + (b.version || '?') + ' ' + (b.id || ''));
    L.push('Boot failures: ' + count());
    L.push('User agent: ' + navigator.userAgent);
    try {
      const e = await navigator.storage.estimate();
      L.push('Quota: ' + e.usage + ' of ' + e.quota + ' bytes');
    } catch {}
    let errs = (window.__errlog || []).slice();
    try {
      const kv = await openKv();
      const meta = await kv.tx('r', ops => ops.get('v3:meta'));
      if (meta) L.push('Store: revision ' + meta.rev + ', counts ' + JSON.stringify(meta.counts) + ', build ' + meta.build);
      const snaps = await PhzStore.listSnapshots(kv);
      L.push('Snapshots: ' + snaps.length);
      errs = (await PhzStore.readLog(kv)).concat(errs);
    } catch (e) {
      L.push('Store unreadable: ' + (e && e.message));
    }
    L.push('', 'Recent errors');
    errs.slice(-30).forEach(e => L.push(new Date(e.t).toISOString() + ' | ' + e.k + ' | ' + (e.p || '-') + ' | ' + e.m));
    return L.join('\n');
  }

  async function copyReport(note) {
    const text = await report();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.readOnly = true;
      ta.rows = 8;
      ta.className = 'sm-text';
      ta.dir = 'ltr';
      document.getElementById('smBody').append(ta);
      ta.select();
    }
    note(S().copied);
  }

  async function snapshotRows() {
    const kv = await openKv();
    const list = await PhzStore.listSnapshots(kv);
    return { kv, list: list.slice(0, 6) };
  }

  async function restore(kv, ts) {
    const raw = await PhzStore.readSnapshot(kv, ts);
    if (!raw || !Array.isArray(raw.patients)) throw new Error('bad snapshot');
    await PhzStore.replaceAll(kv, PhzStore.snapshotToDb(raw), { schema: 2, build: (window.__BUILD || {}).id });
  }

  const CSS =
    '#safeMode{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#161412;color:#f3eee9;' +
    'font:16px/1.5 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding:max(20px,env(safe-area-inset-top)) 20px 28px}' +
    '@media(prefers-color-scheme:light){#safeMode{background:#faf7f4;color:#1d1a17}}' +
    '#safeMode .sm-card{max-width:520px;margin:0 auto;display:grid;gap:14px}' +
    '#safeMode h1{font-size:1.4rem;margin:8px 0 0}#safeMode p{margin:0;opacity:.82}' +
    '#safeMode button{min-height:48px;padding:10px 16px;border-radius:12px;border:1px solid currentColor;' +
    'background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer;text-align:start}' +
    '#safeMode button.sm-main{background:#bb5435;border-color:#bb5435;color:#fff}' +
    '#safeMode button:focus-visible{outline:3px solid #f0b497;outline-offset:2px}' +
    '#safeMode .sm-row{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(128,128,128,.3)}' +
    '#safeMode .sm-row span{display:block;opacity:.75;font-size:.9rem}' +
    '#safeMode .sm-text{width:100%;border-radius:10px;padding:8px;font:12px/1.4 ui-monospace,monospace}' +
    '#safeMode [role=status]{min-height:1.4em;color:#f0b497}' +
    '#safeMode .sm-ask{position:fixed;inset:0;z-index:2;display:grid;align-items:end;justify-items:center;background:rgba(0,0,0,.55)}' +
    '#safeMode .sm-ask-box{width:min(420px,100%);display:grid;gap:12px;padding:28px 22px max(22px,env(safe-area-inset-bottom));' +
    'border-radius:28px 28px 0 0;background:#fff;color:#1d1a17;text-align:center;box-shadow:0 -8px 40px rgba(0,0,0,.3)}' +
    '@media(min-width:721px){#safeMode .sm-ask{align-items:center}#safeMode .sm-ask-box{border-radius:28px}}' +
    '@media(prefers-color-scheme:dark){#safeMode .sm-ask-box{background:#23231f;color:#f3f0e8}}' +
    '#safeMode .sm-ask-box p{font-size:1.05rem;line-height:1.8;opacity:1}' +
    '#safeMode .sm-ask-box button{min-height:54px;border-radius:28px;justify-content:center;text-align:center;font-size:1.05rem}';

  function ask(msg, okLabel, cancelLabel) {
    return new Promise(res => {
      const host = document.getElementById('safeMode');
      if (!host) return res(false);
      const wrap = document.createElement('div');
      wrap.className = 'sm-ask';
      wrap.setAttribute('role', 'alertdialog');
      wrap.setAttribute('aria-modal', 'true');
      const box = document.createElement('div');
      box.className = 'sm-ask-box';
      const p = document.createElement('p');
      p.textContent = msg;
      const ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'sm-main';
      ok.textContent = okLabel;
      const no = document.createElement('button');
      no.type = 'button';
      no.textContent = cancelLabel;
      const done = v => {
        wrap.remove();
        res(v);
      };
      ok.onclick = () => done(true);
      no.onclick = () => done(false);
      wrap.addEventListener('click', e => {
        if (e.target === wrap) done(false);
      });
      wrap.addEventListener('keydown', e => {
        if (e.key === 'Escape') done(false);
      });
      box.append(p, ok, no);
      wrap.append(box);
      host.append(wrap);
      no.focus();
    });
  }

  async function show(level) {
    const sp = document.getElementById('splash');
    if (sp) sp.remove();
    const old = document.getElementById('safeMode');
    if (old) old.remove();
    const s = S();
    const full = level >= 2;
    const el = document.createElement('div');
    el.id = 'safeMode';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'smTitle');
    el.dir = document.documentElement.dir || 'rtl';
    el.innerHTML =
      '<style>' + CSS + '</style><div class="sm-card" id="smBody">' +
      '<h1 id="smTitle"></h1><p id="smSub"></p><div role="status" aria-live="polite" id="smNote"></div>' +
      '<button type="button" class="sm-main" id="smRetry"></button></div>';
    document.body.append(el);
    const $ = id => el.querySelector('#' + id);
    const note = m => {
      $('smNote').textContent = m;
    };
    $('smTitle').textContent = full ? s.title : s.retryTitle;
    $('smSub').textContent = full ? s.sub : s.retrySub;
    $('smRetry').textContent = full ? s.normal : s.retry;
    $('smRetry').onclick = () => {
      if (full) setCount(0);
      location.reload();
    };
    $('smRetry').focus();
    if (!full) return;

    const body = $('smBody');
    const add = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = async () => {
        try {
          await fn();
        } catch {
          note(s.failed);
        }
      };
      body.append(b);
    };
    add(s.exportB, exportBackup);
    add(s.exportR, exportRaw);
    add(s.copy, () => copyReport(note));

    const h = document.createElement('h2');
    h.textContent = s.snaps;
    h.style.cssText = 'font-size:1.1rem;margin:10px 0 0';
    body.append(h);
    try {
      const { kv, list } = await snapshotRows();
      if (!list.length) {
        const p = document.createElement('p');
        p.textContent = s.noSnaps;
        body.append(p);
      }
      list.forEach(m => {
        const row = document.createElement('div');
        row.className = 'sm-row';
        const info = document.createElement('div');
        const when = new Date(m.ts).toLocaleString(document.documentElement.lang || 'ar');
        info.innerHTML = '<strong></strong><span></span>';
        info.firstChild.textContent = when;
        info.lastChild.textContent = (m.counts ? m.counts.patients : 0) + ' ' + s.patients;
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = s.restore;
        b.onclick = async () => {
          if (!await ask(s.confirm, s.restore, s.cancel)) return;
          try {
            await restore(kv, m.ts);
            setCount(0);
            note(s.restored);
            setTimeout(() => location.reload(), 600);
          } catch {
            note(s.failed);
          }
        };
        row.append(info, b);
        body.append(row);
      });
    } catch {
      const p = document.createElement('p');
      p.textContent = s.noSnaps;
      body.append(p);
    }
  }

  /* First start of a new build failed and no earlier start of it ever worked:
     most likely the page and its scripts come from two different builds
     (a stale cache). Clear the app caches and the worker once, then reload.
     Data is never touched. */
  const GOOD = 'myphizyo.goodBuild';
  const HEAL = 'myphizyo.healed';
  const buildId = () => (window.__BUILD || {}).id || 'dev';
  function shouldHeal() {
    try {
      const b = buildId();
      const good = localStorage.getItem(GOOD);
      return b !== 'dev' && !!good && good !== b && localStorage.getItem(HEAL) !== b;
    } catch {
      return false;
    }
  }
  async function heal() {
    try {
      localStorage.setItem(HEAL, buildId());
    } catch {}
    try {
      if (window.caches) {
        const ks = await caches.keys();
        await Promise.all(ks.filter(k => k.startsWith('myphizyo-')).map(k => caches.delete(k)));
      }
    } catch {}
    try {
      if (navigator.serviceWorker) {
        const rs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(rs.map(r => r.unregister()));
      }
    } catch {}
    location.reload();
  }

  function fail(err) {
    if (done) return;
    clearTimeout(watchdog);
    if (shouldHeal()) {
      if (window.phzNote) window.phzNote('boot', 'heal after update: ' + ((err && err.message) || err));
      heal();
      return;
    }
    const n = count() + 1;
    setCount(n);
    if (window.phzNote) window.phzNote('boot', (err && err.message) || err);
    show(n);
  }

  function ok() {
    done = true;
    clearTimeout(watchdog);
    setCount(0);
    try {
      localStorage.setItem(GOOD, buildId());
    } catch {}
  }

  /** Call at the very start of boot. Returns true when safe mode took over. */
  function guardBoot() {
    if (count() >= 2) {
      show(2);
      return true;
    }
    watchdog = setTimeout(() => {
      if (!done) fail(new Error('boot timeout'));
    }, WATCHDOG_MS);
    return false;
  }

  return { count, fail, ok, show, guardBoot, report };
})();
window.PhzSafe = PhzSafe;
