'use strict';
// Tiny rotating file logger (userData/logs/main.log, 2 files x 512 KB). Never throws.
const fs = require('fs');
const path = require('path');
let file = null;
function init(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); file = path.join(dir, 'main.log'); } catch (_) { file = null; }
}
function write(level, args) {
  if (!file) return;
  try {
    const line = `${new Date().toISOString()} ${level} ${args.map(a => (a instanceof Error ? (a.stack || a.message) : typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`;
    try { if (fs.statSync(file).size > 512 * 1024) fs.renameSync(file, file + '.1'); } catch (_) {}
    fs.appendFileSync(file, line);
  } catch (_) {}
}
module.exports = {
  init,
  dir: () => (file ? path.dirname(file) : null),
  info: (...a) => write('INFO ', a),
  warn: (...a) => write('WARN ', a),
  error: (...a) => write('ERROR', a),
};
