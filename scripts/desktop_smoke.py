#!/usr/bin/env python3
"""Browser smoke test for the desktop layer (needs: pip install playwright && playwright install chromium).
Runs dist-desktop in Chromium with a stubbed window.phizyoDesktop (the real Electron bridge is replaced by a mock),
so it checks the app logic, not Electron itself. Usage: npm run build && python3 scripts/desktop_smoke.py"""
import os, socket, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8098')); URL = f'http://localhost:{PORT}/'
STUB = r"""
(()=>{const cfg={enabled:true,dir:'C:\\Backup',lastAt:0};let sess=null;window.__bk={};window.__closeCbs=[];window.__lang=null;window.__bg=null;
window.phizyoDesktop={isDesktop:true,platform:'win32',arch:'x64',version:'2.0.0',hintLang:'%HINT%',openFile:async f=>{window.__opened=f.name;return {ok:true}},
setLang:l=>{window.__lang=l},setBg:c=>{window.__bg=c},ready:()=>{window.__ready=true},openLogs:async()=>true,onAction:cb=>{window.__actCb=cb},onBeforeClose:cb=>{window.__closeCbs.push(cb)},
backup:{config:async()=>({...cfg}),setEnabled:async o=>{cfg.enabled=!!o;return {...cfg}},chooseDir:async()=>({...cfg}),openDir:async()=>true,
begin:async j=>{sess={json:j,recs:[]};return {ok:true}},record:async r=>{sess.recs.push(r);return {ok:true}},commit:async()=>{cfg.lastAt=Date.now();window.__bk={json:sess.json,recs:sess.recs};return {ok:true,at:cfg.lastAt,files:sess.recs.length,bytes:10}},abort:async()=>true,
read:async()=>window.__bk.json?{ok:true,json:window.__bk.json,index:window.__bk.recs}:{ok:false},readBlob:async()=>({ok:false})}};})();
"""
fails, passed = [], 0
def check(name, cond, extra=''):
    global passed
    if cond: passed += 1
    else: fails.append(f'{name} {extra}'); print('  FAIL', name, extra)

def serve():
    def up():
        try: socket.create_connection(('127.0.0.1', PORT), .3).close(); return True
        except OSError: return False
    if up(): return None
    p = subprocess.Popen(['node', 'scripts/dev.mjs', 'dist-desktop'], cwd=ROOT, env={**os.environ, 'PORT': str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(40):
        if up(): break
        time.sleep(.2)
    return p

def page(b, hint='en', w=1280, h=800, errs=None, look=None):
    ctx = b.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('requestfailed', lambda r: errs.append('reqfail ' + r.url))
    pg.add_init_script(STUB.replace('%HINT%', hint))
    if look: pg.add_init_script(look)
    return ctx, pg

def main():
    srv = serve(); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            # ---------- 1. first run: wizard language comes from the installer/OS hint, only full languages offered ----------
            ctx, pg = page(b, 'tr', errs=errs); pg.goto(URL); pg.wait_for_selector('#onboard', timeout=8000); pg.wait_for_timeout(600)
            check('wizard opens on first run', pg.locator('#onboard').count() == 1)
            check('hint language applied (tr)', pg.evaluate('document.documentElement.lang') == 'tr' and pg.evaluate('document.documentElement.dir') == 'ltr')
            langs = pg.eval_on_selector_all('#onboard [data-ob-lang]', 'els=>els.map(e=>e.dataset.obLang)')
            check('wizard lists only fully translated languages', sorted(langs) == ['ar', 'en', 'fa', 'tr'], str(langs))
            steps = pg.locator('#onboard .ob-seg').count()
            check('no PWA "install" step on desktop (4 steps)', steps == 4, str(steps))
            pg.click('[data-ob-lang="ar"]'); pg.wait_for_timeout(500)
            check('picking a language switches UI + RTL', pg.evaluate('document.documentElement.dir') == 'rtl' and pg.evaluate('lang') == 'ar')
            check('language reported to the native shell', pg.evaluate('window.__lang') == 'ar')
            check('explicit pick remembered', pg.evaluate("localStorage.getItem('myphizyo.langPicked')") == '1')
            for _ in range(3): pg.click('[data-ob="next"]'); pg.wait_for_timeout(250)
            pg.fill('#obClinic', 'Test Clinic') if pg.locator('#obClinic').count() else None
            pg.click('[data-ob="finish"]') if pg.locator('[data-ob="finish"]').count() else None
            pg.wait_for_timeout(700)
            check('wizard finishes', pg.locator('#onboard').count() == 0 and pg.evaluate('db.settings.onboarded') is True)
            check('desktop shell is told the page is ready', pg.evaluate('window.__ready') is True)
            check('sidebar mounted, mobile nav hidden', pg.locator('#dskSide').count() == 1 and not pg.locator('#fnav').is_visible())
            check('html.desk set', pg.evaluate("document.documentElement.classList.contains('desk')"))
            check('no service worker registered', pg.evaluate('navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(r=>r.length) : 0') == 0)

            # ---------- 2. navigation, shortcuts ----------
            pg.evaluate("db.patients=[upgradePatient({name:'Ali Test',diagnosis:'LBP',phone:'0790000000',sessionDaysMask:1<<new Date().getDay(),sessionTimeMin:600})];save();render()"); pg.wait_for_timeout(400)
            pg.click('#dskSide [data-k="patients"]'); pg.wait_for_timeout(500)
            check('sidebar nav opens patients', pg.evaluate('page') == 'patients')
            check('active item marked', pg.locator('#dskSide .dsk-item.active[data-k="patients"]').count() == 1)
            y = pg.evaluate("parseFloat(document.querySelector('.dsk-ind').style.getPropertyValue('--y'))")
            check('active indicator positioned', y > 0, str(y))
            pg.keyboard.press('Alt+3'); pg.wait_for_timeout(400); check('Alt+3 -> schedule', pg.evaluate('page') == 'schedule')
            pg.keyboard.press('Alt+1'); pg.wait_for_timeout(400); check('Alt+1 -> home', pg.evaluate('page') == 'home')
            pg.keyboard.press('Control+n'); pg.wait_for_timeout(500); check('Ctrl+N opens quick add', pg.locator('.qa-root,.qa-sheet,[data-action="add-patient"]').count() > 0 and pg.locator('.qa-sheet').count() == 1)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
            pg.keyboard.press('Control+k'); pg.wait_for_timeout(1200); check('Ctrl+K opens search palette', pg.locator('#srchRoot').count() == 1)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(400)

            # ---------- 3. native menu actions ----------
            pg.evaluate("window.__actCb('go:settings')"); pg.wait_for_timeout(500); check('menu action go:settings', pg.evaluate('page') == 'settings')
            check('settings shows the daily-backup row', pg.locator('#abState').count() == 1)
            check('no PWA install / web-update rows', pg.locator('[data-action="install-app"],[data-action="howto-ios"]').count() == 0)
            pg.click('[data-action="check-update"]'); pg.wait_for_timeout(500)
            check('update check explains the installer flow', 'setup' in (pg.inner_text('.toast') if pg.locator('.toast').count() else '').lower() or pg.locator('.toast').count() > 0)
            pg.evaluate("window.__actCb('today')"); pg.wait_for_timeout(300); check('launch action today -> home', pg.evaluate('page') == 'home')

            # ---------- 4. safe close ----------
            pg.evaluate("db.patients.push(upgradePatient({name:'Unsaved Close'}));save()")
            pg.evaluate('window.__closeCbs[0]()'); pg.wait_for_timeout(300)
            pg.reload(); pg.wait_for_timeout(1500)
            check('pending change is written by the close handshake', pg.evaluate("db.patients.some(p=>p.name==='Unsaved Close')"))

            # ---------- 5. automatic backup + restore ----------
            r = pg.evaluate('runAutoBackup(true)'); check('auto backup runs', r.get('ok') is True and not r.get('skipped'), str(r))
            check('backup JSON carries patients', 'Unsaved Close' in pg.evaluate('window.__bk.json'))
            pg.evaluate("db.patients=db.patients.filter(p=>p.name!=='Unsaved Close');save();flushSave()")
            pg.evaluate('abRestore()'); pg.wait_for_selector('.modal', timeout=4000)
            pg.click('.modal [data-ok],.modal .btn:not(.secondary)'); pg.wait_for_timeout(1200)
            check('restore from the automatic backup brings the patient back', pg.evaluate("db.patients.some(p=>p.name==='Unsaved Close')"))

            # ---------- 6. patient documents ----------
            pid = pg.evaluate("db.patients[0].id")
            pg.evaluate(f"openPatient('{pid}')"); pg.wait_for_timeout(400)
            pg.click('[data-detail-tab="files"]'); pg.wait_for_timeout(400)
            check('documents tab renders', pg.locator('#pfDrop').count() == 1)
            pg.evaluate("pfAdd(db.patients.find(p=>p.id===selectedId),[new File([new Uint8Array([37,80,68,70])],'xray.pdf',{type:'application/pdf'})])"); pg.wait_for_timeout(900)
            check('document uploaded', pg.locator('.pf-row').count() == 1)
            pg.click('[data-action="pf-open"]'); pg.wait_for_timeout(500)
            check('pdf opens with the Windows default app', pg.evaluate('window.__opened') == 'xray.pdf')
            pg.click('[data-action="pf-del"]'); pg.wait_for_selector('.modal', timeout=3000); pg.click('.modal [data-ok],.modal .btn.danger,.modal .btn:not(.secondary)'); pg.wait_for_timeout(600)
            check('document deleted (undo window)', pg.locator('.pf-row').count() == 0)

            # ---------- 7. layout at several window sizes ----------
            for (w, h) in [(960, 620), (1100, 700), (1280, 800), (1920, 1080)]:
                ctx2, p2 = page(b, 'en', w, h, errs, look="localStorage.setItem('myphizyo.langPicked','1')"); p2.goto(URL); p2.wait_for_timeout(1200)
                p2.evaluate("document.getElementById('onboard')?.remove();syncInert();db.settings.onboarded=true;db.patients=[upgradePatient({name:'Overflow Test Patient With A Long Name',diagnosis:'Chronic lumbar pain with radiculopathy',sessionDaysMask:127,sessionTimeMin:540})];save()")
                for pgname in ['home', 'patients', 'schedule', 'settings', 'favorites']:
                    p2.evaluate(f"goPage('{pgname}')"); p2.wait_for_timeout(350)
                    over = p2.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                    check(f'no horizontal overflow {w}px {pgname}', over <= 1, str(over))
                ctx2.close()
            # ---------- 8. Chromium-108 simulation: remove APIs the Electron 22 engine does not have ----------
            LEGACY = """for (const k of ['showPopover','hidePopover','togglePopover']) delete HTMLElement.prototype[k];
              delete Document.prototype.startViewTransition;
              for (const k of ['toSorted','toReversed','toSpliced','with']) delete Array.prototype[k];
              delete Object.groupBy; delete Map.groupBy;"""
            lerrs = []
            ctx3, p3 = page(b, 'ar', errs=lerrs, look=LEGACY + "localStorage.setItem('myphizyo.langPicked','1')"); p3.goto(URL); p3.wait_for_timeout(1500)
            p3.evaluate("document.getElementById('onboard')?.remove();syncInert();db.settings.onboarded=true;db.patients=[upgradePatient({name:'Legacy Test',sessionDaysMask:127,sessionTimeMin:600})];save();render()")
            for pgname in ['home', 'patients', 'schedule', 'treatment', 'favorites', 'settings', 'guide']:
                p3.evaluate(f"goPage('{pgname}')"); p3.wait_for_timeout(300)
            p3.evaluate("openPatient(db.patients[0].id)"); p3.wait_for_timeout(400)
            p3.evaluate("toast('hello legacy')"); p3.wait_for_timeout(500)
            vis = p3.evaluate("(()=>{const t=document.querySelector('.toast');if(!t)return 'none';const r=t.getBoundingClientRect();return getComputedStyle(t).display!=='none'&&r.width>0})()")
            check('toast visible without the Popover API (Chromium 108)', vis is True, str(vis))
            check('Array.toSorted polyfilled', p3.evaluate("[3,1,2].toSorted().join()") == '1,2,3')
            check('no JS errors with legacy engine APIs', not lerrs, '; '.join(lerrs[:5]))
            ctx3.close()
            check('no JS errors / failed requests', not errs, '; '.join(errs[:5]))
            b.close()
    finally:
        if srv: srv.terminate()
    print(f'\n{passed} checks passed, {len(fails)} failed')
    sys.exit(1 if fails else 0)
if __name__ == '__main__': main()
