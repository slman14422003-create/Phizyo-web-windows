// Node tests for the desktop shell pieces that do not need Electron: native strings, backup IPC, CSS lowering.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {lowerCss} from './css-legacy.mjs';
const require=createRequire(import.meta.url);
const N=require('../electron/native-i18n.cjs');
const backup=require('../electron/backup.cjs');

test('native strings: every language has every key', () => {
  const keys=Object.keys(N.S.en);
  for(const l of Object.keys(N.S)) for(const k of keys) assert.ok(N.S[l][k], `${l} missing ${k}`);
  for(const l of Object.keys(N.S)) assert.deepEqual(Object.keys(N.S[l]).sort(), keys.slice().sort(), l);
});
test('language mapping: only fully translated languages start the app UI', () => {
  assert.equal(N.toAppLang('ar-SA'),'ar'); assert.equal(N.toAppLang('fa_IR'),'fa'); assert.equal(N.toAppLang('tr'),'tr');
  assert.equal(N.toAppLang('fr-FR'),'en'); assert.equal(N.toAppLang('es'),'en'); assert.equal(N.toAppLang('ur'),'en');
  assert.equal(N.toAppLang('de-DE'),'en'); assert.equal(N.toAppLang(''),'en'); assert.equal(N.toAppLang(null),'en');
  assert.equal(N.norm('ar-EG'),'ar'); assert.equal(N.norm('xx'),null);
  assert.equal(N.make('xx')('file'),'File');
});

function harness(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'phz-'));
  const user=path.join(dir,'user'), docs=path.join(dir,'docs'); fs.mkdirSync(user); fs.mkdirSync(docs);
  const h={}; const ipcMain={handle:(c,f)=>{h[c]=f}};
  const app={getPath:n=>n==='userData'?user:n==='documents'?docs:dir,getVersion:()=>'2.0.0'};
  const log={warn(){},info(){},error(){}};
  backup.register({app,ipcMain,dialog:{},shell:{openPath:async()=>''},getWin:()=>null,log,L:k=>k});
  return {h,dir,user,docs,bk:path.join(docs,'My Phizyo Backup','MyPhizyo-AutoBackup')};
}
const call=(t,c,...a)=>t.h[c]({},...a);

test('backup: round trip, replace in place, hash check', async () => {
  const t=harness();
  const cfg=await call(t,'backup:config'); assert.equal(cfg.enabled,true); assert.ok(cfg.dir.endsWith('My Phizyo Backup'));
  const json1=JSON.stringify({patients:[{id:'a'}],cases:[],programs:[]});
  assert.ok((await call(t,'backup:begin',json1)).ok);
  assert.ok((await call(t,'backup:record',{meta:{id:'f1',name:'x.pdf'},blobs:[{field:'blob',name:'x.pdf',type:'application/pdf',data:new Uint8Array([1,2,3,4])}]})).ok);
  const c1=await call(t,'backup:commit',{patients:1}); assert.ok(c1.ok); assert.equal(c1.files,1);
  const info=JSON.parse(fs.readFileSync(path.join(t.bk,'info.json'),'utf8'));
  assert.equal(info.sha256, crypto.createHash('sha256').update(json1).digest('hex'));
  let r=await call(t,'backup:read'); assert.ok(r.ok); assert.equal(r.json,json1); assert.equal(r.index.length,1);
  const b=await call(t,'backup:readBlob',r.index[0].blobs[0].file); assert.deepEqual([...b.data],[1,2,3,4]);
  // a second run REPLACES the first one: no .old / .tmp folders left, no duplicates
  const json2=JSON.stringify({patients:[{id:'a'},{id:'b'}],cases:[],programs:[]});
  await call(t,'backup:begin',json2); assert.ok((await call(t,'backup:commit')).ok);
  assert.deepEqual(fs.readdirSync(path.join(t.docs,'My Phizyo Backup')),['MyPhizyo-AutoBackup']);
  assert.equal((await call(t,'backup:read')).json,json2);
  // tampering is detected and the backup is refused
  fs.writeFileSync(path.join(t.bk,'data.json'),'{"patients":[]}');
  assert.equal((await call(t,'backup:read')).ok,false);
});
test('backup: path traversal and bad input are refused', async () => {
  const t=harness();
  await call(t,'backup:begin','{"patients":[]}'); await call(t,'backup:commit');
  assert.equal((await call(t,'backup:readBlob','../data.json')).ok,false);
  assert.equal((await call(t,'backup:readBlob','..\\..\\x')).ok,false);
  assert.equal((await call(t,'backup:begin',5)).ok,false);
  assert.equal((await call(t,'backup:record',{meta:{}})).ok,false);          // no session
  const r=await call(t,'file:open',{name:'evil.exe',data:new Uint8Array([1])}); assert.equal(r.ok,false); assert.equal(r.error,'type');
  assert.equal(backup.safeName('../a:b*.pdf','x').includes('/'),false);
});
test('backup: an interrupted swap still restores from the .old folder', async () => {
  const t=harness();
  await call(t,'backup:begin','{"patients":[{"id":"z"}],"cases":[],"programs":[]}'); await call(t,'backup:commit');
  fs.renameSync(t.bk,t.bk.replace('AutoBackup','AutoBackup.old'));
  assert.ok((await call(t,'backup:read')).ok);
});
test('css lowering leaves nothing Chromium 108 cannot read', () => {
  const css=fs.readFileSync('css/tokens.css','utf8')+fs.readFileSync('css/fx.css','utf8')+fs.readFileSync('css/desktop.css','utf8');
  const out=lowerCss(css);
  assert.ok(!/light-dark\(/.test(out)); assert.ok(!/color-mix\(/.test(out));
});
test('polyfills define the Array/Map helpers Chromium 108 lacks', () => {
  const src=fs.readFileSync('desktop/polyfills.js','utf8'); const A=Array.prototype, saved={};
  for(const k of ['toSorted','toReversed','toSpliced','with']){saved[k]=A[k];delete A[k]}
  const sg=Object.groupBy; delete Object.groupBy;
  new Function(src)();
  assert.deepEqual([3,1,2].toSorted(),[1,2,3]); assert.deepEqual([1,2,3].toReversed(),[3,2,1]); assert.deepEqual([1,2,3].with(1,9),[1,9,3]);
  assert.deepEqual(Object.keys(Object.groupBy([1,2,3],x=>x%2?'o':'e')),['o','e']);
  for(const k in saved) if(saved[k]) Object.defineProperty(A,k,{value:saved[k],writable:true,configurable:true});
  if(sg) Object.groupBy=sg;
});
