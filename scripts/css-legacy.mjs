// Lowers modern CSS (light-dark(), color-mix()) so it works on Chromium 108
// (the last Chromium that runs on Windows 7 / 8 / 8.1, used by Electron 22).
// Only used by the desktop build (DESKTOP=1). The web/PWA build is untouched.

const HEX = /^#([0-9a-f]{3,8})$/i;

function parseHex(v) {
  const m = HEX.exec(String(v).trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('');
  if (h.length !== 6 && h.length !== 8) return null;
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a };
}

// Split on a separator that is not inside (), [] or quotes.
function splitTop(s, sep) {
  const out = []; let depth = 0, q = '', cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') { cur += s[++i] || ''; } else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    if (c === sep && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

// Index of the matching ")" for the "(" located at openIdx.
function matchParen(s, openIdx) {
  let depth = 0, q = '';
  for (let i = openIdx; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '(') depth++;
    else if (c === ')') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function findCall(s, name, from = 0) {
  const re = new RegExp('(^|[^\\w-])' + name.replace(/[-]/g, '\\-') + '\\(', 'g');
  re.lastIndex = from;
  const m = re.exec(s);
  if (!m) return null;
  const start = m.index + m[1].length;
  const open = start + name.length;
  const end = matchParen(s, open);
  if (end < 0) return null;
  return { start, open, end };
}

// light-dark(a,b)  ->  a (mode "light") or b (mode "dark")
function pickLightDark(s, mode) {
  for (;;) {
    const c = findCall(s, 'light-dark');
    if (!c) return s;
    const args = splitTop(s.slice(c.open + 1, c.end), ',');
    const v = (mode === 'light' ? args[0] : args[1] ?? args[0]).trim();
    s = s.slice(0, c.start) + v + s.slice(c.end + 1);
  }
}

// ---------- pass 1: which custom properties are plain hex colours? ----------
function collectHexVars(src) {
  // name -> list of definitions; each is {hex:true} | {alias:'--x'} | {other:true}
  const defs = new Map();
  const re = /(--[\w-]+)\s*:\s*([^;}]+)/g;
  let m;
  while ((m = re.exec(src))) {
    const name = m[1];
    const val = m[2].trim().replace(/\s*!important$/i, '');
    const ld = /^light-dark\(\s*(#[0-9a-f]{3,8})\s*,\s*(#[0-9a-f]{3,8})\s*\)$/i.exec(val);
    const hexes = ld ? [ld[1], ld[2]] : [val];
    const al = /^var\(\s*(--[\w-]+)\s*\)$/.exec(val);
    let d;
    if (hexes.every(h => { const p = parseHex(h); return p && p.a === 1; })) d = { hex: true };
    else if (al) d = { alias: al[1] };
    else d = { other: true };
    if (!defs.has(name)) defs.set(name, []);
    defs.get(name).push(d);
  }
  // fixpoint: a variable is "known" when every definition is hex or an alias of a known variable
  const known = new Set();
  for (let changed = true; changed;) {
    changed = false;
    for (const [name, list] of defs) {
      if (known.has(name)) continue;
      if (list.every(d => d.hex || (d.alias && known.has(d.alias)))) { known.add(name); changed = true; }
    }
  }
  return known;
}

// ---------- colour helpers ----------
function classify(color, known) {
  const c = color.trim();
  if (/^transparent$/i.test(c)) return { kind: 'transparent' };
  const hx = parseHex(c);
  if (hx && hx.a === 1) return { kind: 'hex', ...hx };
  const v = /^var\(\s*(--[\w-]+)\s*\)$/.exec(c);
  if (v && known.has(v[1])) return { kind: 'var', name: v[1] };
  return { kind: 'unknown', raw: c };
}
const ch = (col, k) => col.kind === 'var' ? `var(${col.name}-${k})` : String(col[k]);
const num = n => String(Math.round(n * 10000) / 10000);

const stats = { mixes: 0, fallbacks: 0, fallbackList: new Set() };

function lowerMix(text, known) {
  for (let from = 0; ;) {
    const c = findCall(text, 'color-mix', from);
    if (!c) return text;
    let inner = lowerMix(text.slice(c.open + 1, c.end), known);
    const args = splitTop(inner, ',').map(a => a.trim());
    let rep = null;
    stats.mixes++;
    if (/^in\s+srgb$/i.test(args[0]) && args.length === 3) {
      const parse = a => {
        const m = /^([\s\S]*?)(?:\s+(\d*\.?\d+)%)?\s*$/.exec(a);
        return { color: m[1], pct: m[2] === undefined ? null : parseFloat(m[2]) };
      };
      let A = parse(args[1]), B = parse(args[2]);
      let p1 = A.pct, p2 = B.pct;
      if (p1 === null && p2 === null) { p1 = 50; p2 = 50; }
      else if (p1 === null) p1 = 100 - p2;
      else if (p2 === null) p2 = 100 - p1;
      const sum = p1 + p2 || 100;
      const w1 = p1 / sum, w2 = p2 / sum;
      const c1 = classify(A.color, known), c2 = classify(B.color, known);
      const solid = x => x.kind === 'var' || x.kind === 'hex';
      if (c1.kind === 'transparent' && c2.kind === 'transparent') rep = 'transparent';
      else if (c2.kind === 'transparent' && solid(c1)) rep = `rgba(${ch(c1, 'r')},${ch(c1, 'g')},${ch(c1, 'b')},${num(w1)})`;
      else if (c1.kind === 'transparent' && solid(c2)) rep = `rgba(${ch(c2, 'r')},${ch(c2, 'g')},${ch(c2, 'b')},${num(w2)})`;
      else if (solid(c1) && solid(c2)) {
        const f = k => `calc(${ch(c1, k)}*${num(w1)} + ${ch(c2, k)}*${num(w2)})`;
        rep = `rgb(${f('r')},${f('g')},${f('b')})`;
      } else {
        // colour only known at runtime (set inline by JS): best-effort fallback
        stats.fallbacks++; stats.fallbackList.add(inner.replace(/\s+/g, ' ').slice(0, 90));
        rep = (c1.kind === 'transparent' || c2.kind === 'transparent') ? 'var(--surface2)'
          : (c2.kind === 'var' || c2.kind === 'hex') ? B.color.trim() : A.color.trim();
      }
    } else {
      stats.fallbacks++; stats.fallbackList.add(inner.slice(0, 90));
      rep = 'var(--surface2)';
    }
    text = text.slice(0, c.start) + rep + text.slice(c.end + 1);
    from = c.start + rep.length;
  }
}

// add --x-r / --x-g / --x-b helpers next to every hex custom property
function addChannels(body, known) {
  const parts = splitTop(body, ';');
  const extra = [];
  for (const p of parts) {
    const al = /^\s*(--[\w-]+)\s*:\s*var\(\s*(--[\w-]+)\s*\)\s*$/.exec(p);
    if (al && known.has(al[1]) && known.has(al[2])) {
      for (const k of ['r', 'g', 'b']) extra.push(`${al[1]}-${k}:var(${al[2]}-${k})`);
      continue;
    }
    const m = /^\s*(--[\w-]+)\s*:\s*(#[0-9a-f]{3,8})\s*(?:!important)?\s*$/i.exec(p);
    if (!m || !known.has(m[1])) continue;
    const h = parseHex(m[2]);
    if (h && h.a === 1) extra.push(`${m[1]}-r:${h.r}`, `${m[1]}-g:${h.g}`, `${m[1]}-b:${h.b}`);
  }
  if (!extra.length) return body;
  return body.replace(/;?\s*$/, '') + ';' + extra.join(';');
}

function scopeDark(part) {
  const p = part.trim();
  if (/^:root(?![\w-])/.test(p)) return 'html[data-theme=dark]' + p.slice(5);
  if (/^html(?![\w-])/.test(p)) return 'html[data-theme=dark]' + p.slice(4);
  return 'html[data-theme=dark] ' + p;
}

function emitRule(sel, body, known) {
  if (!/light-dark\(/.test(body)) {
    const b = addChannels(lowerMix(body, known), known);
    return `${sel}{${b}}`;
  }
  const lightB = addChannels(lowerMix(pickLightDark(body, 'light'), known), known);
  const darkB = addChannels(lowerMix(pickLightDark(body, 'dark'), known), known);
  const lightSel = [], darkSel = [];
  for (const part of splitTop(sel, ',').map(s => s.trim()).filter(Boolean)) {
    const isLight = /\[data-theme=["']?light["']?\]/.test(part);
    const isDark = /\[data-theme=["']?dark["']?\]/.test(part);
    if (isLight) lightSel.push(part);
    else if (isDark) darkSel.push(part);
    else { lightSel.push(part); darkSel.push(scopeDark(part)); }
  }
  let out = '';
  if (lightSel.length) out += `${lightSel.join(',')}{${lightB}}`;
  if (darkSel.length) out += `${darkSel.join(',')}{${darkB}}`;
  return out;
}

const NESTING_AT = new Set(['media', 'supports', 'layer', 'container', 'document', 'scope']);

function processBlock(src, known) {
  let out = '', i = 0;
  const n = src.length;
  while (i < n) {
    while (i < n && /\s/.test(src[i])) i++;
    if (i >= n) break;
    // read prelude up to "{" or ";"
    let j = i, depth = 0, q = '';
    for (; j < n; j++) {
      const c = src[j];
      if (q) { if (c === '\\') j++; else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (depth === 0 && (c === '{' || c === ';')) break;
    }
    if (j >= n) { out += src.slice(i); break; }
    const prelude = src.slice(i, j).trim();
    if (src[j] === ';') { out += prelude + ';'; i = j + 1; continue; }
    // find matching "}"
    let d = 0, k = j; q = '';
    for (; k < n; k++) {
      const c = src[k];
      if (q) { if (c === '\\') k++; else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '{') d++;
      else if (c === '}') { d--; if (d === 0) break; }
    }
    const body = src.slice(j + 1, k);
    i = k + 1;
    if (prelude.startsWith('@')) {
      const name = /^@([\w-]+)/.exec(prelude)[1].toLowerCase();
      if (NESTING_AT.has(name)) out += `${prelude}{${processBlock(body, known)}}`;
      else if (name === 'font-face') out += `${prelude}{${body}}`;
      else out += `${prelude}{${lowerMix(pickLightDark(body, 'light'), known)}}`;
    } else if (body.includes('{')) {
      // CSS nesting: leave it to esbuild (target chrome108 lowers it)
      out += `${prelude}{${lowerMix(body, known)}}`;
    } else {
      out += emitRule(prelude, body, known);
    }
  }
  return out;
}

export function lowerCss(src) {
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
  const known = collectHexVars(clean);
  stats.mixes = 0; stats.fallbacks = 0; stats.fallbackList.clear();
  const out = processBlock(clean, known);
  if (/light-dark\(|color-mix\(/.test(out)) throw new Error('css-legacy: unlowered light-dark()/color-mix() remains');
  if (process.env.CSS_LEGACY_VERBOSE) {
    console.log(`css-legacy: ${stats.mixes} color-mix lowered, ${stats.fallbacks} approximated`);
    for (const f of stats.fallbackList) console.log('  approx:', f);
  }
  return out;
}
