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
if(!fs.existsSync('dist-desktop/version.json'))fail.push('dist-desktop/version.json missing, run npm run build first');
else{
  for(const m of read('dist-desktop/index.html').matchAll(/(?:src|href)="((?:assets|chunks)\/[^"]+)"/g))if(!fs.existsSync(path.join('dist-desktop',m[1])))fail.push('dist-desktop missing '+m[1]);
  const css=read('dist-desktop/'+read('dist-desktop/index.html').match(/href="(assets\/app\.[^"]+\.css)"/)[1]);
  for(const bad of ['light-dark(','color-mix('])if(css.includes(bad))fail.push('dist-desktop CSS still contains '+bad+' (Chromium 108 cannot read it)');
}

/* i18n parity: same placeholders everywhere, no key used in code that ar.json lacks */
{
  const L=['ar','en','fa','tr','fr','es','ur'],d={};
  for(const l of L)d[l]=JSON.parse(read(`data/i18n/${l}.json`));
  const ph=v=>[...String(v).matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort().join(',');
  const plural=/\.(zero|one|two|few|many|other)$/;
  for(const l of L.slice(1))for(const k of Object.keys(d[l])){
    if(!(k in d.ar)&&!plural.test(k)){fail.push(`i18n ${l}: unknown key ${k}`);continue}
    if(plural.test(k)||!(k in d.ar))continue;
    if(ph(d.ar[k])!==ph(d[l][k]))fail.push(`i18n ${l}: placeholders differ in ${k}`);
  }
  const code=[...fs.readdirSync('js').filter(f=>f.endsWith('.js')).map(f=>read('js/'+f)),...fs.readdirSync('js/lazy').map(f=>read('js/lazy/'+f)),html].join('\n');
  const used=new Set();
  for(const m of code.matchAll(/\bt\(\s*["'`]([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)["'`]/g))used.add(m[1]);
  for(const k of used)if(!(k in d.ar)&&!Object.keys(d.ar).some(x=>x.startsWith(k+'.')))fail.push('i18n: key used in code but missing in ar.json: '+k);
}
/* no dead scripts, no PAGES.x defined twice */
{
  const loaded=new Set([...html.matchAll(/src="js\/([^"]+)"/g)].map(m=>m[1]));
  for(const f of fs.readdirSync('js'))if(f.endsWith('.js')&&!loaded.has(f))fail.push('js/'+f+' is not loaded by index.html (dead file)');
  const seen={};
  for(const f of [...loaded]){
    const src=read('js/'+f);
    for(const m of src.matchAll(/^PAGES\.(\w+)\s*=/gm)){
      if(seen[m[1]])fail.push(`PAGES.${m[1]} defined in both js/${seen[m[1]]} and js/${f}`);
      else seen[m[1]]=f;
    }
  }
}
if(fail.length){console.error(fail.join('\n'));process.exit(1)}
console.log('checks passed');
