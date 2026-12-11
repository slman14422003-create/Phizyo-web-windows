// Runs electron/main.cjs against a fake `electron` module: boot, language hint, safe-close handshake, actions, crash loop guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Module, {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
const require=createRequire(import.meta.url);

const realPlatform=Object.getOwnPropertyDescriptor(process,'platform');
Object.defineProperty(process,'platform',{value:'win32'});
const realRes=process.resourcesPath;
test.after(()=>{Object.defineProperty(process,'platform',realPlatform);process.resourcesPath=realRes});

async function boot({locale='en-US',installLang=null,argv=[]}={}){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'phzmain-')), res=path.join(tmp,'res'); fs.mkdirSync(res);
  if(installLang) fs.writeFileSync(path.join(res,'install-lang.txt'),installLang+'\n');
  const S={wins:[],ipcOn:{},ipcHandle:{},dialogs:[],loaded:[],quit:false,relaunched:false,tasks:null,menu:null,exited:null};
  const app=Object.assign(new EventEmitter(),{
    setName(){},setPath(){},getPath:n=>path.join(tmp,n),setAppUserModelId(){},disableHardwareAcceleration(){},requestSingleInstanceLock:()=>true,
    whenReady:()=>Promise.resolve(),getLocale:()=>locale,getVersion:()=>'2.0.0',isPackaged:true,quit(){S.quit=true},relaunch(){S.relaunched=true},exit(c){S.exited=c},setUserTasks(t){S.tasks=t}});
  class WC extends EventEmitter{constructor(){super();this.sent=[]}send(c,...a){this.sent.push([c,...a])}loadURL(u){S.loaded.push(u)}setWindowOpenHandler(){}reload(){this.reloaded=(this.reloaded||0)+1}}
  class Win extends EventEmitter{constructor(o){super();this.opts=o;this.webContents=new WC();this.closed=false;S.wins.push(this)}
    loadURL(u){S.loaded.push(u)}show(){this.shown=true}focus(){}isMinimized(){return false}maximize(){}isMaximized(){return false}isDestroyed(){return this.closed}
    getNormalBounds(){return {x:10,y:10,width:1000,height:700}}setBackgroundColor(c){this.bg=c}close(){const ev={prevented:false,preventDefault(){this.prevented=true}};this.emit('close',ev);if(!ev.prevented){this.closed=true;this.emit('closed')}}}
  Win.getAllWindows=()=>S.wins.filter(w=>!w.closed);
  const ipcMain=Object.assign(new EventEmitter(),{handle:(c,f)=>{S.ipcHandle[c]=f},on(c,f){S.ipcOn[c]=f;EventEmitter.prototype.on.call(this,c,f)}});
  const electron={app,BrowserWindow:Win,Menu:{setApplicationMenu(m){S.menu=m},buildFromTemplate:t=>t},protocol:{registerSchemesAsPrivileged(){},registerFileProtocol(){}},shell:{openExternal(){},openPath:async()=>''},
    session:{defaultSession:{webRequest:{onBeforeRequest(){}},setPermissionRequestHandler(){},setPermissionCheckHandler(){},on(){}}},
    dialog:{showMessageBoxSync(...a){S.dialogs.push(a);return 2},showMessageBox:async()=>({}),showErrorBox(){},showOpenDialog:async()=>({canceled:true})},
    screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1920,height:1080}}]},ipcMain};
  const origLoad=Module._load; Module._load=function(r,...a){return r==='electron'?electron:origLoad.call(this,r,...a)};
  const oldArgv=process.argv, oldRes=process.resourcesPath, oldOn=process.on;
  process.argv=['electron','.',...argv]; process.resourcesPath=res; process.on=function(e,f){return e==='uncaughtException'||e==='unhandledRejection'?process:oldOn.call(this,e,f)};
  for(const k of Object.keys(require.cache)) if(k.includes(path.sep+'electron'+path.sep)&&k.endsWith('.cjs')) delete require.cache[k];
  try{require('../electron/main.cjs');await new Promise(r=>setImmediate(r))}finally{Module._load=origLoad;process.argv=oldArgv;process.on=oldOn}
  return {S,app,tmp};
}
const tick=()=>new Promise(r=>setImmediate(r));

test('boot: window created hidden, loads app://phizyo, hardened webPreferences', async () => {
  const {S}=await boot();
  const w=S.wins[0]; assert.ok(w); assert.equal(w.opts.show,false);
  assert.equal(S.loaded[0],'app://phizyo/index.html');
  const wp=w.opts.webPreferences; assert.equal(wp.contextIsolation,true); assert.equal(wp.nodeIntegration,false); assert.equal(wp.sandbox,true);
  assert.ok(Array.isArray(S.menu)&&S.menu.length===5); assert.equal(S.tasks.length,2);
});
test('language hint: installer file wins, then OS language; partial languages start in English', async () => {
  const get=async(o)=>({S:(await boot(o)).S});
  let r; {const {S}=await get({locale:'tr-TR'}); const e={}; S.ipcOn['app:boot'](e); r=e.returnValue; assert.equal(r.hintLang,'tr');}
  {const {S}=await get({locale:'fr-FR'}); const e={}; S.ipcOn['app:boot'](e); assert.equal(e.returnValue.hintLang,'en'); assert.equal(e.returnValue.uiLang,'fr');}
  {const {S}=await get({locale:'en-US',installLang:'ar'}); const e={}; S.ipcOn['app:boot'](e); assert.equal(e.returnValue.hintLang,'ar'); assert.equal(e.returnValue.uiLang,'ar');}
  {const {S}=await get({locale:'ar-SA',installLang:'es'}); const e={}; S.ipcOn['app:boot'](e); assert.equal(e.returnValue.hintLang,'en');}
});
test('menu and jump list follow the app language chosen in the wizard', async () => {
  const {S}=await boot({locale:'en-US'});
  assert.equal(S.menu[0].label,'File');
  S.ipcOn['app:setLang']({},'ar');
  assert.equal(S.menu[0].label,'ملف'); assert.equal(S.tasks[0].title,'مريض جديد');
  S.ipcOn['app:setLang']({},'xx'); assert.equal(S.menu[0].label,'ملف');          // unknown value ignored
});
test('safe close: waits for the page to flush, then closes; never blocks without a ready page', async () => {
  const {S}=await boot(); const w=S.wins[0];
  w.close(); assert.equal(w.closed,true);                                        // renderer never reported ready -> closes at once
  const b=await boot(); const w2=b.S.wins[0]; b.S.ipcOn['app:ready']({});
  w2.close(); assert.equal(w2.closed,false);
  const msg=w2.webContents.sent.find(m=>m[0]==='app:before-close'); assert.ok(msg);
  b.S.ipcOn['app:flushed']({},msg[1]); await tick(); assert.equal(w2.closed,true);
});
test('launch actions: queued until the page is ready, unknown actions ignored', async () => {
  const {S,app}=await boot(); const w=S.wins[0];
  app.emit('second-instance',{},['x','--action=add-patient']); app.emit('second-instance',{},['x','--action=rm -rf']);
  assert.equal(w.webContents.sent.filter(m=>m[0]==='app:action').length,0);
  S.ipcOn['app:ready']({});
  assert.deepEqual(w.webContents.sent.filter(m=>m[0]==='app:action').map(m=>m[1]),['add-patient']);
  app.emit('second-instance',{},['x','--action=today']);
  assert.deepEqual(w.webContents.sent.filter(m=>m[0]==='app:action').map(m=>m[1]),['add-patient','today']);
  const b=await boot({argv:['--action=today']}); assert.equal(b.S.loaded[0],'app://phizyo/index.html?action=today');
});
test('crash loop guard: reloads 3 times, then shows the dialog instead of looping', async () => {
  const {S}=await boot(); const wc=S.wins[0].webContents;
  for(let i=0;i<3;i++) wc.emit('render-process-gone',{},{reason:'crashed'});
  assert.equal(wc.reloaded,3); assert.equal(S.dialogs.length,0);
  wc.emit('render-process-gone',{},{reason:'crashed'}); assert.equal(S.dialogs.length,1);
  wc.emit('render-process-gone',{},{reason:'clean-exit'});
});
