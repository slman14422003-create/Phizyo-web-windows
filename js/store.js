/*
 * PhzStore: the storage engine of My Phizyo.
 *
 * Pure logic with no DOM and no app globals, so it can be unit-tested in Node.
 * It talks to a tiny key-value interface ("kv") instead of IndexedDB directly:
 *
 *   kv.tx(mode, fn)  mode is 'r' or 'rw'. fn receives ops and its returned
 *                    promise decides the transaction: if fn throws, nothing
 *                    is written (the whole transaction is rolled back).
 *   ops.get(key) / ops.put(key, value) / ops.del(key)
 *   ops.keys(prefix) -> [key]      ops.all(prefix) -> [[key, value]]
 *
 * Storage model (all keys live in the "kv" object store of "myphizyo"):
 *   v3:meta      {v, rev, savedAt, counts, ...}   revision counter, written last
 *   v3:idx       {patients:[key], cases:[key], programs:[key]}   ordering
 *   v3:p:<id>    one JSON string per patient
 *   v3:c:<id>    one JSON string per case
 *   v3:g:<id>    one JSON string per program
 *   v3:set       settings JSON
 *   v3:misc      everything else at the top level (favorites, files, ...)
 *   snap:<ts>    rolling snapshot body (JSON string)
 *   snapm:<ts>   rolling snapshot metadata (small, listed without the body)
 *   errlog       capped persistent error log (no patient data)
 *   main / prev  legacy single-blob records, removed after a verified migration
 *
 * Every write happens inside one transaction that first re-reads v3:meta and
 * refuses to continue when its revision differs from the one this tab last
 * saw. That is what stops an old tab from overwriting newer data.
 */
const PhzStore = (() => {
  const P = 'v3:';
  const K = {
    meta: P + 'meta',
    idx: P + 'idx',
    set: P + 'set',
    misc: P + 'misc',
    pat: P + 'p:',
    cas: P + 'c:',
    prg: P + 'g:',
    snap: 'snap:',
    snapMeta: 'snapm:',
    errlog: 'errlog'
  };
  const COLLECTIONS = [
    ['patients', K.pat],
    ['cases', K.cas],
    ['programs', K.prg]
  ];
  const CORE_KEYS = new Set(['patients', 'cases', 'programs', 'settings']);

  const DAY = 86400000;
  const SNAP_CFG = {
    minGap: 15 * 60000,
    tiers: [
      { maxAge: 3600000, bucket: 900000 },
      { maxAge: DAY, bucket: 4 * 3600000 },
      { maxAge: 7 * DAY, bucket: DAY }
    ],
    protectMaxAge: 7 * DAY,
    protectMax: 5,
    maxCount: 24,
    maxBytes: 48 * 1048576
  };

  class StaleError extends Error {
    constructor(current, base) {
      super('stale');
      this.name = 'StaleError';
      this.current = current;
      this.base = base;
    }
  }

  /* ---------- helpers ---------- */

  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16);
  }

  function countsOf(db) {
    return {
      patients: (db.patients || []).length,
      cases: (db.cases || []).length,
      programs: (db.programs || []).length
    };
  }

  const totalOf = c => c.patients + c.cases + c.programs;
  const isStale = (storedRev, baseRev) => (storedRev || 0) !== (baseRev || 0);

  /* ---------- db <-> records ---------- */

  /** Turns the in-memory db into a Map(key -> JSON string). */
  function split(db) {
    const rec = new Map();
    const idx = { patients: [], cases: [], programs: [] };
    for (const [col, prefix] of COLLECTIONS) {
      const used = new Set();
      for (const item of db[col] || []) {
        const base = String(item && item.id != null ? item.id : idx[col].length);
        let sk = base;
        let n = 1;
        while (used.has(sk)) sk = base + '~' + n++;
        used.add(sk);
        idx[col].push(sk);
        rec.set(prefix + sk, JSON.stringify(item));
      }
    }
    rec.set(K.set, JSON.stringify(db.settings || {}));
    const misc = {};
    for (const k of Object.keys(db)) if (!CORE_KEYS.has(k)) misc[k] = db[k];
    rec.set(K.misc, JSON.stringify(misc));
    rec.set(K.idx, JSON.stringify(idx));
    return rec;
  }

  /** Rebuilds the db object from records. Returns {db, problems}. */
  function join(rec, meta) {
    const problems = [];
    const parse = (key, fallback) => {
      const s = rec.get(key);
      if (s == null) {
        problems.push('missing ' + key);
        return fallback;
      }
      try {
        return JSON.parse(s);
      } catch {
        problems.push('corrupt ' + key);
        return fallback;
      }
    };
    const idx = parse(K.idx, { patients: [], cases: [], programs: [] });
    const db = {};
    for (const [col, prefix] of COLLECTIONS) {
      db[col] = (idx[col] || []).map(sk => parse(prefix + sk, null)).filter(x => x !== null);
    }
    db.settings = parse(K.set, {});
    Object.assign(db, parse(K.misc, {}));
    if (meta && meta.counts) {
      const c = countsOf(db);
      for (const col of Object.keys(c)) {
        if (c[col] !== meta.counts[col]) problems.push('count ' + col);
      }
    }
    return { db, problems };
  }

  /** Builds a snapshot body from serialised records without re-stringifying. */
  function bodyFromSer(ser) {
    const idx = JSON.parse(ser.get(K.idx) || '{}');
    const list = (col, prefix) => '[' + (idx[col] || []).map(sk => ser.get(prefix + sk)).join(',') + ']';
    return (
      '{"patients":' + list('patients', K.pat) +
      ',"cases":' + list('cases', K.cas) +
      ',"programs":' + list('programs', K.prg) +
      ',"settings":' + (ser.get(K.set) || '{}') +
      ',"misc":' + (ser.get(K.misc) || '{}') + '}'
    );
  }

  /** Converts a parsed snapshot body back into a plain db object. */
  function snapshotToDb(obj) {
    return Object.assign({}, obj.misc || {}, {
      patients: obj.patients || [],
      cases: obj.cases || [],
      programs: obj.programs || [],
      settings: obj.settings || {}
    });
  }

  /* ---------- snapshot rotation (pure) ---------- */

  /**
   * Decides which snapshots to keep.
   * list: [{ts, bytes, protect}]  ->  {keep:Set<ts>, drop:[ts]}
   * Rules: one snapshot per bucket (15 min for the last hour, 4 h for the
   * last day, 1 day for the last week); "protect" snapshots (taken before a
   * destructive change) are exempt from bucketing but limited in number and
   * age; then the count and byte caps drop the oldest first. The newest
   * snapshot is never dropped.
   */
  function planSnapshots(list, now, cfg) {
    cfg = Object.assign({}, SNAP_CFG, cfg || {});
    const sorted = [...list].sort((a, b) => b.ts - a.ts);
    const keep = new Map();
    const seen = new Set();
    let protectedCount = 0;
    for (const s of sorted) {
      const age = now - s.ts;
      if (s.protect) {
        if (age <= cfg.protectMaxAge && protectedCount < cfg.protectMax) {
          keep.set(s.ts, s);
          protectedCount++;
        }
        continue;
      }
      const ti = cfg.tiers.findIndex(t => age <= t.maxAge);
      if (ti < 0) continue;
      const id = ti + ':' + Math.floor(s.ts / cfg.tiers[ti].bucket);
      if (seen.has(id)) continue;
      seen.add(id);
      keep.set(s.ts, s);
    }
    if (!keep.size && sorted.length) keep.set(sorted[0].ts, sorted[0]);
    const newest = sorted.length ? sorted[0].ts : null;
    if (newest != null && !keep.has(newest)) keep.set(newest, sorted[0]);

    const order = () => [...keep.values()].sort((a, b) => b.ts - a.ts);
    const total = () => order().reduce((n, s) => n + (s.bytes || 0), 0);
    const dropOldest = () => {
      const arr = order();
      const victim = [...arr].reverse().find(s => !s.protect && s.ts !== newest)
        || [...arr].reverse().find(s => s.ts !== newest);
      if (!victim) return false;
      keep.delete(victim.ts);
      return true;
    };
    while (keep.size > cfg.maxCount && dropOldest());
    while (total() > cfg.maxBytes && keep.size > 1 && dropOldest());

    return {
      keep: new Set(keep.keys()),
      drop: sorted.filter(s => !keep.has(s.ts)).map(s => s.ts)
    };
  }

  /* ---------- snapshots inside a transaction ---------- */

  async function listSnapshotsIn(ops) {
    const rows = await ops.all(K.snapMeta);
    return rows.map(r => r[1]).filter(Boolean).sort((a, b) => b.ts - a.ts);
  }

  async function writeSnapshot(ops, ser, now, why, cfg) {
    const body = bodyFromSer(ser);
    const sig = fnv(body);
    const list = await listSnapshotsIn(ops);
    if (list.length && list[0].sig === sig && list[0].bytes === body.length) return null;
    let ts = now;
    while (list.some(s => s.ts === ts)) ts++;
    const idx = JSON.parse(ser.get(K.idx) || '{}');
    const counts = {
      patients: (idx.patients || []).length,
      cases: (idx.cases || []).length,
      programs: (idx.programs || []).length
    };
    const meta = {
      ts,
      bytes: body.length,
      sig,
      reason: why.reason,
      protect: !!why.protect,
      counts
    };
    ops.put(K.snap + ts, body);
    ops.put(K.snapMeta + ts, meta);
    const plan = planSnapshots(list.concat(meta), now, cfg);
    for (const d of plan.drop) {
      ops.del(K.snap + d);
      ops.del(K.snapMeta + d);
    }
    return meta;
  }

  /* ---------- load / commit ---------- */

  async function load(kv) {
    return kv.tx('r', async ops => {
      const meta = await ops.get(K.meta);
      if (!meta) return null;
      const ser = new Map(await ops.all(P));
      ser.delete(K.meta);
      const { db, problems } = join(ser, meta);
      if (problems.length) return { broken: problems, meta };
      return { db, state: { rev: meta.rev, ser }, meta };
    });
  }

  /**
   * Writes only what changed. Refuses (StaleError) when another tab saved
   * after this tab last loaded or wrote. state = {rev, ser}.
   */
  async function commit(kv, state, db, o) {
    o = o || {};
    const now = o.now || Date.now();
    const next = split(db);
    return kv.tx('rw', async ops => {
      const meta = await ops.get(K.meta);
      const curRev = meta ? meta.rev : 0;
      if (isStale(curRev, state.rev)) throw new StaleError(curRev, state.rev);

      const changed = [];
      const removed = [];
      for (const [k, v] of next) if (state.ser.get(k) !== v) changed.push(k);
      for (const k of state.ser.keys()) if (!next.has(k)) removed.push(k);
      if (!changed.length && !removed.length && !o.force) {
        return { rev: state.rev, ser: state.ser, writes: 0, snapshot: null };
      }

      let snapshot = null;
      if (state.ser.size && state.ser.has(K.idx)) {
        let prevIdx = {};
        try {
          prevIdx = JSON.parse(state.ser.get(K.idx)) || {};
        } catch {}
        const prevTotal = COLLECTIONS.reduce((n, [col]) => n + (Array.isArray(prevIdx[col]) ? prevIdx[col].length : 0), 0);
        const nextTotal = totalOf(countsOf(db));
        const list = await listSnapshotsIn(ops);
        const lastTs = list.length ? list[0].ts : 0;
        const shrink = nextTotal < prevTotal;
        const due = now - lastTs >= SNAP_CFG.minGap;
        if (prevTotal > 0 && (shrink || due || o.snapshot)) {
          snapshot = await writeSnapshot(
            ops,
            state.ser,
            now,
            {
              reason: o.snapshot || (shrink ? 'shrink' : 'interval'),
              protect: shrink || !!o.snapshot
            },
            o.cfg
          );
        }
      }

      for (const k of changed) ops.put(k, next.get(k));
      for (const k of removed) ops.del(k);
      const rev = curRev + 1;
      ops.put(K.meta, {
        v: 3,
        rev,
        savedAt: now,
        counts: countsOf(db),
        schema: o.schema || 0,
        build: o.build || '',
        writer: o.writer || ''
      });
      return { rev, ser: next, writes: changed.length + removed.length, snapshot };
    });
  }

  /** Replaces everything (restore from snapshot / safe mode rebuild). */
  async function replaceAll(kv, db, o) {
    o = o || {};
    const now = o.now || Date.now();
    const next = split(db);
    return kv.tx('rw', async ops => {
      const meta = await ops.get(K.meta);
      const curRev = meta ? meta.rev : 0;
      for (const k of await ops.keys(P)) ops.del(k);
      for (const [k, v] of next) ops.put(k, v);
      const rev = curRev + 1;
      ops.put(K.meta, {
        v: 3,
        rev,
        savedAt: now,
        counts: countsOf(db),
        schema: o.schema || 0,
        build: o.build || '',
        writer: o.writer || ''
      });
      return { rev, ser: next, writes: next.size, snapshot: null };
    });
  }

  /* ---------- legacy migration ---------- */

  const validLegacy = rec =>
    !!rec && typeof rec === 'object' && !!rec.data && typeof rec.data === 'object' &&
    Array.isArray(rec.data.patients) && Array.isArray(rec.data.cases) && Array.isArray(rec.data.programs);

  /**
   * Moves the old "main" blob into per-record storage.
   * Order matters: write new records, read them back and compare, and only
   * then delete the old blob. On any failure the new records are removed and
   * the legacy data stays exactly where it was.
   * Returns {db, state, from} or null when there is no legacy data.
   */
  async function migrateLegacy(kv, o) {
    const now = o.now || Date.now();
    const legacy = await kv.tx('r', async ops => ({
      main: await ops.get('main'),
      prev: await ops.get('prev'),
      meta: await ops.get(K.meta)
    }));
    if (legacy.meta) return null;
    const src = validLegacy(legacy.main) ? legacy.main : validLegacy(legacy.prev) ? legacy.prev : null;
    if (!src) return null;
    const from = src === legacy.main ? 'main' : 'prev';
    const srcCounts = countsOf(src.data);
    const db = o.migrate(src.data);
    const ser = split(db);

    const wrote = await kv.tx('rw', async ops => {
      if (await ops.get(K.meta)) return false;
      for (const [k, v] of ser) ops.put(k, v);
      const meta = {
        v: 3,
        rev: 1,
        savedAt: now,
        counts: countsOf(db),
        schema: o.schema || 0,
        build: o.build || '',
        migratedFrom: from
      };
      ops.put(K.meta, meta);
      const body = bodyFromSer(ser);
      const m = {
        ts: now,
        bytes: body.length,
        sig: fnv(body),
        reason: 'migration',
        protect: true,
        counts: countsOf(db)
      };
      ops.put(K.snap + now, body);
      ops.put(K.snapMeta + now, m);
      return true;
    });
    if (!wrote) return null;

    const rollback = () =>
      kv.tx('rw', async ops => {
        for (const k of await ops.keys(P)) ops.del(k);
        ops.del(K.snap + now);
        ops.del(K.snapMeta + now);
      });

    let back;
    try {
      back = await load(kv);
      if (!back || back.broken) throw new Error('verify: unreadable');
      if (back.state.ser.size !== ser.size) throw new Error('verify: size');
      for (const [k, v] of ser) if (back.state.ser.get(k) !== v) throw new Error('verify: ' + k);
      const bc = countsOf(back.db);
      for (const col of Object.keys(bc)) {
        if (bc[col] !== srcCounts[col]) throw new Error('verify: count ' + col);
      }
    } catch (e) {
      await rollback().catch(() => {});
      throw e;
    }

    await kv.tx('rw', async ops => {
      ops.del('main');
      ops.del('prev');
    });
    return { db: back.db, state: back.state, from };
  }

  /* ---------- snapshot API ---------- */

  const listSnapshots = kv => kv.tx('r', listSnapshotsIn);

  async function readSnapshot(kv, ts) {
    const body = await kv.tx('r', ops => ops.get(K.snap + ts));
    if (typeof body !== 'string') return null;
    return JSON.parse(body);
  }

  async function latestSnapshot(kv) {
    const list = await listSnapshots(kv);
    for (const m of list) {
      try {
        const s = await readSnapshot(kv, m.ts);
        if (s && Array.isArray(s.patients)) return { meta: m, data: snapshotToDb(s) };
      } catch {}
    }
    return null;
  }

  /** Takes a snapshot of the current stored state on demand. */
  async function snapshotNow(kv, state, reason, cfg) {
    return kv.tx('rw', async ops => {
      if (!state.ser.size) return null;
      return writeSnapshot(ops, state.ser, Date.now(), { reason, protect: true }, cfg);
    });
  }

  /* ---------- persistent error log ---------- */

  async function appendLog(kv, entries, cap) {
    cap = cap || 100;
    return kv.tx('rw', async ops => {
      const cur = (await ops.get(K.errlog)) || [];
      const next = cur.concat(entries).slice(-cap);
      ops.put(K.errlog, next);
      return next.length;
    });
  }

  const readLog = kv => kv.tx('r', async ops => (await ops.get(K.errlog)) || []);

  /* ---------- adapters ---------- */

  function idbKV(getDb) {
    const range = p => IDBKeyRange.bound(p, p + '\uffff');
    const req = r =>
      new Promise((ok, no) => {
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
    return {
      tx(mode, fn) {
        return new Promise((res, rej) => {
          let tx;
          try {
            tx = getDb().transaction('kv', mode === 'r' ? 'readonly' : 'readwrite');
          } catch (e) {
            return rej(e);
          }
          const st = tx.objectStore('kv');
          const ops = {
            get: k => req(st.get(k)),
            put: (k, v) => {
              st.put(v, k);
            },
            del: k => {
              st.delete(k);
            },
            keys: p => req(st.getAllKeys(range(p))),
            all: async p => {
              const keys = await req(st.getAllKeys(range(p)));
              const vals = await req(st.getAll(range(p)));
              return keys.map((k, i) => [k, vals[i]]);
            }
          };
          let out;
          let err = null;
          tx.oncomplete = () => (err ? rej(err) : res(out));
          tx.onerror = () => rej(err || tx.error);
          tx.onabort = () => rej(err || tx.error || new Error('aborted'));
          Promise.resolve()
            .then(() => fn(ops))
            .then(
              v => {
                out = v;
              },
              e => {
                err = e;
                try {
                  tx.abort();
                } catch {}
              }
            );
        });
      }
    };
  }

  /** In-memory kv with the same semantics (tests, and a last-resort fallback). */
  function memKV(initial) {
    let data = new Map(initial || []);
    let chain = Promise.resolve();
    const ranged = (m, p) => [...m.keys()].filter(k => k.startsWith(p)).sort();
    return {
      data: () => data,
      tx(mode, fn) {
        const run = async () => {
          const work = new Map(data);
          const ops = {
            get: async k => (work.has(k) ? structuredClone(work.get(k)) : undefined),
            put: (k, v) => {
              work.set(k, structuredClone(v));
            },
            del: k => {
              work.delete(k);
            },
            keys: async p => ranged(work, p),
            all: async p => ranged(work, p).map(k => [k, structuredClone(work.get(k))])
          };
          const out = await fn(ops);
          if (mode !== 'r') data = work;
          return out;
        };
        const p = chain.then(run, run);
        chain = p.catch(() => {});
        return p;
      }
    };
  }

  return {
    K,
    SNAP_CFG,
    StaleError,
    fnv,
    countsOf,
    isStale,
    split,
    join,
    bodyFromSer,
    snapshotToDb,
    planSnapshots,
    load,
    commit,
    replaceAll,
    migrateLegacy,
    listSnapshots,
    readSnapshot,
    latestSnapshot,
    snapshotNow,
    appendLog,
    readLog,
    idbKV,
    memKV
  };
})();
if (typeof window !== 'undefined') window.PhzStore = PhzStore;
