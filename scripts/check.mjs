import fs from 'node:fs';
import path from 'node:path';
const fail=[];
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html');
for(const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g))if(!fs.existsSync(m[1]))fail.push('missing '+m[1]);
for(const l of ['ar','en','fa','tr','fr','es','ur']){try{JSON.parse(read(`data/i18n/${l}.json`))}catch(e){fail.push('i18n '+l+': '+e.message)}}
for(const f of fs.readdirSync('data'))if(f.endsWith('.json')){try{JSON.parse(read('data/'+f))}catch(e){fail.push(f+': '+e.message)}}
try{JSON.parse(read('manifest.webmanifest'))}catch(e){fail.push('manifest: '+e.message)}
for(const f of fs.readdirSync('js'))if(f.endsWith('.js')){try{new Function(read('js/'+f))}catch(e){fail.push('js/'+f+': '+e.message)}}
if(!fs.existsSync('dist/version.json'))fail.push('dist/version.json missing, run npm run build first');
else{
  const v=JSON.parse(read('dist/version.json'));
  const sw=read('dist/sw.js');
  if(!sw.includes(v.id))fail.push('sw.js build id mismatch');
  for(const m of read('dist/index.html').matchAll(/(?:src|href)="((?:assets|chunks)\/[^"]+)"/g))if(!fs.existsSync(path.join('dist',m[1])))fail.push('dist missing '+m[1]);
}
if(fail.length){console.error(fail.join('\n'));process.exit(1)}
console.log('checks passed');
