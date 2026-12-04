# Prompt لإكمال Phizyo-web

المشروع: Phizyo-web (PWA بدون framework). مرفق الكود الحالي. البنية الحالية:
- `index.html` فقط هيكل. `css/{base,design,report,features}.css`
- `js/*.js` سكربتات classic تتشارك النطاق العام (الترتيب مهم، مذكور في index.html) + `js/main.js` (module للإقلاع)
- `data/i18n.json` (588 مفتاحاً [ar,en,fa,tr] مرتبة حسب اللغة)، `data/icons.json`، بقية ملفات data
- `sw.js` (CACHE=myphizyo-web-v12، قائمة CORE تشمل css/js/data/offline.html)
- نقاط التوسعة في الكود: `EXT_ROWS(group)` في صفحة الإعدادات بالمجموعات privacy / reminders / data-before / data-after / files، و fallback للأحداث `window.PhizyoExt.action(name, el)` داخل معالج النقر لـ data-action.
- دوال legacy قابلة لإعادة التعريف من modules: exportData, restoreFile(file,done), fillUsage, PAGES.files, save.

## المنجز
البند 8 (التقسيم إلى CSS/JS/data دون framework مع الحفاظ على قائمة كاش SW) + offline.html. اختُبر تحميل التطبيق وكل الصفحات بلا أخطاء JS.

## المطلوب (نفّذ فوراً بعد خطة قصيرة، واختبر بـ Playwright)
أنشئ `js/bridge.js` (classic، يعرّض window.Phizyo: db, t, esc, ico, btn, head, setRow, toast, render, save, openModal, closeModal, confirmDialog, undoable, fmtBytes, fmtDate, migrate, blank, upgradePatient, fileStore, putBlob, getBlob, downloadBlob, todayItems, PAGES, addStrings...) ثم modules ES في `js/mod/` تُستورد من main.js، وملف `data/i18n-ext.json` بأربع لغات، وأضف كل الملفات الجديدة إلى CORE في sw.js مع رفع رقم CACHE:
1. **crypto.js + backup.js**: حاوية ثنائية `PHZB` v1 (magic, version, flags, طول header, header JSON {kdf PBKDF2-SHA256 ≥310k, salt, AES-GCM iv, meta}, ciphertext)، الـ header كله AAD، ضغط gzip اختياري، payload `PHZP` (manifest + blobs مع sha256). التحقق قبل الاستعادة: magic/version/حدود header/صحة schema/تطابق العدّادات/hash للملفات، رفض النسخ الأحدث، تنظيف `__proto__`. معاينة (أعداد، تاريخ، ملفات) قبل الاستبدال، واستعادة عبر undoable. نافذة تصدير: كلمة مرور + تأكيد + مؤشر قوة + خيار تضمين الملفات (يتطلب التشفير) + تحقق ذاتي بعد الإنشاء. دعم JSON القديم غير المشفر.
2. **importer.js**: استيراد JSON من تطبيق Android: اكتشاف الأقسام بأسماء بديلة، جدول mapping تلقائي قابل للتعديل (مريض/جلسات/دفعات)، محوّلات (تواريخ ms/s/ISO/dd-MM-yyyy، أرقام عربية، ألم -1→null، أيام الأسبوع بأسماء أو أرقام مع خيار اتفاقية الترقيم، وقت)، معاينة 5 سجلات وتحذيرات، كشف المكرر، وضع إضافة/استبدال، ثم undoable. (ملفات Java المرجعية لم تكن في الـ zip، فصيغة Android غير مؤكدة وتُشتق من alias وmapping يدوي.)
3. **autobackup.js**: تذكير أسبوعي (بانر: انسخ الآن / غداً) + مجلد File System Access (handle في IDB، CryptoKey غير قابل للتصدير بعد إدخال كلمة المرور مرة واحدة، تدوير آخر 5 نسخ، التعامل مع انتهاء الإذن)، مع إخفاء الميزة حيث لا يوجد showDirectoryPicker.
4. **applock.js**: PIN 4–8 أرقام، PBKDF2 + salt، حدود محاولات (5 ثم تأخير متصاعد محفوظ)، قفل تلقائي بعد خمول/عند المغادرة، شاشة قفل overlay مع inert للتطبيق، "نسيت PIN" = مسح البيانات المحلية بتأكيد صارم. التخزين خارج db حتى لا تُستبدل بالاستعادة. ملاحظة صادقة: القفل حاجز واجهة وليس تشفيراً للبيانات.
5. **filesx.js**: صفحة ملفات: بحث، فرز (اسم/تاريخ/حجم + اتجاه)، تصنيفات (صور/PDF/مستندات/وسائط/أخرى)، معاينة صور وPDF في modal (تراجع إن كان pdfViewerEnabled=false)، مصغّرات lazy، وسم "غير موجود على الجهاز" للملفات بلا blob، تحديث القائمة دون إعادة رسم الصفحة.
6. **reminders.js**: إشعارات جلسات اليوم عبر todayItems أثناء فتح التطبيق (setTimeout + إعادة جدولة عند save/visibility/منتصف الليل، منع التكرار، استخدام registration.showNotification مع fallback إلى toast، إخفاء أسماء المرضى افتراضياً أو عند تفعيل القفل)، مع ملاحظة صادقة داخل التطبيق عن حدود الخلفية واقتراح تصدير ICS.
7. **pwa.js + manifest**: shortcuts (`?action=add-patient`, `?action=today`) مع معالجة في الإقلاع بعد فتح القفل، screenshots حقيقية (wide + narrow) تُولَّد بـ Playwright ببيانات تجريبية، أيقونة maskable منفصلة، وعدّاد التخزين (estimate + usageDetails + تقسيم بيانات/ملفات/أخرى + تحذير ≥80% + طلب persist()).
8. تحديث README و `.claude/skills/web-port/SKILL.md`، واختبارات: Node لوحدات crypto/importer (round-trip، كلمة خاطئة، تلاعب بالـ header)، وPlaywright (تدفق النسخ/الاستعادة، القفل، offline بعد تحميل SW، مفاتيح i18n الناقصة).
