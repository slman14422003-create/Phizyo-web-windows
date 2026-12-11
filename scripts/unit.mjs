// Node unit tests (no browser needed): crypto round-trip, PIN helpers, schedule logic.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {webcrypto} from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8');

/* ---------- security.js (crypto part) ---------- */
const sandbox={crypto:webcrypto,btoa,atob,TextEncoder,TextDecoder,console};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(read('js/security.js'),sandbox);
const S=sandbox.PhzSec;
const sample={patients:[{id:'a',name:'علي'},{id:'b',name:'Sara'}],cases:[],programs:[{id:'p'}],settings:{}};
const FAST=100000; // minimum allowed iterations, keeps the tests quick

test('encrypted backup round-trips',async()=>{
  const env=await S.encryptBackup(sample,'correct horse',FAST);
  assert.equal(env.format,'PHZE');
  assert.ok(!JSON.stringify(env).includes('Sara'),'plaintext must not leak');
  const back=await S.decryptBackup(JSON.parse(JSON.stringify(env)),'correct horse');
  assert.equal(JSON.stringify(back.patients.map(p=>p.name)),JSON.stringify(['علي','Sara']));
});
test('wrong password is rejected',async()=>{
  const env=await S.encryptBackup(sample,'right-password',FAST);
  await assert.rejects(S.decryptBackup(env,'wrong-password'),/wrong/);
});
test('tampering with the header or ciphertext is detected',async()=>{
  const env=await S.encryptBackup(sample,'pw-12345678',FAST);
  const h=JSON.parse(JSON.stringify(env));h.meta.patients=99;
  await assert.rejects(S.decryptBackup(h,'pw-12345678'),/wrong|schema/);
  const c=JSON.parse(JSON.stringify(env));const raw=S.unb64(c.ct);raw[0]^=1;c.ct=S.b64(raw);
  await assert.rejects(S.decryptBackup(c,'pw-12345678'),/wrong/);
  const k=JSON.parse(JSON.stringify(env));k.kdf.iter=FAST+1;
  await assert.rejects(S.decryptBackup(k,'pw-12345678'),/wrong/);
});
test('newer versions and absurd parameters are refused before any work',async()=>{
  const env=await S.encryptBackup(sample,'pw-12345678',FAST);
  assert.throws(()=>S.validateEnvelope({...env,v:2}),/newer/);
  assert.throws(()=>S.validateEnvelope({...env,kdf:{...env.kdf,iter:50000000}}),/format/);
  assert.throws(()=>S.validateEnvelope({...env,kdf:{...env.kdf,salt:'AAAA'}}),/format/);
  assert.throws(()=>S.validateEnvelope({format:'x'}),/format/);
});
test('password strength and PIN helpers',async()=>{
  assert.ok(S.passwordScore('abc')<=1);
  assert.ok(S.passwordScore('Tr0ub4dor&3xyz')>=4);
  const salt=new Uint8Array(16).fill(7);
  const a=await S.pinHash('1234',salt,1000),b=await S.pinHash('1234',salt,1000),c=await S.pinHash('1235',salt,1000);
  assert.ok(S.sameBytes(a,b));assert.ok(!S.sameBytes(a,c));
  assert.equal(S.delayFor(4),0);assert.equal(S.delayFor(5),30000);assert.equal(S.delayFor(50),900000);
});

/* ---------- schedule logic (core.js + ui-kit.js) ---------- */
function loadApp(){
  const el=()=>new Proxy(function(){},{get:(_,k)=>k==='style'?{}:k==='classList'?{add(){},remove(){},toggle(){}}:el(),apply:()=>el()});
  const ctx={window:null,document:{querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},documentElement:{dataset:{},style:{setProperty(){}}},createElement:el},
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{},console,Intl,Date,Math,JSON,setTimeout,clearTimeout,URL,Blob,TextEncoder};
  ctx.window=ctx;vm.createContext(ctx);
  const src=read('js/core.js')+'\n;\n'+read('js/ui-kit.js')+'\n;globalThis.__T={get db(){return db},set db(v){db=v},occurrences,schedEnd,schedActive,migrate,startOfToday,localISO,dayShort,setLangForTest:l=>{lang=l}};';
  vm.runInContext(src,ctx);return ctx.__T;
}
const T=loadApp();
const ymd=d=>T.localISO(d.getTime()).slice(0,10);
function nextWeekday(dow){const d=new Date();d.setHours(0,0,0,0);do d.setDate(d.getDate()+1);while(d.getDay()!==dow);return d}
function mkPatient(over={}){return {id:'p1',name:'Test',sessions:[],payments:[],assignments:[],sessionDaysMask:0,sessionTimeMin:600,sessionWeeks:null,sessionStart:null,skipDates:[],...over}}
function occ(day,patients){const d=T.db;d.patients=patients;return T.occurrences(day,1).filter(x=>x.p.id===patients[0].id)}

test('weekly occurrence appears on its day only',()=>{
  const day=nextWeekday(3);const p=mkPatient({sessionDaysMask:1<<3});
  assert.equal(occ(day,[p]).length,1);
  const other=new Date(day);other.setDate(other.getDate()+1);
  assert.equal(occ(other,[p]).length,0);
});
test('skipped dates remove only that occurrence',()=>{
  const day=nextWeekday(3);const p=mkPatient({sessionDaysMask:1<<3,skipDates:[ymd(day)]});
  assert.equal(occ(day,[p]).length,0);
  const next=new Date(day);next.setDate(next.getDate()+7);
  assert.equal(occ(next,[p]).length,1);
});
test('a one-off appointment no longer hides the recurring session',()=>{
  const day=nextWeekday(3);const at=new Date(day);at.setHours(15,0,0,0);
  const p=mkPatient({sessionDaysMask:1<<3,nextAppointment:at.getTime()});
  assert.equal(occ(day,[p]).length,2);
  const same=new Date(day);same.setHours(10,0,0,0);
  assert.equal(occ(day,[{...p,nextAppointment:same.getTime()}]).length,1,'identical slot is not duplicated');
});
test('program end respects the number of weeks across DST',()=>{
  const start=new Date();start.setMonth(2,20);start.setHours(0,0,0,0);
  const end=new Date(T.schedEnd(mkPatient({sessionStart:start.getTime(),sessionWeeks:2})));
  assert.equal(end.getHours(),0);
  assert.equal(Math.round((end-start)/864e5),14);
});
test('migrate sanitises skipDates',()=>{
  const m=T.migrate({schemaVersion:2,patients:[mkPatient({skipDates:['2026-01-05','junk',5,'2026-01-05']})],cases:[],programs:[]});
  assert.equal(JSON.stringify(m.patients[0].skipDates),'["2026-01-05"]');
});
test('migrate drops non-object entries instead of throwing',()=>{
  const m=T.migrate({schemaVersion:2,patients:[null,'x',7,mkPatient()],cases:[null,{title:'c'}],programs:[5,null,{name:'g'}]});
  assert.equal(m.patients.length,1);
  assert.equal(m.cases.length,1);
  assert.ok(m.cases[0].id);
  assert.equal(m.programs.length,1);
});
test('migrate repairs patients without arrays even at the current schema',()=>{
  const m=T.migrate({schemaVersion:2,patients:[{id:'a',name:'n',sessions:[null,{id:'s'}],payments:'bad'}],cases:[],programs:[]});
  const p=m.patients[0];
  assert.ok(Array.isArray(p.sessions)&&Array.isArray(p.payments)&&Array.isArray(p.assignments));
  assert.equal(p.sessions.length,1);
  assert.equal(p.payments.length,0);
});
test('day labels exist for every supported language',()=>{
  for(const l of ['ar','en','fa','tr','fr','es','ur']){
    T.setLangForTest(l);
    for(let i=0;i<7;i++){const d=T.dayShort(i);assert.ok(typeof d==='string'&&d.length>0,l+' '+i);}
  }
});
