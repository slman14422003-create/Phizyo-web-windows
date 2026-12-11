// Node unit tests for the storage engine (js/store.js): multi-tab version check,
// snapshot rotation and the verified legacy migration. No browser needed.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const sandbox = { console, structuredClone, JSON, Map, Set, Date, Math, Promise };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('js/store.js', 'utf8') + '\n;globalThis.__S=PhzStore;', sandbox);
const S = sandbox.__S;

const mkDb = (n, extra = {}) => ({
  schemaVersion: 2,
  patients: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Patient ' + i, sessions: [], payments: [] })),
  cases: [{ id: 'c1', title: 'Case' }],
  programs: [{ id: 'g1', title: 'Program' }],
  favorites: ['c1'],
  files: [],
  settings: { theme: 'dark', language: 'ar' },
  ...extra
});
const clone = o => JSON.parse(JSON.stringify(o));
const fresh = () => ({ rev: 0, ser: new Map() });

/* ---------- granular commit ---------- */

test('split/join round-trips and keeps order', () => {
  const db = mkDb(5);
  const { db: back, problems } = S.join(S.split(db), null);
  assert.equal(problems.length, 0);
  assert.deepEqual(clone(back), clone(db));
});

test('duplicate ids do not overwrite each other', () => {
  const db = mkDb(0);
  db.patients = [{ id: 'x', name: 'A' }, { id: 'x', name: 'B' }];
  const { db: back } = S.join(S.split(db), null);
  assert.deepEqual(back.patients.map(p => p.name), ['A', 'B']);
});

test('a save writes only the records that changed', async () => {
  const kv = S.memKV();
  const db = mkDb(50);
  let st = fresh();
  let r = await S.commit(kv, st, db, { now: 1000 });
  assert.ok(r.writes >= 50);
  st = { rev: r.rev, ser: r.ser };
  db.patients[7].name = 'Edited';
  r = await S.commit(kv, st, db, { now: 2000 });
  assert.equal(r.writes, 1, 'only one patient record');
  st = { rev: r.rev, ser: r.ser };
  r = await S.commit(kv, st, db, { now: 3000 });
  assert.equal(r.writes, 0, 'no change, no write');
  assert.equal(r.rev, st.rev, 'revision unchanged when nothing was written');
  db.patients.splice(3, 1);
  r = await S.commit(kv, st, db, { now: 4000 });
  assert.ok(!(await kv.tx('r', o => o.get(S.K.pat + 'p3'))), 'deleted patient record is removed');
});

/* ---------- multi-tab version check ---------- */

test('a stale tab is refused and cannot overwrite newer data', async () => {
  const kv = S.memKV();
  const db = mkDb(3);
  const first = await S.commit(kv, fresh(), db, { now: 1 });
  const tabA = { rev: first.rev, ser: first.ser };
  const tabB = { rev: first.rev, ser: first.ser };

  const dbA = clone(db);
  dbA.patients[0].name = 'From tab A';
  const a = await S.commit(kv, tabA, dbA, { now: 2 });
  assert.equal(a.rev, first.rev + 1);

  const dbB = clone(db);
  dbB.patients[0].name = 'From tab B (older view)';
  await assert.rejects(S.commit(kv, tabB, dbB, { now: 3 }), e => e.name === 'StaleError' && e.current === a.rev && e.base === tabB.rev);

  const stored = await S.load(kv);
  assert.equal(stored.db.patients[0].name, 'From tab A', 'newer data survived');
});

test('after reloading the stored state a tab can write again', async () => {
  const kv = S.memKV();
  const db = mkDb(2);
  const first = await S.commit(kv, fresh(), db, { now: 1 });
  await S.commit(kv, { rev: first.rev, ser: first.ser }, { ...db, favorites: [] }, { now: 2 });
  const loaded = await S.load(kv);
  loaded.db.patients[1].name = 'Now allowed';
  const r = await S.commit(kv, loaded.state, loaded.db, { now: 3 });
  assert.equal(r.rev, loaded.state.rev + 1);
});

test('concurrent writers: exactly one wins, the other is stale', async () => {
  const kv = S.memKV();
  const first = await S.commit(kv, fresh(), mkDb(2), { now: 1 });
  const mk = name => {
    const d = mkDb(2);
    d.patients[0].name = name;
    return S.commit(kv, { rev: first.rev, ser: first.ser }, d, { now: 2 });
  };
  const out = await Promise.allSettled([mk('A'), mk('B')]);
  assert.equal(out.filter(o => o.status === 'fulfilled').length, 1);
  assert.equal(out.filter(o => o.status === 'rejected' && o.reason.name === 'StaleError').length, 1);
});

test('failed transaction writes nothing (rollback)', async () => {
  const kv = S.memKV();
  const first = await S.commit(kv, fresh(), mkDb(2), { now: 1 });
  const before = JSON.stringify([...kv.data()]);
  await assert.rejects(S.commit(kv, { rev: 99, ser: first.ser }, mkDb(5), { now: 2 }));
  assert.equal(JSON.stringify([...kv.data()]), before);
});

/* ---------- snapshot rotation ---------- */

const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const snap = (ago, now, extra = {}) => ({ ts: now - ago, bytes: 1000, ...extra });

test('rotation keeps one snapshot per bucket across hour, day and week', () => {
  const now = 10 * DAY;
  const list = [];
  for (let m = 0; m < 8 * 24 * 60; m += 15) list.push(snap(m * MIN, now));
  const { keep, drop } = S.planSnapshots(list, now);
  assert.equal(keep.size + drop.length, list.length);
  assert.ok(keep.size <= 22, 'bounded: ' + keep.size);
  assert.ok(keep.size >= 10);
  const ages = [...keep].map(ts => now - ts);
  assert.ok(ages.every(a => a <= 7 * DAY), 'nothing older than a week');
  assert.ok(ages.includes(0), 'newest is kept');
  assert.ok(ages.filter(a => a <= HOUR).length <= 5, 'about one per 15 minutes in the last hour');
});

test('protected snapshots survive bucketing but are limited and expire', () => {
  const now = 20 * DAY;
  const list = [snap(0, now)];
  for (let i = 1; i <= 8; i++) list.push(snap(i * 10 * MIN, now, { protect: true }));
  list.push(snap(9 * DAY, now, { protect: true }));
  const { keep } = S.planSnapshots(list, now);
  const prot = [...keep].filter(ts => list.find(s => s.ts === ts).protect);
  assert.equal(prot.length, 5, 'at most 5 protected');
  assert.ok(!keep.has(now - 9 * DAY), 'expired protected snapshot dropped');
});

test('size and count caps drop the oldest first and never the newest', () => {
  const now = 10 * DAY;
  const list = Array.from({ length: 6 }, (_, i) => snap((i * 2 + 1) * DAY - DAY, now, { bytes: 20 * 1048576 }));
  const { keep } = S.planSnapshots(list, now, { maxBytes: 50 * 1048576 });
  assert.ok(keep.size <= 2);
  assert.ok(keep.has(list[0].ts), 'newest kept');
  const huge = [snap(0, now, { bytes: 500 * 1048576 })];
  assert.equal(S.planSnapshots(huge, now).keep.size, 1, 'a single oversized snapshot is still kept');
});

test('commit takes interval snapshots and a protected one before a shrink', async () => {
  const kv = S.memKV();
  const db = mkDb(10);
  let r = await S.commit(kv, fresh(), db, { now: 1_000_000 });
  let st = { rev: r.rev, ser: r.ser };
  assert.equal((await S.listSnapshots(kv)).length, 0, 'nothing to snapshot on first write');

  db.patients[0].name = 'x';
  r = await S.commit(kv, st, db, { now: 1_000_000 + 20 * MIN });
  st = { rev: r.rev, ser: r.ser };
  let list = await S.listSnapshots(kv);
  assert.equal(list.length, 1);
  assert.equal(list[0].reason, 'interval');
  assert.equal(list[0].counts.patients, 10);

  db.patients = db.patients.slice(0, 2);
  r = await S.commit(kv, st, db, { now: 1_000_000 + 21 * MIN });
  list = await S.listSnapshots(kv);
  assert.equal(list[0].reason, 'shrink');
  assert.ok(list[0].protect);
  assert.equal(list[0].counts.patients, 10, 'snapshot holds the state BEFORE the delete');

  const raw = await S.readSnapshot(kv, list[0].ts);
  assert.equal(S.snapshotToDb(raw).patients.length, 10);
});

/* ---------- migration ---------- */

const legacyRec = (db, savedAt = 5) => ({ schemaVersion: 2, savedAt, data: db });
const migrateFn = d => ({ ...d, schemaVersion: 2, settings: { ...d.settings, migrated: true } });

test('legacy blob migrates, verifies, then the old keys are removed', async () => {
  const db = mkDb(20);
  const kv = S.memKV([['main', legacyRec(db)], ['prev', legacyRec(mkDb(3))], ['meta', { prevAt: 1 }]]);
  const out = await S.migrateLegacy(kv, { migrate: migrateFn, schema: 2, build: 't', now: 77 });
  assert.equal(out.from, 'main');
  assert.equal(out.db.patients.length, 20);
  assert.equal(out.db.settings.migrated, true);
  const keys = [...kv.data().keys()];
  assert.ok(!keys.includes('main') && !keys.includes('prev'), 'legacy removed after verification');
  assert.ok(keys.some(k => k.startsWith('snap:')), 'a protected pre-migration snapshot exists');
  const again = await S.load(kv);
  assert.equal(again.db.patients.length, 20);
  assert.equal(await S.migrateLegacy(kv, { migrate: migrateFn }), null, 'second run is a no-op');
});

test('verification failure rolls back and leaves the legacy data untouched', async () => {
  const db = mkDb(5);
  const kv = S.memKV([['main', legacyRec(db)]]);
  const orig = kv.tx.bind(kv);
  /* Corrupt one record between the write and the read-back. */
  let writes = 0;
  kv.tx = (mode, fn) =>
    orig(mode, async ops => {
      const wrapped = { ...ops, put: (k, v) => ops.put(k, k === S.K.pat + 'p2' && ++writes === 1 ? '{"id":"p2","name":"CORRUPT"}' : v) };
      return fn(wrapped);
    });
  await assert.rejects(S.migrateLegacy(kv, { migrate: migrateFn, now: 9 }), /verify/);
  const keys = [...kv.data().keys()];
  assert.ok(keys.includes('main'), 'legacy main still there');
  assert.ok(!keys.some(k => k.startsWith('v3:')), 'new records rolled back');
  assert.ok(!keys.some(k => k.startsWith('snap')), 'snapshot rolled back');
});

test('a damaged main falls back to prev', async () => {
  const kv = S.memKV([['main', { broken: true }], ['prev', legacyRec(mkDb(4))]]);
  const out = await S.migrateLegacy(kv, { migrate: migrateFn, now: 1 });
  assert.equal(out.from, 'prev');
  assert.equal(out.db.patients.length, 4);
});

test('no legacy data returns null (fresh install)', async () => {
  assert.equal(await S.migrateLegacy(S.memKV(), { migrate: migrateFn }), null);
});

test('load reports broken records so the app can fall back to a snapshot', async () => {
  const kv = S.memKV();
  const r = await S.commit(kv, fresh(), mkDb(5), { now: 1 });
  await kv.tx('rw', async o => o.del(S.K.pat + 'p1'));
  const loaded = await S.load(kv);
  assert.ok(loaded.broken && loaded.broken.length);
  assert.equal(r.rev, 1);
});

test('latestSnapshot and replaceAll restore a healthy state', async () => {
  const kv = S.memKV();
  const db = mkDb(8);
  let r = await S.commit(kv, fresh(), db, { now: 1000000 });
  db.patients[0].name = 'changed';
  r = await S.commit(kv, { rev: r.rev, ser: r.ser }, db, { now: 1000000 + 30 * MIN });
  const snap = await S.latestSnapshot(kv);
  assert.equal(snap.data.patients.length, 8);
  await S.replaceAll(kv, snap.data, { now: 5 });
  const loaded = await S.load(kv);
  assert.equal(loaded.db.patients[0].name, 'Patient 0');
  assert.ok(loaded.state.rev > r.rev);
});

/* ---------- persistent error log ---------- */

test('error log is capped', async () => {
  const kv = S.memKV();
  for (let i = 0; i < 5; i++) await S.appendLog(kv, Array.from({ length: 40 }, (_, j) => ({ k: 'e', m: 'm' + i + j, t: i * 100 + j })), 100);
  const log = await S.readLog(kv);
  assert.equal(log.length, 100);
  assert.equal(log[99].m, 'm439');
});

test('commit survives a damaged index record in the previous state', async () => {
  const kv = S.memKV();
  const first = await S.commit(kv, fresh(), mkDb(3));
  const broken = new Map(first.ser);
  broken.set(S.K.idx, '{not json');
  const r = await S.commit(kv, { rev: first.rev, ser: broken }, mkDb(4));
  assert.equal(r.rev, first.rev + 1);
  const back = await S.load(kv);
  assert.equal(back.db.patients.length, 4);
});

test('an identical state is not snapshotted twice', async () => {
  const kv = S.memKV();
  const a = await S.commit(kv, fresh(), mkDb(2));
  const first = await S.snapshotNow(kv, { rev: a.rev, ser: a.ser }, 'manual');
  const second = await S.snapshotNow(kv, { rev: a.rev, ser: a.ser }, 'manual');
  assert.ok(first);
  assert.equal(second, null);
});
