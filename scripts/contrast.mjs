import fs from 'node:fs';

const css = fs.readFileSync('css/tokens.css', 'utf8');
const AA_TEXT = 4.5;
const AA_UI = 3;

const splitTop = s => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
};

const blocks = [];
for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
  const sel = m[1].trim();
  const decls = {};
  for (const d of m[2].matchAll(/(--[\w-]+):\s*((?:[^;()]|\([^()]*(?:\([^()]*\)[^()]*)*\))+)/g)) decls[d[1]] = d[2].trim();
  if (Object.keys(decls).length) blocks.push({ sel, decls });
}

const palettes = ['terracotta', 'ocean', 'emerald', 'violet', 'rose', 'graphite'];
const rawFor = palette => {
  const vars = {};
  for (const b of blocks) if (b.sel === ':root' || b.sel === ':root,[data-theme=light]') Object.assign(vars, b.decls);
  if (palette !== 'terracotta') for (const b of blocks) if (b.sel === `html[data-palette=${palette}]`) Object.assign(vars, b.decls);
  return vars;
};

const hex = h => {
  let s = h.slice(1);
  if (s.length === 3) s = [...s].map(c => c + c).join('');
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16), a: s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1 };
};

const resolve = (v, vars, theme, seen = 0) => {
  v = v.trim();
  if (seen > 20) throw new Error('loop ' + v);
  if (v[0] === '#') return hex(v);
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m = v.match(/^var\((--[\w-]+)\)$/);
  if (m) return resolve(vars[m[1]], vars, theme, seen + 1);
  m = v.match(/^light-dark\((.*)\)$/s);
  if (m) {
    const [l, d] = splitTop(m[1]);
    return resolve(theme === 'dark' ? d : l, vars, theme, seen + 1);
  }
  m = v.match(/^color-mix\(in srgb,(.*)\)$/s);
  if (m) {
    const parts = splitTop(m[1]).map(p => {
      const pm = p.match(/^(.*?)\s+([\d.]+)%$/);
      return pm ? { c: resolve(pm[1], vars, theme, seen + 1), p: Number(pm[2]) / 100 } : { c: resolve(p, vars, theme, seen + 1), p: null };
    });
    if (parts[0].p == null && parts[1].p == null) parts[0].p = parts[1].p = 0.5;
    else if (parts[0].p == null) parts[0].p = 1 - parts[1].p;
    else if (parts[1].p == null) parts[1].p = 1 - parts[0].p;
    const [x, y] = parts;
    const a = x.c.a * x.p + y.c.a * y.p;
    if (!a) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = k => (x.c[k] * x.c.a * x.p + y.c[k] * y.c.a * y.p) / a;
    return { r: ch('r'), g: ch('g'), b: ch('b'), a: x.p + y.p < 1 ? a * (x.p + y.p) : a };
  }
  throw new Error('cannot resolve ' + v);
};

const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
const lin = c => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
export const ratio = (fg, bg) => {
  const f = over(fg, bg);
  const a = lum(f);
  const b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const SURF = ['--bg', '--surface', '--surface2'];
const SOFT = { '--accent': '--accent-soft', '--accent-dark': '--accent-soft', '--green': '--green-soft', '--gold': '--gold-soft', '--red': '--red-soft' };
const PAIRS = [];
for (const fg of ['--ink', '--muted', '--muted2', '--accent', '--accent-dark', '--green', '--gold', '--red']) for (const bg of SURF) PAIRS.push([fg, bg, AA_TEXT]);
for (const [fg, bg] of Object.entries(SOFT)) PAIRS.push([fg, bg, AA_TEXT]);
PAIRS.push(['--ink', '--accent-soft', AA_TEXT], ['--on-accent', '--accent', AA_TEXT], ['--btn-ink', '--accent', AA_TEXT], ['--on-red', '--red', AA_TEXT], ['--on-deep', '--deep', AA_TEXT]);
PAIRS.push(['--hero-ink', '--hero-bg', AA_TEXT], ['--hero-sub', '--hero-bg', AA_TEXT], ['--hero-accent', '--hero-bg', AA_TEXT], ['--hero-btn-ink', '--hero-btn', AA_TEXT]);
for (const bg of ['--bg', '--surface']) PAIRS.push(['--focus', bg, AA_UI]);
PAIRS.push(['--accent', '--bg', AA_UI]);

export function audit() {
  const rows = [];
  for (const pal of palettes) {
    const raw = rawFor(pal);
    for (const theme of ['light', 'dark']) {
      const vars = { ...raw };
      for (const [fg, bg, min] of PAIRS) {
        if (!(fg in vars) || !(bg in vars)) continue;
        const b = resolve(vars[bg], vars, theme);
        const f = resolve(vars[fg], vars, theme);
        const r = ratio(f, over(b, { r: 255, g: 255, b: 255, a: 1 }));
        rows.push({ pal, theme, fg, bg, min, r });
      }
    }
  }
  return rows;
}

if (process.argv[1] && process.argv[1].endsWith('contrast.mjs')) {
  const rows = audit();
  const bad = rows.filter(x => x.r < x.min - 0.005);
  const seen = new Set();
  for (const x of bad) {
    const k = `${x.pal}/${x.theme} ${x.fg} on ${x.bg}`;
    if (seen.has(k)) continue;
    seen.add(k);
    console.log(`FAIL ${k}: ${x.r.toFixed(2)} < ${x.min}`);
  }
  console.log(`contrast: ${rows.length} pairs, ${bad.length} below AA`);
  process.exit(bad.length ? 1 : 0);
}
