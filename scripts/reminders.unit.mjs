import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const read=p=>fs.readFileSync(p,'utf8');
const store={};
const sandbox={
  console,Intl,Date,Math,JSON,Set,Map,Number,String,Array,Object,
  localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
  document:{addEventListener(){},querySelector(){return null},documentElement:{classList:{contains:()=>false}}},
  addEventListener(){},
  navigator:{},
  loc:()=>'en',
  lang:'en',
  LANGS:{en:{dir:'ltr'}},
  fmtTime:d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),
  t:(k,p)=>k+(p?JSON.stringify(p):''),
  tn:(k,n,p)=>k+'#'+n+(p?JSON.stringify(p):''),
};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(read('js/reminders.js'),sandbox);
const run=s=>vm.runInContext(s,sandbox);
const MIN=6e4;
const at=(h,m,dd=0)=>{const d=new Date(2026,11,5+dd,h,m,0,0);return d};
const P=(id,name)=>({id,name:name||id});
const slot=(p,date)=>({p,date,timed:true,done:false});
const S=(o={})=>({remindLeads:[30],remindMorning:false,remindMorningAt:480,remindEvening:false,remindEveningAt:1200,remindNames:false,remindSound:true,notifications:true,...o});
const plan=(now,s,today,up,st={since:0,done:{}},hide=false)=>sandbox.rmPlan(now.getTime(),s,today,up,st,hide);

test('lead reminder fires inside its window and not before',()=>{
  const a=P('a'),ses=slot(a,at(10,0));
  const early=plan(at(9,29),S(),[ses],[]);
  assert.equal(early.groups.length,0);
  assert.equal(early.next,at(9,30).getTime());
  const due=plan(at(9,31),S(),[ses],[]);
  assert.equal(due.groups.length,1);
  assert.equal(due.groups[0].items[0].p.id,'a');
});
test('nothing fires after the session start window or when already done',()=>{
  const ses=slot(P('a'),at(10,0));
  assert.equal(plan(at(10,11),S(),[ses],[]).groups.length,0);
  assert.equal(plan(at(9,40),S(),[{...ses,done:true}],[]).groups.length,0);
  const id='l|a|'+at(10,0).getTime()+'|30';
  assert.equal(plan(at(9,40),S(),[ses],[],{since:0,done:{[id]:1}}).groups.length,0);
});
test('reminders older than the activation time are not replayed',()=>{
  const ses=slot(P('a'),at(10,0));
  assert.equal(plan(at(9,40),S(),[ses],[],{since:at(9,35).getTime(),done:{}}).groups.length,0);
  assert.equal(plan(at(9,40),S(),[ses],[],{since:at(9,20).getTime(),done:{}}).groups.length,1);
});
test('missed reminders catch up once per session using the closest lead',()=>{
  const ses=slot(P('a'),at(10,0));
  const r=plan(at(9,45),S({remindLeads:[10,30,60]}),[ses],[]);
  assert.equal(r.groups.length,1);
  assert.equal(r.groups[0].items.length,1);
  assert.equal(r.groups[0].items[0].L,30);
  assert.equal(r.groups[0].ids.length,2);
});
test('several due sessions merge into one notification sorted by time',()=>{
  const r=plan(at(9,55),S(),[slot(P('b'),at(10,20)),slot(P('a'),at(10,10))],[]);
  assert.equal(r.groups.length,1);
  assert.equal(r.groups[0].items.map(x=>x.p.id).join(),'a,b');
});
test('untimed sessions never produce lead reminders',()=>{
  const r=plan(at(9,45),S(),[{p:P('a'),date:at(23,59),timed:false,done:false}],[]);
  assert.equal(r.groups.length,0);
});
test('lead of one day works for tomorrow sessions',()=>{
  const r=plan(at(15,5),S({remindLeads:[1440]}),[],[slot(P('a'),at(15,0,1))]);
  assert.equal(r.groups.length,1);
  const r2=plan(at(14,55),S({remindLeads:[1440]}),[],[slot(P('a'),at(15,0,1))]);
  assert.equal(r2.groups.length,0);
  assert.equal(r2.next,at(15,0).getTime());
});
test('morning summary fires after its time with remaining sessions only',()=>{
  const s=S({remindLeads:[],remindMorning:true});
  const today=[slot(P('a'),at(11,0)),{...slot(P('b'),at(12,0)),done:true}];
  const r=plan(at(8,5),s,today,[]);
  assert.equal(r.groups.length,1);
  assert.equal(r.groups[0].kind,'morning');
  assert.equal(r.groups[0].items.length,1);
  assert.equal(plan(at(7,59),s,today,[]).next,at(8,0).getTime());
  assert.equal(plan(at(15,0),s,today,[]).groups.length,0);
});
test('evening summary lists tomorrow only',()=>{
  const s=S({remindLeads:[],remindEvening:true});
  const up=[slot(P('a'),at(9,0,1)),slot(P('b'),at(9,0,2))];
  const r=plan(at(20,5),s,[],up);
  assert.equal(r.groups.length,1);
  assert.equal(r.groups[0].kind,'evening');
  assert.equal(r.groups[0].items.length,1);
  assert.equal(plan(at(20,5),s,[],[slot(P('b'),at(9,0,2))]).groups.length,0);
});
test('messages hide patient names unless allowed',()=>{
  const ses=slot(P('a','Sara'),at(10,0));
  const g=plan(at(9,40),S(),[ses],[]).groups[0];
  const hidden=sandbox.rmMessage(g,at(9,40).getTime(),false);
  const shown=sandbox.rmMessage(g,at(9,40).getTime(),true);
  assert.ok(!JSON.stringify(hidden).includes('Sara'));
  assert.ok(shown.body.includes('Sara'));
  assert.ok(hidden.body.includes('10:00'));
});
test('message title switches to "now" at session time',()=>{
  const ses=slot(P('a'),at(10,0));
  const g=plan(at(10,0),S({remindLeads:[0]}),[ses],[]).groups[0];
  assert.ok(sandbox.rmMessage(g,at(10,0).getTime(),false).title.startsWith('rm.nowTitle'));
});
test('settings are sanitized',()=>{
  const o=sandbox.cleanRemind({remindLeads:[30,'10',999,'x',30],remindMorningAt:99999,remindEveningAt:'1260',notifications:'yes',remindSound:0});
  assert.deepEqual(JSON.parse(JSON.stringify(o.remindLeads)),[10,30]);
  assert.equal(o.remindMorningAt,480);
  assert.equal(o.remindEveningAt,1260);
  assert.equal(o.notifications,false);
  assert.equal(o.remindSound,true);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.cleanRemind({}).remindLeads)),[30]);
});
